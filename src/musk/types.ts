// 「일론 머스크 박물관」 공통 인터페이스 — 관 작업자는 이 파일의 형만 보고 관을 만든다(docs/musk-kit-guide.md).
// 좌표 단위: 1 = 1 m. 바닥은 y = 0, 방 평면 좌표 [x, z].

import type * as THREE from 'three';
import type { HallKit } from './kit/hallkit';
import type { ExpPanel } from './kit/ui';

export type HallId = 'lobby' | 'tesla' | 'spacex' | 'starlink' | 'optimus' | 'neuralink' | 'boring' | 'energy';

/** 관 하나. registry 의 로더가 `default` 로 돌려주는 함수가 새 Hall 을 만든다 */
export interface Hall {
  id: HallId;
  name: string;
  /** 주제색(0xRRGGBB) */
  color: number;
  /** 방·전시대·패널 배치. kit 이 만든 것은 나갈 때 kit 이 모두 치운다 */
  build(kit: HallKit): void;
  /** 매 프레임(걷는 중·체험 중 모두). dt 초, t 누적 초 */
  update(dt: number, t: number): void;
  /** kit 밖에서 직접 만든 자원(렌더 타깃, 따로 띄운 DOM 등)만 치운다 */
  dispose(): void;
}

/** 관 모듈의 기본 내보내기 형 */
export type HallFactory = () => Hall;

export interface QuizQuestion {
  q: string;
  choices: string[];
  /** 정답 choices 번호(0부터) */
  answer: number;
  /** 정답 뒤 한두 문장 풀이 */
  explain?: string;
}

/** 전시대 정의(kit.station 에 넘긴다) */
export interface Station {
  id: string;
  title: string;
  /** 방 평면 좌표 [x, z] — 받침 가운데 */
  pos: [number, number];
  /** 전시물. 받침 윗면(y = 받침 높이)에 놓인다. 받침이 없으면 바닥(y = 0) */
  object: THREE.Object3D;
  /** [E] 로 들어가는 체험. 없으면 기본 「설명 카드」 체험(desc 를 보여 줌) */
  experience?: Experience;
  /** 체험이 없을 때 설명 카드 글(여러 문단 가능) */
  desc?: string[];
  /** 퀴즈 전시대 — 있으면 [E] 가 퀴즈 창을 연다 */
  quiz?: QuizQuestion[];
  /** 받침 모양(기본 'round') */
  pedestal?: 'round' | 'square' | 'none';
  /** 받침 반지름(둥근) 또는 반 너비(네모), 기본 0.9 m */
  size?: number;
  /** 받침 높이, 기본 0.6 m */
  height?: number;
  /** 충돌 반지름(기본 size + 0.15). 0 이면 충돌 없음 */
  collide?: number;
  /** 말풍선이 뜨는 거리(기본 size + 1.6) */
  reach?: number;
  /** 말풍선 높이(바닥 기준, 기본 전시물 위쪽 자동) */
  bubbleY?: number;
  /** 전시물 위 조명(기본 true) */
  spot?: boolean;
  /** 체험 카메라 시점(없으면 전시물 크기에서 자동) */
  view?: { pos: [number, number, number]; target: [number, number, number] };
  /** true 면 진행 집계(본 전시 n / 전체)에서 뺀다 — 「준비 중」 안내 같은 것 */
  extra?: boolean;
  /** 말풍선 글(기본 「살펴보기」) */
  verb?: string;
}

/** 체험 — 걷기를 멈추고 카메라·조작 칸을 쓰는 동안의 동작 */
export interface Experience {
  enter(x: ExperienceCtx): void;
  update(dt: number, t: number): void;
  exit(): void;
}

export interface CameraView {
  pos: [number, number, number];
  target: [number, number, number];
}

export interface ExperienceCtx {
  kit: HallKit;
  station: Station;
  /** 조작 칸(제목·설명·슬라이더·단추·닫기). 화면 오른쪽(폰은 아래) */
  panel: ExpPanel;
  /** 카메라를 시점으로 옮긴다(dur 초, 기본 0.9). 옮긴 뒤에도 끌어서 그 둘레를 돌려 볼 수 있다 */
  focus(view: CameraView, dur?: number): void;
  /** 끌어 돌리기 범위(거리) — 기본은 focus 거리의 0.5~1.8배 */
  setOrbitLimits(minDist: number, maxDist: number): void;
  /** 큰 체험(전용 장면): 방을 숨기고 group 만 보이게 한다. 나갈 때 자동으로 되돌린다 */
  isolate(group: THREE.Object3D): void;
  /** 화면 전체를 덮는 체험용 DOM 층(pointer-events 는 자식이 정한다) */
  layer: HTMLElement;
  /** 체험을 끝내고 걷던 자리로 돌아간다 */
  close(): void;
}
