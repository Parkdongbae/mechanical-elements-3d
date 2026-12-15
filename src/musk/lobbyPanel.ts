// 로비 「머스크 사업 연표」 조작 칸: 두 탭(연표 / 머스크가 한 말).
// 연표 탭 = 사건 카드 + 「무엇이 달랐나」 세 줄 + 함께 알아 둘 것 + 관련 명언 한 줄 + 연도 막대(아래 고정).
// 명언 탭 = 큰 따옴표 카드(옮긴 말 + 영어 원문 + 언제·어디서) + 이어지는 사건 꼬리표 + 넘기기(아래 고정).
// 글은 모두 lobbyData.ts 에서 가져온다.

import { TIMELINE, QUOTES, LOBBY_TEXT } from './lobbyData';
import { quoteColor } from './lobbyQuotes';
import { css } from './kit/text';

export interface TimelineUIHandlers {
  tab(t: number): void;
  year(i: number): void;
  prev(): void;
  next(): void;
  toQuote(q: number): void;
  qprev(): void;
  qnext(): void;
  qpick(q: number): void;
  toEvent(i: number): void;
}

export interface TimelineUI {
  showTab(t: number): void;
  setEvent(i: number, go: string, color: number): void;
  setQuote(q: number, onWall: boolean): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

const ARROW_L = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ARROW_R = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** 큰 따옴표 그림(글꼴에 기대지 않게 직접 그린 모양) */
const QUOTE_MARK =
  '<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M4 46V30C4 14 11 5 25 2l2 6c-7 3-10 8-10 14h9v24H4zm34 0V30c0-16 7-25 21-28l2 6c-7 3-10 8-10 14h9v24H38z" fill="currentColor"/></svg>';

function navButton(svg: string, label: string, fn: () => void): HTMLButtonElement {
  const b = el('button', 'mk-tl-arrow');
  b.type = 'button';
  b.innerHTML = svg;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', fn);
  return b;
}

export function buildTimelineUI(body: HTMLElement, h: TimelineUIHandlers): TimelineUI {
  const root = el('div', 'mk-tl');
  body.appendChild(root);

  // ── 탭 ──
  const tabs = el('div', 'mk-tl-tabs');
  tabs.setAttribute('role', 'tablist');
  const tabBtns = LOBBY_TEXT.tabs.map((label, t) => {
    const b = el('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    if (t === 1) b.innerHTML = `<i class="mk-tl-tabq">${QUOTE_MARK}</i>`;
    b.append(document.createTextNode(label));
    b.addEventListener('click', () => h.tab(t));
    tabs.appendChild(b);
    return b;
  });
  root.appendChild(tabs);

  // ── 연표 탭 ──
  const p0 = el('div', 'mk-tl-pane');
  const card = el('div', 'mk-exp-card mk-tl-card');
  const cYear = el('strong');
  const cTitle = el('b');
  const cNote = el('p');
  card.append(cYear, cTitle, cNote);
  p0.appendChild(card);

  const diff = el('section', 'mk-tl-diff');
  const dh = el('header');
  dh.append(el('h3', '', LOBBY_TEXT.diffTitle), el('small', '', LOBBY_TEXT.diffSub));
  diff.appendChild(dh);
  const steps = el('ol', 'mk-tl-steps');
  const mkStep = (cls: string): { li: HTMLLIElement; lab: HTMLElement; txt: HTMLElement } => {
    const li = el('li', cls);
    const lab = el('span', 'mk-tl-lab');
    const txt = el('p');
    li.append(lab, txt);
    steps.appendChild(li);
    return { li, lab, txt };
  };
  const sBefore = mkStep('is-before');
  const sDid = mkStep('is-did');
  const sAfter = mkStep('is-after');
  diff.appendChild(steps);
  const also = el('p', 'mk-tl-also');
  const alsoTxt = el('span');
  also.append(el('b', '', LOBBY_TEXT.alsoLabel), alsoTxt);
  diff.appendChild(also);
  p0.appendChild(diff);

  const qref = el('button', 'mk-tl-qref');
  qref.type = 'button';
  const qrefMark = el('i');
  qrefMark.innerHTML = QUOTE_MARK;
  const qrefTxt = el('span');
  const qrefFoot = el('small', '', `${LOBBY_TEXT.quoteRef} · ${LOBBY_TEXT.quoteRefGo} ›`);
  qref.append(qrefMark, qrefTxt, qrefFoot);
  p0.appendChild(qref);
  let qrefIdx = -1;
  qref.addEventListener('click', () => qrefIdx >= 0 && h.toQuote(qrefIdx));

  const go = el('p', 'mk-tl-go');
  p0.appendChild(go);
  p0.appendChild(el('p', 'mk-tl-intro is-foot', LOBBY_TEXT.timelineIntro.join(' ')));

  const nav0 = el('div', 'mk-tl-nav');
  const range = el('input');
  range.type = 'range';
  range.min = '0';
  range.max = String(TIMELINE.length - 1);
  range.step = '1';
  range.setAttribute('aria-label', LOBBY_TEXT.yearLabel);
  const rangeWrap = el('label', 'mk-exp-slider mk-tl-range');
  const rangeEnds = el('span', 'mk-exp-sl-ends');
  rangeEnds.append(el('span', '', TIMELINE[0]!.year), el('span', '', TIMELINE[TIMELINE.length - 1]!.year));
  rangeWrap.append(range, rangeEnds);
  range.addEventListener('input', () => {
    paintRange();
    h.year(Number(range.value));
  });
  const paintRange = (): void => range.style.setProperty('--k', `${(Number(range.value) / (TIMELINE.length - 1)) * 100}%`);
  nav0.append(navButton(ARROW_L, LOBBY_TEXT.prev, h.prev), rangeWrap, navButton(ARROW_R, LOBBY_TEXT.next, h.next));
  p0.appendChild(nav0);
  root.appendChild(p0);

  // ── 명언 탭 ──
  const p1 = el('div', 'mk-tl-pane');
  p1.appendChild(el('p', 'mk-tl-intro', LOBBY_TEXT.quoteIntro));
  const fig = el('figure', 'mk-q');
  const mark = el('div', 'mk-q-mark');
  mark.innerHTML = QUOTE_MARK;
  const head = el('div', 'mk-q-head');
  const qNo = el('span', 'mk-q-no');
  head.append(el('span', 'mk-q-kicker', LOBBY_TEXT.quoteKicker), el('span', 'mk-q-tag', LOBBY_TEXT.quoteTag), qNo);
  const ko = el('blockquote', 'mk-q-ko');
  const ctx = el('p', 'mk-q-ctx');
  const enBox = el('div', 'mk-q-en');
  const enLab = el('small', '', LOBBY_TEXT.quoteEn);
  const enTxt = el('p');
  enTxt.lang = 'en';
  enBox.append(enLab, enTxt);
  const when = el('figcaption', 'mk-q-when');
  const wall = el('p', 'mk-q-wall', LOBBY_TEXT.quoteWall);
  const ev = el('button', 'mk-q-ev');
  ev.type = 'button';
  let evIdx = -1;
  ev.addEventListener('click', () => evIdx >= 0 && h.toEvent(evIdx));
  fig.append(mark, head, ko, ctx, enBox, when, wall, ev);
  p1.appendChild(fig);
  const nav1 = el('div', 'mk-tl-nav');
  const dots = el('div', 'mk-q-dots');
  const dotBtns = QUOTES.map((_, i) => {
    const d = el('button');
    d.type = 'button';
    d.setAttribute('aria-label', `${i + 1} / ${QUOTES.length}`);
    d.style.setProperty('--q-c', css(quoteColor(QUOTES[i]!)));
    d.addEventListener('click', () => h.qpick(i));
    dots.appendChild(d);
    return d;
  });
  nav1.append(navButton(ARROW_L, LOBBY_TEXT.prev, h.qprev), dots, navButton(ARROW_R, LOBBY_TEXT.next, h.qnext));
  p1.appendChild(nav1);
  root.appendChild(p1);

  const pop = (e: HTMLElement): void => {
    e.classList.remove('pop');
    void e.offsetWidth;
    e.classList.add('pop');
  };

  return {
    showTab(t) {
      tabBtns.forEach((b, k) => {
        b.classList.toggle('is-on', k === t);
        b.setAttribute('aria-selected', String(k === t));
      });
      p0.hidden = t !== 0;
      p1.hidden = t !== 1;
      body.scrollTop = 0;
    },
    setEvent(i, goText, color) {
      const e = TIMELINE[i]!;
      const c = css(color);
      root.style.setProperty('--tl-c', c);
      cYear.textContent = e.year;
      cTitle.textContent = e.title;
      cNote.textContent = e.note;
      const d = e.diff;
      sBefore.li.hidden = !d.before;
      sBefore.lab.textContent = d.beforeLabel ?? '';
      sBefore.txt.textContent = d.before ?? '';
      sDid.lab.textContent = d.didLabel ?? LOBBY_TEXT.didLabel;
      sDid.txt.textContent = d.did;
      sAfter.lab.textContent = d.afterLabel ?? LOBBY_TEXT.afterLabel;
      sAfter.txt.textContent = d.after;
      also.hidden = !d.also;
      alsoTxt.textContent = d.also ?? '';
      qrefIdx = QUOTES.findIndex((q) => q.event === i);
      qref.hidden = qrefIdx < 0;
      if (qrefIdx >= 0) {
        const q = QUOTES[qrefIdx]!;
        qref.style.setProperty('--q-c', css(quoteColor(q)));
        qrefTxt.textContent = `“${q.ko}”`;
      }
      go.textContent = goText;
      range.value = String(i);
      paintRange();
      pop(card);
      pop(diff);
      if (!p0.hidden) body.scrollTop = 0;
    },
    setQuote(q, onWall) {
      const it = QUOTES[q]!;
      fig.style.setProperty('--q-c', css(quoteColor(it)));
      qNo.textContent = `${q + 1} / ${QUOTES.length}`;
      ko.textContent = it.ko;
      ctx.hidden = !it.context;
      ctx.textContent = it.context ?? '';
      enTxt.textContent = it.en ? `“${it.en}”` : (it.enNote ?? '');
      enBox.classList.toggle('is-note', !it.en);
      enLab.hidden = !it.en;
      when.textContent = it.when;
      wall.hidden = !onWall;
      evIdx = it.event ?? -1;
      ev.hidden = evIdx < 0;
      if (evIdx >= 0) {
        const e = TIMELINE[evIdx]!;
        ev.innerHTML = '';
        ev.append(el('b', '', LOBBY_TEXT.quoteEvent(e.year, e.title)), el('span', '', `${LOBBY_TEXT.quoteEventGo} ›`));
      }
      dotBtns.forEach((d, k) => d.classList.toggle('is-on', k === q));
      pop(fig);
      if (!p1.hidden) body.scrollTop = 0;
    }
  };
}
