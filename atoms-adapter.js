// This module is bundled only in the Atoms project, where the SDK is provided.
import { client } from '@/lib/api';

const errors = {
  400: '请检查需求和上版源码长度。',
  413: '上版源码过长，请精简后再试。',
  422: '需求或源码超出限制，请精简后再试。',
  429: '请求过多或达到额度限制，请稍后再试。',
  502: '未取得可用的完整 HTML，请简化需求再试。',
  503: 'Atoms 原生模型服务尚未就绪。',
  504: '生成超时，请缩短需求后再试。',
};
const knownDetails = new Set([
  '模型未返回完整 HTML，请精简需求后重试。',
  '文档包含外部资源或不支持的标签，请改为纯离线需求。',
  '检测到网络请求或页面跳转，请改为离线功能。',
  '已有生成任务，请稍后重试。',
  '原生模型服务尚未就绪。',
  '生成超时，请缩短需求后重试。',
  '原生模型调用失败，请稍后手动重试。',
]);
function statusOf(res) {
  const status = Number(res?.status ?? res?.statusCode ?? 0);
  return Number.isInteger(status) && status >= 400 && status <= 599 ? status : 0;
}
function errorFor(status, body) {
  if (typeof body?.detail === 'string' && knownDetails.has(body.detail)) return Error(body.detail);
  return Error(errors[status] || 'Atoms AI 暂未返回结果，请检查连接和额度。');
}
function decode(data) {
  if (typeof data === 'string') {
    try { return JSON.parse(data); } catch { return null; }
  }
  return data;
}
export async function invokeAtoms(url, init) {
  const { prompt, previous } = JSON.parse(init.body);
  const signal = init.signal;
  signal.throwIfAborted();
  let res;
  try {
    res = await client.apiCall.invoke({
      // Atoms production Lambda routes only /api/v1/* to FastAPI.
      url: url === '/api/generate' ? '/api/v1/generate' : url, method: 'POST', data: { prompt, previous },
      options: { timeout: 95000, signal },
    });
  } catch (e) {
    signal.throwIfAborted();
    throw errorFor(statusOf(e?.response) || statusOf(e), decode(e?.response?.data));
  }
  signal.throwIfAborted();
  const body = decode(res?.data ?? res);
  if (statusOf(res) || statusOf(body) || body?.detail || body?.success === false) {
    throw errorFor(statusOf(res) || statusOf(body), body);
  }
  const value = typeof body?.html === 'string' ? body : decode(body?.data ?? body?.result);
  if (statusOf(value) || value?.detail || value?.success === false) {
    throw errorFor(statusOf(value), value);
  }
  if (typeof value?.html !== 'string') {
    // Shape-only diagnostics: no response bodies, credentials or source are exposed.
    const shape = body === null ? 'null' : Array.isArray(body) ? 'array' : typeof body;
    throw Error('Atoms 返回的数据不是应用文档（' + shape + '），请检查接口响应格式。');
  }
  // Match the server validator's allowed whitespace before the closing angle bracket.
  const html = value.html.replace(/<\/html\s+>\s*$/i, '</html>');
  if (!/<html\b/i.test(html) || !/<\/html>/i.test(html)) {
    throw Error('Atoms 返回的 HTML 不完整，请精简需求后手动重试。');
  }
  return Response.json({title: value.title, summary: value.summary, html});
}
