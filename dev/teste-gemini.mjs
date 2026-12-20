// Testa o caminho da IA SEM chave real: simula as respostas do Gemini.
process.env.GEMINI_API_KEY = 'chave-falsa-de-teste';
import fs from 'node:fs';
import { lerArquivo, ErroLeitura } from '../lib/ler-arquivo.js';
let falhas = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) falhas++; };
const original = globalThis.fetch; let ultimo = null;
const responde = (status, corpo) => { globalThis.fetch = async (url, init) => { ultimo = { url: String(url), init }; return new Response(JSON.stringify(corpo), { status }); }; };
const candidato = obj => ({ candidates: [{ content: { parts: [{ text: typeof obj === 'string' ? obj : JSON.stringify(obj) }] } }] });
const foto = fs.readFileSync(process.argv[2]);

responde(200, candidato({ dias: [
  { semana: 1, diaSemana: 'Segunda', data: null, quentes: ['FEIJOADA COMPLETA M', 'estrogonofe de frango (GN GRANDE)'], guarnicoes: ['ARROZ BRANCO'], grelhados: ['Bife C/ cebola'], saladas: [], sobremesas: ['Pudim'], delivery: [{ prato: 'Feijoada', acompanha: 'arroz e couve' }] },
  { semana: 1, diaSemana: 'sábado', quentes: ['Churrasco'] },                       // fim de semana: ignorado
  { semana: 1, diaSemana: 'terca', data: '2026-12-22', buffet: ['Peixe frito', 'peixe frito', 'Lasanha'] }, // usa "buffet" genérico, com repetido
  { semana: 1, diaSemana: 'quarta', quentes: [] },                                 // vazio: ignorado
] }));
let r = await lerArquivo(foto, 'foto.png');
ok(r.origem === 'ia' && r.dias.length === 2, 'foto → IA devolveu 2 dias úteis válidos (sábado e dia vazio ignorados)');
ok(r.dias[0].quentes[0] === 'Feijoada completa' && r.dias[0].quentes[1] === 'Estrogonofe de frango', 'texto da IA limpo: ' + r.dias[0].quentes.join(' | '));
ok(r.dias[0].grelhados[0] === 'Bife com cebola' && r.dias[0].sobremesasDia[0] === 'Pudim', '"C/" virou "com"; sobremesa do dia guardada');
ok(r.dias[0].delivery.length === 1 && r.dias[0].deliverySugerido === false, 'delivery que veio no documento é respeitado (sem sugestão)');
ok(r.dias[1].data === '2026-12-22' && r.dias[1].quentes.join() === 'Peixe frito,Lasanha', 'data escrita no documento é usada; repetidos removidos');
ok(ultimo.url.includes('generativelanguage.googleapis.com') && !ultimo.url.includes('chave-falsa') && ultimo.init.headers['x-goog-api-key'] === 'chave-falsa-de-teste', 'chave vai no cabeçalho, nunca na URL');
ok(JSON.parse(ultimo.init.body).contents[0].parts.some(p => p.inlineData && p.inlineData.mimeType === 'image/png'), 'a imagem é enviada para leitura');

responde(200, candidato('isto não é json')); try { await lerArquivo(foto, 'foto.png'); ok(false, 'resposta inválida deveria falhar'); } catch (e) { ok(e.codigo === 'VAZIO', 'resposta inválida da IA → erro "VAZIO" tratado'); }
responde(200, candidato({ dias: [] })); try { await lerArquivo(foto, 'foto.png'); ok(false, 'sem dias deveria falhar'); } catch (e) { ok(e instanceof ErroLeitura, 'IA sem nenhum dia → mensagem clara: ' + e.message); }
responde(429, {}); try { await lerArquivo(foto, 'foto.png'); ok(false, '429'); } catch (e) { ok(e.codigo === 'OCUPADO', '429 (limite grátis) → "ocupado, tente em 1 minuto"'); }
responde(403, {}); try { await lerArquivo(foto, 'foto.png'); ok(false, '403'); } catch (e) { ok(e.codigo === 'CHAVE', '403 → erro de chave tratado'); }
globalThis.fetch = async () => { throw new Error('offline'); }; try { await lerArquivo(foto, 'foto.png'); ok(false, 'rede'); } catch (e) { ok(e.codigo === 'REDE', 'sem rede → erro tratado'); }
globalThis.fetch = original;
console.log(falhas ? falhas + ' FALHA(S)' : 'TUDO OK'); process.exit(falhas ? 1 : 0);
