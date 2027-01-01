// テスト用の 小さな サーバー。`npm start` で 手もとの ブラウザでも 遊べる（http://localhost:8080/）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = process.env.GAME_ROOT || path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  TYPE = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.glb': 'model/gltf-binary'
  };
export const serve = port =>
  new Promise(ok => {
    const s = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
      if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
        r.writeHead(404).end();
        return;
      }
      r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(r);
    });
    s.listen(port, () => ok(s));
  });
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await serve(8080);
  console.log('http://localhost:8080/ を ブラウザで ひらいてください');
}
