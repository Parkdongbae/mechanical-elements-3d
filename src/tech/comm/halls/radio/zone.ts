// 전파관 구역 공통 꼴 — 주인과 구역 작업자(c/·d/)가 같은 모양을 쓴다(docs/tech-text/comm/radio.md 1·2절).
// 방: 폭(x) 60 m × 깊이(z) 26 m, 높이 7 m, 가운데 [0,0]. 북쪽 = −z 벽, 남쪽 = +z 벽. 서쪽에서 동쪽(+x)으로 시간이 흐른다.
// 문: 앞 관 문 = 서쪽 벽 가운데(들어서는 자리 [−28.4, 0], 동쪽을 봄), 다음 관(컴퓨터·인터넷관) 문 = 동쪽 벽 가운데.
// 구역(서 → 동, 화면에는 영문자를 쓰지 않는다 — 코드 안 이름만 A~D):
//   A 보이지 않는 물결   x −30 ~ −13   (주인: 보이지 않는 물결(맥스웰·파장과 주파수) · ★ 헤르츠의 불꽃)
//   B 선 없이 보내는 글  x −13 ~ 3     (주인: 무선 전신 기둥 묶음 넷 — 왜·누가 / 불꽃 송신기와 코히러 / 바다를 건너다 / 에스오에스)
//   C 소리를 싣다        x 3 ~ 18      (구역 C 작업자 c/: ★ 광석 라디오 · 변조 · 진공관과 방송 · 우리나라 첫 라디오 · 방송국마다 다른 번호)
//   D 그림을 싣다        x 18 ~ 30     (구역 D 작업자 d/: ★ 그림을 줄로 나누어 보내기 · 텔레비전 발달 · 우리나라 텔레비전 · 퀴즈)
// 바닥 띠(주인 room.ts): x = −26.4 「1864」, x = −13 「1896」(연도 띠), x = 3 「소리를 싣다」, x = 18 「그림을 싣다」(주제 띠 — 판정).
// 가운데 통로(z −2.2 ~ 2.2)는 비워 둔다 — 전시물은 아래 SLOTS 의 자리와 반지름 안에. 북쪽 줄(z < 0) 전시물은 남쪽(+z)을,
// 남쪽 줄(z > 0) 전시물은 북쪽(−z)을 본다(yaw). 방 벽·바닥·조명·띠·구역 입구 패널·입구·나가는 패널은 주인 몫.

export interface Zone {
  /** 이 구역이 단 본 전시대 수(extra 제외) */
  stations: number;
  update(dt: number, t: number): void;
  /** kit.root 밖에 만든 것(DOM·렌더 타깃 등)을 버린다. kit.root 아래 것은 키트가 버린다 */
  dispose(): void;
}

export const ROOM_W = 60;
export const ROOM_D = 26;
export const ROOM_H = 7;
/** 구역 경계(x) */
export const X_A0 = -30;
export const X_B = -13;
export const X_C = 3;
export const X_D = 18;
export const X_END = 30;
/** 바닥 띠 자리(x) */
export const X_1864 = -26.4;
export const X_1896 = X_B;
export const X_SOUND = X_C;
export const X_PICTURE = X_D;
/** 들어서는 자리(서쪽 문 앞)와 바라보는 방향(동쪽) */
export const SPAWN: [number, number] = [-28.4, 0];
export const SPAWN_YAW = Math.PI / 2;
/** 가운데 통로 반폭(m) — 이 안에는 아무것도 두지 않는다 */
export const AISLE = 2.2;

export interface Slot {
  /** 전시대 id */
  id: string;
  /** 전시물 가운데 [x, z] */
  pos: [number, number];
  /** 전시물이 차지해도 되는 반지름(m) — 이웃·통로와 겹치지 않는 크기 */
  r: number;
  /** 전시물 앞면이 보는 방향(rad, 0 = +z 남쪽을 봄, π = −z 북쪽을 봄) */
  yaw: number;
  /** 구역 */
  zone: 'A' | 'B' | 'C' | 'D';
  /** 만드는 사람 */
  owner: 'main' | 'c' | 'd';
}

const N = 0; // 북쪽 줄 → 남쪽을 봄
const S = Math.PI; // 남쪽 줄 → 북쪽을 봄

/** 전시대 15개의 자리(서 → 동, 지그재그). 구역 작업자는 자기 자리만 쓴다 */
export const SLOTS: Record<string, Slot> = {
  'radio-wave': { id: 'radio-wave', pos: [-23.2, -6.6], r: 2.0, yaw: N, zone: 'A', owner: 'main' },
  'radio-hertz': { id: 'radio-hertz', pos: [-18.6, 7.2], r: 3.2, yaw: S, zone: 'A', owner: 'main' },
  'radio-wt-why': { id: 'radio-wt-why', pos: [-9.8, -6.8], r: 2.0, yaw: N, zone: 'B', owner: 'main' },
  'radio-wt-build': { id: 'radio-wt-build', pos: [-6.4, 7.0], r: 2.3, yaw: S, zone: 'B', owner: 'main' },
  'radio-wt-first': { id: 'radio-wt-first', pos: [-3.0, -7.2], r: 2.4, yaw: N, zone: 'B', owner: 'main' },
  'radio-sos': { id: 'radio-sos', pos: [0.4, 7.0], r: 1.9, yaw: S, zone: 'B', owner: 'main' },
  'radio-crystal': { id: 'radio-crystal', pos: [6.8, -7.6], r: 2.8, yaw: N, zone: 'C', owner: 'c' },
  'radio-modulation': { id: 'radio-modulation', pos: [6.6, 7.0], r: 1.9, yaw: S, zone: 'C', owner: 'c' },
  'radio-tube': { id: 'radio-tube', pos: [11.6, -7.0], r: 1.8, yaw: N, zone: 'C', owner: 'c' },
  'radio-kr-radio': { id: 'radio-kr-radio', pos: [11.0, 7.0], r: 1.9, yaw: S, zone: 'C', owner: 'c' },
  'radio-bands': { id: 'radio-bands', pos: [15.6, -7.0], r: 1.8, yaw: N, zone: 'C', owner: 'c' },
  'radio-scan': { id: 'radio-scan', pos: [22.0, -7.6], r: 2.8, yaw: N, zone: 'D', owner: 'd' },
  'radio-tv-history': { id: 'radio-tv-history', pos: [20.8, 7.0], r: 1.9, yaw: S, zone: 'D', owner: 'd' },
  'radio-kr-tv': { id: 'radio-kr-tv', pos: [25.0, 7.0], r: 1.8, yaw: S, zone: 'D', owner: 'd' },
  'radio-quiz': { id: 'radio-quiz', pos: [27.0, -6.8], r: 1.4, yaw: N, zone: 'D', owner: 'd' }
};

/** 전시대 수(registry 의 radio stations 와 같아야 한다) */
export const STATION_COUNT = 15;
