// Shared domain constants. Crop names must match functions/logic.js COMMODITIES (the Firestore keys).
export const CROPS = [
  'Wheat', 'Paddy (Basmati)', 'Paddy (Non-Basmati)', 'Mustard', 'Bengal Gram', 'Maize',
  'Soybean', 'Bajra', 'Arhar (Tur)', 'Cotton', 'Onion', 'Potato',
] as const;
export type Crop = (typeof CROPS)[number];

export const CROP_HI: Record<string, string> = {
  'Wheat': 'गेहूं', 'Paddy (Basmati)': 'धान (बासमती)', 'Paddy (Non-Basmati)': 'धान (सामान्य)', 'Mustard': 'सरसों',
  'Bengal Gram': 'चना', 'Maize': 'मक्का', 'Soybean': 'सोयाबीन', 'Bajra': 'बाजरा', 'Arhar (Tur)': 'अरहर (तूर)',
  'Cotton': 'कपास', 'Onion': 'प्याज', 'Potato': 'आलू',
};

export const GRADES = ['A', 'B', 'C'] as const;
export type Grade = (typeof GRADES)[number];

export type Role = 'farmer' | 'buyer' | 'exporter' | 'agent' | 'admin';
export const SELF_ROLES: Role[] = ['farmer', 'buyer', 'exporter'];

export type PlaceType = 'farmer' | 'testingCenter' | 'collectionCenter' | 'logistics';
export const PARTNER_TYPES: PlaceType[] = ['testingCenter', 'collectionCenter', 'logistics'];

export type LotStatus = 'forming' | 'open' | 'dealConfirmed' | 'inTransit' | 'settled' | 'cancelled';
export const LOT_FLOW: LotStatus[] = ['forming', 'open', 'dealConfirmed', 'inTransit', 'settled'];

// Same defaults as functions/logic.js DEFAULT_FEES; live values come from Firestore config/fees.
export const DEFAULT_FEES = { transportRsPerQtlPerKm: 0.35, platformFeePercent: 1.5, logisticsRsPerQtl: 20 };
export type Fees = typeof DEFAULT_FEES;

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
];

// Default map centre when the user hasn't shared location (Karnal, Haryana — where sample partners are seeded).
export const DEFAULT_LOCATION = { lat: 29.6857, lng: 76.9905, label: 'Karnal, Haryana' };
