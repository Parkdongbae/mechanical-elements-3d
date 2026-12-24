// 하늘 위의 중계기·길 찾기 구역 공용 조각(주인): 지구본, 위성 모형(통신 위성·지피에스 위성 — 이름표 없는 겉모습만),
// 지상국 접시 안테나, 정지 궤도 계산(일반 물리 상수 — 「계산한 값이에요」).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ctx } from '../common';
import { LiteEarth } from '../../../../../chung/halls/build/jubail/globe';

/** 지구본(코드로 그린 대륙 윤곽 지도 + 엷은 대기). 밝은/어두운 모드 모두 읽히게 지도 빛을 조금 더한다. 원점 = 지구 가운데, +y = 북극 */
export function globe(c: Ctx, r: number, seg = 64): THREE.Group {
  const e = new LiteEarth(r, seg, false);
  const sphere = e.group.children[0] as THREE.Mesh;
  const m = sphere.material as THREE.MeshStandardMaterial;
  m.emissive.set(0xffffff);
  m.emissiveMap = m.map;
  m.emissiveIntensity = c.bright ? 0.22 : 0.5;
  return e.group;
}

/**
 * 통신 위성 겉모습(원리 모형): 금빛 덮개 몸통 + 양쪽 태양 전지판 날개 + 접시 하나. 부품 이름표는 달지 않는다(값 표에 없음).
 * s = 몸통 한 변(m). 날개는 ±x 로 뻗는다. 메시 셋(재질 셋)을 한 묶음으로.
 */
export function commSat(c: Ctx, s: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), c.M.foil);
  const wings: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const w = new THREE.BoxGeometry(s * 2.6, s * 0.04, s * 0.9);
    w.translate(sx * (s * 0.5 + s * 1.45), 0, 0);
    wings.push(w);
  }
  const wing = new THREE.Mesh(mergeGeometries(wings)!, c.M.solar);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(s * 0.45, 14, 6, 0, Math.PI * 2, 0, 0.9), c.M.white);
  dish.rotation.x = Math.PI / 2;
  dish.position.z = s * 0.75;
  g.add(body, wing, dish);
  return g;
}

/** 지상국 접시 안테나(작은 모형): 받침 + 기울어진 접시 + 받는 뿔. 원점 = 바닥, 접시가 +z·위를 본다 */
export function dishModel(c: Ctx, r: number, tilt = 0.8): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.18, r * 0.9, 10), c.M.alu);
  post.position.y = r * 0.45;
  const dish = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, 0.62), c.M.white);
  // 아래쪽 구 조각을 올려 그릇 모양(오목한 면이 위)으로 — 기울이면 오목한 면이 +z 쪽을 본다
  dish.geometry.rotateX(Math.PI);
  dish.geometry.translate(0, r, 0);
  dish.rotation.x = tilt;
  dish.position.y = r * 1.05;
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.04, r * 0.04, r * 0.7, 6), c.M.alu);
  feed.position.set(0, r * 1.05 + Math.cos(tilt) * r * 0.35, Math.sin(tilt) * r * 0.35);
  feed.rotation.x = tilt;
  g.add(post, dish, feed);
  return g;
}

// ───────── 정지 궤도 계산(일반 물리 상수) ─────────

/** 지구 반지름(적도) km */
export const EARTH_R_KM = 6378;
/** 만유인력 상수 × 지구 질량(m³/s²) — 6.674×10⁻¹¹ × 5.972×10²⁴ */
export const GM = 6.674e-11 * 5.972e24;
/** 지구가 한 바퀴 도는 시간(항성일) 초 — 23시간 56분 4초 */
export const SIDEREAL_DAY = 86164;
/** 정지 궤도 높이(값 표 V3-090) km */
export const GEO_KM = 35786;
/** 지피에스 위성 높이(값 표 V3-111) km */
export const GPS_KM = 20200;

/** 높이 h(km)에서 원 궤도를 한 바퀴 도는 시간(초): T = 2π √(a³ / GM), a = 지구 반지름 + 높이 */
export function periodSec(hKm: number): number {
  const a = (EARTH_R_KM + hKm) * 1000;
  return 2 * Math.PI * Math.sqrt((a * a * a) / GM);
}

/** 초 → 「약 ○시간 ○분」 */
export function hm(sec: number): string {
  const m = Math.round(sec / 60);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return h > 0 ? `약 ${h}시간 ${mm}분` : `약 ${mm}분`;
}
