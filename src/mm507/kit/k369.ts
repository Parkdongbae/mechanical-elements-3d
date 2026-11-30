// 369 사이클로이드 면 진자 전용 키트 — 상수·닫힌 식(state369)·사이클로이드 볼·진자 줄 점·추의 길 점선
// 설계표 docs/mm507-sheets/369.md 의 치수·식 그대로. 기구 면 z = 0, 매단 점 O = (0, 3.00).
import * as THREE from 'three';
import { brass, paint, plastic, steel } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';

export const K369 = {
  A: 0.6, // 굴림원 반지름
  O: [0, 3.0] as V2,
  ROPE_R: 0.008,
  CHEEK_T: 0.05,
  BOB_R: 0.1,
  T0: 3.0,
  A1: 1.697056,
  A2: 0.820848,
  PERIOD: 24
};

const DEG = Math.PI / 180;
const a = K369.A;
const O = K369.O;

/** 볼 줄 가운데선 P(τ) (오른쪽) */
export function cycP369(tau: number): V2 {
  return [a * (tau - Math.sin(tau)), O[1] - a * (1 - Math.cos(tau))];
}
/** 추의 길 Q(τ) (오른쪽) */
export function cycQ369(tau: number): V2 {
  return [a * (tau + Math.sin(tau)), O[1] - a * (3 + Math.cos(tau))];
}
/** 접선 방향 T(τ) */
export function cycT369(tau: number): V2 {
  return [Math.sin(tau / 2), -Math.cos(tau / 2)];
}
/** 바깥(위) 법선 N(τ) */
export function cycN369(tau: number): V2 {
  return [Math.cos(tau / 2), Math.sin(tau / 2)];
}

export interface State369 {
  A: number;
  s: number;
  tau: number;
  contact: V2;
  bob: V2;
  wrapLen: number;
  big: boolean;
}

const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** t(초) → 자세. s = A·cos(2πt/T0), τ = 2·asin(s/4a) */
export function state369(t: number): State369 {
  const u = ((t % K369.PERIOD) + K369.PERIOD) % K369.PERIOD;
  let A: number;
  if (u < 9) A = K369.A1;
  else if (u < 12) A = K369.A1 + (K369.A2 - K369.A1) * ss((u - 9) / 3);
  else if (u < 21) A = K369.A2;
  else A = K369.A2 + (K369.A1 - K369.A2) * ss((u - 21) / 3);
  const s = A * Math.cos((2 * Math.PI * u) / K369.T0);
  const tau = 2 * Math.asin(Math.max(-1, Math.min(1, s / (4 * a))));
  const sg = tau < 0 ? -1 : 1;
  const at = Math.abs(tau);
  const P = cycP369(at);
  const Q = cycQ369(at);
  return {
    A,
    s,
    tau,
    contact: [sg * P[0], P[1]],
    bob: [sg * Q[0], Q[1]],
    wrapLen: 4 * a * (1 - Math.cos(at / 2)),
    big: A > 1.25
  };
}

/** 볼(고정) — 면 F 를 앞으로, 뒤 B 를 거꾸로 이은 닫힌 xy 윤곽을 z −0.06 ~ 0.06 으로 밀어냄 */
export function cheek369(side: 1 | -1): THREE.Mesh {
  const n = 90; // 2° 걸음
  const front: V2[] = [];
  const back: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const tau = i * 2 * DEG;
    const P = cycP369(tau);
    const N = cycN369(tau);
    front.push([side * (P[0] + K369.ROPE_R * N[0]), P[1] + K369.ROPE_R * N[1]]);
    back.push([side * (P[0] + (K369.ROPE_R + K369.CHEEK_T) * N[0]), P[1] + (K369.ROPE_R + K369.CHEEK_T) * N[1]]);
  }
  const geo = extrude(shapeFrom([...front, ...back.reverse()]), 0.12);
  const m = mesh(geo, brass());
  m.name = side > 0 ? 'cheekR' : 'cheekL';
  return m;
}

