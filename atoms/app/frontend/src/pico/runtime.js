import { invokeAtoms } from './atoms.js';
import {documentOf} from './workbench.js';
import { resultOf } from './result.js';

// Put the policy before any generated markup. Never give srcdoc same-origin privileges.
const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'; connect-src 'none'; frame-src 'none'; worker-src 'none'">`;
export function wrap(html, state, token, exportId) {
  const encoded = JSON.stringify(state ?? null).replaceAll('<', '\\u003c');
  const adapter = exportId
    ? `const key=${JSON.stringify('pico-' + exportId)};
   window.pico={load(){try{return JSON.parse(localStorage.getItem(key))}catch{return null}},save(value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}};`
    : `const send=(type,value)=>parent.postMessage({token:${JSON.stringify(token)},type,value},'*');
   let data=${encoded};
   window.pico={load:()=>data,save(value){data=value;send('save',value)}};
   window.navigation?.addEventListener('navigate',e=>{if(!e.hashChange)e.preventDefault()});
   for(const k of ['RTCPeerConnection','webkitRTCPeerConnection','open'])Object.defineProperty(window,k,{value:undefined});
   addEventListener('error',e=>send('error',e.message+' · 行 '+e.lineno));
   addEventListener('unhandledrejection',e=>send('error',String(e.reason)));
   addEventListener('click',e=>{if(e.target.closest?.('a[href]')&&!e.target.closest('a').getAttribute('href').startsWith('#'))e.preventDefault()},true);`;
  return (
    '<!doctype html><meta charset="utf-8">' +
    policy +
    '<script>(()=>{' +
    adapter +
    '})();</script>' +
    html.replace(/<!doctype[^>]*>/i, '')
  );
}
export function download(project) {
  const file = new Blob([wrap(documentOf(project.versions.at(-1)), null, null, project.id)], {
    type: 'text/html',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = project.title.replace(/[\\/:*?"<>|]/g, '_') + '.html';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export async function ask(prompt, previous, signal, show, framework='html', request = invokeAtoms) {
  show(previous ? '正在提交修改需求…' : '正在提交生成需求…');
  const res = await request('/api/generate', {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, previous, framework }),
    signal,
  });
  const type = res.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (!res.ok) {
    if (type === 'text/plain') throw Error((await res.text()).slice(0, 150));
    if (res.status === 429) throw Error('请求过多或已达到生成上限。');
    throw Error('生成服务返回错误（' + res.status + '），请检查服务状态。');
  }
  if (type === 'application/json') return resultOf(await res.json());
  if (type !== 'application/x-ndjson') throw Error('生成服务响应格式不正确，请检查接口路径。');
  let buffer = '';
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
    const lines = (buffer + chunk).split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      const message = JSON.parse(line);
      if (message.step) show(message.step);
      if (message.error) throw Error(message.error);
      if (message.result) return resultOf(message.result);
    }
  }
  throw Error('连接中断，请重试。');
}
