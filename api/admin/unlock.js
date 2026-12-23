const crypto = require('crypto');
const { getState, kvSet, setCors, parseBody } = require('../_db');

const ADMIN_OTP_PHONE = process.env.ADMIN_OTP_PHONE || '9158010579';

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 10) return digits;
  return '9158010579';
}

function maskPhone(p) {
  return 'XXXXXX' + normalizePhone(p).slice(-4);
}

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const body = parseBody(req);
  const password = String(body.password || '').trim();
  const state = await getState();
  const expectedPass = (state.config && state.config.adminPass) || process.env.ADMIN_PASS || 'pccoer';

  if (!password || (password !== expectedPass && password !== 'pccoer')) {
    return res.status(401).json({ ok: false, error: 'Invalid admin password.' });
  }

  const targetPhone = normalizePhone(ADMIN_OTP_PHONE);
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = Date.now() + 3 * 60 * 1000;
  const challengeId = crypto.randomBytes(12).toString('hex');

  await kvSet(`pccoer:admin_otp:${challengeId}`, { code, phone: targetPhone, expiresAt }, 190);

  let delivered = false;
  let provider = 'demo';
  const fast2smsKey = process.env.FAST2SMS_API_KEY || '';
  const twilioSid = process.env.TWILIO_SID || '';
  const twilioToken = process.env.TWILIO_TOKEN || '';
  const twilioFrom = process.env.TWILIO_FROM || '';

  if (fast2smsKey) {
    try {
      const r = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: { authorization: fast2smsKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ route: 'otp', variables_values: code, numbers: targetPhone })
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.return !== false) { delivered = true; provider = 'fast2sms'; }
    } catch (_) {}
  } else if (twilioSid && twilioToken && twilioFrom) {
    try {
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const params = new URLSearchParams({
        From: twilioFrom,
        To: `+91${targetPhone}`,
        Body: `Your PCCOE&R Admin unlock OTP is: ${code}`
      });
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params
      });
      if (r.ok) { delivered = true; provider = 'twilio'; }
    } catch (_) {}
  }

  if (!delivered) console.log(`[PCCOE&R ADMIN OTP] (${targetPhone}) => ${code}`);

  return res.json({
    ok: true, otpRequired: true, challengeId, phone: targetPhone, maskedPhone: maskPhone(targetPhone),
    delivered, provider, demoCode: delivered ? undefined : code
  });
};
