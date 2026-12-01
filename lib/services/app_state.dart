import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/place.dart';
import '../models/pool_lot.dart';
import '../models/produce.dart';
import '../models/requirement.dart';
import '../models/user_profile.dart';
import '../utils/constants.dart';
import '../utils/geo.dart';
import 'backend.dart';
import 'location_service.dart';
import 'places_service.dart';

/// Charges used for net-price and settlement calculations. Admin-editable.
class FeeConfig {
  double transportRsPerQtlPerKm;
  double platformFeePercent;
  double logisticsRsPerQtl;
  FeeConfig({
    this.transportRsPerQtlPerKm = AppConfig.defaultTransportRsPerQtlPerKm,
    this.platformFeePercent = AppConfig.defaultPlatformFeePercent,
    this.logisticsRsPerQtl = AppConfig.defaultLogisticsRsPerQtl,
  });

  Map<String, dynamic> toJson() => {
        'transportRsPerQtlPerKm': transportRsPerQtlPerKm,
        'platformFeePercent': platformFeePercent,
        'logisticsRsPerQtl': logisticsRsPerQtl,
      };

  factory FeeConfig.fromJson(Map<String, dynamic>? j) {
    double v(String k, double d) => (j?[k] is num) ? (j![k] as num).toDouble() : d;
    return FeeConfig(
      transportRsPerQtlPerKm: v('transportRsPerQtlPerKm', AppConfig.defaultTransportRsPerQtlPerKm),
      platformFeePercent: v('platformFeePercent', AppConfig.defaultPlatformFeePercent),
      logisticsRsPerQtl: v('logisticsRsPerQtl', AppConfig.defaultLogisticsRsPerQtl),
    );
  }
}

/// Central app state (Phase 1: in-memory + mock data).
/// Phase 3 replaces the lists below with Firestore streams; screens stay the same.
class AppState extends ChangeNotifier {
  final LocationService _location = LocationService();
  final PlacesService places = PlacesService();
  final _rnd = math.Random();

  /// Firebase backend; null = DEMO mode (in-memory sample data).
  Backend? backend;
  bool get online => backend != null;
  final List<StreamSubscription> _subs = [];
  UserRole _pendingRole = UserRole.farmer;
  String _pendingMobile = '';
  bool authReady = false;

  FeeConfig fees = FeeConfig();

  String lang = 'hi';
  bool languageChosen = false;
  UserProfile? user;

  double lat = AppConfig.defaultLat;
  double lng = AppConfig.defaultLng;
  LocationSource locationSource = LocationSource.fallback;
  bool locating = false;

  /// Selected bottom-navigation tab (lets dashboards jump to other tabs).
  int tab = 0;
  void setTab(int i) {
    tab = i;
    notifyListeners();
  }

  final List<Produce> produces = [];
  final List<PoolLot> lots = [];
  final List<BuyerRequirement> requirements = [];
  final List<AppNotification> notifications = [];
  final Set<String> invitedFarmers = {};
  int _lotCounter = 3;

