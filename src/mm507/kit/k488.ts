// 488 스크루 프로펠러 전용 키트 — 상수 · 나사면 날개 격자 · 날개 끝 나선 줄 · 시간 t 만의 상태(물 점·바닥 돌·나아간 거리)
// 설계표 docs/mm507-sheets/488.md 의 식 그대로.
import * as THREE from 'three';

const DEG = Math.PI / 180;

/** 날개 표 [반지름 r, 축 방향 반폭 w, 두께 반 h0] */
const BLADE_TABLE: ReadonlyArray<readonly [number, number, number]> = [
  [0.07, 0.06, 0.016],
  [0.12, 0.055, 0.015],
  [0.2, 0.06, 0.013],
  [0.28, 0.085, 0.011],
  [0.36, 0.118, 0.009],
  [0.42, 0.138, 0.0075],
  [0.455, 0.143, 0.0065],
  [0.48, 0.138, 0.0055],
  [0.495, 0.12, 0.005],
  [0.505, 0.085, 0.004],
  [0.51, 0.03, 0.003]
];

export const K488 = {
  C: [-0.3, 1.1, 0.285] as [number, number, number], // 프로펠러 중심(축은 x)
  PITCH_C: 0.29, // 나사 상수(rad 당 축 방향 거리)
  R_TIP: 0.51, // 날개 끝 반지름
  BLADE: BLADE_TABLE,
  OMEGA: 72 * DEG // rad/s (5 초에 한 바퀴)
} as const;

const C = K488.PITCH_C;
const S = (C * Math.PI) / 2; // 이웃 날개 나사면 사이 축 방향 간격
const SPEED = C * K488.OMEGA; // 물이 오른쪽으로 가는 빠르기 = 배가 왼쪽으로 가는 빠르기
const NS = 16; // 날개 폭 방향 칸 수

const mod = (a: number, m: number): number => ((a % m) + m) % m;

/** 날개 한 장(원점 = 바퀴통 중심, 위쪽(+y) 날개). 앞뒤 면이 나사면인 얇은 판 */
export function blade488(): THREE.BufferGeometry {
  const rows = K488.BLADE.length;
  const cols = NS + 1;
  const pos: number[] = [];
  const mid: number[] = []; // 가운데 면 점(가장자리 띠가 바깥쪽을 알아내는 데 씀)
  for (const face of [1, -1]) {
    for (let i = 0; i < rows; i++) {
      const [r, w, h0] = K488.BLADE[i]!;
      for (let j = 0; j < cols; j++) {
        const s = -1 + (2 * j) / NS;
        const x = w * s;
        const psi = -x / C;
        const cs = Math.cos(psi);
        const sn = Math.sin(psi);
        const nl = Math.sqrt(1 + (r / C) * (r / C));
        const nx = r / C / nl;
        const ny = -sn / nl;
        const nz = cs / nl;
        const h = h0 * Math.sqrt(1 - s * s) + 0.0012;
        pos.push(x + face * h * nx, r * cs + face * h * ny, r * sn + face * h * nz);
        mid.push(x, r * cs, r * sn);
      }
    }
  }
  const back = rows * cols;
  const idx: number[] = [];
  const P = (i: number): THREE.Vector3 => new THREE.Vector3(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!);
  const Mi = (i: number): THREE.Vector3 => new THREE.Vector3(mid[i * 3]!, mid[i * 3 + 1]!, mid[i * 3 + 2]!);
  /** 사각형 a b c d(차례대로) — 기하 법선이 want 방향이 되도록 감는 순서를 고른다 */
  const quad = (a: number, b: number, c: number, d: number, want: THREE.Vector3): void => {
    const n = new THREE.Vector3().subVectors(P(b), P(a)).cross(new THREE.Vector3().subVectors(P(c), P(a)));
    if (n.dot(want) >= 0) idx.push(a, b, c, a, c, d);
    else idx.push(a, c, b, a, d, c);
  };
  // 가운데 사각형 하나로 앞면을 감는 순서를 정한다
  const k0 = 3 * cols + NS / 2;
  const frontFwd =
    new THREE.Vector3()
      .subVectors(P(k0 + 1), P(k0))
      .cross(new THREE.Vector3().subVectors(P(k0 + cols + 1), P(k0)))
      .dot(P(k0).sub(Mi(k0))) >= 0;
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols + 1;
      const d = a + cols;
      // 앞면은 법선 +(x, …) 쪽, 뒷면은 반대. 날개 끝 줄은 아주 납작해 사각형마다 따로 재면 뒤집히므로 한 순서로 감는다
      if (frontFwd) idx.push(a, b, c, a, c, d, back + a, back + c, back + b, back + a, back + d, back + c);
      else idx.push(a, c, b, a, d, c, back + a, back + b, back + c, back + a, back + c, back + d);
    }
  }
  // 가장자리 띠: s = ±1 두 쪽, 첫 r, 마지막 r
  for (let i = 0; i < rows - 1; i++) {
    for (const j of [0, cols - 1]) {
      const a = i * cols + j;
      const b = a + cols;
      const dirx = j === 0 ? -1 : 1;
      quad(a, b, back + b, back + a, new THREE.Vector3(dirx, 0, 0));
    }
  }
  for (const i of [0, rows - 1]) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const dir = new THREE.Vector3(0, 1, 0);
      const psi = -(mid[a * 3]!) / C;
      dir.set(0, Math.cos(psi), Math.sin(psi)).multiplyScalar(i === 0 ? -1 : 1);
      quad(a, b, back + b, back + a, dir);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 날개 끝 나선 줄 하나 — k 번째 날개 끝에서 오른쪽으로 나아가는 반지름 0.48 나선(프로펠러 그룹 좌표) */
export function tipTrail488(k: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let n = 0; n < 56; n++) {
    const x = 0.1 + 0.03 * n;
    const psi = 90 * DEG * k - x / C;
    pts.push(new THREE.Vector3(x, 0.48 * Math.cos(psi), 0.48 * Math.sin(psi)));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.006, 6, false);
}

export interface State488 {
  theta: number;
  dots: THREE.Vector3[];
  stones: number[];
  advance: number;
}

/** 시간 t 만의 상태 — 프로펠러 각, 물 점 96(세계 좌표), 바닥 돌 다섯의 x, 배가 나아간 거리 */
export function state488(t: number): State488 {
  const theta = K488.OMEGA * t;
  const dots: THREE.Vector3[] = [];
  for (let a = 0; a < 2; a++) {
    const r = a === 0 ? 0.24 : 0.4;
    for (let b = 0; b < 12; b++) {
      const psi = 30 * DEG * b + 15 * DEG * a;
      for (let j = 0; j < 4; j++) {
        const xl = -0.22 + mod(S / 2 - C * psi + SPEED * t + S * j + 0.22, 4 * S);
        dots.push(new THREE.Vector3(K488.C[0] + xl, K488.C[1] + r * Math.cos(psi), K488.C[2] + r * Math.sin(psi)));
      }
    }
  }
  const stones: number[] = [];
  for (let j = 0; j < 5; j++) stones.push(-1.85 + 3.7 * mod(j / 5 + (SPEED * t) / 3.7, 1));
  return { theta, dots, stones, advance: SPEED * t };
}
