// Demo partners/farmers so the map is populated in development. All flagged is_demo=1 and shown as "Demo" in the UI.
const db = require('../db');
const { seedDemoPrices } = require('./mandi');
const { seedExportDemo } = require('./export');

function seedDemo() {
  if (!db.prepare('SELECT 1 FROM partners LIMIT 1').get()) {
    const P = db.prepare('INSERT INTO partners(type,name,address,district,state,lat,lng,phone,services,capacity,rate_per_qtl_km,verified,is_demo) VALUES(?,?,?,?,?,?,?,?,?,?,?,1,1)');
    const rows = [
      ['testing', 'Demo Grain Quality Lab - Khanna', 'GT Road, Khanna', 'Ludhiana', 'Punjab', 30.705, 76.215, '9000000001', 'Moisture, protein, foreign matter, grading', null, null],
      ['testing', 'Demo Agri Testing Centre - Karnal', 'Sector 12, Karnal', 'Karnal', 'Haryana', 29.69, 76.98, '9000000002', 'Basmati purity, pesticide residue', null, null],
      ['testing', 'Demo Seed & Grain Lab - Meerut', 'Mawana Rd, Meerut', 'Meerut', 'Uttar Pradesh', 28.99, 77.70, '9000000003', 'Moisture, gluten, grading', null, null],
      ['collection', 'Demo FPO Collection Centre - Khanna', 'New Anaj Mandi, Khanna', 'Ludhiana', 'Punjab', 30.698, 76.225, '9000000011', 'Storage, weighing, bagging', '5000 qtl', null],
      ['collection', 'Demo Warehouse - Karnal', 'Taraori Rd, Karnal', 'Karnal', 'Haryana', 29.71, 77.00, '9000000012', 'Godown, cleaning, sorting', '12000 qtl', null],
      ['collection', 'Demo Collection Point - Meerut', 'Mandi Samiti, Meerut', 'Meerut', 'Uttar Pradesh', 28.97, 77.72, '9000000013', 'Weighing, storage', '3000 qtl', null],
      ['logistics', 'Demo Kisan Transport - Ludhiana', 'Transport Nagar, Ludhiana', 'Ludhiana', 'Punjab', 30.88, 75.88, '9000000021', 'Truck 10T / 20T, tractor trolley', null, 0.38],
      ['logistics', 'Demo Haryana Carriers - Karnal', 'GT Road, Karnal', 'Karnal', 'Haryana', 29.67, 77.00, '9000000022', 'Truck 10T / 25T', null, 0.35],
      ['logistics', 'Demo Western UP Logistics - Meerut', 'Delhi Rd, Meerut', 'Meerut', 'Uttar Pradesh', 28.96, 77.69, '9000000023', 'Mini truck, truck 20T', null, 0.42],
    ];
    db.tx(() => rows.forEach((r) => P.run(...r)));
  }
  if (!db.prepare('SELECT 1 FROM users WHERE is_demo=1').get()) {
    const U = db.prepare(`INSERT INTO users(phone,farmer_code,name,role,state,district,village,lat,lng,is_demo) VALUES(?,?,?,'farmer',?,?,?,?,?,1)`);
    const Pr = db.prepare('INSERT INTO produce(farmer_id,crop,variety,grade,quantity_qtl,moisture,harvest_year,expected_price) VALUES(?,?,?,?,?,?,?,?)');
    const farmers = [
      ['Demo Farmer Gurmeet', 'Punjab', 'Ludhiana', 'Samrala', 30.83, 76.19, 'Wheat', 'PBW 343', 'A', 50, 11.5, 2450],
      ['Demo Farmer Harjit', 'Punjab', 'Ludhiana', 'Doraha', 30.80, 76.02, 'Wheat', 'PBW 343', 'A', 35, 11.8, 2440],
      ['Demo Farmer Balwinder', 'Punjab', 'Ludhiana', 'Payal', 30.65, 76.10, 'Wheat', 'HD 2967', 'A', 80, 11.2, 2460],
      ['Demo Farmer Sukhdev', 'Punjab', 'Fatehgarh Sahib', 'Sirhind', 30.64, 76.38, 'Wheat', 'PBW 343', 'A', 45, 12.0, 2430],
      ['Demo Farmer Ramesh', 'Haryana', 'Karnal', 'Nilokheri', 29.84, 76.93, 'Rice', 'Pusa Basmati 1121', 'A', 60, 13.0, 4200],
      ['Demo Farmer Suresh', 'Haryana', 'Karnal', 'Indri', 29.87, 77.00, 'Rice', 'Pusa Basmati 1121', 'A', 40, 13.2, 4180],
    ];
    db.tx(() => farmers.forEach((f, i) => {
      const id = Number(U.run('9100000' + String(100 + i), 'KSD' + (100 + i), f[0], f[1], f[2], f[3], f[4], f[5]).lastInsertRowid);
      Pr.run(id, f[6], f[7], f[8], f[9], f[10], 2026, f[11]);
    }));
  }
  seedDemoPrices();
  seedExportDemo();
}
module.exports = { seedDemo };
