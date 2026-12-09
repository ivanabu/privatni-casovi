// Servira production build (dist/local-pwa) i prosljeđuje /api i /hubs na pravi backend,
// pa nema CORS problema. Za telefon: `ngrok http 8080` daje HTTPS adresu.
import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const PORT = Number(process.env.PORT ?? 8080);
const API = process.env.API_TARGET ?? 'https://api.privatnicasovi.me';
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/local-pwa');

const app = express();
const proxy = createProxyMiddleware({ target: API, changeOrigin: true, ws: true, secure: true });
app.use(['/api', '/hubs'], (req, res, next) => {
  // Backend ne treba da vidi lokalni Origin, inače ga CORS politika ne prepoznaje
  delete req.headers.origin;
  proxy(req, res, next);
});
app.use(express.static(dist, { index: false }));
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));

const server = app.listen(PORT, () => {
  console.log(`PWA (production build) na http://localhost:${PORT}  →  API: ${API}`);
  console.log(`Za telefon u drugom terminalu: ngrok http ${PORT}`);
});
server.on('upgrade', proxy.upgrade);
