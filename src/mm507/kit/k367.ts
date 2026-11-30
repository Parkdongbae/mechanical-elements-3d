// 367 간격 눈금 평행자 전용 키트 — 상수·닫힌 식 운동(state367)·눈금 자리 식(scaleS367)·고리꼴 황동 호·물결 팔·핀.
// 설계표 docs/mm507-sheets/367.md 의 치수 그대로. 제도판·종이·판 세우기는 k322 것을 쓴다.
import * as THREE from 'three';
import { brass, steel } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, rodProfile, shapeFrom, type V2 } from '../../models/parts/geom';
import { flatShape322, ss } from './k322';
import { markPin } from './mm';

const D2R = Math.PI / 180;

export const K367 = {
  L: 0.7, // 팔 길이(핀 사이)
  P: 1.16, // 같은 날 안 두 핀 사이
  W: 0.28, // 날 폭
  B_PINS: [[-0.36, 0.55], [0.8, 0.55]] as [number, number][],
  A_PIN_OFF: [-0.85, 0.31] as [number, number], // A 핀 = x_A + 오프셋
  CA: [-0.4, 0.86] as [number, number], // 호 원호 중심(xz)
  RC: 0.881320, // 호 가운데 반지름 = |E − CA|
  RO: 0.896320, // 바깥 가장자리(눈금을 읽는 선)
  RI: 0.866320,
  ARC_A0: -70.351 * D2R, // 위 끝 각
  ARC_A1: -20.594 * D2R, // 뿌리(E) 각
  E: [0.425, 0.55] as [number, number], // 호 받침 기둥 자리
  PERIOD: 13,
  // 눈금 자리 s(g), g = 0.09 ~ 0.34 (0.01 마다 26 개 — scaleS367 과 같은 식의 값)
  TICKS: [
    0.4196, 0.4056, 0.3911, 0.3762, 0.3607, 0.3448, 0.3282, 0.3112, 0.2935, 0.2752,
    0.2563, 0.2367, 0.2164, 0.1953, 0.1734, 0.1507, 0.1271, 0.1025, 0.0769, 0.0501,
    0.0221, -0.0073, -0.0381, -0.0707, -0.1051, -0.1416
  ] as number[],
  PIN_Y: 0.288
} as const;

export interface State367 {
  g: number; // 두 날 사이 폭
  h: number; // 두 날 가운데 줄 사이
  theta: number; // 팔 기울기
  xA: number;
  zA: number;
  zf: number; // A 앞 가장자리 z
  xi: number; // 호 바깥 가장자리가 앞 가장자리를 지나는 x
  s: number; // 눈금 자리(로컬 x) = xi − xA
  moving: boolean; // 벌리거나 오므리는 구간
}

/** 눈금 자리 식 — 폭 g 의 눈금이 새겨질 A 로컬 x */
export function scaleS367(g: number): number {
  const zf = 0.69 - (g + K367.W);
  const dz = K367.CA[1] - zf;
  const xi = K367.CA[0] + Math.sqrt(Math.max(0, K367.RO * K367.RO - dz * dz));
  const xA = 0.49 - K367.L * Math.cos(Math.asin((g + K367.W) / K367.L));
  return xi - xA;
}

/** t 에서의 자세 — 닫힌 식(구동 표, 주기 12 s) */
export function state367(t: number): State367 {
  const u = ((t % K367.PERIOD) + K367.PERIOD) % K367.PERIOD;
  let g: number;
  if (u < 2.7) g = 0.1;
  else if (u < 3.9) g = 0.1 + 0.1 * ss((u - 2.7) / 1.2);
  else if (u < 6.3) g = 0.2;
  else if (u < 7.5) g = 0.2 + 0.1 * ss((u - 6.3) / 1.2);
  else if (u < 10.9) g = 0.3;
  else if (u < 12.4) g = 0.3 - 0.2 * ss((u - 10.9) / 1.5);
  else g = 0.1;
  const h = g + K367.W;
  const theta = Math.asin(h / K367.L);
  const xA = 0.49 - K367.L * Math.cos(theta);
  const zA = 0.55 - h;
  const zf = zA + 0.14;
  const dz = K367.CA[1] - zf;
  const xi = K367.CA[0] + Math.sqrt(K367.RO * K367.RO - dz * dz);
  const moving = (u >= 2.7 && u < 3.9) || (u >= 6.3 && u < 7.5) || (u >= 10.9 && u < 12.4);
  return { g, h, theta, xA, zA, zf, xi, s: xi - xA, moving };
}

