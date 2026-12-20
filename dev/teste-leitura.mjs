import fs from 'node:fs'; import mammoth from 'mammoth'; import { lerCardapioTexto } from '../lib/leitor-docx.js';
const dir = process.env.USERPROFILE + '/Downloads/';
const arqs = fs.readdirSync(dir).filter(f => /^CARD.*NOVO.*\.docx$/i.test(f)).sort();
for (const f of arqs) {
  const { value } = await mammoth.extractRawText({ buffer: fs.readFileSync(dir + f) });
  const dias = lerCardapioTexto(value);
  console.log('==', f, '| dias:', dias.length, dias.map(d => `S${d.semana}d${d.diaSemana}`).join(' '));
  if (f.includes('SEMANA 1')) console.log(JSON.stringify(dias[0], null, 1), JSON.stringify(dias[1]));
}
