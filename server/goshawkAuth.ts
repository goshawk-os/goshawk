import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDB } from './db';
import {
  getClientIp,
  validateSignupEmail,
  hashVerificationCode,
  generateSixDigitCode,
  getEmailDeliveryProvider,
  sendVerificationCodeEmail,
} from './emailSecurity';

export type GoshawkUserRole = 'admin' | 'moderator' | 'member';

export interface GoshawkUserRecord {
  id: string;
  name: string;
  email: string;
  role: GoshawkUserRole;
  bio: string;
  hardwareSpecs: string;
  createdAt: string;
}

export interface GoshawkAuthedRequest extends Request {
  goshawkUser?: GoshawkUserRecord;
}

const GOSHAWK_JWT_ISSUER = 'goshawk-os.com';
const GOSHAWK_JWT_AUDIENCE = 'goshawk-os';
let cachedGoshawkJwtSecret: string | null = null;

function getGoshawkJwtSecret(): string {
  const envSecret = (process.env.GOSHAWK_JWT_SECRET || '').trim();
  if (envSecret.length >= 16) return envSecret;
  if (cachedGoshawkJwtSecret) return cachedGoshawkJwtSecret;
  const db = getDB();
  db.exec(`
    CREATE TABLE IF NOT EXISTS goshawk_auth_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  const existing = db
    .prepare("SELECT value FROM goshawk_auth_config WHERE key = 'jwt_secret'")
    .get() as { value?: string } | undefined;
  if (existing?.value) {
    cachedGoshawkJwtSecret = existing.value;
    return cachedGoshawkJwtSecret;
  }
  const generated = crypto.randomBytes(48).toString('hex');
  db.prepare(
    "INSERT OR IGNORE INTO goshawk_auth_config (key, value) VALUES ('jwt_secret', ?)"
  ).run(generated);
  const stored = db
    .prepare("SELECT value FROM goshawk_auth_config WHERE key = 'jwt_secret'")
    .get() as { value: string };
  cachedGoshawkJwtSecret = stored.value;
  return cachedGoshawkJwtSecret;
}

const ALLOWED_ROLES: GoshawkUserRole[] = ['admin', 'moderator', 'member'];
const authBuckets = new Map<string, number[]>();

function isAuthRateLimited(key: string, maxReq: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (authBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxReq) {
    authBuckets.set(key, recent);
    return true;
  }
  recent.push(now);
  authBuckets.set(key, recent);
  return false;
}

let goshawkAuthSchemaReady = false;

export function ensureGoshawkAuthSchema(): void {
  if (goshawkAuthSchemaReady) return;
  const db = getDB();
  db.exec(`
    CREATE TABLE IF NOT EXISTS goshawk_users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      canonical_email TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      bio TEXT NOT NULL DEFAULT '',
      hardware_specs TEXT NOT NULL DEFAULT '',
      is_banned INTEGER NOT NULL DEFAULT 0,
      email_verified INTEGER NOT NULL DEFAULT 1,
      signup_ip TEXT,
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS goshawk_email_verifications (
      email TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_sent_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_goshawk_users_email ON goshawk_users(LOWER(email));
    CREATE INDEX IF NOT EXISTS idx_goshawk_users_canonical ON goshawk_users(canonical_email);
    CREATE INDEX IF NOT EXISTS idx_goshawk_users_role ON goshawk_users(role);
  `);

  try {
    const envAdminEmail = (process.env.GOSHAWK_ADMIN_EMAIL || '').trim();
    const envAdminPass = (process.env.GOSHAWK_ADMIN_PASSWORD || '').trim();
    const envAdminName =
      (process.env.GOSHAWK_ADMIN_NAME || 'Goshawk Admin').trim().slice(0, 40) || 'Goshawk Admin';

    if (envAdminEmail && envAdminPass.length >= 8) {
      const canonical = envAdminEmail.toLowerCase();
      const existingByEmail = db
        .prepare(
          'SELECT id, name, email, role, password_hash, is_banned, email_verified FROM goshawk_users WHERE LOWER(email) = LOWER(?)'
        )
        .get(envAdminEmail) as any;
      const existingBySeedId = !existingByEmail
        ? (db
            .prepare(
              'SELECT id, name, email, role, password_hash, is_banned, email_verified FROM goshawk_users WHERE id = ?'
            )
            .get('gusr-env-admin') as any)
        : undefined;
      const target = existingByEmail || existingBySeedId;

      if (target) {
        const passwordMatches = bcrypt.compareSync(envAdminPass, String(target.password_hash || ''));
        const nextHash = passwordMatches ? target.password_hash : bcrypt.hashSync(envAdminPass, 10);
        if (
          target.name !== envAdminName ||
          target.email !== envAdminEmail ||
          target.role !== 'admin' ||
          Number(target.is_banned) !== 0 ||
          Number(target.email_verified) !== 1 ||
          !passwordMatches
        ) {
          db.prepare(`
            UPDATE goshawk_users
            SET name = ?, email = ?, canonical_email = ?, password_hash = ?, role = 'admin',
                is_banned = 0, email_verified = 1
            WHERE id = ?
          `).run(envAdminName, envAdminEmail, canonical, nextHash, target.id);
        }
      } else {
        const hash = bcrypt.hashSync(envAdminPass, 10);
        db.prepare(`
          INSERT INTO goshawk_users (
            id, name, email, canonical_email, password_hash, role, bio, hardware_specs,
            is_banned, email_verified, signup_ip, created_at
          ) VALUES (?, ?, ?, ?, ?, 'admin', '', '', 0, 1, 'env-seed', ?)
        `).run('gusr-env-admin', envAdminName, envAdminEmail, canonical, hash, new Date().toISOString());
      }
    }
  } catch (err: any) {
    console.warn('[GoshawkAuth] Env admin bootstrap notice:', err?.message);
  }

  goshawkAuthSchemaReady = true;
}

function serializeGoshawkUser(row: any): GoshawkUserRecord {
  const roleStr = String(row.role || 'member').toLowerCase();
  const role: GoshawkUserRole =
    roleStr === 'admin' ? 'admin' : roleStr === 'moderator' ? 'moderator' : 'member';
  return {
    id: String(row.id),
    name: String(row.name || 'Member'),
    email: String(row.email || ''),
    role,
    bio: String(row.bio || ''),
    hardwareSpecs: String(row.hardware_specs || ''),
    createdAt: String(row.created_at || ''),
  };
}

function signGoshawkToken(user: GoshawkUserRecord): string {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    getGoshawkJwtSecret(),
    {
      expiresIn: '30d',
      issuer: GOSHAWK_JWT_ISSUER,
      audience: GOSHAWK_JWT_AUDIENCE,
    }
  );
}

export function getVerifiedGoshawkUser(req: Request): GoshawkUserRecord | null {
  try {
    ensureGoshawkAuthSchema();
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const decoded = jwt.verify(token, getGoshawkJwtSecret(), {
      issuer: GOSHAWK_JWT_ISSUER,
      audience: GOSHAWK_JWT_AUDIENCE,
    }) as { id?: string } | null;
    if (!decoded?.id) return null;
    const db = getDB();
    const row = db.prepare('SELECT * FROM goshawk_users WHERE id = ?').get(String(decoded.id)) as any;
    if (!row || Number(row.is_banned) === 1) return null;
    return serializeGoshawkUser(row);
  } catch {
    return null;
  }
}

export function requireGoshawkAuth(
  req: GoshawkAuthedRequest,
  res: Response,
  next: NextFunction
) {
  const user = getVerifiedGoshawkUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Please sign in to your Goshawk OS account.' });
  }
  req.goshawkUser = user;
  return next();
}

export function requireGoshawkStaff(
  req: GoshawkAuthedRequest,
  res: Response,
  next: NextFunction
) {
  const user = getVerifiedGoshawkUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (user.role !== 'admin' && user.role !== 'moderator') {
    return res.status(403).json({ error: 'Administrator or Moderator access is required.' });
  }
  req.goshawkUser = user;
  return next();
}

export function requireGoshawkAdmin(
  req: GoshawkAuthedRequest,
  res: Response,
  next: NextFunction
) {
  const user = getVerifiedGoshawkUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator privileges are required.' });
  }
  req.goshawkUser = user;
  return next();
}

export const goshawkAuthRouter = express.Router();

goshawkAuthRouter.use((_req, _res, next) => {
  try {
    ensureGoshawkAuthSchema();
    next();
  } catch (err) {
    next(err);
  }
});

goshawkAuthRouter.get('/bootstrap-status', (_req, res) => {
  try {
    const db = getDB();
    const adminRow = db
      .prepare("SELECT COUNT(*) as cnt FROM goshawk_users WHERE role = 'admin'")
      .get() as { cnt?: number } | undefined;
    const totalRow = db
      .prepare('SELECT COUNT(*) as cnt FROM goshawk_users')
      .get() as { cnt?: number } | undefined;
    res.json({
      hasAdmin: Number(adminRow?.cnt || 0) > 0,
      totalUsers: Number(totalRow?.cnt || 0),
    });
  } catch {
    res.json({ hasAdmin: true, totalUsers: 0 });
  }
});

goshawkAuthRouter.post('/register', async (req, res) => {
  try {
    const { name, email, password, website_url, formOpenedAt } = req.body || {};
    if (website_url && String(website_url).trim().length > 0) {
      return res.status(400).json({ error: 'Automated sign-ups are not permitted.' });
    }
    if (formOpenedAt && Number.isFinite(Number(formOpenedAt))) {
      const elapsedMs = Date.now() - Number(formOpenedAt);
      if (elapsedMs >= 0 && elapsedMs < 1200) {
        return res.status(400).json({ error: 'Please wait a moment before submitting the form.' });
      }
    }

    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim();
    const cleanPassword = String(password || '').trim();

    if (!cleanName || !cleanEmail || !cleanPassword) {
      return res
        .status(400)
        .json({ error: 'Display name, email address, and password are required.' });
    }
    if (cleanName.length < 2 || cleanName.length > 40) {
      return res.status(400).json({ error: 'Display name must be between 2 and 40 characters.' });
    }

    const emailValidation = await validateSignupEmail(cleanEmail);
    if (!emailValidation.ok) {
      return res.status(400).json({
        error: emailValidation.error || 'Please enter a valid permanent email address.',
      });
    }
    const canonicalEmail = emailValidation.canonicalEmail;

    if (cleanPassword.length < 8 || cleanPassword.length > 128) {
      return res
        .status(400)
        .json({ error: 'Password must be between 8 and 128 characters long.' });
    }
    if (!/[a-zA-Z]/.test(cleanPassword) || !/[0-9]/.test(cleanPassword)) {
      return res.status(400).json({ error: 'Password must include both letters and numbers.' });
    }

    const db = getDB();
    const clientIp = getClientIp(req);
    const isLocalIp =
      clientIp === '127.0.0.1' ||
      clientIp === '::1' ||
      clientIp === '::ffff:127.0.0.1' ||
      clientIp === 'unknown';
    if (!isLocalIp) {
      const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const recent = db
        .prepare('SELECT COUNT(*) as cnt FROM goshawk_users WHERE signup_ip = ? AND created_at > ?')
        .get(clientIp, since24h) as { cnt?: number } | undefined;
      if ((recent?.cnt || 0) >= 3) {
        return res.status(429).json({
          error:
            'Too many accounts created from this network today. Please try again tomorrow or sign in.',
        });
      }
    }

    const deliveryProvider = getEmailDeliveryProvider();
    const existing = db
      .prepare(
        'SELECT * FROM goshawk_users WHERE LOWER(email) = LOWER(?) OR (canonical_email IS NOT NULL AND canonical_email = ?)'
      )
      .get(cleanEmail, canonicalEmail) as any;

    if (existing) {
      if (
        deliveryProvider &&
        Number(existing.email_verified) === 0 &&
        existing.email.toLowerCase() === cleanEmail.toLowerCase()
      ) {
        const hash = await bcrypt.hash(cleanPassword, 10);
        db.prepare('UPDATE goshawk_users SET name = ?, password_hash = ?, signup_ip = ? WHERE id = ?').run(
          cleanName,
          hash,
          clientIp,
          existing.id
        );
        const code = generateSixDigitCode();
        const codeHash = hashVerificationCode(cleanEmail, code);
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        const nowIso2 = new Date().toISOString();
        db.prepare(`
          INSERT INTO goshawk_email_verifications (email, user_id, code_hash, expires_at, attempts, last_sent_at)
          VALUES (?, ?, ?, ?, 0, ?)
          ON CONFLICT(email) DO UPDATE SET
            user_id = excluded.user_id,
            code_hash = excluded.code_hash,
            expires_at = excluded.expires_at,
            attempts = 0,
            last_sent_at = excluded.last_sent_at
        `).run(cleanEmail.toLowerCase(), existing.id, codeHash, expiresAt, nowIso2);

        const sendResult = await sendVerificationCodeEmail({
          to: cleanEmail,
          name: cleanName,
          code,
          siteName: 'Goshawk OS',
          siteBenefitText:
            'activate your Goshawk OS Support Forum account and save your hardware profile',
          fromOverride: process.env.GOSHAWK_EMAIL_FROM,
        });
        if (!sendResult.sent) {
          return res.status(500).json({
            error:
              sendResult.error || 'Could not send verification email right now. Please try again.',
          });
        }
        return res.json({
          success: true,
          requiresVerification: true,
          email: cleanEmail,
          message: `We sent a 6-digit verification code to ${cleanEmail}.`,
        });
      }

      return res.status(409).json({
        error:
          existing.email.toLowerCase() === cleanEmail.toLowerCase()
            ? 'A Goshawk OS account with this email already exists. Please sign in.'
            : 'An account linked to this email inbox already exists. Please sign in.',
      });
    }

    const adminCount = (
      db.prepare("SELECT COUNT(*) as cnt FROM goshawk_users WHERE role = 'admin'").get() as {
        cnt: number;
      }
    ).cnt;
    const assignedRole: GoshawkUserRole = adminCount === 0 ? 'admin' : 'member';
    const shouldVerifyByEmail = Boolean(deliveryProvider) && assignedRole !== 'admin';
    const passwordHash = await bcrypt.hash(cleanPassword, 10);
    const id = `gusr-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
    const nowIso = new Date().toISOString();

    db.prepare(`
      INSERT INTO goshawk_users (
        id, name, email, canonical_email, password_hash, role, bio, hardware_specs,
        is_banned, email_verified, signup_ip, created_at, last_login_at
      ) VALUES (?, ?, ?, ?, ?, ?, '', '', 0, ?, ?, ?, ?)
    `).run(
      id,
      cleanName,
      cleanEmail,
      canonicalEmail,
      passwordHash,
      assignedRole,
      shouldVerifyByEmail ? 0 : 1,
      clientIp,
      nowIso,
      shouldVerifyByEmail ? null : nowIso
    );

    if (shouldVerifyByEmail) {
      const code = generateSixDigitCode();
      const codeHash = hashVerificationCode(cleanEmail, code);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      db.prepare(`
        INSERT INTO goshawk_email_verifications (email, user_id, code_hash, expires_at, attempts, last_sent_at)
        VALUES (?, ?, ?, ?, 0, ?)
        ON CONFLICT(email) DO UPDATE SET
          user_id = excluded.user_id,
          code_hash = excluded.code_hash,
          expires_at = excluded.expires_at,
          attempts = 0,
          last_sent_at = excluded.last_sent_at
      `).run(cleanEmail.toLowerCase(), id, codeHash, expiresAt, nowIso);

      const sendResult = await sendVerificationCodeEmail({
        to: cleanEmail,
        name: cleanName,
        code,
        siteName: 'Goshawk OS',
        siteBenefitText:
          'activate your Goshawk OS Support Forum account and save your hardware profile',
        fromOverride: process.env.GOSHAWK_EMAIL_FROM,
      });
      if (!sendResult.sent) {
        try {
          db.prepare('DELETE FROM goshawk_users WHERE id = ?').run(id);
          db.prepare('DELETE FROM goshawk_email_verifications WHERE LOWER(email) = LOWER(?)').run(
            cleanEmail
          );
        } catch {}
        return res.status(500).json({
          error:
            sendResult.error ||
            'Could not deliver verification email. Please check your email and try again.',
        });
      }
      return res.json({
        success: true,
        requiresVerification: true,
        email: cleanEmail,
        message: `Verification code sent to ${cleanEmail}. Enter the 6-digit code to activate your account.`,
      });
    }

    const created = db.prepare('SELECT * FROM goshawk_users WHERE id = ?').get(id);
    const serialized = serializeGoshawkUser(created);
    const token = signGoshawkToken(serialized);
    return res.status(201).json({
      success: true,
      token,
      user: serialized,
    });
  } catch (err: any) {
    console.error('[GoshawkAuth] Register error:', err?.message);
    return res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

goshawkAuthRouter.post('/login', async (req, res) => {
  try {
    const clientIp = getClientIp(req);
    if (isAuthRateLimited(`login:${clientIp}`, 15, 15 * 60 * 1000)) {
      return res.status(429).json({
        error:
          'Too many sign-in attempts from this network. Please wait 15 minutes and try again.',
      });
    }

    const identifier = String(req.body?.email || '').trim();
    const password = String(req.body?.password || '').trim();
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email address and password are required.' });
    }

    const db = getDB();
    const user = db
      .prepare(
        'SELECT * FROM goshawk_users WHERE LOWER(email) = LOWER(?) OR LOWER(name) = LOWER(?) LIMIT 1'
      )
      .get(identifier, identifier) as any;

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (Number(user.is_banned) === 1) {
      return res.status(403).json({
        error: 'This Goshawk OS account has been suspended by a site administrator.',
      });
    }

    const isMatch = await bcrypt.compare(password, String(user.password_hash || ''));
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const deliveryProvider = getEmailDeliveryProvider();
    if (
      deliveryProvider &&
      Number(user.email_verified) === 0 &&
      user.role !== 'admin' &&
      user.role !== 'moderator'
    ) {
      const existingOtp = db
        .prepare('SELECT last_sent_at FROM goshawk_email_verifications WHERE LOWER(email) = LOWER(?)')
        .get(user.email) as { last_sent_at?: string } | undefined;
      const msSinceLast = existingOtp?.last_sent_at
        ? Date.now() - new Date(existingOtp.last_sent_at).getTime()
        : Infinity;
      if (msSinceLast >= 45_000) {
        const code = generateSixDigitCode();
        const codeHash = hashVerificationCode(user.email, code);
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        const nowIso = new Date().toISOString();
        db.prepare(`
          INSERT INTO goshawk_email_verifications (email, user_id, code_hash, expires_at, attempts, last_sent_at)
          VALUES (?, ?, ?, ?, 0, ?)
          ON CONFLICT(email) DO UPDATE SET
            user_id = excluded.user_id,
            code_hash = excluded.code_hash,
            expires_at = excluded.expires_at,
            attempts = 0,
            last_sent_at = excluded.last_sent_at
        `).run(user.email.toLowerCase(), user.id, codeHash, expiresAt, nowIso);
        await sendVerificationCodeEmail({
          to: user.email,
          name: user.name,
          code,
          siteName: 'Goshawk OS',
          siteBenefitText:
            'activate your Goshawk OS Support Forum account and save your hardware profile',
          fromOverride: process.env.GOSHAWK_EMAIL_FROM,
        });
      }
      return res.status(403).json({
        success: false,
        requiresVerification: true,
        email: user.email,
        error: 'Please verify your email address with the 6-digit code sent to your inbox.',
      });
    }

    db.prepare('UPDATE goshawk_users SET last_login_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      user.id
    );
    const serialized = serializeGoshawkUser(user);
    const token = signGoshawkToken(serialized);
    return res.json({
      success: true,
      token,
      user: serialized,
    });
  } catch (err: any) {
    console.error('[GoshawkAuth] Login error:', err?.message);
    return res.status(500).json({ error: 'Sign in failed. Please try again.' });
  }
});

goshawkAuthRouter.post('/verify-email', (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim();
    const cleanCode = String(req.body?.code || '').replace(/\s+/g, '').trim();
    if (!cleanEmail || !/^\d{6}$/.test(cleanCode)) {
      return res
        .status(400)
        .json({ error: 'Please enter the 6-digit verification code from your inbox.' });
    }
    const db = getDB();
    const record = db
      .prepare('SELECT * FROM goshawk_email_verifications WHERE LOWER(email) = LOWER(?)')
      .get(cleanEmail) as any;
    if (!record) {
      return res
        .status(404)
        .json({ error: 'No pending verification code found. Try resending a new code.' });
    }
    if (new Date(record.expires_at).getTime() < Date.now()) {
      return res
        .status(400)
        .json({ error: 'This verification code has expired. Click Resend Code.' });
    }
    if (Number(record.attempts || 0) >= 5) {
      return res
        .status(429)
        .json({ error: 'Too many incorrect attempts. Please request a fresh code.' });
    }
    const expectedHash = hashVerificationCode(cleanEmail, cleanCode);
    if (expectedHash !== record.code_hash) {
      db.prepare(
        'UPDATE goshawk_email_verifications SET attempts = attempts + 1 WHERE LOWER(email) = LOWER(?)'
      ).run(cleanEmail);
      const remaining = Math.max(0, 4 - Number(record.attempts || 0));
      return res.status(400).json({
        error:
          remaining > 0
            ? `Incorrect code. Please check your inbox (${remaining} ${remaining === 1 ? 'try' : 'tries'} left).`
            : 'Too many incorrect attempts. Please request a new code.',
      });
    }
    const user = db
      .prepare('SELECT * FROM goshawk_users WHERE LOWER(email) = LOWER(?)')
      .get(cleanEmail) as any;
    if (!user) {
      return res.status(404).json({ error: 'Account not found. Please sign up again.' });
    }
    db.prepare('UPDATE goshawk_users SET email_verified = 1, last_login_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      user.id
    );
    db.prepare('DELETE FROM goshawk_email_verifications WHERE LOWER(email) = LOWER(?)').run(
      cleanEmail
    );
    const serialized = serializeGoshawkUser(user);
    const token = signGoshawkToken(serialized);
    return res.json({
      success: true,
      token,
      user: serialized,
    });
  } catch (err: any) {
    console.error('[GoshawkAuth] Verify email error:', err?.message);
    return res.status(500).json({ error: 'Email verification failed.' });
  }
});

goshawkAuthRouter.post('/resend-verification', async (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim();
    if (!cleanEmail) {
      return res.status(400).json({ error: 'Email address is required.' });
    }
    if (!getEmailDeliveryProvider()) {
      return res.status(400).json({ error: 'Email delivery is not enabled on this server.' });
    }
    const db = getDB();
    const user = db
      .prepare('SELECT * FROM goshawk_users WHERE LOWER(email) = LOWER(?)')
      .get(cleanEmail) as any;
    if (!user) {
      return res.status(404).json({ error: 'No pending account found for this email.' });
    }
    if (Number(user.email_verified) === 1) {
      return res.status(400).json({ error: 'This email is already verified. Please sign in.' });
    }
    const existingOtp = db
      .prepare('SELECT last_sent_at FROM goshawk_email_verifications WHERE LOWER(email) = LOWER(?)')
      .get(cleanEmail) as { last_sent_at?: string } | undefined;
    if (existingOtp?.last_sent_at) {
      const elapsedSec = Math.floor((Date.now() - new Date(existingOtp.last_sent_at).getTime()) / 1000);
      if (elapsedSec < 45) {
        return res.status(429).json({
          error: `Please wait ${45 - elapsedSec}s before requesting another code.`,
          retryAfterSec: 45 - elapsedSec,
        });
      }
    }
    const code = generateSixDigitCode();
    const codeHash = hashVerificationCode(cleanEmail, code);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const nowIso = new Date().toISOString();
    db.prepare(`
      INSERT INTO goshawk_email_verifications (email, user_id, code_hash, expires_at, attempts, last_sent_at)
      VALUES (?, ?, ?, ?, 0, ?)
      ON CONFLICT(email) DO UPDATE SET
        user_id = excluded.user_id,
        code_hash = excluded.code_hash,
        expires_at = excluded.expires_at,
        attempts = 0,
        last_sent_at = excluded.last_sent_at
    `).run(cleanEmail.toLowerCase(), user.id, codeHash, expiresAt, nowIso);

    const sendResult = await sendVerificationCodeEmail({
      to: user.email,
      name: user.name,
      code,
      siteName: 'Goshawk OS',
      siteBenefitText:
        'activate your Goshawk OS Support Forum account and save your hardware profile',
      fromOverride: process.env.GOSHAWK_EMAIL_FROM,
    });
    if (!sendResult.sent) {
      return res
        .status(500)
        .json({ error: sendResult.error || 'Failed to resend verification code.' });
    }
    return res.json({ success: true, message: `A fresh 6-digit code was sent to ${user.email}.` });
  } catch {
    return res.status(500).json({ error: 'Could not resend verification code.' });
  }
});

