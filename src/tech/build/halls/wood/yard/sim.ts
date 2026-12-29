// ★ 거중기로 돌 들기의 판정(순수한 셈). 단계 0~3, 거는 방법 0(다른 방법) · 1(그 단계의 방법).

import { STONE, pullForce } from '../force';

/** 줄을 당기는 끝의 수: 거중기만 양쪽 */
export const ends = (stage: number): 1 | 2 => (stage === 3 ? 2 : 1);
/** 한 끝에 이어진 받치는 가닥 수(0 = 맨손) */
export const perEnd = (stage: number, rig: number): number => [[0, 1], [1, 2], [2, 4], [1, 4]][stage]![rig]!;
/** 돌을 받치는 가닥 수 모두 */
export const strands = (stage: number, rig: number): number => perEnd(stage, rig) * ends(stage);
/** 줄 한 끝을 당기는 힘(눈금). 맨손이면 돌의 무게 그대로 */
export const force = (stage: number, rig: number): number => pullForce(STONE, Math.max(1, strands(stage, rig)));
/** 한 끝에 필요한 사람 수(한 사람 = 1칸) */
export const need = (stage: number, rig: number): number => Math.ceil(force(stage, rig) - 1e-9);
/** 손잡이로 세울 수 있는 사람 수(한 끝) */
export const maxPeople = (stage: number): number => (stage === 3 ? 4 : 8);

export type Verdict = 'hand' | 'few' | 'fewWrong' | 'wrongRig' | 'many' | 'ok';
/** 당겼을 때: hand·few·fewWrong = 오르지 않는다, 나머지 = 오른다. strict = 가장 적은 사람 수라야 한다(보통) */
export function verdict(stage: number, rig: number, people: number, strict: boolean): Verdict {
  if (!perEnd(stage, rig)) return 'hand';
  const n = need(stage, rig);
  if (people < n) return rig === 1 ? 'few' : 'fewWrong';
  if (rig !== 1) return 'wrongRig';
  return strict && people > n ? 'many' : 'ok';
}
export const rises = (v: Verdict): boolean => v === 'wrongRig' || v === 'many' || v === 'ok';

/** 검증용: 모든 갈래 */
export const dry = (): unknown => [0, 1, 2, 3].flatMap((s) => [0, 1].map((r) => ({ stage: s + 1, rig: r, strands: strands(s, r), force: force(s, r), rope: strands(s, r), work: force(s, r) * Math.max(1, strands(s, r)), need: need(s, r), at: Array.from({ length: maxPeople(s) }, (_, i) => verdict(s, r, i + 1, true)) })));
