// 形の データを 小さく しまう。見た目は そのままで、メモリを 3分の2に する
import * as THREE from './three.js';
const { toHalfFloat, fromHalfFloat } = THREE.DataUtils;
const gone = new Float32Array(0);
// 画面の 部品（GPU）へ 送ったら、手もとの 写しは すてる
const once = a => a.onUpload(() => (a.array = gone));
/** p=位置 n=向き u=模様 c=色（1より 明るい 色も ある）i=三角形の 番号 */
export function packed(p, n, u, c, i) {
  const k = p.length / 3,
    N = new Int8Array(k * 4),
    C = new Uint16Array(k * 4),
    one = toHalfFloat(1),
    g = new THREE.BufferGeometry();
  for (let j = 0; j < k; j++) {
    for (let m = 0; m < 3; m++) {
      N[j * 4 + m] = Math.round(n[j * 3 + m] * 127);
      C[j * 4 + m] = toHalfFloat(c[j * 3 + m]);
    }
    C[j * 4 + 3] = one;
  }
  const f32 = a => (a instanceof Float32Array ? a : new Float32Array(a)),
    ix = k > 65535 ? Uint32Array : Uint16Array;
  g.setAttribute('position', new THREE.BufferAttribute(f32(p), 3));
  g.setAttribute('normal', once(new THREE.BufferAttribute(N, 4, true)));
  g.setAttribute('uv', once(new THREE.BufferAttribute(f32(u), 2)));
  g.setAttribute('color', new THREE.Float16BufferAttribute(C, 4));
  g.setIndex(once(new THREE.BufferAttribute(i instanceof ix ? i : new ix(i), 1)));
  g.computeBoundingSphere();
  return g;
}
// 色を d ばいの 暗さに（4つめは すけぐあい なので さわらない）
export const dim = (to, i, from, k, d) => {
  for (let m = 0; m < 3; m++) to[i + m] = toHalfFloat(fromHalfFloat(from[k + m]) * d);
};
