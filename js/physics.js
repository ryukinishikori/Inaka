// 当たり判定と足場。箱は向きつき。部屋の中（x>900）も同じしくみ
import { heightAt, riverDist, pondR, waterAt, FAR, tabi, indoors } from './terrain.js';
const CELL = 10,
  grid = new Map(),
  plats = new Map(),
  roads = new Map(),
  key = (i, j) => i * 1000 + j;
function put(map, o, x0, z0, x1, z1) {
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = key(i, j);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(o);
    }
}
export const addCircle = (x, z, r, top = 9) => put(grid, { x, z, r, top }, x - r - 1, z - r - 1, x + r + 1, z + r + 1),
  addCircleW = addCircle;
const box = (x, z, w, d, r) => {
  const c = Math.cos(r),
    s = Math.sin(r),
    ex = Math.abs((c * w) / 2) + Math.abs((s * d) / 2),
    ez = Math.abs((s * w) / 2) + Math.abs((c * d) / 2);
  return [{ x, z, c, s, w: w / 2, d: d / 2, yaw: r }, x - ex, z - ez, x + ex, z + ez];
};
// top=高さ（地面から）、minY〜maxY（絶対の高さ）にいるときだけ当たる
export const addBox = (x, z, w, d, top = 5, minY = -99, maxY = 99, ry = 0) => {
  const [o, a, b, c, e] = box(x, z, w, d, ry);
  put(grid, Object.assign(o, { top, minY, maxY }), a - 1, b - 1, c + 1, e + 1);
  return o;
};
// 乗れる物：y は数値か (x,z)=>高さ。under>0 なら、下をくぐれる
export const addPlatform = (x, z, w, d, y, kind = 'wood', ry = 0) => {
  const [o, a, b, c, e] = box(x, z, w, d, ry);
  put(plats, Object.assign(o, { y, kind }), a, b, c, e);
  return o;
};
export const addRoad = (ax, az, bx, bz, w) => {
  const x = (ax + bx) / 2,
    z = (az + bz) / 2,
    [o, a, b, c, e] = box(x, z, Math.hypot(bx - ax, bz - az), w, -Math.atan2(bz - az, bx - ax));
  put(roads, o, a, b, c, e);
};
const near = (map, x, z) => map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [],
  within = (p, x, z, e = 0) => {
    const a = x - p.x,
      b = z - p.z;
    return Math.abs(a * p.c - b * p.s) <= p.w + e && Math.abs(a * p.s + b * p.c) <= p.d + e;
  };
