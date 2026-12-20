// Gera as artes de exemplo direto das funções (sem servidor) para conferir o visual.
import fs from 'node:fs'; import mammoth from 'mammoth';
import { lerArquivo } from '../lib/ler-arquivo.js'; import { renderizarArte, _planejarSecoes, _secoesBuffet } from '../lib/arte.js';
import { normalizarDia, normalizarFixos } from '../lib/dia.js';
const dir = process.env.USERPROFILE + '/Downloads/';
const f1 = fs.readdirSync(dir).find(f => /SEMANA 1\.docx$/i.test(f));
const { dias } = await lerArquivo(fs.readFileSync(dir + f1), f1);
const fixos = normalizarFixos(null);
fs.mkdirSync('.data/teste', { recursive: true });
let n = 0;
for (const d of dias) {
  const dia = normalizarDia({ ...d, data: '2026-12-' + String(21 + n++) });
  if (n === 2) { dia.sobremesasDia = ['Pudim']; dia.saladasDia = ['Abacaxi']; }
  const t0 = Date.now();
  for (const tipo of ['buffet', 'delivery']) fs.writeFileSync(`.data/teste/${dia.data}_${tipo}.png`, await renderizarArte(tipo, dia, fixos));
  const pl = _planejarSecoes(_secoesBuffet(dia, fixos));
  console.log(dia.data, dia.diaSemana, 'fonte', pl.s, 'colunas', pl.cols, 'cabe', pl.cabe, 'altura', Math.round(pl.total), '/ 840', (Date.now() - t0) + 'ms', 'delivery:', dia.delivery.map(o => o.prato).join(' | '));
}
// casos extremos: poucos itens, muitos itens, nomes enormes, delivery com acompanhamentos
const extremos = {
  poucos: { data: '2026-12-28', quentes: ['Feijoada'], guarnicoes: [], grelhados: [], delivery: [{ prato: 'Feijoada completa', acompanha: 'arroz, couve, farofa e laranja' }] },
  muitos: { data: '2026-12-29', quentes: Array.from({ length: 24 }, (_, i) => `Prato número ${i + 1} com nome comprido para testar a quebra de linha`), guarnicoes: Array.from({ length: 10 }, (_, i) => 'Guarnição ' + (i + 1)), grelhados: Array.from({ length: 9 }, (_, i) => 'Grelhado ' + (i + 1)), saladasDia: Array.from({ length: 8 }, (_, i) => 'Salada ' + (i + 1)), delivery: [{ prato: 'Escondidinho de carne seca com purê de mandioquinha gratinado com queijo coalho e farofa crocante', acompanha: 'arroz branco, feijão tropeiro, couve refogada, vinagrete, banana frita e uma laranja de sobremesa' }, { prato: 'Peixe', acompanha: '' }] },
};
for (const [nome, d] of Object.entries(extremos)) {
  const dia = normalizarDia(d);
  for (const tipo of ['buffet', 'delivery']) fs.writeFileSync(`.data/teste/extremo-${nome}_${tipo}.png`, await renderizarArte(tipo, dia, fixos));
  const pl = _planejarSecoes(_secoesBuffet(dia, fixos)); console.log('extremo', nome, 'fonte', pl.s, 'colunas', pl.cols, 'cabe', pl.cabe);
}
