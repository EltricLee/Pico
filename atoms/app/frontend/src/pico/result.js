export function validateDocument(html) {
  if (typeof html !== 'string' || html.length > 90000 || !/<html\b/i.test(html) || !/<\/html>/i.test(html)) throw Error('缺少完整的 HTML 文档');
  if (/<(script|iframe)\b[^>]*\bsrc\s*=|<link\b[^>]*href\s*=/i.test(html)) throw Error('请把外部依赖改为内联实现');
}
export function resultOf(data) {
  const {title,summary,task,framework,files,html}=data??{};
  if(!title || !summary || task?.status!=='ok' || task.cleanup!=='reaped' || task.exit!==0 || !task.taskId) throw Error('未取得有效的隔离执行记录，未保存。');
  if (!['wasm','seccomp'].includes(task.isolation) || task.hostAPI !== 'not-exposed' ||
      (task.isolation === 'wasm' ? task.network !== 'not-exposed' || task.filesystem !== 'not-exposed' :
        task.network !== 'socket:EPERM' || task.filesystem !== 'open:EPERM')) throw Error('隔离记录不完整，未保存。');
  if(framework==='react'){
    if(typeof files?.['App.js']!=='string'||typeof files?.['style.css']!=='string') throw Error('React 源文件不完整。');
    return {title,summary,task,framework,files};
  }
  validateDocument(html);
  return {title,summary,task,framework:'html',html};
}
