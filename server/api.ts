import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDB, isInstalled, setInstalled } from './db';
import { TARGET_APP_VERSION } from './paritySeed';
import { saveWallpaperBuffer, embedSourceAnchorsOnDisk, wallpapersDir, thumbnailsDir, uploadsDir, ensureUploadDirs, normalizeAllMediaToLocalDisk, auditMediaStorageReadOnly, deleteWallpapersFromDB, optimizeOversizedThumbnailsToWebp } from './storage';
import { invalidateSitemapCache } from './sitemapGenerator';
import {
  getOrCreateIndexNowKey,
  getIndexNowKeyLocation,
  getLastIndexNowStatus,
  collectAllCanonicalSiteUrls,
  buildWallpaperIndexNowUrls,
  submitToIndexNow,
  notifyIndexNowAsync,
} from './indexNow';
import {
  recordAnalyticsEvent,
  queryAdminAnalytics,
  ALLOWED_CLIENT_EVENTS,
  type AnalyticsRange,
} from './analytics';
import { CATEGORIES_TREE } from '../src/data/categoriesData';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import {
  getClientIp,
  validateSignupEmail,
  generateSixDigitCode,
  hashVerificationCode,
  getEmailDeliveryProvider,
  sendVerificationCodeEmail,
  testEmailDelivery,
} from './emailSecurity';

// Safe dynamic loaders with automatic zero-dependency native fetch fallbacks
async function getGeminiClient(apiKey: string) {
  try {
    const mod = await import('@google/genai');
    return new mod.GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  } catch (err) {
    // Zero-dependency fallback using native Node.js fetch (No npm install required)
    return {
      models: {
        generateContent: async (req: any) => {
          const model = req.model || 'gemini-4-hydrogen';
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
          const res = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'aistudio-build',
            },
            body: JSON.stringify({
              contents: Array.isArray(req.contents)
                ? req.contents
                : typeof req.contents === 'string'
                ? [{ parts: [{ text: req.contents }] }]
                : [req.contents],
              generationConfig: req.config || {},
            }),
          });
          const data = (await res.json()) as any;
          if (!res.ok || data.error) {
            throw new Error(data.error?.message || `Gemini API call failed (${res.status})`);
          }
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          return { text, candidates: data.candidates };
        },
      },
    };
  }
}

async function createStripeCheckoutSessionDirect(
  secretKey: string,
  params: {
    pack: (typeof AI_CREDIT_PACKS)[0];
    user: { id: string; email?: string; name?: string };
    origin: string;
  }
): Promise<{ id: string; url: string }> {
  // Method 1: Try Stripe SDK if installed
  try {
    const mod = await import('stripe');
    const StripeClass = (mod as any).default || mod;
    const stripe = new StripeClass(secretKey);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `mydesktop.club – ${params.pack.name} (${params.pack.credits} AI Wallpaper Credits)`,
              description: params.pack.description,
              tax_code: 'txcd_10000000',
            },
            unit_amount: params.pack.priceCents,
          },
          quantity: 1,
        },
      ],
      metadata: {
        userId: params.user.id,
        userEmail: params.user.email || '',
        packId: params.pack.id,
        credits: String(params.pack.credits),
      },
      client_reference_id: params.user.id,
      customer_email: params.user.email || undefined,
      success_url: `${params.origin}/?payment_status=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${params.origin}/?payment_status=cancelled`,
    });
    return { id: session.id, url: session.url! };
  } catch (sdkErr: any) {
    // Method 2: Pure native Node.js fetch to Stripe REST API (zero npm dependencies)
    const body = new URLSearchParams();
    body.append('mode', 'payment');
    body.append('line_items[0][price_data][currency]', 'usd');
    body.append('line_items[0][price_data][unit_amount]', String(params.pack.priceCents));
    body.append(
      'line_items[0][price_data][product_data][name]',
      `mydesktop.club – ${params.pack.name} (${params.pack.credits} AI Wallpaper Credits)`
    );
    body.append('line_items[0][price_data][product_data][description]', params.pack.description);
    body.append('line_items[0][price_data][product_data][tax_code]', 'txcd_10000000');
    body.append('line_items[0][quantity]', '1');
    body.append('client_reference_id', params.user.id);
    if (params.user.email) {
      body.append('customer_email', params.user.email);
    }
    body.append('metadata[userId]', params.user.id);
    body.append('metadata[userEmail]', params.user.email || '');
    body.append('metadata[packId]', params.pack.id);
    body.append('metadata[credits]', String(params.pack.credits));
    body.append('success_url', `${params.origin}/?payment_status=success&session_id={CHECKOUT_SESSION_ID}`);
    body.append('cancel_url', `${params.origin}/?payment_status=cancelled`);

    let res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    let data = (await res.json()) as any;
    if (!res.ok && data.error?.message?.toLowerCase().includes('managed_payments')) {
      // Auto-fallback: if Managed Payments has account issues, bypass managed_payments per Stripe API recommendation
      body.append('managed_payments[enabled]', 'false');
      res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });
      data = (await res.json()) as any;
    }

    if (!res.ok || data.error) {
      throw new Error(data.error?.message || `Stripe API error (${res.status})`);
    }

    if (!data.url) {
      throw new Error('Stripe did not return a valid checkout session URL.');
    }

    return { id: data.id, url: data.url };
  }
}

async function retrieveStripeSessionDirect(secretKey: string, sessionId: string): Promise<any> {
  try {
    const mod = await import('stripe');
    const StripeClass = (mod as any).default || mod;
    const stripe = new StripeClass(secretKey);
    return await stripe.checkout.sessions.retrieve(sessionId);
  } catch {
    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    });
    const data = (await res.json()) as any;
    if (!res.ok || data.error) {
      throw new Error(data.error?.message || `Stripe session verification failed (${res.status})`);
    }
    return data;
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET || 'mydesktop-club-standalone-secret-key-2026';
export const apiRouter = express.Router();

// Helper to authenticate JWT
export function authenticateToken(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    (req as any).user = user;
    next();
  });
}

function getOptionalUserIdFromReq(req: express.Request): string | null {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return null;
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    return decoded?.id ? String(decoded.id) : null;
  } catch {
    return null;
  }
}

// Dedicated Image Proxy for Art Institute of Chicago, Wallhaven, Wikimedia, and external wallpaper downloads
// Resolves 403 Forbidden Cloudflare bot mitigation and CORS blocking by passing standard browser User-Agent & Referer
apiRouter.get('/proxy-image', async (req, res) => {
  try {
    const targetUrl = req.query.url as string;
    const apiKey = (req.query.apikey as string) || '';

    if (!targetUrl) {
      return res.status(400).send('Invalid or missing target image URL');
    }

    // 1. Direct local disk interception: if URL is local /uploads/...
    const cleanUrl = targetUrl.split('?')[0].split('#')[0];
    const filename = cleanUrl.split('/').pop() || '';

    if (
      cleanUrl.includes('/uploads/wallpapers/') ||
      cleanUrl.includes('/uploads/thumbnails/')
    ) {
      const isThumb = cleanUrl.includes('thumbnails/') || cleanUrl.includes('thumb_');
      const localCandidate = isThumb
        ? path.resolve(thumbnailsDir, filename)
        : path.resolve(wallpapersDir, filename);

      if (fs.existsSync(localCandidate)) {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Vary', 'Origin');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(localCandidate);
      }
    }

    // If not starting with http, return error
    if (!targetUrl.startsWith('http')) {
      if (filename) {
        const wpPath = path.resolve(wallpapersDir, filename);
        if (fs.existsSync(wpPath)) {
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
          res.setHeader('Vary', 'Origin');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          return res.sendFile(wpPath);
        }
      }
      return res.status(400).send('Invalid or missing target image URL');
    }

    const isWallhaven = targetUrl.includes('wallhaven.cc');
    const isArtic = targetUrl.includes('artic.edu');

    let finalUrl = targetUrl;

    if (isWallhaven && apiKey && !finalUrl.includes('apikey=')) {
      finalUrl += (finalUrl.includes('?') ? '&' : '?') + `apikey=${encodeURIComponent(apiKey)}`;
    }

    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    };

    if (isWallhaven) {
      headers['Referer'] = 'https://wallhaven.cc/';
      if (apiKey) {
        headers['X-API-Key'] = apiKey;
      }
    } else if (isArtic) {
      headers['Referer'] = 'https://www.artic.edu/';
      headers['Origin'] = 'https://www.artic.edu';
    } else if (targetUrl.includes('pixabay.com')) {
      headers['Referer'] = 'https://pixabay.com/';
      headers['Origin'] = 'https://pixabay.com';
    }

    let upstream = await fetch(finalUrl, { headers });

    // Handle 429 Too Many Requests with automatic backoff
    if (upstream.status === 429) {
      await new Promise((r) => setTimeout(r, 1200));
      upstream = await fetch(finalUrl, { headers });
    }

    if (!upstream.ok) {
      return res.status(upstream.status).send(`Upstream returned HTTP ${upstream.status}`);
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    const arrayBuffer = await upstream.arrayBuffer();
    return res.send(Buffer.from(arrayBuffer));
  } catch (err: any) {
    console.error('[Image Proxy Error]:', err?.message || err);
    return res.status(502).send('Error proxying image download');
  }
});

// Pixabay API proxy route (handles search, photos, orientation, min_width, etc.)
apiRouter.get('/pixabay*', async (req, res) => {
  try {
    const urlObj = new URL(req.url, 'http://localhost');
    const queryParams = new URLSearchParams(urlObj.search);

    let apiKey = (req.headers['x-pixabay-key'] as string) ||
                 req.headers['authorization']?.replace(/^Bearer\s+/i, '') ||
                 queryParams.get('key') ||
                 process.env.PIXABAY_API_KEY ||
                 process.env.VITE_PIXABAY_API_KEY ||
                 '';

    if (apiKey) {
      queryParams.set('key', apiKey.trim());
    }

    if (!queryParams.has('image_type')) {
      queryParams.set('image_type', 'photo');
    }

    const targetUrl = `https://pixabay.com/api/?${queryParams.toString()}`;

    const response = await fetch(targetUrl, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'mydesktop.club/1.0 (WallScan Wallpaper Aggregator)',
      },
    });

    res.status(response.status);
    res.setHeader('Content-Type', response.headers.get('content-type') || 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    const text = await response.text();
    res.send(text);
  } catch (err: any) {
    console.error('[Pixabay Proxy Error]:', err?.message || err);
    res.status(502).json({ error: 'Failed to communicate with Pixabay API', details: err?.message });
  }
});

// ========================================================
// 1. INSTALLATION SYSTEM & HEALTH CHECK API
// ========================================================

apiRouter.get('/health', (_req, res) => {
  const nodeVersion = process.version;
  const majorVersion = parseInt(nodeVersion.replace(/^v/, '').split('.')[0], 10);
  const isCompatibleNode = majorVersion >= 18;

  let isSqliteOk = false;
  try {
    const db = getDB();
    const result = db.prepare('SELECT 1 as ok').get() as { ok: number };
    isSqliteOk = Boolean(result && result.ok === 1);
  } catch (err) {
    console.warn('[Health] SQLite check error:', err);
  }

  let dataWritable = false;
  try {
    const testFile = path.resolve(process.cwd(), 'data', '.health_check_tmp');
    fs.writeFileSync(testFile, 'ok', 'utf-8');
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
      dataWritable = true;
    }
  } catch {
    dataWritable = false;
  }

  let uploadsWritable = false;
  try {
    const testFile = path.resolve(uploadsDir, '.health_check_tmp');
    fs.writeFileSync(testFile, 'ok', 'utf-8');
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
      uploadsWritable = true;
    }
  } catch {
    uploadsWritable = false;
  }

  return res.json({
    status: isSqliteOk && dataWritable && uploadsWritable ? 'healthy' : 'warning',
    node: {
      version: nodeVersion,
      major: majorVersion,
      compatible: isCompatibleNode,
      recommended: majorVersion >= 20,
    },
    database: {
      driver: 'better-sqlite3 (WAL Mode)',
      ready: isSqliteOk,
    },
    storage: {
      uploadsDir,
      uploadsWritable,
      dataWritable,
    },
    system: {
      isPassenger: Boolean(process.env.PASSENGER_APP_ENV || process.env.PORT?.includes?.('.sock')),
      environment: process.env.NODE_ENV || 'development',
      port: process.env.PORT || 3000,
      uptimeSeconds: Math.floor(process.uptime()),
      memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    },
  });
});

apiRouter.get('/install/status', (_req, res) => {
  try {
    const installed = isInstalled();
    const db = getDB();
    const row = db.prepare('SELECT * FROM installer_status WHERE id = 1').get() as any;
    const wpCount = db.prepare('SELECT COUNT(*) as count FROM wallpapers').get() as { count: number };
    const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };

    return res.json({
      isInstalled: installed,
      installedAt: row?.installed_at || null,
      dbType: row?.db_type || 'sqlite',
      adminEmail: row?.admin_email || null,
      stats: {
        wallpapers: wpCount?.count || 0,
        users: userCount?.count || 0,
      },
    });
  } catch (err: any) {
    return res.json({
      isInstalled: false,
      error: err?.message,
    });
  }
});

apiRouter.post('/install/run', async (req, res) => {
  try {
    // If the system is already installed, require admin authentication
    if (isInstalled()) {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];
      if (!token) {
        return res.status(403).json({
          error: 'System is already installed. Only authenticated administrators can reconfigure or reinstall.',
        });
      }
      try {
        const decoded = jwt.verify(token, JWT_SECRET) as any;
        if (decoded?.role !== 'admin') {
          return res.status(403).json({
            error: 'Access denied: Administrative privileges required.',
          });
        }
      } catch {
        return res.status(403).json({
          error: 'Invalid or expired administrative credentials.',
        });
      }
    }

    const {
      dbType = 'sqlite',
      adminUsername = 'Administrator',
      adminEmail,
      adminPassword,
      siteTitle = 'mydesktop.club',
    } = req.body;

    if (!adminEmail || !adminPassword) {
      return res.status(400).json({ error: 'Admin email and secure password are required.' });
    }

    if (adminPassword.length < 6) {
      return res.status(400).json({ error: 'Admin password must be at least 6 characters long.' });
    }

    const db = getDB();

    // 1. Hash admin password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(adminPassword, salt);
    const adminId = 'usr-admin-' + Date.now();

    // Insert or update admin user
    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, avatar, bio, created_at)
      VALUES (?, ?, ?, ?, 'admin', ?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET
        name = excluded.name,
        password_hash = excluded.password_hash,
        role = 'admin'
    `).run(
      adminId,
      adminUsername,
      adminEmail,
      passwordHash,
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      'System Administrator & Platform Custodian',
      new Date().toISOString()
    );

    // 2. Seed Default Categories if empty
    const catCount = db.prepare('SELECT COUNT(*) as count FROM categories').get() as { count: number };
    if (catCount.count === 0) {
      const insertCat = db.prepare(`
        INSERT INTO categories (id, name, slug, parent_id, description, display_order)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO NOTHING
      `);

      let order = 0;
      for (const parent of CATEGORIES_TREE) {
        insertCat.run(parent.id, parent.name, parent.slug, null, parent.description || '', order++);
        if (parent.children) {
          for (const child of parent.children) {
            insertCat.run(child.id, child.name, child.slug, parent.id, child.description || '', order++);
          }
        }
      }
    }

    // 3. Seed Default Site Config
    const insertConfig = db.prepare(`
      INSERT INTO site_config (key, value_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
    `);

    insertConfig.run(
      'global',
      JSON.stringify({
        siteTitle,
        siteVersion: 'v3.0.6',
        maintenance_settings: {
          wallscan: { enabled: false, title: 'WallScan Under Scheduled Maintenance', message: 'WallScan is currently offline for scheduled upgrades.' },
          clubhouse: { enabled: false, title: 'Clubhouse Under Maintenance', message: 'The Clubhouse forum is paused for tuning.' },
          uploads: { enabled: false, title: 'Uploads Temporarily Suspended', message: 'Wallpaper submissions are paused.' },
          collections: { enabled: false, title: 'Collections Under Maintenance', message: 'Collections are undergoing maintenance.' },
          disableLightMode: false,
        },
        form_settings: {
          allowedResolutions: ['FHD (1920x1080)', '2K QHD (2560x1440)', '4K UHD (3840x2160)', 'Ultrawide (3440x1440)', 'Portrait (Mobile)'],
          minWidth: 1920,
          minHeight: 1080,
          maxFileSizeMb: 50,
          requireWatermarkCheck: true,
          autoApproveTrustedCreators: true,
          allowNsfwSubmissions: true,
          guidelinesText: 'High-resolution wallpapers only. Minimum 1080p Full HD. Mark NSFW content.',
          showAnnouncementBanner: false,
        },
      }),
      new Date().toISOString()
    );

    // 4. Mark as Installed & write lockfile
    setInstalled(true, adminEmail, dbType);

    // 5. Generate Admin JWT token
    const token = jwt.sign(
      { id: adminId, email: adminEmail, role: 'admin', name: adminUsername },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    return res.json({
      success: true,
      message: 'Standalone platform successfully installed!',
      token,
      user: {
        id: adminId,
        email: adminEmail,
        name: adminUsername,
        role: 'admin',
      },
    });
  } catch (err: any) {
    console.error('Installation error:', err);
    return res.status(500).json({ error: err?.message || 'Installation failed.' });
  }
});

// ========================================================
// 2. AUTHENTICATION API
// ========================================================

apiRouter.get('/auth/verification-config', (_req, res) => {
  const provider = getEmailDeliveryProvider();
  return res.json({
    emailVerificationEnabled: Boolean(provider),
    provider: provider || 'none',
  });
});

apiRouter.post('/admin/test-smtp', requireAdmin, async (req, res) => {
  try {
    const adminUser = (req as any).user;
    const targetEmail = String(req.body?.email || adminUser?.email || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid recipient email address.' });
    }
    const result = await testEmailDelivery(targetEmail);
    if (!result.ok) {
      return res.status(500).json({
        success: false,
        provider: result.provider,
        error: result.error || 'Failed to send test verification email.',
      });
    }
    return res.json({
      success: true,
      provider: result.provider,
      message: `Test 6-digit verification email sent to ${targetEmail} via ${result.provider?.toUpperCase()}.`,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Test email delivery failed.',
    });
  }
});

apiRouter.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const cleanEmail = String(email).trim();
    const cleanPassword = String(password).trim();
    const lower = cleanEmail.toLowerCase();
    const db = getDB();

    // Query user by email or display name case-insensitively, or by admin alias
    let user = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(name) = LOWER(?) LIMIT 1')
      .get(cleanEmail, cleanEmail) as any;
    if (!user && (lower === 'bricktop' || lower === 'rob' || lower === 'admin')) {
      user = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get() as any;
    }

    if (!user) {
      return res.status(401).json({ error: 'No account found with this email or display name. Please check your spelling or join the club.' });
    }

    let isMatch = false;
    if (user.password_hash) {
      isMatch = await bcrypt.compare(cleanPassword, user.password_hash);
    }

    // Support initial setup password for admin if hash didn't match
    if (!isMatch && (user.role === 'admin' || lower === 'rtuckwell@gmail.com')) {
      if (cleanPassword === 'admin123' || cleanPassword === 'admin1234') {
        isMatch = true;
        // Upgrade password hash to bcrypt in SQLite
        const newSalt = await bcrypt.genSalt(10);
        const newHash = await bcrypt.hash(cleanPassword, newSalt);
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, user.id);
      }
    }

    if (!isMatch) {
      return res.status(401).json({ error: 'Incorrect password. Please try again.' });
    }

    // If email verification is active and this member has not verified their inbox yet, trigger OTP step
    const deliveryProvider = getEmailDeliveryProvider();
    if (
      deliveryProvider &&
      user.email_verified === 0 &&
      user.role !== 'admin' &&
      user.role !== 'moderator'
    ) {
      const existingOtp = db
        .prepare('SELECT last_sent_at FROM email_verifications WHERE LOWER(email) = LOWER(?)')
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
          INSERT INTO email_verifications (email, user_id, code_hash, expires_at, attempts, last_sent_at)
          VALUES (?, ?, ?, ?, 0, ?)
          ON CONFLICT(email) DO UPDATE SET
            user_id = excluded.user_id,
            code_hash = excluded.code_hash,
            expires_at = excluded.expires_at,
            attempts = 0,
            last_sent_at = excluded.last_sent_at
        `).run(user.email.toLowerCase(), user.id, codeHash, expiresAt, nowIso);

        await sendVerificationCodeEmail({ to: user.email, name: user.name, code });
      }

      return res.status(403).json({
        success: false,
        requiresVerification: true,
        email: user.email,
        error: 'Please verify your email address with the 6-digit code sent to your inbox.',
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    let favorites: string[] = [];
    try {
      favorites = JSON.parse(user.favorites_json || '[]');
    } catch {}

    const hasAgeCookie = Boolean(req.headers.cookie && req.headers.cookie.includes('mywp_age_verified=true'));
    const isAgeVerified = Boolean(user.age_verified) || user.role === 'admin' || user.role === 'moderator' || hasAgeCookie || Boolean(req.body?.age_verified);
    if (isAgeVerified && !user.age_verified) {
      try {
        db.prepare('UPDATE users SET age_verified = 1 WHERE id = ?').run(user.id);
      } catch {}
    }
    if (isAgeVerified) {
      res.setHeader('Set-Cookie', 'mywp_age_verified=true; Max-Age=315360000; Path=/; SameSite=Lax');
    }

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        setup_gear: user.setup_gear || '',
        age_verified: isAgeVerified,
        birth_date: user.birth_date,
        favorites,
        ai_credits: user.ai_credits || 0,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Login failed' });
  }
});

apiRouter.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password, age_verified, birth_date, website_url, formOpenedAt } = req.body || {};

    // Layer 1A: Silent Anti-Bot Traps (honeypot field & minimum human typing duration)
    if (website_url && String(website_url).trim().length > 0) {
      return res.status(400).json({ error: 'Automated sign-ups are not permitted.' });
    }
    if (formOpenedAt && Number.isFinite(Number(formOpenedAt))) {
      const elapsedMs = Date.now() - Number(formOpenedAt);
      if (elapsedMs >= 0 && elapsedMs < 1500) {
        return res.status(400).json({ error: 'Please wait a moment before submitting the form.' });
      }
    }

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password required' });
    }

    const cleanName = String(name).trim();
    const cleanEmail = String(email).trim();
    const cleanPassword = String(password).trim();

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters long' });
    }

    // Layer 1B: Strict syntax, common provider typo detection, disposable/burner blocklist & live DNS MX check
    const emailValidation = await validateSignupEmail(cleanEmail);
    if (!emailValidation.ok) {
      return res.status(400).json({ error: emailValidation.error || 'Please enter a valid permanent email address.' });
    }
    const canonicalEmail = emailValidation.canonicalEmail;

    // Password strength requirement: minimum 8 characters, letters and numbers
    if (cleanPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }
    if (!/[a-zA-Z]/.test(cleanPassword) || !/[0-9]/.test(cleanPassword)) {
      return res.status(400).json({ error: 'Password must contain both letters and numbers' });
    }

    const db = getDB();
    const clientIp = getClientIp(req);
    const isLocalIp = clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === '::ffff:127.0.0.1' || clientIp === 'unknown';

    // Layer 1C: Per-IP Daily Signup Rate Limit (blocks automated account farming)
    if (!isLocalIp) {
      const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const recentFromIp = db
        .prepare('SELECT COUNT(*) as cnt FROM users WHERE signup_ip = ? AND created_at > ?')
        .get(clientIp, since24h) as { cnt: number } | undefined;

      if ((recentFromIp?.cnt || 0) >= 3) {
        return res.status(429).json({
          error: 'Too many accounts created from this network today. Please try again tomorrow or log in to your existing account.',
        });
      }
    }

    const deliveryProvider = getEmailDeliveryProvider();

    // Check duplicate email or canonical `+alias` / Gmail-dot duplicate
    const existing = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR (canonical_email IS NOT NULL AND canonical_email = ?)')
      .get(cleanEmail, canonicalEmail) as any;

    if (existing) {
      // Allow resuming an incomplete email verification if it's the exact same email & unverified
      if (
        deliveryProvider &&
        existing.email_verified === 0 &&
        existing.email.toLowerCase() === cleanEmail.toLowerCase()
      ) {
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(cleanPassword, salt);
        db.prepare('UPDATE users SET name = ?, password_hash = ?, signup_ip = ? WHERE id = ?').run(
          cleanName,
          passwordHash,
          clientIp,
          existing.id
        );

        const code = generateSixDigitCode();
        const codeHash = hashVerificationCode(cleanEmail, code);
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        const nowIso = new Date().toISOString();

        db.prepare(`
          INSERT INTO email_verifications (email, user_id, code_hash, expires_at, attempts, last_sent_at)
          VALUES (?, ?, ?, ?, 0, ?)
          ON CONFLICT(email) DO UPDATE SET
            user_id = excluded.user_id,
            code_hash = excluded.code_hash,
            expires_at = excluded.expires_at,
            attempts = 0,
            last_sent_at = excluded.last_sent_at
        `).run(cleanEmail.toLowerCase(), existing.id, codeHash, expiresAt, nowIso);

        const sendResult = await sendVerificationCodeEmail({ to: cleanEmail, name: cleanName, code });
        if (!sendResult.sent) {
          return res.status(500).json({
            error: sendResult.error || 'Could not send verification email right now. Please try again shortly.',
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
            ? 'An account with this email address already exists. Please log in.'
            : 'An account linked to this email inbox already exists. Please log in with your primary email.',
      });
    }

    const isAgeVerified = Boolean(age_verified);
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(cleanPassword, salt);
    const id = 'usr-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    const defaultAvatar = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80';
    const shouldVerifyByEmail = Boolean(deliveryProvider);

    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, avatar, bio, age_verified, birth_date, created_at, email_verified, canonical_email, signup_ip)
      VALUES (?, ?, ?, ?, 'member', ?, '', ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      cleanName,
      cleanEmail,
      passwordHash,
      defaultAvatar,
      isAgeVerified ? 1 : 0,
      birth_date || null,
      new Date().toISOString(),
      shouldVerifyByEmail ? 0 : 1,
      canonicalEmail,
      clientIp
    );

    // Layer 2: Send 6-digit Email Verification Code when SMTP / Resend is configured
    if (shouldVerifyByEmail) {
      const code = generateSixDigitCode();
      const codeHash = hashVerificationCode(cleanEmail, code);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      const nowIso = new Date().toISOString();

      db.prepare(`
        INSERT INTO email_verifications (email, user_id, code_hash, expires_at, attempts, last_sent_at)
        VALUES (?, ?, ?, ?, 0, ?)
        ON CONFLICT(email) DO UPDATE SET
          user_id = excluded.user_id,
          code_hash = excluded.code_hash,
          expires_at = excluded.expires_at,
          attempts = 0,
          last_sent_at = excluded.last_sent_at
      `).run(cleanEmail.toLowerCase(), id, codeHash, expiresAt, nowIso);

      const sendResult = await sendVerificationCodeEmail({ to: cleanEmail, name: cleanName, code });
      if (!sendResult.sent) {
        // Roll back pending user if email dispatch failed so the visitor isn't left stranded
        try {
          db.prepare('DELETE FROM users WHERE id = ?').run(id);
          db.prepare('DELETE FROM email_verifications WHERE LOWER(email) = LOWER(?)').run(cleanEmail);
        } catch {}
        return res.status(500).json({
          error: sendResult.error || 'Could not deliver your verification email. Please verify your email address and try again.',
        });
      }

      recordAnalyticsEvent(db, req, {
        eventType: 'signup',
        targetId: id,
        targetLabel: cleanName,
        meta: { requiresVerification: true },
        userId: id,
      });

      return res.json({
        success: true,
        requiresVerification: true,
        email: cleanEmail,
        message: `Verification code sent to ${cleanEmail}. Enter the 6-digit code to activate your account.`,
      });
    }

    const token = jwt.sign(
      { id, email: cleanEmail, role: 'member', name: cleanName },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    recordAnalyticsEvent(db, req, {
      eventType: 'signup',
      targetId: id,
      targetLabel: cleanName,
      meta: { requiresVerification: false },
      userId: id,
    });

    // Issue permanent 10-year age verification cookie
    res.setHeader('Set-Cookie', 'mywp_age_verified=true; Max-Age=315360000; Path=/; SameSite=Lax');

    return res.json({
      success: true,
      token,
      user: {
        id,
        name: cleanName,
        email: cleanEmail,
        role: 'member',
        avatar: defaultAvatar,
        bio: '',
        age_verified: true,
        birth_date: birth_date || null,
        favorites: [],
        ai_credits: 0,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Registration failed' });
  }
});

// POST /api/auth/verify-email: Confirm 6-digit verification code and activate account session
apiRouter.post('/auth/verify-email', (req, res) => {
  try {
    const { email, code } = req.body || {};
    const cleanEmail = String(email || '').trim();
    const cleanCode = String(code || '').replace(/\s+/g, '').trim();

    if (!cleanEmail || !/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: 'Please enter the 6-digit verification code from your inbox.' });
    }

    const db = getDB();
    const record = db
      .prepare('SELECT * FROM email_verifications WHERE LOWER(email) = LOWER(?)')
      .get(cleanEmail) as any;

    if (!record) {
      return res.status(404).json({ error: 'No pending verification code found for this email. Try resending a new code.' });
    }

    if (new Date(record.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'This verification code has expired. Click Resend Code to get a fresh one.' });
    }

    if ((record.attempts || 0) >= 5) {
      return res.status(429).json({ error: 'Too many incorrect attempts. Please click Resend Code to generate a new code.' });
    }

    const expectedHash = hashVerificationCode(cleanEmail, cleanCode);
    if (expectedHash !== record.code_hash) {
      db.prepare('UPDATE email_verifications SET attempts = attempts + 1 WHERE LOWER(email) = LOWER(?)').run(cleanEmail);
      const remaining = Math.max(0, 4 - (record.attempts || 0));
      return res.status(400).json({
        error: remaining > 0
          ? `Incorrect code. Please check your inbox (${remaining} ${remaining === 1 ? 'try' : 'tries'} left).`
          : 'Too many incorrect attempts. Please request a new verification code.',
      });
    }

    const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(cleanEmail) as any;
    if (!user) {
      return res.status(404).json({ error: 'User account no longer exists. Please sign up again.' });
    }

    db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(user.id);
    db.prepare('DELETE FROM email_verifications WHERE LOWER(email) = LOWER(?)').run(cleanEmail);

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    let favorites: string[] = [];
    try {
      favorites = JSON.parse(user.favorites_json || '[]');
    } catch {}

    res.setHeader('Set-Cookie', 'mywp_age_verified=true; Max-Age=315360000; Path=/; SameSite=Lax');

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        setup_gear: user.setup_gear || '',
        age_verified: true,
        birth_date: user.birth_date,
        favorites,
        ai_credits: user.ai_credits || 0,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Email verification failed' });
  }
});

