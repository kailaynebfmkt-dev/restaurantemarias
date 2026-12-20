import { json, erro, lerJSON } from '../lib/http.js';
import { exigirLogin } from '../lib/auth.js';
import { lerJSON as lerArm, gravarJSON } from '../lib/armazenamento.js';
import { normalizarFixos } from '../lib/dia.js';

export default async function handler(req, res) {
  if (!exigirLogin(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return json(res, 200, normalizarFixos(await lerArm('config/fixos.json')));
  if (req.method === 'PUT') {
    let corpo; try { corpo = await lerJSON(req, 100_000); } catch { return erro(res, 400, 'Pedido inválido.'); }
    const f = normalizarFixos(corpo);
    await gravarJSON('config/fixos.json', f);
    return json(res, 200, f);
  }
  return erro(res, 405, 'Método não permitido.');
}
