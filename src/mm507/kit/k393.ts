// 393 렌즈 연마 장치 전용 키트 — 상수·닫힌 식 운동(state393)·렌즈·연마 컵·자취 띠
// 설계표 docs/mm507-sheets/393.md 의 치수·식 그대로(393.md 「키트 추가」 절)
import * as THREE from 'three';
import { brass, glass, paint } from '../../models/materials';
import { lathe, merge, mesh, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const BETA = Math.acos(17 / 18);

export const K393 = {
  /** 구 중심 O (렌즈·컵 공통) */
  O: [0, 0.98, 0.275] as [number, number, number],
  RS: 0.52,
  CUP_IN: 0.523,
  CUP_OUT: 0.563,
  GAMMA: 48 * DEG,
  BETA,
  RB: 0.62,
  OMEGA: Math.PI / 2,
  MARK_POLAR: 40 * DEG,
  TRACE_R: 0.5212,
  TRACE_W: 0.012,
  TRACE_N: 432,
  /** 렌즈 덮개 극각 끝(밑면 y 1.10) */
  LENS_POLAR: Math.acos(0.12 / 0.52)
} as const;
const K = K393;

export interface State393 {
  phi: number;
  /** 팔에 대한 컵 자전각(= cupSpin.rotation.y) */
  spin: number;
  ball: [number, number, number];
  marker: [number, number, number];
}

/** 컵 로컬 방향(극각 th, 방위 az) — 컵 축 y */
export function cupDir393(th: number, az: number): THREE.Vector3 {
  return new THREE.Vector3(Math.sin(th) * Math.cos(az), Math.cos(th), -Math.sin(th) * Math.sin(az));
}

/** 컵 로컬 → 세계(O 기준 방향 벡터): R_y(φ)·R_z(β)·R_y(−φ·cos β) */
function cupWorldDir(phi: number, local: THREE.Vector3): THREE.Vector3 {
  const q = new THREE.Quaternion();
  const qs = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (-phi * 17) / 18);
  const qt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), K.BETA);
  const qc = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), phi);
  q.copy(qc).multiply(qt).multiply(qs);
  return local.clone().applyQuaternion(q);
}


/**
 * 닫힌 얇은 띠(속이 찬 프리즘) — 열린 면은 겹침 검사가 안팎을 헷갈리므로 아래쪽(thick 만큼 안)까지 닫는다.
 * P = 겉면 중심선 점, N = 바깥 방향, S = 옆 방향(단위, N 에 수직), hw = 반폭
 */
