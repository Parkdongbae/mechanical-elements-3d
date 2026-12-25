// 전기를 다루기까지의 관 자리 표 — 방 크기, 구역 경계, 전시대 10개 + 퀴즈의 자리(SLOTS), 바닥 회로 길(LOOP).
// 방: 폭(x) 52 m × 깊이(z) 24 m, 높이 7 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 서쪽 벽 가운데 = 박물관 로비, 동쪽 벽 가운데 = 전자의 시대 관(아직 닫혀 있으면 부품 도감의 관).
// 구역(서 → 동):
//   들어가는 곳            x −26 ~ −21.5
//   A 모으고, 흘리고        x −21.5 ~ −12   a/  spark-static · spark-volta
//   B 전류의 힘            x −12 ~ 0       b/  spark-magnet · spark-ohm · spark-faraday
//   C 같은 짜임을 거꾸로     x 0 ~ 10        crank/ ★ spark-crank(북쪽 벽 앞 마당) · c/ spark-motor
//   D 켜고, 보내고          x 10 ~ 26       d/  spark-lamp · spark-ac · spark-korea · 퀴즈
// 지킬 빈자리: 가운데 통로 z −2.2 ~ 2.2, 띠 자리 경계 x ± 0.6, 구역 입구 패널 경계 x + 0.6 ~ 1.4 · z 8.4 ~ 11.2,
//   벽에서 0.9 m 안(벽·벽 패널·소품), 문 앞(|x| > 24.4 이고 |z| < 3), 바닥 회로 길의 전지(서북)와 전등(동남).

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 52;
export const ROOM_D = 24;
export const ROOM_H = 7.0;
export const X_START = -26;
export const X_A = -21.5;
export const X_B = -12;
export const X_C = 0;
export const X_D = 10;
export const X_END = 26;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.2;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-24.2, 0];
/** ★ 마당 가운데 x, 앞 가장자리 z, 폭 */
export const YARD_X = 4.8;
export const YARD_FRONT = -7.4;
export const YARD_W = 6.4;

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'spark-static'
  | 'spark-volta'
  | 'spark-magnet'
  | 'spark-ohm'
  | 'spark-faraday'
  | 'spark-crank'
  | 'spark-motor'
  | 'spark-lamp'
  | 'spark-ac'
  | 'spark-korea';

export interface Slot {
  id: StationId;
  /** 받침 가운데 [x, z] */
  pos: [number, number];
  /** 받침 반 너비·반 깊이(m) */
  hw: number;
  hd: number;
  /** 전시물 앞면이 보는 방향(0 = 북쪽 줄 → 남쪽 통로를 봄, π = 남쪽 줄 → 북쪽을 봄) */
  yaw: number;
  zone: ZoneKey;
}

const N = 0;
const S = Math.PI;

export const SLOTS: Record<StationId, Slot> = {
  'spark-static': { id: 'spark-static', pos: [-18.4, -6.8], hw: 1.4, hd: 0.8, yaw: N, zone: 'A' },
  'spark-volta': { id: 'spark-volta', pos: [-15.4, 6.8], hw: 1.4, hd: 0.8, yaw: S, zone: 'A' },
  'spark-magnet': { id: 'spark-magnet', pos: [-9.4, -6.8], hw: 1.4, hd: 0.8, yaw: N, zone: 'B' },
  'spark-ohm': { id: 'spark-ohm', pos: [-6.2, 6.8], hw: 1.4, hd: 0.8, yaw: S, zone: 'B' },
  'spark-faraday': { id: 'spark-faraday', pos: [-3.2, -6.8], hw: 1.45, hd: 0.8, yaw: N, zone: 'B' },
  // ★ 마당 앞 들어가는 자리
  'spark-crank': { id: 'spark-crank', pos: [YARD_X, -6.0], hw: 0, hd: 0, yaw: N, zone: 'C' },
  'spark-motor': { id: 'spark-motor', pos: [5.2, 6.8], hw: 1.6, hd: 0.8, yaw: S, zone: 'C' },
  'spark-lamp': { id: 'spark-lamp', pos: [13.2, -6.8], hw: 1.45, hd: 0.8, yaw: N, zone: 'D' },
  'spark-ac': { id: 'spark-ac', pos: [16.2, 6.8], hw: 1.6, hd: 0.8, yaw: S, zone: 'D' },
  'spark-korea': { id: 'spark-korea', pos: [19.0, -6.8], hw: 1.6, hd: 0.8, yaw: N, zone: 'D' }
};

/** 퀴즈 자리(전시대 수에 넣지 않는다) */
export const QUIZ_POS: [number, number] = [22.8, -5.6];

/** 전시대 수(registry 의 spark stations 와 같아야 한다) */
export const STATION_COUNT = 10;

export function slotsOf(z: ZoneKey): Slot[] {
  return Object.values(SLOTS).filter((s) => s.zone === z);
}

/** 바닥 회로 길의 전지(서북)와 전등(동남) 자리 */
export const BATTERY_AT: [number, number] = [-20.6, -3.3];
export const LAMP_AT: [number, number] = [21.6, 2.8];

/**
 * 바닥의 구리 길(닫힌 고리, 평면 [x, z] 차례): 전지(+)에서 나와 북쪽 줄 전시대 앞을 지나 동쪽에서 통로를 건너고,
 * 전등을 켠 뒤 남쪽 줄 전시대 앞을 지나 전지(−)로 되돌아온다. 전시대 앞에서는 받침 쪽으로 한 걸음 들어갔다 나온다.
 */
export function loopPath(): [number, number][] {
  const p: [number, number][] = [];
  const line = 3.1;
  const inn = 5.0;
  const row = (list: Slot[], sg: number, dir: number): void => {
    for (const s of list) {
      const w = 0.9;
      p.push([s.pos[0] - dir * w, sg * line], [s.pos[0] - dir * w, sg * inn], [s.pos[0] + dir * w, sg * inn], [s.pos[0] + dir * w, sg * line]);
    }
  };
  const all = Object.values(SLOTS);
  row(all.filter((s) => s.yaw === N).sort((a, b) => a.pos[0] - b.pos[0]), -1, 1);
  // 전지(+)에서 나오는 첫 마디: 전지 끝을 지나 조금 더 북쪽에서 꺾는다
  p[0] = [p[0]![0], -4.5];
  p.unshift([BATTERY_AT[0], -4.5]);
  p.push([LAMP_AT[0], -line], [LAMP_AT[0], line]);
  row(all.filter((s) => s.yaw === S).sort((a, b) => b.pos[0] - a.pos[0]), 1, -1);
  p.push([BATTERY_AT[0], line]);
  return p;
}
