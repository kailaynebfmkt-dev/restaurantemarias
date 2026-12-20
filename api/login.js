import { json, erro, lerJSON } from '../lib/http.js';
import { senhaConfere, senhaConfigurada, cookieDeSessao, cookieDeSaida, estaLogada } from '../lib/auth.js';
import { modoArmazenamento } from '../lib/armazenamento.js';
import { geminiConfigurado } from '../lib/gemini.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    return json(res, 200, { logada: estaLogada(req), configurada: senhaConfigurada(), armazenamento: modoArmazenamento(), ia: geminiConfigurado() });
  }
  if (req.method === 'DELETE') { res.setHeader('Set-Cookie', cookieDeSaida()); return json(res, 200, { ok: true }); }
  if (req.method !== 'POST') return erro(res, 405, 'Método não permitido.');
  if (!senhaConfigurada()) return erro(res, 503, 'A senha da área da cliente ainda não foi configurada (variável ADMIN_PASSWORD na Vercel).');
  let corpo; try { corpo = await lerJSON(req, 10_000); } catch { return erro(res, 400, 'Pedido inválido.'); }
  if (!senhaConfere(corpo.senha)) { await new Promise(r => setTimeout(r, 700)); return erro(res, 401, 'Senha incorreta. Confira e tente de novo.'); }
  res.setHeader('Set-Cookie', cookieDeSessao(req));
  return json(res, 200, { ok: true });
}
