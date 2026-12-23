// Formato único de um dia do cardápio (usado pelo admin, pelo armazenamento, pelas artes e pelo site).
import { limparItem, limparLista } from './texto.js';
import { dataValida, nomeDia, ehFimDeSemana } from './datas.js';

export function normalizarDia(d) {
  if (!d || !dataValida(d.data)) throw new Error('Data inválida.');
  const delivery = (Array.isArray(d.delivery) ? d.delivery : []).slice(0, 3)
    .map(o => ({ prato: limparItem(o && o.prato), acompanha: String((o && o.acompanha) ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) }))
    .filter(o => o.prato);
  return {
    data: d.data,
    diaSemana: nomeDia(d.data),
    quentes: limparLista(d.quentes),
    guarnicoes: limparLista(d.guarnicoes),
    grelhados: limparLista(d.grelhados),
    saladasDia: limparLista(d.saladasDia ?? d.saladas),
    sobremesasDia: limparLista(d.sobremesasDia ?? d.sobremesas),
    delivery,
  };
}

export const diaTemBuffet = d => Boolean(d.quentes.length || d.guarnicoes.length || d.grelhados.length);

export const FIXOS_PADRAO = {
  saladas: ['Vagem', 'Alface americana', 'Tomate'],
  sobremesas: ['Torta de bolacha', 'Strogonoff de amendoim', 'Mousses de frutas'],
  whatsapp: '555195229307', // o da bio do Instagram do restaurante
  precos: { livre: 'R$ 37', grelhados: 'R$ 39', marmita: '' },
};

export function normalizarFixos(f) {
  const base = f && typeof f === 'object' ? f : {};
  let zap = String(base.whatsapp ?? FIXOS_PADRAO.whatsapp).replace(/\D/g, '');
  if (zap.length === 10 || zap.length === 11) zap = '55' + zap; // digitou só com DDD: completa com o código do Brasil
  const p = base.precos || {};
  const preco = (v, pad) => String(v ?? pad).replace(/\s+/g, ' ').trim().slice(0, 20);
  return {
    saladas: limparLista(base.saladas ?? FIXOS_PADRAO.saladas),
    sobremesas: limparLista(base.sobremesas ?? FIXOS_PADRAO.sobremesas),
    whatsapp: zap.length >= 10 && zap.length <= 15 ? zap : FIXOS_PADRAO.whatsapp,
    precos: { livre: preco(p.livre, FIXOS_PADRAO.precos.livre), grelhados: preco(p.grelhados, FIXOS_PADRAO.precos.grelhados), marmita: preco(p.marmita, '') },
  };
}

// o que de fato aparece: itens fixos + itens só do dia
export function juntar(fixos, dia, chave) {
  return limparLista([...(fixos[chave] || []), ...(dia[chave + 'Dia'] || [])]);
}

export function telefoneBonito(zap) {
  const n = String(zap).replace(/\D/g, '').replace(/^55/, '');
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  // 10 dígitos com 9 na frente do número (o da bio do Instagram, sem o 9 extra): mostra como celular, (51) 99522-9307
  if (n.length === 10 && n[2] === '9') return `(${n.slice(0, 2)}) 9${n.slice(2, 6)}-${n.slice(6)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return n;
}
export { ehFimDeSemana };
