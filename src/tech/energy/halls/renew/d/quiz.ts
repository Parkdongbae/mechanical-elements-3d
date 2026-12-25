// renew-quiz 땅·물·바람·햇빛 퀴즈 — 둥근 받침 위에서 천천히 도는 큰 바람개비 + 이름표. [E] 로 6문제 창을 연다(정답 자리 ③ ① ④ ② ① ③).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, roundPlinth, D_COLOR } from '../common';
import { QUIZ } from '../data';
import type { Slot } from '../zone';
import { cylG, mergeGeos } from '../kit';

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [X, Z] = s.pos;
  const H = 0.9;
  roundPlinth(c, X, Z, 0.7, H, true, c.M.glowD);
  c.statics.add(new THREE.Mesh(mergeGeos([cylG(0.14, 0.05, 'y', X, H + 0.025, Z, 24), cylG(0.02, 0.62, 'y', X, H + 0.33, Z, 14)]), c.M.woodDark));
  // 네 갈래 바람개비: 햇빛·물·땅·풀 색(꼭짓점 색으로 한 덩어리)
  const cols = [0xe3a21f, 0x3f94cf, 0xc46a3c, 0x4c9a3f];
  const geos = cols.map((col, i) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(0.3, 0);
    sh.quadraticCurveTo(0.3, 0.14, 0.17, 0.17);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: false });
    g.rotateZ((i * Math.PI) / 2);
    const k = new THREE.Color(col);
    const n = g.attributes.position!.count;
    const a = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) k.toArray(a, j * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  });
  const pos: number[] = [];
  const nor: number[] = [];
  const clr: number[] = [];
  for (const g of geos) {
    pos.push(...(g.attributes.position!.array as Float32Array));
    nor.push(...(g.attributes.normal!.array as Float32Array));
    clr.push(...(g.attributes.color!.array as Float32Array));
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3));
  const mill = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }));
  mill.position.set(X, H + 0.62, Z + 0.035);
  c.statics.add(new THREE.Mesh(cylG(0.026, 0.09, 'z', X, H + 0.62, Z + 0.02, 16), c.M.brass));
  c.kit.root.add(mill);
  tags.add(QUIZ.title, [X, H + 1.12, Z], { color: D_COLOR });
  c.kit.station({ id: QUIZ.id, title: QUIZ.title, pos: [X, Z + 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.45, verb: QUIZ.verb, quiz: QUIZ.items });
  return {
    update(dt) {
      mill.rotation.z -= Math.min(dt, 0.1) * 0.9;
    }
  };
}
