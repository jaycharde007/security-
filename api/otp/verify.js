const crypto = require('crypto');
const { kvGet, kvDel, setCors, parseBody, verifyChallengeToken } = require('../_db');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const body = parseBody(req);
  const code = String(body.code || '').trim();
  const challengeToken = String(body.challengeToken || '').trim();
  const verified = verifyChallengeToken(challengeToken);
  if (!verified) return res.status(400).json({ ok: false, error: 'OTP challenge expired or invalid.' });

  const stored = await kvGet(`pccoer:otp_send:${verified.challengeId}`);
  const expectedHash = crypto.createHash('sha256').update(`${verified.challengeId}:${verified.phone}:${code}`).digest('hex');

  if (!(stored && String(stored.code) === code) && verified.codeHash !== expectedHash) {
    return res.status(401).json({ ok: false, error: 'Invalid OTP.' });
  }

  await kvDel(`pccoer:otp_send:${verified.challengeId}`);
  return res.json({ ok: true });
};