function solidRibbon(P: THREE.Vector3[], N: THREE.Vector3[], S: THREE.Vector3[], hw: number, thick: number, closed: boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const m = P.length;
  const push = (p: THREE.Vector3, n: THREE.Vector3): void => {
    pos.push(p.x, p.y, p.z);
    nor.push(n.x, n.y, n.z);
  };
  for (let i = 0; i < m; i++) {
    const p = P[i]!;
    const n = N[i]!;
    const s = S[i]!;
    const a = p.clone().addScaledVector(s, hw);
    const b = p.clone().addScaledVector(s, -hw);
    const down = n.clone().multiplyScalar(-thick);
    const ns = s.clone().negate();
    const nn = n.clone().negate();
    push(a, n); push(b, n);
    push(a.clone().add(down), nn); push(b.clone().add(down), nn);
    push(a, s); push(a.clone().add(down), s);
    push(b, ns); push(b.clone().add(down), ns);
  }
  const segs = closed ? m : m - 1;
  for (let i = 0; i < segs; i++) {
    const a = 8 * i;
    const c = 8 * ((i + 1) % m);
    for (const [u, w] of [[0, 1], [2, 3], [4, 5], [6, 7]] as const) idx.push(a + u, a + w, c + u, a + w, c + w, c + u);
  }
  if (!closed) {
    // 끝 뚜껑 둘
    for (const i of [0, m - 1]) {
      const a = 8 * i;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

/** t(초) → 자세. 입력은 세로 축 각 φ 하나뿐 */
export function state393(t: number): State393 {
  const phi = K.OMEGA * t;
  const a = cupWorldDir(phi, new THREE.Vector3(0, 1, 0));
  const m = cupWorldDir(phi, cupDir393(K.MARK_POLAR, 0)).multiplyScalar(K.CUP_OUT);
  return {
    phi,
    spin: (-phi * 17) / 18,
    ball: [K.O[0] + K.RB * a.x, K.O[1] + K.RB * a.y, K.O[2] + K.RB * a.z],
    marker: [K.O[0] + m.x, K.O[1] + m.y, K.O[2] + m.z]
  };
}

/** 렌즈 덮개(이름 `lens`) — 원점 O, 위치는 쓰는 쪽이 O 에 둔다 */
export function lens393(): THREE.Mesh {
  const yb = K.RS * Math.cos(K.LENS_POLAR);
  const prof: V2[] = [[0, yb], [K.RS * Math.sin(K.LENS_POLAR), yb]];
  const n = 40;
  for (let i = 1; i <= n; i++) {
    const th = K.LENS_POLAR * (1 - i / n);
    prof.push([K.RS * Math.sin(th), K.RS * Math.cos(th)]);
  }
  const m = mesh(lathe(prof, 96), paint(0x9fc4d8, { roughness: 0.18, metalness: 0.05 }));
  m.name = 'lens';
  return m;
}

/** 컵 부품 — 컵 로컬(원점 O, 컵 축 y). cup(반투명 껍데기)·cupStripes·marker·socket */
export function cup393(): { cup: THREE.Mesh; stripes: THREE.Mesh; marker: THREE.Mesh; socket: THREE.Mesh } {
  // 껍데기: 바깥 호(테두리 → 꼭대기) → 안쪽 호(꼭대기 → 테두리) → 테두리 면
  const n = 48;
  const prof: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const th = K.GAMMA * (1 - i / n);
    prof.push([K.CUP_OUT * Math.sin(th), K.CUP_OUT * Math.cos(th)]);
  }
  for (let i = 0; i <= n; i++) {
    const th = K.GAMMA * (i / n);
    prof.push([K.CUP_IN * Math.sin(th), K.CUP_IN * Math.cos(th)]);
  }
  prof.push([K.CUP_OUT * Math.sin(K.GAMMA), K.CUP_OUT * Math.cos(K.GAMMA)]);
  const cup = mesh(lathe(prof, 96), glass(0xf0b040, 0.5));
  cup.name = 'cup';
  cup.castShadow = false;

  // 줄무늬 넷: 방위 0·90·180·270° 자오선 띠(폭 0.03, 극각 8° ~ 46°), 반지름 0.565(바깥 면 0.002 위)
  const RSTR = 0.565;
  const NS = 19;
  const sgeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const az = k * 90 * DEG;
    const tan = new THREE.Vector3(-Math.sin(az), 0, -Math.cos(az));
    const P: THREE.Vector3[] = [];
    const N: THREE.Vector3[] = [];
    const S: THREE.Vector3[] = [];
    for (let i = 0; i <= NS; i++) {
      const th = (8 + (38 * i) / NS) * DEG;
      const d = cupDir393(th, az);
      P.push(d.clone().multiplyScalar(RSTR));
      N.push(d);
      S.push(tan);
    }
    sgeos.push(solidRibbon(P, N, S, 0.015, 0.004, false));
  }
  const sg = merge(sgeos);
  const smat = paint(0x2f6db5);
  smat.side = THREE.DoubleSide;
  const stripes = mesh(sg, smat);
  stripes.name = 'cupStripes';
  stripes.castShadow = false;

  // 표시점: 반지름 0.02, 중심 = 0.563·(sin40°, cos40°, 0)(반쯤 묻힘)
  const marker = mesh(new THREE.SphereGeometry(0.02, 20, 14), paint(0xd8362f));
  const md = cupDir393(K.MARK_POLAR, 0).multiplyScalar(K.CUP_OUT);
  marker.position.copy(md);
  marker.name = 'marker';

  // 소켓 보스: 원기둥 반지름 0.05, 로컬 y 0.555 ~ 0.60, 윗면 가운데에 공 자리 오목(공보다 0.002 작게 파서 공이 박힘)
  const rb = 0.04 - 0.002;
  const rr = Math.sqrt(rb * rb - 0.02 * 0.02);
  const sp: V2[] = [[0, 0.555], [0.05, 0.555], [0.05, 0.6], [rr, 0.6]];
  const m = 12;
  for (let i = 1; i <= m; i++) {
    const r = rr * (1 - i / m);
    sp.push([r, K.RB - Math.sqrt(rb * rb - r * r)]);
  }
  const socket = mesh(lathe(sp, 48), brass());
  socket.name = 'socket';
  return { cup, stripes, marker, socket };
}

/** 자취 띠 점 목록(세계 좌표) — 렌즈 겉면에 그린 무늬. 마지막 점 = 처음 점 */
export function tracePoints393(): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const base = cupDir393(K.MARK_POLAR, 0);
  for (let i = 0; i <= K.TRACE_N; i++) {
    const phi = (2 * Math.PI * i) / 24;
    const d = cupWorldDir(phi, base).multiplyScalar(K.TRACE_R);
    pts.push(new THREE.Vector3(K.O[0] + d.x, K.O[1] + d.y, K.O[2] + d.z));
  }
  return pts;
}

/** 자취 띠 메시(이름 `trace`, 고정, 양면) */
export function trace393(): { points: THREE.Vector3[]; mesh: THREE.Mesh } {
  const pts = tracePoints393();
  const N = K.TRACE_N;
  const O = new THREE.Vector3(...K.O);
  const P: THREE.Vector3[] = [];
  const NN: THREE.Vector3[] = [];
  const SS: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const p = pts[i]!;
    const prev = pts[(i + N - 1) % N]!;
    const next = pts[i + 1]!;
    const n = p.clone().sub(O).divideScalar(K.TRACE_R);
    const d = next.clone().sub(prev);
    P.push(p);
    NN.push(n);
    SS.push(new THREE.Vector3().crossVectors(n, d).normalize());
  }
  const geo = solidRibbon(P, NN, SS, K.TRACE_W / 2, 0.0015, true);
  const mat = paint(0xd8362f);
  mat.side = THREE.DoubleSide;
  const m = mesh(geo, mat);
  m.name = 'trace';
  m.castShadow = false;
  return { points: pts, mesh: m };
}

/** 이음용 보조: 굽은 팔 점(굽은 팔 로컬 = carrierGroup 로컬, 원점 O) — 끝 점 = 공 중심 */
export function armPoints393(): THREE.Vector3[] {
  return [
    new THREE.Vector3(-0.05, 1.02, 0),
    new THREE.Vector3(-0.28, 0.9, 0),
    new THREE.Vector3(-0.29, 0.78, 0),
    new THREE.Vector3(-0.24, 0.66, 0),
    new THREE.Vector3(-K.RB * Math.sin(K.BETA), K.RB * Math.cos(K.BETA), 0)
  ];
}
