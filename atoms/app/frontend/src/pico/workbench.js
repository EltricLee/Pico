import react from './react.production.txt?raw';
import dom from './dom.production.txt?raw';
import {archive,isReact,sources,standalone} from './project.js';

export const documentOf=v=>standalone(v,react,dom);
export function saveFile(blob,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=name.replace(/[\\/:*?"<>|]/g,'_');
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
export function bindVersion(v,versions,notify){
  const editor=document.getElementById('source');
  const select=document.getElementById('files');
  const zip=document.getElementById('zip');
  zip.hidden=!isReact(v);
  if(isReact(v)){
    const files=sources(v);
    for(const name of Object.keys(files))select.add(new Option(name,name));
    select.onchange=()=>{editor.value=files[select.value]};
    select.onchange();editor.readOnly=true;
    editor.setAttribute('aria-label','React 工程源码');
    zip.onclick=()=>saveFile(new Blob([archive(v)],{type:'application/zip'}),v.title+'.zip');
  }else editor.value=v.html;
  document.querySelectorAll('[data-version]').forEach((button,i)=>{
    const t=versions[i].task;
    if(!t)return;
    const details=document.createElement('details');details.className='execution';
    const title=document.createElement('summary');title.textContent=`${t.mode} · ${t.status} · ${t.elapsed} ms`;
    const info=document.createElement('pre');info.textContent=JSON.stringify(t,null,2);
    const copy=document.createElement('button');copy.textContent='复制任务记录';
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(info.textContent);notify('任务记录已复制')}catch{notify('请选中记录手动复制')}};
    const boundary = t.isolation === 'wasm'
      ? 'WebAssembly 独立实例 + 任务进程 · guest 无网络、文件系统或宿主 API 访问能力，不是 OS 容器。'
      : t.isolation === 'seccomp' || t.network === 'socket:EPERM'
        ? 'Linux 内核过滤 · 独立进程，非 OS 容器' : '历史任务 · 独立进程';
    details.append(title,boundary,info,copy);button.before(details);
  });
}

// 只检查首屏。试运行帧的状态消息永远不会写回正式项目。
export function preflight(src,token,signal,reactMode){
  return new Promise((resolve,reject)=>{
    signal.throwIfAborted();
    const frame=document.createElement('iframe');frame.hidden=true;
    frame.sandbox='allow-scripts';frame.referrerPolicy='no-referrer';
    const fail=()=>finish(Error('试运行失败或超时，未保存新版本。'));
    const timer=setTimeout(fail,4000);
    function finish(error){
      clearTimeout(timer);window.removeEventListener('message',receive);signal.removeEventListener('abort',fail);frame.remove();
      if(error)reject(error);else resolve();
    }
    function receive(e){
      if(e.source!==frame.contentWindow||e.origin!=='null'||e.data?.token!==token)return;
      if(e.data.type==='error')fail();
      if(e.data.type==='ready')finish();
    }
    window.addEventListener('message',receive);signal.addEventListener('abort',fail,{once:true});
    const check=`<script>addEventListener('load',()=>setTimeout(()=>{const node=${reactMode?"document.getElementById('root')":"document.body"};parent.postMessage({token:${JSON.stringify(token)},type:node?.querySelector(':not(script,style)')||node?.innerText?.trim()?'ready':'error'},'*')},160))</script>`;
    frame.srcdoc=src+check;document.body.append(frame);
  });
}