/** 고리꼴 황동 호(고정, 세계 좌표, y 0.300~0.310). 위 끝 작은 고리(안 0.006 바깥 0.015)를 자식으로 붙인다 */
export function brassArc367(): THREE.Mesh {
  const [cx, cz] = K367.CA;
  const a0 = K367.ARC_A0;
  const a1 = K367.ARC_A1;
  const tip: [number, number] = [cx + K367.RC * Math.cos(a0), cz + K367.RC * Math.sin(a0)]; // 위 끝 중심 (−0.1036, 0.03)
  const pts: [number, number][] = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    // 바깥 가장자리 a0 → a1
    const a = a0 + ((a1 - a0) * i) / N;
    pts.push([cx + K367.RO * Math.cos(a), cz + K367.RO * Math.sin(a)]);
  }
  for (let i = 1; i < 10; i++) {
    // 뿌리 끝 반원(E 중심, 바깥→안)
    const a = a1 + (Math.PI * i) / 10;
    pts.push([
      K367.E[0] + 0.015 * Math.cos(a), // 뿌리 반원 중심 = E (RC 를 두 번 더해 뾰족 꼬리가 생기던 것 바로잡음)
      K367.E[1] + 0.015 * Math.sin(a)
    ]);
  }
  for (let i = N; i >= 0; i--) {
    // 안쪽 가장자리 a1 → a0
    const a = a0 + ((a1 - a0) * i) / N;
    pts.push([cx + K367.RI * Math.cos(a), cz + K367.RI * Math.sin(a)]);
  }
  for (let i = 1; i < 10; i++) {
    // 위 끝 반원(바깥으로 불룩, 안→바깥)
    const a = a0 - Math.PI + (Math.PI * i) / 10;
    pts.push([tip[0] + 0.015 * Math.cos(a), tip[1] + 0.015 * Math.sin(a)]);
  }
  const m = flatShape322(shapeFrom(pts.map(([x, z]) => [x, -z] as V2)), 0.01, 0.3, brass());
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 0.015, 0, Math.PI * 2, true);
  ring.holes.push(circlePath(0, 0, 0.006));
  const rg = extrude(ring, 0.003, 0.0005);
  rg.rotateX(-Math.PI / 2);
  const hoop = mesh(rg, brass());
  hoop.position.set(tip[0], 0.0065, tip[1]); // 세계 y 0.310~0.313
  m.add(hoop);
  return m;
}

/** 물결 가장자리 흔들 팔(길이 0.70, 구멍 둘). 로컬 +x 가 팔 방향, 두께 0.02, 가운데 볼록 원 둘 반지름 0.045 */
export function wavyArm367(): THREE.Mesh {
  const R = 0.045;
  const w = 0.032; // 팔 반폭
  const ch = Math.sqrt(R * R - w * w); // 볼록 원이 가장자리와 만나는 점
  const an = Math.atan2(w, ch);
  const x1 = 0.233;
  const x2 = 0.467;
  const s = new THREE.Shape();
  s.moveTo(0, w);
  s.lineTo(x1 - ch, w);
  s.absarc(x1, 0, R, Math.PI - an, an, true); // 위로 볼록
  s.lineTo(x2 - ch, w);
  s.absarc(x2, 0, R, Math.PI - an, an, true);
  s.lineTo(K367.L, w);
  s.absarc(K367.L, 0, w, Math.PI / 2, -Math.PI / 2, true); // 오른쪽 끝
  s.lineTo(x2 + ch, -w);
  s.absarc(x2, 0, R, -an, -(Math.PI - an), true); // 아래로 볼록
  s.lineTo(x1 + ch, -w);
  s.absarc(x1, 0, R, -an, -(Math.PI - an), true);
  s.lineTo(0, -w);
  s.absarc(0, 0, w, -Math.PI / 2, Math.PI / 2, true); // 왼쪽 끝
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.019), circlePath(K367.L, 0, 0.019));
  const geo = extrude(s, 0.02, 0);
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, brass());
}

