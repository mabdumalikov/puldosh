// Runs the bot against a fake Telegram and an in-memory database. Nothing leaves this machine.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker from './worker.js';

const TOKEN = 'test-token';
const SECRET = createHash('sha256').update(`webhook:${TOKEN}`).digest('hex');
let env, calls, msg;

function d1() {
  const db = new DatabaseSync(':memory:');
  const prepare = (sql, args = []) => {
    const all = () => db.prepare(sql).all(...args);
    return {
      bind: (...a) => prepare(sql, a),
      all: async () => ({ results: all() }),
      first: async () => all()[0] ?? null,
      run: async () => void all(),
    };
  };
  return {
    prepare: (sql) => prepare(sql),
    batch: async (list) => {
      for (const s of list) await s.run();
    },
  };
}

globalThis.fetch = async (url, init) => {
  const method = String(url).split('/').pop();
  calls.push({ method, body: JSON.parse(init.body) });
  const result = { getMyName: { name: 'Puldosh' }, getMe: { username: 'testbot' } }[method] ?? {};
  return Response.json({ ok: true, result });
};

const hook = (update, secret = SECRET) =>
  worker.fetch(
    new Request('https://bot.test/hook', {
      method: 'POST',
      headers: { 'x-telegram-bot-api-secret-token': secret },
      body: JSON.stringify(update),
    }),
    env,
  );
const sent = () => calls.filter((c) => /^(sendMessage|editMessageText)$/.test(c.method)).map((c) => c.body);

async function say(uid, text) {
  calls = [];
  const from = { id: uid, first_name: 'Test', language_code: 'en' };
  const message = { message_id: ++msg, date: Math.floor(Date.now() / 1000), chat: { id: uid, type: 'private' }, from, text };
  await hook({ message });
  return sent();
}
async function tap(uid, data) {
  calls = [];
  const message = { message_id: 1, chat: { id: uid, type: 'private' } };
  await hook({ callback_query: { id: '1', from: { id: uid, first_name: 'Test' }, message, data } });
  return sent();
}

beforeEach(async () => {
  calls = [];
  msg = 0;
  env = { BOT_TOKEN: TOKEN, DB: d1(), AI: { run: async () => { throw new Error('no AI in tests'); } } };
  await worker.fetch(new Request('https://bot.test/setup'), env);
  for (const uid of [1, 2]) await tap(uid, 'l:en');
});

test('rejects updates that do not come from Telegram', async () => {
  const res = await hook({ message: {} }, 'wrong');
  assert.equal(res.status, 403);
});

test('saves spending and income, and adds them up', async () => {
  assert.match((await say(1, '25000 coffee'))[0].text, /−25 000 so'm/);
  assert.match((await say(1, '+500000 salary'))[0].text, /\+500 000 so'm/);
  const [report] = await say(1, '/today');
  assert.match(report.text, /475 000 so'm/);
});

test('keeps each diary separate', async () => {
  await say(1, '25000 coffee');
  const [report] = await say(2, '/today');
  assert.doesNotMatch(report.text, /25 000/);
  await tap(2, 'd:1');
  assert.match((await say(1, '/today'))[0].text, /25 000/);
});

test('shows what is left of a limit after each spending', async () => {
  await tap(1, 'p:food:m');
  await say(1, '100000');
  const [reply] = await say(1, '25000 coffee');
  assert.match(reply.text, /75 000 so'm/);
});

test('deletes an entry, and everything on request', async () => {
  await say(1, '25000 coffee');
  await tap(1, 'd:1');
  assert.doesNotMatch((await say(1, '/today'))[0].text, /25 000/);
  await say(1, '30000 taxi');
  await tap(1, 'x');
  const { n } = await env.DB.prepare('SELECT COUNT(*) n FROM entries').first();
  assert.equal(n, 0);
});
