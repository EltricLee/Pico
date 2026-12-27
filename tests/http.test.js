import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

test('回环集成测试 · 配置隔离、模型请求、进度流和限额', { timeout: 10000 }, async (t) => {
  let seen;
  const mock = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    seen = { url: req.url, auth: req.headers.authorization, body: JSON.parse(raw) };
    const content = JSON.stringify({
      title: '回环测试',
      summary: 'ok',
      html: '<html><body>demo</body></html>',
    });
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
  mock.listen(0, '127.0.0.1');
  await once(mock, 'listening');
  t.after(() => mock.close());
  const child = spawn(process.execPath, ['server.js'], {
    windowsHide: true,
    env: {
      PORT: '0',
      HOST: '127.0.0.1',
      PICO_DAILY_LIMIT: '1',
      PICO_API_KEY: 'fake-only',
      PICO_MODEL: 'local-test',
      PICO_BASE_URL: 'http://127.0.0.1:' + mock.address().port + '/v1',
    },
  });
  t.after(() => child.kill());
  const [msg] = await once(child.stdout, 'data');
  const base = msg.toString().split(' ')[1];
  const load = (path) => fetch(base + path);
  assert.deepEqual(await (await load('/api/config')).json(), { model: 'local-test' });
  for (const path of ['/.env', '/server.js', '/agent.js']) assert.equal((await load(path)).status, 404);
  const post = (prompt) =>
    fetch(base + '/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
  assert.equal((await post('')).status, 400);
  const response = await post('生成一个示例');
  const events = (await response.text())
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  assert.equal(events.at(-1).result.title, '回环测试');
  assert.ok(events[0].step);
  assert.equal(seen.url, '/v1/chat/completions');
  assert.equal(seen.auth, 'Bearer fake-only');
  assert.equal(seen.body.model, 'local-test');
  assert.equal((await post('第二次')).status, 429);
});
