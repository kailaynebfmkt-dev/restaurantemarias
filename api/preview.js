import { erro, lerJSON, responder } from '../lib/http.js';
import { exigirLogin } from '../lib/auth.js';
import { lerJSON as lerArm } from '../lib/armazenamento.js';
import { normalizarDia } from '../lib/dia.js';
import { normalizarFixos } from '../lib/dia.js';
import { renderizarArte } from '../lib/arte.js';

export const config = { maxDuration: 30 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return erro(res, 405, 'Método não permitido.');
  if (!exigirLogin(req, res)) return;
  let corpo; try { corpo = await lerJSON(req, 200_000); } catch { return erro(res, 400, 'Pedido inválido.'); }
  let dia; try { dia = normalizarDia(corpo.dia); } catch (e) { return erro(res, 400, e.message); }
  const tipo = corpo.tipo === 'delivery' ? 'delivery' : 'buffet';
  const fixos = normalizarFixos(corpo.fixos || await lerArm('config/fixos.json'));
  try {
    const png = await renderizarArte(tipo, dia, fixos);
    res.setHeader('Content-Type', 'image/png');
    return responder(res, 200, png, { 'Cache-Control': 'no-store' });
  } catch (e) { console.error('erro na arte', e); return erro(res, 500, 'Não consegui montar a prévia da arte.'); }
}
