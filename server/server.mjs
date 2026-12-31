// Sends the game and says which container answers. No packages: nothing to patch but Node itself.
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:",
};
const LOAD_MS = 400;      // CPU time of one /api/load
const LOAD_AT_ONCE = 4;   // more at the same time in one task are refused, so that /health always gets its turn

/** Every file of the build, read once: only these can be asked for, so no address reaches another file */
function readFiles(root) {
  const files = new Map();
  for (const f of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue;
    const path = join(f.parentPath, f.name), body = readFileSync(path);
    files.set('/' + relative(root, path).split(sep).join('/'), { type: TYPES[extname(f.name)] ?? 'application/octet-stream', body, gzip: gzipSync(body) });
  }
  return files;
}

/** Task and zone from ECS; on a laptop there is none */
export async function whereAmI(uri = process.env.ECS_CONTAINER_METADATA_URI_V4) {
  if (!uri) return { task: 'laptop', zone: '-' };
  try {
    const t = await (await fetch(`${uri}/task`, { signal: AbortSignal.timeout(2000) })).json();
    return { task: t.TaskARN.split('/').at(-1).slice(0, 8), zone: t.AvailabilityZone };
  } catch {
    return { task: '?', zone: '?' };
  }
}

/** Uses the CPU for a while in short pieces, so that other requests get their turn */
async function burn(ms) {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise(setImmediate)) {
    for (const piece = Date.now() + 15; Date.now() < piece;) Math.sqrt(Math.random());
  }
}

export function createApp({ root, release, commit = 'dev', place }) {
  const files = readFiles(root);
  let loads = 0;
  return createServer(async (req, res) => {
    const send = (status, type, body, more = {}) => {
      res.writeHead(status, { ...HEADERS, 'Content-Type': type, 'Cache-Control': 'no-cache', 'Content-Length': Buffer.byteLength(body), ...more });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const json = (status, data) => send(status, 'application/json', JSON.stringify(data), { 'Cache-Control': 'no-store' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(405, { error: 'GET only' });
    const path = req.url.split('?')[0];
    if (path === '/health') return send(200, 'text/plain', 'OK');
    if (path === '/api/info') {
      // "broken": true in release.json = the mistake for the rollback demo: healthy, but every answer is an error
      if (release.broken) return json(500, { error: 'broken on purpose (release.json)' });
      return json(200, { version: release.version, color: release.color, commit, ...place });
    }
    if (path === '/api/load') {
      if (loads >= LOAD_AT_ONCE) return json(429, { error: 'busy' });
      loads++;
      try { await burn(LOAD_MS); } finally { loads--; }
      return json(200, { ok: true });
    }
    const file = files.get(path === '/' ? '/index.html' : path);
    if (!file) return send(404, 'text/plain', 'Not found');
    const zip = /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    send(200, file.type, zip ? file.gzip : file.body, { Vary: 'Accept-Encoding', ...(zip ? { 'Content-Encoding': 'gzip' } : {}) });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = fileURLToPath(new URL('..', import.meta.url));
  const release = JSON.parse(readFileSync(join(base, 'release.json'), 'utf8'));
  const port = Number(process.env.PORT ?? 8080);
  const server = createApp({ root: join(base, 'dist'), release, commit: process.env.APP_COMMIT, place: await whereAmI() });
  server.keepAliveTimeout = 65_000;   // longer than the 60 s of the load balancer, or it now and then answers 502
  server.listen(port, () => console.log(`version ${release.version} on port ${port}`));
  // ECS stops a task with SIGTERM: finish what is running, take nothing new
  process.on('SIGTERM', () => { server.close(() => process.exit(0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 20_000).unref(); });
}
