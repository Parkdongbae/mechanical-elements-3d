// 체험용 물건 모형 — 유리병·헌 청바지·다리가 흔들리는 의자·종이 상자와, 저마다 길을 지난 뒤의 모습(새 쓰임·원료·새 물건).
// 모두 바닥이 y = 0, 가운데가 원점, 앞이 +z 이고 키는 0.3 안팎이다. 색칠한 기하 하나씩이라 c.M.vc 재질로 그린다.

import * as THREE from 'three';
import { rng } from './common';
import { type V2, type V3, COL, TAU, ball, box, cylY, join, lathe, paint, plate, rodG, tubeG } from './geo';

const BOTTLE: V2[] = [
  [0, 0],
  [0.052, 0],
  [0.058, 0.008],
  [0.058, 0.17],
  [0.05, 0.2],
  [0.024, 0.235],
  [0.02, 0.29],
  [0.025, 0.293],
  [0.025, 0.31],
  [0.015, 0.31],
  [0.015, 0.25]
];

export const bottleG = (color = COL.bottle, label = COL.cream): THREE.BufferGeometry => join([paint(lathe(BOTTLE, 36), color), paint(new THREE.CylinderGeometry(0.0592, 0.0592, 0.075, 36, 1, true).translate(0, 0.095, 0), label)]);

function flowers(y: number, spread: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const [dx, dz, h, c] of [[-1, 0.2, 0.15, COL.red], [0.15, -0.3, 0.2, COL.gold], [1, 0.3, 0.13, COL.plum]] as [number, number, number, number][]) {
    const top: V3 = [dx * spread, y + h, dz * spread];
    out.push(paint(rodG([dx * 0.004, y - 0.06, 0], top, 0.004, 6), COL.leaf), paint(ball(0.012, ...top, 12), COL.gold === c ? COL.orange : COL.gold));
    for (let i = 0; i < 6; i++) out.push(paint(ball(0.014, top[0] + 0.022 * Math.cos((i / 6) * TAU), top[1] + 0.022 * Math.sin((i / 6) * TAU), top[2] - 0.003, 10), c));
  }
  return out;
}

/** 새활용: 꽃병이 된 유리병(목에 끈을 감음) */
export const vaseG = (): THREE.BufferGeometry =>
  join([bottleG(COL.bottle, COL.bottle), ...[0.24, 0.252, 0.264].map((y) => paint(new THREE.TorusGeometry(0.025, 0.006, 8, 24).rotateX(Math.PI / 2).translate(0, y, 0), COL.woodLight)), paint(new THREE.TorusGeometry(0.0585, 0.004, 8, 32).rotateX(Math.PI / 2).translate(0, 0.12, 0), COL.gold), ...flowers(0.31, 0.055)]);

/** 작은 조각 더미(유리 조각·나무 조각·종이 조각) */
export function heapG(color: number, o: { n?: number; r?: number; size?: number; flat?: boolean; color2?: number; seed?: number } = {}): THREE.BufferGeometry {
  const r = rng(o.seed ?? 5);
  const R = o.r ?? 0.12;
  const n = o.n ?? 46;
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = r() * TAU;
    const q = Math.sqrt(r()) * R;
    const s = (o.size ?? 0.022) * (0.7 + r() * 0.7);
    const y = (1 - q / R) * R * 0.55 * r() + s * 0.5;
    const g = o.flat ? new THREE.BoxGeometry(s * 1.6, s * 0.28, s) : new THREE.TetrahedronGeometry(s * 0.8);
    out.push(paint(g.rotateX((r() - 0.5) * (o.flat ? 0.8 : 6)).rotateY(r() * TAU).translate(q * Math.cos(a), y, q * Math.sin(a)), i % 3 ? color : (o.color2 ?? color)));
  }
  return join(out);
}

// ───────── 청바지 → 가방 ─────────

/** 청바지 윗부분(허리~가랑이)과 두 바짓가랑이. y0 = 가랑이 아래 자르는 줄 */
const JT = 0.026;
const jeansTop: V2[] = [
  [-0.1, 0.36],
  [0.1, 0.36],
  [0.118, 0.215],
  [-0.118, 0.215]
];
const legL: V2[] = [
  [-0.118, 0.215],
  [-0.004, 0.215],
  [-0.028, 0],
  [-0.112, 0]
];
const mirror = (p: V2[]): V2[] => p.map(([x, y]): V2 => [-x, y]).reverse();

