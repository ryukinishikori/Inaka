// ゲーム（../index.html など）を アプリ用に まとめて ios/www に置く。 node ios/build.mjs
// ネットから読んでいた three.js と 文字（フォント）を、アプリの中のものに 差しかえる
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.join(here, '..'),
  out = path.join(here, 'www'),
  test = process.argv.includes('--test');
const die = m => {
  console.error('✗ ' + m);
  process.exit(1);
};
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const d of ['assets', 'js', 'style.css']) fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true });
for (const d of ['three', 'fonts', 'fonts.css', 'app.js', ...(test ? ['autotest.js'] : [])])
  fs.cpSync(path.join(here, 'web', d), path.join(out, d), { recursive: true });

let h = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const swap = (re, to, what) => {
  const n = (h.match(new RegExp(re.source, re.flags + 'g')) || []).length;
  if (n !== 1) die(`index.html の「${what}」が ${n}か所（1か所のはず）`);
  h = h.replace(re, to);
};
swap(/<link rel="preconnect"[^>]*>\n/, '', 'preconnect');
swap(
  /<link rel="stylesheet" href="https:\/\/fonts\.googleapis[^>]*>/,
  '<link rel="stylesheet" href="fonts.css">',
  'フォント'
);
swap(
  /<script type="importmap">.*?<\/script>/,
  '<script src="app.js"></script>\n<script type="importmap">{"imports":{"three":"./three/build/three.module.min.js","three/addons/":"./three/examples/jsm/"}}</script>',
  'importmap'
);
swap(
  /<meta charset="utf-8">/,
  `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src 'self' natsu: data: blob: 'unsafe-inline'">`,
  'charset'
);
swap(
  /通信を確認して、ページを開きなおしてください。/,
  'アプリを いちど 終わらせて、開きなおしてください。',
  '読みこみ失敗の文'
);
swap(/別のブラウザでためしてください。/, 'iPhone を 再起動して ためしてください。', 'WebGLの文');
fs.writeFileSync(path.join(out, 'index.html'), h);

/* ---- 確かめ ---- */
const files = [];
const walk = d => {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    f.isDirectory() ? walk(p) : files.push(p);
  }
};
walk(out);
const rel = f => path.relative(out, f).split(path.sep).join('/');
for (const f of files.filter(f => /\.(js|css|html)$/.test(f) && !rel(f).startsWith('three/'))) {
  const m = fs.readFileSync(f, 'utf8').match(/https?:\/\/(?!www\.w3\.org)[^\s'"`)]+/g);
  if (m) die(`${rel(f)} に 外のアドレスが のこっています：${m[0]}`);
}
for (const f of files.filter(f => /^three\/.*\.js$/.test(rel(f))))
  for (const [, p] of fs.readFileSync(f, 'utf8').matchAll(/^} from '(\.[^']+)'/gm))
    if (!fs.existsSync(path.join(path.dirname(f), p))) die(`${rel(f)} が読む ${p} がありません`);
for (const f of ['three/build/three.module.min.js', 'three/LICENSE', 'fonts/klee-400.woff2', 'assets/models.glb'])
  if (!files.some(g => rel(g) === f)) die(`${f} が ありません`);
for (const f of files.filter(f => /^js\/.*\.js$/.test(rel(f))))
  for (const [, a, b] of fs.readFileSync(f, 'utf8').matchAll(/from '(three\/addons|\.)\/([^']+)'/g)) {
    const q = a === '.' ? path.join(path.dirname(f), b) : path.join(out, 'three/examples/jsm', b);
    if (!fs.existsSync(q)) die(`${rel(f)} が読む ${b} が ありません`);
  }
const known = new Set(fs.readFileSync(path.join(here, 'web/fonts/chars.txt'), 'utf8')),
  miss = new Set();
for (const f of files.filter(
  f => /\.(js|css|html)$/.test(f) && !rel(f).startsWith('three/') && rel(f) !== 'autotest.js'
))
  for (const c of fs.readFileSync(f, 'utf8')) if (c > '\u2fff' && !known.has(c)) miss.add(c);
if (miss.size)
  console.warn(
    `::warning::フォントに 入っていない文字 ${miss.size}こ（iPhone の文字で出ます）：${[...miss].join('').slice(0, 80)}　→ ios/fonts.py で 作りなおし`
  );
console.log(
  `✓ ios/www　${files.length}ファイル　${(files.reduce((a, f) => a + fs.statSync(f).size, 0) / 1048576).toFixed(1)}MB`
);
