import dns from 'dns';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import type { Request } from 'express';

// Curated blocklist of disposable / burner / temporary email domains
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com',
  '10minutemail.net',
  '10minutemail.org',
  '10minemail.com',
  '20minutemail.com',
  '33mail.com',
  'anonaddy.com',
  'anonbox.net',
  'binkmail.com',
  'bobmail.info',
  'burnermail.io',
  'chammy.info',
  'crazymailing.com',
  'curryworld.de',
  'deadaddress.com',
  'despammed.com',
  'discard.email',
  'discardmail.com',
  'discardmail.de',
  'disposable.email',
  'disposableaddress.com',
  'disposableemailaddresses.com',
  'dispostable.com',
  'dodgeit.com',
  'dodgit.com',
  'donemail.ru',
  'dontreg.com',
  'dropmail.me',
  'duck.com', // wait: DuckDuckGo Email Protection forwards to real inboxes; keep duck.com allowed!
  'e4ward.com',
  'email60.com',
  'emailfake.com',
  'emailias.com',
  'emailondeck.com',
  'emailtemporanea.com',
  'emailtemporario.com.br',
  'emailthe.net',
  'emailtmp.com',
  'etempmail.com',
  'fakeinbox.com',
  'fakemail.net',
  'fakemailgenerator.com',
  'fastacura.com',
  'filzmail.com',
  'fukaru.com',
  'gishpuppy.com',
  'getairmail.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'harakirimail.com',
  'hide.biz.st',
  'hatespam.org',
  'hulapla.de',
  'incognitomail.com',
  'incognitomail.org',
  'inboxalias.com',
  'inboxbear.com',
  'inboxclean.com',
  'instant-mail.de',
  'jetable.org',
  'kasmail.com',
  'koszmail.pl',
  'kurzepost.de',
  'lhsdv.com',
  'lifebyfood.com',
  'lookugly.com',
  'lopl.co.cc',
  'lortemail.dk',
  'luxusmail.org',
  'mail-temp.com',
  'mail.tm',
  'mail.gw',
  'mail4trash.com',
  'mailcatch.com',
  'maildrop.cc',
  'mailexpire.com',
  'mailforspam.com',
  'mailfreeonline.com',
  'mailin8r.com',
  'mailinater.com',
  'mailinator.com',
  'mailinator.net',
  'mailinator.org',
  'mailinator2.com',
  'mailismagic.com',
  'mailmate.com',
  'mailmoat.com',
  'mailna.co',
  'mailnesia.com',
  'mailnull.com',
  'mailorg.org',
  'mailpick.biz',
  'mailproxsy.com',
  'mailquack.com',
  'mailscrap.com',
  'mailshell.com',
  'mailsiphon.com',
  'mailslite.com',
  'mailtemp.info',
  'mailtothis.com',
  'mailzilla.com',
  'mbx.cc',
  'mega.zik.dj',
  'meltmail.com',
  'messagebeamer.de',
  'mintemail.com',
  'mjukglass.nu',
  'moakt.cc',
  'moakt.co',
  'moakt.com',
  'mohmal.com',
  'mohmal.im',
  'mohmal.in',
  'mt2009.com',
  'mt2014.com',
  'my10minutemail.com',
  'mytemp.email',
  'mytrashmail.com',
  'nepwk.com',
  'nervmich.net',
  'nervtmich.net',
  'netmails.net',
  'netzidiot.de',
  'neverbox.com',
  'no-spam.ws',
  'nobulk.com',
  'noclickemail.com',
  'nogmailspam.info',
  'nomail.xl.cx',
  'nomail2me.com',
  'nospam.ze.tc',
  'nospam4.us',
  'nospamfor.us',
  'nowmymail.com',
  'objectmail.com',
  'obobbo.com',
  'oneoffemail.com',
  'onewaymail.com',
  'opayq.com',
  'ordinaryamerican.net',
  'owlpic.com',
  'pookmail.com',
  'privacy.net',
  'proxymail.eu',
  'punkass.com',
  'putthisinyourspamdatabase.com',
  'quickinbox.com',
  'rcpt.at',
  'recode.me',
  'recursor.net',
  'regbypass.com',
  'rmqkr.net',
  'rppkn.com',
  'rtrtr.com',
  'safe-mail.net',
  'safetymail.info',
  'safetypost.de',
  'sandelf.de',
  'saynotospams.com',
  'selfdestructingmail.com',
  'sendspamhere.com',
  'sharklasers.com',
  'shiftmail.com',
  'shitmail.me',
  'shortmail.net',
  'sibmail.com',
  'skeefmail.com',
  'slaskpost.se',
  'slopsbox.com',
  'smellfear.com',
  'snakemail.com',
  'sneakemail.com',
  'snkmail.com',
  'sofimail.com',
  'sofort-mail.de',
  'sogetthis.com',
  'soodonims.com',
  'spam4.me',
  'spamavert.com',
  'spambob.net',
  'spambog.com',
  'spambog.de',
  'spambog.ru',
  'spambox.info',
  'spambox.us',
  'spamcero.com',
  'spamcon.org',
  'spamcorptastic.com',
  'spamcowboy.com',
  'spamday.com',
  'spamex.com',
  'spamfree24.com',
  'spamfree24.de',
  'spamfree24.org',
  'spamgourmet.com',
  'spamherelots.com',
  'spamhereplease.com',
  'spamhole.com',
  'spamify.com',
  'spaminator.de',
  'spamkill.info',
  'spaml.com',
  'spaml.de',
  'spammotel.com',
  'spamobox.com',
  'spamspot.com',
  'spamthis.co.uk',
  'spamthisplease.com',
  'spamtrail.com',
  'speed.1s.fr',
  'supergreatmail.com',
  'supermailer.jp',
  'suremail.info',
  'teewars.org',
  'teleworm.com',
  'teleworm.us',
  'temp-mail.com',
  'temp-mail.de',
  'temp-mail.io',
  'temp-mail.org',
  'temp-mail.ru',
  'tempail.com',
  'tempalias.com',
  'tempe-mail.com',
  'tempemail.biz',
  'tempemail.co.za',
  'tempemail.com',
  'tempemail.net',
  'tempinbox.co.uk',
  'tempinbox.com',
  'tempmail.co',
  'tempmail.com',
  'tempmail.de',
  'tempmail.eu',
  'tempmail.it',
  'tempmail.net',
  'tempmail.org',
  'tempmail2.com',
  'tempmailer.com',
  'tempmailo.com',
  'tempr.email',
  'tempsky.com',
  'tempthe.net',
  'thankyou2010.com',
  'thisisnotmyrealemail.com',
  'throwawayemailaddress.com',
  'throwawaymail.com',
  'tilien.com',
  'tmail.ws',
  'tmailinator.com',
  'tmailor.com',
  'tradermail.info',
  'trash-amil.com',
  'trash-mail.at',
  'trash-mail.com',
  'trash-mail.de',
  'trash2009.com',
  'trashdevil.com',
  'trashemail.de',
  'trashmail.at',
  'trashmail.com',
  'trashmail.de',
  'trashmail.me',
  'trashmail.net',
  'trashmail.org',
  'trashmailer.com',
  'trashymail.com',
  'turual.com',
  'twinmail.de',
  'tyldd.com',
  'uggsrock.com',
  'upliftnow.com',
  'uplipht.com',
  'venompen.com',
  'veryrealemail.com',
  'viditag.com',
  'viewcastmedia.com',
  'viewcastmedia.net',
  'wegwerfmail.de',
  'wegwerfmail.net',
  'wegwerfmail.org',
  'wh4f.org',
  'whyspam.me',
  'willselfdestruct.com',
  'winemaven.info',
  'wronghead.com',
  'wuzup.net',
  'wuzupmail.net',
  'xagloo.com',
  'xemaps.com',
  'xents.com',
  'xmaily.com',
  'xoxy.net',
  'yep.it',
  'yogamaven.com',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'yourdomain.com',
  'ypmail.webarnak.fr.eu.org',
  'yuurok.com',
  'zehnminuten.de',
  'zehnminutenmail.de',
  'zippymail.info',
  'zoemail.org',
]);

