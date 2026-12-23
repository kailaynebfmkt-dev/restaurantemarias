// Servidor local de teste: serve o site e simula as funções /api da Vercel. Uso: npm run dev  (porta 5179)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.ADMIN_PASSWORD ??= 'senha-de-teste';   // só para teste local
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTA = Number(process.env.PORT || 5179);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const PUBLICO = /^\/(index\.html|robots\.txt|sitemap\.xml|fotos\/|admin\/)/;

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'); let p = decodeURIComponent(url.pathname);
    if (req.headers['x-hoje-teste']) process.env.MARIAS_HOJE_TESTE = String(req.headers['x-hoje-teste']); else delete process.env.MARIAS_HOJE_TESTE;
    if (p.startsWith('/api/')) {
      const nome = p.slice(5).replace(/[^\w-]/g, '');
      const mod = await import(pathToFileURL(path.join(RAIZ, 'api', nome + '.js')).href + '?t=' + Date.now());
      return await mod.default(req, res);
    }
    if (p === '/') p = '/index.html';
    if (p === '/admin' || p === '/admin/') p = '/admin/index.html';
    if (!PUBLICO.test(p) || p.includes('..')) { res.statusCode = 404; return res.end('404'); }
    const f = path.join(RAIZ, p);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
    res.setHeader('Content-Type', TIPOS[path.extname(f)] || 'application/octet-stream');
    res.end(fs.readFileSync(f));
  } catch (e) { console.error(e); res.statusCode = 500; res.end(String(e && e.message)); }
}).listen(PORTA, () => console.log('Marias (teste) em http://localhost:' + PORTA + '  | senha de teste: ' + process.env.ADMIN_PASSWORD));