export function jeansTopG(): THREE.BufferGeometry {
  const pocket: V2[] = [
    [-0.026, 0.026],
    [0.026, 0.026],
    [0.026, -0.018],
    [0, -0.03],
    [-0.026, -0.018]
  ];
  return join([
    paint(plate(jeansTop, JT), COL.denim),
    paint(box(0.206, 0.024, JT + 0.006, 0, 0.35, 0), COL.denimDark),
    paint(cylY(0.007, 0.006, 0, 0, 0, 14).rotateX(Math.PI / 2).translate(0, 0.35, JT / 2 + 0.006), COL.gold),
    ...[-0.056, 0.056].map((x) => paint(plate(pocket, 0.004).translate(x, 0.292, JT / 2 + 0.002), COL.denimDark)),
    ...[-0.056, 0.056].map((x) => paint(box(0.05, 0.003, 0.002, x, 0.311, JT / 2 + 0.005), COL.gold)),
    paint(box(0.003, 0.11, 0.002, 0, 0.275, JT / 2 + 0.001), COL.denimDark)
  ]);
}
export const jeansLegsG = (): THREE.BufferGeometry =>
  join([paint(plate(legL, JT), COL.denim), paint(plate(mirror(legL), JT), COL.denim), ...[-1, 1].map((s) => paint(box(0.086, 0.012, JT + 0.004, s * 0.07, 0.006, 0), COL.denimDark)), paint(box(0.034, 0.03, 0.003, 0.068, 0.12, JT / 2 + 0.001), 0x9db4d4)]);
export const jeansG = (): THREE.BufferGeometry => join([jeansTopG(), jeansLegsG()]);
/** 가방 바닥 바느질 줄과 막은 바닥(윗부분 좌표) */
export const bagBaseG = (): THREE.BufferGeometry => join([paint(box(0.238, 0.02, 0.05, 0, 0.212, 0), COL.denimDark), ...Array.from({ length: 11 }, (_, i) => paint(box(0.012, 0.003, 0.002, -0.1 + i * 0.02, 0.215, 0.0262), COL.gold))]);
/** 가방 끈(윗부분 좌표) */
export const bagStrapG = (): THREE.BufferGeometry =>
  join([
    paint(tubeG([[-0.085, 0.35, 0], [-0.088, 0.44, 0], [-0.05, 0.52, 0], [0.05, 0.52, 0], [0.088, 0.44, 0], [0.085, 0.35, 0]], 0.0085, 40, 8), COL.denimDark),
    ...[-0.085, 0.085].map((x) => paint(box(0.022, 0.022, 0.034, x, 0.35, 0), COL.gold))
  ]);
/** 다 만든 가방(바닥이 y = 0) */
export const bagG = (): THREE.BufferGeometry => join([jeansTopG(), bagBaseG(), bagStrapG()]).translate(0, -0.202, 0);

/** 풀어낸 솜뭉치 */
export function fluffG(color = 0x86a4cc): THREE.BufferGeometry {
  const r = rng(9);
  return join(Array.from({ length: 16 }, () => paint(ball(0.03 + r() * 0.025, (r() - 0.5) * 0.19, 0.035 + r() * 0.07, (r() - 0.5) * 0.13, 10), color)));
}
/** 새로 짠 천 두루마리 */
export const clothRollG = (color = 0x5f8fc0): THREE.BufferGeometry =>
  join([paint(cylY(0.05, 0.26, 0, 0, 0, 30).rotateZ(Math.PI / 2).translate(0, 0.05, 0), color), paint(cylY(0.014, 0.3, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(0, 0.05, 0), COL.woodLight), paint(box(0.26, 0.006, 0.13, 0, 0.003, 0.065), color)]);

// ───────── 의자 ─────────

const LEG: [number, number][] = [
  [-0.07, -0.065],
  [0.07, -0.065],
  [-0.07, 0.065],
  [0.07, 0.065]
];
const legG = (x: number, z: number, tilt = 0): THREE.BufferGeometry => box(0.018, 0.15, 0.018, 0, -0.075, 0).rotateZ(tilt).translate(x, 0.15, z);
/** 의자. loose 면 앞 오른쪽 다리가 비뚤어져 있다 */
export function chairG(loose = false, seat = COL.wood): THREE.BufferGeometry {
  return join([
    ...LEG.map(([x, z], i) => paint(legG(x, z, i === 3 && loose ? 0.32 : 0), i === 3 ? (loose ? COL.woodDark : COL.woodLight) : COL.woodDark)),
    paint(box(0.18, 0.02, 0.17, 0, 0.16, 0), seat),
    ...[-0.075, 0.075].map((x) => paint(box(0.018, 0.17, 0.018, x, 0.255, -0.072), COL.woodDark)),
    ...[0.26, 0.315].map((y) => paint(box(0.15, 0.03, 0.012, 0, y, -0.072), seat))
  ]);
}
/** 새활용: 화분 받침이 된 의자 */
export function chairPotG(): THREE.BufferGeometry {
  const out = [chairG(false, COL.teal), paint(lathe([[0, 0.17], [0.042, 0.17], [0.055, 0.235], [0.06, 0.235], [0.06, 0.248], [0.05, 0.248], [0.046, 0.236], [0, 0.236]], 28), COL.orange)];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    out.push(paint(new THREE.SphereGeometry(0.03, 12, 8).scale(0.45, 1.6, 0.25).translate(0, 0.045, 0).rotateX(0.55).rotateY(a).translate(0, 0.24, 0), i % 2 ? COL.leaf : COL.green));
  }
  return join(out);
}
/** 나무 조각을 눌러 만든 판 */
export function boardsG(): THREE.BufferGeometry {
  const r = rng(3);
  const out: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    out.push(paint(box(0.26, 0.022, 0.16, k * 0.008, 0.012 + k * 0.026, 0), k % 2 ? COL.woodLight : 0xcaa06a));
    for (let i = 0; i < 9; i++) out.push(paint(box(0.018, 0.012, 0.002, k * 0.008 - 0.11 + r() * 0.22, 0.012 + k * 0.026, 0.0812), COL.woodDark));
  }
  return join(out);
}

