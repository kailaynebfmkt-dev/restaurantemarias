// Senha única da cliente (variável de ambiente ADMIN_PASSWORD). Sessão = cookie assinado, sem banco.
import crypto from 'node:crypto';
import { erro } from './http.js';

const NOME = 'marias_adm';
const DIAS = 30;

function segredo() {
  const s = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
  return crypto.createHash('sha256').update('marias-cardapio:' + s).digest();
}
const assinar = txt => crypto.createHmac('sha256', segredo()).update(txt).digest('base64url');

export function senhaConfigurada() { return Boolean(process.env.ADMIN_PASSWORD); }

export function senhaConfere(tentativa) {
  const esperado = process.env.ADMIN_PASSWORD || '';
  if (!esperado) return false;
  const a = crypto.createHash('sha256').update(String(tentativa ?? '')).digest();
  const b = crypto.createHash('sha256').update(esperado).digest();
  return crypto.timingSafeEqual(a, b);
}

export function cookieDeSessao(req) {
  const exp = Date.now() + DIAS * 864e5;
  const corpo = String(exp);
  const seguro = !/^(localhost|127\.0\.0\.1)/.test(String(req.headers.host || ''));
  return `${NOME}=${corpo}.${assinar(corpo)}; Path=/; Max-Age=${DIAS * 86400}; HttpOnly; SameSite=Strict${seguro ? '; Secure' : ''}`;
}
export function cookieDeSaida() { return `${NOME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict`; }

export function estaLogada(req) {
  if (!senhaConfigurada()) return false;
  const m = String(req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(NOME + '='));
  if (!m) return false;
  const [corpo, ass] = m.slice(NOME.length + 1).split('.');
  if (!corpo || !ass) return false;
  const esperado = assinar(corpo);
  if (ass.length !== esperado.length || !crypto.timingSafeEqual(Buffer.from(ass), Buffer.from(esperado))) return false;
  return Number(corpo) > Date.now();
}

// usa no começo de toda rota da área da cliente: if (!exigirLogin(req, res)) return;
export function exigirLogin(req, res) {
  if (estaLogada(req)) return true;
  erro(res, 401, 'Sessão expirada. Entre de novo com a senha.');
  return false;
}
