import { mkdtempSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp, whereAmI } from './server.mjs';

const root = mkdtempSync(join(tmpdir(), 'ular-'));
writeFileSync(join(root, 'index.html'), '<h1>game</h1>');
let server;
async function start(release = {}) {
  server = createApp({ root, release: { version: '1.2.3', color: '#123456', broken: false, ...release }, commit: 'abc1234', place: { task: 't', zone: 'z' } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${server.address().port}`;
}
afterEach(() => new Promise((r) => { server.close(r); server.closeAllConnections(); }));

describe('server', () => {
  it('sends the game with security headers', async () => {
    const r = await fetch(await start() + '/');
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('game');
    expect(r.headers.get('content-security-policy')).toContain("default-src 'self'");
  });
  it('is healthy', async () => expect((await fetch(await start() + '/health')).status).toBe(200));
  it('says which version answers', async () => {
    expect(await (await fetch(await start() + '/api/info')).json()).toEqual({ version: '1.2.3', color: '#123456', commit: 'abc1234', task: 't', zone: 'z' });
  });
  it('broken: healthy, but answers with errors', async () => {
    const url = await start({ broken: true });
    expect((await fetch(url + '/health')).status).toBe(200);
    expect((await fetch(url + '/api/info')).status).toBe(500);
  });
  it('never sends a file outside the build', async () => {
    const { port } = new URL(await start());
    for (const path of ['/../server.mjs', '/%2e%2e/release.json', '/..%5crelease.json', '//etc/passwd']) {
      const status = await new Promise((ok, no) => request({ host: '127.0.0.1', port, path }, (r) => { r.resume(); ok(r.statusCode); }).on('error', no).end());
      expect(status, path).toBe(404);
    }
  });
  it('refuses other methods', async () => expect((await fetch(await start() + '/', { method: 'POST' })).status).toBe(405));
  it('stays healthy under load and refuses too much of it', async () => {
    const url = await start();
    const loads = Array.from({ length: 8 }, () => fetch(url + '/api/load').then((r) => r.status));
    expect((await fetch(url + '/health')).status).toBe(200);
    expect((await Promise.all(loads)).sort()).toEqual([200, 200, 200, 200, 429, 429, 429, 429]);
  });
  it('knows that it is not in ECS', async () => { await start(); expect((await whereAmI('')).task).toBe('laptop'); });
});