goshawkAuthRouter.get('/me', requireGoshawkAuth, (req: GoshawkAuthedRequest, res) => {
  return res.json({ success: true, user: req.goshawkUser });
});

goshawkAuthRouter.put('/profile', requireGoshawkAuth, (req: GoshawkAuthedRequest, res) => {
  try {
    const viewer = req.goshawkUser!;
    const cleanName = String(req.body?.name ?? viewer.name).trim();
    const cleanBio = String(req.body?.bio ?? viewer.bio).trim();
    const cleanHardware = String(req.body?.hardwareSpecs ?? viewer.hardwareSpecs).trim();

    if (cleanName.length < 2 || cleanName.length > 40) {
      return res.status(400).json({ error: 'Display name must be between 2 and 40 characters.' });
    }
    if (cleanBio.length > 400) {
      return res.status(400).json({ error: 'Bio must be 400 characters or fewer.' });
    }
    if (cleanHardware.length > 1500) {
      return res.status(400).json({ error: 'Hardware specs must be 1,500 characters or fewer.' });
    }
    const db = getDB();
    db.prepare('UPDATE goshawk_users SET name = ?, bio = ?, hardware_specs = ? WHERE id = ?').run(
      cleanName,
      cleanBio,
      cleanHardware,
      viewer.id
    );
    const updated = db.prepare('SELECT * FROM goshawk_users WHERE id = ?').get(viewer.id);
    return res.json({ success: true, user: serializeGoshawkUser(updated) });
  } catch {
    return res.status(500).json({ error: 'Could not update profile.' });
  }
});

