// 탐구 실험 — 탈진기 시계(진자 벽시계·회중시계) 공용 계약. 계획서 docs/clock-lab-plan.md 4절.
// 모형(wall.ts·pocket.ts)과 화면(EscapementClock.ts)·문구(data.ts)는 이 파일의 타입으로만 서로를 안다.

import type * as THREE from 'three';
import type { CameraView } from '../../scene/SceneSetup';
import type { LabelSide } from '../common/labels';

export type ClockKind = 'wall' | 'pocket';
/** movement = 기계(바퀴열·탈진기)가 보이는 뒷면, dial = 문자판이 보이는 앞면 */
export type ClockSide = 'movement' | 'dial';
/** 강조 부품이 아닌 나머지 부품을 어떻게 그릴지 — solid 그대로 / ghost 반투명 / hide 숨김 */
export type RestMode = 'solid' | 'ghost' | 'hide';
/** 바늘 보기 — all 전체 / hour 시침 / min 분침 / sec 초침(벽시계는 초 바퀴 = 탈진 바퀴) */
export type HandSel = 'all' | 'hour' | 'min' | 'sec';
export type HandId = Exclude<HandSel, 'all'>;

/** 벽시계 부품 키 */
export type WallPart =
  | 'weight' // 추 + 줄
  | 'barrel' // 줄 감는 통
  | 'ratchet' // 래칫(통에 붙은 톱니)
  | 'click' // 걸쇠 + 누름 스프링(대륜 위)
  | 'crank' // 감는 손잡이
  | 'great' // 대륜(1번 바퀴)
  | 'centre' // 2번 바퀴 + 피니언 + 축
  | 'third' // 3번 바퀴 + 피니언 + 축
  | 'escWheel' // 탈진 바퀴 + 피니언 + 축
  | 'anchor' // 닻 + 팔레트 + 닻 축
  | 'pendulum' // 진자 막대 + 추
  | 'canon' // 분침 통(캐논 피니언 + 관) — 2번 축 위에서 분침을 실어 돎
  | 'minWheel' // 분침 바퀴(미뉴트 휠) + 피니언
  | 'hourWheel' // 시침 바퀴(아워 휠) + 관
  | 'handHour' // 시침
  | 'handMin' // 분침
  | 'dial' // 문자판 고리
  | 'frontPlate' // 앞판(문자판 쪽, 은빛)
  | 'backPlate' // 뒷판(투명)
  | 'pillars' // 판 기둥
  | 'wall'; // 벽판 + 받침

/** 회중시계 부품 키 */
export type PocketPart =
  | 'spring' // 태엽
  | 'barrel' // 태엽통(대륜, 1번 바퀴)
  | 'ratchet' // 래칫 바퀴(태엽 축)
  | 'click' // 걸쇠 + 누름 스프링(윗판 위)
  | 'key' // 감는 열쇠
  | 'centre' // 2번 바퀴
  | 'third' // 3번 바퀴
  | 'fourth' // 4번 바퀴(초침 바퀴)
  | 'escWheel' // 탈진 바퀴
  | 'lever' // 레버 + 팔레트
  | 'bankPins' // 멈춤 핀
  | 'balance' // 밸런스 바퀴 + 원판 + 충격 핀
  | 'hairspring' // 헤어스프링
  | 'canon' // 분침 통(캐논 피니언 + 관)
  | 'minWheel' // 분침 바퀴(미뉴트 휠) + 피니언 + 축
  | 'hourWheel' // 시침 바퀴(아워 휠) + 관
  | 'handHour' // 시침
  | 'handMin' // 분침
  | 'handSec' // 초침
  | 'dial'
  | 'mainPlate' // 지판(문자판 쪽, 은빛)
  | 'topPlate' // 윗판(투명)
  | 'pillars'
  | 'case'; // 테두리·고리·받침

export type PartKey = WallPart | PocketPart;

export interface ClockTag {
  key: string;
  label: string;
  /** 이 이름표가 가리키는 부품 키 — 그 부품이 숨김이면 이름표도 숨긴다 */
  part: PartKey;
  /** 어느 면이 카메라를 향할 때 보일지 */
  face: ClockSide | 'both';
  side?: LabelSide;
  priority?: 1 | 2 | 3;
  /** out 에 월드 좌표를 쓴다(움직이는 부품은 매 프레임 다시 읽는다). false = 숨김 */
  at(out: THREE.Vector3): boolean;
}