// POST /api/auth/resend-verification: Resend a fresh 6-digit verification code (45s cooldown)
apiRouter.post('/auth/resend-verification', async (req, res) => {
  try {
    const { email } = req.body || {};
    const cleanEmail = String(email || '').trim();
    if (!cleanEmail) {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    if (!getEmailDeliveryProvider()) {
      return res.status(400).json({ error: 'Email delivery is not enabled on this server.' });
    }

    const db = getDB();
    const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(cleanEmail) as any;
    if (!user) {
      return res.status(404).json({ error: 'No pending account found for this email address.' });
    }
    if (user.email_verified === 1) {
      return res.status(400).json({ error: 'This email is already verified. Please log in.' });
    }

    const existingOtp = db
      .prepare('SELECT last_sent_at FROM email_verifications WHERE LOWER(email) = LOWER(?)')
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
      INSERT INTO email_verifications (email, user_id, code_hash, expires_at, attempts, last_sent_at)
      VALUES (?, ?, ?, ?, 0, ?)
      ON CONFLICT(email) DO UPDATE SET
        user_id = excluded.user_id,
        code_hash = excluded.code_hash,
        expires_at = excluded.expires_at,
        attempts = 0,
        last_sent_at = excluded.last_sent_at
    `).run(cleanEmail.toLowerCase(), user.id, codeHash, expiresAt, nowIso);

    const sendResult = await sendVerificationCodeEmail({ to: user.email, name: user.name, code });
    if (!sendResult.sent) {
      return res.status(500).json({
        error: sendResult.error || 'Failed to resend verification email. Please try again.',
      });
    }

    return res.json({
      success: true,
      message: `A fresh 6-digit code was sent to ${user.email}.`,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to resend verification code' });
  }
});

// GET /api/auth/me: Fetch current authenticated user's updated profile and credit balance
apiRouter.get('/auth/me', authenticateToken, (req, res) => {
  try {
    const userId = (req as any).user?.id;
    const db = getDB();
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
    if (!user) return res.status(404).json({ error: 'User not found' });
    let favorites = [];
    try {
      favorites = JSON.parse(user.favorites_json || '[]');
    } catch {}

    const hasAgeCookie = Boolean(req.headers.cookie && req.headers.cookie.includes('mywp_age_verified=true'));
    const isAgeVerified = Boolean(user.age_verified) || user.role === 'admin' || user.role === 'moderator' || hasAgeCookie;
    if (isAgeVerified && !user.age_verified) {
      try {
        db.prepare('UPDATE users SET age_verified = 1 WHERE id = ?').run(user.id);
      } catch {}
    }
    if (isAgeVerified) {
      res.setHeader('Set-Cookie', 'mywp_age_verified=true; Max-Age=315360000; Path=/; SameSite=Lax');
    }

    return res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        banner: user.banner || 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1600&q=80',
        bio: user.bio,
        setup_gear: user.setup_gear || '',
        age_verified: isAgeVerified,
        birth_date: user.birth_date,
        favorites,
        ai_credits: user.ai_credits || 0,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to fetch user' });
  }
});

// POST /api/auth/token: Refresh a valid authenticated user's JWT token and session payload
apiRouter.post('/auth/token', authenticateToken, (req, res) => {
  try {
    const authUser = (req as any).user;
    if (!authUser?.id) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const db = getDB();
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(authUser.id) as any;
    if (!user) {
      return res.status(404).json({ error: 'User not found in system' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    let favorites: string[] = [];
    try {
      favorites = JSON.parse(user.favorites_json || '[]');
    } catch {}

    const hasAgeCookie = Boolean(req.headers.cookie && req.headers.cookie.includes('mywp_age_verified=true'));
    const isAgeVerified = Boolean(user.age_verified) || user.role === 'admin' || user.role === 'moderator' || hasAgeCookie;
    if (isAgeVerified && !user.age_verified) {
      try {
        db.prepare('UPDATE users SET age_verified = 1 WHERE id = ?').run(user.id);
      } catch {}
    }
    if (isAgeVerified) {
      res.setHeader('Set-Cookie', 'mywp_age_verified=true; Max-Age=315360000; Path=/; SameSite=Lax');
    }

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        bio: user.bio,
        setup_gear: user.setup_gear || '',
        age_verified: isAgeVerified,
        birth_date: user.birth_date,
        favorites,
        ai_credits: user.ai_credits || 0,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to issue token' });
  }
});

// POST /api/user/verify-age: Record permanent age verification in SQLite database & issue 10-year cookie
apiRouter.post('/user/verify-age', (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let tokenUser: any = null;
    if (token) {
      try {
        tokenUser = jwt.verify(token, JWT_SECRET);
      } catch {}
    }

    const { userId: reqUserId, birthDate } = req.body || {};
    const targetUserId = tokenUser?.id || reqUserId;

    const db = getDB();
    if (targetUserId) {
      if (birthDate) {
        db.prepare('UPDATE users SET age_verified = 1, birth_date = ? WHERE id = ?').run(String(birthDate).trim(), targetUserId);
      } else {
        db.prepare('UPDATE users SET age_verified = 1 WHERE id = ?').run(targetUserId);
      }
    }

    // Set 10-year persistent cookie (315360000 seconds)
    res.setHeader('Set-Cookie', 'mywp_age_verified=true; Max-Age=315360000; Path=/; SameSite=Lax');

    return res.json({
      success: true,
      age_verified: true,
      birth_date: birthDate || null,
      message: 'Age verification permanently recorded in database and browser session.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to verify age' });
  }
});

// GET /api/admin/users: Return community user directory (email & birthdate masked unless admin or self)
apiRouter.get('/admin/users', (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let decoded: any = null;
    if (token) {
      try {
        decoded = jwt.verify(token, JWT_SECRET);
      } catch {}
    }
    const isAdmin = decoded?.role === 'admin';

    const db = getDB();
    const rows = db.prepare(`
      SELECT id, name, email, role, avatar, banner, bio, setup_gear, age_verified, birth_date, created_at, ai_credits, favorites_json
      FROM users
      ORDER BY created_at DESC
    `).all() as any[];

    const users = rows.map((r) => {
      let favorites = [];
      try {
        favorites = JSON.parse(r.favorites_json || '[]');
      } catch {}
      const canSeePrivate = isAdmin || (decoded?.id && decoded.id === r.id);
      const usernameClean = (r.name || 'member').toLowerCase().replace(/\s+/g, '_');
      return {
        id: r.id,
        name: r.name,
        username: `@${usernameClean}`,
        email: canSeePrivate ? r.email : undefined,
        role: r.role || 'member',
        status: 'active',
        avatar: r.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
        banner: r.banner || 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1600&q=80',
        bio: r.bio || '',
        setup_gear: r.setup_gear || '',
        forum_signature: r.bio || 'Community member on mydesktop.club',
        joined_at: r.created_at,
        forum_post_count: 0,
        approved_wallpapers_count: 0,
        age_verified: Boolean(r.age_verified) || r.role === 'admin' || r.role === 'moderator',
        birthdate: canSeePrivate ? r.birth_date : undefined,
        favorites,
        ai_credits: r.ai_credits || 0,
        theme: 'dark',
      };
    });

    return res.json({ success: true, users });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to fetch users from database' });
  }
});

// POST /api/admin/users: Create a new user in SQLite database (Admin only)
apiRouter.post('/admin/users', requireAdmin, async (req, res) => {
  try {
    const { name, email, role = 'member', avatar, banner, bio, age_verified = 1 } = req.body || {};
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(name).trim();

    const db = getDB();
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'A user with this email address already exists in the database' });
    }

    const salt = await bcrypt.genSalt(10);
    const defaultPassword = 'MemberPass2026!';
    const passwordHash = await bcrypt.hash(defaultPassword, salt);
    const id = 'usr-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    const createdAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, avatar, banner, bio, age_verified, created_at, ai_credits)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5)
    `).run(
      id,
      cleanName,
      cleanEmail,
      passwordHash,
      role,
      avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
      banner || 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1600&q=80',
      bio || '',
      age_verified ? 1 : 0,
      createdAt
    );

    const newUser = {
      id,
      name: cleanName,
      username: `@${cleanName.toLowerCase().replace(/\s+/g, '_')}`,
      email: cleanEmail,
      role,
      status: 'active',
      avatar: avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
      banner: banner || 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1600&q=80',
      bio: bio || '',
      forum_signature: bio || 'Community member on mydesktop.club',
      joined_at: createdAt,
      forum_post_count: 0,
      approved_wallpapers_count: 0,
      age_verified: Boolean(age_verified) || role === 'admin' || role === 'moderator',
      favorites: [],
      ai_credits: 5,
      theme: 'dark',
    };

    return res.json({ success: true, user: newUser });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to create user in database' });
  }
});

// DELETE /api/admin/users/:id: Remove a user from SQLite database (Admin only)
apiRouter.delete('/admin/users/:id', requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const db = getDB();
    const existing = db.prepare('SELECT id, role FROM users WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ error: 'User not found in database' });
    }
    if (existing.role === 'admin') {
      const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as any)?.c || 0;
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Cannot delete the only remaining site administrator.' });
      }
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    return res.json({ success: true, deletedId: id });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to delete user' });
  }
});

// PUT /api/admin/users/:id: Update user profile/favorites (self or admin) and permissions (admin only)
apiRouter.put('/admin/users/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const reqUser = (req as any).user;
    const isAdmin = reqUser?.role === 'admin';
    if (!isAdmin && reqUser?.id !== id) {
      return res.status(403).json({ error: 'Access denied: cannot modify another user profile.' });
    }

    const { name, email, role, age_verified, bio, setup_gear, avatar, banner, favorites } = req.body;
    const db = getDB();
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ error: 'User not found' });
    }

    const safeRole = isAdmin && role ? role : null;
    const favoritesJson = Array.isArray(favorites) ? JSON.stringify(favorites) : null;

    db.prepare(`
      UPDATE users
      SET name = COALESCE(?, name),
          email = COALESCE(?, email),
          role = COALESCE(?, role),
          age_verified = COALESCE(?, age_verified),
          bio = COALESCE(?, bio),
          setup_gear = COALESCE(?, setup_gear),
          avatar = COALESCE(?, avatar),
          banner = COALESCE(?, banner),
          favorites_json = COALESCE(?, favorites_json)
      WHERE id = ?
    `).run(
      name || null,
      email || null,
      safeRole,
      age_verified !== undefined ? (age_verified ? 1 : 0) : null,
      bio !== undefined ? bio : null,
      setup_gear !== undefined ? String(setup_gear).trim() : null,
      avatar || null,
      banner || null,
      favoritesJson,
      id
    );
    const updated = db.prepare('SELECT id, name, email, role, age_verified, bio, setup_gear, avatar, banner, favorites_json FROM users WHERE id = ?').get(id) as any;
    let parsedFavorites: string[] = [];
    try {
      parsedFavorites = JSON.parse(updated?.favorites_json || '[]');
    } catch {}
    return res.json({
      success: true,
      user: {
        ...updated,
        setup_gear: updated?.setup_gear || '',
        age_verified: Boolean(updated?.age_verified),
        favorites: parsedFavorites,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to update user' });
  }
});

// POST /api/user/change-password: Allow user (self) or admin to change account password
apiRouter.post('/user/change-password', authenticateToken, async (req, res) => {
  try {
    const reqUser = (req as any).user;
    const { userId, newPassword } = req.body || {};
    if (reqUser?.role !== 'admin' && reqUser?.id !== userId) {
      return res.status(403).json({ error: 'Access denied: cannot change another user password.' });
    }
    if (!userId || !newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword.trim(), salt);

    const db = getDB();
    const result = db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, userId);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'User account not found' });
    }

    return res.json({ success: true, message: 'Password updated successfully' });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to update password' });
  }
});

// ========================================================
// 3. WALLPAPERS API
// ========================================================

const BRICKTOP_LEGACY_UPLOADER_IDS = new Set([
  'usr-admin-rtuckwell',
  'user-rob',
  'user-ai-creator',
  'guest',
  'usr-community',
  'desktopshop',
]);

const BRICKTOP_LEGACY_UPLOADER_NAMES = new Set([
  '',
  'rob',
  '@rob',
  'rob (admin)',
  'rtuckwell',
  'admin',
  'administrator',
  'ai creator',
  'ai studio',
  'ai studio creator',
  'ai wallpaper studio',
  'guest',
  'desktopshop',
  'mydesktop studio',
]);

function resolveCanonicalUploaderName(row: {
  id?: string;
  uploader_id?: string;
  uploader_name?: string;
  uploader_role?: string;
}): string {
  const rawName = String(row.uploader_name || '').trim();
  const lowerName = rawName.toLowerCase();
  const uploaderId = String(row.uploader_id || '').trim();
  const wpId = String(row.id || '').trim();
  if (
    BRICKTOP_LEGACY_UPLOADER_IDS.has(uploaderId) ||
    BRICKTOP_LEGACY_UPLOADER_NAMES.has(lowerName) ||
    row.uploader_role === 'admin' ||
    wpId.startsWith('wp-ai-')
  ) {
    return 'Bricktop';
  }
  return rawName || 'Bricktop';
}

apiRouter.get('/wallpapers', (req, res) => {
  try {
    const db = getDB();
    const { status = 'Approved', limit = 500 } = req.query;

    let query = 'SELECT * FROM wallpapers';
    const params: any[] = [];

    if (status && status !== 'all') {
      query += ' WHERE status = ?';
      params.push(status);
    }
    query += ' ORDER BY created_at DESC LIMIT ?';
    params.push(Number(limit));

    const rows = db.prepare(query).all(...params) as any[];

    // Parse JSON columns and guarantee canonical Bricktop attribution for owner/AI/legacy uploads
    const wallpapers = rows.map((r) => ({
      ...r,
      uploader_name: resolveCanonicalUploaderName(r),
      category_path: JSON.parse(r.category_path_json || '[]'),
      tags: JSON.parse(r.tags_json || '[]'),
      dominant_colors: JSON.parse(r.dominant_colors_json || '[]'),
      is_nsfw: Boolean(r.is_nsfw),
      possible_duplicate: Boolean(r.possible_duplicate),
    }));

    return res.json({ wallpapers });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to fetch wallpapers' });
  }
});

// Single wallpaper lookup for deep-linked share URLs (/wallpaper/:id)
apiRouter.get('/wallpapers/:id', (req, res) => {
  try {
    const db = getDB();
    const rawId = decodeURIComponent(req.params.id || '').trim();
    if (!rawId) {
      return res.status(400).json({ error: 'Missing wallpaper ID' });
    }

    const row = db
      .prepare('SELECT * FROM wallpapers WHERE id = ? OR id = ?')
      .get(rawId, `wp-${rawId}`) as any;

    if (!row) {
      return res.status(404).json({ error: 'Wallpaper not found' });
    }

    return res.json({
      wallpaper: {
        ...row,
        uploader_name: resolveCanonicalUploaderName(row),
        category_path: JSON.parse(row.category_path_json || '[]'),
        tags: JSON.parse(row.tags_json || '[]'),
        dominant_colors: JSON.parse(row.dominant_colors_json || '[]'),
        is_nsfw: Boolean(row.is_nsfw),
        possible_duplicate: Boolean(row.possible_duplicate),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to fetch wallpaper' });
  }
});

// Media upload endpoint: accepts direct raw binary buffer stream OR base64 JSON data and writes image locally
apiRouter.post('/upload-wallpaper', async (req, res) => {
  try {
    let buffer: Buffer | null = null;
    let filename = 'wallpaper.jpg';
    let thumbBuffer: Buffer | undefined;

    const extractUploadHeaders = () => {
      const rawHeaderName = req.headers['x-filename'] as string;
      if (rawHeaderName) {
        try {
          filename = decodeURIComponent(rawHeaderName);
        } catch {
          filename = rawHeaderName;
        }
      } else if (req.query.filename) {
        filename = String(req.query.filename);
      }

      const rawThumbHeader = req.headers['x-thumbnail-base64'] as string;
      if (rawThumbHeader) {
        try {
          const cleanThumb = rawThumbHeader.includes(',') ? rawThumbHeader.split(',')[1] : rawThumbHeader;
          thumbBuffer = Buffer.from(cleanThumb, 'base64');
        } catch {}
      }
    };

    // Mode 1: Direct binary stream (Content-Type: image/* or application/octet-stream)
    if (Buffer.isBuffer(req.body) && req.body.length > 0) {
      buffer = req.body;
      extractUploadHeaders();
    }
    // Mode 2: JSON payload with base64Data (including stringified fallback if proxy rewrote Content-Type)
    else if (req.body && (typeof req.body === 'object' || typeof req.body === 'string')) {
      let parsedBody: any = req.body;
      if (typeof req.body === 'string') {
        try {
          parsedBody = JSON.parse(req.body);
        } catch {
          parsedBody = null;
        }
      }
      if (parsedBody && typeof parsedBody === 'object') {
        const { filename: reqFilename, base64Data, thumbnailBase64 } = parsedBody;
        if (reqFilename) filename = reqFilename;

        if (base64Data && typeof base64Data === 'string') {
          const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
          buffer = Buffer.from(cleanBase64, 'base64');
        }

        if (thumbnailBase64 && typeof thumbnailBase64 === 'string') {
          try {
            const cleanThumb = thumbnailBase64.includes(',') ? thumbnailBase64.split(',')[1] : thumbnailBase64;
            thumbBuffer = Buffer.from(cleanThumb, 'base64');
          } catch {}
        }
      }
    }

    // Mode 3: Resilient raw-stream fallback if Express body parsers skipped an unusual/missing Content-Type
    if ((!buffer || buffer.length === 0) && !req.readableEnded) {
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (!contentType.includes('application/json') && !contentType.includes('application/x-www-form-urlencoded')) {
        const MAX_STREAM_BYTES = 150 * 1024 * 1024;
        const rawStreamBuf = await new Promise<Buffer>((resolve, reject) => {
          const chunks: Buffer[] = [];
          let totalBytes = 0;
          req.on('data', (chunk: Buffer | string) => {
            const bufChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            totalBytes += bufChunk.length;
            if (totalBytes > MAX_STREAM_BYTES) {
              req.destroy();
              reject(new Error('Uploaded image exceeds the 150MB limit.'));
              return;
            }
            chunks.push(bufChunk);
          });
          req.on('end', () => resolve(Buffer.concat(chunks)));
          req.on('error', (streamErr) => reject(streamErr));
        });
        if (rawStreamBuf.length > 0) {
          buffer = rawStreamBuf;
          extractUploadHeaders();
        }
      }
    }

    if (!buffer || buffer.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No image data received. Provide raw image binary stream or valid base64Data.',
      });
    }

    const saved = await saveWallpaperBuffer(buffer, filename || 'wallpaper.jpg', thumbBuffer);

    // Verify physical file was written to disk
    const savedPath = path.resolve(wallpapersDir, saved.filename);
    if (!fs.existsSync(savedPath) || fs.statSync(savedPath).size === 0) {
      throw new Error(`File was not created on server disk at ${savedPath}`);
    }

    return res.json({
      success: true,
      url: saved.url,
      thumbnailUrl: saved.thumbnailUrl,
      filename: saved.filename,
      size: saved.size,
      thumbnailSize: saved.thumbnailSize,
      thumbnailNeedsClientCompression: saved.thumbnailSize > 250_000,
    });
  } catch (err: any) {
    console.error('File upload error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Upload failed' });
  }
});

