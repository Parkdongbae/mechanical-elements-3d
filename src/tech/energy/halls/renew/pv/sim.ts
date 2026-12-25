// ★ 태양 전지판 맞추기의 셈 — 해 자리(서울 기준 대략: 위도 37.5°, 적위 여름 +23.4°·봄가을 0°·겨울 −23.4°, 한낮 12시), 판이 받는 빛의 몫, 하루 합.
// 장면 축: 남 = −x, 동 = +z(보는 쪽), 북 = +x, 서 = −z, 위 = +y.
// 날씨·그늘·먼지 배수는 체험용 숫자(화면에 그렇게 적는다). 하루 합은 6~18시 한 시간마다 더한다.

export type V3 = [number, number, number];
const RAD = Math.PI / 180;
const LAT = 37.5 * RAD;
/** 계절: 0 여름 · 1 봄가을 · 2 겨울 */
const DECL = [23.4, 0, -23.4];

export const WEATHER = [1, 0.6, 0.2];
export const SHADE = 0.35;
export const DUST = 0.7;
/** 하루 목표(가장 많이 만들 때의 몫) */
export const GOAL = 0.95;
/** 1단계: 이만큼 곧게 받으면 된다 */
export const STRAIGHT = 0.985;

export function sunDir(season: number, hour: number): V3 {
  const d = DECL[season]! * RAD;
  const H = (hour - 12) * 15 * RAD;
  const east = -Math.cos(d) * Math.sin(H);
  const north = Math.sin(d) * Math.cos(LAT) - Math.cos(d) * Math.cos(H) * Math.sin(LAT);
  const up = Math.sin(d) * Math.sin(LAT) + Math.cos(d) * Math.cos(LAT) * Math.cos(H);
  return [north, up, east];
}

/** 판의 앞면이 보는 쪽(dir: 0 남 · 1 동 · 2 북 · 3 서) */
export function normalOf(tilt: number, dir: number): V3 {
  const b = tilt * RAD;
  const a = dir * 90 * RAD;
  return [-Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)];
}

/** 판이 받는 빛의 몫 0~1(해가 땅 아래면 0) */
export function facing(sun: V3, tilt: number, dir: number): number {
  if (sun[1] <= 0.01) return 0;
  const n = normalOf(tilt, dir);
  return Math.max(0, sun[0] * n[0] + sun[1] * n[1] + sun[2] * n[2]);
}

export const HOURS = Array.from({ length: 13 }, (_, i) => 6 + i);

export const dayRows = (season: number, tilt: number, dir: number): number[] => HOURS.map((h) => facing(sunDir(season, h), tilt, dir));
const sum = (a: number[]): number => a.reduce((p, q) => p + q, 0);

/** 계절마다 남쪽을 볼 때 하루 합이 가장 큰 기울기와 그 합 */
export const BEST = [0, 1, 2].map((s) => {
  let tilt = 0;
  let total = 0;
  for (let t = 0; t <= 90; t += 5) {
    const v = sum(dayRows(s, t, 0));
    if (v > total) {
      total = v;
      tilt = t;
    }
  }
  return { tilt, total };
});

export const dayShare = (season: number, tilt: number, dir: number): number => sum(dayRows(season, tilt, dir)) / BEST[season]!.total;
