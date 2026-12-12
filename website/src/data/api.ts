// Firestore + Cloud Functions access, one function per operation. Pages never touch Firebase directly.
import {
  addDoc, collection, collectionGroup, deleteDoc, doc, documentId, getDoc, getDocs, limit, orderBy, query, serverTimestamp,
  setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { firestore, functions } from '../lib/firebase';
import { latBand, type LatLng } from '../lib/geo';
import type { Fees, PlaceType, Role } from '../lib/constants';
import { clean } from '../lib/validation';
import { as } from './hooks';
import type { ExportPrice, MandiDay, Place, Produce, Requirement, UserProfile } from './types';

const db = () => firestore();
export const call = async <T = unknown>(name: string, data?: unknown): Promise<T> =>
  (await httpsCallable(functions(), name)(data)).data as T;

// ------------------------------------------------------------------ refs (used with useDoc/useQuery)
export const refs = {
  user: (uid: string) => doc(db(), 'users', uid),
  fees: () => doc(db(), 'config', 'fees'),
  fx: () => doc(db(), 'config', 'fx'),
  mandiSync: () => doc(db(), 'config', 'mandi_sync'),
  lot: (id: string) => doc(db(), 'lots', id),
  lotNames: (id: string) => doc(db(), 'lots', id, 'private', 'names'),
  // Bids: members/admins may list all bids of a lot; a buyer may only query their own (rules enforce it).
  lotBids: (id: string) => query(collection(db(), 'lots', id, 'bids'), orderBy('pricePerQtl', 'desc'), limit(200)),
  myLotBids: (id: string, uid: string) => query(collection(db(), 'lots', id, 'bids'), where('buyerUid', '==', uid), limit(50)),
  myBids: (uid: string) => query(collectionGroup(db(), 'bids'), where('buyerUid', '==', uid), limit(300)),
  settlement: (lotId: string) => doc(db(), 'settlements', lotId),
  myProduce: (uid: string) => query(collection(db(), 'produce'), where('farmerUid', '==', uid), orderBy('createdAt', 'desc'), limit(100)),
  openLots: () => query(collection(db(), 'lots'), where('status', '==', 'open'), orderBy('createdAt', 'desc'), limit(100)),
  myLots: (uid: string) => query(collection(db(), 'lots'), where('memberUids', 'array-contains', uid), orderBy('createdAt', 'desc'), limit(100)),
  wonLots: (uid: string) => query(collection(db(), 'lots'), where('winnerUid', '==', uid), orderBy('createdAt', 'desc'), limit(100)),
  allLots: () => query(collection(db(), 'lots'), orderBy('createdAt', 'desc'), limit(200)),
  requirements: () => query(collection(db(), 'requirements'), orderBy('postedAt', 'desc'), limit(100)),
  mySettlementsFarmer: (uid: string) => query(collection(db(), 'settlements'), where('memberUids', 'array-contains', uid), limit(100)),
  mySettlementsBuyer: (uid: string) => query(collection(db(), 'settlements'), where('buyerUid', '==', uid), limit(100)),
  allSettlements: () => query(collection(db(), 'settlements'), limit(200)),
  notifications: (uid: string) => query(collection(db(), 'users', uid, 'notifications'), orderBy('createdAt', 'desc'), limit(50)),
  unread: (uid: string) => query(collection(db(), 'users', uid, 'notifications'), where('read', '==', false), limit(50)),
  exportPrices: () => query(collection(db(), 'export_prices'), orderBy('commodity'), limit(200)),
  partners: (type: PlaceType) => query(collection(db(), 'places'), where('type', '==', type), limit(500)),
  users: () => query(collection(db(), 'users'), orderBy('createdAt', 'desc'), limit(300)),
  allProduce: () => query(collection(db(), 'produce'), orderBy('createdAt', 'desc'), limit(300)),
  enquiries: () => query(collection(db(), 'enquiries'), orderBy('createdAt', 'desc'), limit(200)),
};

// ------------------------------------------------------------------ profile
export async function loadProfile(uid: string): Promise<UserProfile | null> {
  const s = await getDoc(refs.user(uid));
  return s.exists() ? ({ uid, ...s.data() } as UserProfile) : null;
}

export async function createProfile(uid: string, p: Omit<UserProfile, 'uid' | 'createdAt'>) {
  await setDoc(refs.user(uid), { ...p, name: clean(p.name, 80), orgName: clean(p.orgName, 120), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

/** Profile edits (role cannot change here: rules reject it). */
export async function updateProfile(uid: string, patch: Partial<Omit<UserProfile, 'uid' | 'role' | 'publicId'>>) {
  await setDoc(refs.user(uid), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
}

export const saveLocation = (uid: string, p: LatLng) => updateProfile(uid, { lat: p.lat, lng: p.lng });

// ------------------------------------------------------------------ produce
export async function addProduce(owner: UserProfile, p: Omit<Produce, 'id' | 'farmerUid' | 'farmerId' | 'farmerName' | 'labVerified' | 'status' | 'createdAt'>) {
  const ref = doc(collection(db(), 'produce'));
  const batch = writeBatch(db());
  batch.set(ref, {
    ...p, variety: clean(p.variety, 60), village: clean(p.village, 80),
    farmerUid: owner.uid, farmerId: owner.publicId, farmerName: owner.name,
    labVerified: false, status: 'listed', createdAt: serverTimestamp(),
  });
  // Discoverable by nearby farmers for pooling (only farmers/admin can read farmer places — firestore.rules).
  if (owner.consentPooling !== false) {
    batch.set(doc(db(), 'places', `produce_${ref.id}`), {
      type: 'farmer', ownerUid: owner.uid, produceId: ref.id, name: owner.name,
      lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100, // ~1 km: never the exact farm
      address: [owner.village, owner.district].filter(Boolean).join(', '),
      phone: owner.mobile ? `+91${owner.mobile}` : '',
      crop: p.crop, grade: p.grade, quantityQtl: p.quantityQtl, active: true,
    });
  }
  await batch.commit();
  return ref.id;
}

export async function removeProduce(id: string) {
  const batch = writeBatch(db());
  batch.delete(doc(db(), 'produce', id));
  batch.delete(doc(db(), 'places', `produce_${id}`));
  await batch.commit();
}

// ------------------------------------------------------------------ places (nearby)
export async function placesNear(type: PlaceType, at: LatLng, radiusKm: number, excludeUid?: string): Promise<Place[]> {
  const band = latBand(at.lat, radiusKm);
  const snap = await getDocs(query(collection(db(), 'places'), where('type', '==', type),
    where('lat', '>=', band.min), where('lat', '<=', band.max), limit(300)));
  return snap.docs.map((d) => as<Place>(d.id, d.data()))
    .filter((p) => p.active !== false && (!excludeUid || p.ownerUid !== excludeUid));
}

export async function googlePlaces(type: PlaceType, at: LatLng, radiusKm: number) {
  return call<{ configured: boolean; places: Place[] }>('nearbyGooglePlaces', { type, lat: at.lat, lng: at.lng, radiusKm });
}

export async function reverseGeocode(at: LatLng) {
  return call<{ configured: boolean; state?: string; district?: string; village?: string; address?: string }>('reverseGeocode', at);
}

export async function savePartner(p: Partial<Place> & { type: PlaceType }, id?: string) {
  const data = {
    type: p.type, name: clean(p.name ?? '', 120), address: clean(p.address ?? '', 200), phone: clean(p.phone ?? '', 20),
    lat: Number(p.lat), lng: Number(p.lng), services: (p.services ?? []).map((s) => clean(s, 40)).filter(Boolean).slice(0, 20),
    capacity: clean(p.capacity ?? '', 60), ratePerKm: p.ratePerKm == null || Number.isNaN(Number(p.ratePerKm)) ? null : Number(p.ratePerKm),
    rating: p.rating ?? null, active: p.active !== false, updatedAt: serverTimestamp(),
  };
  if (id) await setDoc(doc(db(), 'places', id), data, { merge: true });
  else await addDoc(collection(db(), 'places'), { ...data, createdAt: serverTimestamp() });
}
export const deletePartner = (id: string) => deleteDoc(doc(db(), 'places', id));

// ------------------------------------------------------------------ pools, bids, deals (Cloud Functions)
export const createPool = (d: { crop: string; grade: string; variety: string; ownProduceId: string; placeIds: string[]; lat: number; lng: number; region: string; collectionCenter: string | null }) =>
  call<{ lotId: string; totalQtl: number }>('createPool', d);
export const giveConsent = (lotId: string) => call('giveConsent', { lotId });
export const declineConsent = (lotId: string) => call('declineConsent', { lotId });
export const placeBid = (lotId: string, pricePerQtl: number, quantityQtl: number, validDays: number) =>
  call('placeBid', { lotId, pricePerQtl, quantityQtl, validDays });
export const acceptBid = (lotId: string, bidId: string) => call('acceptBid', { lotId, bidId });

// ------------------------------------------------------------------ requirements
export async function addRequirement(owner: UserProfile, r: Omit<Requirement, 'id' | 'buyerUid' | 'buyerName' | 'postedAt'>) {
  await addDoc(collection(db(), 'requirements'), {
    ...r, deliveryLocation: clean(r.deliveryLocation, 120),
    buyerUid: owner.uid, buyerName: owner.orgName || owner.name, postedAt: serverTimestamp(),
  });
}
export const deleteRequirement = (id: string) => deleteDoc(doc(db(), 'requirements', id));

// ------------------------------------------------------------------ mandi prices (public)
export async function mandiHistory(crop: string, days = 30): Promise<MandiDay[]> {
  // Day docs are named yyyy-mm-dd. Firestore can't scan document ids in descending order, so read an
  // ascending window that is wide enough for gaps (holidays, missed imports) and keep the newest `days`.
  const from = new Date(Date.now() - days * 2 * 86_400_000).toISOString().slice(0, 10);
  const snap = await getDocs(query(collection(db(), 'mandi_prices', crop, 'days'), where(documentId(), '>=', from), orderBy(documentId()), limit(days * 2)));
  return snap.docs.slice(-days).map((d) => ({ date: d.id, markets: (d.data().markets ?? {}) as MandiDay['markets'], demo: d.data().demo === true }))
    .filter((d) => Object.keys(d.markets).length > 0);
}
export async function mandiMeta(crop: string) {
  const s = await getDoc(doc(db(), 'mandi_prices', crop));
  return s.exists() ? (s.data() as { lastDate?: string; markets?: number; demo?: boolean }) : null;
}

// ------------------------------------------------------------------ export prices
export async function exportPricesFor(commodity: string): Promise<ExportPrice[]> {
  const snap = await getDocs(query(collection(db(), 'export_prices'), where('commodity', '==', commodity), limit(50)));
  return snap.docs.map((d) => as<ExportPrice>(d.id, d.data()));
}
export async function saveExportPrice(p: Omit<ExportPrice, 'id'>, id?: string) {
  const data = { ...p, product: clean(p.product, 120), destination: clean(p.destination, 80), source: clean(p.source, 80), note: clean(p.note ?? '', 300), demo: false, updatedAt: serverTimestamp() };
  if (id) await setDoc(doc(db(), 'export_prices', id), data, { merge: true });
  else await addDoc(collection(db(), 'export_prices'), data);
}
export const deleteExportPrice = (id: string) => deleteDoc(doc(db(), 'export_prices', id));

// ------------------------------------------------------------------ notifications
export const markRead = (uid: string, id: string) => updateDoc(doc(db(), 'users', uid, 'notifications', id), { read: true });
export async function markAllRead(uid: string, ids: string[]) {
  const batch = writeBatch(db());
  ids.slice(0, 450).forEach((id) => batch.update(doc(db(), 'users', uid, 'notifications', id), { read: true }));
  await batch.commit();
}

// ------------------------------------------------------------------ public contact form
export const submitEnquiry = (d: { name: string; phone: string; email: string; role: string; message: string; website?: string }) =>
  call<{ ok: boolean }>('submitEnquiry', d);

// ------------------------------------------------------------------ admin
export const saveFees = (f: Fees, uid: string) => setDoc(refs.fees(), { ...f, updatedBy: uid, updatedAt: serverTimestamp() }, { merge: true });
export const saveFx = (usdInr: number, uid: string) => setDoc(refs.fx(), { usdInr, source: 'admin', updatedBy: uid, updatedAt: serverTimestamp() }, { merge: true });
export const adminSetRole = (uid: string, role: Role) => call('adminSetRole', { uid, role });
export const adminVerifyProduce = (produceId: string, verified: boolean, note: string) => call('adminVerifyProduce', { produceId, verified, note });
export const adminUpdateLot = (lotId: string, status: string) => call('adminUpdateLot', { lotId, status });
export const adminMarkPayment = (lotId: string, farmerId: string, paid: boolean, reference = '', method = 'bank') =>
  call('adminMarkPayment', { lotId, farmerId, paid, reference, method });
export const adminRunMandiImport = () => call<Record<string, unknown>>('fetchMandiPricesNow');
export const adminSetEnquiryStatus = (id: string, status: string) => updateDoc(doc(db(), 'enquiries', id), { status });
