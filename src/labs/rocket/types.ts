// 에어로켓 — 공용 타입(계산·3D·패널이 함께 쓴다). DOM·three 를 모른다.

/** 몸통 조임: 꽉 / 알맞게 / 느슨 */
export type Fit = 'tight' | 'good' | 'loose';
/** 머리 모양: 없음(납작) / 반구 / 짧은 원뿔 / 긴 원뿔 / 둥근 뾰족 */
export type NoseShape = 'flat' | 'hemi' | 'cone' | 'longcone' | 'ogive';
/** 날개 모양: 세모 / 사다리꼴 / 네모 */
export type FinShape = 'tri' | 'trap' | 'rect';
/** 날개 재료: OHP 필름 / 두꺼운 종이 / 우드락 */
export type FinMat = 'ohp' | 'paper' | 'foam';
/** 발사 압력: 약 / 중 / 강 */
export type Pressure = 'low' | 'mid' | 'high';

/** 설계 값(길이 cm, 무게 g, 각 °) */
export interface Design {
  bodyLen: number; // 몸통 길이 15~40
  fit: Fit;
  nose: NoseShape;
  noseLen: number; // 머리 길이 2~12(모양에 따라 제한)
  clay: number; // 머리 추 0~10 g
  finN: number; // 0, 2, 3, 4, 5, 6
  finShape: FinShape;
  finSpan: number; // 날개 너비(몸통에서 바깥으로) 1~8
  finRoot: number; // 날개 길이(몸통에 붙는 쪽) 2~12
  finPos: number; // 몸통 끝에서 앞으로 띄운 거리 0~15
  finMat: FinMat;
  finCant: number; // 날개 비뚤어짐 0~10°
}

/** 발사 조건 */
export interface Launch {
  angle: number; // 10~85°
  pressure: Pressure;
  wind: number; // −5~+5 m/s (+ 뒷바람, − 맞바람)
}

export type Verdict = 'unstable' | 'marginal' | 'good' | 'over';

/** 부품 하나의 무게와 자리(머리 끝에서 cm) */
export interface MassPart {
  key: 'nose' | 'clay' | 'body' | 'tail' | 'fins';
  m: number; // g
  x: number; // cm
  len: number; // 막대로 볼 때 길이(cm) — 관성 모멘트용
}

/** 설계에서 바로 나오는 값(공기 흐름 없이) */
export interface Statics {
  d: number; // 몸통 지름 cm
  total: number; // 전체 길이 cm
  noseLen: number; // 실제 머리 길이(모양에 맞춘 값) cm
  mass: number; // g
  parts: MassPart[];
  cg: number; // 무게중심(머리 끝에서 cm)
  cp: number; // 공력중심(머리 끝에서 cm) — 날개·머리가 하나도 없으면 머리 끝
  cnNose: number;
  xNose: number;
  cnFin: number; // 날개 힘 계수(2 개면 0.5 배 반영)
  xFin: number;
  margin: number; // 안정 여유(몸통 지름의 배수)
  verdict: Verdict;
  cd0: number; // 받음각 0 의 항력계수(단면적 기준)
  cdParts: { nose: number; skin: number; base: number; fins: number; cant: number };
  finArea: number; // 날개 한 장 넓이 cm²
  finLe: number; // 날개 앞전 자리(머리 끝에서) cm
  finSweep: number; // 날개 끝 앞전이 뿌리 앞전보다 뒤로 간 거리 cm
  finTip: number; // 날개 끝 길이 cm
  inertia: number; // 무게중심 기준 관성 모멘트 kg·m²
}

export type LaunchFail = 'stuck' | null;

/** 궤적 한 점 */
export interface TrajPoint {
  t: number;
  x: number; // m(앞으로)
  y: number; // m(위로)
  z: number; // m(옆으로 — 날개 비뚤어짐)
  th: number; // 로켓 축 기울기(rad, 수평 기준, 위가 +)
  a: number; // 받음각(rad)
}

export interface FlightResult {
  fail: LaunchFail;
  v0: number; // 출발 속도 m/s
  range: number; // 날아간 거리 m
  apex: number; // 가장 높은 높이 m
  time: number; // 날아간 시간 s
  side: number; // 옆으로 휜 거리 m
  maxAlpha: number; // 가장 큰 받음각(°)
  flips: number; // 뒤집힌 횟수(받음각이 90° 를 넘은 횟수)
  tumbled: boolean;
  pts: TrajPoint[];
}

export type Diag =
  | 'stuck' | 'tumble' | 'wobble' | 'over' | 'leak' | 'tight' | 'flat' | 'steep' | 'shallow'
  | 'cant' | 'twofin' | 'heavy' | 'good';