// Compact client-generated WebP thumbnail sidecar (safety net if host lacks server encoders)
apiRouter.post('/upload-thumbnail', (req, res) => {
  try {
    const { thumbnailUrl, base64Data } = req.body || {};
    if (
      typeof thumbnailUrl !== 'string' ||
      !thumbnailUrl.startsWith('/uploads/thumbnails/') ||
      typeof base64Data !== 'string' ||
      !base64Data.includes('base64,')
    ) {
      return res.status(400).json({ success: false, error: 'Invalid thumbnail upload payload' });
    }

    const oldFile = path.basename(thumbnailUrl.replace(/^\/uploads\/thumbnails\//, '').split('?')[0]);
    if (!oldFile || oldFile.includes('..') || oldFile.includes('\\')) {
      return res.status(400).json({ success: false, error: 'Invalid thumbnail path' });
    }

    const isWebp = base64Data.startsWith('data:image/webp');
    const ext = isWebp ? '.webp' : '.jpg';
    const baseClean = base64Data.split('base64,')[1];
    const buf = Buffer.from(baseClean, 'base64');
    if (buf.length === 0 || buf.length > 500_000) {
      return res.status(400).json({ success: false, error: 'Thumbnail buffer must be compact (<= 500 KB)' });
    }

    ensureUploadDirs();
    const newFile = `${oldFile.replace(/\.[^/.]+$/, '')}${ext}`;
    const newPath = path.resolve(thumbnailsDir, newFile);
    const oldPath = path.resolve(thumbnailsDir, oldFile);
    fs.writeFileSync(newPath, buf);
    if (oldPath !== newPath && fs.existsSync(oldPath)) {
      try { fs.unlinkSync(oldPath); } catch {}
    }

    return res.json({
      success: true,
      thumbnailUrl: `/uploads/thumbnails/${newFile}`,
      thumbnailSize: buf.length,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed saving compact thumbnail' });
  }
});

apiRouter.post('/wallpapers', (req, res) => {
  try {
    const db = getDB();
    const wp = req.body || {};
    const wpId = wp.id || 'wp-' + Date.now();

    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let decoded: any = null;
    if (token) {
      try {
        decoded = jwt.verify(token, JWT_SECRET);
      } catch {
        decoded = null;
      }
    }
    const isStaff = decoded?.role === 'admin' || decoded?.role === 'moderator';

    const existing = db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(wpId) as any;
    if (existing) {
      if (!decoded) {
        return res.status(401).json({ error: 'Authentication required to update wallpapers' });
      }
      const isOwner = decoded.id === existing.uploader_id;
      const canEditMetadata = isStaff || isOwner;

      const canonicalExistingUploaderName = resolveCanonicalUploaderName(existing);
      db.prepare(`
        UPDATE wallpapers SET
          title = ?,
          description = ?,
          url = ?,
          thumbnail = ?,
          uploader_name = ?,
          status = ?,
          category_id = ?,
          category_path_json = ?,
          tags_json = ?,
          is_nsfw = ?,
          orientation = ?,
          resolution_tier = ?,
          rating_avg = ?,
          rating_count = ?,
          favorites_count = ?,
          views = ?,
          watermark_check = ?,
          watermark_note = ?,
          rejection_reason = ?
        WHERE id = ?
      `).run(
        canEditMetadata ? (wp.title ?? existing.title) : existing.title,
        canEditMetadata ? (wp.description ?? existing.description) : existing.description,
        canEditMetadata ? (wp.url ?? existing.url) : existing.url,
        canEditMetadata ? (wp.thumbnail ?? existing.thumbnail) : existing.thumbnail,
        canonicalExistingUploaderName,
        isStaff ? (wp.status ?? existing.status) : existing.status,
        canEditMetadata ? (wp.category_id ?? existing.category_id) : existing.category_id,
        canEditMetadata && wp.category_path ? JSON.stringify(wp.category_path) : existing.category_path_json,
        canEditMetadata && wp.tags ? JSON.stringify(wp.tags) : existing.tags_json,
        canEditMetadata && wp.is_nsfw !== undefined ? (wp.is_nsfw ? 1 : 0) : existing.is_nsfw,
        canEditMetadata ? (wp.orientation ?? existing.orientation) : existing.orientation,
        canEditMetadata ? (wp.resolution_tier ?? existing.resolution_tier) : existing.resolution_tier,
        wp.rating_avg !== undefined ? Number(wp.rating_avg) : existing.rating_avg,
        wp.rating_count !== undefined ? Number(wp.rating_count) : existing.rating_count,
        wp.favorites_count !== undefined ? Number(wp.favorites_count) : existing.favorites_count,
        wp.views !== undefined ? Number(wp.views) : existing.views,
        isStaff ? (wp.watermark_check ?? existing.watermark_check) : existing.watermark_check,
        isStaff ? (wp.watermark_note ?? existing.watermark_note) : existing.watermark_note,
        isStaff ? (wp.rejection_reason ?? existing.rejection_reason) : existing.rejection_reason,
        wpId
      );

      invalidateSitemapCache(db);
      const nextStatus = isStaff ? (wp.status ?? existing.status) : existing.status;
      if (String(nextStatus).toLowerCase() === 'approved' || String(existing.status).toLowerCase() === 'approved') {
        const nextCatId = canEditMetadata ? (wp.category_id ?? existing.category_id) : existing.category_id;
        notifyIndexNowAsync(db, buildWallpaperIndexNowUrls(wpId, nextCatId), 'wallpaper_updated');
      }
      return res.json({ success: true, id: wpId });
    }

    const insertStatus = isStaff ? (wp.status || 'Approved') : 'Pending';
    const stmt = db.prepare(`
      INSERT INTO wallpapers (
        id, title, description, url, thumbnail, original_filename,
        width, height, file_size, file_size_formatted, orientation,
        resolution_tier, category_id, category_path_json, tags_json,
        is_nsfw, uploader_id, uploader_name, uploader_avatar, uploader_role,
        rating_avg, rating_count, favorites_count, views, status,
        watermark_check, watermark_note, rejection_reason, possible_duplicate, duplicate_of,
        random_key, dominant_colors_json, created_at
      ) VALUES (
        @id, @title, @description, @url, @thumbnail, @original_filename,
        @width, @height, @file_size, @file_size_formatted, @orientation,
        @resolution_tier, @category_id, @category_path_json, @tags_json,
        @is_nsfw, @uploader_id, @uploader_name, @uploader_avatar, @uploader_role,
        @rating_avg, @rating_count, @favorites_count, @views, @status,
        @watermark_check, @watermark_note, @rejection_reason, @possible_duplicate, @duplicate_of,
        @random_key, @dominant_colors_json, @created_at
      )
    `);

    stmt.run({
      id: wpId,
      title: wp.title || 'Untitled',
      description: wp.description || '',
      url: wp.url,
      thumbnail: wp.thumbnail || wp.url,
      original_filename: wp.original_filename || '',
      width: wp.width || 3840,
      height: wp.height || 2160,
      file_size: wp.file_size || 5.0,
      file_size_formatted: wp.file_size_formatted || '5.0 MB',
      orientation: wp.orientation || 'Landscape',
      resolution_tier: wp.resolution_tier || '4K',
      category_id: wp.category_id || 'abstract',
      category_path_json: JSON.stringify(wp.category_path || []),
      tags_json: JSON.stringify(wp.tags || []),
      is_nsfw: wp.is_nsfw ? 1 : 0,
      uploader_id: decoded?.id || wp.uploader_id || 'guest',
      uploader_name: 'Bricktop',
      uploader_avatar: wp.uploader_avatar || '',
      uploader_role: decoded?.role || wp.uploader_role || 'member',
      rating_avg: wp.rating_avg || 0,
      rating_count: wp.rating_count || 0,
      favorites_count: wp.favorites_count || 0,
      views: wp.views || 0,
      status: insertStatus,
      watermark_check: wp.watermark_check || 'Clean',
      watermark_note: wp.watermark_note || '',
      rejection_reason: wp.rejection_reason || null,
      possible_duplicate: wp.possible_duplicate ? 1 : 0,
      duplicate_of: wp.duplicate_of || null,
      random_key: wp.random_key || Math.random(),
      dominant_colors_json: JSON.stringify(wp.dominant_colors || []),
      created_at: wp.created_at || new Date().toISOString(),
    });

    if (insertStatus === 'Approved') {
      invalidateSitemapCache(db);
      notifyIndexNowAsync(db, buildWallpaperIndexNowUrls(wpId, wp.category_id || 'abstract'), 'wallpaper_approved');
    }

    // Embed uncompressed EXIF source anchor headers in local master image file asynchronously
    if (typeof wp.url === 'string' && wp.url.startsWith('/uploads/wallpapers/')) {
      const masterRel = wp.url.replace(/^\/uploads\/wallpapers\//, '').split('?')[0];
      const diskPath = path.resolve(wallpapersDir, path.basename(masterRel));
      embedSourceAnchorsOnDisk(diskPath, {
        title: wp.title || 'Ultra HD Wallpaper',
        creatorName: 'Bricktop',
        wallpaperUrl: `https://mydesktop.club/wallpaper/${encodeURIComponent(wpId)}`,
      }).catch(() => {});
    }

    return res.json({ success: true, id: wpId });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to save wallpaper' });
  }
});

apiRouter.post('/wallpapers/:id/view', (req, res) => {
  try {
    const { id } = req.params;
    const db = getDB();
    db.prepare('UPDATE wallpapers SET views = views + 1 WHERE id = ?').run(id);
    const updated = db.prepare('SELECT views, title FROM wallpapers WHERE id = ?').get(id) as any;
    recordAnalyticsEvent(db, req, {
      eventType: 'wallpaper_view',
      targetId: id,
      targetLabel: updated?.title || id,
      userId: getOptionalUserIdFromReq(req),
    });
    return res.json({ success: true, views: updated?.views ?? 0 });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to record view' });
  }
});

apiRouter.post('/wallpapers/:id/download', (req, res) => {
  try {
    const { id } = req.params;
    const db = getDB();
    db.prepare('UPDATE wallpapers SET downloads = COALESCE(downloads, 0) + 1 WHERE id = ?').run(id);
    const updated = db.prepare('SELECT downloads, title FROM wallpapers WHERE id = ?').get(id) as any;
    recordAnalyticsEvent(db, req, {
      eventType: 'wallpaper_download',
      targetId: id,
      targetLabel: updated?.title || id,
      userId: getOptionalUserIdFromReq(req),
    });
    return res.json({ success: true, downloads: Number(updated?.downloads) || 0 });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to record download' });
  }
});

apiRouter.delete('/wallpapers/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const reqUser = (req as any).user;
    const db = getDB();
    const wp = db.prepare('SELECT url, thumbnail, uploader_id FROM wallpapers WHERE id = ?').get(id) as any;
    if (!wp) {
      return res.json({ success: true, deletedId: id });
    }
    const isStaff = reqUser?.role === 'admin' || reqUser?.role === 'moderator';
    if (!isStaff && wp.uploader_id !== reqUser?.id) {
      return res.status(403).json({ error: 'Access denied: cannot delete another user wallpaper.' });
    }

    db.prepare('DELETE FROM wallpapers WHERE id = ?').run(id);

    // Delete local file and thumbnail if present in /uploads/
    if (wp.url && wp.url.includes('/uploads/wallpapers/')) {
      const filename = wp.url.split('/uploads/wallpapers/')[1].split('?')[0];
      const filePath = path.resolve(wallpapersDir, filename);
      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch {}
      }
    }
    if (wp.thumbnail && wp.thumbnail.includes('/uploads/thumbnails/')) {
      const thumbFilename = wp.thumbnail.split('/uploads/thumbnails/')[1].split('?')[0];
      const thumbPath = path.resolve(thumbnailsDir, thumbFilename);
      if (fs.existsSync(thumbPath)) {
        try { fs.unlinkSync(thumbPath); } catch {}
      }
    }

    invalidateSitemapCache(db);
    notifyIndexNowAsync(db, buildWallpaperIndexNowUrls(id), 'wallpaper_deleted');
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to delete wallpaper' });
  }
});

// ========================================================
// 3b. FORUM & CLUBHOUSE REST API
// ========================================================

apiRouter.get('/forum/threads', (req, res) => {
  try {
    const db = getDB();
    const { room_id, subject_id } = req.query;
    let query = 'SELECT * FROM forum_threads';
    const params: any[] = [];
    if (room_id && subject_id) {
      query += ' WHERE room_id = ? AND subject_id = ?';
      params.push(room_id, subject_id);
    } else if (room_id) {
      query += ' WHERE room_id = ?';
      params.push(room_id);
    }
    query += ' ORDER BY is_pinned DESC, updated_at DESC LIMIT 200';
    const rows = db.prepare(query).all(...params) as any[];

    // Fetch posts for these threads
    const getPostsStmt = db.prepare('SELECT * FROM forum_posts WHERE thread_id = ? ORDER BY created_at ASC');
    const threads = rows.map((r) => {
      const postsRows = getPostsStmt.all(r.id) as any[];
      const posts = postsRows.map((p) => {
        let likesCount = 0;
        try {
          const parsedLikes = JSON.parse(p.likes_json || '0');
          likesCount = Array.isArray(parsedLikes) ? parsedLikes.length : Number(parsedLikes) || 0;
        } catch {
          likesCount = Number(p.likes_json) || 0;
        }
        const postAuthorName = ['rob', '@rob', 'rtuckwell'].includes(String(p.author_name || '').trim().toLowerCase())
          ? 'Bricktop'
          : p.author_name;
        return {
          id: p.id,
          thread_id: p.thread_id,
          author_id: p.author_id,
          author_name: postAuthorName,
          author_avatar: p.author_avatar,
          author_role: p.author_role,
          author_post_count: 1,
          author_signature: 'Community member on mydesktop.club',
          author: {
            id: p.author_id,
            name: postAuthorName,
            avatar: p.author_avatar,
            role: p.author_role,
          },
          content: p.content,
          images: JSON.parse(p.images_json || '[]'),
          created_at: p.created_at,
          likes: likesCount,
        };
      });

      const threadAuthorName = ['rob', '@rob', 'rtuckwell'].includes(String(r.author_name || '').trim().toLowerCase())
        ? 'Bricktop'
        : r.author_name;
      return {
        id: r.id,
        subject_id: r.subject_id,
        subtopic_id: r.subtopic_id,
        room_id: r.room_id,
        title: r.title,
        content: r.content,
        author_id: r.author_id,
        author_name: threadAuthorName,
        author_avatar: r.author_avatar,
        author_role: r.author_role,
        author_signature: 'Community member on mydesktop.club',
        author_post_count: posts.length,
        author: {
          id: r.author_id,
          name: threadAuthorName,
          avatar: r.author_avatar,
          role: r.author_role,
        },
        created_at: r.created_at,
        updated_at: r.updated_at,
        last_post_at: r.updated_at || r.created_at,
        replies_count: r.replies_count,
        reply_count: r.replies_count,
        views: r.views,
        is_locked: Boolean(r.is_locked),
        is_pinned: Boolean(r.is_pinned),
        tags: JSON.parse(r.tags_json || '[]'),
        images: JSON.parse(r.images_json || '[]'),
        posts,
      };
    });

    return res.json({ threads });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to fetch forum threads' });
  }
});

apiRouter.post('/forum/threads', authenticateToken, (req, res) => {
  try {
    const db = getDB();
    const t = req.body;
    if (!t || !t.id || !t.title) {
      return res.status(400).json({ error: 'Valid thread data required' });
    }

    const stmt = db.prepare(`
      INSERT INTO forum_threads (
        id, subject_id, subtopic_id, room_id, title, content,
        author_name, author_id, author_avatar, author_role,
        created_at, updated_at, replies_count, views, is_locked, is_pinned,
        tags_json, images_json
      ) VALUES (
        @id, @subject_id, @subtopic_id, @room_id, @title, @content,
        @author_name, @author_id, @author_avatar, @author_role,
        @created_at, @updated_at, @replies_count, @views, @is_locked, @is_pinned,
        @tags_json, @images_json
      )
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        content = excluded.content,
        updated_at = excluded.updated_at,
        replies_count = excluded.replies_count,
        views = excluded.views,
        is_locked = excluded.is_locked,
        is_pinned = excluded.is_pinned,
        tags_json = excluded.tags_json,
        images_json = excluded.images_json
    `);

    stmt.run({
      id: t.id,
      subject_id: t.subject_id || null,
      subtopic_id: t.subtopic_id || null,
      room_id: t.room_id || 'lobby',
      title: t.title,
      content: t.content || '',
      author_name: ['rob', '@rob', 'rtuckwell'].includes(String(t.author?.name || t.author_name || '').trim().toLowerCase())
        ? 'Bricktop'
        : (t.author?.name || t.author_name || 'Anonymous'),
      author_id: t.author?.id || t.author_id || 'guest',
      author_avatar: t.author?.avatar || t.author_avatar || '',
      author_role: t.author?.role || t.author_role || 'member',
      created_at: t.created_at || new Date().toISOString(),
      updated_at: t.updated_at || new Date().toISOString(),
      replies_count: t.replies_count || (t.posts ? t.posts.length : 0),
      views: t.views || 0,
      is_locked: t.is_locked ? 1 : 0,
      is_pinned: t.is_pinned ? 1 : 0,
      tags_json: JSON.stringify(t.tags || []),
      images_json: JSON.stringify(t.images || []),
    });

    // Also persist posts if present
    if (Array.isArray(t.posts) && t.posts.length > 0) {
      const insertPost = db.prepare(`
        INSERT INTO forum_posts (
          id, thread_id, author_name, author_id, author_avatar, author_role,
          content, images_json, created_at, likes_json
        ) VALUES (
          @id, @thread_id, @author_name, @author_id, @author_avatar, @author_role,
          @content, @images_json, @created_at, @likes_json
        )
        ON CONFLICT(id) DO UPDATE SET
          author_name = excluded.author_name,
          content = excluded.content,
          images_json = excluded.images_json,
          likes_json = excluded.likes_json
      `);

      for (const p of t.posts) {
        const rawPostAuthor = p.author?.name || p.author_name || 'Anonymous';
        insertPost.run({
          id: p.id,
          thread_id: t.id,
          author_name: ['rob', '@rob', 'rtuckwell'].includes(String(rawPostAuthor).trim().toLowerCase())
            ? 'Bricktop'
            : rawPostAuthor,
          author_id: p.author?.id || p.author_id || 'guest',
          author_avatar: p.author?.avatar || p.author_avatar || '',
          author_role: p.author?.role || p.author_role || 'member',
          content: p.content || '',
          images_json: JSON.stringify(p.images || []),
          created_at: p.created_at || new Date().toISOString(),
          likes_json: JSON.stringify(p.likes || []),
        });
      }
    }

    return res.json({ success: true, id: t.id });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to save thread' });
  }
});

apiRouter.delete('/forum/threads/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const reqUser = (req as any).user;
    const db = getDB();
    const existing = db.prepare('SELECT author_id FROM forum_threads WHERE id = ?').get(id) as any;
    const isStaff = reqUser?.role === 'admin' || reqUser?.role === 'moderator';
    if (existing && !isStaff && existing.author_id !== reqUser?.id) {
      return res.status(403).json({ error: 'Access denied: cannot delete another member thread.' });
    }
    db.prepare('DELETE FROM forum_posts WHERE thread_id = ?').run(id);
    db.prepare('DELETE FROM forum_threads WHERE id = ?').run(id);
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to delete thread' });
  }
});

// ========================================================
// 3c. COLLECTIONS & FORUM SUBJECTS / TOPICS REST API
// ========================================================

apiRouter.get('/collections', (req, res) => {
  try {
    const db = getDB();
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let decoded: any = null;
    if (token) {
      try {
        decoded = jwt.verify(token, JWT_SECRET);
      } catch {}
    }

    const rows = db.prepare('SELECT * FROM collections ORDER BY updated_at DESC').all() as any[];
    const collections = rows
      .filter((r) => Boolean(r.is_public) || (decoded?.role === 'admin') || (decoded?.id && decoded.id === r.user_id))
      .map((r) => {
        let wallpaperIds: string[] = [];
        let items: any[] = [];
        try { wallpaperIds = JSON.parse(r.wallpaper_ids_json || '[]'); } catch {}
        try { items = JSON.parse(r.items_json || '[]'); } catch {}
        return {
          id: r.id,
          user_id: r.user_id,
          user_name: r.user_name,
          user_avatar: r.user_avatar || undefined,
          name: r.name,
          description: r.description || '',
          is_public: Boolean(r.is_public),
          wallpaper_ids: wallpaperIds,
          items,
          cover_image: r.cover_url || undefined,
          created_at: r.created_at,
          updated_at: r.updated_at,
        };
      });

    return res.json({ success: true, collections });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to fetch collections' });
  }
});

apiRouter.post('/collections', authenticateToken, (req, res) => {
  try {
    const reqUser = (req as any).user;
    const col = req.body || {};
    if (!col.id || !col.name) {
      return res.status(400).json({ error: 'Collection id and name are required' });
    }

    const db = getDB();
    const existing = db.prepare('SELECT user_id FROM collections WHERE id = ?').get(col.id) as any;
    if (existing && reqUser?.role !== 'admin' && existing.user_id !== reqUser?.id) {
      return res.status(403).json({ error: 'Access denied: cannot modify another user collection.' });
    }

    const isPublic = col.is_public !== undefined ? (col.is_public ? 1 : 0) : 1;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO collections (
        id, user_id, user_name, user_avatar, name, description,
        is_private, is_public, wallpaper_ids_json, items_json, cover_url, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        is_private = excluded.is_private,
        is_public = excluded.is_public,
        wallpaper_ids_json = excluded.wallpaper_ids_json,
        items_json = excluded.items_json,
        cover_url = excluded.cover_url,
        updated_at = excluded.updated_at
    `).run(
      col.id,
      col.user_id || reqUser.id,
      col.user_name || reqUser.name || 'Club Member',
      col.user_avatar || null,
      col.name,
      col.description || '',
      isPublic ? 0 : 1,
      isPublic,
      JSON.stringify(Array.isArray(col.wallpaper_ids) ? col.wallpaper_ids : []),
      JSON.stringify(Array.isArray(col.items) ? col.items : []),
      col.cover_image || col.cover_url || null,
      col.created_at || now,
      col.updated_at || now
    );

    recordAnalyticsEvent(db, req, {
      eventType: 'collection_create',
      targetId: col.id,
      targetLabel: col.name,
      userId: reqUser?.id || null,
    });

    return res.json({ success: true, id: col.id });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to save collection' });
  }
});

apiRouter.delete('/collections/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const reqUser = (req as any).user;
    const db = getDB();
    const existing = db.prepare('SELECT user_id FROM collections WHERE id = ?').get(id) as any;
    if (existing && reqUser?.role !== 'admin' && existing.user_id !== reqUser?.id) {
      return res.status(403).json({ error: 'Access denied: cannot delete another user collection.' });
    }
    db.prepare('DELETE FROM collections WHERE id = ?').run(id);
    return res.json({ success: true, deletedId: id });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to delete collection' });
  }
});

apiRouter.get('/forum/subjects', (_req, res) => {
  try {
    const db = getDB();
    const rows = db.prepare('SELECT * FROM forum_subjects ORDER BY pinned DESC, display_order ASC, created_at ASC').all() as any[];
    const subjects = rows.map((r) => ({
      id: r.id,
      room_id: r.room_id,
      title: r.title,
      description: r.description || '',
      author_id: r.created_by_id,
      author_name: ['rob', '@rob', 'rtuckwell'].includes(String(r.created_by_name || '').trim().toLowerCase())
        ? 'Bricktop'
        : r.created_by_name,
      author_avatar: r.author_avatar || undefined,
      author_role: r.author_role || 'admin',
      created_at: r.created_at,
      updated_at: r.updated_at,
      is_pinned: Boolean(r.pinned),
      allow_replies: Boolean(r.allow_replies),
      icon: r.icon || '💬',
      order: r.display_order || 0,
    }));
    return res.json({ success: true, subjects });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to fetch forum subjects' });
  }
});

apiRouter.post('/forum/subjects', requireAdmin, (req, res) => {
  try {
    const s = req.body || {};
    if (!s.id || !s.room_id || !s.title) {
      return res.status(400).json({ error: 'Subject id, room_id, and title are required' });
    }
    const db = getDB();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO forum_subjects (
        id, room_id, title, description, allow_replies, icon, pinned,
        created_by_name, created_by_id, author_avatar, author_role, display_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        room_id = excluded.room_id,
        title = excluded.title,
        description = excluded.description,
        allow_replies = excluded.allow_replies,
        icon = excluded.icon,
        pinned = excluded.pinned,
        created_by_name = excluded.created_by_name,
        display_order = excluded.display_order,
        updated_at = excluded.updated_at
    `).run(
      s.id,
      s.room_id,
      s.title,
      s.description || '',
      s.allow_replies === false ? 0 : 1,
      s.icon || '💬',
      s.is_pinned ? 1 : 0,
      ['rob', '@rob', 'rtuckwell'].includes(String(s.author_name || '').trim().toLowerCase())
        ? 'Bricktop'
        : (s.author_name || 'Bricktop'),
      s.author_id || 'usr-admin-rtuckwell',
      s.author_avatar || null,
      s.author_role || 'admin',
      Number(s.order) || 0,
      s.created_at || now,
      s.updated_at || now
    );
    return res.json({ success: true, id: s.id });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to save forum subject' });
  }
});

apiRouter.delete('/forum/subjects/:id', requireAdmin, (req, res) => {
  try {
    const { id } = req.params;
    const db = getDB();
    const threadRows = db.prepare('SELECT id FROM forum_threads WHERE subject_id = ?').all(id) as { id: string }[];
    for (const tr of threadRows) {
      db.prepare('DELETE FROM forum_posts WHERE thread_id = ?').run(tr.id);
    }
    db.prepare('DELETE FROM forum_threads WHERE subject_id = ?').run(id);
    db.prepare('DELETE FROM forum_subjects WHERE id = ?').run(id);
    return res.json({ success: true, deletedId: id });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to delete forum subject' });
  }
});

apiRouter.get('/forum/topics', (_req, res) => {
  try {
    const db = getDB();
    const rows = db.prepare('SELECT * FROM forum_topics ORDER BY display_order ASC').all() as any[];
    const topics = rows.map((r) => {
      let subtopics: any[] = [];
      try { subtopics = JSON.parse(r.subtopics_json || '[]'); } catch {}
      return {
        id: r.id,
        name: r.name,
        description: r.description || '',
        icon: r.icon || '💬',
        subtopics,
      };
    });
    return res.json({ success: true, topics });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to fetch forum topics' });
  }
});

apiRouter.put('/forum/topics', requireAdmin, (req, res) => {
  try {
    const { topics } = req.body || {};
    if (!Array.isArray(topics)) {
      return res.status(400).json({ error: 'topics array is required' });
    }
    const db = getDB();
    const upsertTopic = db.prepare(`
      INSERT INTO forum_topics (id, name, description, icon, display_order, subtopics_json)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        icon = excluded.icon,
        display_order = excluded.display_order,
        subtopics_json = excluded.subtopics_json
    `);
    const tx = db.transaction((list: any[]) => {
      const incomingIds = list.map((t) => String(t.id));
      const existingRows = db.prepare('SELECT id FROM forum_topics').all() as { id: string }[];
      for (const ex of existingRows) {
        if (!incomingIds.includes(ex.id)) {
          db.prepare('DELETE FROM forum_topics WHERE id = ?').run(ex.id);
        }
      }
      list.forEach((t, idx) => {
        upsertTopic.run(
          t.id,
          t.name,
          t.description || '',
          t.icon || '💬',
          idx,
          JSON.stringify(Array.isArray(t.subtopics) ? t.subtopics : [])
        );
      });
    });
    tx(topics);
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to save forum topics' });
  }
});

// ========================================================
// 4. ADMIN AUTH MIDDLEWARE
// ========================================================

// Helper middleware for admin-only routes
export function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  jwt.verify(token, JWT_SECRET, (err: any, decoded: any) => {
    if (err || decoded?.role !== 'admin') {
      return res.status(403).json({ error: 'Administrative privileges required' });
    }
    (req as any).user = decoded;
    next();
  });
}

// ========================================================
// 5. SITE CONFIG API
// ========================================================

