import type { Timestamp } from 'firebase/firestore';
import type { Grade, LotStatus, PlaceType, Role } from '../lib/constants';

export interface UserProfile {
  uid: string;
  role: Role;
  publicId: string;
  name: string;
  mobile: string;
  state: string;
  district: string;
  village: string;
  landAcres: number;
  crops: string[];
  orgName: string;
  lat?: number;
  lng?: number;
  lang?: 'en' | 'hi';
  consentPooling?: boolean;
  createdAt?: Timestamp;
}

export interface Produce {
  id: string;
  farmerUid: string;
  farmerId: string;
  farmerName: string;
  crop: string;
  variety: string;
  quantityQtl: number;
  harvestYear: number;
  moisturePct: number;
  grade: Grade;
  labVerified: boolean;
  expectedPrice: number | null;
  lat: number;
  lng: number;
  village: string;
  status: 'listed' | 'pooled' | 'sold';
  lotId?: string;
  createdAt?: Timestamp;
}

export interface Place {
  id: string;
  type: PlaceType;
  name: string;
  lat: number;
  lng: number;
  address: string;
  phone: string;
  rating?: number;
  services?: string[];
  capacity?: string;
  ratePerKm?: number;
  active?: boolean;
  sample?: boolean;
  ownerUid?: string;
  produceId?: string;
  crop?: string;
  grade?: Grade;
  quantityQtl?: number;
  source?: 'yks' | 'google';
  mapsUrl?: string;
}

export interface PoolMember { farmerId: string; quantityQtl: number; distanceKm: number; consent: boolean; declined?: boolean }

/** Stored in lots/{lotId}/bids — readable only by the bidder, the pool's farmers and admins. */
export interface Bid {
  id: string;
  lotId: string;
  buyerUid: string;
  buyerName: string;
  pricePerQtl: number;
  quantityQtl: number;
  validTill: Timestamp;
  placedAt: Timestamp;
  accepted: boolean;
}

export interface Lot {
  id: string;
  crop: string;
  grade: Grade;
  variety: string;
  region: string;
  collectionCenter: string | null;
  lat: number | null;
  lng: number | null;
  members: PoolMember[];
  memberUids: string[];
  totalQtl: number;
  bestBid?: number | null;
  bidCount?: number;
  acceptedBidId?: string;
  dealPrice?: number;
  dealQtl?: number;
  status: LotStatus;
  qualityNote: string;
  createdBy: string;
  winnerUid?: string;
  createdAt?: Timestamp;
  closesAt?: Timestamp;
  dealAt?: Timestamp;
}

export interface Requirement {
  id: string;
  buyerUid: string;
  buyerName: string;
  crop: string;
  grade: Grade;
  quantityQtl: number;
  deliveryLocation: string;
  targetPrice: number | null;
  postedAt?: Timestamp;
}

export interface Settlement {
  lotId: string;
  buyerUid: string;
  buyerName: string;
  pricePerQtl: number;
  quantityQtl: number;
  memberUids: string[];
  sale: number;
  fee: number;
  logistics: number;
  net: number;
  platformFeePercent: number;
  logisticsRsPerQtl: number;
  shares: { farmerId: string; quantityQtl: number; pooledQtl?: number; amount: number; paymentStatus: 'pending' | 'paid'; paidAt?: Timestamp | Date; paymentRef?: string; paymentMethod?: string }[];
  /** 'statement' = who is owed what. It is NOT a payment; paymentStatus says what has actually been paid. */
  recordType?: 'statement';
  paymentStatus?: 'pending' | 'partial' | 'paid';
  status?: LotStatus;
  createdAt?: Timestamp;
}

export interface MarketPrice { modal: number; min: number; max: number; state: string; district: string; variety?: string; lat?: number; lng?: number }
export interface MandiDay { date: string; markets: Record<string, MarketPrice>; demo?: boolean }

export interface ExportPrice {
  id: string;
  commodity: string;
  product: string;
  destination: string;
  fobUsdPerMt: number;
  priceDate: string;
  source: string;
  note?: string;
  processingCostPerQtl?: number;
  portCostPerQtl?: number;
  exporterMarginPct?: number;
  demo?: boolean;
}

export interface AppNotification { id: string; title: string; body: string; titleHi?: string; bodyHi?: string; link?: string; read: boolean; createdAt?: Timestamp }

export interface Enquiry { id: string; name: string; phone: string; email: string; role: string; message: string; status: 'new' | 'contacted' | 'closed'; createdAt?: Timestamp }
