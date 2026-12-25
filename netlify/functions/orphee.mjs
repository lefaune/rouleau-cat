// GET /api/orphee?seed=2026-12-25#0 → { album, url, cover } or { error: { code, message } }
import { OrpheeError, fetchPick } from '../../src/orphee/core.js';

export const config = { path: '/api/orphee' };

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export default async (req) => {
  try {
    return json(await fetchPick({ seed: new URL(req.url).searchParams.get('seed') }));
  } catch (err) {
    if (err instanceof OrpheeError) return json({ error: { code: err.code, message: err.message } }, err.code === 'bad-request' ? 400 : 502);
    return json({ error: { code: 'network', message: 'Erreur inattendue côté serveur.' } }, 500);
  }
};
