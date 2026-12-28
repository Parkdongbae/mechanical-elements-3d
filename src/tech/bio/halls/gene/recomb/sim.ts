// ★ 자르고 잇기의 셈 — 결과는 모두 글자 차례에서 셈한다(손으로 정한 「맞음」은 없다).
// 자르는 효소: 여섯 글자 차례를 알아보고, 두 가닥을 저마다 그 차례의 첫 글자 바로 뒤에서 자른다. 그 차례는 짝 가닥에서 거꾸로 읽어도 같아서
// 양쪽 끝에 네 글자가 한 가닥만 남고, 같은 효소로 자른 끝끼리는 언제나 짝이 맞는다. 차례는 체험용으로 정했다(실제 효소 이름을 붙이지 않는다).

import { PAIR, comp, paired } from '../dna';

/** 효소가 알아보는 차례(빨강·파랑·초록) */
export const REC = ['CTATAG', 'TAGCTA', 'AACGTT'];
export const ENZ_COL = [0xd8433a, 0x2f6fd0, 0x2f9a55];
/** 튀어나오는 글자 수 */
export const OVER = 4;
/** 효소가 남기는 끝(튀어나온 가닥을 그 방향으로 읽은 네 글자) */
export const endOf = (e: number): string => REC[e]!.slice(1, 1 + OVER);

export interface Mol {
  donor: string;
  /** 유전자 칸 [첫, 끝) */
  gene: [number, number];
  ring: string;
  /** 고리가 늘어날 때 꼭 필요한 칸 [첫, 끝) */
  ori: [number, number];
  /** 고를 수 있는 효소 수 */
  enz: number;
}

/** 쉬움: 효소 둘 / 보통: 효소 셋(맞는 답이 둘) */
export const MOLS: Mol[] = [
  { donor: 'GC' + 'TAGCTA' + 'C' + 'CTATAG' + 'GGCATTCCGA' + 'CTATAG' + 'GAC', gene: [15, 25], ring: 'CTATAG' + 'GTCCGAACT' + 'C' + 'TAGCTA' + 'G' + 'TTGCACGAG', ori: [15, 23], enz: 2 },
  { donor: 'G' + 'AACGTT' + 'C' + 'CTATAG' + 'GTAGCTAC' + 'CTATAG' + 'C' + 'AACGTT' + 'C', gene: [14, 22], ring: 'CTATAG' + 'GTCC' + 'AACGTT' + 'GA' + 'C' + 'TAGCTA' + 'G' + 'GTTGCAC', ori: [18, 26], enz: 3 }
];

/** 알아보는 차례가 시작하는 칸들 */
export function sites(seq: string, e: number, ring = false): number[] {
  const s = ring ? seq + seq.slice(0, 5) : seq;
  const out: number[] = [];
  for (let i = s.indexOf(REC[e]!); i >= 0 && i < seq.length; i = s.indexOf(REC[e]!, i + 1)) out.push(i);
  return out;
}
/** 잘린 자리(첫 칸 s)가 칸 [a, b) 안에 드나: 위 가닥은 s|s+1, 짝 가닥은 s+4|s+5 사이가 잘린다 */
const inside = (s: number, [a, b]: [number, number]): boolean => s + 5 > a && s + 1 < b;

export type DonorCut = { kind: 'geneCut' | 'oneSide' | 'ok'; at: number[] };
export function cutDonor(m: Mol, e: number): DonorCut {
  const at = sites(m.donor, e);
  if (at.some((s) => inside(s, m.gene))) return { kind: 'geneCut', at };
  const ok = at.some((s) => s < m.gene[0]) && at.some((s) => s >= m.gene[1]);
  return { kind: ok ? 'ok' : 'oneSide', at };
}
export function cutRing(m: Mol, e: number): { kind: 'oriCut' | 'ok'; at: number } {
  const at = sites(m.ring, e, true)[0] ?? 0;
  return { kind: inside(at, m.ori) ? 'oriCut' : 'ok', at };
}

/** 조각(효소 de)의 두 끝이 고리(효소 re)의 두 끝과 글자마다 짝이 맞는가 — 네 칸씩 두 곳, 여덟 짝을 모두 견준다 */
export function endsMatch(m: Mol, de: number, re: number): boolean {
  const d = cutDonor(m, de);
  const r = cutRing(m, re);
  if (d.kind !== 'ok') return false;
  const [s1, s2] = [d.at[0]!, d.at[d.at.length - 1]!];
  const R = m.ring + m.ring;
  for (let k = 1; k <= OVER; k++) {
    // 조각의 위 가닥 ↔ 고리의 짝 가닥, 고리의 위 가닥 ↔ 조각의 짝 가닥
    if (!paired(m.donor[s1 + k]!, PAIR[R[r.at + k]!]!)) return false;
    if (!paired(R[r.at + k]!, PAIR[m.donor[s2 + k]!]!)) return false;
  }
  return true;
}

/** 이어 붙인 새 고리의 위 가닥(조각이 앞에 온다) */
export function joined(m: Mol, de: number, re: number): string {
  const d = cutDonor(m, de).at;
  const r = cutRing(m, re).at;
  return m.donor.slice(d[0]! + 1, d[d.length - 1]! + 1) + (m.ring + m.ring).slice(r + 1, r + 1 + m.ring.length);
}

/** 1단계: 왼쪽 도막의 짝 가닥에 튀어나온 네 글자(왼쪽에서 오른쪽으로) */
export const stuckOut = (e: number): string => comp(endOf(e));

/** 3단계: 무엇(0 원래 고리 · 1 조각만 · 2 새 고리)을 어디(0 영양 물만 · 1 세균)에 */
export const grows = (what: number, where: number): { germ: boolean; product: boolean } => ({ germ: where === 1, product: where === 1 && what === 2 });
