// 식물·그릇 꼴 — 모두 꼭짓점 색으로 칠한 기하(kit 의 paintAll)로 돌려준다. 바닥(흙 위)이 y = 0, 가운데가 원점이라 받침 윗면에 그대로 놓으면 뜨거나 박히지 않는다.
//   leafG: 휘어 뻗는 잎 한 장(+z 쪽으로) · stalkG: 이삭 달린 줄기(이삭 없이) · earG: 이삭 하나 · cabbageG: 배추 · boltG: 꽃대와 네 잎 꽃 · radishG: 무 ·
//   peaG: 받침대를 감고 오르는 완두 · peaFlowerG · podG: 꼬투리 · seedG: 둥근 씨/주름진 씨 · onggiG: 옹기 · reedG: 갈대 · sproutG: 새싹

import * as THREE from 'three';
import { type Pt, boxG, cylG, paint, paintAll, paintG, rodG } from './kit';
import { rng } from './common';

type G = THREE.BufferGeometry;

/** 잎 한 장: 뿌리(원점)에서 +z 로 뻗는다. a0·a1 = 뿌리·끝에서의 오르막 각(rad), cup = 옆이 말려 올라간 만큼, fat = 가장 넓은 자리(0~1) */
export function leafG(len: number, w: number, a0: number, a1: number, cup = 0.25, fat = 0.5, nu = 8): G {
  const nv = 4;
  const pos: number[] = [];
  const idx: number[] = [];
  let z = 0;
  let y = 0;
  for (let i = 0; i <= nu; i++) {
    const t = i / nu;
    const a = a0 + (a1 - a0) * t;
    const p = Math.log(0.5) / Math.log(fat);
    const hw = (w / 2) * Math.max(0.05, Math.sin(Math.PI * Math.pow(Math.min(0.985, t * 0.97 + 0.015), p)));
    for (let j = 0; j <= nv; j++) {
      const v = (j / nv) * 2 - 1;
      const up = cup * hw * v * v;
      pos.push(v * hw, y + Math.cos(a) * up, z - Math.sin(a) * up);
    }
    z += (Math.cos(a) * len) / nu;
    y += (Math.sin(a) * len) / nu;
  }
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const q = i * (nv + 1) + j;
      idx.push(q, q + nv + 1, q + 1, q + 1, q + nv + 1, q + nv + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const at = (g: G, x: number, y: number, z: number, ry = 0): G => {
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
};

const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, seg = 10): G => {
  const g = new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)));
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return g;
};

/** 이삭이 달릴 줄기(높이 h, 이삭은 줄기 끝에 따로) */
export function stalkG(h: number): G {
  return paintAll([
    paint(0xb9a24a, rodG([0, 0, 0], [0, h, 0], 0.006, 6)),
    ...[0.25, 0.45, 0.62].map((k, i) => paintG(at(leafG(0.2, 0.026, 1.0, -0.5, 0.2, 0.35, 6), 0, h * k, 0, i * 2.2 + 0.6), 0x8fa24a))
  ]);
}

/** 이삭 하나(아래 끝이 원점, 길이 약 0.2): 낟알이 두 줄씩 엇갈려 붙고 까끄라기가 난다 */
export function earG(): G {
  const grain: G[] = [];
  const awn: G[] = [];
  for (let i = 0; i < 8; i++)
    for (const [k, a] of [
      [1, 0],
      [-1, 0],
      [1, Math.PI / 2],
      [-1, Math.PI / 2]
    ] as const) {
      const y = 0.016 + i * 0.022 + (a ? 0.011 : 0);
      const g = ball(0.0135, 0, 0, 0, 0.75, 1.35, 0.75, 8);
      g.rotateZ(-0.4 * k);
      g.translate(0.0125 * k, y, 0);
      g.rotateY(a);
      grain.push(g);
      if (i > 3) {
        const r = rodG([0.014 * k, y + 0.012, 0], [0.034 * k, y + 0.075, 0], 0.0011, 3);
        r.rotateY(a);
        awn.push(r);
      }
    }
  return paintAll([paint(0xe2b247, ...grain), paint(0xc9a955, ...awn, rodG([0, 0, 0], [0, 0.19, 0], 0.004, 5))]);
}