// Remove duck.com from disposable list because DuckDuckGo Email Protection forwards to real user inboxes
DISPOSABLE_EMAIL_DOMAINS.delete('duck.com');

// Common accidental domain typos -> helpful correction message
const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'yahho.com': 'yahoo.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmaill.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'outlook.co': 'outlook.com',
  'iclod.com': 'icloud.com',
  'icoud.com': 'icloud.com',
  'icloud.co': 'icloud.com',
  'protonmial.com': 'protonmail.com',
  'protonmal.com': 'protonmail.com',
};

export function getClientIp(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.socket?.remoteAddress || 'unknown';
}

/**
 * Normalizes email addresses to prevent trivial `+alias` / Gmail-dot quota farming
 * during duplicate registration checks while preserving the user's preferred address.
 */
export function normalizeCanonicalEmail(email: string): string {
  const lower = String(email || '').trim().toLowerCase();
  const atIdx = lower.lastIndexOf('@');
  if (atIdx <= 0) return lower;
  let local = lower.slice(0, atIdx);
  let domain = lower.slice(atIdx + 1);

  if (domain === 'googlemail.com') domain = 'gmail.com';

  // Strip +subaddress for duplicate checking on common providers
  const plusIdx = local.indexOf('+');
  if (plusIdx > 0) {
    local = local.slice(0, plusIdx);
  }

  // Gmail ignores dots in the local part
  if (domain === 'gmail.com') {
    local = local.replace(/\./g, '');
  }

  return `${local}@${domain}`;
}

