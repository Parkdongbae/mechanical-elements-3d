// 109 실리콘 총 — 식(three 없음). 설계표 docs/modern100-sheets/109.md
// 좌표: 막대 축 y 1.18, z 0, 앞(노즐 쪽)이 −x. 판의 기울기 a·방아쇠 각 g 는 라디안.
// 자동 움직임은 시각 c 만의 닫힌 식(T = 12 초). 조작 때는 모델이 같은 판 식(pullAt·releaseFrom)을 쓴다.
export const DEG = Math.PI / 180;
export type V2 = [number, number];

export const T = 12;
/** 걸리는 각(판이 막대를 무는 기울기) */
export const AB = 5.107 * DEG;
/** 방아쇠 각: 판이 다 기울 때 */
export const GA = 13.185 * DEG;
/** 방아쇠 각: 다 당김(판이 0.03 나아감) */
export const GB = 25.762 * DEG;
/** 한 번 당길 때 막대가 나아가는 길이 */
export const STEP = 0.03;
/** 모형이 받는 막대의 최대 나아감(세 번) */
export const SMAX = 0.09;
/** 통 안 반지름 ÷ 줄 반지름 의 제곱 */
export const GAIN = 9.818;
/** 실리콘 줄의 최대 길이 */
export const BEAD_MAX = 0.8836;
/** 방아쇠 코 팔 길이(축 → 코 중심) */
export const NOSE_ARM = 0.15;
/** 방아쇠 각 / 다 당긴 각 — 판이 기울기를 마치는 자리(0.5118) */
export const U_BITE = GA / GB;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v: number): number => clamp(v, 0, 1);
/** 0~1 로 잘라 x²(3 − 2x) */
export const S = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

export interface Posture {
  /** 방아쇠 각 */
  g: number;
  /** 밀기 판 기울기 */
  a: number;
  /** 밀기 판이 앞으로 나간 길이 */
  d: number;
}

/** 당기는 동안의 자세: 방아쇠 위치 u(0~1) → g, a, d */
export function pullAt(u: number): Posture {
  const g = GB * clamp01(u);
  return { g, a: AB * Math.min(1, g / GA), d: STEP * clamp01((g - GA) / (GB - GA)) };
}

/** 판이 곧게 서고 d 만큼 나가 있을 때 코가 판 뒷면에 닿는 방아쇠 각(d = 0.03 이면 11.537°) */
export const gUpright = (d: number): number => Math.asin(clamp01(d / NOSE_ARM));

/**
 * 놓는 동안의 자세. r = 0~1 (0 은 놓기 시작, 1 은 다 놓음), p0 는 놓기 시작할 때의 자세.
 * r < 0.4: 판이 먼저 곧게 서서 막대를 놓는다(d 는 그대로). r ≥ 0.4: 곧은 판이 막대를 따라 미끄러져 돌아간다.
 */
export function releaseFrom(r: number, p0: Posture): Posture {
  const gR = gUpright(p0.d);
  if (r < 0.4) {
    const q = S(r / 0.4);
    return { g: p0.g + (gR - p0.g) * q, a: p0.a * (1 - q), d: p0.d };
  }
  const q = S((r - 0.4) / 0.6);
  return { g: gR * (1 - q), a: 0, d: p0.d * (1 - q) };
}

// ───────────── 자동(시각 c 만의 식) ─────────────
export const cycle = (t: number): number => ((t % T) + T) % T;
/** 세 번 짜기가 시작하는 시각 tk = 1.0 + 1.6k */
export const PULL_T = [1.0, 2.6, 4.2] as const;

export interface AutoTrig extends Posture {
  /** 당기는 구간인가 */
  pulling: boolean;
}

export function autoTrig(c: number): AutoTrig {
  for (const tk of PULL_T) {
    if (c >= tk && c < tk + 0.8) {
      const p = pullAt(S((c - tk) / 0.8));
      return { ...p, pulling: true };
    }
    if (c >= tk + 0.8 && c < tk + 1.4) {
      const p = releaseFrom((c - tk - 0.8) / 0.6, { g: GB, a: AB, d: STEP });
      return { ...p, pulling: false };
    }
  }
  return { g: 0, a: 0, d: 0, pulling: false };
}

/** 막대가 나아간 길이 s */
export function sAt(c: number): number {
  if (c < 6.6) {
    let s = 0;
    for (const tk of PULL_T) s += STEP * clamp01((S((c - tk) / 0.8) - U_BITE) / (1 - U_BITE));
    return s;
  }
  if (c < 7.6) return SMAX * (1 - S((c - 6.6) / 1.0));
  return 0;
}

