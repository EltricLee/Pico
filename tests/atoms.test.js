import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ask } from '../public/runtime.js';

const adapter = readFileSync(new URL('../atoms-adapter.js', import.meta.url), 'utf8');
async function stub(invoke) {
  const source = adapter.replace("import { client } from '@/lib/api';", 'export let client = { apiCall: {} };');
  const mod = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  mod.client.apiCall.invoke = invoke;
  return mod.invokeAtoms;
}

test('Atoms 接入包只有工作台文件，不携带本机配置和开发资料', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pico-test-'));
  const path = join(dir, 'frontend.json');
  try {
    execFileSync(process.execPath, [fileURLToPath(new URL('../atoms-build.js', import.meta.url)), path]);
    const files = JSON.parse(readFileSync(path, 'utf8'));
    assert.deepEqual(Object.keys(files).sort(), ['index.html', ...[
      'art.js','atoms.js','main.js','result.js','runtime.js','storage.js','style.css','templates.js','ui.js',
    ].map(name => 'src/pico/' + name)]);
    assert.equal(files['src/pico/atoms.js'], adapter);
    assert.doesNotMatch(files['src/pico/main.js'], /\/api\/config|logo\.svg/);
    assert.match(files['src/pico/runtime.js'], /request = invokeAtoms/);
    assert.match(files['index.html'], /src="\/src\/pico\/main.js"/);
  } finally {
    unlinkSync(path);
    rmdirSync(dir);
  }
});

test('Atoms SDK 单次转发并解析生成结果', async () => {
  let calls = 0;
  const data = {title: '榜单', summary: '版本二', html: '<html>V2</html>'};
  const previous = '<html>V1</html>';
  const signal = new AbortController().signal;
  const request = await stub(async (args) => {
    calls++;
    assert.deepEqual(args.data, {prompt:'添加撤销', previous});
    assert.equal(args.url, '/api/v1/generate');
    assert.equal(args.method, 'POST');
    assert.equal(args.options.signal, signal);
    return {data};
  });
  assert.deepEqual(await ask('添加撤销', previous, signal, () => {}, request), data);
  assert.equal(calls, 1);
});

test('Atoms 请求取消后即使收到结果也不保存', async () => {
  const ctrl = new AbortController();
  const request = await stub(async () => {
    ctrl.abort();
    return {data:{html:'<html>late</html>'}};
  });
  await assert.rejects(ask('生成', '', ctrl.signal, () => {}, request), {name: 'AbortError'});
});

test('Atoms 上游出错时只返回可公开的说明', async () => {
  const request = await stub(async () => {
    throw {response:{status:429,data:{detail:'private'}}};
  });
  await assert.rejects(ask('生成', '', new AbortController().signal, () => {}, request),
    e => e.message.includes('额度') && !e.message.includes('private'));
});
test('Atoms 兼容嵌套和字符串化 SDK 结果，不发起额外请求', async () => {
  let calls = 0;
  const data = {title:'榜单',summary:'完成',html:'<!doctype html><html>V1</html >'};
  const request = await stub(async () => { calls++; return {data:JSON.stringify({data})}; });
  assert.equal((await ask('生成', '', new AbortController().signal, () => {}, request)).html, '<!doctype html><html>V1</html>');
  assert.equal(calls,1);
});

test('Atoms 已完成的错误响应不会被误认成 HTML 或泄露上游明细', async () => {
  const request = await stub(async () => ({status:502,data:{detail:'private response body'}}));
  await assert.rejects(ask('生成','',new AbortController().signal,()=>{},request),
    e => e.message.includes('完整 HTML') && !e.message.includes('private'));
});

test('Atoms 未预期的响应结构明确报错，不重试', async () => {
  let calls=0;
  const request = await stub(async () => {calls++;return {data:{unexpected:'private'}};});
  await assert.rejects(ask('生成','',new AbortController().signal,()=>{},request),
    e=>e.message.includes('数据不是应用文档')&&!e.message.includes('private'));
  assert.equal(calls,1);
});