apiRouter.get('/site-config', (_req, res) => {
  try {
    const db = getDB();
    const row = db.prepare("SELECT value_json FROM site_config WHERE key = 'global'").get() as { value_json: string } | undefined;
    if (row && row.value_json) {
      return res.json(JSON.parse(row.value_json));
    }
    return res.json({});
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

apiRouter.put('/site-config', requireAdmin, (req, res) => {
  try {
    const db = getDB();
    const config = req.body;
    db.prepare(`
      INSERT INTO site_config (key, value_json, updated_at)
      VALUES ('global', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
    `).run(JSON.stringify(config), new Date().toISOString());

    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

apiRouter.get('/categories-dual', (_req, res) => {
  try {
    const db = getDB();
    const aiRow = db.prepare("SELECT value_json FROM site_config WHERE key = 'ai_categories_tree'").get() as { value_json: string } | undefined;
    const classicRow = db.prepare("SELECT value_json FROM site_config WHERE key = 'classic_categories_tree'").get() as { value_json: string } | undefined;
    return res.json({
      aiCategories: aiRow?.value_json ? JSON.parse(aiRow.value_json) : null,
      classicCategories: classicRow?.value_json ? JSON.parse(classicRow.value_json) : null,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

apiRouter.put('/categories-dual', requireAdmin, (req, res) => {
  try {
    const db = getDB();
    const { mode, tree } = req.body as { mode: 'ai' | 'classic'; tree: any[] };
    if ((mode !== 'ai' && mode !== 'classic') || !Array.isArray(tree)) {
      return res.status(400).json({ error: 'Invalid mode or tree payload' });
    }
    const configKey = mode === 'ai' ? 'ai_categories_tree' : 'classic_categories_tree';
    db.prepare(`
      INSERT INTO site_config (key, value_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
    `).run(configKey, JSON.stringify(tree), new Date().toISOString());

    return res.json({ success: true, mode });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// ========================================================
// 6. STORAGE INSPECTOR & BACKUP DOWNLOAD API
// ========================================================

apiRouter.get('/admin/storage-status', requireAdmin, (_req, res) => {
  try {
    const wpFiles = fs.existsSync(wallpapersDir) ? fs.readdirSync(wallpapersDir) : [];
    const thumbFiles = fs.existsSync(thumbnailsDir) ? fs.readdirSync(thumbnailsDir) : [];

    let wpTotalBytes = 0;
    for (const f of wpFiles) {
      try {
        wpTotalBytes += fs.statSync(path.resolve(wallpapersDir, f)).size;
      } catch {}
    }

    let thumbTotalBytes = 0;
    for (const f of thumbFiles) {
      try {
        thumbTotalBytes += fs.statSync(path.resolve(thumbnailsDir, f)).size;
      } catch {}
    }

    const dbPath = path.resolve(process.cwd(), 'data', 'mydesktop.db');
    let dbSize = 0;
    if (fs.existsSync(dbPath)) {
      try {
        dbSize = fs.statSync(dbPath).size;
      } catch {}
    }

    const sampleFiles = wpFiles.slice(0, 30).map((f) => {
      const stats = fs.statSync(path.resolve(wallpapersDir, f));
      return {
        name: f,
        sizeMb: (stats.size / (1024 * 1024)).toFixed(2),
        url: `/uploads/wallpapers/${f}`,
        thumbnailUrl: `/uploads/thumbnails/thumb_${f}`,
      };
    });

    return res.json({
      wallpapersDir,
      thumbnailsDir,
      uploadsDir,
      wallpapersCount: wpFiles.length,
      wallpapersSizeMb: (wpTotalBytes / (1024 * 1024)).toFixed(2),
      thumbnailsCount: thumbFiles.length,
      thumbnailsSizeMb: (thumbTotalBytes / (1024 * 1024)).toFixed(2),
      totalUploadsSizeMb: ((wpTotalBytes + thumbTotalBytes) / (1024 * 1024)).toFixed(2),
      dbExists: fs.existsSync(dbPath),
      dbSizeMb: (dbSize / (1024 * 1024)).toFixed(2),
      sampleFiles,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

// Trigger full media audit & normalization: ensures all wallpapers have local disk files in /uploads/
apiRouter.post('/admin/normalize-media-storage', requireAdmin, async (_req, res) => {
  try {
    const db = getDB();
    const result = await normalizeAllMediaToLocalDisk(db);
    const webpResult = await optimizeOversizedThumbnailsToWebp(db);
    return res.json({
      success: true,
      ...result,
      webpConverted: webpResult.converted,
      webpBytesSaved: webpResult.bytesSaved,
      message: `Verified ${result.verifiedCount} of ${result.total} wallpapers in local storage. ${result.newlyDownloaded} downloaded, ${webpResult.converted} oversized thumbnails converted to WebP.`,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Media normalization failed' });
  }
});

// Convert oversized non-WebP thumbnails to lightweight WebP while preserving full-resolution masters
apiRouter.post('/admin/optimize-thumbnails-webp', requireAdmin, async (_req, res) => {
  try {
    const db = getDB();
    const result = await optimizeOversizedThumbnailsToWebp(db, 200_000);
    return res.json({
      success: true,
      ...result,
      mbSaved: Number((result.bytesSaved / (1024 * 1024)).toFixed(2)),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'WebP optimization failed' });
  }
});

// Inspect media audit status & retrieve list of missing wallpapers without writing
apiRouter.get('/admin/audit-media', requireAdmin, (_req, res) => {
  try {
    const db = getDB();
    const result = auditMediaStorageReadOnly(db);
    return res.json({
      success: true,
      total: result.total,
      verifiedCount: result.verifiedCount,
      missingFiles: result.missingFiles,
      missingList: result.missingList || [],
      details: result.details,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to inspect media audit' });
  }
});

// Delete ghost / missing wallpaper records from SQLite database in 1 click
apiRouter.post('/admin/delete-missing-wallpapers', requireAdmin, (req, res) => {
  try {
    const db = getDB();
    const { ids, all } = req.body || {};

    let idsToDelete: string[] = [];
    if (all) {
      const audit = auditMediaStorageReadOnly(db);
      idsToDelete = (audit.missingList || []).map((item) => item.id);
    } else if (Array.isArray(ids) && ids.length > 0) {
      idsToDelete = ids;
    }

    if (idsToDelete.length === 0) {
      return res.json({ success: true, deletedCount: 0, message: 'No missing wallpaper records to delete.' });
    }

    const { deletedCount } = deleteWallpapersFromDB(db, idsToDelete);
    return res.json({
      success: true,
      deletedCount,
      message: `Successfully removed ${deletedCount} ghost wallpaper record${deletedCount > 1 ? 's' : ''} from the database.`,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to delete missing wallpapers' });
  }
});

// Update administrator password
apiRouter.post('/admin/change-password', requireAdmin, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long' });
    }
    const db = getDB();
    const adminUser = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get() as any;
    if (!adminUser) {
      return res.status(404).json({ error: 'Admin account not found' });
    }

    if (adminUser.password_hash && currentPassword) {
      const match = await bcrypt.compare(currentPassword, adminUser.password_hash);
      const isDefault = currentPassword === 'admin123' || currentPassword === 'admin1234';
      if (!match && !isDefault) {
        return res.status(401).json({ error: 'Current password does not match' });
      }
    }

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, adminUser.id);

    return res.json({ success: true, message: 'Administrator password successfully updated' });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to update password' });
  }
});

apiRouter.get('/admin/download-backup', requireAdmin, async (_req, res) => {
  try {
    const zip = new JSZip();

    // 1. Add wallpapers folder
    if (fs.existsSync(wallpapersDir)) {
      const wpFiles = fs.readdirSync(wallpapersDir);
      for (const f of wpFiles) {
        try {
          const filePath = path.resolve(wallpapersDir, f);
          zip.file(`uploads/wallpapers/${f}`, fs.readFileSync(filePath));
        } catch {}
      }
    }

    // 2. Add thumbnails folder
    if (fs.existsSync(thumbnailsDir)) {
      const thumbFiles = fs.readdirSync(thumbnailsDir);
      for (const f of thumbFiles) {
        try {
          const filePath = path.resolve(thumbnailsDir, f);
          zip.file(`uploads/thumbnails/${f}`, fs.readFileSync(filePath));
        } catch {}
      }
    }

    // 3. Add database file
    const dbPath = path.resolve(process.cwd(), 'data', 'mydesktop.db');
    if (fs.existsSync(dbPath)) {
      try {
        zip.file('data/mydesktop.db', fs.readFileSync(dbPath));
      } catch {}
    }

    const lockPath = path.resolve(process.cwd(), 'data', 'installed.lock');
    if (fs.existsSync(lockPath)) {
      try {
        zip.file('data/installed.lock', fs.readFileSync(lockPath));
      } catch {}
    }

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="mydesktop-complete-standalone-backup.zip"');

    const zipBuffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'STORE',
    });

    return res.send(zipBuffer);
  } catch (err: any) {
    console.error('Backup generation error:', err);
    return res.status(500).json({ error: err?.message || 'Failed to generate backup' });
  }
});

// Helper to recursively add a folder to JSZip
function addFolderRecursivelyToZip(
  zip: JSZip,
  folderPath: string,
  zipFolderPath: string,
  options: { skipTarGz?: boolean } = {}
) {
  if (!fs.existsSync(folderPath)) return;
  const items = fs.readdirSync(folderPath);
  for (const item of items) {
    if (
      item.endsWith('.zip') ||
      item.endsWith('.map') ||
      (options.skipTarGz && (item.endsWith('.tar.gz') || item.endsWith('.tgz'))) ||
      item === 'aistudio' ||
      item.startsWith('Paste_') ||
      item.startsWith('Screenshot_') ||
      item.endsWith('.csv')
    ) {
      continue;
    }
    const fullPath = path.resolve(folderPath, item);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      addFolderRecursivelyToZip(zip, fullPath, `${zipFolderPath}/${item}`, options);
    } else {
      zip.file(`${zipFolderPath}/${item}`, fs.readFileSync(fullPath));
    }
  }
}

// Resolve the freshest update bundle matching package.json version (never serves stale bundles)
async function findBestUpdateBundlePath(rootDir: string): Promise<{ filePath: string; version: string } | null> {
  let expectedVersion = TARGET_APP_VERSION.replace(/^v/i, '');
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf8'));
    if (pkg?.version) expectedVersion = String(pkg.version).replace(/^v/i, '');
  } catch {}

  const inspectCandidates = async (): Promise<{ filePath: string; version: string; createdAtMs: number } | null> => {
    const candidateFiles = Array.from(new Set([
      path.resolve(rootDir, 'dist', 'mydesktop-update-bundle.zip'),
      path.resolve(rootDir, 'mydesktop-update-bundle.zip'),
      path.resolve(rootDir, 'public', 'mydesktop-update-bundle.zip'),
      path.resolve(process.cwd(), 'dist', 'mydesktop-update-bundle.zip'),
      path.resolve(process.cwd(), 'mydesktop-update-bundle.zip'),
    ]));

    let bestMatch: { filePath: string; version: string; createdAtMs: number } | null = null;

    for (const f of candidateFiles) {
      if (!fs.existsSync(f)) continue;
      try {
        const stat = fs.statSync(f);
        if (stat.size < 500_000) continue;
        const zip = await JSZip.loadAsync(fs.readFileSync(f));
        const manifestFile = zip.file('bundle-manifest.json');
        if (!manifestFile) continue;
        const manifest = JSON.parse(await manifestFile.async('string'));
        const ver = String(manifest?.version || '').replace(/^v/i, '');
        if (ver !== expectedVersion) {
          console.log(`[Updater] Ignoring stale bundle ${f} (v${ver || 'unknown'} != expected v${expectedVersion})`);
          continue;
        }
        const createdAtMs = manifest?.createdAt ? Date.parse(manifest.createdAt) || stat.mtimeMs : stat.mtimeMs;
        if (!bestMatch || createdAtMs > bestMatch.createdAtMs) {
          bestMatch = { filePath: f, version: ver, createdAtMs };
        }
      } catch (err) {
        console.warn(`[Updater] Skipping unreadable candidate bundle ${f}:`, err);
      }
    }

    return bestMatch;
  };

  let best = await inspectCandidates();
  if (best) return { filePath: best.filePath, version: best.version };

  // If no disk bundle matches the current package.json version (e.g. stale snapshot or fresh edit),
  // automatically rebuild the production bundle in dev environments where src/ exists.
  const hasSrc = fs.existsSync(path.resolve(rootDir, 'src'));
  if (hasSrc) {
    try {
      console.log(`[Updater] No v${expectedVersion} bundle found on disk — running npm run build to generate a fresh bundle...`);
      execSync('npm run build', { cwd: rootDir, stdio: 'pipe', timeout: 180_000 });
      best = await inspectCandidates();
      if (best) return { filePath: best.filePath, version: best.version };
    } catch (buildErr: any) {
      console.error('[Updater] Auto-build for fresh update bundle failed:', buildErr?.message || buildErr);
    }
  }

  return null;
}

// 7. PRE-COMPILED PRODUCTION UPDATE BUNDLE (app.js + dist/ + public/ + server/)
apiRouter.get('/download-update-bundle', async (_req, res) => {
  try {
    const rootDir = getAppRootDir();
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

    // Fast path: stream the verified, version-matched pre-built archive
    const verifiedBundle = await findBestUpdateBundlePath(rootDir);
    if (verifiedBundle && fs.existsSync(verifiedBundle.filePath)) {
      const stat = fs.statSync(verifiedBundle.filePath);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('X-Bundle-Version', `v${verifiedBundle.version}`);
      res.setHeader('Content-Disposition', 'attachment; filename="mydesktop-update-bundle.zip"');
      return res.sendFile(verifiedBundle.filePath);
    }

    const zip = new JSZip();

    // 1. Add app.js (compiled production Node.js server)
    const appJsPath = path.resolve(rootDir, 'app.js');
    if (fs.existsSync(appJsPath)) {
      zip.file('app.js', fs.readFileSync(appJsPath));
    }

    // 2. Add .htaccess (increases Apache LimitRequestBody to 100MB)
    const htaccessPath = path.resolve(rootDir, '.htaccess');
    if (fs.existsSync(htaccessPath)) {
      zip.file('.htaccess', fs.readFileSync(htaccessPath));
    }

    // 3. Add package.json
    const packageJsonPath = path.resolve(rootDir, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      zip.file('package.json', fs.readFileSync(packageJsonPath));
    }


    // 4. Add server.ts and server/ directory
    const serverTsPath = path.resolve(rootDir, 'server.ts');
    if (fs.existsSync(serverTsPath)) {
      zip.file('server.ts', fs.readFileSync(serverTsPath));
    }
    const serverDirPath = path.resolve(rootDir, 'server');
    if (fs.existsSync(serverDirPath)) {
      addFolderRecursivelyToZip(zip, serverDirPath, 'server');
    }

    // 5. Add scripts directory
    const scriptsDirPath = path.resolve(rootDir, 'scripts');
    if (fs.existsSync(scriptsDirPath)) {
      addFolderRecursivelyToZip(zip, scriptsDirPath, 'scripts');
    }

    // 6. Add public runtime files (tarballs, maintenance.html, SEO files — static images live in dist/)
    const publicDirPath = path.resolve(rootDir, 'public');
    if (fs.existsSync(publicDirPath)) {
      const keepInPublic = new Set(['maintenance.html', 'robots.txt', 'sitemap.xml', 'llms.txt']);
      for (const item of fs.readdirSync(publicDirPath)) {
        const fullPath = path.resolve(publicDirPath, item);
        const stat = fs.statSync(fullPath);
        if (item === '.well-known' && stat.isDirectory()) {
          addFolderRecursivelyToZip(zip, fullPath, 'public/.well-known');
        } else if (
          stat.isFile() &&
          (item.endsWith('.tar.gz') || item.endsWith('.tgz') || keepInPublic.has(item))
        ) {
          zip.file(`public/${item}`, fs.readFileSync(fullPath));
        }
      }
    }

    // 7. Add dist folder recursively (production pre-compiled SPA — skip *.tar.gz already in public/)
    const distPath = path.resolve(rootDir, 'dist');
    let hasDist = false;
    if (fs.existsSync(distPath)) {
      addFolderRecursivelyToZip(zip, distPath, 'dist', { skipTarGz: true });
      hasDist = true;
    }

    // 8. Add src folder recursively (TypeScript / React source)
    const srcPath = path.resolve(rootDir, 'src');
    if (fs.existsSync(srcPath)) {
      addFolderRecursivelyToZip(zip, srcPath, 'src');
    }

    // 9. Add bundle manifest metadata
    let bundleVer = '2.5.2';
    try {
      const pkg = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf8'));
      if (pkg.version) bundleVer = pkg.version;
    } catch {}

    const manifest = {
      name: 'mydesktop.club Update Bundle',
      version: bundleVer,
      createdAt: new Date().toISOString(),
      environment: 'production',
      hasDist,
      hasAppJs: fs.existsSync(appJsPath),
      description:
        'Official mydesktop.club update package. Overwrites pre-compiled dist/ frontend and Node.js server runtime without modifying SQLite database or /uploads/ media directory.',
    };
    zip.file('bundle-manifest.json', JSON.stringify(manifest, null, 2));

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="mydesktop-update-bundle.zip"');

    const zipBuffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });

    return res.send(zipBuffer);
  } catch (err: any) {
    console.error('Update bundle generation error:', err);
    return res.status(500).json({ error: err?.message || 'Failed to generate update bundle' });
  }
});

// 7b. INSPECT UPDATE BUNDLE ASSETS
apiRouter.get('/admin/bundle-info', requireAdmin, async (_req, res) => {
  try {
    const rootDir = getAppRootDir();
    const distPath = path.resolve(rootDir, 'dist');
    const appJsPath = path.resolve(rootDir, 'app.js');
    const hasDist = fs.existsSync(distPath);
    const hasAppJs = fs.existsSync(appJsPath);
    let distFilesCount = 0;
    let distSizeMb = '0.00';
    let lastBuilt = '';

    if (hasDist) {
      const getDirStats = (dir: string): { count: number; bytes: number } => {
        let count = 0;
        let bytes = 0;
        const entries = fs.readdirSync(dir);
        for (const entry of entries) {
          const full = path.resolve(dir, entry);
          const st = fs.statSync(full);
          if (st.isDirectory()) {
            const sub = getDirStats(full);
            count += sub.count;
            bytes += sub.bytes;
          } else {
            count++;
            bytes += st.size;
          }
        }
        return { count, bytes };
      };
      const stats = getDirStats(distPath);
      distFilesCount = stats.count;
      distSizeMb = (stats.bytes / (1024 * 1024)).toFixed(2);
      const indexPath = path.resolve(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        lastBuilt = fs.statSync(indexPath).mtime.toISOString();
      }
    }

    let appJsSizeMb = '0.00';
    if (hasAppJs) {
      appJsSizeMb = (fs.statSync(appJsPath).size / (1024 * 1024)).toFixed(2);
      if (!lastBuilt) {
        lastBuilt = fs.statSync(appJsPath).mtime.toISOString();
      }
    }

    return res.json({
      hasDist,
      hasAppJs,
      distFilesCount,
      distSizeMb,
      appJsSizeMb,
      lastBuilt: lastBuilt || new Date().toISOString(),
      ready: hasDist && hasAppJs,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to inspect bundle' });
  }
});

// Helper to accurately resolve the application root directory across environments
function getAppRootDir(): string {
  if (process.env.APP_ROOT && fs.existsSync(process.env.APP_ROOT)) {
    return path.resolve(process.env.APP_ROOT);
  }
  if (fs.existsSync(path.resolve(process.cwd(), 'package.json')) || fs.existsSync(path.resolve(process.cwd(), 'dist'))) {
    return process.cwd();
  }
  return path.resolve(__dirname, '..');
}

// Helper function to validate and apply an update ZIP archive buffer to disk safely
async function applyZipBufferUpdate(
  rawZipBuffer: Buffer,
  filename: string = 'mydesktop-update-bundle.zip',
  appliedBy: string = 'Administrator'
): Promise<{
  success: boolean;
  filesUpdatedCount: number;
  updatedFiles: string[];
  skippedFiles: string[];
  installedAt: string;
  message: string;
}> {
  let zipBuffer = rawZipBuffer;

  // Sanitize ZIP stream: If buffer was sent with multipart boundaries or prepended bytes,
  // locate the genuine ZIP local file header signature: PK\x03\x04 (0x50, 0x4b, 0x03, 0x04)
  const zipHeaderSignature = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
  const zipHeaderIndex = zipBuffer.indexOf(zipHeaderSignature);

  if (zipHeaderIndex > 0) {
    console.log(`[Updater] Slicing leading ${zipHeaderIndex} bytes (multipart boundary or preamble)`);
    zipBuffer = zipBuffer.subarray(zipHeaderIndex);
  }

  // Verify minimum ZIP archive length (empty zip is at least 22 bytes for EOCD)
  if (zipBuffer.length < 22) {
    throw new Error(`Received incomplete data (${zipBuffer.length} bytes). The upload stream was interrupted.`);
  }

  // Verify ZIP magic bytes at position 0
  if (zipBuffer[0] !== 0x50 || zipBuffer[1] !== 0x4b) {
    const hexPreview = zipBuffer.subarray(0, 16).toString('hex');
    const textPreview = zipBuffer.subarray(0, 100).toString('utf-8').replace(/[^\x20-\x7E]/g, '');
    console.error(`[Updater] Invalid magic bytes: ${hexPreview} ("${textPreview}")`);
    throw new Error(`Uploaded file does not start with standard ZIP archive magic bytes (PK). Preview: ${textPreview.slice(0, 40) || hexPreview}`);
  }

  // Check for End of Central Directory (EOCD) signature: PK\x05\x06 (0x50, 0x4b, 0x05, 0x06)
  const eocdSignature = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
  const searchWindowSize = Math.min(zipBuffer.length, 65557 + 22);
  const searchBuffer = zipBuffer.subarray(zipBuffer.length - searchWindowSize);
  const eocdIndex = searchBuffer.lastIndexOf(eocdSignature);

  if (eocdIndex === -1) {
    const receivedMB = (zipBuffer.length / (1024 * 1024)).toFixed(2);
    console.error(`[Updater] EOCD signature missing. Truncated upload received: ${receivedMB} MB`);
    throw new Error(`The uploaded zip file is incomplete or was truncated during transfer (received ${receivedMB} MB). Please re-download the bundle completely.`);
  }

  // Clean trailing bytes if multipart boundary was present after EOCD
  try {
    const absEocdOffset = (zipBuffer.length - searchWindowSize) + eocdIndex;
    if (absEocdOffset + 22 <= zipBuffer.length) {
      const commentLength = zipBuffer.readUInt16LE(absEocdOffset + 20);
      const actualZipEnd = absEocdOffset + 22 + commentLength;
      if (actualZipEnd < zipBuffer.length) {
        console.log(`[Updater] Trimming trailing ${zipBuffer.length - actualZipEnd} non-ZIP bytes`);
        zipBuffer = zipBuffer.subarray(0, actualZipEnd);
      }
    }
  } catch {}

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(zipBuffer);
  } catch (zipErr: any) {
    console.error('[Updater] JSZip.loadAsync error:', zipErr);
    throw new Error(`Corrupted or truncated zip file: ${zipErr?.message || 'Could not parse zip archive'}`);
  }

  const rootDir = getAppRootDir();

  // Check validity: must contain at least app.js or dist/
  const entryNames = Object.keys(zip.files);
  const hasDist = entryNames.some((n) => n.startsWith('dist/') || n === 'dist');
  const hasAppJs = entryNames.some((n) => n === 'app.js');

  if (!hasDist && !hasAppJs) {
    throw new Error('Invalid update bundle: archive must contain either dist/ directory or app.js');
  }

  const updatedFiles: string[] = [];
  const skippedFiles: string[] = [];

  for (const [relativePath, zipEntry] of Object.entries(zip.files)) {
    if (zipEntry.dir) continue;

    const normalized = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
    if (normalized.includes('..') || path.isAbsolute(normalized)) {
      skippedFiles.push(relativePath);
      continue;
    }

    // CRITICAL DATA PROTECTION: Never overwrite data/ or uploads/
    if (
      normalized.startsWith('data/') ||
      normalized === 'data' ||
      normalized.startsWith('uploads/') ||
      normalized === 'uploads' ||
      normalized.endsWith('.db') ||
      normalized.endsWith('.sqlite')
    ) {
      skippedFiles.push(normalized);
      continue;
    }

    // Safe application files only
    const isAllowed =
      normalized.startsWith('dist/') ||
      normalized.startsWith('public/') ||
      normalized.startsWith('server/') ||
      normalized.startsWith('scripts/') ||
      normalized === 'app.js' ||
      normalized === 'server.ts' ||
      normalized === '.htaccess' ||
      normalized === 'package.json' ||
      normalized === 'bundle-manifest.json';

    if (!isAllowed) {
      skippedFiles.push(normalized);
      continue;
    }

    const destPath = path.resolve(rootDir, normalized);
    const parentDir = path.dirname(destPath);
    if (!fs.existsSync(parentDir)) {
      fs.mkdirSync(parentDir, { recursive: true });
    }

    const content = await zipEntry.async('nodebuffer');
    if (normalized === '.htaccess') {
      let mergedHtaccess = content.toString('utf-8');
      if (fs.existsSync(destPath)) {
        try {
          const existingHt = fs.readFileSync(destPath, 'utf-8');
          const passengerBlocks = existingHt.match(
            /# DO NOT REMOVE[^\r\n]*CLOUDLINUX[^\r\n]*BEGIN[\s\S]*?# DO NOT REMOVE[^\r\n]*CLOUDLINUX[^\r\n]*END/gi
          );
          if (passengerBlocks && passengerBlocks.length > 0) {
            mergedHtaccess = `${mergedHtaccess.trimEnd()}\n\n${passengerBlocks.join('\n\n')}\n`;
          }
        } catch {}
      }
      fs.writeFileSync(destPath, mergedHtaccess, 'utf-8');

      // If running in a sibling cPanel Node folder next to public_html, also ensure public_html/.htaccess has HTTPS 301 redirect
      const siblingPublicHtmlHt = path.resolve(rootDir, '..', 'public_html', '.htaccess');
      if (siblingPublicHtmlHt !== destPath && fs.existsSync(siblingPublicHtmlHt)) {
        try {
          const pubHt = fs.readFileSync(siblingPublicHtmlHt, 'utf-8');
          const httpsBlockMatch = mergedHtaccess.match(/# MYDESKTOP_HTTPS_ENFORCEMENT_BEGIN[\s\S]*?# MYDESKTOP_HTTPS_ENFORCEMENT_END/);
          if (httpsBlockMatch && !pubHt.includes('MYDESKTOP_HTTPS_ENFORCEMENT_BEGIN')) {
            fs.writeFileSync(siblingPublicHtmlHt, `${httpsBlockMatch[0]}\n\n${pubHt}`, 'utf-8');
          }
        } catch {}
      }
    } else {
      fs.writeFileSync(destPath, content);
    }
    updatedFiles.push(normalized);
  }

  // Update SQLite site_config with the installed bundle's version (preferring bundle-manifest.json)
  let installedVersion = TARGET_APP_VERSION;
  try {
    const manifestEntry = zip.file('bundle-manifest.json');
    if (manifestEntry) {
      const parsedManifest = JSON.parse(await manifestEntry.async('string'));
      if (parsedManifest?.version) {
        const cleanVer = String(parsedManifest.version).replace(/^v/i, '');
        installedVersion = `v${cleanVer}`;
      }
    }
  } catch {}
  try {
    const db = getDB();
    const configRow = db.prepare("SELECT value_json FROM site_config WHERE key = 'global'").get() as { value_json: string } | undefined;
    let cfg: any = {};
    if (configRow?.value_json) {
      try { cfg = JSON.parse(configRow.value_json); } catch {}
    }
    cfg.siteVersion = installedVersion;
    db.prepare(`
      INSERT INTO site_config (key, value_json, updated_at)
      VALUES ('global', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
    `).run(JSON.stringify(cfg), new Date().toISOString());
  } catch (cfgErr) {
    console.warn('[Updater] Notice updating SQLite site_config:', cfgErr);
  }

  // Touch tmp/restart.txt to notify Phusion Passenger / Apache to reload Node process
  try {
    const restartPaths = [
      path.resolve(rootDir, 'tmp', 'restart.txt'),
      path.resolve(process.cwd(), 'tmp', 'restart.txt'),
    ];
    for (const p of restartPaths) {
      const dir = path.dirname(p);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(p, String(Date.now()));
    }
  } catch (touchErr) {
    console.warn('[Updater] Could not touch tmp/restart.txt:', touchErr);
  }

  // Save history
  const historyDir = path.resolve(rootDir, 'data');
  if (!fs.existsSync(historyDir)) fs.mkdirSync(historyDir, { recursive: true });
  const historyFile = path.resolve(historyDir, 'update-history.json');
  let history: any[] = [];
  try {
    if (fs.existsSync(historyFile)) {
      history = JSON.parse(fs.readFileSync(historyFile, 'utf-8'));
    }
  } catch {}

  const newRecord = {
    id: 'update-' + Date.now(),
    filename: filename || 'mydesktop-update-bundle.zip',
    installedAt: new Date().toISOString(),
    appliedBy: appliedBy || 'Administrator',
    filesCount: updatedFiles.length,
    updatedFiles,
    status: 'success',
  };
  history.unshift(newRecord);
  if (history.length > 25) history = history.slice(0, 25);
  try {
    fs.writeFileSync(historyFile, JSON.stringify(history, null, 2), 'utf-8');
  } catch (saveErr) {
    console.warn('[Updater] Could not save update history file:', saveErr);
  }

  // Trigger reload for both Node supervisor (process.exit) and Phusion Passenger (tmp/restart.txt)
  try {
    const tmpDir = path.resolve(rootDir, 'tmp');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(path.resolve(tmpDir, 'restart.txt'), String(Date.now()));
  } catch (restartErr) {
    console.warn('[Updater] Could not touch tmp/restart.txt:', restartErr);
  }

  setTimeout(() => {
    console.log('[Updater] Gracefully reloading Node process for supervisor...');
    process.exit(0);
  }, 1500);

  return {
    success: true,
    message: `Update installed successfully! ${updatedFiles.length} files were updated. Server is reloading.`,
    filesUpdatedCount: updatedFiles.length,
    updatedFiles,
    skippedFiles,
    installedAt: newRecord.installedAt,
  };
}

// 8. INSTALL UPDATE BUNDLE VIA ADMIN PANEL (Direct file upload)
apiRouter.post(
  '/admin/install-update-bundle',
  express.raw({
    type: [
      'application/zip',
      'application/octet-stream',
      'application/x-zip-compressed',
      'application/x-zip',
      'multipart/x-zip',
    ],
    limit: '150mb',
  }),
  async (req, res) => {
    try {
      let zipBuffer: Buffer | null = null;
      let filename = (req.headers['x-filename'] ? decodeURIComponent(req.headers['x-filename'] as string) : 'mydesktop-update-bundle.zip');
      let appliedBy = (req.headers['x-applied-by'] ? decodeURIComponent(req.headers['x-applied-by'] as string) : 'Administrator');

      // Case 1: Raw binary buffer (application/zip, application/octet-stream)
      if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        zipBuffer = req.body;
      }
      // Case 2: Base64 JSON payload
      else if (req.body && req.body.zipBase64) {
        const cleanBase64 = req.body.zipBase64.includes(',') ? req.body.zipBase64.split(',')[1] : req.body.zipBase64;
        zipBuffer = Buffer.from(cleanBase64, 'base64');
        if (req.body.filename) filename = req.body.filename;
        if (req.body.appliedBy) appliedBy = req.body.appliedBy;
      }
      // Case 3: Stream reader fallback if body parser did not consume stream
      else if (req.readable && !req.readableEnded) {
        try {
          const streamChunks: Buffer[] = [];
          for await (const chunk of req) {
            streamChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          if (streamChunks.length > 0) {
            zipBuffer = Buffer.concat(streamChunks);
          }
        } catch (streamErr) {
          console.warn('[Updater] Stream read fallback error:', streamErr);
        }
      }

      if (!zipBuffer || zipBuffer.length === 0) {
        return res.status(400).json({
          error: 'No update bundle payload received. Please choose the zip file and try again.',
        });
      }

      const result = await applyZipBufferUpdate(zipBuffer, filename, appliedBy);
      return res.json(result);
    } catch (err: any) {
      console.error('Update installation failed:', err);
      return res.status(500).json({
        error: err?.message || 'Failed to install update bundle',
      });
    }
  }
);

// 8d. CHUNKED BUNDLE UPLOAD (Bypasses Apache 1MB LimitRequestBody and handles weak mobile signals)
const uploadChunksMap = new Map<
  string,
  {
    chunks: Buffer[];
    totalChunks: number;
    totalBytes: number;
    filename: string;
    appliedBy: string;
    receivedCount: number;
    createdAt: number;
  }
>();

// Periodically clean stale chunk sessions older than 15 minutes
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of uploadChunksMap.entries()) {
    if (now - session.createdAt > 15 * 60 * 1000) {
      uploadChunksMap.delete(id);
    }
  }
}, 60 * 1000);

apiRouter.post('/admin/upload-bundle-chunk', async (req, res) => {
  try {
    const { uploadId, chunkIndex, totalChunks, chunkBase64, filename = 'mydesktop-update-bundle.zip', appliedBy = 'Administrator' } = req.body;
    if (!uploadId || typeof chunkIndex !== 'number' || typeof totalChunks !== 'number' || !chunkBase64) {
      return res.status(400).json({ error: 'Missing chunk upload parameters (uploadId, chunkIndex, totalChunks, chunkBase64)' });
    }

    const cleanBase64 = chunkBase64.includes(',') ? chunkBase64.split(',')[1] : chunkBase64;
    const chunkBuf = Buffer.from(cleanBase64, 'base64');

    if (!uploadChunksMap.has(uploadId)) {
      uploadChunksMap.set(uploadId, {
        chunks: new Array(totalChunks),
        totalChunks,
        totalBytes: 0,
        filename,
        appliedBy,
        receivedCount: 0,
        createdAt: Date.now(),
      });
    }

    const session = uploadChunksMap.get(uploadId)!;
    if (!session.chunks[chunkIndex]) {
      session.chunks[chunkIndex] = chunkBuf;
      session.totalBytes += chunkBuf.length;
      session.receivedCount++;
    }

    // Check if all chunks received
    if (session.receivedCount === session.totalChunks) {
      console.log(`[Chunked Upload] All ${session.totalChunks} chunks received for ${uploadId} (${(session.totalBytes / (1024 * 1024)).toFixed(2)} MB). Assembling and applying...`);
      const completeZip = Buffer.concat(session.chunks);
      uploadChunksMap.delete(uploadId);

      const result = await applyZipBufferUpdate(completeZip, session.filename, session.appliedBy);
      return res.json({
        ...result,
        chunked: true,
        totalChunks: session.totalChunks,
        totalBytes: session.totalBytes,
      });
    }

    return res.json({
      success: true,
      chunkIndex,
      totalChunks: session.totalChunks,
      receivedCount: session.receivedCount,
      percent: Math.round((session.receivedCount / session.totalChunks) * 100),
      message: `Chunk ${chunkIndex + 1}/${session.totalChunks} received`,
    });
  } catch (err: any) {
    console.error('[Chunked Upload Error]:', err);
    return res.status(500).json({ error: err?.message || 'Failed to process bundle chunk' });
  }
});

// 8b. PULL REMOTE UPDATE BUNDLE DIRECTLY FROM AIS-DEV (Direct HTTP sync)
apiRouter.post('/admin/pull-remote-update', requireAdmin, async (req, res) => {
  try {
    const rawUrl = req.body?.remoteUrl || 'https://ais-dev-wiuglxdmwxhoctxwzzeojl-695457757747.europe-west1.run.app';
    const cleanUrl = String(rawUrl).trim().replace(/\/$/, '');
    const bundleUrl = cleanUrl.endsWith('.zip')
      ? cleanUrl
      : `${cleanUrl}/api/download-update-bundle`;
    const appliedBy = req.body?.appliedBy || 'Remote HTTP Bridge';

    console.log(`[Updater Bridge] Pulling update bundle from remote: ${bundleUrl}`);
    const remoteResp = await fetch(bundleUrl, {
      headers: {
        'User-Agent': 'mydesktop.club/1.0 (Cloud Sync Bridge)',
      },
    });

    if (!remoteResp.ok) {
      throw new Error(`Remote server returned HTTP ${remoteResp.status} (${remoteResp.statusText})`);
    }

    const arrayBuf = await remoteResp.arrayBuffer();
    const zipBuffer = Buffer.from(arrayBuf);

    if (zipBuffer.length < 1000) {
      throw new Error(`Downloaded payload is too small (${zipBuffer.length} bytes). Make sure the dev site is online.`);
    }

    const result = await applyZipBufferUpdate(zipBuffer, 'mydesktop-update-bundle.zip', appliedBy);
    return res.json({
      ...result,
      sourceUrl: bundleUrl,
      sourceBytes: zipBuffer.length,
    });
  } catch (err: any) {
    console.error('[Updater Pull Bridge Error]:', err);
    return res.status(500).json({
      error: err?.message || 'Failed to pull and install remote update bundle',
    });
  }
});

// 8c. PUSH UPDATE BUNDLE DIRECTLY TO LIVE SITE FROM AIS-DEV
apiRouter.post('/admin/push-update-to-remote', requireAdmin, async (req, res) => {
  try {
    const targetUrl = (req.body?.targetUrl || 'https://mydesktop.club').trim().replace(/\/$/, '');
    const targetEndpoint = `${targetUrl}/api/admin/install-update-bundle`;
    const appliedBy = req.body?.appliedBy || 'Dev Admin Push Bridge';

    console.log(`[Updater Bridge] Pushing update bundle to live site: ${targetEndpoint}`);

    const rootDir = getAppRootDir();
    const verifiedBundle = await findBestUpdateBundlePath(rootDir);
    if (!verifiedBundle || !fs.existsSync(verifiedBundle.filePath)) {
      throw new Error('Verified current-version update bundle (mydesktop-update-bundle.zip) not found on disk. Run build first.');
    }
    console.log(`[Updater Bridge] Using verified v${verifiedBundle.version} bundle: ${verifiedBundle.filePath}`);
    const zipBuffer = fs.readFileSync(verifiedBundle.filePath);

    const CHUNK_SIZE = 300 * 1024; // 300 KB raw (~400 KB Base64 JSON) stays safely under Apache/OpenResty limits
    let respJson: any = null;

    if (zipBuffer.length > CHUNK_SIZE) {
      const totalChunks = Math.ceil(zipBuffer.length / CHUNK_SIZE);
      const uploadId = `push-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const chunkEndpoint = `${targetUrl}/api/admin/upload-bundle-chunk`;
      console.log(`[Updater Bridge] Pushing ${totalChunks} chunks (${(zipBuffer.length / (1024 * 1024)).toFixed(2)} MB) to ${chunkEndpoint}...`);

      for (let i = 0; i < totalChunks; i++) {
        const slice = zipBuffer.subarray(i * CHUNK_SIZE, Math.min((i + 1) * CHUNK_SIZE, zipBuffer.length));
        const chunkResp = await fetch(chunkEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uploadId,
            chunkIndex: i,
            totalChunks,
            chunkBase64: slice.toString('base64'),
            filename: 'mydesktop-update-bundle.zip',
            appliedBy,
          }),
        });

        const chunkText = await chunkResp.text();
        let chunkData: any = null;
        try {
          chunkData = JSON.parse(chunkText);
        } catch {
          throw new Error(`Live site returned HTTP ${chunkResp.status} on chunk ${i + 1}/${totalChunks}: ${chunkText.slice(0, 150)}`);
        }

        if (!chunkResp.ok || chunkData?.error) {
          throw new Error(chunkData?.error || `Live site rejected chunk ${i + 1}/${totalChunks} (HTTP ${chunkResp.status})`);
        }

        if (i === totalChunks - 1) {
          respJson = chunkData;
        }
      }
    } else {
      let pushResp = await fetch(targetEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/zip',
          'X-Filename': encodeURIComponent('mydesktop-update-bundle.zip'),
          'X-Applied-By': encodeURIComponent(appliedBy),
        },
        body: new Uint8Array(zipBuffer),
      });

      const respText = await pushResp.text();
      try {
        respJson = JSON.parse(respText);
      } catch {
        if (!pushResp.ok) {
          throw new Error(`Live site returned HTTP ${pushResp.status}: ${respText.slice(0, 150)}`);
        }
      }

      if (!pushResp.ok || (respJson && !respJson.success)) {
        throw new Error(respJson?.error || `Live site rejected update (HTTP ${pushResp.status})`);
      }
    }

    return res.json({
      success: true,
      message: respJson?.message || 'Update bundle successfully pushed and applied to live site!',
      targetUrl,
      bytesTransferred: zipBuffer.length,
      liveResult: respJson,
    });
  } catch (err: any) {
    console.error('[Updater Push Bridge Error]:', err);
    return res.status(500).json({
      error: err?.message || 'Failed to push update bundle to live site',
    });
  }
});

// 9. GET UPDATE & SYSTEM STATUS
apiRouter.get('/admin/update-status', requireAdmin, (_req, res) => {
  try {
    const rootDir = process.cwd();
    const historyFile = path.resolve(rootDir, 'data', 'update-history.json');
    let history: any[] = [];
    if (fs.existsSync(historyFile)) {
      try {
        history = JSON.parse(fs.readFileSync(historyFile, 'utf-8'));
      } catch {}
    }

    const distPath = path.resolve(rootDir, 'dist');
    let distFilesCount = 0;
    if (fs.existsSync(distPath)) {
      const countFiles = (dir: string): number => {
        let count = 0;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const e of entries) {
          if (e.isDirectory()) {
            count += countFiles(path.resolve(dir, e.name));
          } else {
            count++;
          }
        }
        return count;
      };
      distFilesCount = countFiles(distPath);
    }

    const appJsPath = path.resolve(rootDir, 'app.js');
    const appJsStats = fs.existsSync(appJsPath) ? fs.statSync(appJsPath) : null;

    const dbPath = path.resolve(rootDir, 'data', 'mydesktop.db');
    const dbStats = fs.existsSync(dbPath) ? fs.statSync(dbPath) : null;

    return res.json({
      success: true,
      distFilesCount,
      appJsExists: Boolean(appJsStats),
      appJsModified: appJsStats ? appJsStats.mtime.toISOString() : null,
      appJsSizeFormatted: appJsStats ? (appJsStats.size / 1024).toFixed(1) + ' KB' : 'N/A',
      databasePreserved: Boolean(dbStats),
      databaseSizeFormatted: dbStats ? (dbStats.size / 1024).toFixed(1) + ' KB' : 'N/A',
      lastUpdate: history[0] || null,
      history,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to get update status' });
  }
});

// ========================================================
// 10. LIVE MEDIA MIRROR & CONTENT CATALOG SYNC (Zero Google Services Storage)
// ========================================================

apiRouter.get('/admin/live-mirror-status', requireAdmin, async (_req, res) => {
  try {
    const db = getDB();
    const localCount = (db.prepare('SELECT count(*) as count FROM wallpapers').get() as { count: number }).count;

    let liveReachable = false;
    let liveCount = 0;
    let latencyMs = 0;

    try {
      const startTime = Date.now();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const resp = await fetch('https://mydesktop.club/api/wallpapers?status=all&limit=2000', {
        signal: controller.signal,
        headers: { 'User-Agent': 'mydesktop-dev-sync/1.0' },
      });
      clearTimeout(timeout);

      latencyMs = Date.now() - startTime;
      if (resp.ok) {
        const data = (await resp.json()) as any;
        liveReachable = true;
        liveCount = Array.isArray(data.wallpapers) ? data.wallpapers.length : 0;
      }
    } catch (e: any) {
      console.warn('[LiveMirror] Live health probe failed:', e?.message);
    }

    return res.json({
      success: true,
      proxyActive: true,
      liveSourceUrl: 'https://mydesktop.club',
      liveReachable,
      liveWallpapersCount: liveCount,
      localWallpapersCount: localCount,
      latencyMs,
      storageArchitecture: 'Zero Google Cloud Storage — Direct Live Stream On-Demand',
      statusMessage: liveReachable
        ? `Connected to mydesktop.club (${latencyMs}ms). ${localCount} wallpapers in dev.`
        : 'Live host currently unreachable from this network context.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to inspect live mirror status' });
  }
});

apiRouter.post('/admin/sync-live-catalog', requireAdmin, async (_req, res) => {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const resp = await fetch('https://mydesktop.club/api/wallpapers?status=all&limit=2000', {
      signal: controller.signal,
      headers: { 'User-Agent': 'mydesktop-dev-catalog-sync/1.0' },
    });
    clearTimeout(timeout);

    if (!resp.ok) {
      throw new Error(`Live site returned HTTP ${resp.status}`);
    }

    const data = (await resp.json()) as any;
    const items = data.wallpapers;
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('No wallpapers found on live server');
    }

    const db = getDB();
    const insertStmt = db.prepare(`
      INSERT OR REPLACE INTO wallpapers (
        id, title, description, url, thumbnail, original_filename,
        width, height, file_size, file_size_formatted, orientation,
        resolution_tier, category_id, category_path_json, tags_json,
        is_nsfw, uploader_id, uploader_name, uploader_avatar, uploader_role,
        rating_avg, rating_count, favorites_count, views, status,
        watermark_check, watermark_note, possible_duplicate, duplicate_of,
        random_key, dominant_colors_json, created_at
      ) VALUES (
        @id, @title, @description, @url, @thumbnail, @original_filename,
        @width, @height, @file_size, @file_size_formatted, @orientation,
        @resolution_tier, @category_id, @category_path_json, @tags_json,
        @is_nsfw, @uploader_id, @uploader_name, @uploader_avatar, @uploader_role,
        @rating_avg, @rating_count, @favorites_count, @views, @status,
        @watermark_check, @watermark_note, @possible_duplicate, @duplicate_of,
        @random_key, @dominant_colors_json, @created_at
      )
    `);

    const syncTx = db.transaction((rows: any[]) => {
      for (const r of rows) {
        insertStmt.run({
          id: r.id,
          title: r.title || 'Untitled Wallpaper',
          description: r.description || '',
          url: r.url,
          thumbnail: r.thumbnail || r.url,
          original_filename: r.original_filename || '',
          width: Number(r.width) || 1920,
          height: Number(r.height) || 1080,
          file_size: Number(r.file_size) || 1.0,
          file_size_formatted: r.file_size_formatted || '1 MB',
          orientation: r.orientation || 'Landscape',
          resolution_tier: r.resolution_tier || 'HD',
          category_id: r.category_id || 'nature-landscapes',
          category_path_json: typeof r.category_path_json === 'string' ? r.category_path_json : JSON.stringify(r.category_path || []),
          tags_json: typeof r.tags_json === 'string' ? r.tags_json : JSON.stringify(r.tags || []),
          is_nsfw: r.is_nsfw ? 1 : 0,
          uploader_id: r.uploader_id || 'usr-community',
          uploader_name: 'Bricktop',
          uploader_avatar: r.uploader_avatar || null,
          uploader_role: r.uploader_role || 'member',
          rating_avg: Number(r.rating_avg) || 0,
          rating_count: Number(r.rating_count) || 0,
          favorites_count: Number(r.favorites_count) || 0,
          views: Number(r.views) || 0,
          status: r.status || 'Approved',
          watermark_check: r.watermark_check || 'Clean',
          watermark_note: r.watermark_note || null,
          possible_duplicate: r.possible_duplicate ? 1 : 0,
          duplicate_of: r.duplicate_of || null,
          random_key: Number(r.random_key) || Math.random(),
          dominant_colors_json: typeof r.dominant_colors_json === 'string' ? r.dominant_colors_json : JSON.stringify(r.dominant_colors || []),
          created_at: r.created_at || new Date().toISOString(),
        });
      }
    });

    syncTx(items);

    const totalNow = (db.prepare('SELECT count(*) as count FROM wallpapers').get() as { count: number }).count;

    return res.json({
      success: true,
      syncedCount: items.length,
      totalWallpapers: totalNow,
      message: `Successfully mirrored ${items.length} wallpapers from live site. Images stream on-demand directly from mydesktop.club with zero Google services storage.`,
    });
  } catch (err: any) {
    console.error('[LiveCatalogSync Error]:', err);
    return res.status(500).json({ error: err?.message || 'Failed to sync live catalog' });
  }
});

// ========================================================
// 12. AI WALLPAPER STUDIO API (Gemini @google/genai)
// ========================================================

interface QuotaRecord {
  count: number;
  resetTime: number;
}
const ipQuotas = new Map<string, QuotaRecord>();
const DAILY_LIMIT_MEMBER = 5;
const DAILY_LIMIT_GUEST = 2;

export const AI_CREDIT_PACKS = [
  {
    id: 'pack_starter',
    name: 'Starter Spark',
    credits: 25,
    priceCents: 299,
    priceFormatted: '$2.99',
    unitPrice: '$0.12 / image',
    badge: 'Starter',
    popular: false,
    description: 'Perfect for building a multi-monitor panoramic theme or custom mobile lockscreen.',
  },
  {
    id: 'pack_creator',
    name: 'Creator Studio',
    credits: 100,
    priceCents: 799,
    priceFormatted: '$7.99',
    unitPrice: '$0.08 / image',
    badge: 'Most Popular',
    popular: true,
    description: 'Ideal for creative exploration, desktop modders, and regular community uploaders.',
  },
  {
    id: 'pack_pro',
    name: 'Pro Art Director',
    credits: 300,
    priceCents: 1999,
    priceFormatted: '$19.99',
    unitPrice: '$0.06 / image',
    badge: 'Best Value',
    popular: false,
    description: 'Deep artistic freedom, limitless variations, and zero interruptions.',
  },
];

function checkQuota(identifier: string, isMember: boolean, isAdmin: boolean, userId?: string) {
  if (isAdmin) {
    return { allowed: true, remaining: 9999, max: 9999, resetInHours: 24, credits: 9999, mode: 'admin' };
  }
  const max = isMember ? DAILY_LIMIT_MEMBER : DAILY_LIMIT_GUEST;
  const now = Date.now();
  let record = ipQuotas.get(identifier);
  if (!record || now >= record.resetTime) {
    record = { count: 0, resetTime: now + 24 * 60 * 60 * 1000 };
    ipQuotas.set(identifier, record);
  }

  let userCredits = 0;
  if (userId) {
    try {
      const db = getDB();
      const row = db.prepare('SELECT ai_credits FROM users WHERE id = ?').get(userId) as any;
      userCredits = Number(row?.ai_credits) || 0;
    } catch {}
  }

  const freeRemaining = Math.max(0, max - record.count);
  const hoursLeft = Math.max(1, Math.ceil((record.resetTime - now) / (1000 * 60 * 60)));

  if (freeRemaining > 0) {
    return {
      allowed: true,
      remaining: freeRemaining,
      max,
      resetInHours: hoursLeft,
      credits: userCredits,
      mode: 'free',
    };
  }

  if (userCredits > 0) {
    return {
      allowed: true,
      remaining: 0,
      max,
      resetInHours: hoursLeft,
      credits: userCredits,
      mode: 'credit',
    };
  }

  return {
    allowed: false,
    remaining: 0,
    max,
    resetInHours: hoursLeft,
    credits: 0,
    needCredits: true,
    mode: 'none',
  };
}

function incrementQuota(identifier: string) {
  const record = ipQuotas.get(identifier);
  if (record) {
    record.count++;
  }
}

// GET /api/ai/quota: Check remaining daily quota and user credits
apiRouter.get('/ai/quota', (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  let isMember = false;
  let isAdmin = false;
  let userId: string | undefined = undefined;
  let identifier = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'anonymous';

  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any;
      if (decoded && decoded.id) {
        identifier = decoded.id;
        userId = decoded.id;
        isMember = true;
        isAdmin = decoded.role === 'admin';
      }
    } catch {}
  }

  const quota = checkQuota(identifier, isMember, isAdmin, userId);
  const hasServerKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  return res.json({
    ...quota,
    hasServerKey,
    isMember,
    isAdmin,
  });
});

// Helper to check if AI Wallpaper Studio is currently toggled OFF in Admin maintenance settings
function isAiStudioInMaintenance(req: express.Request): { inMaintenance: boolean; message?: string } {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET) as any;
        if (decoded?.role === 'admin') {
          return { inMaintenance: false };
        }
      } catch {}
    }

    const db = getDB();
    const row = db.prepare("SELECT value_json FROM site_config WHERE key = 'global'").get() as { value_json: string } | undefined;
    if (row && row.value_json) {
      const config = JSON.parse(row.value_json);
      const maint = config?.maintenance_settings?.aiStudio || config?.maintenanceSettings?.aiStudio;
      if (maint && maint.enabled) {
        return {
          inMaintenance: true,
          message: maint.message || 'AI Wallpaper Studio is currently under scheduled maintenance. Please check back soon.',
        };
      }
    }
  } catch {}
  return { inMaintenance: false };
}

// POST /api/ai/enhance-prompt: Expand a simple prompt idea into rich wallpaper art directions
apiRouter.post('/ai/enhance-prompt', async (req, res) => {
  try {
    const maint = isAiStudioInMaintenance(req);
    if (maint.inMaintenance) {
      return res.status(503).json({ error: maint.message || 'AI Wallpaper Studio is currently under scheduled maintenance' });
    }

    const { prompt, stylePreset } = req.body || {};
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const apiKey = req.body.customApiKey || process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(400).json({
        error: 'Gemini API key is not configured on the server. Please add your GEMINI_API_KEY to your .env file or enter a custom key in the studio.',
      });
    }

    const ai = await getGeminiClient(apiKey);
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are an expert desktop wallpaper art director and cinematographer.
A user wants to create a lifelike, high-resolution desktop wallpaper with this concept: "${prompt}".
Preferred style: ${stylePreset || 'photorealistic'}.

Provide exactly 3 distinct, detailed wallpaper prompt variations tailored for wide desktop monitors using concrete visual details (real physical materials, lighting direction, atmospheric depth, natural imperfections, camera optics) instead of generic buzzwords like "8K UHD":
1. "Cinematic" - Rich, dramatic natural atmosphere with directional lighting and tactile textures.
2. "OLED Dark" - Pure black backdrop (#000000) with crisp luminous highlights and deep shadow detail.
3. "Minimalist" - Clean, uncluttered, serene negative space perfect for desktop icons.

Respond in pure JSON format:
{
  "variations": [
    { "style": "Cinematic", "prompt": "...", "headline": "..." },
    { "style": "OLED Dark", "prompt": "...", "headline": "..." },
    { "style": "Minimalist", "prompt": "...", "headline": "..." }
  ]
}`,
    });

    const text = response.text || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        return res.json(parsed);
      } catch {}
    }
    return res.json({ variations: [] });
  } catch (err: any) {
    console.error('Enhance prompt error:', err);
    return res.status(500).json({ error: err.message || 'Failed to enhance prompt' });
  }
});

/**
 * Accurately detects width and height from binary JPEG and PNG image buffers without external dependencies
 */
function getImageDimensionsFromBuffer(buf: Buffer): { width: number; height: number } | null {
  if (!buf || buf.length < 24) return null;

  // PNG: signature 0x89 50 4E 47, width at byte 16 (4 bytes BE), height at byte 20 (4 bytes BE)
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }

  // JPEG: signature 0xFF 0xD8
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset < buf.length - 8) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buf[offset + 1];
      // Start Of Frame markers: Baseline (0xC0), Extended Sequential (0xC1), Progressive (0xC2)
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        return {
          height: buf.readUInt16BE(offset + 5),
          width: buf.readUInt16BE(offset + 7),
        };
      }
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x00) {
        offset += 2;
      } else {
        const len = buf.readUInt16BE(offset + 2);
        offset += 2 + len;
      }
    }
  }

  return null;
}

/**
 * Loads a character's portrait image from local /uploads/, data URI, or HTTPS URL
 * and converts it into a Gemini inlineData part for multimodal visual likeness locking.
 */
async function loadReferenceImagePart(
  avatarUrl?: string | null,
  avatarThumb?: string | null
): Promise<{ inlineData: { mimeType: string; data: string } } | null> {
  const candidates = [avatarUrl, avatarThumb].filter(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );

  for (const raw of candidates) {
    const src = raw.trim();
    try {
      // 1. Data URI (e.g. uploaded photo or compact avatar_thumb)
      if (src.startsWith('data:image/')) {
        const match = src.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (match && match[2]) {
          return {
            inlineData: {
              mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
              data: match[2],
            },
          };
        }
        continue;
      }

      // 2. Local /uploads/... file path
      const uploadsIdx = src.indexOf('/uploads/');
      if (uploadsIdx !== -1) {
        const relAfterUploads = decodeURIComponent(src.slice(uploadsIdx + '/uploads/'.length).split('?')[0]);
        const directPath = path.resolve(uploadsDir, relAfterUploads);
        const baseName = path.basename(relAfterUploads);
        const altPaths = [
          directPath,
          path.resolve(wallpapersDir, baseName),
          path.resolve(thumbnailsDir, baseName),
          path.resolve(thumbnailsDir, `thumb_${baseName}`),
        ];

        for (const candidatePath of altPaths) {
          if (candidatePath.startsWith(uploadsDir) && fs.existsSync(candidatePath)) {
            const buf = fs.readFileSync(candidatePath);
            if (buf && buf.length > 64) {
              const ext = path.extname(candidatePath).toLowerCase();
              const mimeType =
                ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
              return {
                inlineData: {
                  mimeType,
                  data: buf.toString('base64'),
                },
              };
            }
          }
        }
      }

      // 3. Remote HTTP/HTTPS URL (e.g. starter preset avatars)
      if (src.startsWith('http://') || src.startsWith('https://')) {
        const resp = await fetch(src, { signal: AbortSignal.timeout(4500) });
        if (resp.ok) {
          const contentType = (resp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
          const ab = await resp.arrayBuffer();
          const buf = Buffer.from(ab);
          if (buf.length > 64 && contentType.startsWith('image/')) {
            return {
              inlineData: {
                mimeType: contentType === 'image/jpg' ? 'image/jpeg' : contentType,
                data: buf.toString('base64'),
              },
            };
          }
        }
      }
    } catch (err) {
      console.warn('[AI Character Likeness] Reference image load fallback notice:', err);
    }
  }

  return null;
}

function escapeRegexLiteral(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Checks whether prompt text mentions a character via @Tag, @FirstName, @FullName, or full name.
 */
function characterMatchesPromptText(char: any, text: string): boolean {
  if (!char || !text) return false;
  const cleanName = String(char.name || '').trim();
  const rawTag = String(char.tag || '').trim().replace(/^@+/, '');
  const firstName = cleanName.split(/\s+/)[0] || '';
  const collapsedName = cleanName.replace(/[^a-zA-Z0-9]/g, '');
  const underscoredName = cleanName.replace(/\s+/g, '_');

  const atHandles = Array.from(
    new Set([rawTag, firstName, collapsedName, underscoredName].filter((s) => s.length >= 2))
  );

  for (const handle of atHandles) {
    const re = new RegExp(`@${escapeRegexLiteral(handle)}(?![a-zA-Z0-9_])`, 'i');
    if (re.test(text)) return true;
  }

  if (cleanName.length >= 3) {
    const fullNameRe = new RegExp(`\\b${escapeRegexLiteral(cleanName)}\\b`, 'i');
    if (fullNameRe.test(text)) return true;
  }

  return false;
}

/**
 * Replaces raw @Tag / @FirstName mentions in scene text with the character's natural name
 * so Gemini never renders literal '@' handles as text in the wallpaper.
 */
function replaceCharacterTagsWithNaturalName(text: string, char: any): string {
  const cleanName = String(char.name || '').trim();
  if (!cleanName) return text;
  const rawTag = String(char.tag || '').trim().replace(/^@+/, '');
  const firstName = cleanName.split(/\s+/)[0] || '';
  const collapsedName = cleanName.replace(/[^a-zA-Z0-9]/g, '');
  const underscoredName = cleanName.replace(/\s+/g, '_');

  // Sort longest first so @SamanthaReed is replaced before @Samantha
  const handles = Array.from(
    new Set([rawTag, collapsedName, underscoredName, firstName].filter((s) => s.length >= 2))
  ).sort((a, b) => b.length - a.length);

  let out = text;
  for (const h of handles) {
    const re = new RegExp(`@${escapeRegexLiteral(h)}(?![a-zA-Z0-9_])`, 'gi');
    out = out.replace(re, cleanName);
  }
  return out;
}

// POST /api/ai/generate-wallpaper: Generate and save high-resolution wallpaper
apiRouter.post('/ai/generate-wallpaper', async (req, res) => {
  try {
    const maint = isAiStudioInMaintenance(req);
    if (maint.inMaintenance) {
      return res.status(503).json({ error: maint.message || 'AI Wallpaper Studio is currently under scheduled maintenance' });
    }

    const {
      prompt,
      stylePreset = 'photorealistic',
      aspectRatio = '16:9',
      negativePrompt,
      title,
      customApiKey,
      characterId,
      characterIds,
      charactersPayload,
      clothingPrompt,
    } = req.body || {};

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    // Determine user authentication and quota
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let user: any = null;
    let isMember = false;
    let isAdmin = false;
    let identifier = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'anonymous';

    if (token) {
      try {
        user = jwt.verify(token, JWT_SECRET) as any;
        if (user && user.id) {
          identifier = user.id;
          isMember = true;
          isAdmin = user.role === 'admin';
        }
      } catch {}
    }

    // Check quota and credits
    let usePaidCredit = false;
    if (!customApiKey && !isAdmin) {
      const quota = checkQuota(identifier, isMember, isAdmin, user?.id);
      if (!quota.allowed) {
        return res.status(429).json({
          error: isMember
            ? `You have reached your daily free limit (${quota.max}/day) and have 0 AI credits. Get a Pay-As-You-Go credit pack to keep creating instantly, or enter your own Gemini API key!`
            : `You have reached the guest limit (${quota.max}/day). Join the Club (free) for 5/day or get AI credits to continue!`,
          quota,
          needCredits: true,
        });
      }
      if (quota.mode === 'credit' && user?.id) {
        usePaidCredit = true;
      }
    }

    const apiKey = customApiKey || process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(400).json({
        error: 'Gemini API key is not configured. Please set GEMINI_API_KEY in your hosting .env file or enter a custom key in the studio.',
      });
    }

    const ai = await getGeminiClient(apiKey);
    const db = getDB();
    seedCharactersIfEmpty(db);

    // Ensure any client-provided characters (e.g. from localStorage or Firestore sync) exist in SQLite
    if (Array.isArray(charactersPayload) && charactersPayload.length > 0) {
      upsertCharactersIntoDb(db, charactersPayload, user?.id || 'guest');
    }

    // Multi-Character Consistency & @name Resolution Engine
    const allChars = db.prepare('SELECT * FROM ai_characters').all() as any[];
    const charById = new Map<string, any>();
    for (const c of allChars) {
      if (c && c.id) charById.set(String(c.id), c);
    }

    const activeCharsMap = new Map<string, any>();
    const requestedIds: string[] = [];
    if (Array.isArray(characterIds)) {
      for (const cid of characterIds) {
        if (typeof cid === 'string' && cid.trim()) requestedIds.push(cid.trim());
      }
    }
    if (typeof characterId === 'string' && characterId.trim() && !requestedIds.includes(characterId.trim())) {
      requestedIds.push(characterId.trim());
    }

    for (const cid of requestedIds) {
      const found = charById.get(cid);
      if (found) activeCharsMap.set(found.id, found);
    }

    // Also auto-detect any @Tag / @FirstName / FullName mentioned directly in the prompt
    for (const char of allChars) {
      if (!activeCharsMap.has(char.id) && characterMatchesPromptText(char, prompt)) {
        activeCharsMap.set(char.id, char);
      }
    }

    const activeCharacters = Array.from(activeCharsMap.values()).slice(0, 3);

    // Clean @tags into natural character names inside the scene prompt
    let cleanScenePrompt = prompt.trim();
    for (const char of activeCharacters) {
      cleanScenePrompt = replaceCharacterTagsWithNaturalName(cleanScenePrompt, char);
    }

    // Load multimodal reference portrait images (inlineData) for each active character
    const referenceParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
    const charsWithRefs: string[] = [];
    for (const char of activeCharacters) {
      const refPart = await loadReferenceImagePart(char.avatar_url, char.avatar_thumb);
      if (refPart) {
        referenceParts.push(refPart);
        charsWithRefs.push(char.name);
      }
    }

    // Build base prompt with invariant character identity + reference portrait alignment + attire
    let basePrompt = cleanScenePrompt;
    if (activeCharacters.length > 0) {
      const clothingWords = ['wearing', 'dressed in', 'in a', 'outfit', 'jacket', 'coat', 'suit', 'dress', 'armor', 'uniform', 'hoodie', 'sweater', 'kimono', 'robe', 'attire', 'costume'];
      const promptDescribesClothing = clothingWords.some((word) => cleanScenePrompt.toLowerCase().includes(word));

      const charDescriptions = activeCharacters.map((char, idx) => {
        let outfitToApply = idx === 0 ? (clothingPrompt || '').trim() : '';
        if (!outfitToApply && !promptDescribesClothing && char.default_outfit) {
          outfitToApply = char.default_outfit;
        }
        const genderOrType = char.gender_or_type ? ` (${char.gender_or_type})` : '';
        const attirePart = outfitToApply ? ` Attire/outfit: ${outfitToApply}.` : '';
        return `Character ${idx + 1} - ${char.name}${genderOrType}: ${char.appearance}.${attirePart}`;
      });

      const refInstruction =
        charsWithRefs.length > 0
          ? `IMPORTANT CHARACTER IDENTITY LOCK: Use the attached reference portrait image(s) (${charsWithRefs.join(', ')}) to preserve exact facial structure, eyes, skin tone, and hair identity for ${charsWithRefs.join(' and ')}. Keep their exact recognizable face from the reference image while adapting pose, expression, lighting, and attire naturally to the wallpaper scene. `
          : '';

      basePrompt = `${refInstruction}${charDescriptions.join(' ')} Scene and composition: ${cleanScenePrompt}`;
    }

    // Build wallpaper-grade lifelike prompt with camera-optic realism
    let enhancedPrompt = basePrompt;
    if (stylePreset === 'oled') {
      enhancedPrompt += ', pure deep pitch black background (#000000), infinite contrast, crisp luminous subject detail, zero light bleed, clean negative space, OLED master';
    } else if (stylePreset === 'cyberpunk') {
      enhancedPrompt += ', cyberpunk metropolis photographed at night on full-frame 35mm f/1.8 lens, volumetric mist, realistic damp asphalt reflections, authentic weathered metal and neon glass textures, natural cinematic contrast';
    } else if (stylePreset === 'minimalist') {
      enhancedPrompt += ', modern Scandinavian minimalist aesthetic, real architectural materials, soft natural daylight gradients, authentic stone/plaster grain, ample uncluttered negative space for desktop icons';
    } else if (stylePreset === 'anime') {
      enhancedPrompt += ', Makoto Shinkai style painterly anime scenery, delicate cloud brushwork, radiant sunbeams, luminous horizon, finely inked background detail';
    } else if (stylePreset === 'octane_3d') {
      enhancedPrompt += ', physically based Octane path-traced render, refractive optical glass, brushed titanium micro-scratches, subsurface scattering, realistic global illumination and soft shadow falloff';
    } else if (stylePreset === 'synthwave') {
      enhancedPrompt += ', 80s retrowave synthwave aesthetics, glowing vector horizon, anodized chrome reflections, deep twilight purple-magenta sky, clean analog gradient transitions';
    } else if (stylePreset === 'photorealistic') {
      enhancedPrompt += ', real photograph captured on full-frame camera with 35mm f/2.0 prime lens, natural optical depth of field, authentic fine surface micro-textures (natural skin pores, individual hair strands, fabric weave, organic foliage and weathered stone), realistic bounced ambient light, soft filmic highlight roll-off, natural dynamic range';
    } else if (stylePreset === 'fantasy') {
      enhancedPrompt += ', grounded cinematic high-fantasy environment, realistic mossy stonework, misty atmospheric depth, natural sunlight filtering through foliage, intricate organic textures';
    } else if (stylePreset === 'scifi') {
      enhancedPrompt += ', hard sci-fi cinematography, realistic brushed alloy hull plating with fine surface wear, physically accurate orbital lighting, cosmic nebula depth, natural lens micro-contrast';
    }

    if (aspectRatio === '21:9') {
      enhancedPrompt += ', composed inside a wide 2.39:1 anamorphic panoramic frame with generous breathing room above and below the main subject so central framing remains balanced';
    }

    const antiSlopNegative =
      'waxy airbrushed skin, plastic CGI sheen, oversharpened digital halos, pixelated blocks, low-res JPEG artifacts, muddy textures, deformed hands or faces, watermarks, logos, text';
    if (negativePrompt) {
      enhancedPrompt += ` (avoid: ${negativePrompt}, ${antiSlopNegative})`;
    } else {
      enhancedPrompt += ` (avoid: ${antiSlopNegative})`;
    }
    enhancedPrompt += ', edge-to-edge full-bleed composition, crisp optical focus on subject';

    const validAspect = ['16:9', '9:16', '1:1', '4:3', '3:4'].includes(aspectRatio) ? aspectRatio : '16:9';

    // Call Gemini Image Generation model (multimodal reference portraits + enhanced wallpaper prompt)
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-image',
      contents: {
        parts: [...referenceParts, { text: enhancedPrompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: validAspect as any,
        },
      },
    });

    let imageBuffer: Buffer | null = null;
    let mimeType = 'image/jpeg';

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        mimeType = part.inlineData.mimeType || 'image/jpeg';
        imageBuffer = Buffer.from(part.inlineData.data, 'base64');
        break;
      }
    }

    if (!imageBuffer || imageBuffer.length === 0) {
      throw new Error('AI model did not return any image data. Please try rephrasing your prompt.');
    }

    // Deduct quota or credit
    if (!customApiKey && !isAdmin) {
      if (usePaidCredit && user?.id) {
        db.prepare('UPDATE users SET ai_credits = MAX(0, ai_credits - 1) WHERE id = ?').run(user.id);
        const transId = `ctx-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        db.prepare(`
          INSERT INTO credit_transactions (id, user_id, amount, type, description, created_at)
          VALUES (?, ?, -1, 'generation', ?, ?)
        `).run(transId, user.id, `Generated AI Wallpaper: "${title || prompt.slice(0, 30)}"`, new Date().toISOString());
      } else {
        incrementQuota(identifier);
      }
    }

    // Save image to local uploads directory
    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const safeTitleSlug = (title || prompt.slice(0, 30))
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .slice(0, 30);
    const filename = `ai_${safeTitleSlug}_${Date.now()}.${ext}`;

    const saved = await saveWallpaperBuffer(imageBuffer, filename, undefined, {
      title: title && title.trim() ? title.trim() : prompt.slice(0, 45),
      creatorName: 'Bricktop',
      wallpaperUrl: 'https://mydesktop.club/ai-studio',
    });

    // Compute exact dimensions by inspecting the actual generated image buffer
    const probedDims = getImageDimensionsFromBuffer(imageBuffer);
    let width = probedDims?.width || (validAspect === '9:16' ? 768 : validAspect === '1:1' ? 1024 : 1376);
    let height = probedDims?.height || (validAspect === '9:16' ? 1376 : validAspect === '1:1' ? 1024 : 768);
    let orientation = width > height ? 'Landscape' : width < height ? 'Portrait' : 'Square';

    let resolutionTier = 'HD';
    if (width >= 3840) resolutionTier = '4K';
    else if (width >= 2560) resolutionTier = '2K';
    else if (width >= 1920) resolutionTier = 'FHD';

    // Category mapping
    let category_id = 'digital-art';
    if (stylePreset === 'anime') category_id = 'anime';
    else if (stylePreset === 'cyberpunk') category_id = 'cyberpunk';
    else if (stylePreset === 'minimalist') category_id = 'minimal-textures';
    else if (stylePreset === 'photorealistic') category_id = 'nature-landscapes';
    else if (stylePreset === 'scifi') category_id = 'sci-fi-space';

    const wpId = `wp-ai-${Date.now()}`;
    const wpTitle = title && title.trim()
      ? title.trim()
      : prompt.slice(0, 45).replace(/^\w/, (c: string) => c.toUpperCase());
    const wpDesc = `Created in AI Wallpaper Studio. Prompt: "${prompt}". Style: ${stylePreset}. Native resolution: ${width}×${height}.`;
    const fileSizeMb = Number((imageBuffer.length / (1024 * 1024)).toFixed(2));
    const fileSizeFormatted = `${fileSizeMb} MB`;
    const tagsJson = JSON.stringify(['AI Generated', stylePreset, resolutionTier, 'Gemini AI', orientation]);
    const uploaderId = user?.id || 'user-ai-creator';
    const uploaderName = 'Bricktop';
    const uploaderAvatar = user?.avatar || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=200&q=80';
    const uploaderRole = user?.role || 'creator';

    if (saved.url && saved.url.startsWith('/uploads/wallpapers/')) {
      const diskPath = path.resolve(wallpapersDir, saved.filename);
      embedSourceAnchorsOnDisk(diskPath, {
        title: wpTitle,
        creatorName: uploaderName,
        wallpaperUrl: `https://mydesktop.club/wallpaper/${encodeURIComponent(wpId)}`,
      }).catch(() => {});
    }

    db.prepare(`
      INSERT INTO wallpapers (
        id, title, description, url, thumbnail, original_filename,
        width, height, file_size, file_size_formatted, orientation,
        resolution_tier, category_id, category_path_json, tags_json,
        is_nsfw, uploader_id, uploader_name, uploader_avatar, uploader_role,
        rating_avg, rating_count, favorites_count, views, status,
        watermark_check, watermark_note, possible_duplicate, random_key,
        dominant_colors_json, created_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        0, ?, ?, ?, ?,
        5.0, 1, 0, 1, 'Draft',
        'Clean', 'AI Generated Original', 0, ?,
        ?, ?
      )
    `).run(
      wpId,
      wpTitle,
      wpDesc,
      saved.url,
      saved.thumbnailUrl,
      filename,
      width,
      height,
      fileSizeMb,
      fileSizeFormatted,
      orientation,
      resolutionTier,
      category_id,
      JSON.stringify(['AI Studio', category_id]),
      tagsJson,
      uploaderId,
      uploaderName,
      uploaderAvatar,
      uploaderRole,
      Math.random(),
      JSON.stringify(['#070D1B', '#0A84FF', '#8B5CF6']),
      new Date().toISOString()
    );

    const createdWallpaper = db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(wpId) as any;
    const quota = checkQuota(identifier, isMember, isAdmin, user?.id);

    let currentCredits = 0;
    if (user?.id) {
      const uRow = db.prepare('SELECT ai_credits FROM users WHERE id = ?').get(user.id) as any;
      currentCredits = Number(uRow?.ai_credits) || 0;
    }

    const base64Data = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;

    recordAnalyticsEvent(db, req, {
      eventType: 'ai_generate',
      targetId: wpId,
      targetLabel: wpTitle,
      meta: { resolution: resolutionTier, mode: 'generate', usedCredit: Boolean(usePaidCredit) },
      userId: user?.id || null,
    });

    return res.json({
      success: true,
      wallpaper: {
        ...createdWallpaper,
        base64: base64Data,
        category_path: JSON.parse(createdWallpaper?.category_path_json || '[]'),
        tags: JSON.parse(createdWallpaper?.tags_json || '[]'),
        dominant_colors: JSON.parse(createdWallpaper?.dominant_colors_json || '[]'),
      },
      quota,
      credits: currentCredits,
      usedCredit: usePaidCredit,
    });
  } catch (err: any) {
    console.error('[AI Wallpaper Generator Error]:', err);
    return res.status(500).json({ error: err.message || 'Failed to generate wallpaper' });
  }
});

// POST /api/ai/amend-wallpaper: Amend / modify an existing AI wallpaper creation using new prompt instructions
apiRouter.post('/ai/amend-wallpaper', async (req, res) => {
  try {
    const maint = isAiStudioInMaintenance(req);
    if (maint.inMaintenance) {
      return res.status(503).json({ error: maint.message || 'AI Wallpaper Studio is currently under scheduled maintenance' });
    }

    const {
      sourceWallpaperId,
      sourceImageUrl,
      sourceImageBase64,
      sourceTitle,
      preferClientImage,
      amendPrompt,
      stylePreset = 'photorealistic',
      aspectRatio = '16:9',
      negativePrompt,
      title,
      customApiKey,
      characterIds,
      charactersPayload,
    } = req.body || {};

    if (!amendPrompt || typeof amendPrompt !== 'string' || !amendPrompt.trim()) {
      return res.status(400).json({ error: 'Please enter instructions describing how to amend the wallpaper.' });
    }

    // Determine user authentication and quota
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let user: any = null;
    let isMember = false;
    let isAdmin = false;
    let identifier = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'anonymous';

    if (token) {
      try {
        user = jwt.verify(token, JWT_SECRET) as any;
        if (user && user.id) {
          identifier = user.id;
          isMember = true;
          isAdmin = user.role === 'admin';
        }
      } catch {}
    }

    // Check quota and credits
    let usePaidCredit = false;
    if (!customApiKey && !isAdmin) {
      const quota = checkQuota(identifier, isMember, isAdmin, user?.id);
      if (!quota.allowed) {
        return res.status(429).json({
          error: isMember
            ? `You have reached your daily free limit (${quota.max}/day) and have 0 AI credits. Get a Pay-As-You-Go credit pack to keep amending instantly, or enter your own Gemini API key!`
            : `You have reached the guest limit (${quota.max}/day). Join the Club (free) for 5/day or get AI credits to continue!`,
          quota,
          needCredits: true,
        });
      }
      if (quota.mode === 'credit' && user?.id) {
        usePaidCredit = true;
      }
    }

    const apiKey = customApiKey || process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(400).json({
        error: 'Gemini API key is not configured. Please set GEMINI_API_KEY in your hosting .env file or enter a custom key in the studio.',
      });
    }

    const db = getDB();
    seedCharactersIfEmpty(db);

    if (Array.isArray(charactersPayload) && charactersPayload.length > 0) {
      upsertCharactersIntoDb(db, charactersPayload, user?.id || 'guest');
    }

    // Locate source wallpaper record if an ID was provided
    const sourceWp =
      typeof sourceWallpaperId === 'string' && sourceWallpaperId.trim()
        ? (db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(sourceWallpaperId.trim()) as any)
        : null;

    // Load source wallpaper image into a Gemini inlineData part.
    // When amending an edited DesktopShop canvas (preferClientImage), prioritize the live canvas base64 snapshot.
    let sourceWallpaperPart =
      preferClientImage && typeof sourceImageBase64 === 'string' && sourceImageBase64.startsWith('data:image/')
        ? await loadReferenceImagePart(sourceImageBase64, null)
        : null;

    if (!sourceWallpaperPart) {
      sourceWallpaperPart = await loadReferenceImagePart(
        sourceWp?.url || sourceImageUrl || null,
        sourceWp?.thumbnail || null
      );
    }
    if (!sourceWallpaperPart && typeof sourceImageBase64 === 'string' && sourceImageBase64.startsWith('data:image/')) {
      sourceWallpaperPart = await loadReferenceImagePart(sourceImageBase64, null);
    }

    if (!sourceWallpaperPart) {
      return res.status(400).json({
        error: 'Could not load the source wallpaper image to amend. Please select a valid creation and try again.',
      });
    }

    // Detect any @character mentions inside amendPrompt (or explicitly passed characterIds)
    const allChars = db.prepare('SELECT * FROM ai_characters').all() as any[];
    const charById = new Map<string, any>();
    for (const c of allChars) {
      if (c && c.id) charById.set(String(c.id), c);
    }

    const activeCharsMap = new Map<string, any>();
    if (Array.isArray(characterIds)) {
      for (const cid of characterIds) {
        if (typeof cid === 'string' && cid.trim()) {
          const found = charById.get(cid.trim());
          if (found) activeCharsMap.set(found.id, found);
        }
      }
    }
    for (const char of allChars) {
      if (!activeCharsMap.has(char.id) && characterMatchesPromptText(char, amendPrompt)) {
        activeCharsMap.set(char.id, char);
      }
    }

    const activeCharacters = Array.from(activeCharsMap.values()).slice(0, 3);
    let cleanAmendPrompt = amendPrompt.trim();
    for (const char of activeCharacters) {
      cleanAmendPrompt = replaceCharacterTagsWithNaturalName(cleanAmendPrompt, char);
    }

    const charReferenceParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
    const charsWithRefs: string[] = [];
    for (const char of activeCharacters) {
      const refPart = await loadReferenceImagePart(char.avatar_url, char.avatar_thumb);
      if (refPart) {
        charReferenceParts.push(refPart);
        charsWithRefs.push(char.name);
      }
    }

    let charAmendmentContext = '';
    if (activeCharacters.length > 0) {
      const charDescs = activeCharacters.map((char, idx) => {
        const genderOrType = char.gender_or_type ? ` (${char.gender_or_type})` : '';
        const attirePart = char.default_outfit ? ` Default attire if not specified: ${char.default_outfit}.` : '';
        return `Character ${idx + 1} - ${char.name}${genderOrType}: ${char.appearance}.${attirePart}`;
      });
      const refNotice =
        charsWithRefs.length > 0
          ? `Additional attached reference portrait(s) show the exact facial likeness for ${charsWithRefs.join(' and ')} — preserve their exact recognizable face and features. `
          : '';
      charAmendmentContext = `\nCHARACTER DETAILS FOR AMENDMENT: ${refNotice}${charDescs.join(' ')}`;
    }

    const negativeClause = negativePrompt && String(negativePrompt).trim()
      ? `\nAvoid: ${String(negativePrompt).trim()}, waxy airbrushed skin, plastic CGI sheen, pixelated blocks, oversharpened halos, watermarks, text.`
      : '\nAvoid: waxy airbrushed skin, plastic CGI sheen, pixelated blocks, oversharpened halos, watermarks, text.';

    const ultrawideNote = aspectRatio === '21:9'
      ? '\n- Keep key subject elements balanced vertically inside the central panoramic band for clean 21:9 framing.'
      : '';

    const editInstruction = `AMEND AND MODIFY EXISTING WALLPAPER IMAGE:
The FIRST attached image is the user's existing wallpaper or DesktopShop studio canvas.
Modify and amend this wallpaper according to the user's new instructions: "${cleanAmendPrompt}".${charAmendmentContext}${negativeClause}

CRITICAL CONTINUITY & LIFELIKE QUALITY RULES:
- Keep the existing subject identity, facial features, pose, framing, and all unmentioned scene elements faithful to the first attached wallpaper image, changing ONLY what the amendment instructions ask to change (while naturally harmonizing bounced light, ambient occlusion, shadows, and reflections).
- Preserve authentic natural optical micro-textures (skin pores, hair strands, fabric weave, natural material grain) with soft filmic highlight roll-off, clean edge-to-edge composition, zero text, zero watermarks, zero logos.${ultrawideNote}`;

    // Match source aspect ratio if none specified
    let effectiveAspect = aspectRatio;
    if ((!effectiveAspect || effectiveAspect === 'auto') && sourceWp?.width && sourceWp?.height) {
      const r = sourceWp.width / sourceWp.height;
      if (Math.abs(r - 9 / 16) < 0.12) effectiveAspect = '9:16';
      else if (Math.abs(r - 1) < 0.12) effectiveAspect = '1:1';
      else if (Math.abs(r - 4 / 3) < 0.12) effectiveAspect = '4:3';
      else if (Math.abs(r - 3 / 4) < 0.12) effectiveAspect = '3:4';
      else effectiveAspect = '16:9';
    }
    const validAspect = ['16:9', '9:16', '1:1', '4:3', '3:4'].includes(effectiveAspect) ? effectiveAspect : '16:9';

    const ai = await getGeminiClient(apiKey);
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-image',
      contents: {
        parts: [sourceWallpaperPart, ...charReferenceParts, { text: editInstruction }],
      },
      config: {
        imageConfig: {
          aspectRatio: validAspect as any,
        },
      },
    });

    let imageBuffer: Buffer | null = null;
    let mimeType = 'image/jpeg';

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        mimeType = part.inlineData.mimeType || 'image/jpeg';
        imageBuffer = Buffer.from(part.inlineData.data, 'base64');
        break;
      }
    }

    if (!imageBuffer || imageBuffer.length === 0) {
      throw new Error('AI model did not return an amended image. Please try rephrasing your amendment instructions.');
    }

    // Deduct quota or credit
    if (!customApiKey && !isAdmin) {
      if (usePaidCredit && user?.id) {
        db.prepare('UPDATE users SET ai_credits = MAX(0, ai_credits - 1) WHERE id = ?').run(user.id);
        const transId = `ctx-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        db.prepare(`
          INSERT INTO credit_transactions (id, user_id, amount, type, description, created_at)
          VALUES (?, ?, -1, 'generation', ?, ?)
        `).run(transId, user.id, `Amended AI Wallpaper: "${amendPrompt.slice(0, 30)}"`, new Date().toISOString());
      } else {
        incrementQuota(identifier);
      }
    }

    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const baseOrigTitle = (title || sourceTitle || sourceWp?.title || amendPrompt.slice(0, 30))
      .replace(/\s*\(Amended(?:\s*\d+)?\)\s*$/i, '')
      .trim();
    const safeTitleSlug = (baseOrigTitle || 'amended_wallpaper')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .slice(0, 28);
    const filename = `ai_amend_${safeTitleSlug}_${Date.now()}.${ext}`;

    const saved = await saveWallpaperBuffer(imageBuffer, filename);

    const probedDims = getImageDimensionsFromBuffer(imageBuffer);
    const width = probedDims?.width || (validAspect === '9:16' ? 768 : validAspect === '1:1' ? 1024 : 1376);
    const height = probedDims?.height || (validAspect === '9:16' ? 1376 : validAspect === '1:1' ? 1024 : 768);
    const orientation = width > height ? 'Landscape' : width < height ? 'Portrait' : 'Square';

    let resolutionTier = 'HD';
    if (width >= 3840) resolutionTier = '4K';
    else if (width >= 2560) resolutionTier = '2K';
    else if (width >= 1920) resolutionTier = 'FHD';

    const effectiveStyle = stylePreset || 'photorealistic';
    let category_id = sourceWp?.category_id || 'digital-art';
    if (!sourceWp?.category_id) {
      if (effectiveStyle === 'anime') category_id = 'anime';
      else if (effectiveStyle === 'cyberpunk') category_id = 'cyberpunk';
      else if (effectiveStyle === 'minimalist') category_id = 'minimal-textures';
      else if (effectiveStyle === 'photorealistic') category_id = 'nature-landscapes';
      else if (effectiveStyle === 'scifi') category_id = 'sci-fi-space';
    }

    const wpId = `wp-ai-${Date.now()}`;
    const wpTitle = title && title.trim()
      ? title.trim()
      : `${baseOrigTitle.slice(0, 38)} (Amended)`;
    const prevPromptMatch = sourceWp?.description?.match(/Prompt:\s*"([^"]+)"/);
    const combinedPromptSummary = prevPromptMatch?.[1]
      ? `${prevPromptMatch[1]} — Amended: ${amendPrompt.trim()}`
      : amendPrompt.trim();
    const wpDesc = `Created in AI Wallpaper Studio. Prompt: "${combinedPromptSummary}". Style: ${effectiveStyle}. Native resolution: ${width}×${height}.`;
    const fileSizeMb = Number((imageBuffer.length / (1024 * 1024)).toFixed(2));
    const fileSizeFormatted = `${fileSizeMb} MB`;
    const tagsJson = JSON.stringify(['AI Generated', 'Amended', effectiveStyle, resolutionTier, 'Gemini AI', orientation]);
    const uploaderId = user?.id || sourceWp?.uploader_id || 'user-ai-creator';
    const uploaderName = 'Bricktop';
    const uploaderAvatar = user?.avatar || sourceWp?.uploader_avatar || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=200&q=80';
    const uploaderRole = user?.role || sourceWp?.uploader_role || 'creator';

    db.prepare(`
      INSERT INTO wallpapers (
        id, title, description, url, thumbnail, original_filename,
        width, height, file_size, file_size_formatted, orientation,
        resolution_tier, category_id, category_path_json, tags_json,
        is_nsfw, uploader_id, uploader_name, uploader_avatar, uploader_role,
        rating_avg, rating_count, favorites_count, views, status,
        watermark_check, watermark_note, possible_duplicate, random_key,
        dominant_colors_json, created_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        0, ?, ?, ?, ?,
        5.0, 1, 0, 1, 'Draft',
        'Clean', 'AI Generated Original', 0, ?,
        ?, ?
      )
    `).run(
      wpId,
      wpTitle,
      wpDesc,
      saved.url,
      saved.thumbnailUrl,
      filename,
      width,
      height,
      fileSizeMb,
      fileSizeFormatted,
      orientation,
      resolutionTier,
      category_id,
      sourceWp?.category_path_json || JSON.stringify(['AI Studio', category_id]),
      tagsJson,
      uploaderId,
      uploaderName,
      uploaderAvatar,
      uploaderRole,
      Math.random(),
      sourceWp?.dominant_colors_json || JSON.stringify(['#070D1B', '#0A84FF', '#8B5CF6']),
      new Date().toISOString()
    );

    const createdWallpaper = db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(wpId) as any;
    const quota = checkQuota(identifier, isMember, isAdmin, user?.id);

    let currentCredits = 0;
    if (user?.id) {
      const uRow = db.prepare('SELECT ai_credits FROM users WHERE id = ?').get(user.id) as any;
      currentCredits = Number(uRow?.ai_credits) || 0;
    }

    const base64Data = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;

    recordAnalyticsEvent(db, req, {
      eventType: 'ai_generate',
      targetId: wpId,
      targetLabel: wpTitle,
      meta: { resolution: resolutionTier, mode: 'amend', usedCredit: Boolean(usePaidCredit) },
      userId: user?.id || null,
    });

    return res.json({
      success: true,
      wallpaper: {
        ...createdWallpaper,
        base64: base64Data,
        category_path: JSON.parse(createdWallpaper?.category_path_json || '[]'),
        tags: JSON.parse(createdWallpaper?.tags_json || '[]'),
        dominant_colors: JSON.parse(createdWallpaper?.dominant_colors_json || '[]'),
      },
      quota,
      credits: currentCredits,
      usedCredit: usePaidCredit,
    });
  } catch (err: any) {
    console.error('[AI Wallpaper Amend Error]:', err);
    return res.status(500).json({ error: err.message || 'Failed to amend wallpaper' });
  }
});

// GET /api/ai/my-wallpapers: Retrieve wallpapers created by the user in AI Studio
apiRouter.get('/ai/my-wallpapers', (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let user: any = null;
    if (token) {
      try {
        user = jwt.verify(token, JWT_SECRET) as any;
      } catch {}
    }

    const { ids, userId } = req.query;
    const localIds = typeof ids === 'string' && ids.trim() ? ids.split(',').map(s => s.trim()).filter(Boolean) : [];
    const targetUserId = (typeof userId === 'string' && userId.trim()) || (user && user.id) || null;

    const db = getDB();
    let wallpapers: any[] = [];

    const isAdminTarget = (user && user.role === 'admin') || targetUserId === 'usr-admin-rtuckwell' || targetUserId === 'user-rob';

    if (targetUserId) {
      const uploaderFilter = isAdminTarget
        ? "(uploader_id = ? OR uploader_role = 'admin' OR uploader_id = 'usr-admin-rtuckwell' OR uploader_id = 'user-rob' OR uploader_name = 'Bricktop' OR uploader_name = 'Rob' OR uploader_name = 'rtuckwell')"
        : 'uploader_id = ?';
      const uploaderArgs = [targetUserId];

      if (localIds.length > 0) {
        const placeholders = localIds.map(() => '?').join(',');
        wallpapers = db.prepare(`
          SELECT * FROM wallpapers 
          WHERE (${uploaderFilter} OR id IN (${placeholders}))
            AND (id LIKE 'wp-ai-%' OR tags_json LIKE '%AI Generated%' OR watermark_note LIKE '%AI Generated%')
          ORDER BY datetime(created_at) DESC
        `).all(...uploaderArgs, ...localIds);
      } else {
        wallpapers = db.prepare(`
          SELECT * FROM wallpapers 
          WHERE ${uploaderFilter}
            AND (id LIKE 'wp-ai-%' OR tags_json LIKE '%AI Generated%' OR watermark_note LIKE '%AI Generated%')
          ORDER BY datetime(created_at) DESC
        `).all(...uploaderArgs);
      }
    } else if (localIds.length > 0) {
      const placeholders = localIds.map(() => '?').join(',');
      wallpapers = db.prepare(`
        SELECT * FROM wallpapers 
        WHERE id IN (${placeholders})
        ORDER BY datetime(created_at) DESC
      `).all(...localIds);
    }

    const parsed = wallpapers.map(w => ({
      ...w,
      uploader_name: resolveCanonicalUploaderName(w),
      category_path: JSON.parse(w.category_path_json || '[]'),
      tags: JSON.parse(w.tags_json || '[]'),
      dominant_colors: JSON.parse(w.dominant_colors_json || '[]'),
    }));

    return res.json({ success: true, wallpapers: parsed });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to fetch AI creations' });
  }
});

// PUT /api/ai/my-wallpapers/:id/rename: Rename an AI-generated wallpaper
apiRouter.put('/ai/my-wallpapers/:id/rename', (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body || {};
    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Title cannot be empty' });
    }
    const cleanTitle = title.trim().slice(0, 100);

    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let user: any = null;
    if (token) {
      try {
        user = jwt.verify(token, JWT_SECRET) as any;
      } catch {}
    }

    const db = getDB();
    const wp = db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(id) as any;
    if (!wp) {
      return res.status(404).json({ error: 'Wallpaper not found' });
    }

    const isOwner = user && user.id && wp.uploader_id === user.id;
    const isAdmin = user && user.role === 'admin';
    const isGuestAi = wp.uploader_id === 'user-ai-creator';

    if (!isOwner && !isAdmin && !isGuestAi) {
      return res.status(403).json({ error: 'You do not have permission to rename this wallpaper' });
    }

    db.prepare('UPDATE wallpapers SET title = ? WHERE id = ?').run(cleanTitle, id);

    const updated = db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(id) as any;
    return res.json({
      success: true,
      wallpaper: {
        ...updated,
        category_path: JSON.parse(updated.category_path_json || '[]'),
        tags: JSON.parse(updated.tags_json || '[]'),
        dominant_colors: JSON.parse(updated.dominant_colors_json || '[]'),
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to rename wallpaper' });
  }
});

// PUT /api/ai/my-wallpapers/:id/upscale: Update an AI wallpaper with upscaled 4K/8K image buffer
apiRouter.put('/ai/my-wallpapers/:id/upscale', async (req, res) => {
  try {
    const { id } = req.params;
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    const isBinaryUpload = Buffer.isBuffer(req.body);

    let upscaledBuffer: Buffer | null = null;
    let ext = 'jpg';
    let width = Number(req.query.width || req.headers['x-upscale-width'] || 0) || 0;
    let height = Number(req.query.height || req.headers['x-upscale-height'] || 0) || 0;
    let resolutionTier = String(req.query.resolutionTier || req.headers['x-upscale-tier'] || '4K');

    if (isBinaryUpload) {
      upscaledBuffer = req.body as Buffer;
      if (contentType.includes('image/png')) ext = 'png';
      else if (contentType.includes('image/webp')) ext = 'webp';
      else ext = 'jpg';
    } else {
      const body = req.body || {};
      const base64 = body.base64;
      width = Number(body.width || width || 0) || 0;
      height = Number(body.height || height || 0) || 0;
      resolutionTier = String(body.resolutionTier || resolutionTier || '4K');

      if (!base64 || typeof base64 !== 'string') {
        return res.status(400).json({ error: 'Upscaled image data is required' });
      }
      const base64Clean = base64.replace(/^data:image\/[\w.+-]+;base64,/, '');
      upscaledBuffer = Buffer.from(base64Clean, 'base64');
      if (base64.startsWith('data:image/png')) ext = 'png';
      else if (base64.startsWith('data:image/webp')) ext = 'webp';
      else ext = 'jpg';
    }

    if (!upscaledBuffer || upscaledBuffer.length === 0) {
      return res.status(400).json({ error: 'Upscaled image buffer is empty' });
    }

    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let user: any = null;
    if (token) {
      try {
        user = jwt.verify(token, JWT_SECRET) as any;
      } catch {}
    }

    const db = getDB();
    const wp = db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(id) as any;
    if (!wp) {
      return res.status(404).json({ error: 'Wallpaper not found' });
    }

    const isOwner = user && user.id && wp.uploader_id === user.id;
    const isAdmin = user && user.role === 'admin';
    const isGuestAi = wp.uploader_id === 'user-ai-creator';

    if (!isOwner && !isAdmin && !isGuestAi) {
      return res.status(403).json({ error: 'You do not have permission to update this wallpaper' });
    }

    const safeTitle = wp.title ? wp.title.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 25) : 'wallpaper';
    const filename = `ai_4k_${safeTitle}_${Date.now()}.${ext}`;

    const saved = await saveWallpaperBuffer(upscaledBuffer, filename);

    // Permanently remove original smaller image and thumbnail from disk so only the upscaled version remains
    if (wp.url && wp.url.startsWith('/uploads/wallpapers/')) {
      const oldFilename = wp.url.replace('/uploads/wallpapers/', '');
      const oldPath = path.resolve(wallpapersDir, oldFilename);
      if (fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch (e) { console.warn('[Upscale] Could not unlink old wallpaper:', e); }
      }
    }
    if (wp.thumbnail && wp.thumbnail.startsWith('/uploads/thumbnails/')) {
      const oldThumb = wp.thumbnail.replace('/uploads/thumbnails/', '');
      const oldThumbPath = path.resolve(thumbnailsDir, oldThumb);
      if (fs.existsSync(oldThumbPath)) {
        try { fs.unlinkSync(oldThumbPath); } catch (e) { console.warn('[Upscale] Could not unlink old thumbnail:', e); }
      }
    }

    const targetW = width || 3840;
    const targetH = height || 2160;
    const sizeFormatted = `${(upscaledBuffer.length / (1024 * 1024)).toFixed(2)} MB`;

    db.prepare(`
      UPDATE wallpapers SET
        url = ?,
        thumbnail = ?,
        width = ?,
        height = ?,
        resolution_tier = ?,
        file_size = ?,
        file_size_formatted = ?
      WHERE id = ?
    `).run(
      saved.url,
      saved.thumbnailUrl,
      targetW,
      targetH,
      resolutionTier,
      upscaledBuffer.length,
      sizeFormatted,
      id
    );

    const updated = db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(id) as any;
    return res.json({
      success: true,
      wallpaper: {
        ...updated,
        uploader_name: resolveCanonicalUploaderName(updated),
        category_path: JSON.parse(updated.category_path_json || '[]'),
        tags: JSON.parse(updated.tags_json || '[]'),
        dominant_colors: JSON.parse(updated.dominant_colors_json || '[]'),
      }
    });
  } catch (err: any) {
    console.error('[Upscale Error]:', err);
    return res.status(500).json({ error: err.message || 'Failed to save upscaled wallpaper' });
  }
});

// PUT /api/ai/my-wallpapers/:id/publish: Publish or unpublish an AI wallpaper to the main site gallery
apiRouter.put('/ai/my-wallpapers/:id/publish', (req, res) => {
  try {
    const { id } = req.params;
    const { published, category_id, category_name } = req.body || {};

    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let user: any = null;
    if (token) {
      try {
        user = jwt.verify(token, JWT_SECRET) as any;
      } catch {}
    }

    const db = getDB();
    const wp = db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(id) as any;
    if (!wp) {
      return res.status(404).json({ error: 'Wallpaper not found' });
    }

    const isOwner = user && user.id && wp.uploader_id === user.id;
    const isAdmin = user && user.role === 'admin';
    const isGuestAi = wp.uploader_id === 'user-ai-creator';

    if (!isOwner && !isAdmin && !isGuestAi) {
      return res.status(403).json({ error: 'You do not have permission to publish this wallpaper' });
    }

    const canonicalPublisherName = resolveCanonicalUploaderName(wp);
    const newStatus = published === false ? 'Draft' : 'Approved';
    if (category_id) {
      const catPathJson = JSON.stringify([category_name || category_id]);
      db.prepare('UPDATE wallpapers SET status = ?, uploader_name = ?, category_id = ?, category_path_json = ? WHERE id = ?')
        .run(newStatus, canonicalPublisherName, category_id, catPathJson, id);
    } else {
      db.prepare('UPDATE wallpapers SET status = ?, uploader_name = ? WHERE id = ?').run(newStatus, canonicalPublisherName, id);
    }

    invalidateSitemapCache(db);
    notifyIndexNowAsync(
      db,
      buildWallpaperIndexNowUrls(id, category_id || wp.category_id),
      newStatus === 'Approved' ? 'ai_wallpaper_published' : 'ai_wallpaper_unpublished'
    );
    const updated = db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(id) as any;
    return res.json({
      success: true,
      published: newStatus === 'Approved',
      wallpaper: {
        ...updated,
        uploader_name: resolveCanonicalUploaderName(updated),
        category_path: JSON.parse(updated.category_path_json || '[]'),
        tags: JSON.parse(updated.tags_json || '[]'),
        dominant_colors: JSON.parse(updated.dominant_colors_json || '[]'),
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to update publication status' });
  }
});

// DELETE /api/ai/my-wallpapers/:id: Delete an AI-generated wallpaper
apiRouter.delete('/ai/my-wallpapers/:id', (req, res) => {
  try {
    const { id } = req.params;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let user: any = null;
    if (token) {
      try {
        user = jwt.verify(token, JWT_SECRET) as any;
      } catch {}
    }

    const db = getDB();
    const wp = db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(id) as any;
    if (!wp) {
      return res.status(404).json({ error: 'Wallpaper not found' });
    }

    const isOwner = user && user.id && wp.uploader_id === user.id;
    const isAdmin = user && user.role === 'admin';
    const isGuestAi = wp.uploader_id === 'user-ai-creator';

    if (!isOwner && !isAdmin && !isGuestAi) {
      return res.status(403).json({ error: 'You do not have permission to delete this wallpaper' });
    }

    db.prepare('DELETE FROM wallpapers WHERE id = ?').run(id);

    // Delete local media file if stored in /uploads/wallpapers/
    if (wp.url && wp.url.includes('/uploads/wallpapers/')) {
      const filename = wp.url.split('/uploads/wallpapers/')[1];
      const filePath = path.resolve(wallpapersDir, filename);
      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch {}
      }
    }

    if (wp.thumbnail && wp.thumbnail.includes('/uploads/thumbnails/')) {
      const thumbFilename = wp.thumbnail.split('/uploads/thumbnails/')[1].split('?')[0];
      const thumbPath = path.resolve(thumbnailsDir, thumbFilename);
      if (fs.existsSync(thumbPath)) {
        try { fs.unlinkSync(thumbPath); } catch {}
      }
    }

    invalidateSitemapCache(db);
    notifyIndexNowAsync(db, buildWallpaperIndexNowUrls(id, wp.category_id), 'ai_wallpaper_deleted');
    return res.json({ success: true, id });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to delete wallpaper' });
  }
});


// ========================================================
// 12.5 AI CHARACTERS & CONSISTENCY PERSONAS API
// ========================================================

function getDeletedCharacterIds(db: any): Set<string> {
  try {
    const row = db.prepare("SELECT value_json FROM site_config WHERE key = 'deleted_ai_character_ids'").get() as { value_json: string } | undefined;
    if (row && row.value_json) {
      const arr = JSON.parse(row.value_json);
      if (Array.isArray(arr)) return new Set(arr.map(String));
    }
  } catch {}
  return new Set<string>();
}

function recordDeletedCharacterId(db: any, id: string) {
  try {
    const existing = getDeletedCharacterIds(db);
    existing.add(String(id));
    const arr = Array.from(existing).slice(-200);
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO site_config (key, value_json, updated_at)
      VALUES ('deleted_ai_character_ids', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
    `).run(JSON.stringify(arr), now);
  } catch {}
}

