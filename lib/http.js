// Auxiliares HTTP em Node puro (funcionam na Vercel e no servidor local de teste).
export function responder(res, status, corpo, cabecalhos = {}) {
  const ehTexto = typeof corpo === 'string';
  const buf = Buffer.isBuffer(corpo) ? corpo : Buffer.from(ehTexto ? corpo : JSON.stringify(corpo));
  res.statusCode = status;
  if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', Buffer.isBuffer(corpo) ? 'application/octet-stream' : ehTexto ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8');
  for (const [k, v] of Object.entries(cabecalhos)) res.setHeader(k, v);
  res.setHeader('Content-Length', buf.length);
  res.end(buf);
}
export const json = (res, status, obj, cab) => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); responder(res, status, obj, cab); };
export const erro = (res, status, mensagem) => { res.setHeader('Cache-Control', 'no-store'); json(res, status, { erro: mensagem }); };

export async function lerCorpo(req, limite = 4 * 1024 * 1024) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body);
  if (req.body && typeof req.body === 'object' && !(typeof req.on === 'function' && req.readable)) return Buffer.from(JSON.stringify(req.body));
  const partes = []; let total = 0;
  for await (const p of req) {
    total += p.length;
    if (total > limite) { const e = new Error('grande'); e.codigo = 'GRANDE'; throw e; }
    partes.push(p);
  }
  return Buffer.concat(partes);
}
export async function lerJSON(req, limite = 1024 * 1024) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  const b = await lerCorpo(req, limite);
  try { return JSON.parse(b.toString('utf8') || '{}'); } catch { const e = new Error('json'); e.codigo = 'JSON'; throw e; }
}
