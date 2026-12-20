import { json, erro } from '../lib/http.js';
import { lerJSON as lerArm, listar } from '../lib/armazenamento.js';
import { hojeBrasilia, ehFimDeSemana, nomeDia, nomeDiaLongo } from '../lib/datas.js';
import { normalizarFixos, juntar, diaTemBuffet } from '../lib/dia.js';

// API PÚBLICA do site: devolve o cardápio de HOJE (fuso de Brasília). Nunca devolve erro feio: o site decide o que mostrar.
export default async function handler(req, res) {
  if (req.method !== 'GET') return erro(res, 405, 'Método não permitido.');
  res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=120');
  res.setHeader('Access-Control-Allow-Origin', '*');
  const hoje = hojeBrasilia();
  try {
    const fixos = normalizarFixos(await lerArm('config/fixos.json'));
    const base = { data: hoje, dia: nomeDia(hoje), diaLongo: nomeDiaLongo(hoje), whatsapp: fixos.whatsapp, precos: fixos.precos };
    if (ehFimDeSemana(hoje)) return json(res, 200, { ...base, fimDeSemana: true });
    const d = await lerArm(`cardapios/${hoje}.json`);
    if (!d || (!diaTemBuffet(d) && !d.delivery.length)) return json(res, 200, { ...base, vazio: true });
    const nomesArtes = await listar('artes/' + hoje);
    const temBuffet = nomesArtes.includes(`artes/${hoje}_buffet.png`), temDelivery = nomesArtes.includes(`artes/${hoje}_delivery.png`);
    return json(res, 200, {
      ...base,
      buffet: {
        quentes: d.quentes, guarnicoes: d.guarnicoes, grelhados: d.grelhados,
        saladas: juntar(fixos, d, 'saladas'), sobremesas: juntar(fixos, d, 'sobremesas'),
      },
      delivery: d.delivery.map(o => ({ prato: o.prato, acompanhamentos: o.acompanha ? o.acompanha.split(/\s*[,;·]\s*/).filter(Boolean) : [] })),
      precos: fixos.precos,
      artes: { ...(temBuffet ? { buffet: '/api/arte?data=' + hoje + '&tipo=buffet' } : {}), ...(temDelivery ? { delivery: '/api/arte?data=' + hoje + '&tipo=delivery' } : {}) },
    });
  } catch (e) {
    console.error('cardapio', e && e.message);
    return json(res, 200, { data: hoje, vazio: true });
  }
}
