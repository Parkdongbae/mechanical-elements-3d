// 460 페어베언의 물푸개 전용 키트 — 물푸개 로컬 직사각 자르기(clipRect460)와 흐름 화살표(flowArrow460)
// 설계표 docs/mm507-sheets/460.md 의 해석 식 그대로.
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { mesh, type V2 } from '../../models/parts/geom';
import { setMM } from './mm';

/** 물푸개 돌쩌귀 높이(세계 y) — 로컬 → 세계 변환의 원점 y */
export const OY460 = 1.6;

/**
 * 물푸개 로컬 직사각 [x0,x1]×[y0,y1] 를 반평면 −x·sinβ + y·cosβ ≤ h − 1.60 으로 자른다(서덜랜드–호지먼 한 번).
 * beta 는 rad(+ = 오른쪽 끝이 내려감). 반환: 꼭짓점 목록(로컬)과 넓이.
 */
export function clipRect460(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  beta: number,
  h: number
): { pts: V2[]; area: number } {
  const s = Math.sin(beta);
  const c = Math.cos(beta);
  const lim = h - OY460;
  const f = (p: V2): number => -p[0] * s + p[1] * c - lim; // ≤ 0 이면 물 쪽
  const rect: V2[] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1]
  ];
  const out: V2[] = [];
  for (let i = 0; i < 4; i++) {
    const p = rect[i]!;
    const q = rect[(i + 1) % 4]!;
    const fp = f(p);
    const fq = f(q);
    if (fp <= 0) out.push(p);
    if (fp <= 0 !== fq <= 0) {
      const u = fp / (fp - fq);
      out.push([p[0] + u * (q[0] - p[0]), p[1] + u * (q[1] - p[1])]);
    }
  }
  let a = 0;
  for (let i = 0; i < out.length; i++) {
    const p = out[i]!;
    const q = out[(i + 1) % out.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return { pts: out, area: out.length < 3 ? 0 : Math.abs(a) / 2 };
}

/** 점들을 잇는 관(반지름 0.015) + 끝 원뿔 화살표. 좌표는 그대로 세계(그룹 원점 0) */
export function flowArrow460(points: THREE.Vector3[], color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(color, 0.8);
  const n = points.length;
  const tip = points[n - 1]!;
  const dir = tip.clone().sub(points[n - 2]!).normalize();
  const headL = 0.1;
  const body = points.slice(0, n - 1).concat([tip.clone().addScaledVector(dir, -headL)]);
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(body, false, 'catmullrom', 0), 24, 0.015, 10, false), mat);
  tube.castShadow = false;
  const head = mesh(new THREE.ConeGeometry(0.045, headL, 18), mat);
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  head.position.copy(tip).addScaledVector(dir, -headL / 2);
  head.castShadow = false;
  g.add(tube, head);
  setMM(g, { kind: 'arrow' }); // 흐름 표시(뜬 부품·지시선 검사에서 빠짐)
  return g;
}
