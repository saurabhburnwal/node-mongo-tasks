const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../src/app');
const { memoryStore } = require('../src/store');

async function startTestServer(store) {
  const server = http.createServer(createApp(store));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Task Board API', () => {
  let baseUrl;
  let close;

  before(async () => {
    ({ baseUrl, close } = await startTestServer(memoryStore()));
  });

  after(async () => {
    await close();
  });

  it('serves index.html at /', async () => {
    const res = await fetch(`${baseUrl}/`);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    assert.match(html, /Task Board/);
  });

  it('returns 200 on GET /health when database is up', async () => {
    const res = await fetch(`${baseUrl}/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(body, { status: 'ok', database: 'up' });
  });

  it('returns 503 on GET /health when database is down', async () => {
    const downStore = { ...memoryStore(), ping: async () => false };
    const downServer = await startTestServer(downStore);
    try {
      const res = await fetch(`${downServer.baseUrl}/health`);
      const body = await res.json();
      assert.equal(res.status, 503);
      assert.deepEqual(body, { status: 'error', database: 'down' });
    } finally {
      await downServer.close();
    }
  });

  it('returns app info on GET /api/info', async () => {
    const res = await fetch(`${baseUrl}/api/info`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.name, 'node-mongo-tasks');
    assert.equal(body.version, '1.0.0');
    assert.equal(typeof body.hostname, 'string');
    assert.ok(body.hostname.length > 0);
  });

  it('rejects empty task titles with 400', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '   ' }),
    });
    assert.equal(res.status, 400);
  });

  it('creates, lists, toggles, and deletes tasks', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/tasks`);
    assert.equal(emptyRes.status, 200);
    assert.deepEqual(await emptyRes.json(), []);

    const createRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Ship container' }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.title, 'Ship container');
    assert.equal(created.done, false);
    assert.ok(created.id);

    const listRes = await fetch(`${baseUrl}/api/tasks`);
    const tasks = await listRes.json();
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].id, created.id);

    const toggle1 = await fetch(`${baseUrl}/api/tasks/${created.id}`, { method: 'PATCH' });
    assert.equal(toggle1.status, 200);
    assert.equal((await toggle1.json()).done, true);

    const toggle2 = await fetch(`${baseUrl}/api/tasks/${created.id}`, { method: 'PATCH' });
    assert.equal(toggle2.status, 200);
    assert.equal((await toggle2.json()).done, false);

    const delRes = await fetch(`${baseUrl}/api/tasks/${created.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 204);

    const afterDel = await fetch(`${baseUrl}/api/tasks`);
    assert.deepEqual(await afterDel.json(), []);
  });

  it('counts total, done and pending tasks on GET /api/stats', async () => {
    const server = await startTestServer(memoryStore());
    const json = { 'Content-Type': 'application/json' };
    try {
      for (const title of ['one', 'two']) {
        await fetch(`${server.baseUrl}/api/tasks`, { method: 'POST', headers: json, body: JSON.stringify({ title }) });
      }
      await fetch(`${server.baseUrl}/api/tasks/1`, { method: 'PATCH' });
      const res = await fetch(`${server.baseUrl}/api/stats`);
      assert.deepEqual(await res.json(), { total: 2, done: 1, pending: 1 });
    } finally {
      await server.close();
    }
  });

  it('returns 404 when toggling or deleting missing/bad task id', async () => {
    const patchRes = await fetch(`${baseUrl}/api/tasks/nonexistent-id`, { method: 'PATCH' });
    assert.equal(patchRes.status, 404);

    const delRes = await fetch(`${baseUrl}/api/tasks/nonexistent-id`, { method: 'DELETE' });
    assert.equal(delRes.status, 404);
  });
});
