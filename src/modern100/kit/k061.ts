// 061 로봇의 나란한 집게 — 구동 식(시각만의 닫힌 식, T = 14 초)과 톱니 막대 윤곽.
// 설계표 docs/modern100-sheets/061.md · 좌표는 grip 로컬, 열린 자세(q = 0). 기어 20개·모듈 0.04 → 피치 반지름 0.40.
import { rackEdge113 } from '../../mm507/kit/k113';
import type { V2 } from '../../models/parts/geom';

export const T = 14; // 되풀이 주기(초)
export const Q_MAX = 0.36; // 손가락 하나가 안쪽으로 가는 최대 거리
export const RP = 0.40; // 기어 피치 반지름 = 막대 잇수 반지름. 막대 이동 = RP × |phi|
export const LIFT = 0.40; // 집게가 오르내리는 높이

/** 매끈한 단계 함수 S(x) = x²(3 − 2x), x 를 0~1 로 자른다 */
export const sm = (x: number): number => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

export interface State {
  c: number; // 주기 안의 시각(0~14)
  q: number; // 손가락 하나가 안쪽으로 간 거리. 위 막대 +q, 아래 막대 −q
  phi: number; // 기어의 각 = −q/RP (모일 때 시계 방향)
  h: number; // 집게가 올라간 거리(grip 의 세계 y = 1.88 + h)
  g: number; // 누르는 세기(그림용)
  bx: number; // 상자 가운데의 x(세계). 오른쪽 손가락이 닿은 다음에만 움직인다
  by: number; // 상자가 올라간 거리(세계). 4.6 ≤ c ≤ 9.0 에만 h
}

/** 시각 t(초)의 모든 값을 out 에 채운다(매 프레임 새 객체를 만들지 않는다) */
export function stateAt(t: number, out: State): State {
  const c = ((t % T) + T) % T;
  out.c = c;
  out.q = Q_MAX * (sm((c - 1.8) / 2.2) - sm((c - 9.8) / 1.6));
  out.phi = -out.q / RP;
  out.h = LIFT * (1 - sm((c - 0.2) / 1.4) + sm((c - 4.6) / 1.4) - sm((c - 7.4) / 1.6) + sm((c - 11.4) / 1.2));
  out.g = sm((c - 4.0) / 0.4) - sm((c - 9.2) / 0.4);
  out.bx = c < 4 ? Math.min(0.14, Q_MAX - out.q) : c < 12.8 ? 0 : 0.14 * sm((c - 12.8) / 0.9);
  out.by = c >= 4.6 && c <= 9.0 ? out.h : 0;
  return out;
}

// ───────────── 조작(학생이 직접 집게·팔 높이를 움직일 때, 2026-12-02) ─────────────
// 같은 구동 원리(기어 φ = −q/RP, 두 막대 ±q)를 쓰고 q·h 만 학생 값으로 정한다. 상자의 x·높이·잡힘은 아래 settle 이 정한다.
export const H_MAX = LIFT; // 팔이 올라간 거리의 최대(= 자동 장면의 맨 위)
export const Q_FACE = Q_MAX; // 가운데 놓인 상자(폭 0.76)에 두 고무판 안쪽 면이 동시에 닿는 q
export const SQ_MAX = 0.01; // 고무판이 한쪽에서 눌릴 수 있는 최대 길이(고무판 두께 0.04 의 1/4)
export const Q_END = Q_FACE + SQ_MAX; // 손가락이 갈 수 있는 끝(꾹 눌렀을 때)
export const U_HOLD = 0.5; // 누르는 정도 u(0~1)가 이 값 이상이면 마찰이 무게 이상(최대 마찰 = 무게 × u/0.5)
export const BOX_HW = 0.38; // 상자 반 폭
export const G_FALL = 6; // 놓친 상자가 떨어지는 가속도(모형 값)
export const BLEND = 0.8; // 조작에서 자동으로 돌아올 때 이어 붙이는 시간(초)
const EPS = 0.001;
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/** 집게 오므린 정도 0~100% → q. 0~90% 는 손가락이 0~0.36 을 가고(90% = 가운데 상자의 폭), 90~100% 는 고무판을 더 누르는 구간(0.36~0.37) */
export const qOfPct = (p: number): number => {
  const x = clamp(p, 0, 100);
  return x <= 90 ? (Q_FACE * x) / 90 : Q_FACE + (SQ_MAX * (x - 90)) / 10;
};
/** 높이 올린 정도 0~100% → 집게가 올라간 거리 h */
export const hOfPct = (p: number): number => (H_MAX * clamp(p, 0, 100)) / 100;
/** 고무판(세계 y 0.32+h ~ 0.73+h)과 상자(0.18+by ~ 0.72+by)가 높이로 겹친 길이 */
export const yOverlap = (h: number, by: number): number => Math.min(0.73 + h, 0.72 + by) - Math.max(0.32 + h, 0.18 + by);

