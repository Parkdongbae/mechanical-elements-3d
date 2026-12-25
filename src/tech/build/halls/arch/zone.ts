// 아치와 돔의 관 구역 공통 꼴 — 주인(index·room·common·data·a/·stack/)과 구역 작업자(b/·c/·d/)가 같은 모양을 쓴다.
// 방: 폭(x) 60 m × 깊이(z) 26 m, 벽 높이 9 m(안쪽에 둥근 볼트 천장 — 벽 쪽 5.0 m 에서 솟아 가운데 8.8 m), 가운데 [0,0].
// 북쪽 = −z 벽, 남쪽 = +z 벽. 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다.
// 문: 앞 관(흙과 돌의 관) 문 = 서쪽 벽 가운데, 다음 관(나무 집의 관) 문 = 동쪽 벽 가운데. 그 관이 아직 닫혀 있으면 문은 박물관 로비로 간다.
// 겉모습: 사암 마름돌로 쌓은 벽, 둥근 볼트 천장과 띠 아치(천장 묶음 'arch:ceiling'), 첫째·둘째 구역 경계를 가로지르는 큰 돌 아치(걸어서 지나감),
//         바닥은 사암 판석, 돌 깎는 작업대·나무 홍예틀·쌓아 둔 쐐기 꼴 돌 소품.
// 구역(서 → 동, docs/tech-text/build/arch.md 1절, 판정 「구역 띠는 연도 없이 주제 띠」) — 화면의 구역 이름에는 영문자를 쓰지 않는다(첫째·둘째 … 구역):
//   들어가는 곳                 x −30 ~ −26  (주인: 입구 패널·관람 순서 지도)
//   A 돌 보 다음의 걸치기        x −26 ~ −12  (주인 a/)
//   B 아치를 쌓고 받쳐요         x −12 ~ 6    (★ 아치 쌓기 마당은 주인 stack/, 나머지는 작업자 b/) — x = −12 에 큰 돌 아치
//   C 로마의 물길·콘크리트·돔     x 6 ~ 18     (작업자 c/)
//   D 우리 땅의 홍예와 견줌       x 18 ~ 30    (작업자 d/, 견줌·퀴즈 포함)
// 모든 구역이 지킬 빈자리(주인이 쓴다):
//   - 가운데 통로 z −2.4 ~ 2.4(판석 길·「그래서 → 다음」 화살표) — 물체·충돌을 두지 않는다.
//   - 띠 자리: 경계 x ± 0.7. 구역 입구 패널 자리: 경계 x + 0.8 ~ 경계 x + 1.6, z 9.0 ~ 11.8(남쪽, 서쪽을 보는 판).
//   - 큰 돌 아치의 두 기둥: x −12.7 ~ −11.3, |z| 9.5 ~ 13.
//   - 벽에서 1.0 m 안쪽(|z| > 12.0)과 문 앞(|x| > 28.4 이고 |z| < 3): 벽·벽 기둥·벽 패널·소품(주인).
//   - 천장 y 5.0 위(볼트·띠 아치), 벽 기둥(북·남 벽 x = −27, −21, −15, −9, −3, 3, 9, 15, 21, 27, 벽에서 0.5 m — 띠 아치가 내려앉는 자리).
//   - ★ 아치 쌓기 마당(북쪽 벽 앞) x −9.4 ~ −2.6, z −12.6 ~ −8.0. 앞(z −8.0 ~ −5.6)은 들어가는 자리.
//   - 이미 놓인 소품(README.md 표).

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 60;
export const ROOM_D = 26;
export const ROOM_H = 9.0;
/** 볼트 천장이 벽에서 솟는 높이와 가운데 꼭대기 높이 */
export const VAULT_SPRING = 5.0;
export const VAULT_CROWN = 8.8;
/** 구역 경계(x) */
export const X_START = -30;
export const X_A = -26;
export const X_B = -12;
export const X_C = 6;
export const X_D = 18;
export const X_END = 30;
/** 가운데 통로 반폭(z) */
export const AISLE = 2.4;
/** 큰 돌 아치 자리(x)와 기둥 안쪽 면(|z|) */
export const BIG_ARCH_X = X_B;
export const BIG_ARCH_PIER = 9.5;
/** ★ 아치 쌓기 마당 가운데 x 와 앞 가장자리 z, 폭 */
export const YARD_X = -6.0;
export const YARD_FRONT = -8.0;
export const YARD_W = 6.8;
/** 들어서는 자리(서쪽 문 앞, 동쪽을 봄) */
export const SPAWN: [number, number] = [-28.2, 0];

export type ZoneKey = 'A' | 'B' | 'C' | 'D';