/** 통 속 마개가 나아간 길이 sp */
export function spAt(c: number): number {
  if (c < 6.6) return sAt(c);
  if (c < 10.0) return SMAX;
  return SMAX * (1 - S((c - 10.0) / 0.5));
}

/** 멈춤 판 기울기(평소 AB, 엄지가 누르면 0) */
export function aLAt(c: number): number {
  if (c >= 6.2 && c < 6.6) return AB * (1 - S((c - 6.2) / 0.4));
  if (c >= 6.6 && c < 7.6) return 0;
  if (c >= 7.6 && c < 8.0) return AB * S((c - 7.6) / 0.4);
  return AB;
}

/** 실리콘 줄 불투명도 */
export function alphaAt(c: number): number {
  return c >= 9.5 && c < 10.5 ? 1 - S((c - 9.5) / 0.5) : 1;
}

/** 막대가 지금 앞으로 가는 중인가(길이가 느는 중) */
export const rodGoing = (c: number): boolean => sAt(c) - sAt(c - 0.05) > 1e-5;

export const lineLen = (sp: number): number => GAIN * sp;

/**
 * 밀기 판이 위 뒤 모서리 둘레로 a 만큼 기울면 구멍 중심(모서리에서 x −0.015, y −0.20)이 0.015·sin a + 0.20·(1 − cos a) 만큼 올라간다(a = AB 에서 0.0021, 틈 0.0015 보다 크다).
 * 판의 위 모서리는 멈춤 블록 앞면에 얹혀 미끄러질 수 있으므로, 그만큼 판을 내려 구멍 중심을 막대 축에 둔다(그래야 두 물린 곳이 막대 윗면·아랫면에 꼭 닿는다).
 */
export const plateDrop = (a: number): number => 0.015 * Math.sin(a) + 0.2 * (1 - Math.cos(a));

/** 자동 움직임에서 지금 하는 일(화면 「지금」 칸) */
export function autoPhase(c: number): string {
  for (const tk of PULL_T) {
    if (c >= tk && c < tk + 0.8) return autoTrig(c).a < 0.99 * AB ? '방아쇠를 당기는 중(판이 기울어요)' : '방아쇠를 당기는 중(판이 막대를 물고 밀어요)';
    if (c >= tk + 0.8 && c < tk + 1.4) return '방아쇠를 놓는 중(판만 돌아가요)';
  }
  if (c < 1.0) return '쉼';
  if (c < 6.2) return '세 번 짰어요';
  if (c < 6.6) return '엄지로 풀림 판을 눌러 멈춤 판을 풀어요';
  if (c < 7.6) return '고리를 당겨 막대를 뒤로 빼요';
  if (c < 9.5) return '막대를 다 뺐어요(통 속 마개는 그 자리에 남아요)';
  if (c < 10.5) return '되풀이를 위해 새 통으로 바꾸는 장면(실리콘 줄과 마개가 처음으로 돌아가요)';
  return '쉼';
}

// ───────────── 용수철 앞 끝(뒤 끝은 몸통 앞벽 x 0.44 · 받침 x 0.86 에 붙어 있다) ─────────────
/** 밀기 용수철이 밀기 판 앞면에 닿는 x */
export const xDrive = (d: number, a: number): number => 0.72 - d - 0.03 * Math.cos(a) - 0.2 * Math.sin(a);
/** 멈춤 용수철이 멈춤 판 앞면에 닿는 x */
export const xLock = (aL: number): number => 0.955 + 0.35 * Math.sin(aL) - 0.03 * Math.cos(aL);

/** 방아쇠 축 */
export const PIV: V2 = [0.745, 0.85];
/** 방아쇠가 g 만큼 돌았을 때, 축에서 (lx, ly) 만큼 떨어진 점의 세계 (x, y) */
export function trigPoint(g: number, lx: number, ly: number): V2 {
  return [PIV[0] + lx * Math.cos(g) - ly * Math.sin(g), PIV[1] + lx * Math.sin(g) + ly * Math.cos(g)];
}

// ───────────── 실리콘 줄의 길(l = 노즐 끝에서 잰 길이) ─────────────
export function beadPoint(l: number): V2 {
  if (l < 0.2356) {
    const f = l / 0.15;
    return [-1.92 - 0.15 * Math.sin(f), 1.03 + 0.15 * Math.cos(f)];
  }
  if (l < 0.3156) return [-2.07, 1.03 - (l - 0.2356)];
  if (l < 0.5512) {
    const f = (l - 0.3156) / 0.15;
    return [-2.22 + 0.15 * Math.cos(f), 0.95 - 0.15 * Math.sin(f)];
  }
  return [-2.22 - (l - 0.5512), 0.8];
}
