// 初始化用的 DOM 子集：树、属性、简单选择器、事件。无布局、Canvas 或真实计时器。
class Element {
  constructor(tag, attrs={}) {
    this.tagName=tag.toUpperCase(); this.attrs=attrs; this.children=[]; this.listeners={};
    this.style={setProperty:(k,v)=>{this.style[k]=v}};this.dataset={};
    this.id=attrs.id||'';this.className=attrs.class||'';this.value=attrs.value||'';this.text='';
    this.checked='checked' in attrs;
    for(const k of Object.keys(attrs)) if(k.startsWith('data-'))this.dataset[k.slice(5)]=attrs[k];
    const tokens=()=>new Set(this.className.split(/\s+/).filter(Boolean));
    const toggle=(k,v)=>{const t=tokens();const add=v??!t.has(k); if(add)t.add(k);else t.delete(k);this.className=[...t].join(' ');return add};
    this.classList={add:(...a)=>a.forEach(k=>toggle(k,true)),remove:(...a)=>a.forEach(k=>toggle(k,false)),contains:k=>tokens().has(k),toggle};
  }
  get textContent(){return this.text+this.children.map(x=>x.textContent).join('')}
  set textContent(v){this.children=[];this.text=String(v??'')}
  set innerHTML(v){this.textContent=v}
  get innerHTML(){return this.textContent}
  appendChild(n){n.parentNode=this;this.children.push(n);return n}
  append(...nodes){nodes.forEach(n=>this.appendChild(typeof n==='string'?document.createTextNode(n):n))}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this)}
  getAttribute(k){return this.attrs[k]??null}
  setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=v;if(k==='id')this.id=v}
  querySelectorAll(s){const out=[];for(const c of this.children){if(s[0]==='#'?c.id===s.slice(1):s[0]==='.'?c.classList.contains(s.slice(1)):c.tagName===s.toUpperCase())out.push(c);out.push(...c.querySelectorAll(s))}return out}
  querySelector(s){return this.querySelectorAll(s)[0]||null}
  addEventListener(name,cb){(this.listeners[name]??=[]).push(cb)}
  removeEventListener(name,cb){this.listeners[name]=(this.listeners[name]||[]).filter(x=>x!==cb)}
  dispatchEvent(e){e.target=this;for(const cb of this.listeners[e.type]||[])cb.call(this,e);this['on'+e.type]?.(e)}
}
const document=new Element('document');window.document=document;
document.createElement=t=>new Element(t);document.createTextNode=v=>{const n=new Element('text');n.textContent=v;return n};
document.getElementById=id=>document.querySelector('#'+id);
const tree=[document];for(const [parent,tag,attrs,text] of domData){const node=tree[parent].appendChild(new Element(tag,attrs));node.text=text;tree.push(node)}
document.body=document.querySelector('body');document.documentElement=document.querySelector('html');document.readyState='complete';
window.listeners={};for(const k of ['addEventListener','removeEventListener','dispatchEvent'])window[k]=Element.prototype[k].bind(window);
