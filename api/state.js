const { getState, saveState, setCors, parseBody, getSession } = require('./_db');

function sanitizeStateForClient(state) {
  return {
    config: {
      title: state.config?.title || 'PCCOE&R Campus Security Command Center',
      maxBikes: state.config?.maxBikes || 250,
      maxCars: state.config?.maxCars || 60
    },
    guards: (state.guards || []).map((g) => ({ name: g.name, phone: g.phone, userId: g.userId })),
    members: state.members || [],
    visitors: state.visitors || [],
    logs: state.logs || []
  };
}

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'GET') {
    const state = await getState();
    return res.json({ ok: true, state: sanitizeStateForClient(state) });
  }

  if (req.method === 'POST') {
    const session = await getSession(req);
    if (!session) return res.status(401).json({ ok: false, error: 'Unauthorized: sign in first.' });

    const body = parseBody(req);
    const incoming = body.state || body;
    if (!incoming || !Array.isArray(incoming.members)) {
      return res.status(400).json({ ok: false, error: 'Invalid state payload.' });
    }

    const current = await getState();
    const existingGuardsById = new Map((current.guards || []).map((g) => [g.userId, g]));
    const mergedGuards = Array.isArray(incoming.guards)
      ? incoming.guards.map((g) => {
          const prev = existingGuardsById.get(g.userId);
          return {
            name: g.name || prev?.name || 'Guard',
            phone: g.phone || prev?.phone || '9158010579',
            userId: g.userId,
            password: g.password || prev?.password || 'pccoer2627'
          };
        })
      : current.guards;

    const mergedConfig = Object.assign({}, current.config, incoming.config || {});
    if (!incoming.config?.adminPass) mergedConfig.adminPass = current.config.adminPass;

    const saved = await saveState({
      config: mergedConfig,
      guards: mergedGuards,
      members: incoming.members,
      visitors: Array.isArray(incoming.visitors) ? incoming.visitors : current.visitors,
      logs: Array.isArray(incoming.logs) ? incoming.logs : current.logs
    });

    return res.json({ ok: true, state: sanitizeStateForClient(saved) });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
};
