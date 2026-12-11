import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import request from 'supertest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

// This file runs in its own test process; the coursework tests retain their original mode.
process.env.SECURE_DEMO = 'true';
process.env.ADMIN_API_TOKEN = 'local-test-admin-token-at-least-32-bytes';
const { createTestApp, validEvent } = await import('../helpers/testApp.mjs');
const { registerForEvent, seedDemoData } = await import('../../src/app.mjs');
const admin = `Bearer ${process.env.ADMIN_API_TOKEN}`;

describe('secure demo policy', () => {
  let app;
  let db;
  beforeEach(async () => { ({ app, db } = await createTestApp()); });

  it('fails closed without an administrator token', () => {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', "import './src/config/env.mjs'"], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: 'production', ADMIN_API_TOKEN: '', MCP_AUTH_TOKEN: 'test-mcp-token-at-least-32-bytes-long' },
      encoding: 'utf8'
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /ADMIN_API_TOKEN/);
  });

  it('refuses the destructive seed command in secure demo mode', () => {
    const result = spawnSync(process.execPath, ['src/seed.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, DB_STORAGE: ':memory:' },
      encoding: 'utf8'
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Database reset is disabled/);
  });

  it('advertises read-only public capabilities and permits event browsing', async () => {
    await db.Event.create(validEvent());
    const caps = await request(app).get('/api/capabilities');
    assert.deepEqual(caps.body, { publicRegistrations: false, publicAttendees: false, publicEventManagement: false });
    assert.equal((await request(app).get('/api/events')).status, 200);
  });

  it('requires the correct administrator token for event changes and attendee lists', async () => {
    const event = await db.Event.create(validEvent());
    await db.Registration.create({ eventId: event.id, name: 'Sample Guest', email: 'guest@example.invalid' });
    for (const [method, url] of [['post', '/api/events'], ['patch', `/api/events/${event.id}`], ['delete', `/api/events/${event.id}`], ['get', `/api/events/${event.id}/registrations`]]) {
      assert.equal((await request(app)[method](url)).status, 401);
      assert.equal((await request(app)[method](url).set('Authorization', 'Bearer wrong-token')).status, 401);
    }
    const created = await request(app).post('/api/events').set('Authorization', admin).send(validEvent({ title: 'Authorized event' }));
    assert.equal(created.status, 201);
    const list = await request(app).get(`/api/events/${event.id}/registrations`).set('Authorization', admin);
    assert.equal(list.status, 200);
    assert.equal(list.body.length, 1);
    assert.equal((await request(app).patch(`/api/events/${event.id}`).set('Authorization', admin).send({ capacity: 11 })).status, 200);
  });

  it('disables registration through both HTTP and the shared MCP service', async () => {
    const event = await db.Event.create(validEvent());
    const body = { name: 'Sample Guest', email: 'guest@example.invalid' };
    assert.equal((await request(app).post(`/api/events/${event.id}/registrations`).send(body)).status, 403);
    assert.equal((await registerForEvent(event.id, body)).status, 403);
    assert.equal(await db.Registration.count(), 0);
  });

  it('rejects registration through the authenticated MCP endpoint', async () => {
    const event = await db.Event.create(validEvent());
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const client = new Client({ name: 'secure-demo-test', version: '1.0.0' });
    try {
      const transport = new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${server.address().port}/mcp`), {
        requestInit: { headers: { Authorization: `Bearer ${process.env.MCP_AUTH_TOKEN}` } }
      });
      await client.connect(transport);
      const result = await client.callTool({ name: 'register_for_event', arguments: {
        eventId: event.id, name: 'Sample Guest', email: 'guest@example.invalid'
      } });
      assert.equal(result.isError, true);
      assert.equal(await db.Registration.count(), 0);
    } finally {
      await client.close();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('seeds only fictional attendees with reserved email domains', async () => {
    await seedDemoData();
    const registrations = await db.Registration.findAll();
    assert.ok(registrations.length > 0);
    assert.ok(registrations.every((item) => item.name.startsWith('Sample Guest') && item.email.endsWith('@example.invalid')));
  });
});
