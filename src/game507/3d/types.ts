import type * as THREE from 'three';
import type { Need, Signal } from './g507';

/** 모형이 매 프레임 받는 값. 2D draw 의 state 와 이름·단위가 같다: 회전 = rad(+ 시계 방향), 직선·왕복·흐름 = px (1px = U) */
export interface State {
  in: number; out: number; phase: number; outPhase: number; dt: number;
  /** 한 번의 작동 동안 유지되는 빈 객체 */
  mem: Record<string, number>;
  /** 직선 부하 진행도 0→1 */
  p: number;
  /** 왕복 입력의 최소·최대 */
  lo: number; hi: number;
  mode: 'idle' | 'run'; ok: boolean; show: string;
}

export interface Ctx {
  /** 들어오는 신호. 모형 종류·축(h/v)·방향을 정할 때 쓴다 */
  inSig: Signal;
  outSig: Signal | null;
  need: Need;
  /** 레벨의 부하 모습('' = 기본) */
  look: string;
  /** 앞 모형에서 줄이 나온다(막대가 아니라) */
  ropeIn: boolean;
  /** 부품 카드 그림을 찍을 때 true */
  thumb: boolean;
  /** 작업대까지 내려가는 받침을 부탁한다(높이는 놓일 때 정해진다). 눕혀 놓은 부품이면 그 자리에서 곧장 내려간다 */
  stand(x: number, y: number, z: number, kind?: 'post' | 'leg', w?: number): void;
}

export interface Model {
  group: THREE.Group;
  /** 나가는 포트. 들어오는 포트는 언제나 원점 */
  out?: [number, number, number];
  /** 들어오는·나가는 쪽이 줄이면 true(이음쇠를 그리지 않는다) */
  ropeIn?: boolean;
  ropeOut?: boolean;
  /** 회전축이 지나갈 앞·뒤 두께(옆 칸과 부딪히지 않게 벌리는 깊이). 기본 .28 / .28 */
  front?: number;
  back?: number;
  /** 몸체가 바닥까지 닿는 모형이면 원점에서 바닥까지의 깊이. 작업대가 더 낮으면 받침대를 괴어 준다. 없으면 도형을 재서 공간만 비운다 */
  floor?: number;
  /** 들어오는 축이 원점 앞으로 튀어나오는 길이. 기본 .2. 축 앞을 막대가 지나가는 크랭크라면 음수로 줄인다 */
  nose?: number;
  /** true 면 축 받침을 모형이 직접 그린다(베벨 기어의 세운 축처럼 바닥까지 내려갈 수 없을 때) */
  ownShaft?: boolean;
  update(t: number, s: State): void;
}
export interface ModelDef {
  build(c: Ctx): Model;
  /** true 면 세로축 입력(inSig.axis === 'v')을 모형이 직접 그린다. 아니면 통째로 눕혀 놓는다 */
  axisAware?: boolean;
}
export type ModelMap = Record<string, ModelDef>;