/** 배추(반지름 r 쯤). 바깥 잎은 진하고 속은 연하다 */
export function cabbageG(r: number, seed = 1): G {
  const q = rng(seed * 97);
  const list: G[] = [];
  const head = ball(r * 0.62, 0, r * 0.72, 0, 0.95, 1.15, 0.95, 16);
  list.push(paintG(head, 0xd6e08a));
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + k * 0.45 + q() * 0.15;
      const len = r * (k ? 1.55 : 1.75);
      const leaf = leafG(len, r * 1.05, k ? 1.35 : 0.85, k ? 1.9 : 0.75, 0.55, 0.62);
      list.push(paintG(at(leaf, Math.sin(a) * r * 0.24, r * 0.05, Math.cos(a) * r * 0.24, a), k ? 0xa9c662 : 0x6f9f45));
      const rib = leafG(len * 0.72, r * 0.2, k ? 1.35 : 0.85, k ? 1.8 : 0.78, 0.2, 0.3);
      list.push(paintG(at(rib, Math.sin(a) * r * 0.22, r * 0.065, Math.cos(a) * r * 0.22, a), 0xeef0d2));
    }
  return paintAll(list);
}

/** 꽃대와 십자 꽃(배추 노랑·무 흰빛). 아래 끝이 원점 */
export function boltG(h: number, petal: number, stem = 0x6f9f45): G {
  const list: G[] = [paint(stem, rodG([0, 0, 0], [0, h, 0], 0.008, 6))];
  const spots: Pt[] = [
    [0, h, 0],
    [0.05, h * 0.86, 0.02],
    [-0.045, h * 0.8, 0.03],
    [0.02, h * 0.9, -0.05],
    [-0.02, h * 0.74, -0.045]
  ];
  for (const [x, y, z] of spots) {
    if (x || z) list.push(paint(stem, rodG([0, y - 0.07, 0], [x, y, z], 0.004, 5)));
    const pet: G[] = [];
    for (let i = 0; i < 4; i++) pet.push(at(leafG(0.032, 0.024, 0.35, 0.1, 0.1, 0.65, 4), x, y, z, (i * Math.PI) / 2));
    list.push(paint(petal, ...pet), paint(0xe0a818, ball(0.006, x, y + 0.006, z, 1, 1, 1, 6)));
  }
  return paintAll(list);
}

/** 무: 흙 위로 올라온 흰 뿌리(위는 연두)와 잎. big = 잎이 많은가, dark = 줄기가 진한가 */
export function radishG(r: number): G {
  const list: G[] = [
    paintG(cylG(r, r * 0.9, 'y', 0, r * 0.45, 0, 18, r * 0.96), 0xf3f1e6),
    paintG(cylG(r * 0.72, r * 0.35, 'y', 0, r * 1.07, 0, 18, r), 0xb8cf85)
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    list.push(paintG(at(leafG(r * 3.4, r * 0.95, 1.25, 0.15, 0.25, 0.68), Math.sin(a) * r * 0.25, r * 1.2, Math.cos(a) * r * 0.25, a), i % 2 ? 0x5f9440 : 0x74a94e));
  }
  return paintAll(list);
}

/** 어린 자손: 잎 수와 줄기 색으로 성질이 보인다(잎 많음/적음 · 줄기 진함/연함) */
export function kidG(many: boolean, strong: boolean, round: boolean): G {
  const n = many ? 9 : 4;
  const list: G[] = [];
  const stem = strong ? 0x2f6b2c : 0xc3d07a;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.25;
    const L = round ? 0.12 : 0.15;
    const up = i % 2 ? 1.25 : 0.8;
    list.push(paintG(at(leafG(L, round ? 0.075 : 0.05, up, up - 0.75, 0.35, 0.62), Math.sin(a) * 0.012, 0.035, Math.cos(a) * 0.012, a), i % 2 ? 0x8fbf5a : 0x74a94e));
    list.push(paintG(at(leafG(L * 0.6, 0.017, up + 0.03, up - 0.3, 0.1, 0.3, 5), Math.sin(a) * 0.012, 0.039, Math.cos(a) * 0.012, a), stem));
  }
  list.push(paint(stem, cylG(0.016, 0.05, 'y', 0, 0.025, 0, 10, 0.012)));
  return paintAll(list);
}

