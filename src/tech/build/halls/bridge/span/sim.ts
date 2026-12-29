// ★ 다리 놓기의 판정 — 무엇이 모자라 멈추나, 건너간 뒤 무엇을 말하나. 힘든 정도의 식은 force.ts 의 strain·fits(체험용 숫자).

import { ARCH, GIRDER, STAYED, SUSP, TRUSS, fits, strain } from '../force';

/** 꼴마다 필요한 준비 수: 거더 0 · 트러스 1(빗대) · 아치 1(받침) · 사장교 1(주탑) · 현수교 2(주탑, 앵커리지) */
export const NEED = [0, 1, 1, 1, 2] as const;

export type Stop = '' | 'truss' | 'arch' | 'tower' | 'tie' | 'heavy';

/** 짐을 보내면 어디서 멈추나('' = 건너간다). prep = 해낸 준비 수 */
export function stopAt(shape: number, prep: number, river: number, load: number): Stop {
  if (shape === TRUSS && prep < 1) return 'truss';
  if (shape === ARCH && prep < 1) return 'arch';
  if (shape >= STAYED && prep < 1) return 'tower';
  if (shape === SUSP && prep < 2) return 'tie';
  return strain(shape, river, load) > 1 ? 'heavy' : '';
}

export type Verdict = 'fit' | 'half' | 'big';
/** 건너간 뒤: 이 강에 잘 맞나 / 이 짐까지만 되나 / 개울에는 지나치게 큰가 */
export function verdict(shape: number, river: number): Verdict {
  if (fits(shape, river)) return 'fit';
  return river === 0 && shape >= STAYED ? 'big' : 'half';
}

/** 이 강에 잘 맞는 다른 꼴 */
export const others = (shape: number, river: number): number[] => [GIRDER, TRUSS, ARCH, STAYED, SUSP].filter((s) => s !== shape && fits(s, river));

/** 검증용: 강 × 꼴 × 짐 표(준비를 다 했을 때) */
export function dry(): Record<string, string> {
  const out: Record<string, string> = {};
  for (let r = 0; r < 3; r++)
    for (let s = 0; s < 5; s++) out[`강${r} 꼴${s}`] = [0, 1, 2].map((l) => `${strain(s, r, l).toFixed(2)} ${stopAt(s, 2, r, l) || verdict(s, r)}`).join(' / ');
  return out;
}