export interface WheelRow {
  /** 화면에 쓰는 이름(예: '2번 바퀴') */
  name: string;
  /** 바퀴 잇수 / 피니언 잇수(없으면 0) */
  teeth: number;
  pinion: number;
  /** 한 바퀴 도는 데 걸리는 실제 시간(초) */
  secPerTurn: number;
}

export interface ClockState {
  /** 태엽·추가 감긴 정도 0~1 */
  wind: number;
  winding: boolean;
  /** 동력이 있고(감김 > 0) 재생 중이며 탈진기가 끼워져 있어 똑딱거리는 중 */
  ticking: boolean;
  /** 탈진기(닻 또는 레버)가 끼워져 있는가 — false 면 바퀴열이 헛돈다 */
  engaged: boolean;
  /** 지금 이를 잡고 있는 팔레트: 벽시계 'K'(오른쪽)·'H'(왼쪽) / 회중시계 'entry'·'exit'. 빼 두었으면 '' */
  holder: string;
  /** 방금 이 하나가 풀려 다음 팔레트에 떨어졌다(0.1 박자 동안 true) — '똑'·'딱' 표시용 */
  justDropped: boolean;
  /** 지금까지 넘어간 이 수(탈진 바퀴) */
  beats: number;
  /** 진자 각(°) 또는 밸런스 각(°) */
  swing: number;
  /** 탈진 바퀴 누적 각(°, 부호 없이) */
  escAngle: number;
  /** 문자판 시각 — 시(0~12 실수)·분(0~60 실수)·초(0~60 실수, 벽시계는 탈진 바퀴 기준) */
  hour: number;
  minute: number;
  second: number;
  /** 지금 카메라 쪽을 향한 면 */
  side: ClockSide;
}

export interface ClockModel {
  readonly kind: ClockKind;
  /** 씬에 넣는 뿌리(크기·바닥 높이·받침 포함) */
  readonly root: THREE.Group;
  /** 진자·밸런스의 실제 주기(초) — 속도 1× 가 실제 속도 */
  readonly realPeriod: number;
  /** 바퀴열 표(동력 쪽 → 탈진 바퀴 순서) */
  readonly wheels: WheelRow[];
  /** 문자판에 초침이 있는가(벽시계 없음) */
  readonly hasSecondHand: boolean;

  /** dt = 실제 프레임 시간(초), speed = 실제 속도의 배수, playing = false 면 시계는 멈추고 감기·뒤집기 같은 조작 움직임만 진행 */
  update(dt: number, speed: number, playing: boolean): void;
  state(): ClockState;

  /** 감기 시작(끝까지 자동으로 감는다). 이미 다 감겼으면 아무 일도 없다 */
  startWinding(): void;
  /** 다 풀어 처음(멈춘 상태)으로 */
  unwind(): void;
  /** 곧바로 다 감긴 상태로(단계 2 이후로 건너뛸 때) */
  windFull(): void;
  /** 탈진기를 끼우거나 뺀다 — 빼면 닻(레버·밸런스)을 숨기고 바퀴열이 헛돈다 */
  setEngaged(on: boolean): void;
  /** 시각 맞추기: rate −1~1(분침을 손으로 돌리는 빠르기, 0 = 놓음) */
  setHandsTurn(rate: number): void;
  /** 보여 줄 면. immediate = true 면 바로 돌린다 */
  setSide(side: ClockSide, immediate?: boolean): void;

  /** 강조 부품 목록과 나머지 부품 처리. focus = null 이면 모두 원래 재질 */
  setFocus(focus: readonly PartKey[] | null, rest: RestMode): void;
  /** 바늘 보기: 고른 바늘과 그 바늘을 돌리는 바퀴열(탈진 바퀴 → 바늘)만 강조하고 빛낸다. 'all' = 해제(단계 강조로 돌아감) */
  setHandView(sel: HandSel): void;
  /** 부품이 지금 보이는가(숨김이 아닌가) — 이름표 판정용 */
  partVisible(part: PartKey): boolean;

  tags(): ClockTag[];
  /** 단계(0부터)의 카메라 시점(월드 좌표). portrait = 세로 화면 */
  view(stage: number, portrait: boolean): CameraView;

  dispose(): void;
}