/** 완두꽃(뒤 꽃잎 · 옆 날개 둘 · 아래 배 꼴). 앞 = +z, 붙는 곳이 원점 */
export function peaFlowerG(k = 1, col = 0xffffff): G {
  const back = new THREE.SphereGeometry(0.045, 14, 8, 0, Math.PI);
  back.scale(1.05, 0.95, 0.3);
  back.translate(0, 0.03, 0.0);
  const wing = (s: number): G => {
    const g = ball(0.02, 0, 0, 0, 0.45, 0.8, 1.15, 10);
    g.rotateY(s * 0.35);
    g.translate(s * 0.012, 0.012, 0.026);
    return g;
  };
  const list = [paint(col, back), paint(0xf4d9e6, wing(1), wing(-1)), paint(0xeef2d8, ball(0.013, 0, 0.0, 0.03, 0.7, 0.8, 1.5, 8)), paint(0x7fae55, ball(0.012, 0, 0, -0.004, 1, 1, 1.2, 8))];
  const g = paintAll(list);
  g.scale(k, k, k);
  return g;
}

/** 꼬투리(매달린 위 끝이 원점, 아래로 len) */
export function podG(len = 0.16, open = false): G {
  const g = ball(0.5, 0, -0.5, 0, 0.22, 1, 0.12, 14);
  g.scale(len, len, len);
  const list = [paint(0x86b552, g), paint(0x6a9a40, rodG([0, 0.02, 0], [0, -0.01, 0], 0.004, 5))];
  if (open) for (let i = 0; i < 5; i++) list.push(paint(0xb8cf62, ball(len * 0.075, 0, -len * (0.2 + i * 0.15), len * 0.05, 1, 1, 1, 10)));
  return paintAll(list);
}

/** 씨 하나(반지름 1) */
export function seedG(wrinkled: boolean): G {
  const g = new THREE.SphereGeometry(1, wrinkled ? 18 : 14, wrinkled ? 13 : 10);
  if (wrinkled) {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const k = 0.86 + 0.13 * Math.sin(x * 5.2 + y * 3.1) * Math.sin(z * 5.6 - y * 4.3) + 0.09 * Math.sin(y * 9 + z * 6);
      p.setXYZ(i, x * k, y * k * 0.86, z * k);
    }
    g.computeVertexNormals();
  }
  return g;
}

/** 받침대를 감고 오르는 완두(높이 h). 화분 없이 흙 윗면부터 */
export function peaG(h: number, seed = 1): G {
  const r = rng(seed * 131);
  const list: G[] = [paint(0xb07a44, rodG([0, 0, 0], [0, h + 0.08, 0], 0.012, 8))];
  const pts = 26;
  let prev: Pt = [0.03, 0, 0];
  const vine: G[] = [];
  const leaves: G[] = [];
  const curl: G[] = [];
  for (let i = 1; i <= pts; i++) {
    const t = i / pts;
    const a = t * 10 + seed;
    const p: Pt = [Math.cos(a) * 0.032, t * h, Math.sin(a) * 0.032];
    vine.push(rodG(prev, p, 0.007 - 0.003 * t, 5));
    if (i % 3 === 0) {
      const ry = a + Math.PI / 2 + r() * 0.5;
      for (const s of [-1, 1]) {
        const L = leafG(0.14, 0.09, 0.5, -0.2, 0.2, 0.5, 6);
        L.rotateY(s * 0.55);
        leaves.push(at(L, p[0], p[1], p[2], ry));
      }
      if (i % 6 === 0) curl.push(rodG(p, [p[0] + Math.sin(ry) * 0.13, p[1] + 0.05, p[2] + Math.cos(ry) * 0.13], 0.002, 4));
    }
    prev = p;
  }
  list.push(paint(0x7fae4e, ...vine, ...curl), paint(0x6da144, ...leaves));
  return paintAll(list);
}