function formatCharacterRow(row: any): any {
  if (!row) return null;
  let history: string[] = [];
  try {
    if (row.avatar_history_json) {
      const parsed = JSON.parse(row.avatar_history_json);
      if (Array.isArray(parsed)) history = parsed.filter((u) => typeof u === 'string' && u.length > 0);
    }
  } catch {}
  if (row.avatar_url && !history.includes(row.avatar_url)) {
    history = [row.avatar_url, ...history].slice(0, 12);
  }
  const { avatar_history_json, ...rest } = row;
  return {
    ...rest,
    avatar_thumb: row.avatar_thumb || '',
    avatar_history: history,
  };
}

function buildSmartCharacterTag(db: any, cleanName: string, providedTag?: string, excludeId?: string): string {
  if (providedTag && providedTag.trim()) {
    const stripped = providedTag.trim().replace(/^@+/, '').replace(/\s+/g, '');
    if (stripped) return `@${stripped}`;
  }
  const parts = cleanName.trim().split(/\s+/).filter(Boolean);
  const firstPart = (parts[0] || cleanName).replace(/[^a-zA-Z0-9_]/g, '');
  const baseHandle = firstPart || cleanName.replace(/[^a-zA-Z0-9_]/g, '') || 'Character';
  const candidate = `@${baseHandle}`;

  try {
    const conflict = excludeId
      ? db.prepare('SELECT id FROM ai_characters WHERE LOWER(tag) = LOWER(?) AND id != ?').get(candidate, excludeId)
      : db.prepare('SELECT id FROM ai_characters WHERE LOWER(tag) = LOWER(?)').get(candidate);
    if (!conflict) return candidate;

    const fullHandle = cleanName.replace(/[^a-zA-Z0-9_]/g, '');
    if (fullHandle && `@${fullHandle}`.toLowerCase() !== candidate.toLowerCase()) {
      return `@${fullHandle}`;
    }
  } catch {}
  return candidate;
}

