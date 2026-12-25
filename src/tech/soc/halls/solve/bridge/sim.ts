// 종이 다리 휨 흉내(체험용 숫자) — 실제 종이 다리가 버틴 무게가 아니다(값 표 R-04·HV2-25: 실제 숫자와 「몇 배」는 화면에 쓰지 않는다).
// 지키는 것은 「접어 높이를 세우거나 세모로 짜면 덜 처진다」뿐이다. 접은 종이·아치·세모 뼈대끼리는 어느 것이 나은지 근거가 없어 같은 값으로 둔다.
//   겹치기만 한 종이는 서로 미끄러져 장 수만큼만 뻣뻣해지고, 접으면 단면이 높아져 훨씬 덜 휜다. 네모 칸은 모서리가 돌아 모양이 바뀌고, 세모를 덧대면 멈춘다.

export type FormId = 'flat' | 'thick' | 'fold' | 'arch' | 'box' | 'truss';

/** 다리 꼴: 고른 안 + 4단계에서 고친 것(판 접기·세모 뼈대 덧대기) */
export interface Cfg {
  form: FormId;
  fold: boolean;
  tri: boolean;
}

export const cfgKey = (c: Cfg): string => `${c.form}${c.fold ? '+f' : ''}${c.tri ? '+t' : ''}`;

/** 추 하나(100 g)에 1 cm 휘는 뻣뻣함을 1 로 둔 값(체험용) */
const K: Record<FormId, number> = { flat: 0.35, thick: 1.0, fold: 4.2, arch: 4.2, box: 2.6, truss: 4.2 };

/** 네모 뼈대만 있어 비스듬히 찌그러질 수 있나 */
export const racks = (c: Cfg): boolean => c.form === 'box' && !c.tri;

/** 추 n 개일 때 가운데 처짐(cm) */
export function sagCm(c: Cfg, n: number): number {
  let k = K[c.form];
  if (c.fold) k += 3;
  if (c.tri) k += 5;
  let s = n / k;
  if (racks(c) && n > 2) s += (n - 2) * 1.3;
  return s;
}
