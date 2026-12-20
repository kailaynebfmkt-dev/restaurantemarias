// Artes de stories (1080×1920 PNG) feitas por TEMPLATE EM CÓDIGO (satori + resvg). Nada de IA geradora de imagem:
// o texto sai exatamente como foi aprovado. A fonte e o espaçamento se ajustam à quantidade de itens
// (medimos o texto com as fontes de verdade, então nunca corta nem sobrepõe).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import opentype from 'opentype.js';
import { nomeDiaLongo, dataPorExtenso, diaDaSemana } from './datas.js';
import { juntar, telefoneBonito } from './dia.js';

export const LARGURA = 1080, ALTURA = 1920;
const COR = { bordo: '#561010', bordoEscuro: '#3a0a0a', bordoClaro: '#6e1a16', ouro: '#E3B566', creme: '#FBEBD3', areia: '#EAD3B3', agua: '#2C6E86' };

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const ler = p => fs.readFileSync(path.join(RAIZ, p));
const cache = {};
const memo = (k, f) => (cache[k] ??= f());

const FONTES = [
  ['Playfair Display', 500, 'fonts/playfair-display-latin-500-normal.woff'],
  ['Playfair Display', 700, 'fonts/playfair-display-latin-700-normal.woff'],
  ['Montserrat', 500, 'fonts/montserrat-latin-500-normal.woff'],
  ['Montserrat', 600, 'fonts/montserrat-latin-600-normal.woff'],
  ['Montserrat', 700, 'fonts/montserrat-latin-700-normal.woff'],
];
const fontesSatori = () => memo('fs', () => FONTES.map(([name, weight, f]) => ({ name, weight, style: 'normal', data: ler(f) })));
const fontesMedir = () => memo('fm', () => {
  const o = {};
  for (const [name, weight, f] of FONTES) { const b = ler(f); o[name + weight] = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }
  return o;
});
const dataUri = (arq, tipo) => memo('img:' + arq, () => `data:${tipo};base64,${ler(arq).toString('base64')}`);

// ---------- medição e quebra de linha ----------
const MARGEM_MEDIDA = 1.04; // folga de 4% (o satori pode diferir um pouco do opentype)
function largura(texto, fonte, tam) { return fontesMedir()[fonte].getAdvanceWidth(texto, tam) * MARGEM_MEDIDA; }
function quebrar(texto, fonte, tam, max) {
  const palavras = String(texto).split(/\s+/).filter(Boolean), linhas = [];
  let atual = '';
  for (const p of palavras) {
    const t = atual ? atual + ' ' + p : p;
    if (!atual || largura(t, fonte, tam) <= max) atual = t;
    else { linhas.push(atual); atual = p; }
  }
  if (atual) linhas.push(atual);
  // palavra gigante sozinha: corta por caracteres (raro, só para nunca estourar)
  return linhas.flatMap(l => {
    if (largura(l, fonte, tam) <= max) return [l];
    const out = []; let a = '';
    for (const ch of l) { if (largura(a + ch, fonte, tam) > max && a) { out.push(a); a = ch; } else a += ch; }
    if (a) out.push(a); return out;
  });
}

// ---------- helpers de nós do satori ----------
const h = (type, style, children, extra = {}) => ({ type, props: { style: { display: 'flex', ...style }, ...(children !== undefined ? { children } : {}), ...extra } });
const img = (src, w, hgt, style = {}) => ({ type: 'img', props: { src, width: w, height: hgt, style: { display: 'flex', ...style } } });

function ondas() {
  return memo('ondas', () => {
    const onda = (y, amp, comp, fase) => { let d = `M0 ${y}`; for (let x = 0; x <= 1080; x += 20) d += ` L${x} ${(y + amp * Math.sin((x / comp) * Math.PI * 2 + fase)).toFixed(1)}`; return d; };
    const preenche = (y, amp, comp, fase, cor) => `<path d="${onda(y, amp, comp, fase)} L1080 160 L0 160 Z" fill="${cor}"/>`;
    const linha = (y, amp, comp, fase, cor, larg, op) => `<path d="${onda(y, amp, comp, fase)}" fill="none" stroke="${cor}" stroke-width="${larg}" stroke-opacity="${op}"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="160" viewBox="0 0 1080 160">`
      + preenche(78, 9, 520, 0.6, COR.bordoEscuro)
      + linha(36, 9, 520, 0.2, COR.ouro, 3, 0.9) + linha(56, 9, 480, 1.4, COR.agua, 3, 0.85) + linha(76, 9, 560, 2.6, COR.ouro, 2, 0.5)
      + `</svg>`;
    return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
  });
}

