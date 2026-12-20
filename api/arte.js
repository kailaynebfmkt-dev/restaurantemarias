import { erro, responder } from '../lib/http.js';
import { lerBytes } from '../lib/armazenamento.js';
import { dataValida, nomeDiaArquivo } from '../lib/datas.js';

// Entrega a arte guardada (pública: o site e a cliente usam o mesmo endereço). ?baixar=1 força o download com o nome certo.
export default async function handler(req, res) {
  if (req.method !== 'GET') return erro(res, 405, 'Método não permitido.');
  const q = new URL(req.url, 'http://x').searchParams;
  const data = q.get('data'), tipo = q.get('tipo') === 'delivery' ? 'delivery' : 'buffet';
  if (!dataValida(data)) return erro(res, 400, 'Data inválida.');
  const png = await lerBytes(`artes/${data}_${tipo}.png`);
  if (!png) return erro(res, 404, 'Essa arte ainda não foi gerada.');
  res.setHeader('Content-Type', 'image/png');
  const cab = { 'Cache-Control': 'public, max-age=60, s-maxage=60' };
  if (q.get('baixar')) cab['Content-Disposition'] = `attachment; filename="${data}_${nomeDiaArquivo(data)}_${tipo}.png"`;
  return responder(res, 200, png, cab);
}