export function isDisposableDomain(domain: string): boolean {
  const clean = domain.toLowerCase().trim();
  if (!clean) return true;
  if (DISPOSABLE_EMAIL_DOMAINS.has(clean)) return true;

  // Match subdomains of disposable providers (e.g., sub.yopmail.com)
  const parts = clean.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join('.');
    if (DISPOSABLE_EMAIL_DOMAINS.has(parent)) return true;
  }
  return false;
}

async function verifyDomainHasMx(domain: string, timeoutMs = 3500): Promise<{ valid: boolean; reason?: string }> {
  // Skip DNS lookup for localhost / dev-only hosts
  if (domain === 'localhost' || domain.endsWith('.local')) {
    return { valid: false, reason: 'Local domains cannot receive verification emails.' };
  }

  const lookupPromise = (async () => {
    try {
      const records = await dns.promises.resolveMx(domain);
      if (Array.isArray(records) && records.length > 0) {
        // Null MX (RFC 7505): exchange === '' or '.' explicitly means domain rejects all email
        const hasWorkingMx = records.some((r) => r.exchange && r.exchange.trim() !== '.' && r.exchange.trim() !== '');
        if (!hasWorkingMx) {
          return {
            valid: false,
            reason: `The domain "${domain}" is configured not to accept email. Please use a real email address.`,
          };
        }
        return { valid: true };
      }
      return {
        valid: false,
        reason: `No active mail server (MX) was found for "${domain}". Please check your email address.`,
      };
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN') {
        return {
          valid: false,
          reason: `The domain "${domain}" does not exist or cannot receive emails. Please check for typos.`,
        };
      }
      // On transient DNS timeouts or sandboxed offline networks, fail open so valid users are never blocked
      return { valid: true };
    }
  })();

  const timeoutPromise = new Promise<{ valid: boolean }>((resolve) =>
    setTimeout(() => resolve({ valid: true }), timeoutMs)
  );

  return Promise.race([lookupPromise, timeoutPromise]);
}

export async function validateSignupEmail(email: string): Promise<{ ok: boolean; error?: string; canonicalEmail: string }> {
  const cleanEmail = String(email || '').trim();
  const canonicalEmail = normalizeCanonicalEmail(cleanEmail);

  // Strict RFC-style email format check
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  if (!emailRegex.test(cleanEmail) || cleanEmail.length > 254) {
    return { ok: false, error: 'Please enter a valid email address.', canonicalEmail };
  }

  const domain = cleanEmail.slice(cleanEmail.lastIndexOf('@') + 1).toLowerCase();

  // Catch obvious typos on major email providers
  if (COMMON_DOMAIN_TYPOS[domain]) {
    return {
      ok: false,
      error: `Did you mean @${COMMON_DOMAIN_TYPOS[domain]}? Please double-check your email address.`,
      canonicalEmail,
    };
  }

  // Block disposable / temporary burner email providers
  if (isDisposableDomain(domain)) {
    return {
      ok: false,
      error: 'Disposable or temporary email addresses are not permitted. Please use a permanent personal email address.',
      canonicalEmail,
    };
  }

  // Live DNS MX check to verify the domain can actually receive mail
  const mxCheck = await verifyDomainHasMx(domain);
  if (!mxCheck.valid) {
    return {
      ok: false,
      error: mxCheck.reason || 'Please use a valid email domain that can receive mail.',
      canonicalEmail,
    };
  }

  return { ok: true, canonicalEmail };
}