// ---------- partes comuns ----------
const FOTOS_BUFFET = ['fotos/03-buffet-saladas.jpg', 'fotos/09-buffet-panquecas-massas.jpg', 'fotos/10-peixe-assado.jpg'];
const FOTO_DELIVERY = 'fotos/12-file-frango-molho.jpg';

function moldura({ foto, selo, dia, rodape }) {
  const iso = dia.data;
  return h('div', {
    position: 'relative', width: LARGURA, height: ALTURA, flexDirection: 'column', overflow: 'hidden',
    backgroundImage: `linear-gradient(180deg, ${COR.bordoClaro} 0%, ${COR.bordo} 40%, ${COR.bordoEscuro} 100%)`, fontFamily: 'Montserrat',
  }, [
    // faixa de foto no topo, escurecida para o logo aparecer
    img(dataUri(foto, 'image/jpeg'), LARGURA, 440, { position: 'absolute', left: 0, top: 0, objectFit: 'cover' }),
    h('div', { position: 'absolute', left: 0, top: 0, width: LARGURA, height: 440, backgroundImage: `linear-gradient(180deg, rgba(58,10,10,.62) 0%, rgba(86,16,16,.8) 60%, rgb(96,20,19) 100%)` }),
    img(dataUri('logo.png', 'image/png'), 396, 208, { position: 'absolute', left: (LARGURA - 396) / 2, top: 34 }),
    // selo + dia + data
    h('div', { position: 'absolute', left: 0, top: 262, width: LARGURA, flexDirection: 'column', alignItems: 'center' }, [
      h('div', { padding: '12px 40px', borderRadius: 999, backgroundColor: COR.ouro, color: COR.bordo, fontWeight: 700, fontSize: 32, letterSpacing: 7 }, selo),
      h('div', { marginTop: 22, fontFamily: 'Playfair Display', fontWeight: 700, fontSize: 88, color: COR.creme, lineHeight: 1.05, textShadow: '0 4px 24px rgba(0,0,0,.55)' }, nomeDiaLongo(iso)),
      h('div', { marginTop: 6, fontWeight: 600, fontSize: 36, color: COR.ouro, letterSpacing: 4 }, dataPorExtenso(iso).toUpperCase()),
    ]),
    rodape,
  ]);
}

function rodapeZap(fixos, linhaExtra) {
  return h('div', { position: 'absolute', left: 0, top: 1612, width: LARGURA, height: 308, flexDirection: 'column', alignItems: 'center' }, [
    h('div', { fontWeight: 600, fontSize: 28, color: COR.areia, letterSpacing: 6 }, 'PEÇA PELO WHATSAPP'),
    h('div', { marginTop: 8, fontFamily: 'Playfair Display', fontWeight: 700, fontSize: 70, color: COR.ouro, lineHeight: 1.1 }, telefoneBonito(fixos.whatsapp)),
    linhaExtra ? h('div', { marginTop: 8, fontWeight: 500, fontSize: 28, color: COR.creme }, linhaExtra) : h('div', { height: 0 }),
    img(ondas(), 1080, 160, { position: 'absolute', left: 0, top: 148 }),
  ]);
}

const CARTAO = { position: 'absolute', left: 54, top: 536, width: 972, height: 1056, boxSizing: 'border-box', borderRadius: 40, border: `2px solid rgba(227,181,102,.6)`, backgroundColor: 'rgba(20,3,3,.28)', padding: '38px 46px', flexDirection: 'column' };
const INTERNO = { w: 972 - 92 - 4, h: 1056 - 76 - 4 }; // dentro do cartão (sem borda e sem padding)

// ---------- ARTE DO BUFFET ----------
function secoesBuffet(dia, fixos) {
  const s = [
    ['Pratos quentes', dia.quentes], ['Guarnições', dia.guarnicoes], ['Grelhados na hora', dia.grelhados],
    ['Saladas', juntar(fixos, dia, 'saladas')], ['Sobremesas', juntar(fixos, dia, 'sobremesas')],
  ];
  return s.filter(([, it]) => it.length).map(([titulo, itens]) => ({ titulo, itens }));
}