export interface Man {
  qr: number; // 손가락이 가려는 q (조작 값)
  hq: number; // 팔이 가려는 h
  q: number; // 그려지는 q
  h: number; // 그려지는 h (손가락이 상자 윗면에 걸리면 hq 보다 높다)
  bx: number;
  by: number;
  vy: number; // 떨어지는 빠르기
  held: boolean; // 마찰이 상자를 들고 있다
  off: number; // 잡을 때의 by − h (들고 있는 동안 by = h + off)
  eng: boolean; // 고무판이 상자와 높이가 겹침
  cr: boolean;
  cl: boolean; // 오른쪽·왼쪽 고무판이 상자 면에 닿음
  comp: number; // 한쪽 고무판이 눌린 길이
  u: number; // 누르는 정도 0~1
  hBlock: boolean; // 손가락이 상자 윗면에 걸려 팔이 더 내려가지 못함
  qBlock: boolean; // 손가락 끝이 상자 옆에 걸려 더 오므려지지 않음
}

export function newMan(): Man {
  return { qr: 0, hq: H_MAX, q: 0, h: H_MAX, bx: 0.14, by: 0, vy: 0, held: false, off: 0, eng: false, cr: false, cl: false, comp: 0, u: 0, hBlock: false, qBlock: false };
}

/** 시간이 d 초 흘렀을 때 들고 있지 않은 상자가 떨어진다(순간이동 없음) */
export function fall(m: Man, d: number): void {
  if (m.held || m.by <= 0) return;
  m.vy += G_FALL * d;
  m.by -= m.vy * d;
  if (m.by <= 0) {
    m.by = 0;
    m.vy = 0;
  }
}

/** qr·hq 로부터 q·h·상자의 자리·잡힘을 정한다(손가락은 상자를 뚫지 않는다) */
export function settle(m: Man): void {
  const prevEng = yOverlap(m.h, m.by) > EPS; // 지금까지 고무판이 상자 옆에 있었나(아니면 상자 위쪽에 있다)
  let q = Math.min(Math.max(m.qr, 0), Q_END);
  let h = clamp(m.hq, 0, H_MAX);
  m.hBlock = false;
  m.qBlock = false;
  if (!m.held && !prevEng) {
    // 상자 위쪽에 있는 손가락: 고무판 면이 상자 폭 안에 들어와 있으면 상자 윗면 아래로는 내려가지 못한다
    if (q > Q_FACE - Math.abs(m.bx) + 1e-6) {
      const hm = 0.4 + m.by;
      if (hm <= H_MAX + 1e-9 && h < hm) {
        h = hm;
        m.hBlock = true;
      }
    }
    // 손가락 끝(고무판보다 0.04 낮음)이 상자 윗면보다 낮으면 손가락 몸체가 상자 옆면에 닿는 곳(안쪽 면 = 고무판 + 0.04)에서 멈춘다
    if (0.28 + h < 0.72 + m.by - EPS) {
      const qm = 0.4 - Math.abs(m.bx);
      if (q > qm) {
        q = qm;
        m.qBlock = true;
      }
    }
  }
  m.q = q;
  m.h = h;
  if (m.held) {
    m.by = h + m.off;
    if (m.by <= 0) {
      m.by = 0;
      m.off = -h;
      m.vy = 0;
    }
  }
  m.eng = yOverlap(h, m.by) > EPS;
  m.comp = 0;
  m.cr = false;
  m.cl = false;
  m.u = 0;
  if (m.eng) {
    if (q <= Q_FACE) m.bx = clamp(m.bx, q - Q_FACE, Q_FACE - q); // 먼저 닿은 손가락이 상자를 민다
    else {
      m.bx = 0;
      m.comp = q - Q_FACE;
    }
    m.cr = m.bx >= Q_FACE - q - 1e-9;
    m.cl = m.bx <= q - Q_FACE + 1e-9;
    m.u = Math.min(1, m.comp / SQ_MAX);
  }
  const ok = m.eng && m.cr && m.cl && m.u >= U_HOLD - 1e-9;
  if (m.held && !ok) {
    m.held = false;
    m.vy = 0;
  } else if (!m.held && ok && m.by <= EPS) {
    m.held = true;
    m.off = m.by - h;
  }
}

/** 톱니 막대 윤곽(반시계). 507의 rackEdge113(7, 0.04, −5피치): 피치선 y 0, 이는 −y, 등은 y 0.05~0.17.
 *  위 막대는 이 모양을 y +0.40 에 두고, 아래 막대는 y +0.40 으로 옮긴 뒤 원점 둘레로 z축 180° 돌린다
 *  (좌우·위아래가 함께 뒤집힌다 — 음수 scale 은 쓰지 않는다). */
export function rackOutline(): V2[] {
  const edge = rackEdge113(7, 0.04, -5 * Math.PI * 0.04);
  return [[-1.26, 0.05], ...edge, [0.25, 0.05], [0.25, 0.17], [-1.26, 0.17]];
}
