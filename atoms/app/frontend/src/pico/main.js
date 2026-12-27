import { icon, btn, esc, brand, hero } from './ui.js';
import { catalog, compile } from './templates.js';
import * as db from './storage.js';
import {isReact,previousSource,frameworkFor} from './project.js';
import {documentOf,bindVersion,preflight} from './workbench.js';
import { wrap, ask, download } from './runtime.js';

const $ = (id) => document.getElementById(id),
  app = $('app'),
  modal = $('modal');
const on = (id, fn) => ($(id).onclick = fn);
const stamp = (t) =>
  new Date(t).toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const uid = () => crypto.randomUUID();
let model = null,
  cloud = false,
  group = 0,
  project = null,
  controller,
  timer,
  observing,
  token,
  previewing,
  screen = 'desktop',
  route = 0;
const latest = () => project?.versions.at(-1);
document.documentElement.dataset.theme = localStorage.picoTheme || 'light';
function notify(msg) {
  $('toast').textContent = msg;
  $('toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($('toast').hidden = true), 4700);
}
function dialog(title, body) {
  modal.innerHTML = `<header class="row"><h2>${esc(title)}</h2>${btn('dismiss', 'close', '关闭')}</header>${body}`;
  on('dismiss', () => modal.close());
  modal.showModal();
}
function help() {
  dialog(
    '使用 Pico',
    `<div class="guide"><h3>01　描述想法</h3><p>输入需求，按 Enter 生成。Shift + Enter 换行。也可以从灵感画廊打开一个本地示例。</p>
 <h3>02　选择生成方式</h3><p>本地模式基于 8 类模板，无需密钥。可试试“做一个蓝色的待办清单”，再输入“标题改为旅行计划”。</p>
 <p>${model ? 'Atoms AI 使用 deepseek-v4-flash。生成会消耗 AI 额度，并发送需求和当前源码，请勿输入敏感内容。点击画廊示例不调用模型。' : '任意需求需要配置云端模型。在服务端设置 PICO_API_KEY、PICO_BASE_URL 和 PICO_MODEL，再重启服务。详见 README。'}</p>
 <h3>03　预览、修改和导出</h3><p>在预览中操作，或直接编辑源码。项目和版本只保存在当前浏览器，清除网站数据会丢失。导出的 HTML 可独立运行，不包含预览中输入的数据。</p></div>`,
  );
}
function choose() {
  dialog(
    '生成方式',
    `<div class="stack"><button class="choice ${cloud ? '' : 'selected'}" id="local"><b>${icon('layers')} 本地模板</b><small>8 类应用 · 仅本机处理，支持主题与标题修改</small></button>
 <button class="choice ${cloud ? 'selected' : ''}" id="remote" ${model ? '' : 'disabled'}><b>${icon('spark')} ${esc(model || '云端模型未配置')}</b><small>${model ? '按次使用 AI 额度 · 发送需求与当前源码' : '在服务端配置模型后，可自由生成更多应用。'}</small></button></div><button class="link" id="how">查看使用指南</button>`,
  );
  const change = (v) => {
    cloud = v;
    $('framework').hidden=!v;
    modal.close();
    $('mode').innerHTML = modeLabel();
    $('prompt').focus();
  };
  on('remote', () => change(true));
  on('local', () => change(false));
  on('how', () => {
    modal.close();
    help();
  });
}
const modeLabel = () =>
  icon(cloud ? 'spark' : 'layers', 17) +
  '<span>' +
  esc(cloud ? model : '本地模板') +
  '</span>' +
  icon('down', 14);
function composer(edit = false) {
  return `<div class="composer">
 <textarea id="prompt" maxlength="2000" rows="2" aria-label="应用需求" placeholder="${edit ? '描述你想修改的地方…' : '描述你的应用想法，例如：帮我做一个极简的番茄钟…'}"></textarea>
 <div class="row"><div class="flex">${!edit ? btn('import', 'plus', '导入 HTML 文件') + '<input id="file" type="file" accept=".html,.htm" hidden><i class="divider"></i>' : ''}<button id="mode" class="button">${modeLabel()}</button><select id="framework" aria-label="应用框架"><option value="html">HTML</option><option value="react">React</option></select></div>
 <div class="flex">${edit ? '' : btn('inspire', 'dice', '随机填入一个示例', '换个灵感')}<button id="send" aria-label="生成应用" title="生成应用">${icon('up', 23)}</button></div></div></div><p id="issue" role="alert"></p>`;
}
function bindComposer() {
  const input = $('prompt');
  const picker=$('framework');
  picker.value=latest()?.framework||'html';picker.hidden=!cloud;
  on('mode', choose);
  input.oninput = () => {
    if(cloud && frameworkFor(input.value,'html')==='react')picker.value='react';
    $('issue').textContent = '';
    $('send').classList.toggle('ready', !!input.value.trim());
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $('send').click();
    }
  };
  on('send', () => {
    if (controller) {
      controller.abort();
      return;
    }
    if (!input.value.trim()) {
      input.focus();
      return notify('先写一句应用需求，或从画廊选一个示例。');
    }
    generate(input.value.trim(), cloud);
  });
  if (!$('import')) return;
  on('import', () => $('file').click());
  $('file').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 250000) return notify('请导入 250 KB 以内的单文件 HTML');
    const html = await f.text();
    if (!/<html\b/i.test(html) || html.length > 90000)
      return notify('请提供 9 万字符以内的完整 HTML 文档');
    await commit(
      '导入 ' + f.name,
      {
        title: f.name.replace(/\.html?$/i, '').slice(0, 40),
        summary: '文件已导入。可在源码面板中编辑。',
        html,
      },
      '文件',
    );
  };
  let sample = -1;
  on('inspire', () => {
    sample = (sample + 1) % catalog.length;
    input.value = catalog[sample][3];
    input.oninput();
    input.focus();
  });
}
async function home() {
  project = null;
  screen = 'desktop';
  document.title = 'Pico · 应用工作台';
  app.innerHTML = `<div class="home"><header class="nav row"><div class="brand">${brand}</div><div class="flex tools">${btn('guide', 'book', '使用指南', '使用指南')}${btn('theme', document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', '切换明暗模式')}<i class="divider"></i><button id="avatar" aria-label="我的项目" title="我的项目">P</button></div></header>
 <main class="landing"><div class="intro">${hero}<h1>今天，想做点<span>什么？</span></h1></div>
 <div class="boxwrap">${composer()}</div>
 <section class="library"><div class="row"><div class="flex tabs">${btn('gallery', 'grid', '灵感画廊', '灵感画廊')}${btn('mine', 'folder', '我的项目', '我的项目')}</div>${btn('shuffle', 'refresh', '换一组', '换一组')}</div><div class="cards" id="cards"></div></section></main></div>`;
  bindComposer();
  on('guide', help);
  on('theme', () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    localStorage.picoTheme = document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('theme').innerHTML = icon(dark ? 'sun' : 'moon');
  });
  on('avatar', () => {
    $('mine').click();
    $('cards').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  on('mine', () => (location.hash = 'projects'));
  on('gallery', () => (location.hash = 'home'));
  on('shuffle', () => {
    group = 1 - group;
    gallery();
  });
  if (location.hash === '#projects') await projects();
  else gallery();
}
function gallery() {
  $('gallery').classList.add('active');
  const rows = catalog.slice(group * 4, group * 4 + 4);
  $('cards').innerHTML = rows
    .map(
      ([id, title, cat]) =>
        `<button class="card" id="${id}"><div class="thumb"><iframe sandbox="allow-scripts" tabindex="-1" aria-hidden="true" title="${title}缩略图" width="820" height="535"></iframe><span class="try">使用示例 ${icon('arrow', 16)}</span></div><div class="row"><b>${title}</b><small>${cat}</small></div></button>`,
    )
    .join('');
  observing?.disconnect();
  observing = new ResizeObserver((entries) =>
    entries.forEach(({ target, contentRect }) => {
      target.firstElementChild.style.transform = 'scale(' + contentRect.width / 820 + ')';
    }),
  );
  for (const [id, , , prompt] of rows) {
    const thumb = $(id).querySelector('.thumb');
    thumb.firstElementChild.srcdoc = wrap(
      compile(prompt).html.replace(
        '</head>',
        '<style>html{scrollbar-width:none}body{overflow:hidden}</style></head>',
      ),
      null,
      uid(),
    );
    observing.observe(thumb);
    on(id, () => generate(prompt, false));
  }
}
async function projects() {
  $('mine').classList.add('active');
  $('shuffle').hidden = true;
  const rows = (await db.list()).sort((a, b) => b.time - a.time);
  if (!$('cards')) return;
  $('cards').innerHTML =
    rows
      .map(
        (p) =>
          `<article class="project"><button class="open" id="p${p.id}">${icon('layers', 26)}<b>${esc(p.title)}</b><small>${stamp(p.time)}　·　v${p.versions.length}</small></button>${btn('del' + p.id, 'trash', '删除项目')}</article>`,
      )
      .join('') || '<div class="empty">还没有项目。生成应用后，会自动保存在这里。</div>';
  for (const p of rows) {
    on('p' + p.id, () => (location.hash = p.id));
    on('del' + p.id, () => {
      dialog(
        '删除「' + p.title + '」？',
        '<p>将同时删除本地版本和预览数据，无法撤销。</p><button class="solid danger" id="confirm">确认删除</button>',
      );
      on('confirm', async () => {
        await db.remove(p.id);
        modal.close();
        await projects();
      });
    });
  }
}
async function commit(prompt, result, source) {
  const current = route;
  const now = Date.now();
  const next = {
    id: project?.id || uid(),
    title: result.title,
    time: now,
    versions: [...(project?.versions || []), { ...result, prompt, time: now, source }],
  };
  await db.put(next);
  if (current !== route) return;
  if (project) {
    project = next;
    workspace();
  } else location.hash = next.id;
}
async function generate(prompt, online) {
  if (controller) return;
  if (!isReact(latest()) && $('source') && $('source').value !== latest().html) return notify('请先运行源码以保存改动。');
  const ctl = (controller = new AbortController()),
    previous = previousSource(latest());
  const framework=frameworkFor(prompt,$('framework').value);
  const send = $('send'),
    issue = $('issue'),
    input = $('prompt');
  const progress = (msg) => {
    issue.textContent = msg;
    issue.className = 'progress';
  };
  send.innerHTML = icon('stop');
  send.title = '停止生成';
  send.setAttribute('aria-label', '停止生成');
  input.disabled = true;
  if ($('source')) $('source').readOnly = true;
  $('mode').disabled = $('framework').disabled = true;
  if ($('import')) $('import').disabled = $('inspire').disabled = true;
  try {
    if(!online && isReact(latest()))throw Error('本地模板只能编辑 HTML 项目，请选择 Atoms AI 续改 React。');
    const result = online
      ? await ask(prompt, previous, ctl.signal, progress, framework)
      : compile(prompt, previous);
    if(online){
      if(result.framework!==framework)throw Error('应用类型不匹配，未保存。');
      progress('隔离检查首次渲染…');
      const nonce=uid(),data=project?await db.readState(project.id):null;
      await preflight(wrap(documentOf(result),data,nonce),nonce,ctl.signal,isReact(result));
    }
    if (!ctl.signal.aborted) await commit(prompt, result, online ? model : '本地模板');
  } catch (e) {
    issue.className = '';
    issue.textContent = ctl.signal.aborted ? '已停止生成。' : e.message;
    input.value = prompt;
  } finally {
    if (controller === ctl) controller = null;
    send.innerHTML = icon('up', 23);
    send.title = '生成应用';
    send.setAttribute('aria-label', '生成应用');
    input.disabled = false;
    if ($('source')) $('source').readOnly = isReact(latest());
    if ($('mode')) $('mode').disabled = $('framework').disabled = false;
    if ($('import')) $('import').disabled = $('inspire').disabled = false;
  }
}
function workspace() {
  document.title = project.title + ' · Pico';
  const versions = project.versions;
  app.innerHTML = `<div class="studio"><header class="nav row"><div class="flex left">${btn('home', 'back', '返回我的项目')}<img src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PGcgZmlsbD0iIzcyNTFmNSIgdHJhbnNmb3JtPSJyb3RhdGUoLTEyIDMyIDMyKSI+PHJlY3QgeD0iMjEiIHdpZHRoPSIyMiIgaGVpZ2h0PSI2NCIgcng9IjExIi8+PHJlY3QgeD0iMjEiIHdpZHRoPSIyMiIgaGVpZ2h0PSI2NCIgcng9IjExIiB0cmFuc2Zvcm09InJvdGF0ZSg0NSAzMiAzMikiLz48cmVjdCB4PSIyMSIgd2lkdGg9IjIyIiBoZWlnaHQ9IjY0IiByeD0iMTEiIHRyYW5zZm9ybT0icm90YXRlKDkwIDMyIDMyKSIvPjxyZWN0IHg9IjIxIiB3aWR0aD0iMjIiIGhlaWdodD0iNjQiIHJ4PSIxMSIgdHJhbnNmb3JtPSJyb3RhdGUoMTM1IDMyIDMyKSIvPjxnIGZpbGw9IndoaXRlIj48ZWxsaXBzZSBjeD0iMjUiIGN5PSIzMiIgcng9IjQiIHJ5PSI4Ii8+PGVsbGlwc2UgY3g9IjM5IiBjeT0iMzIiIHJ4PSI0IiByeT0iOCIvPjwvZz48L2c+PC9zdmc+DQo=" alt="Pico" width="28"><b>${esc(project.title)}</b>${btn('history', 'history', '版本记录', 'v' + versions.length)}</div>
 <div class="flex">${btn('talk', 'chat', '对话', '对话')}<button id="zip" class="button" title="下载 React 工程 ZIP">ZIP</button>${btn('export', 'download', '导出 HTML', '导出 HTML', 'solid')}</div></header>
 <main class="workspace"><aside><div id="chat">${versions.map((v, i) => `<div class="user">${esc(v.prompt)}</div><div class="reply"><b class="flex"><img src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PGcgZmlsbD0iIzcyNTFmNSIgdHJhbnNmb3JtPSJyb3RhdGUoLTEyIDMyIDMyKSI+PHJlY3QgeD0iMjEiIHdpZHRoPSIyMiIgaGVpZ2h0PSI2NCIgcng9IjExIi8+PHJlY3QgeD0iMjEiIHdpZHRoPSIyMiIgaGVpZ2h0PSI2NCIgcng9IjExIiB0cmFuc2Zvcm09InJvdGF0ZSg0NSAzMiAzMikiLz48cmVjdCB4PSIyMSIgd2lkdGg9IjIyIiBoZWlnaHQ9IjY0IiByeD0iMTEiIHRyYW5zZm9ybT0icm90YXRlKDkwIDMyIDMyKSIvPjxyZWN0IHg9IjIxIiB3aWR0aD0iMjIiIGhlaWdodD0iNjQiIHJ4PSIxMSIgdHJhbnNmb3JtPSJyb3RhdGUoMTM1IDMyIDMyKSIvPjxnIGZpbGw9IndoaXRlIj48ZWxsaXBzZSBjeD0iMjUiIGN5PSIzMiIgcng9IjQiIHJ5PSI4Ii8+PGVsbGlwc2UgY3g9IjM5IiBjeT0iMzIiIHJ4PSI0IiByeT0iOCIvPjwvZz48L2c+PC9zdmc+DQo=" width="23" alt="">Pico <small>${esc(v.source)}</small></b><p>${esc(v.summary)}</p><button data-version="${i}" class="version row">${icon('code')}<span>${esc(v.title)}</span><small>v${i + 1}</small></button></div>`).join('')}</div>
 <div class="bottom">${composer(true)}</div></aside><section id="viewer">
 <div class="bar row"><div class="flex segmented">${btn('preview', 'preview', '预览', '预览', 'active')}${btn('code', 'code', '源码', '源码')}</div>
 <div class="flex controls">${btn('desktop', 'desktop', '桌面尺寸')}${btn('phone', 'phone', '手机尺寸')}<i class="divider"></i>${btn('reload', 'refresh', '刷新预览')}${btn('expand', 'full', '切换大屏预览')}</div><select id="files" aria-label="源码文件" hidden></select>${btn('apply', 'check', '运行并保存', '运行并保存', 'solid')}</div>
 <div id="historyBanner" class="row" hidden><span id="old"></span><div class="flex"><button id="cancel">返回最新版</button><button id="restore" class="solid">恢复此版本</button></div></div>
 <div id="error" hidden></div><div class="stage"><iframe id="frame" title="应用预览" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe><textarea id="source" aria-label="HTML 源码" spellcheck="false" hidden></textarea></div>
 </section></main></div>`;
  bindComposer();
  $('chat').scrollTop = $('chat').scrollHeight;
  bindVersion(latest(),versions,notify);
  on('home', () => (location.hash = 'projects'));
  on('export', () => download(project));
  on('talk', () => app.firstChild.classList.toggle('talking'));
  on('expand', () => $('viewer').classList.toggle('big'));
  on('history', historyDialog);
  document.querySelectorAll('[data-version]').forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.version == versions.length - 1) historyDialog();
        else inspect(+b.dataset.version);
      }),
  );
  on('desktop', () => resize('desktop'));
  on('phone', () => resize('phone'));
  on('reload', preview);
  on('cancel', () => inspect(null));
  on('restore', async () => {
    if (controller) return;
    const v = versions[previewing];
    await commit(
      '恢复 v' + (previewing + 1),
      { title: v.title, framework:v.framework, files:v.files, html:v.html, summary: '已恢复旧版源码，保留原有版本和应用数据。' },
      '版本记录',
    );
  });
  on('preview', () => view(false));
  on('code', () => view(true));
  on('apply', async () => {
    if (controller) return;
    const html = $('source').value;
    if (html === latest().html) return view(false);
    if (!html.trim() || html.length > 90000) return notify('源码不能为空，且须在 9 万字符内。');
    const title = html.match(/<title>(.*?)<\/title>/i)?.[1]?.slice(0, 40) || project.title;
    await commit('手动编辑源码', { title, html, summary: '已运行并保存新版本。' }, '编辑器');
  });
  resize(screen);
  inspect(null);
}
function view(code) {
  $('source').hidden = !code;
  $('apply').hidden=!code||isReact(latest());
  $('files').hidden=!code||!isReact(latest());
  $('frame').hidden = code;
  document.querySelector('.controls').hidden = code;
  $('preview').classList.toggle('active', !code);
  $('code').classList.toggle('active', code);
  if (code) $('source').focus();
}
function historyDialog() {
  dialog(
    '版本记录',
    '<div class="stack">' +
      project.versions
        .map(
          (v, i) =>
            `<button class="choice" data-index="${i}"><b>v${i + 1}　${esc(v.title)}</b><small>${stamp(v.time)} · ${esc(v.prompt.slice(0, 52))}</small></button>`,
        )
        .reverse()
        .join('') +
      '</div>',
  );
  modal.querySelectorAll('[data-index]').forEach(
    (b) =>
      (b.onclick = () => {
        modal.close();
        inspect(+b.dataset.index === project.versions.length - 1 ? null : +b.dataset.index);
      }),
  );
}
function inspect(index) {
  if (controller && index !== null) return;
  previewing = index;
  const past = index !== null;
  $('zip').disabled=past;
  $('historyBanner').hidden = !past;
  $('old').textContent = '查看 v' + (index + 1) + ' · 操作不保存';
  $('prompt').disabled = $('send').disabled = $('code').disabled = $('export').disabled = past;
  app.firstChild.classList.remove('talking');
  view(false);
  preview();
}
function resize(size) {
  screen = size;
  for (const key of ['desktop', 'phone']) $(key).classList.toggle('picked', key === size);
  $('frame').classList.toggle('mobile', size === 'phone');
}
async function preview() {
  const frame = $('frame'),
    current = (token = uid());
  $('error').hidden = true;
  const html = documentOf(project.versions[previewing] || latest());
  const data = await db.readState(project.id);
  if (current === token) frame.srcdoc = wrap(html, data, token);
}
window.addEventListener('message', async (e) => {
  if (
    !project ||
    e.source !== $('frame')?.contentWindow ||
    e.origin !== 'null' ||
    e.data?.token !== token
  )
    return;
  const { type, value } = e.data;
  if (type === 'error') {
    $('error').hidden = false;
    $('error').textContent = '预览错误 · ' + String(value).slice(0, 260);
    if (model && previewing === null) {
      const fix = document.createElement('button');
      fix.textContent = '填入修复请求';
      fix.onclick = () => {
        $('prompt').value = '请修复预览错误：' + String(value).slice(0, 260);
        $('prompt').focus();
        app.firstChild.classList.add('talking');
      };
      $('error').append(fix);
    }
  }
  if (type === 'save' && previewing === null) {
    try {
      const raw = JSON.stringify(value);
      if (raw.length > 500000) throw Error();
      await db.saveState(project.id, JSON.parse(raw));
    } catch {
      notify('预览数据无法保存，请检查数据格式或大小。');
    }
  }
});
async function navigate() {
  const current = ++route;
  token = null;
  observing?.disconnect();
  controller?.abort();
  controller = null;
  modal.close();
  const id = location.hash.slice(1);
  if (!id || ['home', 'projects'].includes(id)) return home();
  const p = await db.get(id);
  if (current !== route) return;
  if (!p) {
    location.hash = 'home';
    return;
  }
  project = p;
  workspace();
}
window.addEventListener('hashchange', navigate);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('viewer')?.classList.remove('big');
});
window.addEventListener('unhandledrejection', (e) =>
  notify('操作失败，请检查浏览器存储空间。' + (e.reason?.message || '')),
);
model = 'Atoms AI';
cloud = true;
navigate();
