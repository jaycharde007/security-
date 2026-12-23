const crypto = require('crypto');
const { getState, kvSet, setCors, parseBody } = require('../_db');

const DEFAULT_USER = 'jaycharde';
const DEFAULT_PASS = process.env.OPERATOR_PASS || 'pccoer2627';
const FALLBACK_PHONE = '9158010579';

function normalizeRegisteredPhone(raw) {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 10) return digits;
  return '';
}

function maskPhone(p) {
  const clean = normalizeRegisteredPhone(p);
  if (clean.length < 4) return '******';
  return 'XXXXXX' + clean.slice(-4);
}

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const body = parseBody(req);
  const userId = String(body.userId || '').trim();
  const password = String(body.password || '').trim();
  const uLow = userId.toLowerCase();

  const state = await getState();
  const guard = (state.guards || []).find(
    (g) => String(g.userId || '').toLowerCase() === uLow && String(g.password || '') === password
  );

  let operator = null;
  if (guard) {
    const regPhone = normalizeRegisteredPhone(guard.phone);
    if (!regPhone) {
      return res.status(403).json({
        ok: false,
        error: 'Guard login blocked: no valid registered mobile number found for this guard. Ask Admin to update it.'
      });
    }
    operator = { name: guard.name, userId: guard.userId, phone: regPhone, role: 'Guard' };
  } else if (uLow === DEFAULT_USER && password === DEFAULT_PASS) {
    operator = { name: DEFAULT_USER, userId: DEFAULT_USER, phone: FALLBACK_PHONE, role: 'Operator' };
  }

  if (!operator) return res.status(401).json({ ok: false, error: 'Invalid User ID or Password.' });

  const targetPhone = operator.phone;
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = Date.now() + 3 * 60 * 1000;
  const challengeId = crypto.randomBytes(12).toString('hex');

  await kvSet(`pccoer:otp:${challengeId}`, { code, phone: targetPhone, operator, expiresAt }, 190);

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
        Body: `Your PCCOE&R Campus Security login OTP is: ${code}`
      });
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params
      });
      if (r.ok) { delivered = true; provider = 'twilio'; }
    } catch (_) {}
  }

  if (!delivered) console.log(`[PCCOE&R SERVER OTP] ${operator.userId} (registered: ${targetPhone}) => ${code}`);

  return res.json({
    ok: true, challengeId, phone: targetPhone, maskedPhone: maskPhone(targetPhone),
    delivered, provider, demoCode: delivered ? undefined : code
  });
};
