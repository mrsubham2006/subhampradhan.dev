const {
  getClientIp,
  isSameOriginOrMissing,
  createRateLimiter,
  applySecurityAndCors,
  sendJson,
  readJsonBody,
} = require('./assistantCore');

const DEFAULT_CONTACT_EMAIL = 'pradhansubham024@gmail.com';
const DEFAULT_WHATSAPP_NUMBER = '917848049774';
const contactLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 5 });

let cachedMailerKey = '';
let cachedMailer = null;
let nodemailerModule = null;

function getGmailTransporter(gmailUser, gmailAppPass) {
  const pass = gmailAppPass.replace(/\s+/g, '');
  const key = `${gmailUser}:${pass.length}`;
  if (cachedMailer && cachedMailerKey === key) return cachedMailer;
  if (!nodemailerModule) nodemailerModule = require('nodemailer');
  cachedMailer = nodemailerModule.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: gmailUser, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 12_000,
  });
  cachedMailerKey = key;
  return cachedMailer;
}

function cleanSingleLine(val, maxLen) {
  return String(val || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanMultiLine(val, maxLen) {
  return String(val || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen);
}

function buildContactMessageText({ name, mobile, email, designation, reason }) {
  return [
    'Hi Subham! New message from your portfolio:',
    '',
    `Name: ${name}`,
    `Mobile: ${mobile}`,
    `Email: ${email}`,
    `Designation: ${designation}`,
    '',
    `Message:\n${reason}`,
  ].join('\n');
}

function buildContactLinks({ name, mobile, email, designation, reason }) {
  const waText = buildContactMessageText({ name, mobile, email, designation, reason });
  const whatsappUrl = `https://wa.me/${DEFAULT_WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;
  const mailSubject = `Portfolio inquiry from ${name}`;
  const mailBody = buildContactMessageText({ name, mobile, email, designation, reason });
  const recipient = (process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_CONTACT_EMAIL).trim();
  const mailtoUrl = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`;
  return { whatsappUrl, mailtoUrl, waText, mailSubject, mailBody };
}

function escapeEmailHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildCleanEmailHtml({ name, mobile, email, designation, reason }) {
  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;background:#ffffff;">
  <p style="margin:0 0 14px;">You received a new message from your portfolio contact form.</p>
  <p style="margin:0 0 6px;"><strong>Name:</strong> ${escapeEmailHtml(name)}</p>
  <p style="margin:0 0 6px;"><strong>Mobile:</strong> ${escapeEmailHtml(mobile)}</p>
  <p style="margin:0 0 6px;"><strong>Email:</strong> ${escapeEmailHtml(email)}</p>
  <p style="margin:0 0 14px;"><strong>Designation:</strong> ${escapeEmailHtml(designation)}</p>
  <p style="margin:0 0 4px;"><strong>Message:</strong></p>
  <p style="margin:0;white-space:pre-line;">${escapeEmailHtml(reason)}</p>
</body>
</html>`;
}

async function deliverContactEmail({ name, mobile, email, designation, reason, recipient, mailSubject, mailBody, referer }) {
  const htmlBody = buildCleanEmailHtml({ name, mobile, email, designation, reason });

  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailAppPass = (process.env.GMAIL_APP_PASSWORD || '').trim();
  if (gmailUser && gmailAppPass) {
    try {
      const transporter = getGmailTransporter(gmailUser, gmailAppPass);
      await transporter.sendMail({
        from: `Subham Portfolio <${gmailUser}>`,
        to: recipient,
        replyTo: email,
        subject: mailSubject,
        text: mailBody,
        html: htmlBody,
      });
      return { delivered: true, provider: 'gmail', needsActivation: false };
    } catch (err) {
      console.error('[contact gmail smtp error]', err?.message || err);
    }
  }

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const resendFrom = (process.env.RESEND_FROM_EMAIL || 'Subham Portfolio <onboarding@resend.dev>').trim();
  if (resendKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const resendResp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [recipient],
          reply_to: email,
          subject: mailSubject,
          text: mailBody,
          html: htmlBody,
        }),
        signal: controller.signal,
      });
      if (resendResp.ok) {
        return { delivered: true, provider: 'resend', needsActivation: false };
      }
      const errText = await resendResp.text().catch(() => '');
      console.error('[contact resend error]', resendResp.status, errText.slice(0, 200));
    } catch (err) {
      console.error('[contact resend exception]', err?.message || err);
    } finally {
      clearTimeout(timer);
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const fsResp = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(recipient)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: referer,
          Referer: `${referer}/`,
        },
        body: JSON.stringify({
          name,
          mobile,
          email,
          designation,
          message: reason,
          _subject: mailSubject,
          _replyto: email,
          _captcha: 'false',
          _template: 'basic',
        }),
        signal: controller.signal,
      }
    );

    const fsData = await fsResp.json().catch(() => null);
    const fsSuccess = fsResp.ok && (fsData?.success === true || fsData?.success === 'true');
    if (fsSuccess) {
      return { delivered: true, provider: 'formsubmit', needsActivation: false };
    }

    const msg = String(fsData?.message || '').trim();
    const needsActivation = /activat/i.test(msg);
    console.warn('[contact formsubmit non-success]', fsResp.status, msg.slice(0, 200));
    return { delivered: false, provider: null, needsActivation };
  } catch (err) {
    console.error('[contact formsubmit exception]', err?.message || err);
    return { delivered: false, provider: null, needsActivation: false };
  } finally {
    clearTimeout(timer);
  }
}

async function deliverContactWhatsApp(waText) {
  const waNumber = (process.env.CONTACT_WHATSAPP_NUMBER || DEFAULT_WHATSAPP_NUMBER)
    .replace(/\D/g, '')
    .slice(0, 15) || DEFAULT_WHATSAPP_NUMBER;
  const callMeBotKey = (process.env.CALLMEBOT_API_KEY || '').trim();
  const metaPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const metaToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const configured = Boolean(callMeBotKey || (metaPhoneId && metaToken));

  if (callMeBotKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const compactText = waText.slice(0, 900);
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(waNumber)}&text=${encodeURIComponent(compactText)}&apikey=${encodeURIComponent(callMeBotKey)}`;
      const cbResp = await fetch(url, { method: 'GET', signal: controller.signal });
      const cbText = await cbResp.text().catch(() => '');
      if (cbResp.ok && !/error|invalid|blocked/i.test(cbText)) {
        return { delivered: true, provider: 'callmebot', configured: true };
      }
      console.warn('[contact callmebot non-success]', cbResp.status, cbText.slice(0, 160));
    } catch (err) {
      console.error('[contact callmebot exception]', err?.message || err);
    } finally {
      clearTimeout(timer);
    }
  }

  if (metaPhoneId && metaToken) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(metaPhoneId)}/messages`;
      const metaResp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: waNumber,
          type: 'text',
          text: { body: waText.slice(0, 1500) },
        }),
        signal: controller.signal,
      });
      if (metaResp.ok) {
        return { delivered: true, provider: 'meta-cloud', configured: true };
      }
      const errText = await metaResp.text().catch(() => '');
      console.error('[contact meta whatsapp error]', metaResp.status, errText.slice(0, 200));
    } catch (err) {
      console.error('[contact meta whatsapp exception]', err?.message || err);
    } finally {
      clearTimeout(timer);
    }
  }

  return { delivered: false, provider: null, configured };
}

async function handleContact(req, res) {
  applySecurityAndCors(req, res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  if (!isSameOriginOrMissing(req)) {
    return sendJson(res, 403, { error: 'Invalid request origin.', code: 'FORBIDDEN_ORIGIN' });
  }

  const ip = getClientIp(req);
  if (!contactLimiter(ip)) {
    return sendJson(res, 429, {
      error: 'Too many messages sent recently. Please wait a few minutes or message on WhatsApp.',
      code: 'RATE_LIMITED',
    });
  }

  const body = await readJsonBody(req);
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return sendJson(res, 200, {
      ok: true,
      delivered: true,
      emailDelivered: true,
      whatsappDelivered: false,
      provider: 'filtered',
    });
  }

  const name = cleanSingleLine(body.name, 120);
  const mobile = cleanSingleLine(body.mobile, 30);
  const email = cleanSingleLine(body.email, 160);
  const designation = cleanSingleLine(body.designation, 120);
  const reason = cleanMultiLine(body.reason, 2000);

  if (name.length < 2) {
    return sendJson(res, 400, { error: 'Please enter your name (at least 2 characters).' });
  }
  const digitCount = (mobile.match(/\d/g) || []).length;
  if (digitCount < 7 || digitCount > 15) {
    return sendJson(res, 400, { error: 'Please enter a valid mobile number.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { error: 'Please enter a valid email address.' });
  }
  if (designation.length < 2) {
    return sendJson(res, 400, { error: 'Please enter your designation or role.' });
  }
  if (reason.length < 5) {
    return sendJson(res, 400, { error: 'Please share a short message about how we can connect.' });
  }

  const recipient = (process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_CONTACT_EMAIL).trim();
  const { whatsappUrl, mailtoUrl, waText, mailSubject, mailBody } = buildContactLinks({
    name,
    mobile,
    email,
    designation,
    reason,
  });
  const referer =
    (process.env.APP_URL || '').trim() ||
    `https://${String(req.headers?.['x-forwarded-host'] || req.headers?.host || 'localhost').split(',')[0].trim()}`;

  const [emailSettled, waSettled] = await Promise.allSettled([
    deliverContactEmail({
      name,
      mobile,
      email,
      designation,
      reason,
      recipient,
      mailSubject,
      mailBody,
      referer,
    }),
    deliverContactWhatsApp(waText),
  ]);

  const emailResult =
    emailSettled.status === 'fulfilled'
      ? emailSettled.value
      : { delivered: false, provider: null, needsActivation: false };
  const waResult =
    waSettled.status === 'fulfilled'
      ? waSettled.value
      : { delivered: false, provider: null, configured: false };

  const anyDelivered = emailResult.delivered || waResult.delivered;

  if (anyDelivered) {
    return sendJson(res, 200, {
      ok: true,
      delivered: true,
      emailDelivered: emailResult.delivered,
      emailProvider: emailResult.provider,
      whatsappDelivered: waResult.delivered,
      whatsappProvider: waResult.provider,
      whatsappConfigured: waResult.configured,
      needsActivation: emailResult.needsActivation,
      recipient,
      whatsappUrl,
      mailtoUrl,
    });
  }

  return sendJson(res, 502, {
    ok: false,
    delivered: false,
    emailDelivered: false,
    whatsappDelivered: false,
    whatsappConfigured: waResult.configured,
    needsActivation: emailResult.needsActivation,
    error: emailResult.needsActivation
      ? `Email relay needs one-time confirmation in ${recipient}. Please send instantly via WhatsApp or Email below.`
      : 'Unable to reach the email service right now. Please send your message via WhatsApp or Email below.',
    whatsappUrl,
    mailtoUrl,
  });
}

module.exports = { handleContact };
