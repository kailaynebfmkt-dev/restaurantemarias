// Armazenamento persistente. Na Vercel: Vercel Blob (BLOB_READ_WRITE_TOKEN). No computador (teste): pasta .data/.
// Tudo é lido e entregue pelas rotas /api, então o acesso do Blob pode ser privado ou público (detectado sozinho).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const usaBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const RAIZ_LOCAL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.data');

let blob = null;
async function sdk() { return blob || (blob = await import('@vercel/blob')); }

let acesso = (process.env.BLOB_ACCESS === 'public' || process.env.BLOB_ACCESS === 'private') ? process.env.BLOB_ACCESS : 'private';
async function comAcesso(fn) {
  try { return await fn(acesso); }
  catch (e) {
    if (process.env.BLOB_ACCESS || !/access|private|public/i.test(String(e && e.message))) throw e;
    acesso = acesso === 'private' ? 'public' : 'private';
    return await fn(acesso);
  }
}

const seguro = p => { if (!/^[\w\-./]+$/.test(p) || p.includes('..')) throw new Error('caminho inválido'); return p; };

export async function lerBytes(caminho) {
  seguro(caminho);
  if (usaBlob()) {
    const { get } = await sdk();
    const r = await comAcesso(a => get(caminho, { access: a, useCache: false }));
    if (!r || r.statusCode !== 200) return null;
    return Buffer.from(await new Response(r.stream).arrayBuffer());
  }
  try { return await fs.readFile(path.join(RAIZ_LOCAL, caminho)); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}

export async function gravarBytes(caminho, buffer, tipo = 'application/octet-stream') {
  seguro(caminho);
  if (usaBlob()) {
    const { put } = await sdk();
    await comAcesso(a => put(caminho, buffer, { access: a, contentType: tipo, addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 }));
    return;
  }
  const alvo = path.join(RAIZ_LOCAL, caminho);
  await fs.mkdir(path.dirname(alvo), { recursive: true });
  await fs.writeFile(alvo, buffer);
}

export async function lerJSON(caminho) {
  const b = await lerBytes(caminho);
  if (!b) return null;
  try { return JSON.parse(b.toString('utf8')); } catch { return null; }
}
export const gravarJSON = (caminho, obj) => gravarBytes(caminho, Buffer.from(JSON.stringify(obj)), 'application/json');

export async function apagar(caminho) {
  seguro(caminho);
  if (usaBlob()) { const { del } = await sdk(); await del(caminho); return; }
  try { await fs.unlink(path.join(RAIZ_LOCAL, caminho)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
}

// nomes (caminhos) que começam com o prefixo
export async function listar(prefixo) {
  seguro(prefixo);
  if (usaBlob()) {
    const { list } = await sdk();
    const saida = []; let cursor;
    do {
      const r = await list({ prefix: prefixo, limit: 1000, cursor });
      saida.push(...r.blobs.map(b => b.pathname)); cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor);
    return saida;
  }
  const pasta = prefixo.endsWith('/') ? prefixo.slice(0, -1) : path.posix.dirname(prefixo);
  const base = prefixo.endsWith('/') ? '' : path.posix.basename(prefixo);
  let nomes = []; try { nomes = await fs.readdir(path.join(RAIZ_LOCAL, pasta)); } catch { return []; }
  return nomes.filter(n => n.startsWith(base)).map(n => (pasta === '.' ? n : pasta + '/' + n));
}

export const modoArmazenamento = () => (usaBlob() ? 'blob' : 'local');
