import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import { createServer as createViteServer } from 'vite';
import {
  claimAdminPasscode,
  createSession,
  ensureAdminUserRecord,
  getAdminSetupStatus,
  optionalAuth,
  requireAuth,
  requireRole,
  verifyAdminPasscode,
  type AuthedRequest,
} from './server/auth.ts';
import {
  generateBuyerRecommendations,
  parseVoiceTranscript,
  predictCropDemand,
} from './server/ai.ts';
import { db, hashPassword, initDatabase, UPLOADS_PATH, verifyPassword } from './server/db.ts';

initDatabase();

const ORDER_STAGES = [
  'Order Placed',
  'Order Accepted',
  'Preparing Order',
  'Ready for Delivery',
  'Out for Delivery',
  'Delivered',
] as const;

const CATEGORY_FALLBACK_IMAGE: Record<string, string> = {
  Vegetables: '/src/assets/images/item_tomatoes_1796288854656.jpg',
  Fruits: '/src/assets/images/item_apples_1796288853030.jpg',
  Grains: '/src/assets/images/produce_grains_1796284564282.jpg',
  Pulses: '/src/assets/images/produce_grains_1796284564282.jpg',
  Spices: '/src/assets/images/produce_vegetables_1796284564616.jpg',
  Other: '/src/assets/images/item_tomatoes_1796288854656.jpg',
};

