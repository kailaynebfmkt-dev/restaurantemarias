// Datas sempre no fuso de Brasília (America/Sao_Paulo), em texto AAAA-MM-DD.
export const FUSO = 'America/Sao_Paulo';
const NOMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function hojeBrasilia(agora = new Date()) {
  if (process.env.MARIAS_HOJE_TESTE && !process.env.VERCEL) return process.env.MARIAS_HOJE_TESTE; // só para testes locais
  const p = {};
  new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(agora).forEach(x => { p[x.type] = x.value; });
  return `${p.year}-${p.month}-${p.day}`;
}

export function dataValida(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(iso + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

export function diaDaSemana(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); } // 0 = domingo

export function somarDias(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function nomeDia(iso) { return NOMES[diaDaSemana(iso)]; }                       // "terça"
export function nomeDiaLongo(iso) { const n = nomeDia(iso); return (n === 'sábado' || n === 'domingo') ? n[0].toUpperCase() + n.slice(1) : n[0].toUpperCase() + n.slice(1) + '-feira'; }
export function nomeDiaArquivo(iso) { return nomeDia(iso).normalize('NFD').replace(/[̀-ͯ]/g, ''); } // "terca"
export function dataCurta(iso) { return `${iso.slice(8)}/${iso.slice(5, 7)}`; }
export function dataPorExtenso(iso) { return `${Number(iso.slice(8))} de ${MESES[Number(iso.slice(5, 7)) - 1]}`; }
export function ehFimDeSemana(iso) { const d = diaDaSemana(iso); return d === 0 || d === 6; }

// índice do dia da semana a partir do nome ("segunda"=1 … "sexta"=5)
export function indiceDia(nome) {
  const n = String(nome || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const i = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'].findIndex(x => n.startsWith(x));
  return i;
}

// próxima segunda-feira (ou hoje, se hoje for segunda)
export function proximaSegunda(iso = hojeBrasilia()) {
  const d = diaDaSemana(iso);
  return somarDias(iso, d === 1 ? 0 : (8 - d) % 7);
}