/** 진자 줄 점: O 에서 볼 가운데선 P(σ) (감긴 부분) + 곧은 끝 E = Q − 0.10·T (추 겉면) */
export function cordPoints369(tau: number): THREE.Vector3[] {
  const sg = tau < 0 ? -1 : 1;
  const at = Math.abs(tau);
  const pts: THREE.Vector3[] = [];
  const step = 2 * DEG;
  const n = Math.floor(at / step);
  for (let i = 0; i <= n; i++) {
    const P = cycP369(i * step);
    pts.push(new THREE.Vector3(sg * P[0], P[1], 0));
  }
  const Pe = cycP369(at);
  if (at - n * step > 1e-6) pts.push(new THREE.Vector3(sg * Pe[0], Pe[1], 0));
  const Q = cycQ369(at);
  const T = cycT369(at);
  pts.push(new THREE.Vector3(sg * (Q[0] - K369.BOB_R * T[0]), Q[1] - K369.BOB_R * T[1], 0));
  return pts;
}

/** 추의 길 점선 — Q(τ), τ −100° … 100° 2.5° 걸음, 하나 건너 하나 짧은 관 조각, z −0.12 */
export function bobPath369(): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  const pt = (tau: number): THREE.Vector3 => {
    const sg = tau < 0 ? -1 : 1;
    const Q = cycQ369(Math.abs(tau));
    return new THREE.Vector3(sg * Q[0], Q[1], -0.12);
  };
  for (let i = 0; i < 80; i += 2) {
    const p0 = pt((-100 + i * 2.5) * DEG);
    const p1 = pt((-100 + (i + 1) * 2.5) * DEG);
    geos.push(new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 1, 0.006, 6, false));
  }
  const m = mesh(merge(geos), paint(0x2f6fb0));
  m.name = 'bobPath';
  return m;
}

// ── 스톱워치(뒤판 위 왼쪽 위 구석) — 3 초 한 바퀴. 글자는 캔버스 텍스처(숫자와 's' 만) ──
const SW = { cx: -1.45, cy: 2.78, R: 0.31 };
const SW_T = 3.0;

interface CanvasText {
  mesh: THREE.Mesh;
  draw: (text: string) => void;
}