// 目に 見える 床の 高さ（地面から。歩道・砂利・石段など）を 教えてくれる 関数。x>900 は 部屋の 中
let lift = () => 0;
export const setLift = f => {
  lift = f;
};
// 物の 上の 面の 高さ
const topY = o => (o.Y !== undefined && o.T === o.top ? o.Y : ((o.T = o.top), (o.Y = heightAt(o.x, o.z) + o.top)));
// 新しい 建物を 建てる 場所の、古い 当たり判定を なくす
export function freeArea(x, z, w, d) {
  const s = new Set();
  for (let i = Math.floor((x - w / 2) / CELL); i <= Math.floor((x + w / 2) / CELL); i++)
    for (let j = Math.floor((z - d / 2) / CELL); j <= Math.floor((z + d / 2) / CELL); j++)
      for (const o of grid.get(key(i, j)) || []) s.add(o);
  for (const o of s) if (Math.abs(o.x - x) < w / 2 && Math.abs(o.z - z) < d / 2) o.top = -99;
}
const out = { y: 0, kind: 'grass' };
export function surfaceAt(x, z, curY) {
  out.y = heightAt(x, z);
  out.kind = 'grass';
  const up = lift(x, z);
  if (x > FAR) out.kind = tabi.d?.kind?.(x - tabi.d.x, z, out.y) || 'grass';
  else if (x > 900) {
    out.kind = 'stone';
    out.y += up;
  } else if (riverDist(x, z) < 16 && out.y < waterAt(200, z) - 0.2) out.kind = 'water';
  else if (pondR(x, z) < 1.1 && out.y < waterAt(-60, 90) - 0.2) out.kind = 'water';
  else if (onRoad(x, z)) {
    out.y += Math.max(0.06, up);
    out.kind = 'stone';
  } else if (up) {
    out.y += up;
    if (up > 0.03) out.kind = 'stone';
  }
  for (const p of near(plats, x, z)) {
    if (!within(p, x, z)) continue;
    const y = typeof p.y === 'function' ? p.y(x, z, curY) : p.y;
    if (y >= out.y && y <= curY + 0.75) {
      out.y = y;
      out.kind = p.kind;
    }
  }
  return out;
}
// 低い 物（ベンチ・石・鉢・塀・車の 屋根など）の 上にも 立てる。step=歩いて のぼれる 段
export const STEP = 0.37;
export function standAt(x, z, y, step = STEP) {
  const s = surfaceAt(x, z, y);
  for (const o of near(grid, x, z)) {
    if (o.top >= 3 || o.top < 0.08 || (o.r === undefined && (y < o.minY || y > o.maxY))) continue;
    const Y = topY(o);
    if (Y <= s.y || Y > y + step) continue;
    if (o.r !== undefined ? Math.hypot(x - o.x, z - o.z) > o.r + 0.05 : !within(o, x, z, 0.05)) continue;
    s.y = Y;
    s.kind = 'stone';
  }
  return s;
}
export const onRoad = (x, z) => near(roads, x, z).some(p => within(p, x, z));
// 背の 高い 建物の 屋根の 高さ（建物の 上で なければ null）。敵は 壁に めりこまずに、よじのぼる
export function roofAt(x, z, pad = 0) {
  let y = null;
  for (const o of near(grid, x, z)) {
    if (o.r !== undefined || o.top < 2.2 || o.minY > -50 || o.thin || !within(o, x, z, pad)) continue;
    const t = topY(o);
    if (y === null || t > y) y = t;
  }
  return y;
}
// いま いる 道の 向きと、車の 向き a との ずれ（道の 上で なければ 0）
export function roadAim(x, z, a) {
  let m = 9;
  for (const p of near(roads, x, z)) {
    if (!within(p, x, z)) continue;
    let d = (Math.atan2(p.c, -p.s) - a) % Math.PI;
    if (d > Math.PI / 2) d -= Math.PI;
    if (d < -Math.PI / 2) d += Math.PI;
    if (Math.abs(d) < Math.abs(m)) m = d;
  }
  return m === 9 ? 0 : m;
}
// 円（半径 r）を 物の 外へ 押しもどす。step より 低い 段は じゃまを しない
export function resolve(pos, r, step = 0.05) {
  let hit = false;
  for (let pass = 0; pass < 2; pass++)
    for (const o of near(grid, pos.x, pos.z)) {
      const dx = pos.x - o.x,
        dz = pos.z - o.z;
      if (o.r !== undefined) {
        const l = Math.hypot(dx, dz),
          m = o.r + r;
        if (l < m && pos.y < topY(o) - (o.top < 3 ? step : 0)) {
          const k = l > 1e-4 ? m / l : 0;
          pos.x = k ? o.x + dx * k : o.x + m;
          pos.z = o.z + dz * k;
          hit = true;
        }
      } else if (pos.y >= o.minY && pos.y <= o.maxY && !(o.top < 3 && pos.y > topY(o) - step)) {
        let a = dx * o.c - dz * o.s,
          b = dx * o.s + dz * o.c;
        const W = o.w + r,
          D = o.d + r;
        if (Math.abs(a) >= W || Math.abs(b) >= D) continue;
        // 箱の いちばん 近い 点から はなす（角は まるく すべる）
        const ca = Math.min(o.w, Math.max(-o.w, a)),
          cb = Math.min(o.d, Math.max(-o.d, b)),
          l = Math.hypot(a - ca, b - cb);
        if (l >= r) continue;
        if (l > 1e-5) {
          a = ca + ((a - ca) / l) * r;
          b = cb + ((b - cb) / l) * r;
        } else if (W - Math.abs(a) < D - Math.abs(b)) a = Math.sign(a || 1) * W;
        else b = Math.sign(b || 1) * D;
        pos.x = o.x + a * o.c + b * o.s;
        pos.z = o.z - a * o.s + b * o.c;
        hit = true;
      }
    }
  return hit;
}
export function blocked(x, y, z) {
  // カメラが建物に入らないように
  if (indoors(x)) return false;
  for (const o of near(grid, x, z)) {
    if (o.r !== undefined || o.top < 1.3 || o.maxY < 90 || o.thin) continue;
    if (y < heightAt(x, z) + o.top && within(o, x, z, 0.3)) return true;
  }
  return false;
}
export function wallAt(x, y, z) {
  for (const o of near(grid, x, z)) {
    if (o.r !== undefined) {
      if (Math.hypot(x - o.x, z - o.z) < o.r && y < heightAt(o.x, o.z) + o.top) return true;
    } else if (y >= o.minY && y <= o.maxY && y < heightAt(o.x, o.z) + o.top && within(o, x, z)) return true;
  }
  return false;
} // 弾が当たるか
export const solidAt = wallAt;
