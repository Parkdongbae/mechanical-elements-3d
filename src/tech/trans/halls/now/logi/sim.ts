// ★ 물류 체제 셈(체험용 숫자) — 네 구간의 수송과 세 곳의 갈아 싣기를 차례(Phase)로 펼친다.
//   수송: 공장→항구 3 · 바다 20 · 먼 육지 4(기차) 또는 5(트럭) · 집 앞 3시간
//   갈아 싣는 곳마다 하역: 컨테이너 1시간 / 하나하나 6시간, 정보 처리가 없으면 기다림 3시간
//   약속 40시간: 모두 갖춤 33 · 하나하나 48 · 정보 처리 없음 42 · 둘 다 57
// 없는 요소에서 멈춘다: 수송(떠나지 못함) → 하역(첫 항구) → 포장(옮기다 흩어짐) → 보관(배를 기다릴 곳이 없음).

export const PROMISE = 40;
/** 요소 번호 */
export const PACK = 0;
export const LOAD = 1;
export const KEEP = 2;
export const RIDE = 3;
export const INFO = 4;
/** 수송 수단 번호 */
export const TRUCK = 0;
export const SHIP = 1;
export const TRAIN = 2;

export type Stop = 'ride' | 'load' | 'pack' | 'keep';

export interface Phase {
  /** ride 구간을 달림 · off 탈것에서 내림 · wait 창고에서 기다림 · on 다음 탈것에 실음 */
  kind: 'ride' | 'off' | 'wait' | 'on';
  /** 구간 번호(0~3) 또는 갈아 싣는 곳 번호(0~2) */
  at: number;
  hours: number;
  /** 화면에서 걸리는 시간(초) */
  sec: number;
}
export interface Plan {
  phases: Phase[];
  stop: Stop | '';
  ride: number;
  lift: number;
  wait: number;
  total: number;
}

export function plan(put: readonly boolean[], container: boolean, land: number): Plan {
  const legs = [3, 20, land === TRAIN ? 4 : 5, 3];
  const phases: Phase[] = [];
  let stop: Stop | '' = '';
  const sums = { ride: 0, lift: 0, wait: 0 };
  if (!put[RIDE]) stop = 'ride';
  for (let i = 0; i < legs.length && !stop; i++) {
    phases.push({ kind: 'ride', at: i, hours: legs[i]!, sec: 0.9 + legs[i]! * 0.11 });
    sums.ride += legs[i]!;
    if (i === legs.length - 1) break;
    if (!put[LOAD]) {
      stop = 'load';
      break;
    }
    const h = container ? 1 : 6;
    const sec = container ? 0.95 : 2.1;
    phases.push({ kind: 'off', at: i, hours: h / 2, sec });
    sums.lift += h / 2;
    if (!put[PACK]) {
      stop = 'pack';
      break;
    }
    if (!put[KEEP]) {
      stop = 'keep';
      break;
    }
    if (!put[INFO]) {
      phases.push({ kind: 'wait', at: i, hours: 3, sec: 1.3 });
      sums.wait += 3;
    }
    phases.push({ kind: 'on', at: i, hours: h / 2, sec });
    sums.lift += h / 2;
  }
  return { phases, stop, ...sums, total: sums.ride + sums.lift + sums.wait };
}

/** 검증용: 경우마다의 값 */
export function dry(): Record<string, number | string> {
  const all = [true, true, true, true, true];
  const no = (i: number): boolean[] => all.map((_, k) => k !== i);
  return {
    모두: plan(all, true, TRAIN).total,
    하나하나: plan(all, false, TRAIN).total,
    정보없음: plan(no(INFO), true, TRAIN).total,
    둘다: plan(no(INFO), false, TRAIN).total,
    트럭: plan(all, true, TRUCK).total,
    포장없음: plan(no(PACK), true, TRAIN).stop,
    하역없음: plan(no(LOAD), true, TRAIN).stop,
    보관없음: plan(no(KEEP), true, TRAIN).stop,
    수송없음: plan(no(RIDE), true, TRAIN).stop
  };
}