goshawkAuthRouter.post('/change-password', requireGoshawkAuth, async (req: GoshawkAuthedRequest, res) => {
  try {
    const viewer = req.goshawkUser!;
    const currentPassword = String(req.body?.currentPassword || '').trim();
    const newPassword = String(req.body?.newPassword || '').trim();
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new passwords are required.' });
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return res
        .status(400)
        .json({ error: 'New password must be between 8 and 128 characters.' });
    }
    if (!/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return res
        .status(400)
        .json({ error: 'New password must include both letters and numbers.' });
    }
    const db = getDB();
    const row = db
      .prepare('SELECT password_hash FROM goshawk_users WHERE id = ?')
      .get(viewer.id) as { password_hash?: string } | undefined;
    if (!row?.password_hash || !(await bcrypt.compare(currentPassword, row.password_hash))) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    const newHash = await bcrypt.hash(newPassword, 10);
    db.prepare('UPDATE goshawk_users SET password_hash = ? WHERE id = ?').run(newHash, viewer.id);
    return res.json({ success: true, message: 'Password updated successfully.' });
  } catch {
    return res.status(500).json({ error: 'Could not update password.' });
  }
});

goshawkAuthRouter.get('/users', requireGoshawkStaff, (req, res) => {
  try {
    const db = getDB();
    const q = String(req.query.q || '').trim().slice(0, 100);
    const roleFilter = String(req.query.role || 'all').trim().toLowerCase();
    const clauses: string[] = [];
    const params: any[] = [];
    if (roleFilter !== 'all' && ALLOWED_ROLES.includes(roleFilter as GoshawkUserRole)) {
      clauses.push('role = ?');
      params.push(roleFilter);
    }
    if (q) {
      clauses.push('(name LIKE ? OR email LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like);
    }
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db
      .prepare(`
        SELECT id, name, email, role, bio, hardware_specs, is_banned, email_verified, created_at, last_login_at
        FROM goshawk_users
        ${whereSql}
        ORDER BY
          CASE role WHEN 'admin' THEN 1 WHEN 'moderator' THEN 2 ELSE 3 END ASC,
          created_at DESC
        LIMIT 200
      `)
      .all(...params) as any[];

    const countsRow = db
      .prepare(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) as admins,
          SUM(CASE WHEN role = 'moderator' THEN 1 ELSE 0 END) as moderators,
          SUM(CASE WHEN role = 'member' THEN 1 ELSE 0 END) as members,
          SUM(CASE WHEN is_banned = 1 THEN 1 ELSE 0 END) as banned
        FROM goshawk_users
      `)
      .get() as any;

    res.json({
      users: rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        email: String(r.email),
        role: String(r.role),
        isBanned: Boolean(r.is_banned),
        emailVerified: Boolean(r.email_verified),
        createdAt: String(r.created_at),
        lastLoginAt: r.last_login_at ? String(r.last_login_at) : null,
      })),
      counts: {
        total: Number(countsRow?.total || 0),
        admins: Number(countsRow?.admins || 0),
        moderators: Number(countsRow?.moderators || 0),
        members: Number(countsRow?.members || 0),
        banned: Number(countsRow?.banned || 0),
      },
    });
  } catch {
    res.status(500).json({ error: 'Unable to load Goshawk OS members.' });
  }
});

goshawkAuthRouter.post('/users', requireGoshawkAdmin, async (req, res) => {
  try {
    const cleanName = String(req.body?.name || '').trim();
    const cleanEmail = String(req.body?.email || '').trim();
    const cleanPassword = String(req.body?.password || '').trim();
    const requestedRole = String(req.body?.role || 'member').trim().toLowerCase();
    if (cleanName.length < 2 || cleanName.length > 40) {
      return res.status(400).json({ error: 'Display name must be between 2 and 40 characters.' });
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (cleanPassword.length < 8 || !/[a-zA-Z]/.test(cleanPassword) || !/[0-9]/.test(cleanPassword)) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 8 characters with letters and numbers.' });
    }
    if (!ALLOWED_ROLES.includes(requestedRole as GoshawkUserRole)) {
      return res.status(400).json({ error: 'Role must be admin, moderator, or member.' });
    }
    const db = getDB();
    const existing = db
      .prepare('SELECT 1 FROM goshawk_users WHERE LOWER(email) = LOWER(?)')
      .get(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const hash = await bcrypt.hash(cleanPassword, 10);
    const id = `gusr-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
    const nowIso = new Date().toISOString();
    db.prepare(`
      INSERT INTO goshawk_users (
        id, name, email, canonical_email, password_hash, role, bio, hardware_specs,
        is_banned, email_verified, signup_ip, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, '', '', 0, 1, 'admin-created', ?)
    `).run(id, cleanName, cleanEmail, cleanEmail.toLowerCase(), hash, requestedRole, nowIso);
    const created = db.prepare('SELECT * FROM goshawk_users WHERE id = ?').get(id);
    return res.status(201).json({ success: true, user: serializeGoshawkUser(created) });
  } catch {
    return res.status(500).json({ error: 'Failed to create account.' });
  }
});

goshawkAuthRouter.patch('/users/:id/role', requireGoshawkAdmin, (req, res) => {
  try {
    const targetId = String(req.params.id || '').trim();
    const nextRole = String(req.body?.role || '').trim().toLowerCase();
    if (!ALLOWED_ROLES.includes(nextRole as GoshawkUserRole)) {
      return res.status(400).json({ error: 'Role must be admin, moderator, or member.' });
    }
    const db = getDB();
    const target = db.prepare('SELECT id, role FROM goshawk_users WHERE id = ?').get(targetId) as any;
    if (!target) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    if (target.role === 'admin' && nextRole !== 'admin') {
      const adminCount = (
        db.prepare("SELECT COUNT(*) as cnt FROM goshawk_users WHERE role = 'admin'").get() as {
          cnt: number;
        }
      ).cnt;
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Cannot demote the last remaining administrator.' });
      }
    }
    db.prepare('UPDATE goshawk_users SET role = ? WHERE id = ?').run(nextRole, targetId);
    const updated = db.prepare('SELECT * FROM goshawk_users WHERE id = ?').get(targetId);
    return res.json({ success: true, user: serializeGoshawkUser(updated) });
  } catch {
    return res.status(500).json({ error: 'Failed to update role.' });
  }
});

