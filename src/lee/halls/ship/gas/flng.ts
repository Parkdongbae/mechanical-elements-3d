// 바다 위 액화 천연가스 공장(FLNG) 모형 도형 — 세 전시대(흐름 · 프렐류드 · 지금)가 같이 쓴다.
// 좌표: x = 길이(+x 가 뱃머리), y = 위(용골 밑 0), z = 폭. 꼭짓점 색 있는 도형 하나를 돌려준다(그리기 호출 1).
// 모양은 일반적인 꼴(납작하고 긴 몸통 · 갑판 위 처리 설비 줄 · 뱃머리 쪽 거주 구역과 계류 장치(터렛) · 배꼬리 쪽 불꽃 탑)이고,
// 특정 배의 장치 배치를 그대로 옮긴 것이 아니다. 길이·폭만 값 표(H204·H205)의 비율을 따른다.

import * as THREE from 'three';
import { ColorBag, tube } from './bag';
import { HullShape, hullGeometry } from './hull';

export interface FlngSpec {
  L: number;
  B: number;
  /** 갑판 높이 */
  D: number;
  /** 흘수선 높이 */
  WL: number;
  /** 몸통 옆 색 */
  side?: number;
  /** 잘라 낸 구간(길이 비율 u)과 갑판 구멍 반 너비 — 흐름 전시대에서 탱크를 보이게 */
  cut?: { a: number; b: number; hole: number };
  /** 모듈 줄 수(길이 방향) */
  rows?: number;
  /** 모듈 줄이 시작하는 곳(길이 비율, 기본 −0.36) */
  modA?: number;
}

export interface FlngParts {
  geo: THREE.BufferGeometry;
  /** 터렛(계류 장치) 중심 x, 용골 높이 */
  turretX: number;
  /** 설비 위치(흐름 전시대가 쓴다): 거르기, 식히기, 실어 보내는 팔 */
  filterX: number;
  coolX: number;
  armX: number;
  topY: number;
}