  // ------------------------------------------------------------ lifecycle
  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    lang = prefs.getString('lang') ?? 'hi';
    final f = prefs.getString('fees');
    if (f != null) fees = FeeConfig.fromJson(jsonDecode(f));
    languageChosen = prefs.containsKey('lang');
    backend = await Backend.init();
    if (online) {
      _subs.add(backend!.authChanges().listen(_onAuth));
    } else {
      final u = prefs.getString('user');
      if (u != null) user = UserProfile.fromJson(jsonDecode(u));
      _seed();
      authReady = true;
      notifyListeners();
      if (user != null) refreshLocation(); // ask for GPS on launch
    }
  }

  Future<void> _onAuth(dynamic fbUser) async {
    for (final s in _subs.skip(1)) {
      await s.cancel();
    }
    if (_subs.length > 1) _subs.removeRange(1, _subs.length);
    if (fbUser == null) {
      user = null;
      produces.clear();
      lots.clear();
      requirements.clear();
    } else {
      user = await backend!.loadProfile();
      user ??= UserProfile(
        id: _newPublicId(_pendingRole),
        mobile: _pendingMobile.isNotEmpty
            ? _pendingMobile
            : ((fbUser.phoneNumber as String?) ?? '').replaceFirst('+91', ''),
        role: _pendingRole,
      );
      _subs.add(backend!.lots().listen((l) async {
        lots
          ..clear()
          ..addAll(l);
        notifyListeners();
        await _loadMyLotNames();
      }));
      _subs.add(backend!.fees().listen((f) {
        fees = FeeConfig.fromJson(f);
        notifyListeners();
      }));
      _subs.add(backend!.requirements().listen((r) {
        requirements
          ..clear()
          ..addAll(r);
        notifyListeners();
      }));
      _subs.add(backend!.myProduce().listen((p) {
        produces
          ..clear()
          ..addAll(p);
        notifyListeners();
      }));
      refreshLocation();
    }
    authReady = true;
    notifyListeners();
  }

  Future<void> _loadMyLotNames() async {
    final me = backend?.uid;
    if (me == null) return;
    for (final l in lots.where((l) => l.memberUids.contains(me) || user?.role == UserRole.admin)) {
      await loadNames(l);
    }
  }

  /// Fills in farmer names of a lot where this user is allowed to see them.
  Future<void> loadNames(PoolLot lot) async {
    if (!online) return;
    final names = await backend!.lotNames(lot.id);
    if (names.isEmpty) return;
    for (final m in lot.members) {
      m.farmerName = names[m.farmerId] ?? m.farmerName;
    }
    notifyListeners();
  }

  String _newPublicId(UserRole role) {
    final prefix = role == UserRole.farmer ? 'F' : role.name[0].toUpperCase();
    return 'YKS-$prefix-${100000 + _rnd.nextInt(899999)}';
  }

  @override
  void dispose() {
    for (final s in _subs) {
      s.cancel();
    }
    super.dispose();
  }

  /// Change language on the picker screen without leaving it.
  void previewLanguage(String l) {
    lang = l;
    notifyListeners();
  }

  Future<void> setLanguage(String l) async {
    lang = l;
    languageChosen = true;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('lang', l);
  }

  // ------------------------------------------------------------ auth
  /// Phase 2: replace with Firebase phone-auth verifyPhoneNumber / signInWithCredential.
  /// Sends OTP. Returns an error message or null. Demo mode: nothing is sent.
  Future<String?> sendOtp(String mobile, UserRole role) async {
    _pendingRole = role;
    _pendingMobile = mobile;
    if (!online) return null;
    return backend!.sendOtp(mobile);
  }

  /// Verifies OTP and signs in. Returns an error message or null.
  Future<String?> verifyOtp(String otp) async {
    if (online) return backend!.verifyOtp(otp); // auth listener loads the profile
    if (otp != AppConfig.demoOtp) return 'Wrong OTP';
    user = UserProfile(id: _newPublicId(_pendingRole), mobile: _pendingMobile, role: _pendingRole);
    notifyListeners();
    return null;
  }

  Future<void> saveProfile() async {
    if (online) {
      await backend!.saveProfile(user!, lat: lat, lng: lng);
    } else {
      final prefs = await SharedPreferences.getInstance();
      if (user != null) await prefs.setString('user', jsonEncode(user!.toJson()));
      _seedOwnProduce();
    }
    _notify('Welcome to YashasviKrishiSetu, ${user?.name}!');
    notifyListeners();
  }

  Future<void> logout() async {
    if (online) {
      await backend!.signOut();
    } else {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('user');
    }
    user = null;
    tab = 0;
    notifyListeners();
  }

  /// Admin: change charges for everyone (backend) or this device (demo).
  Future<void> saveFees(FeeConfig f) async {
    fees = f;
    notifyListeners();
    if (online) {
      await backend!.saveFees(f.toJson());
    } else {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('fees', jsonEncode(f.toJson()));
    }
  }

  // ------------------------------------------------------------ location
  Future<void> refreshLocation() async {
    locating = true;
    notifyListeners();
    final r = await _location.current(fallbackLat: lat, fallbackLng: lng);
    lat = r.lat;
    lng = r.lng;
    locationSource = r.source;
    if (online && backend!.uid != null) {
      try {
        if (user?.isRegistered == true) await backend!.updateLocation(lat, lng);
        final farmerSide = user?.role == UserRole.farmer || user?.role == UserRole.admin || user?.role == UserRole.agent;
        places.remote = await backend!.placesNear(lat, lng, includeFarmers: farmerSide);
      } catch (e) {
        debugPrint('places load failed: $e');
      }
    }
    locating = false;
    notifyListeners();
  }

  double distanceTo(double toLat, double toLng) => distanceKm(lat, lng, toLat, toLng);

  // ------------------------------------------------------------ produce
  Future<void> addProduce(Produce p) async {
    if (online) {
      await backend!.addProduce(p, user!, user!.mobile);
    } else {
      produces.insert(0, p);
    }
    _notify('${p.crop}: ${p.quantityQtl.toStringAsFixed(0)} qtl listed.');
    notifyListeners();
  }

  // ------------------------------------------------------------ pooling
  void toggleInvite(String farmerId) {
    if (!invitedFarmers.remove(farmerId)) invitedFarmers.add(farmerId);
    notifyListeners();
  }

  /// Creates a pooled lot from the user's own produce + selected nearby farmers.
  /// Consent is simulated as granted; Phase 4 sends an in-app/SMS consent request.
  /// Returns the new lot id. Backend mode: the `createPool` Cloud Function
  /// re-reads quantities from the database so nobody can fake a pool.
  Future<String> createPool({
    required String crop,
    required String grade,
    required List<Place> farmers,
    Produce? own,
    String? collectionCenter,
  }) async {
    final region = user?.district.isNotEmpty == true ? '${user!.district}, ${user!.state}' : 'Near you';
    if (online) {
      final id = await backend!.createPool(
        crop: crop,
        grade: grade,
        variety: own?.variety ?? '',
        ownProduceId: own?.id,
        placeIds: farmers.map((f) => f.id).toList(),
        lat: lat,
        lng: lng,
        region: region,
        collectionCenter: collectionCenter,
      );
      invitedFarmers.clear();
      _notify('$id created.');
      notifyListeners();
      return id;
    }
    _lotCounter++;
    final members = <PoolMember>[
      if (own != null)
        PoolMember(farmerId: user!.id, farmerName: user!.name, quantityQtl: own.quantityQtl, distanceKm: 0, consent: true),
      for (final f in farmers)
        PoolMember(
          farmerId: f.id,
          farmerName: f.name,
          quantityQtl: f.quantityQtl ?? 0,
          distanceKm: distanceTo(f.lat, f.lng),
          consent: true,
        ),
    ];
    own?.status = ProduceStatus.pooled;
    final lot = PoolLot(
      id: 'YKS-LOT-${_lotCounter.toString().padLeft(4, '0')}',
      crop: crop,
      variety: own?.variety ?? '',
      grade: grade,
      region: region,
      lat: lat,
      lng: lng,
      members: members,
      collectionCenter: collectionCenter,
      qualityNote: 'Self-declared grade $grade. Lab verification pending.',
    );
    lots.insert(0, lot);
    invitedFarmers.clear();
    _notify('${lot.id} created: ${lot.totalQtl.toStringAsFixed(0)} qtl $crop from ${members.length} farmers.');
    notifyListeners();
    return lot.id;
  }

  /// Lots this farmer is a member of.
  List<PoolLot> get myLots => user == null ? [] : lots.where(isMember).toList();

  bool isMember(PoolLot l) =>
      (backend?.uid != null && l.memberUids.contains(backend!.uid)) || l.members.any((m) => m.farmerId == user?.id);

  /// An invited farmer agrees to join a pool.
  Future<String?> giveConsent(PoolLot lot) async {
    if (online) return backend!.giveConsent(lot.id);
    for (final m in lot.members.where((m) => m.farmerId == user?.id)) {
      m.consent = true;
    }
    if (lot.status == LotStatus.forming && lot.allConsented) lot.status = LotStatus.open;
    notifyListeners();
    return null;
  }

  // ------------------------------------------------------------ bidding
  /// NOTE: production bidding must be validated server-side (Cloud Functions).
  Future<String?> placeBid(PoolLot lot, double price, double qty, int validDays) async {
    if (price <= 0) return 'Invalid price';
    if (qty <= 0 || qty > lot.totalQtl) return 'Quantity must be 1–${lot.totalQtl.toStringAsFixed(0)} qtl';
    if (lot.status != LotStatus.open) return 'Bidding closed';
    if (online) return backend!.placeBid(lot.id, price, qty, validDays);
    lot.bids.add(Bid(
      id: 'B${_rnd.nextInt(99999)}',
      lotId: lot.id,
      buyerName: user?.orgName.isNotEmpty == true ? user!.orgName : (user?.name ?? 'Buyer'),
      pricePerQtl: price,
      quantityQtl: qty,
      validTill: DateTime.now().add(Duration(days: validDays)),
    ));
    _notify('New bid ₹${price.toStringAsFixed(0)}/qtl on ${lot.id}');
    notifyListeners();
    return null;
  }

  Future<String?> acceptBid(PoolLot lot, Bid bid) async {
    if (online) return backend!.acceptBid(lot.id, bid.id);
    for (final b in lot.bids) {
      b.accepted = false;
    }
    bid.accepted = true;
    lot.status = LotStatus.dealConfirmed;
    _notify('Deal confirmed on ${lot.id} at ₹${bid.pricePerQtl.toStringAsFixed(0)}/qtl');
    notifyListeners();
    return null;
  }

  // ------------------------------------------------------------ buyers
  Future<void> addRequirement(BuyerRequirement r) async {
    if (online) {
      await backend!.addRequirement(r);
    } else {
      requirements.insert(0, r);
    }
    _notify('Requirement posted: ${r.quantityQtl.toStringAsFixed(0)} qtl ${r.crop}');
    notifyListeners();
  }

  void _notify(String text) => notifications.insert(0, AppNotification(text));

  // ------------------------------------------------------------ seed (mock)
  /// Demo mode: give a new farmer one sample listing so the dashboard and the
  /// "create pool" flow have something to show straight away.
  void _seedOwnProduce() {
    final u = user;
    if (u == null || u.role != UserRole.farmer || produces.isNotEmpty) return;
    produces.add(Produce(
      id: 'P${100 + _rnd.nextInt(899)}',
      farmerId: u.id,
      farmerName: u.name,
      crop: 'Wheat',
      variety: 'HD-2967',
      quantityQtl: 60,
      harvestYear: DateTime.now().year,
      moisturePct: 11.8,
      grade: 'A',
      expectedPrice: 2600,
      lat: lat,
      lng: lng,
      village: u.village.isNotEmpty ? u.village : 'Gharaunda',
    ));
  }

  void _seed() {
    _seedOwnProduce();
    if (lots.isNotEmpty) return;
    final now = DateTime.now();
    lots.addAll([
      PoolLot(
        id: 'YKS-LOT-0001',
        crop: 'Wheat',
        variety: 'HD-2967',
        grade: 'A',
        region: 'Karnal, Haryana',
        lat: 29.70,
        lng: 76.97,
        collectionCenter: 'YKS Collection Point – Karnal',
        qualityNote: 'Moisture 11.5%, foreign matter 0.6%, broken 1.8% — Lab verified.',
        members: [
          PoolMember(farmerId: 'F101', farmerName: 'Ramesh Kumar', quantityQtl: 50, distanceKm: 3, consent: true),
          PoolMember(farmerId: 'F102', farmerName: 'Sukhwinder Singh', quantityQtl: 35, distanceKm: 5, consent: true),
          PoolMember(farmerId: 'F103', farmerName: 'Anita Devi', quantityQtl: 80, distanceKm: 9, consent: true),
          PoolMember(farmerId: 'F104', farmerName: 'Mahavir Saini', quantityQtl: 45, distanceKm: 7, consent: true),
        ],
        bids: [
          Bid(id: 'B1', lotId: 'YKS-LOT-0001', buyerName: 'Shree Ganesh Flour Mills', pricePerQtl: 2610, quantityQtl: 210,
              validTill: now.add(const Duration(days: 2))),
          Bid(id: 'B2', lotId: 'YKS-LOT-0001', buyerName: 'North Agro Traders', pricePerQtl: 2585, quantityQtl: 120,
              validTill: now.add(const Duration(days: 1))),
        ],
        reservePrice: 2575,
      ),
      PoolLot(
        id: 'YKS-LOT-0002',
        crop: 'Paddy (Basmati)',
        variety: 'Pusa 1121',
        grade: 'A',
        region: 'Kaithal, Haryana',
        lat: 29.80,
        lng: 76.40,
        qualityNote: 'Grain length 8.3 mm, moisture 14%. Lab verified.',
        members: [
          PoolMember(farmerId: 'F105', farmerName: 'Gurpreet Kaur', quantityQtl: 120, distanceKm: 2, consent: true),
          PoolMember(farmerId: 'F106', farmerName: 'Jagdish Rana', quantityQtl: 60, distanceKm: 18, consent: true),
        ],
        bids: [
          Bid(id: 'B3', lotId: 'YKS-LOT-0002', buyerName: 'Indus Rice Exports', pricePerQtl: 4020, quantityQtl: 180,
              validTill: now.add(const Duration(days: 3))),
        ],
      ),
      PoolLot(
        id: 'YKS-LOT-0003',
        crop: 'Mustard',
        variety: 'RH-725',
        grade: 'A',
        region: 'Panipat, Haryana',
        lat: 29.39,
        lng: 76.96,
        qualityNote: 'Oil content 40% (self-declared). Lab test booked.',
        members: [
          PoolMember(farmerId: 'F107', farmerName: 'Sunita Yadav', quantityQtl: 25, distanceKm: 1, consent: true),
          PoolMember(farmerId: 'F109', farmerName: 'Om Prakash', quantityQtl: 70, distanceKm: 6, consent: false),
        ],
        status: LotStatus.forming,
      ),
    ]);
    requirements.addAll([
      BuyerRequirement(id: 'R1', buyerName: 'Shree Ganesh Flour Mills', crop: 'Wheat', grade: 'A', quantityQtl: 500,
          deliveryLocation: 'Panipat, Haryana', targetPrice: 2600),
      BuyerRequirement(id: 'R2', buyerName: 'Indus Rice Exports', crop: 'Paddy (Basmati)', grade: 'A', quantityQtl: 1000,
          deliveryLocation: 'Kandla Port, Gujarat', targetPrice: 4000),
    ]);
  }
}
