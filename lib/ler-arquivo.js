// Recebe o arquivo anexado e devolve os dias lidos. Ordem: regras (Word/PDF com texto) → IA (foto, PDF escaneado, fora do padrão).
import mammoth from 'mammoth';
import { lerCardapioTexto } from './leitor-docx.js';
import { geminiConfigurado, lerTextoComIA, lerArquivoComIA } from './gemini.js';
import { limparLista, limparItem } from './texto.js';
import { dataValida, indiceDia, nomeDia } from './datas.js';

const NOMES_IDX = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const PROTEINA = /(carne|frango|peixe|costel|strogon|bife|porco|su[íi]n|lombo|fil[eé]|bov|camar|lingui|galinha|feijoada|parmegiana|picanha|pernil|cordeiro|iscas?|coxa|assado|empanado|fricass)/i;
const NAO_PRATO = /(molho\b|pur[êe]|ratatouille|moranga|pizza|batata|salada|pastel|bolinho|arroz|feij)/i;

// delivery não vem no documento da cozinha: sugere 3 pratos principais do próprio buffet (a cliente confere na tela)
export function sugerirDelivery(dia) {
  const pool = [...dia.quentes, ...dia.grelhados.filter(g => /bife|frango|chuleta|costel/i.test(g))];
  const principais = pool.filter(i => PROTEINA.test(i) && !NAO_PRATO.test(i));
  const outros = dia.quentes.filter(i => !principais.includes(i) && !NAO_PRATO.test(i) && !/lasanha/i.test(i));
  return [...principais, ...outros].slice(0, 3).map(p => ({ prato: p, acompanha: '' }));
}

function paraDia(r) {
  const idx = typeof r.diaSemana === 'number' ? r.diaSemana : indiceDia(r.diaSemana);
  if (idx < 1 || idx > 5) return null;
  const buffetGenerico = Array.isArray(r.buffet) ? r.buffet : [];
  const dia = {
    semana: Number.isFinite(Number(r.semana)) && Number(r.semana) > 0 ? Number(r.semana) : null,
    diaSemana: NOMES_IDX[idx],
    data: dataValida(r.data) ? r.data : null,
    quentes: limparLista(r.quentes ?? buffetGenerico),
    guarnicoes: limparLista(r.guarnicoes),
    grelhados: limparLista(r.grelhados),
    saladasDia: limparLista(r.saladasDia ?? r.saladas),
    sobremesasDia: limparLista(r.sobremesasDia ?? r.sobremesas),
    delivery: (Array.isArray(r.delivery) ? r.delivery : []).slice(0, 3)
      .map(o => ({ prato: limparItem(typeof o === 'string' ? o : o && o.prato), acompanha: String((o && o.acompanha) ?? '').trim().slice(0, 120) })).filter(o => o.prato),
  };
  if (!dia.quentes.length && !dia.guarnicoes.length && !dia.grelhados.length && !dia.delivery.length) return null;
  dia.deliverySugerido = false;
  if (!dia.delivery.length) { dia.delivery = sugerirDelivery(dia); dia.deliverySugerido = dia.delivery.length > 0; }
  return dia;
}

const tipoDe = (nome, buf) => {
  const n = String(nome || '').toLowerCase();
  if (/\.docx$/.test(n) || (buf[0] === 0x50 && buf[1] === 0x4b)) return 'docx';
  if (/\.pdf$/.test(n) || buf.subarray(0, 4).toString() === '%PDF') return 'pdf';
  if (/\.(jpe?g)$/.test(n) || (buf[0] === 0xff && buf[1] === 0xd8)) return 'image/jpeg';
  if (/\.png$/.test(n) || buf.subarray(1, 4).toString() === 'PNG') return 'image/png';
  if (/\.webp$/.test(n)) return 'image/webp';
  if (/\.doc$/.test(n)) return 'doc';
  return null;
};

export class ErroLeitura extends Error { constructor(msg, codigo) { super(msg); this.codigo = codigo; } }

export async function lerArquivo(buf, nome) {
  const tipo = tipoDe(nome, buf);
  if (!tipo) throw new ErroLeitura('Esse tipo de arquivo não funciona. Envie Word (.docx), PDF ou foto (JPG/PNG).');
  if (tipo === 'doc') throw new ErroLeitura('Esse é um Word antigo (.doc). Abra no Word e use "Salvar como" → .docx, ou envie em PDF.');

  let dias = [], origem = 'regras', texto = '';
  if (tipo === 'docx') {
    try { texto = (await mammoth.extractRawText({ buffer: buf })).value || ''; }
    catch { throw new ErroLeitura('Não consegui abrir esse Word. Ele pode estar danificado ou protegido por senha.'); }
  } else if (tipo === 'pdf') {
    try {
      const { extractText, getDocumentProxy } = await import('unpdf');
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      texto = (await extractText(pdf, { mergePages: true })).text || '';
    } catch { texto = ''; }
  }

  if (texto) dias = lerCardapioTexto(texto).map(d => ({ ...d, diaSemana: d.diaSemana }));

  if (!dias.length) {
    origem = 'ia';
    if (!geminiConfigurado()) {
      const e = new ErroLeitura('', 'SEM_CHAVE');
      e.message = tipo === 'docx' || (tipo === 'pdf' && texto.replace(/\s/g, '').length > 80)
        ? 'Não encontrei os dias (Segunda, Terça… com "SEMANA 1") nesse arquivo. Confira se é o cardápio certo. (Para ler formatos diferentes, a agência precisa ligar o leitor de IA.)'
        : 'Esse arquivo é uma imagem/PDF escaneado, e o leitor de imagens ainda não foi ligado no sistema. Envie o cardápio em Word (.docx) ou peça ajuda à agência.';
      throw e;
    }
    const r = texto.replace(/\s/g, '').length > 80 ? await lerTextoComIA(texto)
      : await lerArquivoComIA(buf, tipo === 'pdf' ? 'application/pdf' : tipo);
    dias = (Array.isArray(r && r.dias) ? r.dias : []).filter(Boolean);
  }

  const saida = dias.map(paraDia).filter(Boolean);
  if (!saida.length) throw new ErroLeitura('Não consegui encontrar nenhum dia de cardápio nesse arquivo.');
  return { origem, dias: saida };
}
export { nomeDia };
