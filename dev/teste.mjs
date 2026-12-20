// Teste ponta a ponta contra o servidor local (npm run dev). Uso: node dev/teste.mjs <pasta-dos-arquivos-de-teste>
import fs from 'node:fs'; import path from 'node:path';
const BASE = process.env.BASE || 'http://localhost:5179', SENHA = process.env.ADMIN_PASSWORD || 'senha-de-teste';
const FIX = process.argv[2], DL = path.join(process.env.USERPROFILE, 'Downloads');
let cookie = '', falhas = 0;
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHOU ') + msg); if (!c) falhas++; };
async function req(p, { metodo = 'GET', corpo, bruto, hoje, nome } = {}) {
  const h = { cookie, connection: 'close' }; if (hoje) h['x-hoje-teste'] = hoje; if (nome) h['x-nome'] = encodeURIComponent(nome);
  let body; if (bruto) { body = bruto; h['content-type'] = 'application/octet-stream'; } else if (corpo !== undefined) { body = JSON.stringify(corpo); h['content-type'] = 'application/json'; }
  const r = await fetch(BASE + p, { method: metodo, headers: h, body });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  return r;
}
const j = async r => r.json();
const png = b => b.length > 24 && b.subarray(1, 4).toString() === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;

console.log('1. Segurança');
ok((await req('/api/ler', { metodo: 'POST', bruto: Buffer.from('x') })).status === 401, 'enviar arquivo sem senha → 401');
ok((await req('/api/fixos')).status === 401, 'itens fixos sem senha → 401');
ok((await req('/api/preview', { metodo: 'POST', corpo: {} })).status === 401, 'prévia sem senha → 401');
ok((await req('/api/publicar', { metodo: 'POST', corpo: { dias: [] } })).status === 401, 'publicar sem senha → 401');
ok((await req('/api/dias')).status === 401, 'lista de publicados sem senha → 401');
const errada = await req('/api/login', { metodo: 'POST', corpo: { senha: 'errada' } });
ok(errada.status === 401 && !cookie, 'senha errada → 401 e sem cookie');
ok((await req('/api/login', { metodo: 'POST', corpo: { senha: SENHA } })).status === 200 && cookie.startsWith('marias_adm='), 'senha certa → cookie de sessão');
cookie = cookie.replace(/\.[^.]+$/, '.adulterado');
ok((await req('/api/dias')).status === 401, 'cookie adulterado → 401');
cookie = ''; await req('/api/login', { metodo: 'POST', corpo: { senha: SENHA } });

