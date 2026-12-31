// 当たり判定と足場。向きのある箱（世界座標）と、田んぼ用の「設計図の箱」がある
import { heightAt, uv, at, fall, riverDist, roadZ, tangent } from './terrain.js';
const CELL = 10, grid = new Map(), plats = new Map(), fields = new Map();
const key = (i, j) => i * 1000 + j;
function put(map, o, x0, z0, x1, z1) {
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = key(i, j); if (!map.has(k)) map.set(k, []); map.get(k).push(o);
    }
}
export const addCircleW = (x, z, r) => put(grid, { x, z, r }, x - r - 1, z - r - 1, x + r + 1, z + r + 1);
export const addCircle = (u, v, r) => { const p = at(u, v); addCircleW(p.x, p.z, r); };
const box = (u, v, w, d, ry) => { const p = at(u, v), r = p.r + ry, c = Math.cos(r), s = Math.sin(r), ex = Math.abs(c * w / 2) + Math.abs(s * d / 2), ez = Math.abs(s * w / 2) + Math.abs(c * d / 2); return [{ x: p.x, z: p.z, c, s, w: w / 2, d: d / 2, yaw: r }, p.x - ex, p.z - ez, p.x + ex, p.z + ez]; };
export const addBox = (u, v, w, d, top = 5, minY = -99, maxY = 99, ry = 0) => {   // minY〜maxY（地面からではなく絶対の高さ）にいるときだけ当たる
  const [o, a, b, c, e] = box(u, v, w, d, ry); put(grid, Object.assign(o, { top, minY, maxY }), a - 1, b - 1, c + 1, e + 1); return o;
};
// y は数値か (u,v)=>高さ
export const addPlatform = (u, v, w, d, y, kind = 'wood', ry = 0) => { const [o, a, b, c, e] = box(u, v, w, d, ry); put(plats, Object.assign(o, { y, kind }), a, b, c, e); };
export const addField = (u, v, w, d, y, kind) => put(fields, { x0: u - w / 2, x1: u + w / 2, z0: v - d / 2, z1: v + d / 2, y, kind }, u - w / 2, v - d / 2, u + w / 2, v + d / 2);

const near = (map, x, z) => map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [];
const out = { y: 0, kind: 'grass' };
export function surfaceAt(x, z, curY) {
  out.y = heightAt(x, z); const [u, v] = uv(x, z); out.kind = riverDist(x, z) < 6 && out.y < fall(u) - .8 ? 'water' : 'grass'; if (Math.abs(z - roadZ(x)) * Math.cos(tangent(x)) < 2.55) out.y += .06;      // 舗装の厚み
  for (const p of near(plats, x, z)) {
    const a = x - p.x, b = z - p.z; if (Math.abs(a * p.c - b * p.s) > p.w || Math.abs(a * p.s + b * p.c) > p.d) continue;
    const y = typeof p.y === 'function' ? p.y(u, v) : p.y; if (y >= out.y && y <= curY + .75) { out.y = y; out.kind = p.kind; }
  }
  for (const p of near(fields, u, v)) if (u >= p.x0 && u <= p.x1 && v >= p.z0 && v <= p.z1 && p.y >= out.y && p.y <= curY + .75) { out.y = p.y; out.kind = p.kind; }
  return out;
}
export function resolve(pos, r) {
  for (let pass = 0; pass < 2; pass++) for (const o of near(grid, pos.x, pos.z)) {
    const dx = pos.x - o.x, dz = pos.z - o.z;
    if (o.r !== undefined) {
      const l = Math.hypot(dx, dz), m = o.r + r;
      if (l < m) { const k = l > 1e-4 ? m / l : 0; pos.x = k ? o.x + dx * k : o.x + m; pos.z = o.z + dz * k; }
    } else if (pos.y >= o.minY && pos.y <= o.maxY) {
      let a = dx * o.c - dz * o.s, b = dx * o.s + dz * o.c; const W = o.w + r, D = o.d + r; if (Math.abs(a) >= W || Math.abs(b) >= D) continue;
      if (W - Math.abs(a) < D - Math.abs(b)) a = Math.sign(a || 1) * W; else b = Math.sign(b || 1) * D;
      pos.x = o.x + a * o.c + b * o.s; pos.z = o.z - a * o.s + b * o.c;
    }
  }
}
export function blocked(x, y, z) {   // カメラが建物に入らないように
  for (const o of near(grid, x, z)) { if (o.r !== undefined) continue; const a = x - o.x, b = z - o.z; if (y < heightAt(x, z) + o.top && Math.abs(a * o.c - b * o.s) < o.w + .3 && Math.abs(a * o.s + b * o.c) < o.d + .3) return true; }
  return false;
}
