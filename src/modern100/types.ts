// 「요즘 기계 100」 — 모든 모델이 지키는 타입. 507 타입을 확장하므로 preview·검사기가 그대로 통한다(계획서 6-2).
import type { CameraView } from '../scene/SceneSetup';
import type { MovementModel } from '../mm507/types';

/** 단계 버튼 하나. 0 번은 겉모습 */
export interface ModernStage {
  id: string;
  /** 버튼 글(짧게) */
  label: string;
  /** 단계에서 무엇을 보면 되는지 한두 문장 */
  hint: string;
  /** 이 단계의 카메라(없으면 model.view) */
  view?: CameraView;
}

/** 학생이 바꾸는 값 하나(미는 막대) */
export interface ModernControl {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  /** 처음 값 */
  value: number;
  unit?: string;
}

/** 조작 칸의 빠른 선택 단추 — 값 여럿을 한 번에 정한다 */
export interface ModernPreset {
  label: string;
  values: Record<string, number>;
}

export interface ModernModel extends MovementModel {
  /** 2~4 개 */
  stages: ModernStage[];
  /** 보이기·이름표·화살표를 바꾼다. 만든 직후는 0 단계 */
  setStage(i: number): void;
  /** 실제 소리를 내는 모델(sound.ts 를 쓴다) — 화면에 소리 단추를 보인다 */
  hasSound?: boolean;
  /** 0~2 개. 없으면 조작 칸을 그리지 않는다 */
  controls?: ModernControl[];
  presets?: ModernPreset[];
  /** 조작 칸을 보일 단계 번호(없으면 모든 단계) */
  controlStage?: number;
  /** 값을 바꾸면 자동 움직임을 멈추고 이 값으로 움직인다 */
  setControl?(id: string, v: number): void;
  /** 조작을 끝내고 자동 움직임으로 돌아간다 */
  resetControls?(): void;
  /** 지금 학생 조작 값으로 움직이는 중인가 */
  isManual?(): boolean;
  /**
   * 카메라가 따라갈 점(세계 좌표). 따라가지 않는 단계에서는 null.
   * 화면은 이 점이 움직인 만큼 카메라와 보는 점을 함께 옮긴다(방향은 바꾸지 않는다). 단계 view 는 이 점이 원점에 있을 때의 구도.
   * 매 프레임 부르므로 새 객체를 만들지 않고 같은 배열을 돌려준다
   */
  followPoint?(): readonly [number, number, number] | null;
}

/** src/modern100/models/dNNN.ts 는 이 함수를 default export 한다 */
export type ModernBuilder = () => ModernModel;
