import { json, erro, lerCorpo } from '../lib/http.js';
import { exigirLogin } from '../lib/auth.js';
import { lerArquivo, ErroLeitura } from '../lib/ler-arquivo.js';
import { MENSAGENS_IA } from '../lib/gemini.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return erro(res, 405, 'Método não permitido.');
  if (!exigirLogin(req, res)) return;
  let buf;
  try { buf = await lerCorpo(req, 4 * 1024 * 1024); }
  catch (e) { return erro(res, 413, e.codigo === 'GRANDE' ? 'Arquivo grande demais (máximo 4 MB). Se for foto, tire com menos qualidade ou envie em Word.' : 'Não consegui receber o arquivo.'); }
  if (!buf || !buf.length) return erro(res, 400, 'Arquivo vazio.');
  let nome = ''; try { nome = decodeURIComponent(String(req.headers['x-nome'] || '')); } catch { /* sem nome */ }
  try {
    const r = await lerArquivo(buf, nome);
    res.setHeader('Cache-Control', 'no-store');
    return json(res, 200, { ok: true, ...r });
  } catch (e) {
    if (e instanceof ErroLeitura) return erro(res, 422, e.message);
    if (e && MENSAGENS_IA[e.codigo]) return erro(res, 422, MENSAGENS_IA[e.codigo]);
    console.error('erro ao ler arquivo', e && e.message);
    return erro(res, 500, 'Algo deu errado ao ler o arquivo. Tente de novo.');
  }
}