/** 어두운 창 위에 글자를 그리는 평면 — 값이 바뀔 때만 다시 그린다 */
function canvasText(w: number, h: number, cw: number, ch: number, px: number, color: string): CanvasText {
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const ctx = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  let last = '';
  const draw = (text: string): void => {
    if (text === last) return;
    last = text;
    ctx.fillStyle = '#10161c';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = color;
    ctx.font = `bold ${px}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cw / 2, ch / 2 + 2);
    tex.needsUpdate = true;
  };
  draw('0.00 s');
  return { mesh: m, draw };
}

function dialTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#f7f4ea';
  c.fillRect(0, 0, 512, 512);
  c.strokeStyle = '#1b1b1b';
  c.fillStyle = '#1b1b1b';
  const at = (sec: number, r: number): [number, number] => {
    const th = (2 * Math.PI * sec) / SW_T;
    return [256 + r * Math.sin(th), 256 - r * Math.cos(th)];
  };
  for (let i = 0; i < 30; i++) {
    const sec = i * 0.1;
    const major = i % 10 === 0;
    const mid = i % 5 === 0;
    c.lineWidth = major ? 9 : mid ? 6 : 3;
    const [x0, y0] = at(sec, 242);
    const [x1, y1] = at(sec, major ? 190 : mid ? 205 : 220);
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  }
  c.font = 'bold 74px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const put = (txt: string, sec: number, dx = 0): void => {
    const [x, y] = at(sec, 140);
    c.fillText(txt, x + dx, y);
  };
  put('0', 0, -36);
  put('3', 0, 36);
  put('1', 1);
  put('2', 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export interface Stopwatch369 {
  group: THREE.Group;
  /** 시각 t(초) → 바늘·경과 숫자·지난 진동 숫자 */
  set: (t: number) => void;
}

export function stopwatch369(): Stopwatch369 {
  const g = new THREE.Group();
  g.name = 'stopwatchGroup';
  // 받침판(뒤판 앞면 z −0.30 에 0.01 묻힘)
  const plate = mesh(new THREE.BoxGeometry(0.94, 1.1, 0.04), paint(0x2d3338));
  plate.position.set(SW.cx, 2.59, -0.29);
  plate.name = 'stopwatch';
  g.add(plate);
  // 문자판(흰 원판) · 눈금 평면 · 테
  const face = mesh(new THREE.CylinderGeometry(SW.R, SW.R, 0.022, 56).rotateX(Math.PI / 2), paint(0xf7f4ea));
  face.position.set(SW.cx, SW.cy, -0.261);
  face.name = 'swFace';
  g.add(face);
  const marks = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 56),
    new THREE.MeshBasicMaterial({ map: dialTexture(), toneMapped: false })
  );
  marks.position.set(SW.cx, SW.cy, -0.247);
  marks.name = 'swMarks';
  g.add(marks);
  const rim = mesh(new THREE.TorusGeometry(SW.R + 0.008, 0.022, 12, 56), steel());
  rim.position.set(SW.cx, SW.cy, -0.258);
  rim.name = 'swRim';
  g.add(rim);
  // 바늘(빨강) — 가운데 축에서 위쪽으로 0.25, 꼬리 0.05
  const needle = new THREE.Group();
  needle.position.set(SW.cx, SW.cy, -0.231);
  const blade = mesh(new THREE.BoxGeometry(0.014, 0.3, 0.006), paint(0xd02020));
  blade.position.y = 0.1;
  blade.name = 'swNeedle';
  const hub = mesh(new THREE.SphereGeometry(0.024, 16, 12), paint(0xd02020));
  hub.name = 'swHub';
  needle.add(blade, hub);
  g.add(needle);
  // 숫자 창 둘(경과 / 지난 진동) — 어두운 상자 + 글자 평면
  const win1 = mesh(new THREE.BoxGeometry(0.66, 0.15, 0.014), plastic(0x10161c));
  win1.position.set(SW.cx, 2.34, -0.265);
  win1.name = 'swWindow';
  const win2 = mesh(new THREE.BoxGeometry(0.66, 0.12, 0.014), plastic(0x10161c));
  win2.position.set(SW.cx, 2.14, -0.265);
  win2.name = 'swWindowLast';
  g.add(win1, win2);
  const now = canvasText(0.62, 0.12, 310, 60, 46, '#ffe9a0');
  now.mesh.position.set(SW.cx, 2.34, -0.255);
  now.mesh.name = 'swDigits';
  const last = canvasText(0.62, 0.09, 310, 45, 34, '#9fe0a8');
  last.mesh.position.set(SW.cx, 2.14, -0.255);
  last.mesh.name = 'swLast';
  g.add(now.mesh, last.mesh);
  last.draw('T = -.-- s');

  const set = (t: number): void => {
    const u = ((t % SW_T) + SW_T) % SW_T;
    needle.rotation.z = (-2 * Math.PI * u) / SW_T;
    now.draw(`${(Math.floor(u * 100 + 1e-6) / 100).toFixed(2)} s`);
    last.draw(t >= SW_T ? 'T = 3.00 s' : 'T = -.-- s');
  };
  set(0);
  return { group: g, set };
}

/** 출발 끝 표시 — 큰 흔들림 끝 Q(90°) 에 깃발, 작은 흔들림 끝 Q(40°) 에 붉은 점(추의 길 점선과 같은 z −0.12) */
export function startMarks369(): THREE.Group {
  const g = new THREE.Group();
  const Q = cycQ369(Math.PI / 2);
  const pole = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.43, 8), paint(0x6b4a2a));
  pole.position.set(Q[0], 1.405, -0.12);
  pole.name = 'startPole';
  const cloth = mesh(extrude(shapeFrom([[Q[0] + 0.008, 1.62], [Q[0] + 0.2, 1.52], [Q[0] + 0.008, 1.42]]), 0.012), paint(0xd02020));
  cloth.position.z = -0.12;
  cloth.name = 'startFlag';
  const dot = mesh(new THREE.SphereGeometry(0.03, 14, 10), paint(0xd02020));
  dot.position.set(Q[0], Q[1], -0.12);
  dot.name = 'startDot';
  const Q2 = cycQ369((40 * Math.PI) / 180);
  const dot2 = mesh(new THREE.SphereGeometry(0.03, 14, 10), paint(0xd02020));
  dot2.position.set(Q2[0], Q2[1], -0.12);
  dot2.name = 'startDotSmall';
  g.add(pole, cloth, dot, dot2);
  return g;
}
