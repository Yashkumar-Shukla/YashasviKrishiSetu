// Central configuration, read from environment variables (see .env.example)
const fs = require('fs');
const path = require('path');

// Minimal .env loader (no extra dependency)
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const env = process.env;
module.exports = {
  port: Number(env.PORT || 8080),
  nodeEnv: env.NODE_ENV || 'development',
  publicUrl: env.PUBLIC_URL || 'https://yashasvikrishisetu.com',
  dbPath: env.DB_PATH || path.join(__dirname, '..', 'data', 'krishisetu.db'),
  tokenSecret: env.TOKEN_SECRET || 'dev-only-change-me',
  tokenTtlDays: Number(env.TOKEN_TTL_DAYS || 30),
  adminKey: env.ADMIN_KEY || '',
  // OTP: "console" (dev: OTP shown in API response + server log) or "msg91"
  otpProvider: env.OTP_PROVIDER || 'console',
  msg91AuthKey: env.MSG91_AUTH_KEY || '',
  msg91TemplateId: env.MSG91_TEMPLATE_ID || '',
  // Google Maps Platform (Geocoding + Places API New). Optional; app works without it.
  googleMapsKey: env.GOOGLE_MAPS_API_KEY || '',
  // Browser key (restricted to your domain) for the Google Maps embed. Optional.
  googleMapsBrowserKey: env.GOOGLE_MAPS_BROWSER_KEY || '',
  // data.gov.in API key for live Agmarknet mandi prices. Optional; demo data used without it.
  dataGovKey: env.DATA_GOV_IN_API_KEY || '',
  mandiResourceId: env.MANDI_RESOURCE_ID || '9ef84268-d588-465a-a308-a864a43d0070',
  mandiSyncHours: Number(env.MANDI_SYNC_HOURS || 6),
  usdInr: Number(env.USD_INR || 85),   // fallback ₹ per US$; live rate fetched when reachable
  seedDemo: (env.SEED_DEMO || 'true') === 'true',
  defaultTransportRate: Number(env.DEFAULT_TRANSPORT_RATE || 0.4), // ₹ per quintal per km (≈ ₹4 per tonne-km)
};
