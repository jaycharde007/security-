const crypto = require('crypto');
const { kvSet, setCors, parseBody, signChallengeToken } = require('../_db');

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 10) return digits;
  return '';
}

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const body = parseBody(req);
  const phone = normalizePhone(body.phone);
  const userId = String(body.userId || '').trim();
  if (!phone) return res.status(400).json({ ok: false, error: 'Valid 10-digit phone number required.' });

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const exp = Date.now() + 3 * 60 * 1000;
  const challengeId = crypto.randomBytes(10).toString('hex');
  const codeHash = crypto.createHash('sha256').update(`${challengeId}:${phone}:${code}`).digest('hex');
  const challengeToken = signChallengeToken({ challengeId, phone, userId, codeHash, exp });

  await kvSet(`pccoer:otp_send:${challengeId}`, { code, phone, userId, exp }, 190);

  let delivered = false;
  const fast2smsKey = process.env.FAST2SMS_API_KEY || '';
  if (fast2smsKey) {
    try {
      const r = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: { authorization: fast2smsKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ route: 'otp', variables_values: code, numbers: phone })
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.return !== false) delivered = true;
    } catch (_) {}
  }

  if (!delivered) console.log(`[PCCOE&R OTP/SEND] ${userId || 'operator'} (${phone}) => ${code}`);
  return res.json({ ok: true, challengeId, challengeToken, delivered });
};