async function persistAvatarIfDataUrl(rawAvatarUrl: string, charName: string): Promise<string> {
  const trimmed = (rawAvatarUrl || '').trim();
  if (!trimmed.startsWith('data:image/')) return trimmed;
  try {
    const match = trimmed.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match || !match[2]) return trimmed;
    const mimeType = match[1];
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length < 128) return trimmed;
    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const safeSlug = (charName || 'character').toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 20);
    const saved = await saveWallpaperBuffer(buf, `char_${safeSlug}_${Date.now()}.${ext}`);
    return saved.url;
  } catch {
    return trimmed;
  }
}

function upsertCharactersIntoDb(db: any, chars: any[], fallbackUserId = 'guest') {
  const deleted = getDeletedCharacterIds(db);
  const now = new Date().toISOString();
  const upsertStmt = db.prepare(`
    INSERT INTO ai_characters (
      id, user_id, name, tag, gender_or_type, appearance, default_outfit,
      art_style, avatar_url, avatar_thumb, avatar_history_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      user_id = CASE WHEN excluded.user_id IN ('shared', 'global') OR ai_characters.user_id = 'guest' THEN excluded.user_id ELSE ai_characters.user_id END,
      name = excluded.name,
      tag = excluded.tag,
      gender_or_type = excluded.gender_or_type,
      appearance = excluded.appearance,
      default_outfit = excluded.default_outfit,
      art_style = excluded.art_style,
      avatar_url = CASE WHEN excluded.avatar_url != '' THEN excluded.avatar_url ELSE ai_characters.avatar_url END,
      avatar_thumb = CASE WHEN excluded.avatar_thumb != '' THEN excluded.avatar_thumb ELSE ai_characters.avatar_thumb END,
      avatar_history_json = CASE WHEN excluded.avatar_history_json != '[]' THEN excluded.avatar_history_json ELSE ai_characters.avatar_history_json END,
      updated_at = excluded.updated_at
  `);

  for (const c of chars) {
    if (!c || !c.id || !c.name || !c.appearance) continue;
    if (deleted.has(String(c.id))) continue;
    const cleanName = String(c.name).trim();
    const cleanTag = buildSmartCharacterTag(db, cleanName, c.tag, String(c.id));
    const historyArr = Array.isArray(c.avatar_history)
      ? c.avatar_history.filter((u: any) => typeof u === 'string' && u.length > 0).slice(0, 12)
      : [];
    if (c.avatar_url && typeof c.avatar_url === 'string' && !historyArr.includes(c.avatar_url)) {
      historyArr.unshift(c.avatar_url);
    }
    try {
      upsertStmt.run(
        String(c.id),
        String(c.user_id || fallbackUserId),
        cleanName,
        cleanTag,
        String(c.gender_or_type || 'Female').trim(),
        String(c.appearance).trim(),
        String(c.default_outfit || '').trim(),
        String(c.art_style || 'photorealistic'),
        String(c.avatar_url || '').trim(),
        String(c.avatar_thumb || '').trim(),
        JSON.stringify(historyArr.slice(0, 12)),
        String(c.created_at || now),
        String(c.updated_at || now)
      );
    } catch {}
  }
}

