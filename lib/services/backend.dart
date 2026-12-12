import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

import '../firebase_options.dart';
import '../models/mandi_price.dart';
import '../models/place.dart';
import '../models/pool_lot.dart';
import '../models/produce.dart';
import '../models/requirement.dart';
import '../models/user_profile.dart';

/// Firebase backend: Auth (phone OTP), Firestore (database) and Cloud Functions
/// (server-side pooling, bidding and deal rules).
///
/// Firestore layout (see firestore.rules and BACKEND_SETUP.md):
///   users/{uid}                       profile + role
///   produce/{id}                      farmer produce listings
///   places/{id}                       farmers-for-pooling, testing / collection centres, logistics
///   lots/{lotId}                      pooled lots + bestBid/bidCount (written only by Cloud Functions)
///   lots/{lotId}/bids/{bidId}         bids: bidder, pool farmers and admins can read (Cloud Functions write)
///   lots/{lotId}/private/names        farmer names (members, admin, winning buyer only)
///   requirements/{id}                 buyer requirements
///   settlements/{lotId}               settlement statement (written by Cloud Functions)
///   mandi_prices/{commodity}/days/{yyyy-mm-dd}  daily Agmarknet prices (scheduled function)
class Backend {
  Backend._();
  static Backend? instance;

  final _auth = FirebaseAuth.instance;
  final _db = FirebaseFirestore.instance;
  final _fn = FirebaseFunctions.instanceFor(region: 'asia-south1');