/** 핀 — 그룹 원점 y 0.288, 몸통 반지름 0.018 y 0.235~0.287(이름 name·검사 표식), 머리 반지름 0.03 y 0.287~0.295 */
export function pin367(name: string): THREE.Group {
  const g = new THREE.Group();
  const o = K367.PIN_Y;
  const body = mesh(lathe(rodProfile(0.018, 0.235 - o, 0.287 - o), 20), steel());
  body.name = name;
  markPin(body);
  g.add(body);
  g.add(mesh(lathe(rodProfile(0.03, 0.287 - o, 0.295 - o, 0.001, 0.001), 24), steel()));
  return g;
}

/** 연필·그은 선 상수 — 줄 k 는 간격 G[k] 일 때 위 날 앞 가장자리(z = 0.41 − g) 바로 앞(+0.008)에 그어진다 */
export const PEN367 = {
  G: [0.1, 0.2, 0.3] as number[],
  X0: -0.48, // 줄 시작 x
  X1: 0.0, // 줄 끝 x (황동 호 앞에서 멈춤)
  DRAW0: [0.9, 4.5, 8.1] as number[], // 긋기 시작 시각
  DRAW_T: 1.5, // 한 줄 긋는 시간
  LOWER_T: 0.3, // 내리고 드는 시간
  LINE_Z: 0.008, // 줄 가운데 = 앞 가장자리 + 0.008
  TIP_Z: 0.006, // 심 끝 = 앞 가장자리 + 0.006
  Y: 0.2254, // 줄 가운데 높이(종이 윗면 0.223 위 0.002 띄움, 두께 0.0008)
  TIP_Y: 0.2258, // 심 끝 높이(줄 윗면)
  LIFT: 0.09, // 들어 올린 높이
  FADE0: 12.4, // 줄이 옅어지기 시작
  DIR: [-0.45, 0.85, 0.28] as [number, number, number] // 심 끝에서 몸통 쪽(위·왼쪽·앞으로 기움)
} as const;

export interface Pen367 {
  x: number; // 심 끝 x
  lift: number; // 0 종이에 닿음 ~ 1 들어 올림
  p: [number, number, number]; // 줄별 그어진 정도 0~1
  drawing: number; // 지금 긋는 줄 번호(0~2), 없으면 −1
  fade: number; // 줄 불투명도
}

/** t 에서의 연필 — 시간 t 만의 함수 */
export function pen367(t: number): Pen367 {
  const u = ((t % K367.PERIOD) + K367.PERIOD) % K367.PERIOD;
  const { X0, X1, DRAW0, DRAW_T, LOWER_T } = PEN367;
  const LEN = X1 - X0;
  let x: number = X0;
  let down = 0;
  const p: [number, number, number] = [0, 0, 0];
  let drawing = -1;
  for (let k = 0; k < 3; k++) {
    const d0 = DRAW0[k]!;
    const d1 = d0 + DRAW_T;
    down += ss((u - (d0 - LOWER_T)) / LOWER_T) - ss((u - d1) / LOWER_T);
    p[k] = Math.min(1, Math.max(0, (u - d0) / DRAW_T));
    if (u >= d0 && u < d1) drawing = k;
  }
  // 연필 x: 긋는 동안 X0→X1, 그 뒤 들린 채 X1, 다음 간격으로 벌리는 동안 되돌아옴
  const back = (a: number, b: number): number => X1 - LEN * ss((u - a) / (b - a));
  if (u < 0.9) x = X0;
  else if (u < 2.4) x = X0 + (LEN * (u - 0.9)) / DRAW_T;
  else if (u < 2.7) x = X1;
  else if (u < 3.9) x = back(2.7, 3.9);
  else if (u < 4.5) x = X0;
  else if (u < 6.0) x = X0 + (LEN * (u - 4.5)) / DRAW_T;
  else if (u < 6.3) x = X1;
  else if (u < 7.5) x = back(6.3, 7.5);
  else if (u < 8.1) x = X0;
  else if (u < 9.6) x = X0 + (LEN * (u - 8.1)) / DRAW_T;
  else if (u < 10.9) x = X1;
  else if (u < 12.4) x = back(10.9, 12.4);
  else x = X0;
  const fade = 1 - Math.min(1, Math.max(0, (u - PEN367.FADE0) / 0.6));
  return { x, lift: Math.min(1, Math.max(0, 1 - down)), p, drawing, fade };
}