goshawkAuthRouter.patch('/users/:id/ban', requireGoshawkStaff, (req: GoshawkAuthedRequest, res) => {
  try {
    const actor = req.goshawkUser!;
    const targetId = String(req.params.id || '').trim();
    const banned = Boolean(req.body?.banned);
    if (targetId === actor.id) {
      return res.status(400).json({ error: 'You cannot suspend your own account.' });
    }
    const db = getDB();
    const target = db.prepare('SELECT id, role FROM goshawk_users WHERE id = ?').get(targetId) as any;
    if (!target) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    if (target.role === 'admin') {
      return res.status(403).json({ error: 'Administrator accounts cannot be suspended.' });
    }
    if (actor.role === 'moderator' && target.role === 'moderator') {
      return res
        .status(403)
        .json({ error: 'Only administrators can suspend moderator accounts.' });
    }
    db.prepare('UPDATE goshawk_users SET is_banned = ? WHERE id = ?').run(banned ? 1 : 0, targetId);
    return res.json({ success: true, id: targetId, isBanned: banned });
  } catch {
    return res.status(500).json({ error: 'Could not update account suspension status.' });
  }
});

goshawkAuthRouter.delete('/users/:id', requireGoshawkAdmin, (req: GoshawkAuthedRequest, res) => {
  try {
    const actor = req.goshawkUser!;
    const targetId = String(req.params.id || '').trim();
    if (targetId === actor.id) {
      return res.status(400).json({ error: 'You cannot delete your own administrator account.' });
    }
    const db = getDB();
    const target = db.prepare('SELECT id, role FROM goshawk_users WHERE id = ?').get(targetId) as any;
    if (!target) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    if (target.role === 'admin') {
      const adminCount = (
        db.prepare("SELECT COUNT(*) as cnt FROM goshawk_users WHERE role = 'admin'").get() as {
          cnt: number;
        }
      ).cnt;
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Cannot delete the last remaining administrator.' });
      }
    }
    db.prepare('DELETE FROM goshawk_users WHERE id = ?').run(targetId);
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: 'Could not delete account.' });
  }
});

goshawkAuthRouter.get('/download-bundle', requireGoshawkAdmin, (_req, res) => {
  try {
    const bundlePath = path.resolve(process.cwd(), 'goshawk-os-bundle.zip');
    if (!fs.existsSync(bundlePath)) {
      return res.status(404).json({
        error: 'goshawk-os-bundle.zip has not been built yet. Run npm run pack:goshawk first.',
      });
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="goshawk-os-bundle.zip"');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res.sendFile(bundlePath);
  } catch {
    return res.status(500).json({ error: 'Unable to serve deployment bundle.' });
  }
});
