# security-
const crypto = require('crypto');

const memoryStore = globalThis.__pccoerMemStore || (globalThis.__pccoerMemStore = new Map());

const DEFAULT_STATE = {
  config: {
    title: 'PCCOE&R Campus Security Command Center',
    maxBikes: 250,
    maxCars: 60,
    adminPass: 'pccoer'
  },
  guards: [
    { name: 'Guard R. Patil (Main Gate)', phone: '9158010579', userId: 'guard.patil', password: 'pccoer2627' },
    { name: 'Guard S. Deshmukh (Parking Gate)', phone: '9158010579', userId: 'guard.deshmukh', password: 'pccoer2627' }
  ],
  members: [
    { id: 'PCCOER-STU-101', name: 'Aarav Kulkarni', role: 'Student', dept: 'Computer Engineering', year: 'TE A', status: 'Active', inside: true, veh: 'Bike', plate: 'MH-14-AB-1234', activeVeh: 'Bike', activePlate: 'MH-14-AB-1234' },
    { id: 'PCCOER-STU-102', name: 'Sneha Pawar', role: 'Student', dept: 'E&TC Engineering', year: 'SE B', status: 'Active', inside: false, veh: 'None', plate: '', activeVeh: 'None', activePlate: '' },
    { id: 'PCCOER-STU-103', name: 'Ananya Deshpande', role: 'Student', dept: 'Information Technology', year: 'TE A', status: 'Active', inside: true, veh: 'Bike', plate: 'MH-14-GH-5512', activeVeh: 'Bike', activePlate: 'MH-14-GH-5512' },
    { id: 'PCCOER-STU-104', name: 'Rohan Joshi', role: 'Student', dept: 'BCA', year: 'SY A', status: 'Active', inside: true, veh: 'None', plate: '', activeVeh: 'None', activePlate: '' },
    { id: 'PCCOER-STU-105', name: 'Priya Nair', role: 'Student', dept: 'BBA', year: 'TY A', status: 'Active', inside: true, veh: 'None', plate: '', activeVeh: 'None', activePlate: '' },
    { id: 'PCCOER-STU-106', name: 'Siddharth More', role: 'Student', dept: 'Civil Engineering', year: 'SE A', status: 'Active', inside: true, veh: 'Bike', plate: 'MH-14-CV-2048', activeVeh: 'Bike', activePlate: 'MH-14-CV-2048' },
    { id: 'PCCOER-STU-109', name: 'Vikram Shinde', role: 'Student', dept: 'Mechanical Engineering', year: 'BE A', status: 'Suspended', inside: false, veh: 'Bike', plate: 'MH-14-XY-7788', activeVeh: 'None', activePlate: '' },
    { id: 'PCCOER-FAC-401', name: 'Prof. Meera Joshi', role: 'Teacher', dept: 'Computer Engineering', year: 'Assoc. Prof.', status: 'Active', inside: true, veh: 'Car', plate: 'MH-14-CD-4501', activeVeh: 'Car', activePlate: 'MH-14-CD-4501' },
    { id: 'PCCOER-FAC-402', name: 'Prof. Vivek Kadam', role: 'Teacher', dept: 'Civil Engineering', year: 'Asst. Prof.', status: 'Active', inside: false, veh: 'Car', plate: 'MH-14-CV-8810', activeVeh: 'None', activePlate: '' },
    { id: 'PCCOER-STF-501', name: 'Rajesh Chavan', role: 'Staff', dept: 'Administration', year: 'Coordinator', status: 'Active', inside: true, veh: 'None', plate: '', activeVeh: 'None', activePlate: '' }
  ],
  visitors: [
    { passId: 'VIS-101', name: 'Mahesh Gokhale', phone: '9890123456', deptHost: 'Computer Engineering', purpose: 'Parent / Guardian', veh: 'Car', plate: 'MH-14-PQ-3321', timeIn: '10:15 AM' }
  ],
  logs: [
    { time: '10:15 AM', id: 'VIS-101', name: 'Mahesh Gokhale', role: 'Visitor', dept: 'Computer Engineering', action: 'ENTRY', veh: 'Car', plate: 'MH-14-PQ-3321', guard: 'Guard R. Patil (Main Gate)' },
    { time: '09:50 AM', id: 'PCCOER-STU-106', name: 'Siddharth More', role: 'Student', dept: 'Civil Engineering', action: 'ENTRY', veh: 'Bike', plate: 'MH-14-CV-2048', guard: 'Guard R. Patil (Main Gate)' },
    { time: '09:40 AM', id: 'PCCOER-STU-104', name: 'Rohan Joshi', role: 'Student', dept: 'BCA', action: 'ENTRY', veh: 'None', plate: '', guard: 'Guard R. Patil (Main Gate)' },
    { time: '09:05 AM', id: 'PCCOER-STU-101', name: 'Aarav Kulkarni', role: 'Student', dept: 'Computer Engineering', action: 'ENTRY', veh: 'Bike', plate: 'MH-14-AB-1234', guard: 'Guard R. Patil (Main Gate)' }
  ]
};