export function flngGeometry(s: FlngSpec): FlngParts {
  const { L, B, D, WL } = s;
  const hull = new HullShape({ L, B, D, WL, midA: -0.43, midB: 0.4, transom: 0.92 });
  const bag = new ColorBag();
  bag.addColored(hullGeometry(hull, { bottom: 0x8e2f26, boot: 0x3a3f46, side: s.side ?? 0x5c6a78, deck: 0x6f7a70, cut: 0xe8743a }, s.cut, 140, 22));
  const u = (x: number): number => x / L;
  const dk = (x: number): number => hull.deck(u(x));
  const unit = B; // 설비 크기의 잣대
  // ── 뱃머리: 거주 구역(층 넷) + 헬기 갑판 ──
  const qx = L * 0.4;
  const qw = B * 0.7;
  for (let k = 0; k < 4; k++) {
    const h = unit * 0.11;
    const w = qw * (1 - k * 0.06);
    bag.add(new THREE.BoxGeometry(unit * 0.32, h * 0.96, w), k % 2 ? 0xf2f2ee : 0xe4e6e8, [qx, dk(qx) + h * (k + 0.5), 0]);
  }
  bag.add(new THREE.BoxGeometry(unit * 0.36, unit * 0.012, qw * 1.02), 0x2a3340, [qx, dk(qx) + unit * 0.11 * 4 + unit * 0.006, 0]);
  // 헬기 갑판(팔각 판 + H 표시는 색 판)
  const hd = new THREE.CylinderGeometry(unit * 0.22, unit * 0.22, unit * 0.014, 8);
  bag.add(hd, 0x4a7a5a, [qx + unit * 0.3, dk(qx) + unit * 0.5, 0]);
  bag.add(new THREE.BoxGeometry(unit * 0.03, unit * 0.12, unit * 0.12), 0x3a3f46, [qx + unit * 0.3, dk(qx) + unit * 0.44, 0]);
  // ── 터렛(뱃머리 쪽 몸통을 꿰뚫는 둥근 통) ──
  const tx = L * 0.3;
  bag.add(new THREE.CylinderGeometry(unit * 0.13, unit * 0.15, unit * 0.34, 20), 0xd9b23a, [tx, dk(tx) + unit * 0.17, 0]);
  bag.add(new THREE.CylinderGeometry(unit * 0.17, unit * 0.17, unit * 0.04, 20), 0x3a3f46, [tx, dk(tx) + unit * 0.36, 0]);
  // ── 갑판 위 처리 설비: 길이 방향 모듈 줄(두 줄) + 배관 다리 ──
  const rows = s.rows ?? 9;
  const x0 = L * (s.modA ?? -0.36);
  const x1 = L * 0.22;
  const step = (x1 - x0) / rows;
  const tone = [0xcfd3d6, 0xb9c0c6, 0xd8cfb4, 0xc4ccd2, 0xa9b4bc];
  for (let i = 0; i < rows; i++) {
    const cx = x0 + step * (i + 0.5);
    for (const sz of [-1, 1]) {
      const h = unit * (0.18 + ((i * 7 + (sz > 0 ? 3 : 0)) % 5) * 0.035);
      const w = B * 0.36;
      const col = tone[(i + (sz > 0 ? 2 : 0)) % tone.length]!;
      bag.add(new THREE.BoxGeometry(step * 0.86, h, w), col, [cx, dk(cx) + unit * 0.05 + h / 2, sz * B * 0.22]);
      // 모듈 위 탑(세로 통) 몇 개
      if ((i + (sz > 0 ? 1 : 0)) % 3 === 0) bag.add(new THREE.CylinderGeometry(unit * 0.035, unit * 0.035, unit * 0.22, 10), 0xe9ecef, [cx, dk(cx) + unit * 0.05 + h + unit * 0.11, sz * B * 0.22]);
    }
    // 받침 다리
    bag.add(new THREE.BoxGeometry(step * 0.9, unit * 0.05, B * 0.86), 0x7a8590, [cx, dk(cx) + unit * 0.025, 0]);
  }
  // 가운데 배관 다리(길이 방향)
  const pr = tube([x0, dk(0) + unit * 0.12, 0], [x1 + step * 0.5, dk(0) + unit * 0.12, 0], unit * 0.035, 8);
  bag.addM(pr.geo, 0xd6dade, pr.m);
  // ── 배꼬리: 불꽃 탑(비스듬한 격자 탑을 굵은 기둥으로) ──
  const fx = -L * 0.44;
  const ft = tube([fx, dk(fx), 0], [fx - unit * 0.12, dk(fx) + unit * 1.0, 0], unit * 0.03, 8);
  bag.addM(ft.geo, 0xd04a2a, ft.m);
  for (const sz of [-1, 1]) {
    const leg = tube([fx + unit * 0.06, dk(fx), sz * unit * 0.1], [fx - unit * 0.11, dk(fx) + unit * 0.95, 0], unit * 0.015, 6);
    bag.addM(leg.geo, 0xe8e8e8, leg.m);
  }
  // ── 옆으로 실어 보내는 팔(왼쪽 뱃전, z −) ──
  const ax = -L * 0.02;
  for (const dx of [-unit * 0.12, unit * 0.12]) {
    const a = tube([ax + dx, dk(ax), -B * 0.42], [ax + dx, dk(ax) + unit * 0.3, -B * 0.42], unit * 0.02, 6);
    bag.addM(a.geo, 0xf0b030, a.m);
    const b2 = tube([ax + dx, dk(ax) + unit * 0.3, -B * 0.42], [ax + dx, dk(ax) + unit * 0.22, -B * 0.62], unit * 0.016, 6);
    bag.addM(b2.geo, 0xf0b030, b2.m);
  }
  return { geo: bag.geometry(), turretX: tx, filterX: x0 + step * (rows - 1.5), coolX: x0 + step * (rows * 0.45), armX: ax, topY: D + unit * 0.3 };
}

/** 작은 액화 천연가스 운반선(흐름 전시대용, 둥근 덮개 넷 · 배꼬리 거주 구역) */
export function smallCarrierGeometry(L: number, B: number, D: number, WL: number): THREE.BufferGeometry {
  const hull = new HullShape({ L, B, D, WL, midA: -0.3, midB: 0.28, transom: 0.72 });
  const bag = new ColorBag();
  bag.addColored(hullGeometry(hull, { bottom: 0x8e2f26, boot: 0x3a3f46, side: 0x26344c, deck: 0x5a7262, cut: 0xe8743a }, undefined, 100, 18));
  const dk = (x: number): number => hull.deck(x / L);
  for (let i = 0; i < 4; i++) {
    const x = L * (-0.22 + i * 0.15);
    bag.add(new THREE.BoxGeometry(L * 0.13, B * 0.16, B * 0.62), 0xd7dbe0, [x, dk(x) + B * 0.08, 0]);
  }
  const px = tube([-L * 0.3, dk(0) + B * 0.2, -B * 0.1], [L * 0.32, dk(0) + B * 0.2, -B * 0.1], B * 0.025, 6);
  bag.addM(px.geo, 0xe9ecef, px.m);
  const ax = -L * 0.38;
  for (let k = 0; k < 4; k++) bag.add(new THREE.BoxGeometry(L * 0.07, B * 0.12, B * 0.8 * (1 - k * 0.05)), 0xf2f2ee, [ax, dk(ax) + B * 0.12 * (k + 0.5), 0]);
  bag.add(new THREE.BoxGeometry(L * 0.05, B * 0.3, B * 0.24), 0x2a3340, [ax - L * 0.06, dk(ax) + B * 0.4, 0]);
  return bag.geometry();
}