// calcula o tamanho de fonte e as colunas que cabem; devolve também as linhas já quebradas
export function planejarSecoes(secoes, W = INTERNO.w, H = INTERNO.h) {
  const tentar = (s, cols) => {
    const lh = s * 1.24, gap = s * 0.24, hs = Math.max(15, Math.round(s * 0.62)), cabeca = hs * 1.25 + s * 0.5, entre = s * 0.8, colGap = 36, ponto = s * 0.62;
    let total = 0; const out = [];
    secoes.forEach((sec, i) => {
      const c = sec.itens.length <= 2 ? 1 : cols;
      const colW = (W - (c - 1) * colGap) / c;
      const itens = sec.itens.map(t => { const linhas = quebrar(t, 'Montserrat500', s, colW - ponto); return { linhas, alt: linhas.length * lh + gap }; });
      // divide em c colunas minimizando a coluna mais alta (poucos itens: força bruta)
      let melhor = null;
      const dividir = (ini, restante, acc) => {
        if (restante === 1) {
          const todas = [...acc, itens.slice(ini)];
          const maior = Math.max(...todas.map(col => col.reduce((a, b) => a + b.alt, 0)));
          if (!melhor || maior < melhor.maior) melhor = { maior, cols: todas };
          return;
        }
        for (let k = ini; k <= itens.length - (restante - 1); k++) dividir(k, restante - 1, [...acc, itens.slice(ini, k)]);
      };
      if (c === 1) melhor = { maior: itens.reduce((a, b) => a + b.alt, 0), cols: [itens] }; else dividir(0, c, []);
      const alt = cabeca + melhor.maior;
      total += alt + (i ? entre : 0);
      out.push({ titulo: sec.titulo, colunas: melhor.cols, c, colW, altura: alt });
    });
    return { s, cols, total, lh, gap, hs, cabeca, entre, colGap, ponto, secoes: out, cabe: total <= H };
  };
  for (let s = 44; s >= 30; s--) { const r = tentar(s, 1); if (r.cabe) return r; }
  for (let s = 42; s >= 20; s--) { const r = tentar(s, 2); if (r.cabe) return r; }
  for (let s = 26; s >= 12; s--) { const r = tentar(s, 3); if (r.cabe) return r; }
  return tentar(12, 3);
}

function noItem(it, p) {
  return h('div', { alignItems: 'flex-start', marginBottom: p.gap }, [
    h('div', { width: p.s * 0.3, height: p.s * 0.3, borderRadius: 999, backgroundColor: COR.ouro, marginTop: (p.lh - p.s * 0.3) / 2, marginRight: p.ponto - p.s * 0.3, flexShrink: 0 }),
    h('div', { flexDirection: 'column' }, it.linhas.map(l => h('div', { fontWeight: 500, fontSize: p.s, lineHeight: 1.24, color: COR.creme, whiteSpace: 'nowrap' }, l))),
  ]);
}

function noSecao(sec, p, primeira) {
  return h('div', { flexDirection: 'column', marginTop: primeira ? 0 : p.entre, width: '100%' }, [
    h('div', { alignItems: 'center', marginBottom: p.s * 0.5 - p.s * 0.0 }, [
      h('div', { fontWeight: 700, fontSize: p.hs, letterSpacing: 5, color: COR.ouro, whiteSpace: 'nowrap' }, sec.titulo.toUpperCase()),
      h('div', { flex: 1, height: 2, marginLeft: 20, backgroundColor: 'rgba(227,181,102,.45)' }),
    ]),
    h('div', { flexDirection: 'row' }, sec.colunas.map((col, i) => h('div', { flexDirection: 'column', width: sec.colW, marginLeft: i ? p.colGap : 0 }, col.map(it => noItem(it, p))))),
  ]);
}

function arteBuffet(dia, fixos) {
  const secoes = secoesBuffet(dia, fixos);
  const p = planejarSecoes(secoes);
  const corpo = h('div', { flexDirection: 'column', justifyContent: 'center', flex: 1, width: '100%' }, secoes.length
    ? p.secoes.map((s, i) => noSecao(s, p, i === 0))
    : [h('div', { justifyContent: 'center', fontFamily: 'Playfair Display', fontSize: 44, color: COR.creme }, 'Cardápio em breve')]);
  const extra = fixos.precos.livre && fixos.precos.grelhados ? `Buffet livre ${fixos.precos.livre}  ·  Com grelhados ${fixos.precos.grelhados}` : '';
  return { arvore: moldura({ foto: FOTOS_BUFFET[diaDaSemana(dia.data) % FOTOS_BUFFET.length], selo: 'BUFFET DO DIA', dia, rodape: h('div', { display: 'flex' }, [h('div', CARTAO, corpo), rodapeZap(fixos, extra)]) }), plano: p };
}

