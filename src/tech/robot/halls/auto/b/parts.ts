// 자격루 세 전시대가 함께 쓰는 꼴 — 물그릇(앞을 터서 물이 보이는 것 · 막힌 것), 속 보이는 긴 통, 종·북·징과 걸이, 시소처럼 까딱이는 인형 팔.
// 짜임을 알기 쉽게 줄인 모형이다(판정 3): 개수·치수·짝은 기록이 아니라 모형을 위한 것이라 화면 글에 적지 않는다.

import * as THREE from 'three';
import { COL, TAU, ball, box, cylX, cylY, cylZ, join, lathe, paint, rodG, type V2 } from '../mech';

export const POT = 0x8a5a3c;
export const WATER = 0x6cb8e6;
/** 까딱이는 팔의 기운 각도(쉴 때 −, 칠 때 +) */
export const TILT = (25 * Math.PI) / 180;
/** 숟가락까지 · 채까지의 길이 */
export const SPOON = 0.17;
export const ARM = 0.14;
export const HEAD = 0.016;
/** 어깨 축에서 채가 악기에 닿는 자리(채의 오른쪽 끝) */
export const HIT: V2 = [ARM * Math.sin(TILT) + HEAD, -ARM * Math.cos(TILT)];

/** 옆 테(반지름 비율 r, 높이 비율 h) */
const SIDE: V2[] = [[0.72, 0], [0.9, 0.16], [1, 0.45], [0.96, 0.78], [0.86, 0.9], [0.94, 1]];

/** 물그릇. open 이면 앞쪽을 터서 속이 보인다 */
export function jarG(r: number, h: number, open = false, color = POT): THREE.BufferGeometry {
  const out = SIDE.map(([a, b]) => new THREE.Vector2(a * r, b * h));
  const inn = SIDE.map(([a, b]) => new THREE.Vector2(a * r - 0.012, Math.max(0.014, b * h))).reverse();
  const pts = [new THREE.Vector2(0.001, 0), ...out, ...inn, new THREE.Vector2(0.001, 0.014)];
  const cut = open ? 1.7 : 0;
  // 돌림 꼴의 각도 0 은 +z(앞) — 앞쪽 cut 만큼 비운다
  const g = [paint(new THREE.LatheGeometry(pts, 40, cut / 2, TAU - cut), color)];
  // 터진 자리의 살(두께)
  if (open)
    for (const s of [1, -1]) {
      const sh = new THREE.Shape([...out, ...inn]);
      const f = new THREE.ShapeGeometry(sh);
      const q = f.index ? f.toNonIndexed() : f;
      if (s > 0) {
        const p = q.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i += 3) {
          const [x, y] = [p.getX(i), p.getY(i)];
          p.setXY(i, p.getX(i + 1), p.getY(i + 1));
          p.setXY(i + 1, x, y);
        }
      }
      q.computeVertexNormals();
      g.push(paint(q.rotateY((s * cut) / 2 - Math.PI / 2), 0xb07a54));
    }
  return join(g);
}
/** 물그릇 속 물의 반지름(높이 비율 k 에서) */
export function jarR(r: number, k: number): number {
  for (let i = 1; i < SIDE.length; i++) if (k <= SIDE[i]![1]) return (SIDE[i - 1]![0] + ((SIDE[i]![0] - SIDE[i - 1]![0]) * (k - SIDE[i - 1]![1])) / (SIDE[i]![1] - SIDE[i - 1]![1])) * r - 0.014;
  return r * 0.9;
}

