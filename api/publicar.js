import { json, erro, lerJSON } from '../lib/http.js';
import { exigirLogin } from '../lib/auth.js';
import { gravarJSON, apagar, lerJSON as lerArm } from '../lib/armazenamento.js';
import { normalizarDia, normalizarFixos, diaTemBuffet } from '../lib/dia.js';
import { renderizarArte, temArteDelivery } from '../lib/arte.js';
import { gravarBytes } from '../lib/armazenamento.js';
import { ehFimDeSemana, dataValida } from '../lib/datas.js';

export const config = { maxDuration: 60 };

// POST { dias:[...] }  → guarda os cardápios aprovados (rápido).
// POST { gerar:"AAAA-MM-DD" } → gera e guarda as artes daquele dia (o painel chama dia por dia, com barra de progresso).
// DELETE ?data=AAAA-MM-DD → tira um dia do ar.
export default async function handler(req, res) {
  if (!exigirLogin(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'DELETE') {
    const data = new URL(req.url, 'http://x').searchParams.get('data');
    if (!dataValida(data)) return erro(res, 400, 'Data inválida.');
    await Promise.all([`cardapios/${data}.json`, `artes/${data}_buffet.png`, `artes/${data}_delivery.png`].map(c => apagar(c).catch(() => {})));
    return json(res, 200, { ok: true });
  }
  if (req.method !== 'POST') return erro(res, 405, 'Método não permitido.');
  let corpo; try { corpo = await lerJSON(req, 2 * 1024 * 1024); } catch { return erro(res, 400, 'Pedido inválido.'); }

  if (corpo.gerar) {
    if (!dataValida(corpo.gerar)) return erro(res, 400, 'Data inválida.');
    const dia = await lerArm(`cardapios/${corpo.gerar}.json`);
    if (!dia) return erro(res, 404, 'Esse dia não está publicado.');
    const fixos = normalizarFixos(await lerArm('config/fixos.json'));
    try {
      const saida = { buffet: false, delivery: false };
      if (diaTemBuffet(dia) || !temArteDelivery(dia)) { await gravarBytes(`artes/${dia.data}_buffet.png`, await renderizarArte('buffet', dia, fixos), 'image/png'); saida.buffet = true; }
      if (temArteDelivery(dia)) { await gravarBytes(`artes/${dia.data}_delivery.png`, await renderizarArte('delivery', dia, fixos), 'image/png'); saida.delivery = true; }
      else await apagar(`artes/${dia.data}_delivery.png`).catch(() => {});
      return json(res, 200, { ok: true, artes: saida });
    } catch (e) { console.error('erro ao gerar artes', e); return erro(res, 500, 'Não consegui gerar as artes desse dia.'); }
  }

  const lista = Array.isArray(corpo.dias) ? corpo.dias : [];
  if (!lista.length) return erro(res, 400, 'Não há nenhum dia para publicar.');
  if (lista.length > 31) return erro(res, 400, 'Dias demais de uma vez (máximo 31).');
  const dias = [];
  try {
    for (const d of lista) {
      const n = normalizarDia(d);
      if (ehFimDeSemana(n.data)) continue; // sábado e domingo não têm cardápio do dia
      if (!diaTemBuffet(n) && !n.delivery.length) continue;
      dias.push(n);
    }
  } catch (e) { return erro(res, 400, e.message); }
  if (!dias.length) return erro(res, 400, 'Nenhum dia de segunda a sexta com pratos para publicar.');
  const agora = new Date().toISOString();
  await Promise.all(dias.map(d => gravarJSON(`cardapios/${d.data}.json`, { ...d, publicadoEm: agora })));
  return json(res, 200, { ok: true, datas: dias.map(d => d.data) });
}
