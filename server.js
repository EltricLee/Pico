import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { generate } from './agent.js';

if (existsSync('.env')) process.loadEnvFile('.env');
const env = process.env,
  host = env.HOST || '127.0.0.1',
  port = Number(env.PORT || 4173);
const config = {
  key: env.PICO_API_KEY,
  base: (env.PICO_BASE_URL || '').replace(/\/+$/, ''),
  model: env.PICO_MODEL,
};
const online = !!(config.key && config.model && config.base);
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml' };
let day = 0,
  used = 0,
  active = 0;
const server = http.createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Permissions-Policy', 'camera=(),microphone=(),geolocation=()');
  const status = (n, msg) => {
    res.writeHead(n, { 'Content-Type': 'text/plain;charset=utf-8' });
    res.end(msg);
  };
  if (path === '/api/config') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ model: online ? config.model : null }));
  }
  if (path === '/api/generate' && req.method === 'POST') {
    if (!online) return status(503, '未配置模型');
    if (
      !req.headers['content-type']?.startsWith('application/json') ||
      req.headers['sec-fetch-site'] === 'cross-site'
    )
      return status(403, '请求来源无效');
    const today = Math.floor(Date.now() / 86400000);
    if (today !== day) {
      used = 0;
      day = today;
    }
    let data;
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        if ((size += chunk.length) > 420000) return status(413, '文件过大');
        chunks.push(chunk);
      }
      data = JSON.parse(Buffer.concat(chunks).toString());
      if (
        typeof data.prompt !== 'string' ||
        !data.prompt.trim() ||
        data.prompt.length > 3000 ||
        typeof (data.previous ?? '') !== 'string' ||
        data.previous?.length > 90000
      )
        throw Error();
    } catch {
      return status(400, '请检查需求长度与源码格式');
    }
    if (active >= 3 || used >= Number(env.PICO_DAILY_LIMIT || 40))
      return status(429, '当前请求过多或已达到每日生成上限。');
    used++;
    active++;
    const ctrl = new AbortController();
    res.on('close', () => ctrl.abort());
    res.writeHead(200, {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'X-Accel-Buffering': 'no',
    });
    const send = (obj) => res.write(JSON.stringify(obj) + '\n');
    try {
      const result = await generate(
        config,
        data,
        AbortSignal.any([ctrl.signal, AbortSignal.timeout(120000)]),
        send,
      );
      send({ result });
    } catch (e) {
      send({ error: /^模型/.test(e.message) ? e.message : '连接模型超时或失败，请重试。' });
    } finally {
      active--;
      res.end();
    }
    return;
  }
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!/^[\w-]+\.(html|css|js|svg)$/.test(file) || req.method !== 'GET')
    return status(404, 'Not found');
  try {
    const bytes = await readFile(new URL('./public/' + file, import.meta.url));
    res.writeHead(200, { 'Content-Type': types[file.split('.').pop()] + '; charset=utf-8' });
    res.end(bytes);
  } catch {
    status(404, 'Not found');
  }
});
server.listen(port, host, () =>
  console.log(
    'Pico http://' + host + ':' + server.address().port + ' • ' + (online ? config.model : 'local'),
  ),
);
