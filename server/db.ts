import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export const UPLOADS_PATH = UPLOADS_DIR;
export const db = new Database(path.join(DATA_DIR, 'marketplace.db'));

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK(role IN ('farmer', 'buyer', 'admin')),
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      location TEXT NOT NULL,
      lat REAL NOT NULL DEFAULT 17.3850,
      lng REAL NOT NULL DEFAULT 78.4867,
      farm_name TEXT DEFAULT '',
      farm_size TEXT DEFAULT '',
      farm_bio TEXT DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_config (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      passcode_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      unit TEXT NOT NULL DEFAULT 'kg',
      quantity INTEGER NOT NULL DEFAULT 0,
      image_url TEXT NOT NULL,
      harvest_date TEXT NOT NULL,
      origin TEXT NOT NULL,
      organic INTEGER NOT NULL DEFAULT 1,
      qr_code TEXT NOT NULL UNIQUE,
      bulk_min_qty INTEGER NOT NULL DEFAULT 25,
      bulk_price REAL NOT NULL DEFAULT 0,
      subscription_available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_type TEXT NOT NULL DEFAULT 'standard',
      subscription_cadence TEXT NOT NULL DEFAULT 'none',
      status TEXT NOT NULL DEFAULT 'Order Placed',
      total_amount REAL NOT NULL,
      delivery_address TEXT NOT NULL,
      delivery_phone TEXT NOT NULL,
      notes TEXT DEFAULT '',
      invoice_number TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit TEXT NOT NULL,
      unit_price REAL NOT NULL,
      subtotal REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      comment TEXT NOT NULL,
      is_complaint INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      UNIQUE(buyer_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS saved_farmers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(buyer_id, farmer_id)
    );

    CREATE TABLE IF NOT EXISTS donations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_name TEXT NOT NULL,
      category TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit TEXT NOT NULL DEFAULT 'kg',
      expiry_note TEXT NOT NULL,
      pickup_location TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Available',
      ngo_name TEXT DEFAULT '',
      ngo_contact TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'order',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS market_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      commodity TEXT NOT NULL,
      category TEXT NOT NULL,
      market_name TEXT NOT NULL,
      location TEXT NOT NULL,
      min_price REAL NOT NULL,
      modal_price REAL NOT NULL,
      max_price REAL NOT NULL,
      unit TEXT NOT NULL DEFAULT 'kg',
      source_label TEXT NOT NULL DEFAULT 'Admin-verified Mandi Rate',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS group_buys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      organizer_name TEXT NOT NULL,
      neighborhood TEXT NOT NULL,
      target_qty INTEGER NOT NULL,
      current_qty INTEGER NOT NULL DEFAULT 0,
      discount_percent INTEGER NOT NULL DEFAULT 12,
      expires_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open'
    );
  `);

  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (userCount === 0) {
    seedInitialData();
  } else {
    syncSeededProduceCatalog();
  }
}

function syncSeededProduceCatalog(): void {
  const updates: Array<[string, string, string, string, string]> = [
    ['KD-BATCH-TOM-2026-01', 'Fresh Red Tomatoes', 'Vegetables', 'Juicy vine-ripened red tomatoes harvested fresh every morning.', '/src/assets/images/item_tomatoes_1796288854656.jpg'],
    ['KD-BATCH-OKR-2026-02', 'Fresh Farm Potatoes', 'Vegetables', 'Clean, earthy brown potatoes ideal for daily cooking and roasting.', '/src/assets/images/item_potatoes_1796288855632.jpg'],
    ['KD-BATCH-PAL-2026-03', 'Fresh Red Onions', 'Vegetables', 'Crisp, aromatic red onions cured naturally on the farm.', '/src/assets/images/item_onions_1796288855611.jpg'],
    ['KD-BATCH-MNG-2026-04', 'Sweet Ripe Mangoes', 'Fruits', 'Naturally tree-ripened sweet mangoes from Krishna Orchard.', '/src/assets/images/produce_fruits_1796284564722.jpg'],
    ['KD-BATCH-POM-2026-05', 'Crisp Red Apples', 'Fruits', 'Sweet, crunchy red apples picked fresh and packed without wax.', '/src/assets/images/item_apples_1796288853030.jpg'],
    ['KD-BATCH-BAN-2026-06', 'Ripe Yellow Bananas', 'Fruits', 'Sweet yellow banana bunches ideal for breakfast and smoothies.', '/src/assets/images/item_bananas_1796288855637.jpg'],
    ['KD-BATCH-RCE-2026-07', 'White Rice (Sona Masoori)', 'Grains', 'Lightweight aromatic daily white rice milled in small batches.', '/src/assets/images/produce_grains_1796284564282.jpg'],
    ['KD-BATCH-DAL-2026-08', 'Red Lentils (Masoor Dal)', 'Pulses', 'Protein-rich split red lentils cleaned without artificial polish.', '/src/assets/images/produce_grains_1796284564282.jpg'],
    ['KD-BATCH-WHT-2026-09', 'Fresh Orange Carrots', 'Vegetables', 'Sweet, crunchy farm carrots pulled fresh with leafy tops.', '/src/assets/images/item_carrots_1796288855130.jpg'],
    ['KD-BATCH-TUR-2026-10', 'Fresh Spinach & Green Okra', 'Vegetables', 'Morning-cut baby spinach leaves and tender green okra.', '/src/assets/images/produce_vegetables_1796284564616.jpg'],
  ];
  const stmt = db.prepare('UPDATE products SET name = ?, category = ?, description = ?, image_url = ? WHERE qr_code = ?');
  for (const [qr, name, category, desc, img] of updates) {
    stmt.run(name, category, desc, img, qr);
  }
}

function seedInitialData(): void {
  const demoPassHash = hashPassword('demo-session-only');

  const insertUser = db.prepare(`
    INSERT INTO users (role, name, email, phone, password_hash, location, lat, lng, farm_name, farm_size, farm_bio, verified, is_demo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const f1 = insertUser.run(
    'farmer',
    'Ramesh Naidu',
    'ramesh.farm@kisandirect.local',
    '+91 98480 11223',
    demoPassHash,
    'Chevella, Telangana',
    17.3065,
    78.1347,
    'Deccan Green Acres',
    '4.5 Acres',
    'Natural compost-grown tomatoes, leafy greens, and seasonal vegetables harvested every morning at dawn.',
    1,
    1
  ).lastInsertRowid as number;

  const f2 = insertUser.run(
    'farmer',
    'Lakshmi Devi',
    'lakshmi.farm@kisandirect.local',
    '+91 94401 33445',
    demoPassHash,
    'Nuzvid, Andhra Pradesh',
    16.7889,
    80.8473,
    'Krishna Orchard Collective',
    '6.0 Acres',
    'Third-generation orchard growing tree-ripened Alphonso & Banganapalli mangoes, pomegranates, and bananas.',
    1,
    0
  ).lastInsertRowid as number;

  const f3 = insertUser.run(
    'farmer',
    'Basavaraj Gowda',
    'basava.farm@kisandirect.local',
    '+91 99002 55667',
    demoPassHash,
    'Kolar, Karnataka',
    13.1362,
    78.1291,
    'Nandi Valley Grains & Pulses',
    '8.0 Acres',
    'Zero-pesticide Sona Masoori paddy, red lentils, and heirloom millets sun-dried on stone threshing floors.',
    1,
    0
  ).lastInsertRowid as number;

  const f4 = insertUser.run(
    'farmer',
    'Selvamani Murugan',
    'selvamani.farm@kisandirect.local',
    '+91 97890 77889',
    demoPassHash,
    'Pollachi, Tamil Nadu',
    10.6609,
    77.0048,
    'Western Ghats Spice & Banana Farm',
    '3.2 Acres',
    'Smallholder family farm producing turmeric, green cardamom, tender okra, and hill bananas.',
    0,
    0
  ).lastInsertRowid as number;

  const b1 = insertUser.run(
    'buyer',
    'Ananya Sharma',
    'ananya.buyer@kisandirect.local',
    '+91 91210 44556',
    demoPassHash,
    'Jubilee Hills, Hyderabad',
    17.4326,
    78.4071,
    '',
    '',
    '',
    1,
    1
  ).lastInsertRowid as number;

  const b2 = insertUser.run(
    'buyer',
    'Sri Sai Kitchen & Hotel',
    'procurement@srisaihotel.local',
    '+91 90001 88990',
    demoPassHash,
    'Madhapur, Hyderabad',
    17.4486,
    78.3908,
    '',
    '',
    '',
    1,
    0
  ).lastInsertRowid as number;

  const insertProduct = db.prepare(`
    INSERT INTO products (farmer_id, name, category, description, price, unit, quantity, image_url, harvest_date, origin, organic, qr_code, bulk_min_qty, bulk_price, subscription_available)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tomatoImg = '/src/assets/images/item_tomatoes_1796288854656.jpg';
  const appleImg = '/src/assets/images/item_apples_1796288853030.jpg';
  const bananaImg = '/src/assets/images/item_bananas_1796288855637.jpg';
  const potatoImg = '/src/assets/images/item_potatoes_1796288855632.jpg';
  const onionImg = '/src/assets/images/item_onions_1796288855611.jpg';
  const carrotImg = '/src/assets/images/item_carrots_1796288855130.jpg';
  const vegImg = '/src/assets/images/produce_vegetables_1796284564616.jpg';
  const fruitImg = '/src/assets/images/produce_fruits_1796284564722.jpg';
  const grainImg = '/src/assets/images/produce_grains_1796284564282.jpg';

  const p1 = insertProduct.run(
    f1,
    'Fresh Red Tomatoes',
    'Vegetables',
    'Juicy vine-ripened red tomatoes harvested fresh every morning.',
    38,
    'kg',
    180,
    tomatoImg,
    '2026-12-02',
    'Chevella Red Soil Plot #4',
    1,
    'KD-BATCH-TOM-2026-01',
    25,
    32,
    1
  ).lastInsertRowid as number;

  const p2 = insertProduct.run(
    f1,
    'Fresh Farm Potatoes',
    'Vegetables',
    'Clean, earthy brown potatoes ideal for daily cooking and roasting.',
    34,
    'kg',
    140,
    potatoImg,
    '2026-12-02',
    'Chevella Plot #2',
    1,
    'KD-BATCH-OKR-2026-02',
    20,
    29,
    1
  ).lastInsertRowid as number;

  const p3 = insertProduct.run(
    f1,
    'Fresh Red Onions',
    'Vegetables',
    'Crisp, aromatic red onions cured naturally on the farm.',
    42,
    'kg',
    110,
    onionImg,
    '2026-12-02',
    'Chevella Shade Net #1',
    1,
    'KD-BATCH-PAL-2026-03',
    30,
    36,
    1
  ).lastInsertRowid as number;

  const p4 = insertProduct.run(
    f2,
    'Sweet Ripe Mangoes',
    'Fruits',
    'Naturally tree-ripened sweet mangoes from Krishna Orchard.',
    145,
    'kg',
    120,
    fruitImg,
    '2026-12-01',
    'Nuzvid Block B Orchard',
    1,
    'KD-BATCH-MNG-2026-04',
    20,
    125,
    0
  ).lastInsertRowid as number;

  const p5 = insertProduct.run(
    f2,
    'Crisp Red Apples',
    'Fruits',
    'Sweet, crunchy red apples picked fresh and packed without wax.',
    140,
    'kg',
    85,
    appleImg,
    '2026-12-01',
    'Nuzvid Drip Block C',
    1,
    'KD-BATCH-POM-2026-05',
    15,
    122,
    1
  ).lastInsertRowid as number;

  const p6 = insertProduct.run(
    f2,
    'Ripe Yellow Bananas',
    'Fruits',
    'Sweet yellow banana bunches ideal for breakfast and smoothies.',
    52,
    'dozen',
    0,
    bananaImg,
    '2026-11-29',
    'Nuzvid Riverbank Plot',
    1,
    'KD-BATCH-BAN-2026-06',
    20,
    44,
    1
  ).lastInsertRowid as number;

  const p7 = insertProduct.run(
    f3,
    'White Rice (Sona Masoori)',
    'Grains',
    'Lightweight aromatic daily white rice milled in small batches.',
    68,
    'kg',
    420,
    grainImg,
    '2026-11-20',
    'Kolar Paddy Fields',
    1,
    'KD-BATCH-RCE-2026-07',
    50,
    60,
    1
  ).lastInsertRowid as number;

  const p8 = insertProduct.run(
    f3,
    'Red Lentils (Masoor Dal)',
    'Pulses',
    'Protein-rich split red lentils cleaned without artificial polish.',
    118,
    'kg',
    210,
    grainImg,
    '2026-11-24',
    'Kolar Rainfed Terrace',
    1,
    'KD-BATCH-DAL-2026-08',
    25,
    105,
    1
  ).lastInsertRowid as number;

  const p9 = insertProduct.run(
    f3,
    'Fresh Orange Carrots',
    'Vegetables',
    'Sweet, crunchy farm carrots pulled fresh with leafy tops.',
    48,
    'kg',
    160,
    carrotImg,
    '2026-12-01',
    'Kolar North Ridge',
    1,
    'KD-BATCH-WHT-2026-09',
    25,
    40,
    1
  ).lastInsertRowid as number;

  const p10 = insertProduct.run(
    f4,
    'Fresh Spinach & Green Okra',
    'Vegetables',
    'Morning-cut baby spinach leaves and tender green okra.',
    36,
    'kg',
    75,
    vegImg,
    '2026-12-01',
    'Pollachi Foothill Plot',
    1,
    'KD-BATCH-TUR-2026-10',
    15,
    30,
    1
  ).lastInsertRowid as number;

  // Orders across stages so tracking, analytics, and Gemini demand prediction have rich real data
  const insertOrder = db.prepare(`
    INSERT INTO orders (order_number, buyer_id, farmer_id, order_type, subscription_cadence, status, total_amount, delivery_address, delivery_phone, notes, invoice_number, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertItem = db.prepare(`
    INSERT INTO order_items (order_id, product_id, product_name, quantity, unit, unit_price, subtotal)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const o1 = insertOrder.run(
    'ORD-2026-1041',
    b1,
    f1,
    'standard',
    'none',
    'Out for Delivery',
    352,
    'Plot 42, Road No 12, Jubilee Hills, Hyderabad',
    '+91 91210 44556',
    'Please deliver before 9 AM.',
    'INV-2026-1041',
    '2026-12-02 07:15:00',
    '2026-12-02 10:30:00'
  ).lastInsertRowid as number;
  insertItem.run(o1, p1, 'Vine-Ripened Country Tomatoes', 5, 'kg', 38, 190);
  insertItem.run(o1, p2, 'Tender Green Okra (Bhindi)', 3, 'kg', 46, 138);
  insertItem.run(o1, p3, 'Organic Baby Spinach (Palak)', 1, 'bunch', 24, 24);

  const o2 = insertOrder.run(
    'ORD-2026-1038',
    b1,
    f3,
    'subscription',
    'monthly',
    'Delivered',
    1270,
    'Plot 42, Road No 12, Jubilee Hills, Hyderabad',
    '+91 91210 44556',
    'Monthly grain refill',
    'INV-2026-1038',
    '2026-11-26 09:00:00',
    '2026-11-28 16:40:00'
  ).lastInsertRowid as number;
  insertItem.run(o2, p7, 'Aged Sona Masoori Rice', 10, 'kg', 68, 680);
  insertItem.run(o2, p8, 'Unpolished Red Masoor Dal', 5, 'kg', 118, 590);

  const o3 = insertOrder.run(
    'ORD-2026-1044',
    b2,
    f1,
    'bulk',
    'none',
    'Order Placed',
    1600,
    'Sri Sai Kitchen, Hi-Tech City Main Rd, Madhapur, Hyderabad',
    '+91 90001 88990',
    'Restaurant morning crate',
    'INV-2026-1044',
    '2026-12-02 11:05:00',
    '2026-12-02 11:05:00'
  ).lastInsertRowid as number;
  insertItem.run(o3, p1, 'Vine-Ripened Country Tomatoes', 50, 'kg', 32, 1600);

  const o4 = insertOrder.run(
    'ORD-2026-1032',
    b2,
    f2,
    'bulk',
    'none',
    'Delivered',
    3750,
    'Sri Sai Kitchen, Hi-Tech City Main Rd, Madhapur, Hyderabad',
    '+91 90001 88990',
    'Banquet fruit order',
    'INV-2026-1032',
    '2026-11-21 08:20:00',
    '2026-11-23 14:15:00'
  ).lastInsertRowid as number;
  insertItem.run(o4, p4, 'Alphonso Golden Mangoes', 30, 'kg', 125, 3750);

  // Reviews
  const insertReview = db.prepare(`
    INSERT INTO reviews (order_id, buyer_id, farmer_id, rating, comment, is_complaint, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertReview.run(o2, b1, f3, 5, 'Clean unpolished grains and zero dust. Cooks fluffy every time.', 0, 'published');
  insertReview.run(o4, b2, f2, 5, 'Uniformly sweet mangoes, arrived well-packed in ventilated crates.', 0, 'published');
  insertReview.run(null, b1, f1, 4, 'Very fresh morning tomatoes and okra; crate arrived right on time.', 0, 'published');

  // Wishlist & Saved Farmers
  db.prepare('INSERT INTO wishlist (buyer_id, product_id) VALUES (?, ?)').run(b1, p4);
  db.prepare('INSERT INTO wishlist (buyer_id, product_id) VALUES (?, ?)').run(b1, p7);
  db.prepare('INSERT INTO saved_farmers (buyer_id, farmer_id) VALUES (?, ?)').run(b1, f1);
  db.prepare('INSERT INTO saved_farmers (buyer_id, farmer_id) VALUES (?, ?)').run(b1, f2);

  // Group Buy
  db.prepare(`
    INSERT INTO group_buys (product_id, organizer_name, neighborhood, target_qty, current_qty, discount_percent, expires_at, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(p7, 'Jubilee Hills Resident Coop', 'Jubilee Hills, Hyderabad', 100, 65, 15, '2026-12-06', 'Open');

  db.prepare(`
    INSERT INTO group_buys (product_id, organizer_name, neighborhood, target_qty, current_qty, discount_percent, expires_at, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(p4, 'Madhapur Green Basket Club', 'Madhapur, Hyderabad', 50, 32, 14, '2026-12-05', 'Open');

  // Donations
  const insertDonation = db.prepare(`
    INSERT INTO donations (farmer_id, product_name, category, quantity, unit, expiry_note, pickup_location, status, ngo_name, ngo_contact)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertDonation.run(
    f1,
    'Ripe Salad Tomatoes (Grade B shape)',
    'Vegetables',
    45,
    'kg',
    'Best consumed within 48 hours; fresh & unbruised',
    'Chevella Farm Gate, Telangana',
    'Available',
    '',
    ''
  );
  insertDonation.run(
    f2,
    'Surplus Cavendish Bananas',
    'Fruits',
    30,
    'dozen',
    'Fully ripe, ideal for community kitchen meals today',
    'Nuzvid Collection Point, AP',
    'Requested',
    'Akshaya Annadanam Foundation',
    '+91 98490 22110'
  );
  insertDonation.run(
    f3,
    'Broken Sona Masoori Rice',
    'Grains',
    80,
    'kg',
    'Long shelf life, clean milled surplus',
    'Kolar Grain Shed, Karnataka',
    'Completed',
    'Karuna Food Bank Bengaluru',
    '+91 98450 66778'
  );

  // Market Prices
  const insertMarket = db.prepare(`
    INSERT INTO market_prices (commodity, category, market_name, location, min_price, modal_price, max_price, unit, source_label, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const marketRows = [
    ['Tomatoes (Country)', 'Vegetables', 'Bowenpally Market Yard', 'Hyderabad, Telangana', 30, 36, 42, 'kg', 'Agmarknet Reference / Admin Verified', '2026-12-02 06:30:00'],
    ['Tomatoes (Country)', 'Vegetables', 'Kolar APMC Mandi', 'Kolar, Karnataka', 28, 34, 39, 'kg', 'Agmarknet Reference / Admin Verified', '2026-12-02 06:45:00'],
    ['Okra (Bhindi)', 'Vegetables', 'Bowenpally Market Yard', 'Hyderabad, Telangana', 40, 48, 54, 'kg', 'Agmarknet Reference / Admin Verified', '2026-12-02 06:30:00'],
    ['Okra (Bhindi)', 'Vegetables', 'Koyambedu Wholesale Market', 'Chennai, Tamil Nadu', 42, 50, 58, 'kg', 'Admin Verified Mandi Feed', '2026-12-02 07:00:00'],
    ['Alphonso / Banganapalli Mango', 'Fruits', 'Gaddiannaram Fruit Market', 'Hyderabad, Telangana', 120, 140, 165, 'kg', 'Admin Verified Mandi Feed', '2026-12-02 07:15:00'],
    ['Pomegranate (Bhagwa)', 'Fruits', 'Vijayawada Rythu Bazaar', 'Vijayawada, AP', 115, 132, 150, 'kg', 'Agmarknet Reference / Admin Verified', '2026-12-02 06:50:00'],
    ['Sona Masoori Rice', 'Grains', 'Miryalaguda Grain Mandi', 'Nalgonda, Telangana', 60, 66, 74, 'kg', 'Admin Verified Mandi Feed', '2026-12-02 07:10:00'],
    ['Red Masoor Dal', 'Pulses', 'Kalaburagi Dal Mandi', 'Kalaburagi, Karnataka', 108, 116, 126, 'kg', 'Agmarknet Reference / Admin Verified', '2026-12-02 07:05:00'],
    ['Turmeric (Dry Rhizome)', 'Spices', 'Erode Turmeric Market', 'Erode, Tamil Nadu', 145, 158, 175, 'kg', 'Admin Verified Mandi Feed', '2026-12-02 07:20:00'],
  ];
  for (const r of marketRows) {
    insertMarket.run(...r);
  }

  // Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title, message, type)
    VALUES (?, ?, ?, ?)
  `);
  insertNotif.run(f1, 'New Bulk Order Received', 'Sri Sai Kitchen & Hotel placed ORD-2026-1044 for 50 kg Tomatoes.', 'order');
  insertNotif.run(f2, 'Surplus Donation Requested', 'Akshaya Annadanam Foundation requested 30 dozen Surplus Cavendish Bananas.', 'donation');
  insertNotif.run(f2, 'Out-of-Stock Alert', 'Green Cavendish Farm Bananas quantity reached 0 dozen.', 'stock');
  insertNotif.run(b1, 'Order Out for Delivery', 'Your order ORD-2026-1041 from Deccan Green Acres is out for delivery.', 'order');

  // Messages
  db.prepare(`
    INSERT INTO messages (sender_id, receiver_id, product_id, body)
    VALUES (?, ?, ?, ?)
  `).run(b1, f1, p1, 'Namaste Ramesh ji, are today’s tomatoes firm enough for 4 days storage?');
  db.prepare(`
    INSERT INTO messages (sender_id, receiver_id, product_id, body)
    VALUES (?, ?, ?, ?)
  `).run(f1, b1, p1, 'Yes Ananya garu! Harvested at 5:30 AM today, firm and fresh for 5-6 days.');
}