export type Instrument = 'bell' | 'drum' | 'gong';
/** 악기: 채가 닿는 자리가 원점, 몸은 +x 쪽. 매단 고리 높이는 HANG */
export const HANG: Record<Instrument, V2> = { bell: [0.05, 0.12], drum: [0.045, 0.075], gong: [0.012, 0.085] };
export function instrumentG(k: Instrument): THREE.BufferGeometry {
  if (k === 'bell')
    return join([
      paint(lathe([[0.034, -0.03], [0.05, -0.034], [0.05, -0.02], [0.045, 0.03], [0.036, 0.066], [0.018, 0.08], [0.001, 0.083]], 32).translate(0.0497, 0, 0), COL.bronze),
      paint(new THREE.CylinderGeometry(0.047, 0.047, 0.004, 32).translate(0.0497, 0.022, 0), COL.gold),
      paint(new THREE.TorusGeometry(0.014, 0.004, 8, 16).translate(0.0497, 0.094, 0), COL.bronze),
      paint(cylY(0.003, 0.022, 0.0497, 0.114, 0, 6), COL.dark)
    ]);
  if (k === 'drum')
    return join([
      paint(cylX(0.05, 0.08, 0.044, 0, 0, 32), COL.red),
      paint(cylX(0.052, 0.01, 0.009, 0, 0, 32), COL.woodDark),
      paint(cylX(0.052, 0.01, 0.079, 0, 0, 32), COL.woodDark),
      paint(cylX(0.046, 0.088, 0.0445, 0, 0, 32), COL.cream),
      paint(cylY(0.003, 0.026, 0.045, 0.063, 0, 6), COL.dark)
    ]);
  return join([paint(cylX(0.058, 0.012, 0.0065, 0, 0, 36), COL.brass), paint(cylX(0.022, 0.018, 0.0092, 0, 0, 24), COL.gold), ...[-1, 1].map((s) => paint(rodG([0.0065, 0.05, s * 0.026], [0.012, 0.085, s * 0.026], 0.0025, 6), COL.dark))]);
}
/** 악기 걸이: 바닥에서 고리까지(원점 = 채가 닿는 자리, 바닥이 −drop 아래) */
export function hangerG(k: Instrument, drop: number): THREE.BufferGeometry {
  const [hx, hy] = HANG[k];
  const top = hy + 0.006;
  return join([
    paint(box(0.018, 0.014, 0.17, hx, top, 0), COL.woodDark),
    ...[-1, 1].flatMap((s) => [paint(box(0.014, top + drop, 0.014, hx, (top - drop) / 2, s * 0.075), COL.woodDark), paint(box(0.06, 0.012, 0.024, hx, -drop + 0.006, s * 0.075), COL.woodDark)])
  ]);
}

/**
 * 인형 팔 한 벌(강체): 어깨 축(z)이 원점. 뒤쪽(zb)에 시소 막대 — 왼쪽 끝 숟가락, 오른쪽 끝 추. 앞쪽(zf)에 아래로 내린 팔과 채.
 * 공이 없으면 추 쪽으로 기울고(각도 −TILT), 숟가락에 구슬이 앉으면 숟가락 쪽으로 기울며(+TILT) 채가 오른쪽 악기를 친다.
 */
export function strikerG(zb: number, zf: number, coat: number): THREE.BufferGeometry {
  return join([
    paint(cylZ(0.006, zf - zb + 0.02, 0, 0, (zf + zb) / 2, 14), COL.steel),
    paint(box(SPOON + 0.08, 0.01, 0.012, (0.08 - SPOON) / 2, 0, zb), COL.brass),
    paint(cylX(0.022, 0.03, 0.095, 0, zb, 20), COL.dark),
    // 숟가락: 위가 트인 얕은 접시
    paint(lathe([[0.001, -0.004], [0.017, -0.002], [0.024, 0.012], [0.021, 0.012], [0.014, 0.002], [0.001, 0.0]], 24).translate(-SPOON, 0.002, zb), COL.gold),
    paint(new THREE.CapsuleGeometry(0.014, 0.065, 4, 12).translate(0, -0.036, zf), coat),
    paint(ball(0.0125, 0, -0.086, zf, 14), COL.skin),
    paint(rodG([0, -0.086, zf], [0, -ARM + 0.008, zf], 0.004, 8), COL.wood),
    paint(ball(HEAD, 0, -ARM, zf, 16), COL.red)
  ]);
}

/** 유리 통(속이 보임) 재질 */
export const glassMat = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0xcfe9f2, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
export const waterMat = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: WATER, emissive: 0x1d5f8c, emissiveIntensity: 0.35, roughness: 0.18 });
