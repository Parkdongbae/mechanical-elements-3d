// 세탁기 모형 기하(들어가는 전시대와 순서 전시대가 함께 쓴다) — 몸통은 앞이 둥글게 트여 통이 보인다. 발 아랫면이 y = 0, 통 가운데는 (0, 0.27, 0.04), 앞 = +z.

import * as THREE from 'three';
import { COL, TAU, box, cylY, join, paint, ringG } from '../mech';

export function washerGeo(): THREE.BufferGeometry {
  const body = new THREE.Shape();
  body.moveTo(-0.24, 0);
  body.lineTo(0.24, 0);
  body.lineTo(0.24, 0.56);
  body.lineTo(-0.24, 0.56);
  body.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0.24, 0.165, 0, TAU, true);
  body.holes.push(hole);
  return join([
    paint(new THREE.ExtrudeGeometry(body, { depth: 0.02, bevelEnabled: false, curveSegments: 28 }).translate(0, 0.03, 0.17), COL.white),
    ...[-1, 1].map((s) => paint(box(0.02, 0.56, 0.36, s * 0.23, 0.31, -0.01), COL.white)),
    paint(box(0.48, 0.02, 0.38, 0, 0.6, 0), COL.white),
    paint(box(0.44, 0.56, 0.02, 0, 0.31, -0.18), 0xcfd6de),
    paint(box(0.44, 0.02, 0.34, 0, 0.04, -0.005), 0xcfd6de),
    paint(ringG(0.16, 0.19, 0.03, 0.2).translate(0, 0.27, 0), COL.blue),
    paint(box(0.44, 0.075, 0.008, 0, 0.535, 0.193), COL.navy),
    ...[-1, 1].flatMap((s) => [-1, 1].map((t) => paint(cylY(0.022, 0.03, s * 0.19, 0.015, t * 0.13, 14), COL.dark)))
  ]);
}

/** 통(앞이 트인 원통) · 돌기 셋 · 빨랫감. 축 = z */
export function drumGeo(): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [
    paint(new THREE.CylinderGeometry(0.158, 0.158, 0.24, 32, 1, true).scale(-1, 1, 1).rotateX(Math.PI / 2), 0xaab4be),
    paint(new THREE.CircleGeometry(0.158, 32).translate(0, 0, -0.118), 0x98a3ae)
  ];
  for (let i = 0; i < 3; i++) out.push(paint(box(0.03, 0.03, 0.22, 0, 0.142, 0).rotateZ((i / 3) * TAU), COL.steel));
  [COL.red, COL.gold, COL.teal, COL.orange].forEach((k, i) => {
    const a = i * 1.1 - 2.6;
    out.push(paint(new THREE.SphereGeometry(0.05, 14, 10).scale(1.2, 0.8, 1).translate(0.088 * Math.cos(a), 0.088 * Math.sin(a), 0.02 * (i % 2)), k));
  });
  return join(out);
}
