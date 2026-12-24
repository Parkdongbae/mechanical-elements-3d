// 전신관 B 구역·전신국 체험이 함께 쓰는 계산: 모스 부호 시간 규칙(V1-113~116)과 판정, 중계기 모형(체험용 숫자 100·20·30).
// 화면 글은 없다(../data.ts).

import { MORSE } from '../data';

/** 한 글자의 부호('.-') */
export function codeOf(ch: string): string {
  return MORSE[ch.toUpperCase()] ?? '';
}

/** 시간 막대 조각: on = 누름(점·줄), off = 쉼. u = 단위 수 */
export interface Seg {
  on: boolean;
  u: number;
  /** 몇 번째 글자에 딸린 조각인가(쉼은 앞 글자) */
  ci: number;
  kind: 'dot' | 'dash' | 'in' | 'letter' | 'word';
}

/** 낱말(띄어쓰기 포함)을 규칙대로 시간 조각으로: 점 1 · 줄 3 · 글자 안 쉼 1 · 글자 사이 3 · 낱말 사이 7 */
export function timeline(text: string): Seg[] {
  const out: Seg[] = [];
  const words = text.toUpperCase().trim().split(/\s+/).filter(Boolean);
  let ci = 0;
  words.forEach((w, wi) => {
    [...w].forEach((ch, li) => {
      const code = codeOf(ch);
      [...code].forEach((s, si) => {
        out.push({ on: true, u: s === '.' ? 1 : 3, ci, kind: s === '.' ? 'dot' : 'dash' });
        if (si < code.length - 1) out.push({ on: false, u: 1, ci, kind: 'in' });
      });
      if (li < w.length - 1) out.push({ on: false, u: 3, ci, kind: 'letter' });
      ci++;
    });
    if (wi < words.length - 1) {
      out.push({ on: false, u: 7, ci: ci - 1, kind: 'word' });
      ci++; // 띄어쓰기 자리도 한 칸
    }
  });
  return out;
}

/** 총 길이(단위) */
export function totalUnits(text: string): number {
  return timeline(text).reduce((a, s) => a + s.u, 0);
}

/** 학생이 누른 기록: 누름마다 시작·끝(초) */
export interface Press {
  t0: number;
  t1: number;
}

/** 누른 기록을 판정 규칙으로 읽기: 누름 < 2u 점, 아니면 줄 / 쉼 < 2u 같은 글자, < 5u 글자 사이, 그 밖 낱말 사이 */
export interface Read {
  marks: { kind: 'dot' | 'dash'; u: number }[];
  gaps: { kind: 'in' | 'letter' | 'word'; u: number }[];
  text: string;
}

export function readPresses(p: Press[], unit: number): Read {
  const marks = p.map((x) => {
    const u = (x.t1 - x.t0) / unit;
    return { kind: (u < 2 ? 'dot' : 'dash') as 'dot' | 'dash', u };
  });
  const gaps: Read['gaps'] = [];
  for (let i = 1; i < p.length; i++) {
    const u = (p[i]!.t0 - p[i - 1]!.t1) / unit;
    gaps.push({ kind: u < 2 ? 'in' : u < 5 ? 'letter' : 'word', u });
  }
  // 글자로 모으기
  let text = '';
  let cur = '';
  const flush = (): void => {
    if (!cur) return;
    const ch = Object.keys(MORSE).find((k) => MORSE[k] === cur);
    text += ch ?? '?';
    cur = '';
  };
  marks.forEach((m, i) => {
    cur += m.kind === 'dot' ? '.' : '-';
    const g = gaps[i];
    if (g && g.kind !== 'in') {
      flush();
      if (g.kind === 'word') text += ' ';
    }
  });
  flush();
  return { marks, gaps, text };
}

/** 과제와 견주어 처음 틀린 곳 찾기 */
export type SendFail =
  | { ok: true }
  | { ok: false; why: 'dashShort' | 'dotLong'; mark: number; u: number }
  | { ok: false; why: 'split' | 'join' | 'word'; mark: number }
  | { ok: false; why: 'other'; mark: number };

export function judgeSend(target: string, r: Read): SendFail {
  const exp = timeline(target);
  const expMarks = exp.filter((s) => s.on);
  const expGaps: Seg[] = [];
  // 누름 사이의 쉼(누름 다음 쉼) — 마지막 누름 뒤는 없음
  for (let i = 0; i < exp.length; i++) if (!exp[i]!.on) expGaps.push(exp[i]!);
  const n = Math.min(expMarks.length, r.marks.length);
  for (let i = 0; i < n; i++) {
    const e = expMarks[i]!;
    const m = r.marks[i]!;
    if (e.kind !== m.kind) return { ok: false, why: e.kind === 'dash' ? 'dashShort' : 'dotLong', mark: i, u: Math.round(m.u * 10) / 10 };
    if (i < expMarks.length - 1 && i < r.marks.length - 1) {
      const eg = expGaps[i];
      const g = r.gaps[i];
      if (eg && g && eg.kind !== g.kind) {
        if (eg.kind === 'in') return { ok: false, why: 'split', mark: i + 1 };
        if (eg.kind === 'letter') return { ok: false, why: g.kind === 'in' ? 'join' : 'split', mark: i + 1 };
        return { ok: false, why: 'word', mark: i + 1 };
      }
    }
  }
  if (expMarks.length !== r.marks.length) return { ok: false, why: 'other', mark: n };
  return { ok: true };
}

// ───────── 중계기 모형(체험용 숫자) ─────────

export const RELAY_SPANS = 6;
export const RELAY_START = 100;
export const RELAY_LOSS = 20;
export const RELAY_MIN = 30;

/** relays: 중계기를 놓은 기둥 번호(1 ~ 5, 1 = 첫 구간 뒤). 돌려줌: 구간마다 그 구간 끝에서의 세기, 결과 */
export function runRelay(relays: number[]): { ends: number[]; starts: number[]; result: 'ok' | 'none' | 'front' | 'back'; failAt: number } {
  const set = new Set(relays);
  let s = RELAY_START;
  const ends: number[] = [];
  const starts: number[] = [];
  let backFail = -1;
  for (let k = 1; k <= RELAY_SPANS; k++) {
    starts.push(s);
    s -= RELAY_LOSS;
    ends.push(s);
    if (k < RELAY_SPANS && set.has(k)) {
      if (s >= RELAY_MIN) s = RELAY_START;
      else if (backFail < 0) {
        backFail = k;
        // 중계기가 움직이지 못하면 그 뒤로는 신호가 없다
        for (let j = k + 1; j <= RELAY_SPANS; j++) {
          starts.push(0);
          ends.push(0);
        }
        break;
      }
    }
  }
  const last = ends[ends.length - 1] ?? 0;
  if (backFail >= 0) return { ends, starts, result: 'back', failAt: backFail };
  if (last >= RELAY_MIN) return { ends, starts, result: 'ok', failAt: -1 };
  return { ends, starts, result: relays.length ? 'front' : 'none', failAt: RELAY_SPANS };
}

/** 부호표 차례(영문 A~Z, 숫자 1~9·0). Object.keys(MORSE) 는 숫자 키가 앞에 와서 쓰지 않는다 */
export const MORSE_ORDER = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890'];
