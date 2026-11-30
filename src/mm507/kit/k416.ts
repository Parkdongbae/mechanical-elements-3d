// 416 발판 크랭크의 사점 넘기는 용수철 전용 키트 — 상수 K416, 닫힌 식 자세(state416), 소용돌이 용수철 점열(spring416),
// 크랭크(허브·띠·핀 보스 한 모양)·발판(막대·돌기·발 판) 모양. 설계표 docs/mm507-sheets/416.md 의 치수·식 그대로.
// 시간표는 크랭크 각 θ(t) 하나뿐이고, 막대·발판·용수철은 모두 기하 식(원 교점·접선)이다.
import * as THREE from 'three';
import { circlePath, extrude, merge } from '../../models/parts/geom';
import { circleIntersect } from './misc';

const DEG = Math.PI / 180;
const TAU2 = Math.PI * 2;

export const K416 = {
  O: [0.49, 2.42] as [number, number],
  A: [-0.61, 2.16] as [number, number],
  T: [-0.09, 0.78] as [number, number],
  R: 0.43,
  L: 1.73,
  RK: 0.67,
  FOOT: 1.225,
  FREL: 171.44 * DEG,
  MU_F: 0.109432,
  RO: 0.38,
  RI: 0.16,
  PHI_I: 250 * DEG,
  D0: 0.7003,
  TH0: 2.937389,
  OMEGA: 1.570796,
  DEAD: [89.88 * DEG, 265.99 * DEG] as [number, number],
  REST: 173.7 * DEG,
  /** 용수철 중심 깊이 */
  ZS: 0.1
};

export interface State416 {
  theta: number;
  B: [number, number];
  J: [number, number];
  mu: number;
  F: [number, number];
  d: number;
  tau: number;
  W: number;
  tail: number;
  e: number;
  m: number;
  /** 꼬리 시작(고리 바깥 접점) */
  Tt: [number, number];
}

const mod = (x: number, m: number): number => ((x % m) + m) % m;

export function state416(t: number): State416 {
  const { O, A, T, R, L, RK, FOOT, FREL, RO, PHI_I, D0, TH0, OMEGA } = K416;
  const theta = TH0 + OMEGA * t;
  const B: [number, number] = [O[0] + R * Math.cos(theta), O[1] + R * Math.sin(theta)];
  const J = circleIntersect(T, RK, B, L, false) ?? [T[0] + RK, T[1]];
  const mu = Math.atan2(J[1] - T[1], J[0] - T[0]);
  const F: [number, number] = [T[0] + FOOT * Math.cos(mu + FREL), T[1] + FOOT * Math.sin(mu + FREL)];
  const dx = B[0] - A[0];
  const dy = B[1] - A[1];
  const d = Math.hypot(dx, dy);
  const beta = Math.atan2(dy, dx);
  const tau = beta + Math.acos(RO / d);
  const W = mod(PHI_I - tau, TAU2) + TAU2;
  const tail = Math.sqrt(d * d - RO * RO);
  const Tt: [number, number] = [A[0] + RO * Math.cos(tau), A[1] + RO * Math.sin(tau)];
  const e = d - D0;
  const ux = (Tt[0] - B[0]) / tail;
  const uy = (Tt[1] - B[1]) / tail;
  const m = ((B[0] - O[0]) * uy - (B[1] - O[1]) * ux) * e;
  return { theta, B, J, mu, F, d, tau, W, tail, e, m, Tt };
}

/** 용수철 점열: 물림 끝(통에 박힘) + 고리 120 걸음 + 꼬리 20 걸음. 깊이 z = ZS */
export function spring416(st: State416): THREE.Vector3[] {
  const { A, RI, RO, PHI_I, ZS } = K416;
  const pts: THREE.Vector3[] = [];
  const at = (r: number, phi: number): THREE.Vector3 => new THREE.Vector3(A[0] + r * Math.cos(phi), A[1] + r * Math.sin(phi), ZS);
  // 물림 끝: 0.115(통 안으로 0.005 묻음) → 0.16
  pts.push(at(0.115, PHI_I), at(RI, PHI_I));
  const N = 120;
  for (let i = 1; i <= N; i++) {
    const u = i / N;
    pts.push(at(RI + (RO - RI) * u, PHI_I - st.W * u));
  }
  const M = 20;
  for (let i = 1; i <= M; i++) {
    const s = i / M;
    pts.push(new THREE.Vector3(st.Tt[0] + (st.B[0] - st.Tt[0]) * s, st.Tt[1] + (st.B[1] - st.Tt[1]) * s, ZS));
  }
  return pts;
}