export type StationId =
  | 'arch-why'
  | 'arch-vs-beam'
  | 'arch-chain'
  | 'arch-build'
  | 'arch-thrust'
  | 'arch-buttress'
  | 'arch-aqueduct'
  | 'arch-concrete'
  | 'arch-dome'
  | 'arch-korea-bridge'
  | 'arch-icehouse'
  | 'arch-cheomseongdae'
  | 'arch-compare'
  | 'arch-quiz';

export interface Slot {
  id: StationId;
  /** 전시물(받침) 가운데 [x, z] */
  pos: [number, number];
  /** 전시물·받침·소품이 차지해도 되는 반지름(m) — 이웃·통로와 겹치지 않는 크기 */
  r: number;
  /** 전시물 앞면이 보는 방향(rad, 0 = +z 남쪽을 봄 = 북쪽 줄, π = −z 북쪽을 봄 = 남쪽 줄) */
  yaw: number;
  zone: ZoneKey;
  /** 만드는 사람(main = 주인, worker = 구역 작업자) */
  owner: 'main' | 'worker';
  /** 받침 꼴(껍데기 전시대가 쓰는 받침 — 작업자는 바꿔도 된다) */
  plinth: 'round' | 'box' | 'wall';
}

const N = 0; // 북쪽 줄 → 남쪽(통로)을 봄
const S = Math.PI; // 남쪽 줄 → 북쪽(통로)을 봄

/** 전시대 14개의 자리(서 → 동, arch.md 2절 표 순서). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<StationId, Slot> = {
  // A 돌 보 다음의 걸치기(주인)
  'arch-why': { id: 'arch-why', pos: [-22.2, -7.4], r: 2.1, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  'arch-vs-beam': { id: 'arch-vs-beam', pos: [-19.0, 7.4], r: 2.3, yaw: S, zone: 'A', owner: 'main', plinth: 'box' },
  'arch-chain': { id: 'arch-chain', pos: [-16.4, -7.4], r: 2.0, yaw: N, zone: 'A', owner: 'main', plinth: 'box' },
  // B 아치를 쌓고 받쳐요 — ★ 아치 쌓기 마당(주인, 북쪽 벽 앞, 앞 가장자리 z −8.0). pos = 들어가는 자리
  'arch-build': { id: 'arch-build', pos: [YARD_X, -6.6], r: 3.4, yaw: N, zone: 'B', owner: 'main', plinth: 'wall' },
  'arch-thrust': { id: 'arch-thrust', pos: [-5.6, 7.4], r: 2.3, yaw: S, zone: 'B', owner: 'worker', plinth: 'box' },
  'arch-buttress': { id: 'arch-buttress', pos: [1.6, -7.4], r: 2.2, yaw: N, zone: 'B', owner: 'worker', plinth: 'box' },
  // C 로마의 물길·콘크리트·돔(작업자 c/)
  'arch-aqueduct': { id: 'arch-aqueduct', pos: [9.2, -7.4], r: 2.3, yaw: N, zone: 'C', owner: 'worker', plinth: 'box' },
  'arch-concrete': { id: 'arch-concrete', pos: [11.8, 7.4], r: 2.1, yaw: S, zone: 'C', owner: 'worker', plinth: 'round' },
  'arch-dome': { id: 'arch-dome', pos: [14.8, -7.4], r: 2.2, yaw: N, zone: 'C', owner: 'worker', plinth: 'round' },
  // D 우리 땅의 홍예와 견줌(작업자 d/)
  'arch-korea-bridge': { id: 'arch-korea-bridge', pos: [21.0, -7.4], r: 2.3, yaw: N, zone: 'D', owner: 'worker', plinth: 'box' },
  'arch-icehouse': { id: 'arch-icehouse', pos: [21.6, 7.4], r: 2.3, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'arch-cheomseongdae': { id: 'arch-cheomseongdae', pos: [24.8, -7.4], r: 1.8, yaw: N, zone: 'D', owner: 'worker', plinth: 'round' },
  'arch-compare': { id: 'arch-compare', pos: [25.8, 7.6], r: 2.0, yaw: S, zone: 'D', owner: 'worker', plinth: 'box' },
  'arch-quiz': { id: 'arch-quiz', pos: [28.0, -7.2], r: 1.3, yaw: N, zone: 'D', owner: 'worker', plinth: 'round' }
};

/** 전시대 수(registry 의 arch stations 와 같아야 한다) */
export const STATION_COUNT = 14;

/** 구역마다 쓸 수 있는 x 범위(띠 자리 뺌) */
export const ZONE_X: Record<ZoneKey, [number, number]> = {
  A: [X_A + 0.7, X_B - 0.7],
  B: [X_B + 0.7, X_C - 0.7],
  C: [X_C + 0.7, X_D - 0.7],
  D: [X_D + 0.7, X_END - 1.6]
};

export function slotsOf(z: ZoneKey): Slot[] {
  return Object.values(SLOTS).filter((s) => s.zone === z);
}