const STATE_KEY = 'pccoer:campus_state:v6';

function getKvConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}

async function kvCommand(args) {
  const cfg = getKvConfig();
  if (!cfg) return null;
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  if (!res.ok) throw new Error(`KV error: ${res.status}`);
  const data = await res.json();
  return data.result;
}

async function kvGet(key) {
  try {
    const raw = await kvCommand(['GET', key]);
    if (raw !== null && raw !== undefined) return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch (_) {}
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (entry.expiresAt && Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value;
}

async function kvSet(key, value, ttlSeconds) {
  const serialized = JSON.stringify(value);
  try {
    if (ttlSeconds && ttlSeconds > 0) {
      await kvCommand(['SET', key, serialized, 'EX', String(ttlSeconds)]);
    } else {
      await kvCommand(['SET', key, serialized]);
    }
    return;
  } catch (_) {}
  memoryStore.set(key, { value, expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : 0 });
}

async function kvDel(key) {
  try {
    await kvCommand(['DEL', key]);
  } catch (_) {}
  memoryStore.delete(key);
}

function cloneDefaultState() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

async function getState() {
  const stored = await kvGet(STATE_KEY);
  if (!stored || typeof stored !== 'object') {
    const initial = cloneDefaultState();
    await kvSet(STATE_KEY, initial);
    return initial;
  }
  return Object.assign(cloneDefaultState(), stored, {
    config: Object.assign({}, DEFAULT_STATE.config, stored.config || {})
  });
}

async function saveState(nextState) {
  const current = await getState();
  const merged = {
    config: Object.assign({}, current.config, nextState.config || {}),
    guards: Array.isArray(nextState.guards) ? nextState.guards : current.guards,
    members: Array.isArray(nextState.members) ? nextState.members : current.members,
    visitors: Array.isArray(nextState.visitors) ? nextState.visitors : current.visitors,
    logs: Array.isArray(nextState.logs) ? nextState.logs : current.logs
  };
  await kvSet(STATE_KEY, merged);
  return merged;
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch (_) {
      return {};
    }
  }
  return req.body;
}

function getBearerToken(req) {
  const hdr = req.headers?.authorization || req.headers?.Authorization || '';
  const match = String(hdr).match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

async function getSession(req) {
  const token = getBearerToken(req);
  if (!token) return null;
  return kvGet(`pccoer:session:${token}`);
}

function signChallengeToken(payload) {
  const secret = process.env.OTP_SIGNING_SECRET || process.env.KV_REST_API_TOKEN || 'pccoer-dev-secret';
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyChallengeToken(token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const secret = process.env.OTP_SIGNING_SECRET || process.env.KV_REST_API_TOKEN || 'pccoer-dev-secret';
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch (_) {
    return null;
  }
}

module.exports = {
  kvGet, kvSet, kvDel, getState, saveState, setCors, parseBody, getSession, signChallengeToken, verifyChallengeToken
};
