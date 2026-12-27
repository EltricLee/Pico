// Both backends return a single document. Source validation does not replace the iframe sandbox.
export function validateDocument(html) {
  if (
    typeof html !== 'string' ||
    html.length > 90000 ||
    !/<html\b/i.test(html) ||
    !/<\/html>/i.test(html)
  )
    throw Error('缺少完整的 HTML 文档');
  if (/<(script|iframe)\b[^>]*\bsrc\s*=|<link\b[^>]*href\s*=/i.test(html))
    throw Error('请把外部依赖改为内联实现');
}

export function resultOf(data) {
  validateDocument(data?.html);
  return {
    title: String(data.title || '新应用').slice(0, 36),
    summary: String(data.summary || '已生成，请在预览中试用。').slice(0, 500),
    html: data.html,
  };
}