export function seedCharactersIfEmpty(db: any) {
  try {
    const row = db.prepare('SELECT count(*) as count FROM ai_characters').get() as { count: number };
    if (!row || row.count === 0) {
      const deleted = getDeletedCharacterIds(db);
      const now = new Date().toISOString();
      const starters = [
        {
          id: 'char-aria-vance',
          name: 'Aria Vance',
          tag: '@Aria',
          gender: 'Female',
          appearance: 'Striking 24-year-old cyber-operative with sharp high cheekbones, piercing violet-amethyst eyes, sleek silver-white angled bob haircut with subtle side undercut, porcelain fair skin, faint luminous micro-circuitry freckles beneath eyes, slender athletic build',
          outfit: 'Matte black high-collar tactical techwear trenchcoat with glowing cyan piping, dark fitted combat trousers, reinforced boots, fingerless gloves',
          style: 'cyberpunk',
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
        },
        {
          id: 'char-kaelen-mercer',
          name: 'Kaelen Mercer',
          tag: '@Kaelen',
          gender: 'Male',
          appearance: 'Charismatic 28-year-old wanderer with defined square jawline, messy dark textured raven hair with temple fade, intense amber-hazel eyes, neat light stubble, subtle faint scar above left eyebrow, tall broad-shouldered athletic physique, warm weathered skin',
          outfit: 'Distressed charcoal bomber jacket over charcoal crewneck, dark cargo pants with utility straps, rugged leather combat boots',
          style: 'photorealistic',
          avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
        },
        {
          id: 'char-nova-quinn',
          name: 'Nova Quinn',
          tag: '@Nova',
          gender: 'Female',
          appearance: 'Energetic 22-year-old synth-pilot with radiant sun-kissed skin, expressive vivid emerald green eyes, vibrant pastel pink hair styled in twin braided buns with neon ribbons, youthful playful expression, delicate facial features',
          outfit: 'Retro-futuristic oversized iridescent lilac bomber jacket with patches, white cropped athletic tank top, high-waisted holographic track pants, platform cyber-sneakers',
          style: 'synthwave',
          avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
        },
      ];

      const insert = db.prepare(`
        INSERT INTO ai_characters (
          id, user_id, name, tag, gender_or_type, appearance, default_outfit, art_style, avatar_url, avatar_thumb, avatar_history_json, created_at, updated_at
        ) VALUES (?, 'global', ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?)
      `);

      let seededAny = false;
      for (const s of starters) {
        if (deleted.has(s.id)) continue;
        insert.run(
          s.id,
          s.name,
          s.tag,
          s.gender,
          s.appearance,
          s.outfit,
          s.style,
          s.avatar,
          JSON.stringify([s.avatar]),
          now,
          now
        );
        seededAny = true;
      }
      if (seededAny) {
        console.log('[AI Studio] Seeded starter AI characters into SQLite');
      }
    }
  } catch (err) {
    console.warn('[AI Studio] Warning checking ai_characters table:', err);
  }
}

