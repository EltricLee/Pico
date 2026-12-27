import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, compile } from '../public/templates.js';
import { validate, generate } from '../agent.js';
import { wrap } from '../public/runtime.js';

for (const [key, title, , prompt] of catalog) {
  test('生成、校验、修改并导出 ' + key, () => {
    const result = compile(prompt);
    assert.equal(result.title, title);
    assert.ok(result.html.includes('<!--pico:' + key + ':'));
    validate(result.html);
    const next = compile('蓝色主题，标题改为测试项目', result.html);
    assert.match(next.html, /--a:#2769d9/);
    assert.match(next.html, /<title>测试项目<\/title>/);
    validate(wrap(next.html, null, null, 'standalone'));
  });
}
test('迭代增加、移除搜索且保留原标题', () => {
  const first = compile('待办清单，标题改为读书计划');
  const next = compile('增加搜索功能', first.html);
  assert.match(next.html, /id="search"/);
  assert.equal(compile('去掉搜索', next.html).html, first.html);
});
test('标题及预览数据中的 HTML 不能跳出原有上下文', () => {
  const result = compile('任务清单，标题改为</title><script>1</script>');
  assert.ok(!result.html.includes('</title><script>1'));
  const doc = wrap(result.html, ['</script><b>'], 'token');
  assert.ok(!doc.includes('</script><b>'));
  validate(doc);
});
test('本地模式不会假报未知功能已完成', () => {
  assert.throws(() => compile('做一个天气网站'), /本地模式/);
  assert.throws(() => compile('添加实时聊天', compile('做一个番茄钟').html), /本地模式/);
});
test('专注时长接受修改并限制上限', () => {
  const a = compile('专注 10 分钟');
  assert.match(a.html, /const minutes=10;/);
  assert.match(compile('改成999分钟', a.html).html, /const minutes=180;/);
});
test('语法检查拒绝破损脚本和外部脚本', () => {
  assert.throws(() => validate('<html><script>const )</script></html>'));
  assert.throws(() => validate('<html><script src="https://example.org"></script></html>'));
});
const config = { model: 'mock', base: 'https://mock.invalid', key: 'dummy' };
const html = '<html><body><button>Hi</button></body></html>';
const reply = (content) => Response.json({ choices: [{ message: { content } }] });
test('模拟模型收到上版源码，第一次语法错误后修复', async () => {
  const calls = [],
    steps = [];
  const fake = async (url, opts) => {
    assert.equal(url, config.base + '/chat/completions');
    calls.push(JSON.parse(opts.body));
    return reply(
      JSON.stringify({
        title: 'Demo',
        html: calls.length === 1 ? '<html><script>let =</script></html>' : html,
      }),
    );
  };
  const output = await generate(
    config,
    { prompt: '改标题', previous: html },
    null,
    (s) => steps.push(s.step),
    fake,
  );
  assert.equal(calls.length, 2);
  assert.equal(calls[1].messages.length, 4);
  assert.equal(JSON.parse(calls[0].messages[1].content).previous, html);
  assert.equal(output.html, html);
  assert.ok(steps.some((s) => s.includes('修复')));
});
test('模型输出持续异常至多重试一次', async () => {
  let calls = 0;
  await assert.rejects(
    generate(
      config,
      { prompt: '示例' },
      null,
      () => {},
      async () => {
        calls++;
        return reply('not JSON');
      },
    ),
    /两次/,
  );
  assert.equal(calls, 2);
});
test('模型服务错误不会透传响应内容或再次扣费', async () => {
  let calls = 0;
  await assert.rejects(
    generate(
      config,
      { prompt: '示例' },
      null,
      () => {},
      async () => {
        calls++;
        return new Response('private', { status: 429 });
      },
    ),
    (e) => e.message.includes('429') && !e.message.includes('private'),
  );
  assert.equal(calls, 1);
});
