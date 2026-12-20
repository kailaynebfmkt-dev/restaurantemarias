// Lê o texto do cardápio (Word/PDF) por regras, sem IA, quando o documento segue o padrão da cozinha:
//   "SEGUNDA (SEMANA 1)" ... itens ... "GRELHADOS" ... itens ... "TERÇA (SEMANA 1)" ...
// Se não achar nenhum dia, devolve vazio e o chamador cai para a IA.
import { limparItem, limparLista } from './texto.js';
import { indiceDia } from './datas.js';

const CAB_DIA = /^\s*(segunda|ter[çc]a|quarta|quinta|sexta)(?:\s*-?\s*feira)?\b\s*[\-–:(]?\s*(?:semana\s*(\d+))?[^A-Za-zÀ-ú]*$/i;
const CAB_DIA_FRACO = /^\s*(segunda|ter[çc]a|quarta|quinta|sexta)(?:\s*-?\s*feira)?\s*[\-–:(]?\s*(?:semana\s*(\d+)\s*\)?)?\s*(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)?\s*\)?\s*:?$/i;
const SECOES = [
  [/^grelhad[oa]s?(?:\s+na\s+hora)?\s*:?$/i, 'grelhados'],
  [/^saladas?\s*:?$/i, 'saladas'],
  [/^sobremesas?\s*:?$/i, 'sobremesas'],
  [/^(delivery|marmitas?|marmitex|op[çc][õo]es\s+de\s+delivery)\s*:?$/i, 'delivery'],
  [/^(pratos?\s+quentes?|buffet|almo[çc]o)\s*:?$/i, 'pre'],
];
const GUARNICAO = /^(arroz|risoto|risotto|feij[aã]o|feij[oõ]es|lentilha|farofa|pur[êe]|batata\s+(frita|r[uú]stica|sauté|saute|palito)|polenta\s+frita|salpic[aã]o|legumes?\s+(na\s+manteiga|salteados?|refogados?))(?![A-Za-zÀ-ú])/i;

export function lerCardapioTexto(texto) {
  const linhas = String(texto || '').split(/\r?\n/).map(l => l.replace(/ /g, ' ').trim());
  const dias = [];
  let atual = null, secao = 'pre', semanaCorrente = 1, ultimoIdx = 0;

  for (const linha of linhas) {
    if (!linha) continue;
    const m = linha.match(CAB_DIA) || linha.match(CAB_DIA_FRACO);
    if (m && linha.length <= 40) {
      const idx = indiceDia(m[1]);
      let semana = m[2] ? Number(m[2]) : null;
      if (semana == null) { if (idx <= ultimoIdx && dias.length) semanaCorrente++; semana = semanaCorrente; }
      else semanaCorrente = semana;
      ultimoIdx = idx;
      atual = { semana, diaSemana: idx, pre: [], grelhados: [], saladas: [], sobremesas: [], delivery: [] };
      dias.push(atual); secao = 'pre';
      continue;
    }
    if (!atual) continue;
    const sec = SECOES.find(([re]) => re.test(linha));
    if (sec) { secao = sec[1]; continue; }
    if (/^obs(erva[çc][aã]o|\.|:)?\b/i.test(linha)) continue;
    atual[secao].push(linha);
  }

  return dias.map(d => {
    const pre = limparLista(d.pre), quentes = [], guarnicoes = [];
    for (const it of pre) (GUARNICAO.test(it) ? guarnicoes : quentes).push(it);
    return {
      semana: d.semana, diaSemana: d.diaSemana,
      quentes, guarnicoes,
      grelhados: limparLista(d.grelhados),
      saladas: limparLista(d.saladas),
      sobremesas: limparLista(d.sobremesas),
      delivery: d.delivery.map(l => limparItem(l.replace(/^op[çc][aã]o\s*\d+\s*[-–:.]?\s*/i, ''))).filter(Boolean).slice(0, 3).map(p => ({ prato: p, acompanha: '' })),
    };
  }).filter(d => d.quentes.length || d.guarnicoes.length || d.grelhados.length || d.delivery.length);
}
