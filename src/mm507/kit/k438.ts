// 438 바커의 반동 물레방아 전용 키트 — 곧은 화살표와 닫힌 식 상태(팔 각·물 입자 네 묶음)
// 설계표 docs/mm507-sheets/438.md 의 「키트 추가」 절 그대로. 팔 각 θ = 0.4·π·t 하나만 시간표.
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { mesh } from '../../models/parts/geom';

type P3 = [number, number, number];

export const K438 = {
  /** 축 중심선 (x, z) */
  AX: -0.45,
  AZ: 0.28,
  /** 팔 높이 */
  ARM_Y: 0.95,
  /** 팔 끝(꺾임) 반지름 · 분사구 길이 */
  ARM_R: 0.38,
  NOZ_L: 0.07,
  /** 팔 각속도(rad/s, 5 초에 한 바퀴) */
  OMEGA: 0.4 * Math.PI,
  /** 입자 수 */
  N_POUR: 8,
  N_CHUTE: 10,
  N_SHAFT: 6,
  N_SPRAY: 7
};

/** 팔 k 의 방위각 φ_k = 60° + 90°·k (φ 가 커지는 쪽 = 위에서 보아 반시계) */
export const phi438 = (k: number): number => ((60 + 90 * k) * Math.PI) / 180;

const frac = (x: number): number => x - Math.floor(x);

/** 곧은 화살표: 원기둥 r 0.012 길이 len − 0.06 + 원뿔 r 0.035 길이 0.06, 로컬 +x 쪽, 시작점이 원점. layer 1 · noAO */
export function arrow438(len: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(color, 0.9);
  const sh = new THREE.CylinderGeometry(0.012, 0.012, len - 0.06, 14);
  sh.rotateZ(-Math.PI / 2);
  sh.translate((len - 0.06) / 2, 0, 0);
  const hd = new THREE.ConeGeometry(0.035, 0.06, 18);
  hd.rotateZ(-Math.PI / 2);
  hd.translate(len - 0.03, 0, 0);
  const a = mesh(sh, mat);
  const b = mesh(hd, mat);
  a.castShadow = false;
  b.castShadow = false;
  g.add(a, b);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  return g;
}

export interface State438 {
  theta: number;
  /** 쏟아지는 물 8 (세계) */
  pour: P3[];
  /** 홈통 물 10 (홈통 그룹 좌표) */
  chute: P3[];
  /** 축 속 물 6 (세계) */
  shaft: P3[];
  /** 분사 28 (도는 묶음 좌표, 팔 0~3 순서 · 팔마다 7) */
  spray: P3[];
}

export function state438(t: number): State438 {
  const { AX, AZ, ARM_Y, ARM_R, NOZ_L, N_POUR, N_CHUTE, N_SHAFT, N_SPRAY } = K438;
  const theta = K438.OMEGA * t;
  const pour: P3[] = [];
  for (let j = 0; j < N_POUR; j++) {
    const tau = 0.30961 * frac(j / N_POUR + t / 0.5);
    pour.push([-0.33347 - 0.6 * tau, 2.7697 - 4.9 * tau * tau, AZ]);
  }
  const chute: P3[] = [];
  for (let j = 0; j < N_CHUTE; j++) {
    const lx = 2.22 - 2.2 * frac(j / N_CHUTE + (0.6 * t) / 2.2);
    chute.push([lx, 0.05, AZ]);
  }
  const shaft: P3[] = [];
  for (let j = 0; j < N_SHAFT; j++) shaft.push([AX, 2.28 - 1.3 * frac(j / N_SHAFT + t / 1.3), AZ]);
  const spray: P3[] = [];
  for (let k = 0; k < 4; k++) {
    const ph = phi438(k);
    const rx = Math.sin(ph);
    const rz = Math.cos(ph);
    const tx = Math.cos(ph);
    const tz = -Math.sin(ph);
    const Tx = ARM_R * rx + NOZ_L * tx;
    const Tz = ARM_R * rz + NOZ_L * tz;
    for (let j = 0; j < N_SPRAY; j++) {
      const tau = 0.347 * frac(j / N_SPRAY + t / 0.7);
      spray.push([Tx + 0.6 * tau * tx, ARM_Y - 4.9 * tau * tau, Tz + 0.6 * tau * tz]);
    }
  }
  return { theta, pour, chute, shaft, spray };
}