console.log('2. Ler os 3 Words da cozinha');
const arqs = fs.readdirSync(DL).filter(f => /^CARD.*NOVO.*\.docx$/i.test(f)).sort();
const todos = [];
for (const f of arqs) {
  const r = await req('/api/ler', { metodo: 'POST', bruto: fs.readFileSync(path.join(DL, f)), nome: f }); const d = await j(r);
  ok(r.status === 200 && d.dias.length === 5, `${f}: ${d.dias && d.dias.length} dias (origem ${d.origem})`);
  todos.push(...d.dias);
}
ok(todos.length === 15 && new Set(todos.map(d => d.semana + d.diaSemana)).size === 15, '15 dias distintos (3 semanas × seg–sex)');
ok(todos.every(d => d.quentes.length >= 5 && d.grelhados.length >= 5), 'todo dia tem pratos quentes e grelhados');
ok(todos.every(d => d.delivery.length > 0 && d.deliverySugerido), 'delivery sugerido a partir do buffet (documento não traz)');
ok(!JSON.stringify(todos).match(/\bGN\b|\(GRANDE\)| M"|C\//), 'códigos da cozinha (GN, M, C/) removidos');
ok(JSON.stringify(todos[0]).includes('Espaguete ao alho e óleo'), 'texto corrigido: "Espaguete ao alho e óleo"');

console.log('3. Um Word só com as 3 semanas / PDF / erros');
let r = await req('/api/ler', { metodo: 'POST', bruto: fs.readFileSync(path.join(FIX, 'cardapio-3-semanas-junto.docx')), nome: 'junto.docx' }); let d = await j(r);
ok(r.status === 200 && d.dias.length === 15, 'Word único com 3 semanas → 15 dias');
r = await req('/api/ler', { metodo: 'POST', bruto: fs.readFileSync(path.join(FIX, 'cardapio-semana1.pdf')), nome: 'c.pdf' }); d = await j(r);
ok(r.status === 200 && d.dias.length === 5, 'PDF com texto (semana 1) → 5 dias (sem precisar de IA)');
r = await req('/api/ler', { metodo: 'POST', bruto: fs.readFileSync(path.join(FIX, 'foto-sem-ia.png')), nome: 'foto.png' }); d = await j(r);
ok(r.status === 422 && /imagem|leitor/i.test(d.erro), 'foto sem a chave do Gemini → mensagem clara: ' + d.erro.slice(0, 60) + '…');
r = await req('/api/ler', { metodo: 'POST', bruto: fs.readFileSync(path.join(FIX, 'planilha.xlsx')), nome: 'planilha.xlsx' }); d = await j(r);
ok(r.status === 422, 'arquivo de tipo errado → mensagem clara: ' + d.erro.slice(0, 50) + '…');
r = await req('/api/ler', { metodo: 'POST', bruto: Buffer.alloc(5 * 1024 * 1024, 1), nome: 'enorme.png' });
ok(r.status === 413, 'arquivo acima de 4 MB → 413');

console.log('4. Datas, publicar e gerar artes');
const seg1 = '2026-12-21';
const add = (iso, n) => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const IDX = { segunda: 1, terça: 2, quarta: 3, quinta: 4, sexta: 5 };
const dias = todos.map(x => ({ ...x, data: add(seg1, (x.semana - 1) * 7 + IDX[x.diaSemana] - 1) })).sort((a, b) => a.data < b.data ? -1 : 1);
ok(dias[0].data === '2026-12-21' && dias[14].data === '2027-01-08', 'datas calculadas: 21/12/2026 a 08/01/2027');
dias.find(x => x.data === '2026-12-22').sobremesasDia = ['Pudim'];
r = await req('/api/publicar', { metodo: 'POST', corpo: { dias } }); d = await j(r);
ok(r.status === 200 && d.datas.length === 15, 'publicar 15 dias');
const t0 = Date.now();
for (const x of dias) { const g = await j(await req('/api/publicar', { metodo: 'POST', corpo: { gerar: x.data } })); if (!g.ok || !g.artes.buffet || !g.artes.delivery) ok(false, 'gerar ' + x.data); }
console.log(`  (30 artes em ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
for (const [data, tipo] of [['2026-12-21', 'buffet'], ['2026-12-22', 'delivery'], ['2027-01-08', 'buffet']]) {
  const rr = await req(`/api/arte?data=${data}&tipo=${tipo}&baixar=1`); const b = Buffer.from(await rr.arrayBuffer());
  const dim = png(b); ok(rr.status === 200 && dim && dim[0] === 1080 && dim[1] === 1920, `arte ${data} ${tipo}: PNG ${dim && dim.join('×')}, ${rr.headers.get('content-disposition')}`);
  fs.mkdirSync('.data/teste', { recursive: true }); fs.writeFileSync(`.data/teste/api_${data}_${tipo}.png`, b);
}
ok((await req('/api/arte?data=2030-01-01&tipo=buffet')).status === 404, 'arte inexistente → 404');
d = await j(await req('/api/dias'));
ok(d.dias.length === 15 && d.dias.every(x => x.artes.buffet && x.artes.delivery), '/api/dias: 15 publicados, todos com as 2 artes');

console.log('5. O que o site recebe (/api/cardapio)');
d = await j(await req('/api/cardapio', { hoje: '2026-12-22' }));
ok(d.data === '2026-12-22' && d.buffet.quentes.length > 0 && d.delivery.length === 3, 'terça 22/12: buffet + 3 opções de delivery');
ok(d.buffet.saladas.includes('Vagem') && d.buffet.sobremesas.includes('Torta de bolacha') && d.buffet.sobremesas.includes('Pudim'), 'saladas/sobremesas fixas + "Pudim" só deste dia');
ok(d.artes.buffet && d.artes.delivery && d.whatsapp === '5551995229307', 'links das artes e WhatsApp presentes');
d = await j(await req('/api/cardapio', { hoje: '2026-12-26' })); ok(d.fimDeSemana === true, 'sábado → fimDeSemana');
d = await j(await req('/api/cardapio', { hoje: '2026-12-27' })); ok(d.fimDeSemana === true, 'domingo → fimDeSemana');
d = await j(await req('/api/cardapio', { hoje: '2027-02-10' })); ok(d.vazio === true, 'dia sem cardápio → vazio (site mostra mensagem neutra)');

console.log('6. Itens fixos, tirar do ar, sábado bloqueado');
d = await j(await req('/api/fixos', { metodo: 'PUT', corpo: { saladas: ['Vagem', 'alface americana', 'TOMATE', 'Tomate'], sobremesas: ['Torta de bolacha'], whatsapp: '(51) 99522-9307', precos: { livre: 'R$ 37', grelhados: 'R$ 39', marmita: 'R$ 22' } } }));
ok(d.saladas.length === 3 && d.saladas[2] === 'Tomate' && d.whatsapp === '5551995229307' && d.precos.marmita === 'R$ 22', 'itens fixos salvos e normalizados (sem repetidos)');
d = await j(await req('/api/cardapio', { hoje: '2026-12-22' })); ok(d.buffet.sobremesas.length === 2 && d.precos.marmita === 'R$ 22', 'mudança aparece no site na hora');
r = await req('/api/publicar?data=2026-12-23', { metodo: 'DELETE' }); ok(r.status === 200, 'tirar 23/12 do ar');
d = await j(await req('/api/cardapio', { hoje: '2026-12-23' })); ok(d.vazio === true, '23/12 voltou a "vazio"');
ok((await req('/api/arte?data=2026-12-23&tipo=buffet')).status === 404, 'arte do dia retirado foi apagada');
r = await req('/api/publicar', { metodo: 'POST', corpo: { dias: [{ data: '2026-12-26', quentes: ['Feijoada'] }] } }); ok(r.status === 400, 'não publica sábado');
r = await req('/api/preview', { metodo: 'POST', corpo: { dia: { data: '2026-12-22', quentes: ['Feijoada completa'], delivery: [{ prato: 'Feijoada', acompanha: 'arroz, couve' }] }, tipo: 'delivery' } });
ok(r.status === 200 && png(Buffer.from(await r.arrayBuffer()))?.[0] === 1080, 'prévia ao vivo (POST /api/preview) devolve PNG');
r = await req('/api/preview', { metodo: 'POST', corpo: { dia: { data: 'lixo' } } }); ok(r.status === 400, 'prévia com data inválida → 400');

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK'); process.exit(falhas ? 1 : 0);