  /// Initialises Firebase if configured. Returns null in demo mode.
  static Future<Backend?> init() async {
    if (!DefaultFirebaseOptions.isConfigured) return null;
    try {
      await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform(web: kIsWeb));
      instance = Backend._();
      return instance;
    } catch (e) {
      debugPrint('Firebase init failed, running in demo mode: $e');
      return null;
    }
  }

  String? get uid => _auth.currentUser?.uid;
  String? _role; // cached from loadProfile; admins may read every bid (rules allow it)
  Stream<User?> authChanges() => _auth.authStateChanges();

  // ------------------------------------------------------------------ auth
  String? _verificationId;
  ConfirmationResult? _webConfirmation;

  /// Sends an SMS OTP. Completes with null on success, or an error message.
  Future<String?> sendOtp(String mobile10) async {
    final phone = '+91$mobile10';
    if (kIsWeb) {
      try {
        _webConfirmation = await _auth.signInWithPhoneNumber(phone);
        return null;
      } on FirebaseAuthException catch (e) {
        return e.message ?? e.code;
      }
    }
    final done = Completer<String?>();
    await _auth.verifyPhoneNumber(
      phoneNumber: phone,
      timeout: const Duration(seconds: 60),
      verificationCompleted: (cred) async {
        // Android auto-retrieval: sign in straight away.
        await _auth.signInWithCredential(cred);
        if (!done.isCompleted) done.complete(null);
      },
      verificationFailed: (e) {
        if (!done.isCompleted) done.complete(e.message ?? e.code);
      },
      codeSent: (id, _) {
        _verificationId = id;
        if (!done.isCompleted) done.complete(null);
      },
      codeAutoRetrievalTimeout: (id) => _verificationId = id,
    );
    return done.future;
  }

  Future<String?> verifyOtp(String code) async {
    try {
      if (_auth.currentUser != null) return null; // auto-verified already
      if (kIsWeb) {
        if (_webConfirmation == null) return 'Send OTP first';
        await _webConfirmation!.confirm(code);
      } else {
        if (_verificationId == null) return 'Send OTP first';
        await _auth.signInWithCredential(
            PhoneAuthProvider.credential(verificationId: _verificationId!, smsCode: code));
      }
      return null;
    } on FirebaseAuthException catch (e) {
      return e.message ?? e.code;
    }
  }

  Future<void> signOut() => _auth.signOut();

  // ------------------------------------------------------------------ users
  Future<UserProfile?> loadProfile() async {
    final u = uid;
    if (u == null) return null;
    final d = await _db.collection('users').doc(u).get();
    if (!d.exists) return null;
    _role = d.data()!['role'] as String?;
    return UserProfile.fromJson({...d.data()!, 'id': d.data()!['publicId'] ?? u});
  }

  Future<void> saveProfile(UserProfile p, {double? lat, double? lng}) async {
    final data = p.toJson()
      ..remove('id')
      ..['publicId'] = p.id
      ..['updatedAt'] = FieldValue.serverTimestamp();
    if (lat != null) data['lat'] = lat;
    if (lng != null) data['lng'] = lng;
    // `role` may only be set once by the user (enforced in firestore.rules); admins set roles via script.
    await _db.collection('users').doc(uid).set(data, SetOptions(merge: true));
  }

  Future<void> updateLocation(double lat, double lng) async {
    if (uid == null) return;
    await _db.collection('users').doc(uid).set({'lat': lat, 'lng': lng}, SetOptions(merge: true));
  }

  // ------------------------------------------------------------------ produce
  Future<void> addProduce(Produce p, UserProfile owner, String phone) async {
    final ref = _db.collection('produce').doc();
    await ref.set({
      'farmerUid': uid,
      'farmerId': p.farmerId,
      'farmerName': p.farmerName,
      'crop': p.crop,
      'variety': p.variety,
      'quantityQtl': p.quantityQtl,
      'harvestYear': p.harvestYear,
      'moisturePct': p.moisturePct,
      'grade': p.grade,
      'labVerified': false,
      'expectedPrice': p.expectedPrice,
      'lat': p.lat,
      'lng': p.lng,
      'village': p.village,
      'status': p.status.name,
      'createdAt': FieldValue.serverTimestamp(),
    });
    // Make this farmer discoverable by nearby farmers for pooling (consented at registration).
    await _db.collection('places').doc('produce_${ref.id}').set({
      'type': PlaceType.farmer.name,
      'ownerUid': uid,
      'produceId': ref.id,
      'name': owner.name,
      'lat': p.lat,
      'lng': p.lng,
      'address': [owner.village, owner.district].where((e) => e.isNotEmpty).join(', '),
      'phone': '+91$phone',
      'crop': p.crop,
      'grade': p.grade,
      'quantityQtl': p.quantityQtl,
      'active': true,
    });
  }

  Stream<List<Produce>> myProduce() => _db
      .collection('produce')
      .where('farmerUid', isEqualTo: uid)
      .snapshots()
      .map((s) => s.docs.map(_produceFrom).toList()..sort((a, b) => b.createdAt.compareTo(a.createdAt)));

  Produce _produceFrom(DocumentSnapshot<Map<String, dynamic>> d) {
    final m = d.data()!;
    return Produce(
      id: d.id,
      farmerId: m['farmerId'] ?? '',
      farmerName: m['farmerName'] ?? '',
      crop: m['crop'] ?? '',
      variety: m['variety'] ?? '',
      quantityQtl: _d(m['quantityQtl']),
      harvestYear: (m['harvestYear'] ?? 0) as int,
      moisturePct: _d(m['moisturePct']),
      grade: m['grade'] ?? 'A',
      labVerified: m['labVerified'] == true,
      expectedPrice: m['expectedPrice'] == null ? null : _d(m['expectedPrice']),
      lat: _d(m['lat']),
      lng: _d(m['lng']),
      village: m['village'] ?? '',
      status: ProduceStatus.values.asNameMap()[m['status']] ?? ProduceStatus.listed,
      createdAt: _ts(m['createdAt']),
    );
  }

  // ------------------------------------------------------------------ places (nearby)
  /// Places within roughly [radiusKm] of a point. Firestore filters by latitude band;
  /// longitude + exact distance are filtered on the device (PlacesService).
  Future<List<Place>> placesNear(double lat, double lng, {double radiusKm = 200, bool includeFarmers = true}) async {
    final dLat = radiusKm / 111.0;
    // One query per type (composite index type+lat): buyers never query farmer entries,
    // which the security rules hide from them.
    final types = PlaceType.values.where((t) => includeFarmers || t != PlaceType.farmer);
    final docs = <QueryDocumentSnapshot<Map<String, dynamic>>>[];
    for (final t in types) {
      final q = await _db
          .collection('places')
          .where('type', isEqualTo: t.name)
          .where('lat', isGreaterThanOrEqualTo: lat - dLat)
          .where('lat', isLessThanOrEqualTo: lat + dLat)
          .limit(300)
          .get();
      docs.addAll(q.docs);
    }
    return docs.where((d) => d.data()['active'] != false && d.data()['ownerUid'] != uid).map((d) {
      final m = d.data();
      return Place(
        id: d.id,
        type: PlaceType.values.asNameMap()[m['type']] ?? PlaceType.collectionCenter,
        name: m['name'] ?? '',
        lat: _d(m['lat']),
        lng: _d(m['lng']),
        address: m['address'] ?? '',
        phone: m['phone'] ?? '',
        rating: _d(m['rating'] ?? 4.0),
        crop: m['crop'],
        grade: m['grade'],
        quantityQtl: m['quantityQtl'] == null ? null : _d(m['quantityQtl']),
        services: List<String>.from(m['services'] ?? const []),
        capacity: m['capacity'],
        ratePerKm: m['ratePerKm'] == null ? null : _d(m['ratePerKm']),
      );
    }).toList();
  }

  // ------------------------------------------------------------------ lots + bids
  Stream<List<PoolLot>> lots() => _db
      .collection('lots')
      .orderBy('createdAt', descending: true)
      .limit(100)
      .snapshots()
      .asyncMap((s) async {
        final bids = await _visibleBids(s.docs);
        return s.docs.map((d) => _lotFrom(d, List.of(bids[d.id] ?? const <Bid>[]))).toList();
      });

  Bid _bidFrom(DocumentSnapshot<Map<String, dynamic>> d, String lotId) {
    final x = d.data()!;
    return Bid(
      id: d.id,
      lotId: lotId,
      buyerUid: x['buyerUid'] ?? '',
      buyerName: x['buyerName'] ?? '',
      pricePerQtl: _d(x['pricePerQtl']),
      quantityQtl: _d(x['quantityQtl']),
      validTill: _ts(x['validTill']),
      placedAt: _ts(x['placedAt']),
      accepted: x['accepted'] == true,
    );
  }

  /// Bids this user may read (Firestore rules decide): own bids via a collection-group query, plus every
  /// bid on pools where the user is a member farmer. Errors (e.g. permission) just mean "no bids visible".
  Future<Map<String, List<Bid>>> _visibleBids(List<QueryDocumentSnapshot<Map<String, dynamic>>> lots) async {
    final me = uid;
    final out = <String, List<Bid>>{};
    if (me == null) return out;
    try {
      final own = await _db.collectionGroup('bids').where('buyerUid', isEqualTo: me).limit(300).get();
      for (final b in own.docs) {
        final lotId = b.reference.parent.parent?.id ?? '';
        (out[lotId] ??= []).add(_bidFrom(b, lotId));
      }
    } catch (_) {}
    for (final l in lots) {
      if (_role != 'admin' && !List<String>.from(l.data()['memberUids'] ?? const []).contains(me)) continue;
      if ((l.data()['bidCount'] ?? 0) == 0) continue;
      try {
        final all = await l.reference.collection('bids').limit(200).get();
        out[l.id] = all.docs.map((b) => _bidFrom(b, l.id)).toList();
      } catch (_) {}
    }
    return out;
  }

  PoolLot _lotFrom(DocumentSnapshot<Map<String, dynamic>> d, List<Bid> bids) {
    final m = d.data()!;
    final members = (m['members'] as List? ?? const []).cast<Map>().map((x) => PoolMember(
          farmerId: x['farmerId'] ?? '',
          farmerName: x['farmerName'] ?? '',
          quantityQtl: _d(x['quantityQtl']),
          distanceKm: _d(x['distanceKm'] ?? 0),
          consent: x['consent'] == true,
        ));
    return PoolLot(
      id: d.id,
      crop: m['crop'] ?? '',
      variety: m['variety'] ?? '',
      grade: m['grade'] ?? 'A',
      region: m['region'] ?? '',
      lat: _d(m['lat']),
      lng: _d(m['lng']),
      members: members.toList(),
      bids: bids,
      serverBestBid: m['bestBid'] == null ? null : _d(m['bestBid']),
      serverBidCount: (m['bidCount'] as num?)?.toInt(),
      reservePrice: m['reservePrice'] == null ? null : _d(m['reservePrice']),
      collectionCenter: m['collectionCenter'],
      qualityNote: m['qualityNote'] ?? '',
      status: LotStatus.values.asNameMap()[m['status']] ?? LotStatus.open,
      createdAt: _ts(m['createdAt']),
      closesAt: _ts(m['closesAt']),
      memberUids: List<String>.from(m['memberUids'] ?? const []),
    );
  }

  /// Farmer names of a lot — readable only by members, admins and the winning buyer.
  Future<Map<String, String>> lotNames(String lotId) async {
    try {
      final d = await _db.collection('lots').doc(lotId).collection('private').doc('names').get();
      return Map<String, String>.from(d.data()?['names'] ?? const {});
    } catch (_) {
      return const {};
    }
  }

  Future<String> createPool({
    required String crop,
    required String grade,
    required String variety,
    String? ownProduceId,
    required List<String> placeIds,
    required double lat,
    required double lng,
    required String region,
    String? collectionCenter,
  }) async {
    final r = await _fn.httpsCallable('createPool').call({
      'crop': crop,
      'grade': grade,
      'variety': variety,
      'ownProduceId': ownProduceId,
      'placeIds': placeIds,
      'lat': lat,
      'lng': lng,
      'region': region,
      'collectionCenter': collectionCenter,
    });
    return (r.data as Map)['lotId'] as String;
  }

  Future<String?> giveConsent(String lotId) async {
    try {
      await _fn.httpsCallable('giveConsent').call({'lotId': lotId});
      return null;
    } on FirebaseFunctionsException catch (e) {
      return e.message ?? e.code;
    }
  }

  Future<String?> placeBid(String lotId, double price, double qty, int validDays) async {
    try {
      await _fn.httpsCallable('placeBid').call(
          {'lotId': lotId, 'pricePerQtl': price, 'quantityQtl': qty, 'validDays': validDays});
      return null;
    } on FirebaseFunctionsException catch (e) {
      return e.message ?? e.code;
    }
  }

  Future<String?> acceptBid(String lotId, String bidId) async {
    try {
      await _fn.httpsCallable('acceptBid').call({'lotId': lotId, 'bidId': bidId});
      return null;
    } on FirebaseFunctionsException catch (e) {
      return e.message ?? e.code;
    }
  }

  // ------------------------------------------------------------------ charges (config/fees)
  Stream<Map<String, dynamic>?> fees() =>
      _db.collection('config').doc('fees').snapshots().map((d) => d.data());

  Future<void> saveFees(Map<String, dynamic> f) => _db
      .collection('config')
      .doc('fees')
      .set({...f, 'updatedBy': uid, 'updatedAt': FieldValue.serverTimestamp()}, SetOptions(merge: true));

  // ------------------------------------------------------------------ requirements
  Stream<List<BuyerRequirement>> requirements() => _db
      .collection('requirements')
      .orderBy('postedAt', descending: true)
      .limit(50)
      .snapshots()
      .map((s) => s.docs.map((d) {
            final m = d.data();
            return BuyerRequirement(
              id: d.id,
              buyerName: m['buyerName'] ?? '',
              crop: m['crop'] ?? '',
              grade: m['grade'] ?? 'A',
              quantityQtl: _d(m['quantityQtl']),
              deliveryLocation: m['deliveryLocation'] ?? '',
              targetPrice: m['targetPrice'] == null ? null : _d(m['targetPrice']),
              postedAt: _ts(m['postedAt']),
            );
          }).toList());

  Future<void> addRequirement(BuyerRequirement r) => _db.collection('requirements').add({
        'buyerUid': uid,
        'buyerName': r.buyerName,
        'crop': r.crop,
        'grade': r.grade,
        'quantityQtl': r.quantityQtl,
        'deliveryLocation': r.deliveryLocation,
        'targetPrice': r.targetPrice,
        'postedAt': FieldValue.serverTimestamp(),
      });

  // ------------------------------------------------------------------ mandi prices
  /// Daily prices stored by the scheduled `fetchMandiPrices` function, oldest → newest.
  Future<List<List<MandiPrice>>> mandiHistory(String commodity, {int days = 30}) async {
    final q = await _db
        .collection('mandi_prices')
        .doc(commodity)
        .collection('days')
        .orderBy(FieldPath.documentId, descending: true)
        .limit(days)
        .get();
    final out = <List<MandiPrice>>[];
    for (final d in q.docs.reversed) {
      final date = DateTime.parse(d.id);
      final markets = Map<String, dynamic>.from(d.data()['markets'] ?? const {});
      if (markets.isEmpty) continue;
      out.add([
        for (final e in markets.entries)
          MandiPrice(
            market: e.key,
            district: e.value['district'] ?? '',
            state: e.value['state'] ?? '',
            commodity: commodity,
            variety: e.value['variety'] ?? '',
            date: date,
            minPrice: _d(e.value['min']),
            maxPrice: _d(e.value['max']),
            modalPrice: _d(e.value['modal']),
            lat: e.value['lat'] == null ? null : _d(e.value['lat']),
            lng: e.value['lng'] == null ? null : _d(e.value['lng']),
          ),
      ]);
    }
    return out;
  }

  // ------------------------------------------------------------------ helpers
  static double _d(dynamic v) => v is num ? v.toDouble() : double.tryParse('$v') ?? 0;
  static DateTime _ts(dynamic v) =>
      v is Timestamp ? v.toDate() : (v is String ? DateTime.tryParse(v) : null) ?? DateTime.now();
}