export function hashVerificationCode(email: string, code: string): string {
  const secret = process.env.JWT_SECRET || 'mydesktop-club-email-otp-secret';
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.trim().toLowerCase()}:${code.trim()}`)
    .digest('hex');
}

export function generateSixDigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export type EmailDeliveryProvider = 'resend' | 'smtp' | null;

export function getEmailDeliveryProvider(): EmailDeliveryProvider {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim()) {
    return 'resend';
  }
  if (
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  ) {
    return 'smtp';
  }
  return null;
}

export async function sendVerificationCodeEmail(params: {
  to: string;
  name: string;
  code: string;
  siteName?: string;
  siteBenefitText?: string;
  fromOverride?: string;
}): Promise<{ sent: boolean; provider: EmailDeliveryProvider; error?: string }> {
  const provider = getEmailDeliveryProvider();
  if (!provider) {
    return { sent: false, provider: null, error: 'No email delivery provider configured.' };
  }

  const brandName = (params.siteName || 'mydesktop.club').replace(/[<>&"]/g, '');
  const benefitLine = (
    params.siteBenefitText ||
    'unlock your 5 free daily AI Studio creations, custom collections, and Clubhouse forums'
  ).replace(/[<>&"]/g, '');
  const rawFrom = (params.fromOverride || process.env.EMAIL_FROM || '').trim();
  const fallbackSenderEmail = process.env.SMTP_USER?.includes('@')
    ? process.env.SMTP_USER.trim()
    : brandName === 'Goshawk OS'
      ? 'noreply@goshawk-os.com'
      : 'noreply@mydesktop.club';
  const fromAddress = rawFrom
    ? rawFrom.includes('@')
      ? rawFrom
      : `${rawFrom.replace(/[<>"]/g, '')} <${fallbackSenderEmail}>`
    : `${brandName} <${fallbackSenderEmail}>`;

  const safeName = (params.name || 'Member').replace(/[<>&"]/g, '');
  const subject = `${params.code} is your ${brandName} verification code`;

  const textBody = [
    `Hi ${safeName},`,
    '',
    `Welcome to ${brandName}! Enter the 6-digit verification code below to confirm your email address and activate your free account:`,
    '',
    `    ${params.code}`,
    '',
    `This code expires in 15 minutes. If you didn't request this, you can safely ignore this email.`,
    '',
    `— The ${brandName} Team`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#070D1B; color:#F5F5F7; padding:32px 16px;">
      <div style="max-width:480px; margin:0 auto; background:#0F172A; border:1px solid rgba(255,255,255,0.12); border-radius:14px; padding:28px;">
        <p style="margin:0 0 6px; font-size:12px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:#409CFF;">
          ${brandName}
        </p>
        <h1 style="margin:0 0 12px; font-size:20px; font-weight:700; color:#FFFFFF;">
          Verify your email address
        </h1>
        <p style="margin:0 0 20px; font-size:14px; line-height:1.55; color:#CBD5E1;">
          Hi ${safeName}, enter this 6-digit code in the sign-up window to confirm your inbox and ${benefitLine}:
        </p>
        <div style="background:#070D1B; border:1px solid rgba(64,156,255,0.35); border-radius:10px; padding:16px; text-align:center; margin-bottom:20px;">
          <span style="font-family:ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size:30px; font-weight:800; letter-spacing:0.25em; color:#FFFFFF;">
            ${params.code}
          </span>
        </div>
        <p style="margin:0; font-size:12px; line-height:1.5; color:#94A3B8;">
          This code expires in 15 minutes. If you did not create an account on ${brandName}, you can safely ignore this message.
        </p>
      </div>
    </div>
  `.trim();

  if (provider === 'resend') {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.to],
          subject,
          html: htmlBody,
          text: textBody,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return {
          sent: false,
          provider: 'resend',
          error: (data as any)?.message || `Resend returned status ${resp.status}`,
        };
      }
      return { sent: true, provider: 'resend' };
    } catch (err: any) {
      return {
        sent: false,
        provider: 'resend',
        error: err?.message || 'Failed to reach Resend email service.',
      };
    }
  }

  // SMTP via Nodemailer (works with iFastNet cPanel mailboxes, Brevo SMTP, Gmail App Passwords, etc.)
  try {
    const rawPort = process.env.SMTP_PORT?.trim();
    const port = rawPort ? Number(rawPort) || 465 : 465;
    const rawSecure = process.env.SMTP_SECURE?.trim().toLowerCase();
    const secure = rawSecure
      ? rawSecure === 'true' || rawSecure === '1' || rawSecure === 'ssl'
      : port === 465;

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER!.trim(),
        pass: process.env.SMTP_PASS!.trim(),
      },
      ...(process.env.SMTP_TLS_REJECT_UNAUTHORIZED === 'false'
        ? { tls: { rejectUnauthorized: false } }
        : {}),
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
    });

    await transporter.sendMail({
      from: fromAddress,
      to: params.to,
      subject,
      text: textBody,
      html: htmlBody,
    });

    return { sent: true, provider: 'smtp' };
  } catch (err: any) {
    console.error('[SMTP Delivery Error]:', err?.message || err);
    return {
      sent: false,
      provider: 'smtp',
      error: err?.message || 'SMTP mail delivery failed.',
    };
  }
}

export async function testEmailDelivery(toEmail: string): Promise<{
  ok: boolean;
  provider: EmailDeliveryProvider;
  error?: string;
}> {
  const provider = getEmailDeliveryProvider();
  if (!provider) {
    return { ok: false, provider: null, error: 'No SMTP or Resend credentials configured.' };
  }

  const testCode = generateSixDigitCode();
  const result = await sendVerificationCodeEmail({
    to: toEmail,
    name: 'Admin Test',
    code: testCode,
  });

  return {
    ok: result.sent,
    provider: result.provider,
    error: result.error,
  };
}