/** 크랭크 모양(원점 O, +x 가 핀 쪽): 허브 원 0.13(구멍 0.041) + 띠 반폭 0.05 + 핀 보스 원 0.065. z −0.07 ~ −0.03 */
export function crank416(): THREE.BufferGeometry {
  const { R } = K416;
  const rh = 0.13;
  const rb = 0.065;
  const hw = 0.05;
  const xh = Math.sqrt(rh * rh - hw * hw);
  const xb = Math.sqrt(rb * rb - hw * hw);
  const s = new THREE.Shape();
  s.moveTo(xh, hw);
  s.lineTo(R - xb, hw);
  // 핀 보스: 위 접점 → 오른쪽 → 아래 접점(시계 방향)
  s.absarc(R, 0, rb, Math.atan2(hw, -xb), Math.atan2(-hw, -xb), true);
  s.lineTo(xh, -hw);
  // 허브: 아래 접점 → 왼쪽 → 위 접점(시계 방향)
  s.absarc(0, 0, rh, Math.atan2(-hw, xh), Math.atan2(hw, xh) - TAU2, true);
  s.holes.push(circlePath(0, 0, 0.041));
  const g = extrude(s, 0.04, 0, 48);
  g.translate(0, 0, -0.05);
  return g;
}

/** 발판 모양(원점 T, 판화 자세): 막대 F0↔J0(양 끝 반원) + J0 고리 보스 + 받침 돌기 + 발 판. z −0.02 ~ 0.02 */
export function treadle416(): THREE.BufferGeometry {
  const J0: [number, number] = [0.6659, 0.0732];
  const F0: [number, number] = [-1.2225, 0.0504];
  const ang = Math.atan2(J0[1] - F0[1], J0[0] - F0[0]);
  const Lb = Math.hypot(J0[0] - F0[0], J0[1] - F0[1]);
  const hw = 0.025;
  // 막대(막대 좌표: F0 가 원점, +x 가 J0 쪽) — J0 쪽에 핀 구멍
  const bar = new THREE.Shape();
  bar.moveTo(0, -hw);
  bar.lineTo(Lb, -hw);
  bar.absarc(Lb, 0, hw, -Math.PI / 2, Math.PI / 2, false);
  bar.lineTo(0, hw);
  bar.absarc(0, 0, hw, Math.PI / 2, (3 * Math.PI) / 2, false);
  bar.holes.push(circlePath(Lb, 0, 0.023));
  const barG = extrude(bar, 0.04, 0, 24);
  barG.rotateZ(ang);
  barG.translate(F0[0], F0[1], 0);
  // J0 고리 보스(0.04, 구멍 0.023)
  const boss = new THREE.Shape();
  boss.absarc(J0[0], J0[1], 0.04, 0, TAU2, false);
  boss.holes.push(circlePath(J0[0], J0[1], 0.023));
  const bossG = extrude(boss, 0.036, 0, 32);
  // 받침 돌기: 원(0.035, 구멍 0.021) + 위로 막대까지 잇는 상자 반폭 0.03
  const lug = new THREE.Shape();
  lug.absarc(0, 0, 0.035, 0, TAU2, false);
  lug.holes.push(circlePath(0, 0, 0.021));
  const lugG = extrude(lug, 0.036, 0, 32);
  const stemShape = new THREE.Shape();
  stemShape.moveTo(-0.03, 0.03);
  stemShape.lineTo(0.03, 0.03);
  stemShape.lineTo(0.03, 0.07);
  stemShape.lineTo(-0.03, 0.07);
  stemShape.closePath();
  const stemG = extrude(stemShape, 0.036, 0, 8);
  // 발 판: 발 끝 넓은 판
  const foot = new THREE.Shape();
  foot.moveTo(-1.22, 0.05);
  foot.lineTo(-0.98, 0.05);
  foot.lineTo(-0.98, 0.09);
  foot.lineTo(-1.22, 0.09);
  foot.closePath();
  const footG = extrude(foot, 0.036, 0, 8);
  return merge([barG, bossG, lugG, stemG, footG]);
}