/** 옹기(바닥이 y 0). lid = 뚜껑까지. 앞을 잘라 속을 보일 때는 cut(rad) 만큼 앞(+z)을 비운다 */
export function onggiG(r: number, h: number, lid = true, cut = 0, color = 0x7a4326): G {
  const prof = [
    [0, 0],
    [0.62, 0],
    [0.86, 0.2],
    [1, 0.48],
    [0.95, 0.72],
    [0.74, 0.93],
    [0.72, 0.97],
    [0.8, 1]
  ].map(([a, b]) => new THREE.Vector2(a! * r, b! * h));
  const list: G[] = [];
  // Lathe 는 +z 에서 시작해 +x 쪽으로 돈다 → 앞(+z)을 가운데로 비운다
  const body = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(22), cut ? 40 : 28, cut / 2, Math.PI * 2 - cut);
  list.push(paintG(body, color));
  const ring = new THREE.TorusGeometry(r * 0.985, r * 0.014, 5, 40, Math.PI * 2 - cut);
  ring.rotateX(Math.PI / 2);
  ring.rotateY(-Math.PI / 2 - cut / 2 + Math.PI);
  ring.translate(0, h * 0.62, 0);
  if (!cut) list.push(paintG(ring, 0x5c301a));
  else ring.dispose();
  if (lid) list.push(lidG(r, h, color));
  return paintAll(list);
}

/** 옹기 뚜껑(옹기 위에 얹힌 자리) */
export function lidG(r: number, h: number, color = 0x7a4326): G {
  const p = [
    [0.9, 0],
    [0.9, 0.07],
    [0.5, 0.2],
    [0.17, 0.24],
    [0.2, 0.34],
    [0, 0.36]
  ].map(([a, b]) => new THREE.Vector2(a! * r, h + b! * r));
  return paintG(new THREE.LatheGeometry(p, 28), color);
}

/** 갈대 한 포기(줄기 n 개, 높이 h) */
export function reedG(h: number, n: number, spread: number, seed = 3): G {
  const r = rng(seed * 57);
  const list: G[] = [];
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * spread;
    const z = (r() - 0.5) * spread * 0.6;
    const k = h * (0.75 + r() * 0.3);
    const lean = (r() - 0.5) * 0.08;
    list.push(paint(0x7fa552, rodG([x, 0, z], [x + lean, k, z], 0.006, 5)));
    list.push(paintG(at(leafG(h * 0.5, 0.026, 1.15, 0.2, 0.2, 0.35, 6), x, k * 0.3, z, r() * 6.2), 0x8db660));
    const tuft = ball(0.02, x + lean, k + 0.04, z, 0.75, 2.6, 0.75, 8);
    list.push(paintG(tuft, 0xb58c5e));
  }
  return paintAll(list);
}

/** 화분(흙 윗면이 y = h) */
export function potG(r: number, h: number, color = 0xb5603a): G {
  return paintAll([paint(color, cylG(r, h, 'y', 0, h / 2, 0, 24, r * 0.76), cylG(r * 1.08, h * 0.18, 'y', 0, h * 0.91, 0, 24)), paint(0x5e4630, cylG(r * 0.94, 0.01, 'y', 0, h * 1.002, 0, 24))]);
}

/** 밭이랑: 길이 len(x), 이랑 n 개(z 로 늘어섬), 폭 d */
export function furrowG(len: number, d: number, n: number, h = 0.06): G {
  const list: G[] = [paintG(boxG(len, 0.03, d, 0, 0.015, 0), 0x6b4d33)];
  for (let i = 0; i < n; i++) {
    const g = new THREE.CylinderGeometry(1, 1, len, 12, 1, false, -Math.PI / 2, Math.PI);
    g.rotateZ(Math.PI / 2);
    g.rotateX(-Math.PI / 2);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    g.scale(1, h / (b.max.y - b.min.y), (d / n) * 0.42 / ((b.max.z - b.min.z) / 2));
    g.translate(0, 0.03, -d / 2 + (d / n) * (i + 0.5));
    list.push(paintG(g, 0x855f3f));
  }
  return paintAll(list);
}