// ───────── 종이 상자 ─────────

export function cartonG(open = false): THREE.BufferGeometry {
  const w = 0.22;
  const h = 0.15;
  const d = 0.17;
  const t = 0.006;
  const out = [
    paint(box(w, t, d, 0, t / 2, 0), COL.cardDark),
    ...[-1, 1].map((s) => paint(box(w, h, t, 0, h / 2, (s * (d - t)) / 2), COL.card)),
    ...[-1, 1].map((s) => paint(box(t, h, d - t * 2, (s * (w - t)) / 2, h / 2, 0), COL.card))
  ];
  if (open)
    for (const s of [-1, 1]) {
      out.push(paint(box(w, 0.07, t, 0, 0.035, 0).rotateX(s * 0.9).translate(0, h, (s * (d - t)) / 2), COL.cardDark));
      out.push(paint(box(t, 0.07, d - 0.02, 0, 0.035, 0).rotateZ(-s * 0.9).translate((s * (w - t)) / 2, h, 0), COL.cardDark));
    }
  else out.push(paint(box(w, t, d, 0, h, 0), COL.card), paint(box(0.04, 0.002, d + 0.002, 0, h + 0.004, 0), COL.cream), paint(box(0.04, 0.05, 0.002, 0, h - 0.025, d / 2 + 0.001), COL.cream));
  return join(out);
}
/** 새활용: 연필꽂이 정리함이 된 상자 */
export function organizerG(): THREE.BufferGeometry {
  const out = [paint(box(0.22, 0.05, 0.004, 0, 0.07, 0.087), COL.teal), paint(box(0.006, 0.13, 0.158, -0.02, 0.07, 0), COL.cardDark)];
  const w = 0.22;
  const h = 0.13;
  const d = 0.17;
  const t = 0.006;
  out.push(paint(box(w, t, d, 0, t / 2, 0), COL.cardDark), ...[-1, 1].map((s) => paint(box(w, h, t, 0, h / 2, (s * (d - t)) / 2), COL.card)), ...[-1, 1].map((s) => paint(box(t, h, d - t * 2, (s * (w - t)) / 2, h / 2, 0), COL.card)));
  [COL.red, COL.gold, COL.blue, COL.green].forEach((c, i) => {
    const x = -0.088 + (i % 2) * 0.034;
    const z = i < 2 ? -0.035 : 0.035;
    out.push(paint(cylY(0.007, 0.2, x, 0.11, z, 8), c), paint(new THREE.ConeGeometry(0.007, 0.018, 8).translate(x, 0.219, z), COL.woodLight));
  });
  out.push(paint(box(0.075, 0.17, 0.02, 0.045, 0.092, -0.03), COL.plum), paint(box(0.07, 0.15, 0.018, 0.04, 0.082, 0), COL.navy), paint(box(0.075, 0.16, 0.016, 0.05, 0.087, 0.03), COL.orange));
  return join(out);
}
/** 새로 만든 종이 묶음 */
export const paperG = (): THREE.BufferGeometry => join(Array.from({ length: 6 }, (_, i) => paint(box(0.2, 0.012, 0.15, (i % 2) * 0.006, 0.007 + i * 0.014, (i % 3) * 0.004), i % 2 ? COL.white : COL.cream)));

// ───────── 종량제 봉투 ─────────

/** 쓰레기 봉투(묶은 모습) */
export const tiedBagG = (color = 0xdfe8c8): THREE.BufferGeometry =>
  join([paint(lathe([[0, 0], [0.09, 0.004], [0.12, 0.05], [0.12, 0.13], [0.08, 0.19], [0.022, 0.215], [0.018, 0.228], [0.045, 0.262], [0.03, 0.262], [0.004, 0.232]], 14), color), paint(new THREE.TorusGeometry(0.021, 0.006, 8, 20).rotateX(Math.PI / 2).translate(0, 0.222, 0), COL.olive)]);