function createNotification(userId: number, title: string, message: string, type: 'order' | 'stock' | 'donation' | 'system') {
  db.prepare('INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)').run(
    userId,
    title,
    message,
    type
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Serve safe uploaded images strictly from UPLOADS_PATH
  app.get('/api/uploads/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    const resolved = path.resolve(UPLOADS_PATH, safeName);
    if (!resolved.startsWith(UPLOADS_PATH + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Image not found' });
      return;
    }
    res.sendFile(resolved);
  });

  // Upload base64 product image safely
  app.post('/api/upload', requireAuth, (req: AuthedRequest, res) => {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'No image data provided.' });
      return;
    }
    const match = /^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Invalid image format. Allowed: PNG, JPEG, WEBP.' });
      return;
    }
    const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
    const buffer = Buffer.from(match[3], 'base64');
    if (buffer.length > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'Image exceeds 2MB size limit.' });
      return;
    }
    const fileName = `prod_${crypto.randomBytes(12).toString('hex')}.${ext}`;
    const targetPath = path.resolve(UPLOADS_PATH, fileName);
    if (!targetPath.startsWith(UPLOADS_PATH + path.sep)) {
      res.status(400).json({ error: 'Invalid file path.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    res.json({ url: `/api/uploads/${fileName}` });
  });

  // ==================== AUTH ROUTES ====================
  app.get('/api/auth/me', optionalAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user || null });
  });

  app.get('/api/auth/admin-status', (_req, res) => {
    res.json(getAdminSetupStatus());
  });

  app.post('/api/auth/admin-claim', (req, res) => {
    const { passcode } = req.body as { passcode?: string };
    if (!passcode || passcode.trim().length < 6) {
      res.status(400).json({ error: 'Admin passcode must be at least 6 characters.' });
      return;
    }
    const ok = claimAdminPasscode(passcode.trim());
    if (!ok) {
      res.status(409).json({ error: 'Admin passcode is already configured.' });
      return;
    }
    const adminUser = ensureAdminUserRecord();
    const token = createSession(adminUser.id);
    res.json({ token, user: adminUser });
  });

  app.post('/api/auth/admin-login', (req, res) => {
    const { passcode } = req.body as { passcode?: string };
    if (!passcode || !verifyAdminPasscode(passcode.trim())) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }
    const adminUser = ensureAdminUserRecord();
    const token = createSession(adminUser.id);
    res.json({ token, user: adminUser });
  });

  app.post('/api/auth/register', (req, res) => {
    const {
      role,
      name,
      email,
      phone,
      password,
      location,
      lat,
      lng,
      farm_name,
      farm_size,
      farm_bio,
    } = req.body as Record<string, unknown>;

    if (role !== 'farmer' && role !== 'buyer') {
      res.status(400).json({ error: 'Role must be farmer or buyer.' });
      return;
    }
    if (
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof password !== 'string' ||
      password.length < 6 ||
      typeof phone !== 'string' ||
      phone.trim().length < 6 ||
      typeof location !== 'string' ||
      location.trim().length < 2
    ) {
      res.status(400).json({ error: 'Please complete all required registration fields (password min 6 chars).' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const result = db
      .prepare(
        `INSERT INTO users (role, name, email, phone, password_hash, location, lat, lng, farm_name, farm_size, farm_bio, verified, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .run(
        role,
        name.trim(),
        normalizedEmail,
        phone.trim(),
        passwordHash,
        location.trim(),
        typeof lat === 'number' ? lat : 17.385,
        typeof lng === 'number' ? lng : 78.4867,
        typeof farm_name === 'string' ? farm_name.trim() : '',
        typeof farm_size === 'string' ? farm_size.trim() : '',
        typeof farm_bio === 'string' ? farm_bio.trim() : '',
        role === 'buyer' ? 1 : 0
      );

    const userId = result.lastInsertRowid as number;
    const user = db
      .prepare(
        `SELECT id, role, name, email, phone, location, lat, lng, farm_name, farm_size, farm_bio, verified, is_demo
         FROM users WHERE id = ?`
      )
      .get(userId);
    const token = createSession(userId);

    createNotification(
      userId,
      role === 'farmer' ? 'Welcome to KisanDirect' : 'Buyer Account Ready',
      role === 'farmer'
        ? 'Upload your first harvest batch or use the microphone button to add products by voice.'
        : 'Browse fresh verified farms near you and track deliveries cleanly.',
      'system'
    );

    res.status(201).json({ token, user });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password, role } = req.body as { email?: string; password?: string; role?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const row = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as (Record<string, unknown> & { id: number; role: string; password_hash: string }) | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (role && row.role !== role) {
      res.status(403).json({ error: `This account is registered as a ${row.role}. Please switch tabs to sign in.` });
      return;
    }

    const token = createSession(row.id);
    const { password_hash: _pw, ...safeUser } = row;
    res.json({ token, user: safeUser });
  });

  app.post('/api/auth/demo', (req, res) => {
    const { role } = req.body as { role?: string };
    if (role !== 'farmer' && role !== 'buyer') {
      res.status(400).json({ error: 'Demo access is available for farmer or buyer roles.' });
      return;
    }
    const demoUser = db
      .prepare(
        `SELECT id, role, name, email, phone, location, lat, lng, farm_name, farm_size, farm_bio, verified, is_demo
         FROM users WHERE role = ? AND is_demo = 1 LIMIT 1`
      )
      .get(role) as { id: number } | undefined;

    if (!demoUser) {
      res.status(404).json({ error: 'Sample profile not found.' });
      return;
    }
    const token = createSession(demoUser.id);
    res.json({ token, user: demoUser });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.authToken) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(req.authToken);
    }
    res.json({ ok: true });
  });

  app.put('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const { name, phone, location, lat, lng, farm_name, farm_size, farm_bio } = req.body as Record<string, unknown>;
    const userId = req.user!.id;
    db.prepare(
      `UPDATE users
       SET name = COALESCE(?, name),
           phone = COALESCE(?, phone),
           location = COALESCE(?, location),
           lat = COALESCE(?, lat),
           lng = COALESCE(?, lng),
           farm_name = COALESCE(?, farm_name),
           farm_size = COALESCE(?, farm_size),
           farm_bio = COALESCE(?, farm_bio)
       WHERE id = ?`
    ).run(
      typeof name === 'string' && name.trim() ? name.trim() : null,
      typeof phone === 'string' && phone.trim() ? phone.trim() : null,
      typeof location === 'string' && location.trim() ? location.trim() : null,
      typeof lat === 'number' ? lat : null,
      typeof lng === 'number' ? lng : null,
      typeof farm_name === 'string' ? farm_name.trim() : null,
      typeof farm_size === 'string' ? farm_size.trim() : null,
      typeof farm_bio === 'string' ? farm_bio.trim() : null,
      userId
    );
    const updated = db
      .prepare(
        `SELECT id, role, name, email, phone, location, lat, lng, farm_name, farm_size, farm_bio, verified, is_demo
         FROM users WHERE id = ?`
      )
      .get(userId);
    res.json({ user: updated });
  });

  // ==================== FARMERS & PUBLIC CATALOG ====================
  app.get('/api/farmers', (_req, res) => {
    const farmers = db
      .prepare(
        `SELECT u.id, u.name, u.location, u.lat, u.lng, u.phone, u.farm_name, u.farm_size, u.farm_bio, u.verified,
                COALESCE(ROUND(AVG(r.rating), 1), 4.8) as avg_rating,
                COUNT(DISTINCT r.id) as review_count,
                COUNT(DISTINCT CASE WHEN p.quantity > 0 THEN p.id END) as active_products
         FROM users u
         LEFT JOIN reviews r ON r.farmer_id = u.id AND r.status = 'published'
         LEFT JOIN products p ON p.farmer_id = u.id
         WHERE u.role = 'farmer'
         GROUP BY u.id
         ORDER BY u.verified DESC, avg_rating DESC`
      )
      .all();
    res.json({ farmers });
  });

  app.get('/api/farmers/:id', (req, res) => {
    const farmerId = Number(req.params.id);
    const farmer = db
      .prepare(
        `SELECT u.id, u.name, u.location, u.lat, u.lng, u.phone, u.farm_name, u.farm_size, u.farm_bio, u.verified,
                COALESCE(ROUND(AVG(r.rating), 1), 4.8) as avg_rating,
                COUNT(DISTINCT r.id) as review_count
         FROM users u
         LEFT JOIN reviews r ON r.farmer_id = u.id AND r.status = 'published'
         WHERE u.id = ? AND u.role = 'farmer'
         GROUP BY u.id`
      )
      .get(farmerId);
    if (!farmer) {
      res.status(404).json({ error: 'Farmer profile not found.' });
      return;
    }
    const products = db.prepare('SELECT * FROM products WHERE farmer_id = ? ORDER BY created_at DESC').all(farmerId);
    const reviews = db
      .prepare(
        `SELECT r.*, b.name as buyer_name
         FROM reviews r
         JOIN users b ON b.id = r.buyer_id
         WHERE r.farmer_id = ? AND r.status = 'published'
         ORDER BY r.created_at DESC`
      )
      .all(farmerId);
    res.json({ farmer, products, reviews });
  });

  app.get('/api/products', (req, res) => {
    const { q, category, location, maxPrice, inStock, farmerId } = req.query as Record<string, string | undefined>;
    let sql = `
      SELECT p.*, u.name as farmer_name, u.farm_name, u.location as farmer_location,
             u.lat as farmer_lat, u.lng as farmer_lng, u.verified as farmer_verified, u.phone as farmer_phone,
             COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.farmer_id = u.id AND r.status = 'published'), 4.8) as farmer_rating
      FROM products p
      JOIN users u ON u.id = p.farmer_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (q && q.trim()) {
      sql += ` AND (LOWER(p.name) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(u.farm_name) LIKE ? OR LOWER(u.location) LIKE ?)`;
      const term = `%${q.trim().toLowerCase()}%`;
      params.push(term, term, term, term);
    }
    if (category && category !== 'All') {
      sql += ` AND p.category = ?`;
      params.push(category);
    }
    if (location && location.trim()) {
      sql += ` AND LOWER(u.location) LIKE ?`;
      params.push(`%${location.trim().toLowerCase()}%`);
    }
    if (maxPrice && Number(maxPrice) > 0) {
      sql += ` AND p.price <= ?`;
      params.push(Number(maxPrice));
    }
    if (inStock === 'true') {
      sql += ` AND p.quantity > 0`;
    }
    if (farmerId && Number(farmerId) > 0) {
      sql += ` AND p.farmer_id = ?`;
      params.push(Number(farmerId));
    }
    sql += ` ORDER BY (p.quantity > 0) DESC, p.created_at DESC`;
    const products = db.prepare(sql).all(...params);
    res.json({ products });
  });

  app.post('/api/products', requireAuth, requireRole('farmer'), (req: AuthedRequest, res) => {
    const {
      name,
      category,
      description,
      price,
      unit,
      quantity,
      image_url,
      harvest_date,
      origin,
      organic,
      bulk_min_qty,
      bulk_price,
      subscription_available,
    } = req.body as Record<string, unknown>;

    if (typeof name !== 'string' || !name.trim() || typeof price !== 'number' || price <= 0) {
      res.status(400).json({ error: 'Valid product name and positive price are required.' });
      return;
    }

    const cat = typeof category === 'string' && category.trim() ? category.trim() : 'Vegetables';
    const qty = typeof quantity === 'number' && quantity >= 0 ? Math.floor(quantity) : 0;
    const qrCode = `KD-BATCH-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${new Date().getFullYear()}`;
    const safeImg =
      typeof image_url === 'string' && (image_url.startsWith('/api/uploads/') || image_url.startsWith('/src/assets/'))
        ? image_url
        : CATEGORY_FALLBACK_IMAGE[cat] || CATEGORY_FALLBACK_IMAGE.Vegetables;

    const result = db
      .prepare(
        `INSERT INTO products (farmer_id, name, category, description, price, unit, quantity, image_url, harvest_date, origin, organic, qr_code, bulk_min_qty, bulk_price, subscription_available)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user!.id,
        name.trim(),
        cat,
        typeof description === 'string' && description.trim() ? description.trim() : `Fresh ${name.trim()} direct from ${req.user!.farm_name || req.user!.name}`,
        price,
        typeof unit === 'string' && unit.trim() ? unit.trim() : 'kg',
        qty,
        safeImg,
        typeof harvest_date === 'string' && harvest_date.trim() ? harvest_date.trim() : new Date().toISOString().slice(0, 10),
        typeof origin === 'string' && origin.trim() ? origin.trim() : req.user!.location,
        organic === false || organic === 0 ? 0 : 1,
        qrCode,
        typeof bulk_min_qty === 'number' && bulk_min_qty > 0 ? Math.floor(bulk_min_qty) : 25,
        typeof bulk_price === 'number' && bulk_price > 0 ? bulk_price : Math.round(price * 0.85),
        subscription_available === false || subscription_available === 0 ? 0 : 1
      );

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ product });
  });

  app.put('/api/products/:id', requireAuth, requireRole('farmer', 'admin'), (req: AuthedRequest, res) => {
    const productId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as { id: number; farmer_id: number } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && existing.farmer_id !== req.user!.id) {
      res.status(403).json({ error: 'You can only edit your own products.' });
      return;
    }

    const { name, category, description, price, unit, quantity, harvest_date, origin, organic, bulk_min_qty, bulk_price, image_url } =
      req.body as Record<string, unknown>;

    const safeImg =
      typeof image_url === 'string' && (image_url.startsWith('/api/uploads/') || image_url.startsWith('/src/assets/'))
        ? image_url
        : null;

    db.prepare(
      `UPDATE products
       SET name = COALESCE(?, name),
           category = COALESCE(?, category),
           description = COALESCE(?, description),
           price = COALESCE(?, price),
           unit = COALESCE(?, unit),
           quantity = COALESCE(?, quantity),
           harvest_date = COALESCE(?, harvest_date),
           origin = COALESCE(?, origin),
           organic = COALESCE(?, organic),
           bulk_min_qty = COALESCE(?, bulk_min_qty),
           bulk_price = COALESCE(?, bulk_price),
           image_url = COALESCE(?, image_url)
       WHERE id = ?`
    ).run(
      typeof name === 'string' && name.trim() ? name.trim() : null,
      typeof category === 'string' && category.trim() ? category.trim() : null,
      typeof description === 'string' ? description.trim() : null,
      typeof price === 'number' && price > 0 ? price : null,
      typeof unit === 'string' && unit.trim() ? unit.trim() : null,
      typeof quantity === 'number' && quantity >= 0 ? Math.floor(quantity) : null,
      typeof harvest_date === 'string' && harvest_date.trim() ? harvest_date.trim() : null,
      typeof origin === 'string' && origin.trim() ? origin.trim() : null,
      typeof organic === 'boolean' ? (organic ? 1 : 0) : null,
      typeof bulk_min_qty === 'number' && bulk_min_qty > 0 ? Math.floor(bulk_min_qty) : null,
      typeof bulk_price === 'number' && bulk_price > 0 ? bulk_price : null,
      safeImg,
      productId
    );

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    res.json({ product: updated });
  });

  app.delete('/api/products/:id', requireAuth, requireRole('farmer', 'admin'), (req: AuthedRequest, res) => {
    const productId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as { id: number; farmer_id: number } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && existing.farmer_id !== req.user!.id) {
      res.status(403).json({ error: 'You can only delete your own products.' });
      return;
    }
    db.prepare('DELETE FROM products WHERE id = ?').run(productId);
    res.json({ ok: true });
  });

  // ==================== QR CODE GENERATION & TRACEABILITY ====================
  app.get('/api/qr/:code', async (req, res) => {
    const code = req.params.code.trim();
    const record = db
      .prepare(
        `SELECT p.*, u.name as farmer_name, u.farm_name, u.location as farmer_location,
                u.phone as farmer_phone, u.verified as farmer_verified, u.farm_bio
         FROM products p
         JOIN users u ON u.id = p.farmer_id
         WHERE p.qr_code = ?`
      )
      .get(code) as Record<string, unknown> | undefined;

    if (!record) {
      res.status(404).json({ error: 'QR batch code not found in traceability registry.' });
      return;
    }

    const baseUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL.replace(/\/$/, '')
      : `${req.protocol}://${req.get('host')}`;
    const scanUrl = `${baseUrl}/?qr=${encodeURIComponent(code)}`;
    const qrDataUrl = await QRCode.toDataURL(scanUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#1F4E3D', light: '#FFFFFF' },
    });

    res.json({
      traceability: {
        ...record,
        scanUrl,
        qrDataUrl,
        steps: [
          { label: 'Harvested at Farm', detail: `${record.origin} on ${record.harvest_date}` },
          { label: 'Quality & Freshness Checked', detail: record.organic ? 'Organic / Natural Cultivation Verified' : 'Standard Farm Grade' },
          { label: 'Batch Sealed & QR Tagged', detail: `Batch ID ${code}` },
          { label: 'Direct Farm-to-Buyer Dispatch', detail: `${record.farm_name || record.farmer_name}` },
        ],
      },
    });
  });

  // ==================== ORDERS & REAL-TIME TRACKING ====================
  app.get('/api/orders', optionalAuth, (req: AuthedRequest, res) => {
    const { orderNumber } = req.query as { orderNumber?: string };

    if (orderNumber && orderNumber.trim()) {
      const order = db
        .prepare(
          `SELECT o.*, b.name as buyer_name, b.phone as buyer_phone,
                  f.name as farmer_name, f.farm_name, f.location as farmer_location, f.phone as farmer_phone
           FROM orders o
           JOIN users b ON b.id = o.buyer_id
           JOIN users f ON f.id = o.farmer_id
           WHERE UPPER(o.order_number) = UPPER(?)`
        )
        .get(orderNumber.trim()) as Record<string, unknown> | undefined;

      if (!order) {
        res.status(404).json({ error: 'Order number not found.' });
        return;
      }
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
      res.json({ orders: [{ ...order, items }] });
      return;
    }

    if (!req.user) {
      res.json({ orders: [] });
      return;
    }

    let sql = `
      SELECT o.*, b.name as buyer_name, b.phone as buyer_phone,
             f.name as farmer_name, f.farm_name, f.location as farmer_location, f.phone as farmer_phone
      FROM orders o
      JOIN users b ON b.id = o.buyer_id
      JOIN users f ON f.id = o.farmer_id
    `;
    const params: unknown[] = [];
    if (req.user.role === 'buyer') {
      sql += ' WHERE o.buyer_id = ?';
      params.push(req.user.id);
    } else if (req.user.role === 'farmer') {
      sql += ' WHERE o.farmer_id = ?';
      params.push(req.user.id);
    }
    sql += ' ORDER BY o.created_at DESC';

    const orders = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
    const enriched = orders.map((o) => ({
      ...o,
      items: getItems.all(o.id),
    }));
    res.json({ orders: enriched });
  });

  app.post('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    const { items, delivery_address, delivery_phone, notes, order_type, subscription_cadence } = req.body as {
      items?: Array<{ product_id: number; quantity: number }>;
      delivery_address?: string;
      delivery_phone?: string;
      notes?: string;
      order_type?: string;
      subscription_cadence?: string;
    };

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Cart is empty.' });
      return;
    }
    if (!delivery_address || delivery_address.trim().length < 4) {
      res.status(400).json({ error: 'Please provide a valid delivery address.' });
      return;
    }

    // Group items by farmer so each farmer receives a clean direct order
    const byFarmer = new Map<number, Array<{ product: Record<string, unknown>; qty: number; unitPrice: number }>>();
    for (const item of items) {
      const qty = Math.floor(Number(item.quantity));
      if (!qty || qty <= 0) {
        res.status(400).json({ error: 'Invalid item quantity.' });
        return;
      }
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id) as
        | (Record<string, unknown> & { id: number; farmer_id: number; name: string; price: number; quantity: number; bulk_min_qty: number; bulk_price: number; unit: string })
        | undefined;

      if (!product) {
        res.status(404).json({ error: `Product #${item.product_id} not found.` });
        return;
      }
      if (product.quantity < qty) {
        res.status(400).json({ error: `Insufficient stock for ${product.name}. Available: ${product.quantity} ${product.unit}.` });
        return;
      }

      const useBulk = (order_type === 'bulk' || qty >= product.bulk_min_qty) && product.bulk_price > 0;
      const unitPrice = useBulk ? product.bulk_price : product.price;
      const list = byFarmer.get(product.farmer_id) || [];
      list.push({ product, qty, unitPrice });
      byFarmer.set(product.farmer_id, list);
    }

    const createdOrders: unknown[] = [];
    const tx = db.transaction(() => {
      for (const [farmerId, farmerItems] of byFarmer.entries()) {
        const orderNumber = `ORD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const invoiceNumber = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const total = farmerItems.reduce((sum, entry) => sum + entry.qty * entry.unitPrice, 0);

        const orderRes = db
          .prepare(
            `INSERT INTO orders (order_number, buyer_id, farmer_id, order_type, subscription_cadence, status, total_amount, delivery_address, delivery_phone, notes, invoice_number)
             VALUES (?, ?, ?, ?, ?, 'Order Placed', ?, ?, ?, ?, ?)`
          )
          .run(
            orderNumber,
            req.user!.id,
            farmerId,
            order_type || 'standard',
            subscription_cadence || 'none',
            total,
            delivery_address.trim(),
            (delivery_phone || req.user!.phone).trim(),
            (notes || '').trim(),
            invoiceNumber
          );

        const orderId = orderRes.lastInsertRowid as number;
        for (const entry of farmerItems) {
          const p = entry.product as { id: number; name: string; unit: string };
          db.prepare(
            `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit, unit_price, subtotal)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          ).run(orderId, p.id, p.name, entry.qty, p.unit, entry.unitPrice, entry.qty * entry.unitPrice);
        }

        createNotification(
          farmerId,
          'New Order Received',
          `${req.user!.name} placed ${orderNumber} (₹${total}). Accept to confirm and reserve stock.`,
          'order'
        );
        createNotification(
          req.user!.id,
          'Order Placed',
          `${orderNumber} has been sent to the farmer for confirmation.`,
          'order'
        );

        const row = db
          .prepare(
            `SELECT o.*, b.name as buyer_name, f.name as farmer_name, f.farm_name, f.location as farmer_location
             FROM orders o
             JOIN users b ON b.id = o.buyer_id
             JOIN users f ON f.id = o.farmer_id
             WHERE o.id = ?`
          )
          .get(orderId) as Record<string, unknown>;
        const orderItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
        createdOrders.push({ ...row, items: orderItems });
      }
    });

    tx();
    res.status(201).json({ orders: createdOrders });
  });

  app.patch('/api/orders/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const orderId = Number(req.params.id);
    const { status } = req.body as { status?: string };
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as
      | { id: number; order_number: string; buyer_id: number; farmer_id: number; status: string }
      | undefined;

    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (status === 'Cancelled') {
      if (req.user!.role !== 'admin' && order.buyer_id !== req.user!.id) {
        res.status(403).json({ error: 'Only the buyer or admin can cancel this order.' });
        return;
      }
      if (!['Order Placed', 'Order Accepted'].includes(order.status)) {
        res.status(400).json({ error: 'Orders already in preparation or transit cannot be cancelled.' });
        return;
      }

      const tx = db.transaction(() => {
        if (order.status === 'Order Accepted') {
          const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId) as Array<{
            product_id: number;
            quantity: number;
          }>;
          for (const item of items) {
            db.prepare('UPDATE products SET quantity = quantity + ? WHERE id = ?').run(item.quantity, item.product_id);
          }
        }
        db.prepare(`UPDATE orders SET status = 'Cancelled', updated_at = datetime('now') WHERE id = ?`).run(orderId);
        createNotification(order.farmer_id, 'Order Cancelled', `Buyer cancelled ${order.order_number}.`, 'order');
      });
      tx();
      res.json({ ok: true, status: 'Cancelled' });
      return;
    }

    // Farmer or Admin status progression
    if (req.user!.role !== 'admin' && order.farmer_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the assigned farmer or admin can update order status.' });
      return;
    }

    const allowedTargets = [...ORDER_STAGES, 'Rejected'];
    if (!status || !allowedTargets.includes(status as (typeof allowedTargets)[number])) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    const tx = db.transaction(() => {
      // Automatically deduct stock when transitioning from Order Placed -> Order Accepted
      if (order.status === 'Order Placed' && status === 'Order Accepted') {
        const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId) as Array<{
          product_id: number;
          product_name: string;
          quantity: number;
        }>;
        for (const item of items) {
          const prod = db.prepare('SELECT quantity, name FROM products WHERE id = ?').get(item.product_id) as
            | { quantity: number; name: string }
            | undefined;
          if (!prod || prod.quantity < item.quantity) {
            throw new Error(`Insufficient stock for ${item.product_name}`);
          }
          const newQty = prod.quantity - item.quantity;
          db.prepare('UPDATE products SET quantity = ? WHERE id = ?').run(newQty, item.product_id);
          if (newQty <= 5) {
            createNotification(
              order.farmer_id,
              newQty === 0 ? 'Out of Stock Alert' : 'Low Stock Alert',
              `${prod.name} now has ${newQty} units left.`,
              'stock'
            );
          }
        }
      }

      db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, orderId);
      createNotification(
        order.buyer_id,
        `Order ${status}`,
        `${order.order_number} status updated to: ${status}.`,
        'order'
      );
    });

    try {
      tx();
      res.json({ ok: true, status });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update order.' });
    }
  });

  // ==================== BUYER WISHLIST, SAVED FARMERS & GROUP BUYS ====================
  app.get('/api/buyer/saved', requireAuth, (req: AuthedRequest, res) => {
    const wishlist = db
      .prepare(
        `SELECT p.*, u.name as farmer_name, u.farm_name, u.location as farmer_location
         FROM wishlist w
         JOIN products p ON p.id = w.product_id
         JOIN users u ON u.id = p.farmer_id
         WHERE w.buyer_id = ?`
      )
      .all(req.user!.id);

    const savedFarmers = db
      .prepare(
        `SELECT u.id, u.name, u.farm_name, u.location, u.verified, u.phone,
                COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.farmer_id = u.id), 4.8) as avg_rating
         FROM saved_farmers sf
         JOIN users u ON u.id = sf.farmer_id
         WHERE sf.buyer_id = ?`
      )
      .all(req.user!.id);

    res.json({ wishlist, savedFarmers });
  });

  app.post('/api/wishlist/toggle', requireAuth, (req: AuthedRequest, res) => {
    const { productId } = req.body as { productId?: number };
    if (!productId) {
      res.status(400).json({ error: 'productId required.' });
      return;
    }
    const existing = db
      .prepare('SELECT id FROM wishlist WHERE buyer_id = ? AND product_id = ?')
      .get(req.user!.id, productId) as { id: number } | undefined;
    if (existing) {
      db.prepare('DELETE FROM wishlist WHERE id = ?').run(existing.id);
      res.json({ saved: false });
    } else {
      db.prepare('INSERT INTO wishlist (buyer_id, product_id) VALUES (?, ?)').run(req.user!.id, productId);
      res.json({ saved: true });
    }
  });

  app.post('/api/saved-farmers/toggle', requireAuth, (req: AuthedRequest, res) => {
    const { farmerId } = req.body as { farmerId?: number };
    if (!farmerId) {
      res.status(400).json({ error: 'farmerId required.' });
      return;
    }
    const existing = db
      .prepare('SELECT id FROM saved_farmers WHERE buyer_id = ? AND farmer_id = ?')
      .get(req.user!.id, farmerId) as { id: number } | undefined;
    if (existing) {
      db.prepare('DELETE FROM saved_farmers WHERE id = ?').run(existing.id);
      res.json({ saved: false });
    } else {
      db.prepare('INSERT INTO saved_farmers (buyer_id, farmer_id) VALUES (?, ?)').run(req.user!.id, farmerId);
      res.json({ saved: true });
    }
  });

  app.get('/api/group-buys', (_req, res) => {
    const groupBuys = db
      .prepare(
        `SELECT gb.*, p.name as product_name, p.price as unit_price, p.unit, p.image_url, u.farm_name, u.location as farmer_location
         FROM group_buys gb
         JOIN products p ON p.id = gb.product_id
         JOIN users u ON u.id = p.farmer_id
         ORDER BY gb.id DESC`
      )
      .all();
    res.json({ groupBuys });
  });

  app.post('/api/group-buys/:id/join', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const qty = Math.max(1, Math.floor(Number((req.body as { quantity?: number }).quantity || 5)));
    const gb = db.prepare('SELECT * FROM group_buys WHERE id = ?').get(id) as
      | { id: number; target_qty: number; current_qty: number }
      | undefined;
    if (!gb) {
      res.status(404).json({ error: 'Group buy not found.' });
      return;
    }
    const nextQty = gb.current_qty + qty;
    const nextStatus = nextQty >= gb.target_qty ? 'Locked' : 'Open';
    db.prepare('UPDATE group_buys SET current_qty = ?, status = ? WHERE id = ?').run(nextQty, nextStatus, id);
    res.json({ ok: true, current_qty: nextQty, status: nextStatus });
  });

  // ==================== REVIEWS & RATINGS ====================
  app.get('/api/reviews', (req, res) => {
    const { farmerId } = req.query as { farmerId?: string };
    let sql = `
      SELECT r.*, b.name as buyer_name, f.name as farmer_name, f.farm_name
      FROM reviews r
      JOIN users b ON b.id = r.buyer_id
      JOIN users f ON f.id = r.farmer_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (farmerId) {
      sql += ' AND r.farmer_id = ?';
      params.push(Number(farmerId));
    }
    sql += ' ORDER BY r.created_at DESC';
    res.json({ reviews: db.prepare(sql).all(...params) });
  });

  app.post('/api/reviews', requireAuth, (req: AuthedRequest, res) => {
    const { order_id, farmer_id, rating, comment, is_complaint } = req.body as {
      order_id?: number;
      farmer_id?: number;
      rating?: number;
      comment?: string;
      is_complaint?: boolean;
    };
    const r = Math.min(5, Math.max(1, Math.floor(Number(rating || 5))));
    if (!farmer_id || !comment || comment.trim().length < 3) {
      res.status(400).json({ error: 'Farmer ID and feedback comment are required.' });
      return;
    }
    const result = db
      .prepare(
        `INSERT INTO reviews (order_id, buyer_id, farmer_id, rating, comment, is_complaint, status)
         VALUES (?, ?, ?, ?, ?, ?, 'published')`
      )
      .run(order_id || null, req.user!.id, farmer_id, r, comment.trim(), is_complaint ? 1 : 0);

    createNotification(
      farmer_id,
      'New Customer Rating',
      `${req.user!.name} left a ${r}-star review: "${comment.trim().slice(0, 60)}"`,
      'system'
    );
    res.status(201).json({ id: result.lastInsertRowid });
  });

  // ==================== SURPLUS FOOD DONATION ====================
  app.get('/api/donations', (_req, res) => {
    const donations = db
      .prepare(
        `SELECT d.*, u.name as farmer_name, u.farm_name, u.phone as farmer_phone, u.location as farmer_location
         FROM donations d
         JOIN users u ON u.id = d.farmer_id
         ORDER BY d.created_at DESC`
      )
      .all();
    res.json({ donations });
  });

  app.post('/api/donations', requireAuth, requireRole('farmer'), (req: AuthedRequest, res) => {
    const { product_name, category, quantity, unit, expiry_note, pickup_location } = req.body as Record<string, unknown>;
    if (typeof product_name !== 'string' || !product_name.trim() || typeof quantity !== 'number' || quantity <= 0) {
      res.status(400).json({ error: 'Product name and positive quantity are required.' });
      return;
    }
    const resDb = db
      .prepare(
        `INSERT INTO donations (farmer_id, product_name, category, quantity, unit, expiry_note, pickup_location, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Available')`
      )
      .run(
        req.user!.id,
        product_name.trim(),
        typeof category === 'string' ? category : 'Vegetables',
        Math.floor(quantity),
        typeof unit === 'string' ? unit : 'kg',
        typeof expiry_note === 'string' && expiry_note.trim() ? expiry_note.trim() : 'Usable fresh produce available for immediate pickup',
        typeof pickup_location === 'string' && pickup_location.trim() ? pickup_location.trim() : req.user!.location
      );
    const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(resDb.lastInsertRowid);
    res.status(201).json({ donation });
  });

  app.post('/api/donations/:id/request', (req, res) => {
    const id = Number(req.params.id);
    const { ngo_name, ngo_contact } = req.body as { ngo_name?: string; ngo_contact?: string };
    if (!ngo_name || !ngo_contact || ngo_name.trim().length < 2) {
      res.status(400).json({ error: 'Organization name and contact number are required.' });
      return;
    }
    const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(id) as
      | { id: number; farmer_id: number; product_name: string; status: string }
      | undefined;
    if (!donation) {
      res.status(404).json({ error: 'Donation listing not found.' });
      return;
    }
    if (donation.status !== 'Available') {
      res.status(400).json({ error: 'This surplus lot has already been requested or completed.' });
      return;
    }
    db.prepare(
      `UPDATE donations SET status = 'Requested', ngo_name = ?, ngo_contact = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(ngo_name.trim(), ngo_contact.trim(), id);
    createNotification(
      donation.farmer_id,
      'Surplus Donation Requested',
      `${ngo_name.trim()} requested pickup for ${donation.product_name}.`,
      'donation'
    );
    res.json({ ok: true });
  });

  app.patch('/api/donations/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { status } = req.body as { status?: string };
    const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(id) as
      | { id: number; farmer_id: number }
      | undefined;
    if (!donation) {
      res.status(404).json({ error: 'Donation not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && donation.farmer_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the donor farmer or admin can update donation status.' });
      return;
    }
    if (!['Available', 'Accepted', 'Completed'].includes(status || '')) {
      res.status(400).json({ error: 'Invalid donation status.' });
      return;
    }
    db.prepare(`UPDATE donations SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, id);
    res.json({ ok: true, status });
  });

  // ==================== MARKET PRICES & REAL WEATHER ALERTS ====================
  app.get('/api/market-prices', (_req, res) => {
    const prices = db.prepare('SELECT * FROM market_prices ORDER BY commodity ASC, modal_price ASC').all();
    res.json({ prices });
  });

  app.post('/api/market-prices', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
    const { commodity, category, market_name, location, min_price, modal_price, max_price, unit } = req.body as Record<
      string,
      unknown
    >;
    if (typeof commodity !== 'string' || typeof market_name !== 'string' || typeof modal_price !== 'number') {
      res.status(400).json({ error: 'Commodity, market name, and modal price are required.' });
      return;
    }
    const resDb = db
      .prepare(
        `INSERT INTO market_prices (commodity, category, market_name, location, min_price, modal_price, max_price, unit, source_label, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Admin Updated Live Rate', datetime('now'))`
      )
      .run(
        commodity.trim(),
        typeof category === 'string' ? category : 'Vegetables',
        market_name.trim(),
        typeof location === 'string' ? location.trim() : 'Regional Mandi',
        typeof min_price === 'number' ? min_price : Math.round(modal_price * 0.9),
        modal_price,
        typeof max_price === 'number' ? max_price : Math.round(modal_price * 1.1),
        typeof unit === 'string' ? unit : 'kg'
      );
    const created = db.prepare('SELECT * FROM market_prices WHERE id = ?').get(resDb.lastInsertRowid);
    res.status(201).json({ price: created });
  });

  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat) || 17.385;
    const lng = Number(req.query.lng) || 78.4867;
    const location = String(req.query.location || 'Farm Region');

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code&daily=precipitation_probability_max,temperature_2m_max&timezone=auto&forecast_days=3`;
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (!resp.ok) throw new Error(`Weather API status ${resp.status}`);
      const data = (await resp.json()) as {
        current?: { temperature_2m: number; relative_humidity_2m: number; precipitation: number; wind_speed_10m: number };
        daily?: { precipitation_probability_max?: number[]; temperature_2m_max?: number[] };
      };

      const temp = data.current?.temperature_2m ?? 28;
      const rainProb = data.daily?.precipitation_probability_max?.[0] ?? 15;
      const humidity = data.current?.relative_humidity_2m ?? 58;
      const wind = data.current?.wind_speed_10m ?? 9;

      const alerts: string[] = [];
      if (rainProb >= 55) alerts.push('High rain chance today — harvest leafy greens early and cover dry grain storage.');
      else alerts.push('Clear harvest window — ideal conditions for morning picking and dispatch.');
      if (temp >= 34) alerts.push('High afternoon heat — irrigate drip beds before 8 AM and use ventilated crates.');
      if (humidity >= 80) alerts.push('Elevated humidity — monitor stored pulses and spices for moisture.');

      res.json({
        source: 'Open-Meteo Live Weather API',
        location,
        temperatureC: temp,
        humidity,
        windKmh: wind,
        rainProbability: rainProb,
        alerts,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      res.json({
        source: 'Cached Agricultural Advisory (Live Weather API Offline)',
        location,
        temperatureC: 27.5,
        humidity: 60,
        windKmh: 10.2,
        rainProbability: 20,
        alerts: [
          'Harvest perishable vegetables between 5:30 AM and 8:30 AM for peak freshness.',
          'Live Open-Meteo feed unavailable in current network; displaying latest regional advisory.',
        ],
        updatedAt: new Date().toISOString(),
      });
    }
  });

  // ==================== MESSAGES & NOTIFICATIONS ====================
  app.get('/api/messages', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT m.*, s.name as sender_name, s.role as sender_role, r.name as receiver_name, p.name as product_name
         FROM messages m
         JOIN users s ON s.id = m.sender_id
         JOIN users r ON r.id = m.receiver_id
         LEFT JOIN products p ON p.id = m.product_id
         WHERE m.sender_id = ? OR m.receiver_id = ?
         ORDER BY m.created_at ASC`
      )
      .all(req.user!.id, req.user!.id);
    res.json({ messages: rows });
  });

  app.post('/api/messages', requireAuth, (req: AuthedRequest, res) => {
    const { receiver_id, product_id, body } = req.body as { receiver_id?: number; product_id?: number; body?: string };
    if (!receiver_id || !body || !body.trim()) {
      res.status(400).json({ error: 'Receiver and message text are required.' });
      return;
    }
    const result = db
      .prepare('INSERT INTO messages (sender_id, receiver_id, product_id, body) VALUES (?, ?, ?, ?)')
      .run(req.user!.id, receiver_id, product_id || null, body.trim());
    createNotification(receiver_id, 'New Message', `${req.user!.name}: ${body.trim().slice(0, 60)}`, 'system');
    res.status(201).json({ id: result.lastInsertRowid });
  });

  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 25')
      .all(req.user!.id);
    res.json({ notifications });
  });

  app.post('/api/notifications/read', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
    res.json({ ok: true });
  });

  // ==================== GEMINI AI ENDPOINTS ====================
  app.post('/api/ai/demand-prediction', requireAuth, requireRole('farmer', 'admin'), async (req: AuthedRequest, res) => {
    const farmerFilter = req.user!.role === 'farmer' ? 'WHERE p.farmer_id = ?' : '';
    const params = req.user!.role === 'farmer' ? [req.user!.id] : [];
    const salesSummary = db
      .prepare(
        `SELECT p.name as product_name, p.category, p.quantity as current_stock, p.price as unit_price,
                COALESCE(SUM(oi.quantity), 0) as total_qty,
                COALESCE(SUM(oi.subtotal), 0) as total_revenue
         FROM products p
         LEFT JOIN order_items oi ON oi.product_id = p.id
         ${farmerFilter}
         GROUP BY p.id`
      )
      .all(...params) as Array<{
      product_name: string;
      category: string;
      current_stock: number;
      unit_price: number;
      total_qty: number;
      total_revenue: number;
    }>;

    const language = typeof (req.body as { language?: string }).language === 'string' ? (req.body as { language: string }).language : 'English';
    const result = await predictCropDemand(salesSummary, req.user!.location, language);
    res.json(result);
  });

  app.post('/api/ai/recommendations', optionalAuth, async (req: AuthedRequest, res) => {
    const catalog = db
      .prepare('SELECT id, name, category, price, unit, organic FROM products WHERE quantity > 0 ORDER BY created_at DESC LIMIT 12')
      .all() as Array<{ id: number; name: string; category: string; price: number; unit: string; organic: number }>;

    let historyNames: string[] = [];
    if (req.user) {
      const ordered = db
        .prepare(
          `SELECT DISTINCT oi.product_name
           FROM order_items oi
           JOIN orders o ON o.id = oi.order_id
           WHERE o.buyer_id = ?`
        )
        .all(req.user.id) as Array<{ product_name: string }>;
      historyNames = ordered.map((r) => r.product_name);
    }

    const language = typeof (req.body as { language?: string }).language === 'string' ? (req.body as { language: string }).language : 'English';
    const result = await generateBuyerRecommendations(catalog, historyNames, language);
    res.json(result);
  });

  app.post('/api/ai/voice-parse', async (req, res) => {
    const { transcript, mode, language } = req.body as { transcript?: string; mode?: 'auto' | 'product' | 'search'; language?: string };
    if (!transcript || !transcript.trim()) {
      res.status(400).json({ error: 'Transcript is required.' });
      return;
    }
    const parsed = await parseVoiceTranscript(transcript, mode || 'auto', language || 'English');
    res.json(parsed);
  });

  // ==================== ADMIN ENDPOINTS ====================
  app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
    const users = db
      .prepare('SELECT id, role, name, email, phone, location, farm_name, farm_size, verified, created_at FROM users ORDER BY created_at DESC')
      .all();
    const products = db
      .prepare(
        `SELECT p.*, u.name as farmer_name, u.farm_name
         FROM products p JOIN users u ON u.id = p.farmer_id ORDER BY p.created_at DESC`
      )
      .all();
    const orders = db
      .prepare(
        `SELECT o.*, b.name as buyer_name, f.name as farmer_name, f.farm_name
         FROM orders o
         JOIN users b ON b.id = o.buyer_id
         JOIN users f ON f.id = o.farmer_id
         ORDER BY o.created_at DESC`
      )
      .all();
    const donations = db
      .prepare(
        `SELECT d.*, u.name as farmer_name, u.farm_name
         FROM donations d JOIN users u ON u.id = d.farmer_id ORDER BY d.created_at DESC`
      )
      .all();
    const reviews = db
      .prepare(
        `SELECT r.*, b.name as buyer_name, f.name as farmer_name, f.farm_name
         FROM reviews r
         JOIN users b ON b.id = r.buyer_id
         JOIN users f ON f.id = r.farmer_id
         ORDER BY r.created_at DESC`
      )
      .all();
    const marketPrices = db.prepare('SELECT * FROM market_prices ORDER BY updated_at DESC').all();

    const stats = {
      totalUsers: users.length,
      totalFarmers: users.filter((u: unknown) => (u as { role: string }).role === 'farmer').length,
      totalBuyers: users.filter((u: unknown) => (u as { role: string }).role === 'buyer').length,
      totalProducts: products.length,
      totalOrders: orders.length,
      totalRevenue: orders
        .filter((o: unknown) => !['Rejected', 'Cancelled'].includes((o as { status: string }).status))
        .reduce((s: number, o: unknown) => s + Number((o as { total_amount: number }).total_amount), 0),
      totalDonations: donations.length,
    };

    res.json({ stats, users, products, orders, donations, reviews, marketPrices });
  });

  app.patch('/api/admin/users/:id/verify', requireAuth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { verified } = req.body as { verified?: boolean };
    db.prepare('UPDATE users SET verified = ? WHERE id = ?').run(verified ? 1 : 0, id);
    if (verified) {
      createNotification(id, 'Farmer Badge Verified', 'Your farm profile has been verified by the Marketplace Admin.', 'system');
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/reviews/:id', requireAuth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body as { status?: string };
    if (!['published', 'resolved', 'flagged'].includes(status || '')) {
      res.status(400).json({ error: 'Invalid review status.' });
      return;
    }
    db.prepare('UPDATE reviews SET status = ? WHERE id = ?').run(status, id);
    res.json({ ok: true });
  });

  // ==================== VITE / STATIC SERVING ====================
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Farm-to-Buyer Marketplace listening on http://localhost:${PORT}`);
  });
}

startServer();
