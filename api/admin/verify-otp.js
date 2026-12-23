const crypto = require('crypto');
const { kvGet, kvDel, kvSet, setCors, parseBody } = require('../_db');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const body = parseBody(req);
  const challengeId = String(body.challengeId || '').trim();
  const code = String(body.code || '').trim();
  if (!challengeId || !code) return res.status(400).json({ ok: false, error: 'Challenge ID and 6-digit OTP are required.' });

  const record = await kvGet(`pccoer:admin_otp:${challengeId}`);
  if (!record) return res.status(400).json({ ok: false, error: 'Admin OTP expired or invalid.' });
  if (Date.now() > Number(record.expiresAt || 0)) {
    await kvDel(`pccoer:admin_otp:${challengeId}`);
    return res.status(400).json({ ok: false, error: 'Admin OTP expired.' });
  }
  if (code !== String(record.code || '')) return res.status(401).json({ ok: false, error: 'Invalid Admin OTP for 9158010579.' });

  await kvDel(`pccoer:admin_otp:${challengeId}`);
  const adminToken = crypto.randomBytes(24).toString('hex');
  await kvSet(`pccoer:admin_session:${adminToken}`, { phone: record.phone, role: 'Admin', createdAt: Date.now() }, 12 * 60 * 60);

  return res.json({ ok: true, adminToken, phone: record.phone });
};
