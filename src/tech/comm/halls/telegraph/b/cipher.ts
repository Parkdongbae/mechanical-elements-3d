// telegraph-morse-code 의 「더 해 보기」 — 한글 자음·모음을 기호로 바꾸는 약속표로 짧은 낱말 풀기(부호도 약속이에요 → 모스 부호와 이음).
// 교과서 활동(한글 암호 해독하기)과 같은 원리의 새 문제다. 약속표·낱말은 연습용(note 'practice'). 받침 없는 글자만 쓴다.

import { B, fill } from '../data';
import { noteEl } from '../../../../shared/note';
import { el, resultLine } from './ui';

const T = B.code.cipher;
const L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const SYM = new Map(T.table);

/** 받침 없는 글자 → [자음, 모음] */
function split(ch: string): [string, string] {
  const k = ch.charCodeAt(0) - 0xac00;
  return [L[Math.floor(k / 588)]!, V[Math.floor((k % 588) / 28)]!];
}
/** 자모 줄 → 글자(모자라면 남은 자음만) */
function join(j: string[]): string {
  let out = '';
  for (let i = 0; i < j.length; i += 2) {
    const a = j[i]!;
    const b = j[i + 1];
    out += b ? String.fromCharCode(0xac00 + (L.indexOf(a) * 21 + V.indexOf(b)) * 28) : a;
  }
  return out;
}

export function cipherBlock(parent: HTMLElement): void {
  const box = el('details', 'tg-cipher');
  box.style.cssText = 'margin:10px 0;padding:8px 10px;border-radius:10px;border:1px solid rgba(201,162,74,.55);background:rgba(201,162,74,.08)';
  const sum = el('summary', '', T.title);
  sum.style.cssText = 'font-weight:900;cursor:pointer';
  box.appendChild(sum);
  const p = (t: string): HTMLElement => {
    const e = el('p', '', t);
    e.style.cssText = 'margin:6px 0;line-height:1.5';
    box.appendChild(e);
    return e;
  };
  p(T.how);
  const countEl = p('');
  countEl.style.fontWeight = '800';
  const code = el('div');
  code.style.cssText = 'font-size:26px;letter-spacing:4px;font-weight:900;margin:4px 0;display:flex;gap:14px;flex-wrap:wrap';
  box.appendChild(code);
  const ans = el('div');
  ans.style.cssText = 'font-size:22px;font-weight:900;min-height:32px;margin:2px 0;padding:2px 8px;border-radius:8px;border:1px dashed rgba(127,127,127,.6)';
  box.appendChild(ans);
  const tt = el('div', '', T.tableTitle);
  tt.style.cssText = 'font-weight:800;margin-top:6px;font-size:13px';
  box.appendChild(tt);
  const grid = el('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:4px 0';
  box.appendChild(grid);
  const res = resultLine(box);
  const row = el('div', 'tg-row');
  const eraseB = el('button', 'mk-btn', T.erase);
  const nextB = el('button', 'mk-btn mk-btn-primary', T.next);
  const againB = el('button', 'mk-btn', T.again);
  for (const b of [eraseB, nextB, againB]) {
    b.type = 'button';
    row.appendChild(b);
  }
  box.appendChild(row);
  const link = p(T.link);
  link.style.fontWeight = '700';
  box.appendChild(noteEl('practice'));
  parent.appendChild(box);

  let wi = 0;
  let want: string[] = [];
  let got: string[] = [];
  const cells: HTMLElement[] = [];
  const draw = (): void => {
    countEl.textContent = fill(T.count, { n: wi + 1, m: T.words.length });
    code.textContent = '';
    const w = T.words[wi]!;
    [...w].forEach((ch, ci) => {
      const g = el('span');
      split(ch).forEach((j, k) => {
        const s = el('span', '', SYM.get(j) ?? '?');
        const idx = ci * 2 + k;
        s.style.opacity = idx < got.length ? '0.4' : '1';
        if (idx === got.length) s.style.textDecoration = 'underline';
        g.appendChild(s);
      });
      code.appendChild(g);
    });
    ans.textContent = join(got) || '—';
    nextB.disabled = got.length < want.length || wi >= T.words.length - 1;
  };
  const start = (i: number): void => {
    wi = i;
    want = [...T.words[wi]!].flatMap(split);
    got = [];
    res.set('info', fill(T.now, { s: SYM.get(want[0]!) ?? '' }));
    draw();
  };
  for (const [j, s] of T.table) {
    const b = el('button', 'mk-btn');
    b.type = 'button';
    b.style.cssText = 'margin:0;padding:4px 0;min-height:44px;display:flex;flex-direction:column;align-items:center;line-height:1.1';
    const a = el('span', '', s);
    a.style.fontSize = '18px';
    const c = el('span', '', j);
    c.style.cssText = 'font-size:15px;font-weight:900';
    b.append(a, c);
    b.addEventListener('click', () => {
      if (got.length >= want.length) return;
      const need = want[got.length]!;
      const sym = SYM.get(need) ?? '';
      if (j !== need) {
        res.set('bad', fill(T.wrong, { s: sym, k: j, t: s }));
        return;
      }
      got.push(j);
      if (got.length === want.length) res.set('ok', wi === T.words.length - 1 ? `${fill(T.ok, { w: T.words[wi]! })} ${T.allDone}` : fill(T.ok, { w: T.words[wi]! }));
      else res.set('info', fill(T.now, { s: SYM.get(want[got.length]!) ?? '' }));
      draw();
    });
    cells.push(b);
    grid.appendChild(b);
  }
  eraseB.addEventListener('click', () => {
    got.pop();
    if (want.length) res.set('info', fill(T.now, { s: SYM.get(want[got.length]!) ?? '' }));
    draw();
  });
  nextB.addEventListener('click', () => start(Math.min(T.words.length - 1, wi + 1)));
  againB.addEventListener('click', () => start(0));
  start(0);
}
