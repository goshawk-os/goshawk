import express from 'express';
import crypto from 'crypto';
import { requireGoshawkAdmin } from './goshawkAuth';

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicBaseUrl: string;
}

function getR2Config(): R2Config | null {
  const accountId = (process.env.CLOUDFLARE_R2_ACCOUNT_ID || process.env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = (
    process.env.CLOUDFLARE_R2_ACCESS_KEY_ID ||
    process.env.R2_ACCESS_KEY_ID ||
    ''
  ).trim();
  const secretAccessKey = (
    process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY ||
    process.env.R2_SECRET_ACCESS_KEY ||
    ''
  ).trim();
  const bucket = (
    process.env.CLOUDFLARE_R2_BUCKET ||
    process.env.CLOUDFLARE_R2_BUCKET_NAME ||
    process.env.R2_BUCKET ||
    process.env.R2_BUCKET_NAME ||
    'kestrel'
  ).trim();
  const publicBaseUrl = (
    process.env.GOSHAWK_R2_BASE ||
    process.env.R2_PUBLIC_BASE_URL ||
    'https://downloads.goshawk-os.com'
  )
    .trim()
    .replace(/\/+$/, '');

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }
  return { accountId, accessKeyId, secretAccessKey, bucket, publicBaseUrl };
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodePath(key: string): string {
  return key
    .split('/')
    .map((seg) => encodeRfc3986(seg))
    .join('/');
}

function formatAmzDates(date = new Date()): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function deriveSigningKey(secretAccessKey: string, dateStamp: string, region = 'auto'): Buffer {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  return hmacSha256(kService, 'aws4_request');
}

function signR2Request(params: {
  cfg: R2Config;
  method: string;
  key?: string;
  query?: Record<string, string>;
  body?: string;
  contentType?: string;
}): { url: string; headers: Record<string, string> } {
  const { cfg, method, key = '', query = {}, body = '', contentType } = params;
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = key ? `/${encodeRfc3986(cfg.bucket)}/${encodePath(key)}` : `/${encodeRfc3986(cfg.bucket)}`;
  const { amzDate, dateStamp } = formatAmzDates();
  const payloadHash = sha256Hex(body);

  const sortedQueryKeys = Object.keys(query).sort();
  const canonicalQuery = sortedQueryKeys
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(query[k])}`)
    .join('&');

  const headerMap: Record<string, string> = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) {
    headerMap['content-type'] = contentType;
  }

  const signedHeaderKeys = Object.keys(headerMap).sort();
  const canonicalHeaders = signedHeaderKeys.map((k) => `${k}:${headerMap[k]}\n`).join('');
  const signedHeaders = signedHeaderKeys.join(';');

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = deriveSigningKey(cfg.secretAccessKey, dateStamp, 'auto');
  const signature = crypto
    .createHmac('sha256', signingKey)
    .update(stringToSign, 'utf8')
    .digest('hex');

  const authHeader = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const url = `https://${host}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ''}`;

  const outHeaders: Record<string, string> = {
    Authorization: authHeader,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) outHeaders['Content-Type'] = contentType;
  return { url, headers: outHeaders };
}

function createPresignedR2Url(params: {
  cfg: R2Config;
  method: 'PUT' | 'GET';
  key: string;
  expiresSec?: number;
  extraQuery?: Record<string, string>;
}): string {
  const { cfg, method, key, expiresSec = 3600, extraQuery = {} } = params;
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${encodeRfc3986(cfg.bucket)}/${encodePath(key)}`;
  const { amzDate, dateStamp } = formatAmzDates();
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;

  const queryParams: Record<string, string> = {
    ...extraQuery,
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${cfg.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expiresSec),
    'X-Amz-SignedHeaders': 'host',
  };

  const canonicalQuery = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k])}`)
    .join('&');

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = deriveSigningKey(cfg.secretAccessKey, dateStamp, 'auto');
  const signature = crypto
    .createHmac('sha256', signingKey)
    .update(stringToSign, 'utf8')
    .digest('hex');

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

function sanitizeObjectKey(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._/-]/g, '-')
    .slice(0, 240);
}

export const goshawkR2Router = express.Router();

goshawkR2Router.get('/status', requireGoshawkAdmin, (_req, res) => {
  const cfg = getR2Config();
  return res.json({
    configured: Boolean(cfg),
    bucket: cfg?.bucket || null,
    publicBaseUrl: cfg?.publicBaseUrl || 'https://downloads.goshawk-os.com',
  });
});

goshawkR2Router.get('/objects', requireGoshawkAdmin, async (_req, res) => {
  try {
    const cfg = getR2Config();
    if (!cfg) {
      return res.status(400).json({
        error:
          'Cloudflare R2 credentials are not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET in .env.',
      });
    }
    const signed = signR2Request({
      cfg,
      method: 'GET',
      query: { 'list-type': '2', 'max-keys': '100' },
    });
    const r = await fetch(signed.url, { headers: signed.headers });
    const xml = await r.text();
    if (!r.ok) {
      return res.status(502).json({ error: `R2 list failed (HTTP ${r.status}).` });
    }
    const objects: Array<{ key: string; size: number; lastModified: string; publicUrl: string }> = [];
    const blockRe = /<Contents>([\s\S]*?)<\/Contents>/g;
    let m: RegExpExecArray | null;
    while ((m = blockRe.exec(xml)) !== null) {
      const block = m[1];
      const key = (block.match(/<Key>([\s\S]*?)<\/Key>/)?.[1] || '').trim();
      const size = Number(block.match(/<Size>(\d+)<\/Size>/)?.[1] || 0);
      const lastModified = (block.match(/<LastModified>([\s\S]*?)<\/LastModified>/)?.[1] || '').trim();
      if (key) {
        objects.push({
          key,
          size,
          lastModified,
          publicUrl: `${cfg.publicBaseUrl}/${key}`,
        });
      }
    }
    return res.json({ bucket: cfg.bucket, publicBaseUrl: cfg.publicBaseUrl, objects });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Unable to list R2 objects.' });
  }
});

goshawkR2Router.post('/presign-put', requireGoshawkAdmin, (req, res) => {
  const cfg = getR2Config();
  if (!cfg) {
    return res.status(400).json({ error: 'Cloudflare R2 is not configured on this server.' });
  }
  const key = sanitizeObjectKey(req.body?.key || req.body?.filename || '');
  if (!key) {
    return res.status(400).json({ error: 'A valid filename or object key is required.' });
  }
  const uploadUrl = createPresignedR2Url({ cfg, method: 'PUT', key, expiresSec: 3600 });
  return res.json({
    key,
    uploadUrl,
    publicUrl: `${cfg.publicBaseUrl}/${key}`,
  });
});

goshawkR2Router.delete('/objects', requireGoshawkAdmin, async (req, res) => {
  try {
    const cfg = getR2Config();
    if (!cfg) {
      return res.status(400).json({ error: 'Cloudflare R2 is not configured on this server.' });
    }
    const key = sanitizeObjectKey(String(req.query.key || req.body?.key || ''));
    if (!key) {
      return res.status(400).json({ error: 'Object key is required.' });
    }
    const signed = signR2Request({ cfg, method: 'DELETE', key });
    const r = await fetch(signed.url, { method: 'DELETE', headers: signed.headers });
    if (!r.ok && r.status !== 204) {
      return res.status(502).json({ error: `R2 delete failed (HTTP ${r.status}).` });
    }
    return res.json({ success: true, key });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Unable to delete object.' });
  }
});
