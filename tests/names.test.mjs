// 動かさなくても わかる まちがい：読みこみ（import）わすれ、ない ものを 読みこむ、つづりの まちがい
import fs from 'node:fs';
import * as acorn from 'acorn';

const DIR = new URL('../js/', import.meta.url),
  KNOWN = new Set(
    `window document navigator localStorage sessionStorage performance console Math Object Array JSON Number String
    Promise Map Set WeakMap Uint8Array Uint8ClampedArray Uint16Array Uint32Array Int8Array Int16Array Int32Array
    Float32Array Infinity NaN undefined isNaN parseInt parseFloat setTimeout clearTimeout setInterval clearInterval
    requestAnimationFrame fetch Image Blob URL addEventListener dispatchEvent Event Boolean innerWidth innerHeight devicePixelRatio
    location indexedDB Error Date screen matchMedia getComputedStyle AudioContext webkitAudioContext OfflineAudioContext
    MutationObserver NodeFilter Node Storage RegExp TypeError arguments globalThis`.split(/\s+/)
  ),
  kids = n => Object.entries(n).filter(([k, v]) => k !== 'loc' && v && typeof v === 'object');

const bind = (p, s) => {
  if (!p) return;
  if (p.type === 'Identifier') s.add(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => bind(q.value || q.argument, s));
  else if (p.type === 'ArrayPattern') p.elements.forEach(q => bind(q, s));
  else if (p.type === 'AssignmentPattern') bind(p.left, s);
  else if (p.type === 'RestElement') bind(p.argument, s);
};
// その 中で つくられる 名前を あつめる（関数の 中までは 入らない）
const declare = (n, s) => {
  if (Array.isArray(n)) n.forEach(x => x && declare(x, s));
  else if (n.type === 'ImportDeclaration') n.specifiers.forEach(x => s.add(x.local.name));
  else if (/^(Function|Class)Declaration$/.test(n.type)) s.add(n.id.name);
  else if (!/Function|Class/.test(n.type || '')) {
    if (n.type === 'VariableDeclaration') n.declarations.forEach(d => bind(d.id, s));
    kids(n).forEach(([, v]) => declare(v, s));
  }
};
const exported = new Map();
const parse = f =>
  acorn.parse(fs.readFileSync(new URL(f, DIR), 'utf8'), {
    ecmaVersion: 'latest',
    sourceType: 'module',
    locations: true
  });

export function names() {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js')),
    trees = new Map(files.map(f => [f, parse(f)])),
    out = [];
  for (const [f, t] of trees) {
    const s = new Set();
    for (const n of t.body) {
      if (n.type === 'ExportAllDeclaration') s.add('*');
      if (n.type !== 'ExportNamedDeclaration') continue;
      if (n.declaration) declare(n.declaration, s);
      n.specifiers.forEach(x => s.add(x.exported.name));
    }
    exported.set(f, s);
  }
  // 音の 名まえ：sfx('◯◯') の ◯◯が js/audio.js に あるか
  const SND = new Set(
    trees
      .get('audio.js')
      .body.flatMap(n => n.declarations || [])
      .find(d => d.id.name === 'SFX')
      .init.properties.map(q => q.key.name || q.key.value)
  );
  for (const [f, t] of trees) {
    const at = (n, text) => out.push(`js/${f}:${n.loc.start.line}　${text}`);
    for (const n of t.body)
      if (n.type === 'ImportDeclaration' && n.source.value.startsWith('./')) {
        const E = exported.get(n.source.value.slice(2));
        if (!E) at(n, `${n.source.value} が ない`);
        else if (!E.has('*'))
          for (const x of n.specifiers)
            if (x.type === 'ImportSpecifier' && !E.has(x.imported.name))
              at(x, `${n.source.value} に ${x.imported.name} が ない`);
      }
    const walk = (n, scopes) => {
      if (Array.isArray(n)) {
        n.forEach(x => x && walk(x, scopes));
        return;
      }
      const inside = s => [...scopes, s];
      switch (n.type) {
        case 'Identifier':
          if (!KNOWN.has(n.name) && !scopes.some(s => s.has(n.name))) at(n, `${n.name} が どこにも ない`);
          return;
        case 'FunctionDeclaration':
        case 'FunctionExpression':
        case 'ArrowFunctionExpression': {
          const s = new Set(n.id ? [n.id.name] : []);
          n.params.forEach(p => bind(p, s));
          declare(n.body, s);
          const defaults = p => {
            if (!p) return;
            if (p.type === 'AssignmentPattern') {
              walk(p.right, inside(s));
              defaults(p.left);
            } else if (p.type === 'ObjectPattern') p.properties.forEach(q => defaults(q.value || q.argument));
            else if (p.type === 'ArrayPattern') p.elements.forEach(defaults);
          };
          n.params.forEach(defaults);
          walk(n.body, inside(s));
          return;
        }
        case 'CatchClause': {
          const s = new Set();
          bind(n.param, s);
          walk(n.body, inside(s));
          return;
        }
        case 'CallExpression':
          if (n.callee.name === 'sfx') {
            const a = n.arguments[0];
            for (const q of a?.type === 'ConditionalExpression' ? [a.consequent, a.alternate] : [a])
              if (q?.type === 'Literal' && !SND.has(q.value)) at(n, `音「${q.value}」が ない`);
          }
          walk(n.callee, scopes);
          walk(n.arguments, scopes);
          return;
        case 'MemberExpression':
          walk(n.object, scopes);
          if (n.computed) walk(n.property, scopes);
          return;
        case 'Property':
        case 'MethodDefinition':
        case 'PropertyDefinition':
          if (n.computed) walk(n.key, scopes);
          if (n.value) walk(n.value, scopes);
          return;
        case 'ExportNamedDeclaration':
          if (n.declaration) walk(n.declaration, scopes);
          return;
        case 'LabeledStatement':
          walk(n.body, scopes);
          return;
        case 'ImportDeclaration':
        case 'ExportAllDeclaration':
        case 'BreakStatement':
        case 'ContinueStatement':
        case 'MetaProperty':
          return;
        default:
          kids(n).forEach(([, v]) => walk(v, scopes));
      }
    };
    const top = new Set();
    t.body.forEach(n => declare(n.declaration || n, top));
    walk(t.body, [top]);
  }
  return out;
}
