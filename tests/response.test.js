import test from 'node:test';
import assert from 'node:assert/strict';
import { ask } from '../public/runtime.js';

const sample = { title: '计分板', summary: '已添加撤销', html: '<html><body>榜单</body></html>' };
const ignore = () => {};

test('单次 JSON 生成只传需求和上版源码，不接收额外字段', async () => {
  let calls = 0;
  const signal = new AbortController().signal;
  const output = await ask('添加撤销', sample.html, signal, ignore, async (url, init) => {
    calls++;
    assert.equal(url, '/api/generate');
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    assert.equal(init.signal, signal);
    assert.deepEqual(JSON.parse(init.body), { prompt: '添加撤销', previous: sample.html });
    return Response.json({ ...sample, unexpected: true });
  });
  assert.deepEqual(output, sample);
  assert.equal(calls, 1);
});

test('保留 Node 进度流，正确解码跨块中文', async () => {
  const bytes = new TextEncoder().encode(
    JSON.stringify({ step: '检查' }) + '\n' + JSON.stringify({ result: sample }) + '\n',
  );
  const stream = new ReadableStream({
    start(ctrl) {
      for (const byte of bytes) ctrl.enqueue(Uint8Array.of(byte));
      ctrl.close();
    },
  });
  const steps = [];
  const result = await ask('计分', '', null, (step) => steps.push(step), async () =>
    new Response(stream, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8' } }),
  );
  assert.equal(steps.at(-1), '检查');
  assert.deepEqual(result, sample);
});

test('阻止错误页、截断文档、外部脚本和超限源码保存成版本', async () => {
  for (const response of [
    new Response('<html>Login</html>', { headers: { 'content-type': 'text/html' } }),
    Response.json({ html: '<html>broken' }),
    Response.json({ html: '<html><script src="/outside.js"></script></html>' }),
    Response.json({ html: '<html>' + 'x'.repeat(90000) + '</html>' }),
  ]) await assert.rejects(ask('创建', '', null, ignore, async () => response), /接口路径|完整|内联/);
});

test('配额错误不自动重试或显示上游明细', async () => {
  let count = 0;
  await assert.rejects(ask('计分', '', null, ignore, async () => {
    count++;
    return Response.json({ detail: 'private' }, { status: 429 });
  }), (e) => e.message.includes('上限') && !e.message.includes('private'));
  assert.equal(count, 1);
});
