import { strToU8, zipSync } from 'fflate';

export const isReact = v => v?.framework === 'react';
export const previousSource = v => isReact(v) ? JSON.stringify({framework:'react',files:v.files}) : v?.html || '';
export const frameworkFor = (prompt, selected) => /(?:^|[^a-z])react(?![a-z])/i.test(prompt) ? 'react' : selected;
const mount = `createRoot(document.getElementById('root')).render(React.createElement(App));`;
const entry = `import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.js';
import './style.css';
window.pico={load(){try{return JSON.parse(localStorage.getItem('pico'))}catch{return null}},save(v){localStorage.setItem('pico',JSON.stringify(v))}};
${mount}`;
const head = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
const root = '</head><body><div id="root"></div>';
export function sources(v){
  return {
    'src/App.js':`import React from 'react';\n${v.files['App.js']}\nexport default App;`,
    'src/style.css':v.files['style.css'],
    'src/main.js':entry,
    'index.html':head+root+'<script type="module" src="/src/main.js"></script></body></html>',
    'package.json':JSON.stringify({name:'pico-react',private:true,type:'module',scripts:{dev:'vite',build:'vite build'},dependencies:{react:'18.3.1','react-dom':'18.3.1'},devDependencies:{vite:'5.4.21'}},null,2),
    'README.md':'# Pico React\n使用 Node.js 20 或 22。审查源码后运行 npm install，再运行 npm run dev。npm run build 构建静态应用。只包含源码，不含浏览器数据、凭据或任务记录。\n'
  };
}
export function archive(v){return zipSync(Object.fromEntries(Object.entries(sources(v)).map(([k,s])=>[k,strToU8(s)])))}
export function standalone(v,react,dom){
  if(!isReact(v)) return v.html;
  const script=s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'\n</script>';
  return head+'<style>'+v.files['style.css'].replace(/<\/style/gi,'<\\/style')+'</style>'+root+script(react)+script(dom)+script(`(()=>{'use strict';const {createRoot}=ReactDOM;\n${v.files['App.js']}\n${mount}})();`)+'</body></html>';
}
