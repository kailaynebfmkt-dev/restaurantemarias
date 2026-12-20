import { json, erro } from '../lib/http.js';
import { exigirLogin } from '../lib/auth.js';
import { listar, lerJSON as lerArm } from '../lib/armazenamento.js';
import { hojeBrasilia, somarDias } from '../lib/datas.js';

// Lista os cardápios publicados (de 14 dias atrás em diante) com indicação das artes prontas.
export default async function handler(req, res) {
  if (req.method !== 'GET') return erro(res, 405, 'Método não permitido.');
  if (!exigirLogin(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');
  const desde = somarDias(hojeBrasilia(), -14);
  const [nomes, artes] = await Promise.all([listar('cardapios/'), listar('artes/')]);
  const datas = nomes.map(n => (n.match(/cardapios\/(\d{4}-\d{2}-\d{2})\.json$/) || [])[1]).filter(d => d && d >= desde).sort();
  const dias = (await Promise.all(datas.map(d => lerArm(`cardapios/${d}.json`)))).filter(Boolean);
  const tem = new Set(artes);
  return json(res, 200, { hoje: hojeBrasilia(), dias: dias.map(d => ({ ...d, artes: { buffet: tem.has(`artes/${d.data}_buffet.png`), delivery: tem.has(`artes/${d.data}_delivery.png`) } })) });
}
