import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db, verifyPassword, hashPassword } from './db.ts';

export interface AuthUser {
  id: number;
  role: 'farmer' | 'buyer' | 'admin';
  name: string;
  email: string;
  phone: string;
  location: string;
  lat: number;
  lng: number;
  farm_name: string;
  farm_size: string;
  farm_bio: string;
  verified: number;
  is_demo: number;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  authToken?: string;
}

export function createSession(userId: number): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt);
  return token;
}

export function getUserFromToken(token: string | undefined): AuthUser | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.role, u.name, u.email, u.phone, u.location, u.lat, u.lng,
              u.farm_name, u.farm_size, u.farm_bio, u.verified, u.is_demo, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as (AuthUser & { expires_at: string }) | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  const { expires_at: _exp, ...user } = row;
  return user;
}

export function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const user = getUserFromToken(token);
  if (user) {
    req.user = user;
    req.authToken = token;
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const user = getUserFromToken(token);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  req.authToken = token;
  next();
}

export function requireRole(...roles: Array<'farmer' | 'buyer' | 'admin'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: `Access restricted to: ${roles.join(', ')}` });
      return;
    }
    next();
  };
}

export function getAdminSetupStatus(): { configuredViaEnv: boolean; claimed: boolean } {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  const row = db.prepare('SELECT passcode_hash FROM admin_config WHERE id = 1').get() as { passcode_hash: string } | undefined;
  return {
    configuredViaEnv: envPass.length > 0,
    claimed: Boolean(row?.passcode_hash),
  };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass.length > 0) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPass);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const row = db.prepare('SELECT passcode_hash FROM admin_config WHERE id = 1').get() as { passcode_hash: string } | undefined;
  if (!row) return false;
  return verifyPassword(passcode, row.passcode_hash);
}

export function claimAdminPasscode(passcode: string): boolean {
  const status = getAdminSetupStatus();
  if (status.configuredViaEnv || status.claimed) {
    return false;
  }
  const hash = hashPassword(passcode);
  db.prepare('INSERT INTO admin_config (id, passcode_hash) VALUES (1, ?)').run(hash);
  return true;
}

export function ensureAdminUserRecord(): AuthUser {
  const existing = db
    .prepare(
      `SELECT id, role, name, email, phone, location, lat, lng, farm_name, farm_size, farm_bio, verified, is_demo
       FROM users WHERE role = 'admin' LIMIT 1`
    )
    .get() as AuthUser | undefined;
  if (existing) return existing;

  const placeholderHash = hashPassword(crypto.randomBytes(24).toString('hex'));
  const result = db
    .prepare(
      `INSERT INTO users (role, name, email, phone, password_hash, location, lat, lng, verified, is_demo)
       VALUES ('admin', 'Marketplace Administrator', 'admin@kisandirect.local', '+91 1800 419 2026', ?, 'Central Operations, Hyderabad', 17.3850, 78.4867, 1, 0)`
    )
    .run(placeholderHash);

  return db
    .prepare(
      `SELECT id, role, name, email, phone, location, lat, lng, farm_name, farm_size, farm_bio, verified, is_demo
       FROM users WHERE id = ?`
    )
    .get(result.lastInsertRowid) as AuthUser;
}
