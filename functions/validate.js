// Tiny input validators for callable functions (no dependency).
const str = (x, max) => (typeof x === 'string' ? x.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max) : null);
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const inIndia = (lat, lng) => lat !== null && lng !== null && lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98;
module.exports = { str, num, inIndia };
