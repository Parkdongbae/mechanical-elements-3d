// 전시대 — 나무 받침 + 세워진 뒤판 (모든 507 운동의 무대)
import * as THREE from 'three';
import { wood } from '../../models/materials';
import { extrude, mesh, roundedRect } from '../../models/parts/geom';
import { setMM } from './mm';

/** 전시 영역: 폭 4.0 × 높이 2.8, 중심 (cx, cy). 뒤판 앞면이 z = backZ */
export const STAGE = { w: 4.0, h: 2.8, cx: 0, cy: 1.75, backZ: -0.30 } as const;

/** 받침(4.6×0.18×1.6) + 뒤판(4.4×3.1×0.12, 모서리 둥글게). 뒤판은 receiveShadow */
export function displayStand(): THREE.Group {
  const g = new THREE.Group();
  // 받침: 둥근 모서리 프로파일을 세로(Y)로 압출
  const baseGeo = extrude(roundedRect(-2.3, -0.8, 2.3, 0.8, 0.05), 0.18, 0.012);
  baseGeo.rotateX(Math.PI / 2);
  const base = mesh(baseGeo, wood());
  base.position.y = 0.09;
  base.userData.mmStandPart = true; // 이름표 지시선 대상에서 뺀다
  g.add(base);
  // 뒤판: 앞면이 정확히 backZ에 오도록 두께 절반만큼 뒤로 배치
  const panelGeo = extrude(roundedRect(-2.2, 0.05, 2.2, 3.15, 0.09), 0.12, 0.01);
  const panel = mesh(panelGeo, wood(0xa17248));
  panel.position.z = STAGE.backZ - 0.06;
  panel.userData.mmStandPart = true;
  g.add(panel);
  setMM(g, { kind: 'stand' });
  return g;
}

/**
 * 바닥 틀 — 뒤판 없이 넓은 나무 바닥만. 위에서 본 그림(평면도)의 기구를 눕혀 놓는 무대.
 * 윗면 y 0.18, x ±w/2, z ±d/2 (원점이 가운데). 이름표 지시선 대상에서 빠진다
 */
export function floorStand(w = 4.6, d = 3.6): THREE.Group {
  const g = new THREE.Group();
  const geo = extrude(roundedRect(-w / 2, -d / 2, w / 2, d / 2, 0.08), 0.18, 0.012);
  geo.rotateX(Math.PI / 2);
  const base = mesh(geo, wood());
  base.position.y = 0.09;
  base.userData.mmStandPart = true;
  g.add(base);
  setMM(g, { kind: 'stand' });
  return g;
}
