// 当たり判定と足場
import { heightAt } from './terrain.js';
const CELL = 10, grid = new Map(), plats = new Map();
const key = (i, j) => i * 1000 + j;
function put(map, o, x0, z0, x1, z1) {
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = key(i, j); if (!map.has(k)) map.set(k, []); map.get(k).push(o);
    }
}
export const addCircle = (x, z, r) => put(grid, { x, z, r }, x - r - 1, z - r - 1, x + r + 1, z + r + 1);
export const addBox = (x, z, w, d, top = 5, minY = -99, maxY = 99) =>   // minY〜maxY の高さにいるときだけ当たる
  put(grid, { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, top, minY, maxY }, x - w / 2 - 1, z - d / 2 - 1, x + w / 2 + 1, z + d / 2 + 1);
// y は数値か (x,z)=>高さ
export const addPlatform = (x, z, w, d, y, kind = 'wood') =>
  put(plats, { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y, kind }, x - w / 2, z - d / 2, x + w / 2, z + d / 2);

const near = (map, x, z) => map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [];
const out = { y: 0, kind: 'grass' };
export function surfaceAt(x, z, curY) {
  out.y = heightAt(x, z); out.kind = out.y < -.8 ? 'water' : 'grass';
  for (const p of near(plats, x, z)) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) {
    const y = typeof p.y === 'function' ? p.y(x, z) : p.y;
    if (y >= out.y && y <= curY + .75) { out.y = y; out.kind = p.kind; }
  }
  return out;
}
export function resolve(pos, r) {
  for (let pass = 0; pass < 2; pass++) for (const o of near(grid, pos.x, pos.z)) {
    if (o.r !== undefined) {
      const dx = pos.x - o.x, dz = pos.z - o.z, l = Math.hypot(dx, dz), m = o.r + r;
      if (l < m) { const k = l > 1e-4 ? m / l : 0; pos.x = k ? o.x + dx * k : o.x + m; pos.z = o.z + dz * k; }
    } else if (pos.y >= o.minY && pos.y <= o.maxY) {
      const a = pos.x - o.x0 + r, b = o.x1 - pos.x + r, c = pos.z - o.z0 + r, d = o.z1 - pos.z + r, m = Math.min(a, b, c, d);
      if (m > 0) { if (m === a) pos.x -= a; else if (m === b) pos.x += b; else if (m === c) pos.z -= c; else pos.z += d; }
    }
  }
}
export function blocked(x, y, z) {   // カメラが建物に入らないように
  for (const o of near(grid, x, z)) if (o.r === undefined && y < heightAt(x, z) + o.top && x > o.x0 - .3 && x < o.x1 + .3 && z > o.z0 - .3 && z < o.z1 + .3) return true;
  return false;
}