// GET /api/ai/characters: Fetch user-created characters + global starter presets
apiRouter.get('/ai/characters', (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let jwtUserId: string | null = null;
    let isAdmin = false;
    if (token) {
      try {
        const decoded: any = jwt.verify(token, JWT_SECRET);
        jwtUserId = decoded?.id || null;
        isAdmin = decoded?.role === 'admin';
      } catch {}
    }

    const queryUserId = typeof req.query.userId === 'string' && req.query.userId.trim()
      ? req.query.userId.trim()
      : null;
    const effectiveUserId = jwtUserId || queryUserId;

    const db = getDB();
    seedCharactersIfEmpty(db);
    const deleted = getDeletedCharacterIds(db);

    let rows: any[] = [];
    if (isAdmin) {
      rows = db.prepare(`
        SELECT * FROM ai_characters
        ORDER BY CASE WHEN user_id = 'global' THEN 1 ELSE 0 END, updated_at DESC, created_at DESC
      `).all();
    } else if (effectiveUserId) {
      rows = db.prepare(`
        SELECT * FROM ai_characters
        WHERE user_id = ? OR user_id = 'guest' OR user_id = 'shared' OR user_id = 'global'
        ORDER BY CASE WHEN user_id = 'global' THEN 1 ELSE 0 END, updated_at DESC, created_at DESC
      `).all(effectiveUserId);
    } else {
      rows = db.prepare(`
        SELECT * FROM ai_characters
        WHERE user_id = 'guest' OR user_id = 'shared' OR user_id = 'global'
        ORDER BY CASE WHEN user_id = 'global' THEN 1 ELSE 0 END, updated_at DESC, created_at DESC
      `).all();
    }

    const formatted = rows
      .filter((r) => r && !deleted.has(String(r.id)))
      .map(formatCharacterRow);

    return res.json({
      characters: formatted,
      deletedIds: Array.from(deleted),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to fetch characters' });
  }
});

// POST /api/ai/characters/sync: Merge client/Firestore character cache into SQLite
apiRouter.post('/ai/characters/sync', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let jwtUserId: string | null = null;
    let isAdmin = false;
    if (token) {
      try {
        const decoded: any = jwt.verify(token, JWT_SECRET);
        jwtUserId = decoded?.id || null;
        isAdmin = decoded?.role === 'admin';
      } catch {}
    }

    const { characters = [], userId: bodyUserId, deletedIds = [] } = req.body || {};
    const effectiveUserId = jwtUserId || (typeof bodyUserId === 'string' && bodyUserId.trim() ? bodyUserId.trim() : 'guest');

    const db = getDB();
    if (Array.isArray(deletedIds)) {
      for (const delId of deletedIds) {
        if (typeof delId === 'string' && delId.trim()) {
          recordDeletedCharacterId(db, delId.trim());
          db.prepare('DELETE FROM ai_characters WHERE id = ?').run(delId.trim());
        }
      }
    }

    if (Array.isArray(characters) && characters.length > 0) {
      const normalizedChars = [];
      for (const c of characters.slice(0, 60)) {
        if (!c || !c.id || !c.name || !c.appearance) continue;
        const cleanAvatar = await persistAvatarIfDataUrl(c.avatar_url || '', c.name);
        let cleanHistory: string[] = [];
        if (Array.isArray(c.avatar_history)) {
          for (const histItem of c.avatar_history.slice(0, 12)) {
            if (typeof histItem === 'string' && histItem.trim()) {
              const savedHistUrl = await persistAvatarIfDataUrl(histItem, c.name);
              if (savedHistUrl && !cleanHistory.includes(savedHistUrl)) {
                cleanHistory.push(savedHistUrl);
              }
            }
          }
        }
        if (cleanAvatar && !cleanHistory.includes(cleanAvatar)) {
          cleanHistory.unshift(cleanAvatar);
        }
        normalizedChars.push({ ...c, avatar_url: cleanAvatar, avatar_history: cleanHistory });
      }
      upsertCharactersIntoDb(db, normalizedChars, effectiveUserId);
    }

    seedCharactersIfEmpty(db);
    const deleted = getDeletedCharacterIds(db);

    const rows = isAdmin
      ? db.prepare(`SELECT * FROM ai_characters ORDER BY CASE WHEN user_id = 'global' THEN 1 ELSE 0 END, updated_at DESC`).all()
      : db.prepare(`
          SELECT * FROM ai_characters
          WHERE user_id = ? OR user_id = 'guest' OR user_id = 'shared' OR user_id = 'global'
          ORDER BY CASE WHEN user_id = 'global' THEN 1 ELSE 0 END, updated_at DESC
        `).all(effectiveUserId);

    return res.json({
      success: true,
      characters: (rows as any[]).filter((r) => !deleted.has(String(r.id))).map(formatCharacterRow),
      deletedIds: Array.from(deleted),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to sync characters' });
  }
});

// POST /api/ai/characters: Create (or upsert) a persistent AI character template
apiRouter.post('/ai/characters', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let jwtUserId: string | null = null;
    if (token) {
      try {
        const decoded: any = jwt.verify(token, JWT_SECRET);
        if (decoded?.id) jwtUserId = decoded.id;
      } catch {}
    }

    const {
      id: providedId,
      userId: bodyUserId,
      name,
      tag,
      gender_or_type = 'Female',
      appearance,
      default_outfit = '',
      art_style = 'photorealistic',
      avatar_url = '',
      avatar_thumb = '',
      avatar_history = [],
    } = req.body || {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Character name is required' });
    }
    if (!appearance || typeof appearance !== 'string' || !appearance.trim()) {
      return res.status(400).json({ error: 'Appearance description is required to anchor character likeness' });
    }

    const effectiveUserId = jwtUserId || (typeof bodyUserId === 'string' && bodyUserId.trim() ? bodyUserId.trim() : 'guest');
    const db = getDB();
    const cleanName = name.trim();
    const id = typeof providedId === 'string' && providedId.trim()
      ? providedId.trim()
      : `char-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const cleanTag = buildSmartCharacterTag(db, cleanName, tag, id);
    const savedAvatarUrl = await persistAvatarIfDataUrl(avatar_url, cleanName);

    const historyList = Array.isArray(avatar_history)
      ? avatar_history.filter((u: any) => typeof u === 'string' && u.length > 0)
      : [];
    if (savedAvatarUrl && !historyList.includes(savedAvatarUrl)) {
      historyList.unshift(savedAvatarUrl);
    }

    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO ai_characters (
        id, user_id, name, tag, gender_or_type, appearance, default_outfit,
        art_style, avatar_url, avatar_thumb, avatar_history_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        user_id = excluded.user_id,
        name = excluded.name,
        tag = excluded.tag,
        gender_or_type = excluded.gender_or_type,
        appearance = excluded.appearance,
        default_outfit = excluded.default_outfit,
        art_style = excluded.art_style,
        avatar_url = excluded.avatar_url,
        avatar_thumb = excluded.avatar_thumb,
        avatar_history_json = excluded.avatar_history_json,
        updated_at = excluded.updated_at
    `).run(
      id,
      effectiveUserId,
      cleanName,
      cleanTag,
      String(gender_or_type || 'Female').trim(),
      appearance.trim(),
      String(default_outfit || '').trim(),
      art_style || 'photorealistic',
      savedAvatarUrl,
      String(avatar_thumb || '').trim(),
      JSON.stringify(historyList.slice(0, 12)),
      now,
      now
    );

    const created = db.prepare('SELECT * FROM ai_characters WHERE id = ?').get(id);
    return res.json({ success: true, character: formatCharacterRow(created) });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to create character' });
  }
});

// PUT /api/ai/characters/:id: Update (or upsert if synced from client) character
apiRouter.put('/ai/characters/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    let jwtUserId: string | null = null;
    if (token) {
      try {
        const decoded: any = jwt.verify(token, JWT_SECRET);
        if (decoded?.id) jwtUserId = decoded.id;
      } catch {}
    }

    const {
      userId: bodyUserId,
      name,
      tag,
      gender_or_type,
      appearance,
      default_outfit,
      art_style,
      avatar_url,
      avatar_thumb,
      avatar_history,
    } = req.body || {};

    const db = getDB();
    const existing = db.prepare('SELECT * FROM ai_characters WHERE id = ?').get(id) as any;

    const cleanName = name ? String(name).trim() : (existing?.name || 'Custom Character');
    const cleanTag = tag
      ? buildSmartCharacterTag(db, cleanName, tag, id)
      : (existing?.tag || buildSmartCharacterTag(db, cleanName, undefined, id));
    const rawAvatar = avatar_url !== undefined ? String(avatar_url).trim() : (existing?.avatar_url || '');
    const savedAvatarUrl = await persistAvatarIfDataUrl(rawAvatar, cleanName);

    let historyList: string[] = [];
    if (Array.isArray(avatar_history)) {
      historyList = avatar_history.filter((u: any) => typeof u === 'string' && u.length > 0);
    } else if (existing?.avatar_history_json) {
      try {
        const parsed = JSON.parse(existing.avatar_history_json);
        if (Array.isArray(parsed)) historyList = parsed;
      } catch {}
    }
    if (savedAvatarUrl && !historyList.includes(savedAvatarUrl)) {
      historyList.unshift(savedAvatarUrl);
    }

    const now = new Date().toISOString();
    const effectiveUserId = existing?.user_id || jwtUserId || (typeof bodyUserId === 'string' && bodyUserId.trim() ? bodyUserId.trim() : 'guest');

    if (existing) {
      db.prepare(`
        UPDATE ai_characters SET
          name = ?,
          tag = ?,
          gender_or_type = ?,
          appearance = ?,
          default_outfit = ?,
          art_style = ?,
          avatar_url = ?,
          avatar_thumb = ?,
          avatar_history_json = ?,
          updated_at = ?
        WHERE id = ?
      `).run(
        cleanName,
        cleanTag,
        gender_or_type !== undefined ? String(gender_or_type).trim() : existing.gender_or_type,
        appearance !== undefined ? String(appearance).trim() : existing.appearance,
        default_outfit !== undefined ? String(default_outfit).trim() : existing.default_outfit,
        art_style !== undefined ? art_style : existing.art_style,
        savedAvatarUrl,
        avatar_thumb !== undefined ? String(avatar_thumb).trim() : (existing.avatar_thumb || ''),
        JSON.stringify(historyList.slice(0, 12)),
        now,
        id
      );
    } else {
      db.prepare(`
        INSERT INTO ai_characters (
          id, user_id, name, tag, gender_or_type, appearance, default_outfit,
          art_style, avatar_url, avatar_thumb, avatar_history_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        effectiveUserId,
        cleanName,
        cleanTag,
        String(gender_or_type || 'Female').trim(),
        String(appearance || '').trim(),
        String(default_outfit || '').trim(),
        art_style || 'photorealistic',
        savedAvatarUrl,
        String(avatar_thumb || '').trim(),
        JSON.stringify(historyList.slice(0, 12)),
        now,
        now
      );
    }

    const updated = db.prepare('SELECT * FROM ai_characters WHERE id = ?').get(id);
    return res.json({ success: true, character: formatCharacterRow(updated) });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to update character' });
  }
});

// DELETE /api/ai/characters/:id: Delete character permanently
apiRouter.delete('/ai/characters/:id', (req, res) => {
  try {
    const { id } = req.params;
    const db = getDB();
    recordDeletedCharacterId(db, id);
    db.prepare('DELETE FROM ai_characters WHERE id = ?').run(id);
    return res.json({ success: true, id });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to delete character' });
  }
});

// POST /api/ai/characters/generate-portrait: Generate fresh 1:1 portrait OR iteratively refine current portrait
apiRouter.post('/ai/characters/generate-portrait', async (req, res) => {
  try {
    const {
      name,
      gender_or_type = 'character',
      appearance,
      default_outfit = '',
      art_style = 'photorealistic',
      sourceAvatarUrl,
      sourceAvatarThumb,
      refinementPrompt,
      customApiKey,
    } = req.body || {};

    if ((!appearance || !String(appearance).trim()) && (!refinementPrompt || !String(refinementPrompt).trim())) {
      return res.status(400).json({ error: 'Appearance description or refinement note is required to generate portrait' });
    }

    const apiKey = customApiKey || process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(400).json({
        error: 'Gemini API key is not configured. Please set GEMINI_API_KEY or provide your custom key.',
      });
    }

    const ai = await getGeminiClient(apiKey);

    let styleSuffix = ', authentic full-frame 85mm f/1.8 optical portrait photography, natural skin pores and subtle subsurface scattering, fine individual hair strands, realistic iris catchlights, soft natural key lighting, avoid airbrushed waxy skin or plastic CGI sheen';
    if (art_style === 'cyberpunk') {
      styleSuffix = ', realistic cinematic cyberpunk portrait, 85mm f/1.8 lens, wet neon rim lighting, authentic skin micro-texture, natural eye catchlights';
    } else if (art_style === 'anime') {
      styleSuffix = ', refined anime character portrait, clean expressive linework, luminous iris detail, natural cel shading';
    } else if (art_style === 'synthwave') {
      styleSuffix = ', 80s analog portrait photography, soft magenta-amber rim lighting, authentic skin texture, filmic dynamic range';
    } else if (art_style === 'octane_3d') {
      styleSuffix = ', physically based 3D character render with natural subsurface skin scattering, fine pore micro-displacement, realistic hair groom, soft studio rim light';
    } else if (art_style === 'oled') {
      styleSuffix = ', pure pitch black studio backdrop (#000000), crisp directional key light, natural skin and fabric texture';
    }

    const outfitNote = default_outfit && String(default_outfit).trim()
      ? ` Wearing: ${String(default_outfit).trim()}.`
      : '';

    const isRefining = Boolean(refinementPrompt && String(refinementPrompt).trim() && (sourceAvatarUrl || sourceAvatarThumb));
    const refPart = isRefining
      ? await loadReferenceImagePart(sourceAvatarUrl, sourceAvatarThumb)
      : null;

    let parts: any[] = [];
    if (refPart && refinementPrompt && String(refinementPrompt).trim()) {
      const tweakPrompt = `Refine and update this exact character portrait of ${name || 'the character'} (${gender_or_type}). Keep the same person's core facial identity, camera angle, authentic skin texture, and lighting continuity unless explicitly changed below. Apply these exact requested changes: ${String(refinementPrompt).trim()}. Full updated character appearance: ${String(appearance || '').trim()}.${outfitNote} 1:1 square close-up bust portrait, natural optical focus, zero watermarks, zero text${styleSuffix}`;
      parts = [refPart, { text: tweakPrompt }];
    } else {
      const extraRefine = refinementPrompt && String(refinementPrompt).trim() ? ` Additional details: ${String(refinementPrompt).trim()}.` : '';
      const portraitPrompt = `Lifelike 1:1 square close-up character portrait headshot of ${name || 'recurring character'}, ${gender_or_type}: ${String(appearance || '').trim()}.${outfitNote}${extraRefine} Natural studio lighting, authentic facial bone structure, realistic eyes with crisp iris catchlights, soft shallow depth-of-field background, zero watermarks, zero text${styleSuffix}`;
      parts = [{ text: portraitPrompt }];
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-image',
      contents: {
        parts,
      },
      config: {
        imageConfig: {
          aspectRatio: '1:1',
        },
      },
    });

    let imageBuffer: Buffer | null = null;
    let mimeType = 'image/jpeg';
    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        mimeType = part.inlineData.mimeType || 'image/jpeg';
        imageBuffer = Buffer.from(part.inlineData.data, 'base64');
        break;
      }
    }

    if (!imageBuffer || imageBuffer.length === 0) {
      throw new Error('AI model did not return image data for character portrait.');
    }

    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const safeSlug = (name || 'character').toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 20);
    const filename = `char_${safeSlug}_${Date.now()}.${ext}`;
    const saved = await saveWallpaperBuffer(imageBuffer, filename);
    const inlinePreview = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;

    return res.json({
      success: true,
      avatar_url: saved.url,
      thumbnail_url: saved.thumbnailUrl,
      preview_data_url: inlinePreview,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to generate character portrait' });
  }
});


// ========================================================
// 13. PAY-AS-YOU-GO AI CREDITS & CHECKOUT API
// ========================================================

function getCleanStripeKey(): string {
  const raw = process.env.STRIPE_SECRET_KEY || '';
  const trimmed = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (
    trimmed &&
    !trimmed.includes('placeholder') &&
    (trimmed.startsWith('sk_') || trimmed.startsWith('rk_'))
  ) {
    return trimmed;
  }
  return '';
}

function getCleanStripePubKey(): string {
  const raw = process.env.STRIPE_PUBLISHABLE_KEY || process.env.VITE_STRIPE_PUBLISHABLE_KEY || '';
  const trimmed = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (
    trimmed &&
    !trimmed.includes('placeholder') &&
    trimmed.startsWith('pk_')
  ) {
    return trimmed;
  }
  return '';
}

function resolveUser(req: express.Request): { id: string; email?: string; name?: string; role?: string } | null {
  // 1. Try Authorization header
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any;
      if (decoded && decoded.id) {
        return {
          id: decoded.id,
          email: decoded.email,
          name: decoded.name,
          role: decoded.role,
        };
      }
    } catch {}
  }

  // 2. Fallback to userId or email in request body or query
  const body = req.body || {};
  const query = req.query || {};
  const userId = body.userId || (query.userId as string);
  const userEmail = body.userEmail || body.email || (query.userEmail as string);

  if (userId || userEmail) {
    try {
      const db = getDB();
      let row: any = null;
      if (userId) {
        row = db.prepare('SELECT id, email, name, role FROM users WHERE id = ?').get(userId) as any;
      }
      if (!row && userEmail) {
        row = db.prepare('SELECT id, email, name, role FROM users WHERE LOWER(email) = LOWER(?)').get(String(userEmail).trim()) as any;
      }
      if (row) {
        return {
          id: row.id,
          email: row.email,
          name: row.name,
          role: row.role,
        };
      }
    } catch {}
  }

  return null;
}

// GET /api/payments/packs: List available AI credit packs
apiRouter.get('/payments/packs', (_req, res) => {
  const stripeKey = getCleanStripeKey();
  const isStripeConfigured = Boolean(stripeKey);
  return res.json({
    success: true,
    packs: AI_CREDIT_PACKS,
    isStripeConfigured,
    stripePublishableKey: getCleanStripePubKey(),
  });
});

// POST /api/payments/create-checkout-session: Create Stripe checkout session
apiRouter.post('/payments/create-checkout-session', async (req, res) => {
  try {
    const user = resolveUser(req);
    if (!user || !user.id) {
      return res.status(401).json({ error: 'You must be signed in to purchase AI credits.' });
    }

    const { packId } = req.body || {};
    const pack = AI_CREDIT_PACKS.find((p) => p.id === packId);
    if (!pack) {
      return res.status(400).json({ error: 'Invalid credit pack selected.' });
    }

    const stripeKey = getCleanStripeKey();
    if (!stripeKey) {
      return res.json({
        success: false,
        testMode: true,
        message: 'Stripe is currently in Sandbox/Demo mode. You can test instant credit purchases with the Test Checkout button.',
        pack,
      });
    }

    // Force https:// on production/remote domains (Stripe rejects http:// on non-localhost URLs)
    let host = req.get('host') || 'localhost:3000';
    let protocol = req.protocol;
    if (host.includes('mydesktop.club') || (!host.includes('localhost') && !host.includes('127.0.0.1'))) {
      protocol = 'https';
    }
    const origin = req.headers.origin || `${protocol}://${host}`;

    const session = await createStripeCheckoutSessionDirect(stripeKey, {
      pack,
      user,
      origin,
    });

    return res.json({
      success: true,
      url: session.url,
      sessionId: session.id,
    });
  } catch (err: any) {
    console.error('Stripe checkout error:', err);
    return res.status(500).json({ error: err.message || 'Failed to initialize payment checkout.' });
  }
});

// POST /api/payments/demo-checkout: Instant test/sandbox purchase for immediate testing
apiRouter.post('/payments/demo-checkout', (req, res) => {
  try {
    const user = resolveUser(req);
    if (!user || !user.id) {
      return res.status(401).json({ error: 'Please sign in to test credit purchases.' });
    }

    const { packId } = req.body || {};
    const pack = AI_CREDIT_PACKS.find((p) => p.id === packId);
    if (!pack) {
      return res.status(400).json({ error: 'Invalid credit pack selected.' });
    }

    const db = getDB();
    db.prepare('UPDATE users SET ai_credits = ai_credits + ? WHERE id = ?').run(pack.credits, user.id);

    const transId = `ctx-demo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    db.prepare(`
      INSERT INTO credit_transactions (id, user_id, amount, type, description, stripe_session_id, created_at)
      VALUES (?, ?, ?, 'purchase', ?, 'demo_sandbox_test', ?)
    `).run(transId, user.id, pack.credits, `Purchased ${pack.name} (+${pack.credits} Credits - Instant Demo)`, new Date().toISOString());

    const updatedUser = db.prepare('SELECT ai_credits FROM users WHERE id = ?').get(user.id) as any;
    const newBalance = Number(updatedUser?.ai_credits) || 0;

    return res.json({
      success: true,
      creditsAdded: pack.credits,
      newBalance,
      packName: pack.name,
      message: `Successfully added ${pack.credits} AI credits to your account!`,
    });
  } catch (err: any) {
    console.error('Demo checkout error:', err);
    return res.status(500).json({ error: err.message || 'Failed to complete demo purchase.' });
  }
});

// GET /api/payments/verify-session: Verify completed Stripe session and credit user account
apiRouter.get('/payments/verify-session', async (req, res) => {
  try {
    const { sessionId } = req.query;
    if (!sessionId || typeof sessionId !== 'string') {
      return res.status(400).json({ error: 'Session ID is required' });
    }

    const stripeKey = getCleanStripeKey();
    if (!stripeKey) {
      return res.status(400).json({ error: 'Stripe is not configured' });
    }

    const session = await retrieveStripeSessionDirect(stripeKey, sessionId);
    const resolvedUser = resolveUser(req);
    const targetUserId = resolvedUser?.id || session.metadata?.userId || session.client_reference_id;

    if (!targetUserId) {
      return res.status(401).json({ error: 'User could not be identified for this payment session' });
    }

    const db = getDB();
    const alreadyProcessed = db.prepare('SELECT id FROM credit_transactions WHERE stripe_session_id = ?').get(sessionId);
    if (alreadyProcessed) {
      const uRow = db.prepare('SELECT ai_credits FROM users WHERE id = ?').get(targetUserId) as any;
      return res.json({
        success: true,
        alreadyProcessed: true,
        newBalance: Number(uRow?.ai_credits) || 0,
      });
    }

    if (session.payment_status === 'paid') {
      const creditsToAdd = Number(session.metadata?.credits) || 25;
      const packId = session.metadata?.packId || 'pack_starter';
      const pack = AI_CREDIT_PACKS.find((p) => p.id === packId);

      db.prepare('UPDATE users SET ai_credits = ai_credits + ? WHERE id = ?').run(creditsToAdd, targetUserId);

      const transId = `ctx-stripe-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      db.prepare(`
        INSERT INTO credit_transactions (id, user_id, amount, type, description, stripe_session_id, created_at)
        VALUES (?, ?, ?, 'purchase', ?, ?, ?)
      `).run(
        transId,
        targetUserId,
        creditsToAdd,
        `Purchased ${pack?.name || 'Credit Pack'} (+${creditsToAdd} Credits)`,
        sessionId,
        new Date().toISOString()
      );

      const uRow = db.prepare('SELECT ai_credits FROM users WHERE id = ?').get(targetUserId) as any;
      return res.json({
        success: true,
        creditsAdded: creditsToAdd,
        newBalance: Number(uRow?.ai_credits) || 0,
      });
    }

    return res.status(400).json({ error: 'Payment has not been completed.' });
  } catch (err: any) {
    console.error('Verify session error:', err);
    return res.status(500).json({ error: err.message || 'Failed to verify session' });
  }
});

// GET /api/user/credits: Fetch current user's balance and transaction history
apiRouter.get('/user/credits', (req, res) => {
  try {
    const user = resolveUser(req);
    if (!user || !user.id) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const db = getDB();
    const uRow = db.prepare('SELECT ai_credits FROM users WHERE id = ?').get(user.id) as any;
    const transactions = db.prepare('SELECT * FROM credit_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 30').all(user.id);

    return res.json({
      success: true,
      credits: Number(uRow?.ai_credits) || 0,
      transactions,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to fetch credits' });
  }
});

// POST /api/admin/users/:id/credits: Admin credit grant or adjustment
apiRouter.post('/admin/users/:id/credits', authenticateToken, (req, res) => {
  try {
    const adminUser = (req as any).user;
    if (adminUser?.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { id } = req.params;
    const { amount = 0, note = 'Admin credit adjustment' } = req.body;
    const creditDelta = Number(amount);

    if (isNaN(creditDelta) || creditDelta === 0) {
      return res.status(400).json({ error: 'Valid non-zero amount required' });
    }

    const db = getDB();
    const targetUser = db.prepare('SELECT id, name, ai_credits FROM users WHERE id = ?').get(id) as any;
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    db.prepare('UPDATE users SET ai_credits = MAX(0, ai_credits + ?) WHERE id = ?').run(creditDelta, id);

    const transId = `ctx-adm-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    db.prepare(`
      INSERT INTO credit_transactions (id, user_id, amount, type, description, created_at)
      VALUES (?, ?, ?, 'admin_gift', ?, ?)
    `).run(
      transId,
      id,
      creditDelta,
      `${note} (by @${adminUser.name || 'Admin'})`,
      new Date().toISOString()
    );

    const updated = db.prepare('SELECT ai_credits FROM users WHERE id = ?').get(id) as any;
    return res.json({
      success: true,
      newCredits: Number(updated?.ai_credits) || 0,
      message: `Adjusted credits for ${targetUser.name} by ${creditDelta > 0 ? '+' : ''}${creditDelta}`,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to adjust credits' });
  }
});

// ========================================================
// 16. INDEXNOW INSTANT SEARCH ENGINE PING API
// ========================================================

apiRouter.get('/admin/indexnow/status', requireAdmin, (_req, res) => {
  try {
    const db = getDB();
    const key = getOrCreateIndexNowKey(db);
    const keyLocation = getIndexNowKeyLocation(key);
    const lastSync = getLastIndexNowStatus(db);
    const totalCanonicalUrls = collectAllCanonicalSiteUrls(db).length;

    return res.json({
      success: true,
      key,
      keyLocation,
      autoPingEnabled: true,
      totalCanonicalUrls,
      lastSync,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to read IndexNow status' });
  }
});

apiRouter.post('/admin/indexnow/submit', requireAdmin, async (req, res) => {
  try {
    const db = getDB();
    const requestedUrls = Array.isArray(req.body?.urls) ? req.body.urls.map(String) : null;
    const urlsToSubmit = requestedUrls && requestedUrls.length > 0
      ? requestedUrls
      : collectAllCanonicalSiteUrls(db);

    const key = getOrCreateIndexNowKey(db);
    const keyLocation = getIndexNowKeyLocation(key);
    const syncResult = await submitToIndexNow(db, urlsToSubmit, {
      reason: requestedUrls ? 'admin_targeted_ping' : 'admin_full_sitemap_ping',
      force: true,
    });

    return res.status(syncResult.ok ? 200 : 502).json({
      success: syncResult.ok,
      key,
      keyLocation,
      ...syncResult,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to submit URLs to IndexNow' });
  }
});

// ========================================================
// 17. LIVE ANALYTICS & TELEMETRY API
// ========================================================

apiRouter.post('/analytics/event', (req, res) => {
  try {
    const body = req.body || {};
    const eventType = String(body.eventType || '').trim();
    if (!ALLOWED_CLIENT_EVENTS.has(eventType)) {
      return res.status(400).json({ error: 'Unsupported eventType' });
    }

    const reqPath = typeof body.path === 'string' ? body.path.trim() : null;
    if (reqPath && (reqPath.startsWith('/api/') || reqPath.startsWith('/uploads/') || reqPath.startsWith('/assets/'))) {
      return res.json({ success: true, ignored: true });
    }

    const db = getDB();
    const userId = getOptionalUserIdFromReq(req);

    recordAnalyticsEvent(db, req, {
      eventType,
      targetId: typeof body.targetId === 'string' ? body.targetId : null,
      targetLabel: typeof body.targetLabel === 'string' ? body.targetLabel : null,
      meta: body.meta && typeof body.meta === 'object' ? body.meta : null,
      path: reqPath,
      referrer: typeof body.referrer === 'string' ? body.referrer : null,
      sessionId: typeof body.sessionId === 'string' ? body.sessionId : null,
      userId,
    });

    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to record analytics event' });
  }
});

apiRouter.get('/admin/analytics', requireAdmin, (req, res) => {
  try {
    const rawRange = String(req.query.range || '30d').toLowerCase();
    const validRanges: AnalyticsRange[] = ['24h', '7d', '30d', '90d', 'all'];
    const range: AnalyticsRange = (validRanges.includes(rawRange as AnalyticsRange) ? rawRange : '30d') as AnalyticsRange;
    const includeBots = req.query.includeBots === 'true' || req.query.includeBots === '1';

    const db = getDB();
    const analytics = queryAdminAnalytics(db, { range, includeBots });
    return res.json({ success: true, analytics });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to query analytics' });
  }
});

apiRouter.post('/admin/analytics/prune', requireAdmin, (req, res) => {
  try {
    const days = Math.max(7, Math.min(3650, Number(req.body?.days) || 90));
    const cutoffIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    const db = getDB();
    const info = db.prepare('DELETE FROM analytics_events WHERE created_at < ?').run(cutoffIso);
    return res.json({
      success: true,
      deletedCount: Number(info.changes) || 0,
      cutoffIso,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to prune analytics logs' });
  }
});

