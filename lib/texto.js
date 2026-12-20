// Limpeza de nomes de pratos vindos do documento da cozinha (sem inventar nada).
const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'com', 'ao', 'à', 'na', 'no', 'em', 'a', 'o']);

export function limparItem(bruto) {
  let t = String(bruto ?? '').replace(/[ ​]/g, ' ');
  t = t.replace(/\(\s*(gn\s*)?(grande|pequen[oa]|m[eé]dio|g)\s*\)/gi, ' ')   // (GN GRANDE), (GRANDE)
       .replace(/\(\s*gn\s*\)/gi, ' ')
       .replace(/\bc\/\s*/gi, 'com ')                                         // C/ → com
       .replace(/^[\s\-–•*·.\d)]+(?=[A-Za-zÀ-ú])/, '')                       // marcadores no começo
       .replace(/\s+/g, ' ').trim();
  t = t.replace(/\s+(m|gn|g)$/i, '').trim();                                  // código da cozinha no fim ("… M")
  t = t.replace(/[\s,;:.\-–]+$/, '').trim();
  if (!t) return '';
  const letras = t.replace(/[^A-Za-zÀ-ú]/g, '');
  const maiusc = letras.replace(/[^A-ZÀ-Ý]/g, '').length;
  if (letras.length >= 3 && maiusc / letras.length > 0.6) {                   // TUDO EM MAIÚSCULAS → frase normal
    t = t.toLowerCase();
    t = t[0].toUpperCase() + t.slice(1);
  } else if (t[0] !== t[0].toUpperCase()) {
    t = t[0].toUpperCase() + t.slice(1);
  }
  if (t.length > 120) { t = t.slice(0, 120); const i = t.lastIndexOf(' '); if (i > 60) t = t.slice(0, i); }  // corta no fim de uma palavra
  return t;
}

// limpa uma lista, tira vazios e repetidos (ignorando maiúsculas/acentos)
export function limparLista(itens, { limiteItens = 40 } = {}) {
  const visto = new Set(), saida = [];
  for (const it of Array.isArray(itens) ? itens : []) {
    const t = limparItem(typeof it === 'string' ? it : (it && it.nome) || '');
    if (!t) continue;
    const k = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (visto.has(k)) continue;
    visto.add(k); saida.push(t);
    if (saida.length >= limiteItens) break;
  }
  return saida;
}

export { MINUSCULAS };