// ---------- ARTE DO DELIVERY ----------
function planejarOpcao(o, textoW, altMax) {
  for (let ps = o.acompanha ? 56 : 66; ps >= 26; ps--) {
    const as = Math.max(22, Math.round(ps * 0.58));
    const lp = quebrar(o.prato, 'Playfair Display700', ps, textoW), la = o.acompanha ? quebrar(o.acompanha, 'Montserrat500', as, textoW) : [];
    const alt = lp.length * ps * 1.14 + (la.length ? 10 + la.length * as * 1.3 : 0);
    if (lp.length <= 3 && la.length <= 4 && alt <= altMax) return { ps, as, lp, la, alt };
  }
  const ps = 26, as = 22;
  return { ps, as, lp: quebrar(o.prato, 'Playfair Display700', ps, textoW).slice(0, 3), la: quebrar(o.acompanha || '', 'Montserrat500', as, textoW).slice(0, 4), alt: 0 };
}

function arteDelivery(dia, fixos) {
  const ops = dia.delivery.slice(0, 3);
  const LARG = 972, ALT = 1056, gap = 30, altCard = Math.min(324, (ALT - gap * (ops.length - 1)) / ops.length);
  const circ = 144, padCard = 32, textoW = LARG - padCard * 2 - circ - 32 - 4;
  const cards = ops.map((o, i) => {
    const pl = planejarOpcao(o, textoW, altCard - 36);
    return h('div', { width: LARG, height: altCard, boxSizing: 'border-box', marginTop: i ? gap : 0, borderRadius: 34, border: `2px solid ${COR.ouro}`, backgroundColor: 'rgba(251,235,211,.09)', alignItems: 'center', padding: `0 ${padCard}px` }, [
      h('div', { width: circ, height: circ, borderRadius: 999, backgroundColor: COR.ouro, color: COR.bordo, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginRight: 32 }, [
        h('div', { fontWeight: 700, fontSize: 19, letterSpacing: 3 }, 'OPÇÃO'),
        h('div', { fontFamily: 'Playfair Display', fontWeight: 700, fontSize: 76, lineHeight: 1 }, String(i + 1)),
      ]),
      h('div', { flexDirection: 'column', width: textoW }, [
        ...pl.lp.map(l => h('div', { fontFamily: 'Playfair Display', fontWeight: 700, fontSize: pl.ps, lineHeight: 1.14, color: COR.creme, whiteSpace: 'nowrap' }, l)),
        ...(pl.la.length ? [h('div', { flexDirection: 'column', marginTop: 10 }, pl.la.map(l => h('div', { fontWeight: 500, fontSize: pl.as, lineHeight: 1.3, color: COR.areia, whiteSpace: 'nowrap' }, l)))] : []),
      ]),
    ]);
  });
  const corpo = h('div', { flexDirection: 'column', justifyContent: 'center', width: LARG, height: ALT }, cards);
  const extra = fixos.precos.marmita ? `Marmita ${fixos.precos.marmita}` : '';
  return { arvore: moldura({ foto: FOTO_DELIVERY, selo: 'DELIVERY DO DIA', dia, rodape: h('div', { display: 'flex' }, [h('div', { position: 'absolute', left: 54, top: 536, width: LARG, height: ALT }, corpo), rodapeZap(fixos, extra)]) }), plano: null };
}

// ---------- API ----------
export const temArteDelivery = dia => dia.delivery && dia.delivery.length > 0;

export async function renderizarArte(tipo, dia, fixos) {
  const { arvore } = tipo === 'delivery' ? arteDelivery(dia, fixos) : arteBuffet(dia, fixos);
  const svg = await satori(arvore, { width: LARGURA, height: ALTURA, fonts: fontesSatori() });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: LARGURA }, font: { loadSystemFonts: false } }).render().asPng();
  return Buffer.from(png);
}

export { planejarSecoes as _planejarSecoes, secoesBuffet as _secoesBuffet };
