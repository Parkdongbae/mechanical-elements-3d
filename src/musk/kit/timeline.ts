// 로비 「연표」 조작 칸(공용 부품): 두 탭(연표 / ○○가 한 말) 또는 세 탭(연표 / ○○가 한 말 / △△가 한 말).
// 일론 머스크 박물관·정주영 박물관(두 탭), 이병철·이건희 박물관(세 탭)이 함께 쓴다.
// 세 탭: text.tabs 에 이름 셋, text.quoteTabs 에 말 탭마다 윗글·소개, content.quoteTab(q) 로 말마다 들어갈 탭(1 또는 2)을 준다.
//   말 탭에는 그 탭의 말만 점(넘기기)으로 보이고, 번호도 탭 안에서 센다. 넘기기 순서는 박물관 로비 코드가 정한다.
// 연표 탭 = 사건 카드 + 「무엇이 달랐나」 세 줄(없으면 숨김) + 전해지는 이야기(있을 때) + 함께 알아 둘 것 + 관련 명언 한 줄 + 연도 막대(아래 고정).
// 명언 탭 = 큰 따옴표 카드(말 + 영어 원문(있을 때) + 언제·어디서) + 이어지는 사건 꼬리표 + 넘기기(아래 고정).
// 글은 모두 박물관의 lobbyData 에서 TimelineContent 로 넘겨받는다.

import { css } from './text';

/** 「무엇이 달랐나」 세 줄 + 함께 알아 둘 것 */
export interface TimelineDiff {
  /** ① 그때(없으면 줄을 뺀다) */
  before?: string;
  /** ① 줄 이름: 근거가 확인된 통념이면 「그때 흔한 생각」, 아니면 「그때는」(배경 설명) */
  beforeLabel?: string;
  /** ② 다르게 한 것 */
  did: string;
  didLabel?: string;
  /** ③ 그래서 달라진 것(확인된 결과) */
  after: string;
  afterLabel?: string;
  /** ④ 다른 사람·회사의 기여, 실패·논란, 아직 계획인 것 */
  also?: string;
}

export interface TimelineEvent {
  year: string;
  title: string;
  note: string;
  /** 이 사건과 이어지는 관(없으면 null) */
  hall: string | null;
  /** 없으면 「무엇이 달랐나」 칸을 숨긴다(근거가 없는 사건은 억지로 채우지 않는다) */
  diff?: TimelineDiff;
  /** 확인된 사실과 따로 보이는 「전해지는 이야기」 */
  tale?: { label: string; text: string };
  /** 「함께 알아 둘 것」(diff 가 없을 때도 쓸 수 있다) */
  also?: string;
}

/** 박물관 인물이 한 말(출처를 확인한 것만) */
export interface MuseumQuote {
  /** 우리말 */
  ko: string;
  /** 영어 원문. null 이면 원문 대신 enNote(없으면 칸을 숨긴다) */
  en: string | null;
  enNote?: string;
  /** 언제·어디서(책 이름·말한 자리) */
  when: string;
  /** 오해하지 않게 붙이는 앞뒤 사정(사실만) */
  context?: string;
  /** 이어지는 연표 사건(번호) */
  event?: number;
  /** 이 말의 색(이어지는 관의 주제색, 없으면 금색) */
  hall: string | null;
}

/** 연표 창 글 */
export interface TimelineText {
  timelineIntro: string[];
  /** 탭 이름: [연표, 말] 또는 [연표, 말 1, 말 2] */
  tabs: string[];
  /** 말 탭이 둘 이상일 때 탭마다 다른 글(tabs[1] 부터 차례로). 없으면 quoteKicker·quoteIntro·quoteRef 를 쓴다 */
  quoteTabs?: { kicker: string; intro: string; ref?: string }[];
  diffTitle: string;
  diffSub: string;
  didLabel: string;
  afterLabel: string;
  alsoLabel: string;
  quoteRef: string;
  quoteRefGo: string;
  yearLabel: string;
  prev: string;
  next: string;
  quoteKicker: string;
  quoteIntro: string;
  quoteTag: string;
  quoteEn: string;
  quoteEvent: (year: string, title: string) => string;
  quoteEventGo: string;
  quoteWall: string;
  wallKicker: string;
}

export interface TimelineContent {
  timeline: TimelineEvent[];
  quotes: MuseumQuote[];
  text: TimelineText;
  quoteColor(q: MuseumQuote): number;
  /** 말이 들어갈 탭 번호(1부터). 없으면 모든 말이 1번 탭 */
  quoteTab?(q: MuseumQuote): number;
}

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

export function buildTimelineUI(body: HTMLElement, content: TimelineContent, h: TimelineUIHandlers): TimelineUI {
  const { timeline: TIMELINE, quotes: QUOTES, text: LOBBY_TEXT, quoteColor } = content;
  const tabOf = (q: MuseumQuote): number => content.quoteTab?.(q) ?? 1;
  /** 말 탭 t(1부터)의 글 */
  const qtText = (t: number): { kicker: string; intro: string; ref: string } => {
    const o = LOBBY_TEXT.quoteTabs?.[t - 1];
    return { kicker: o?.kicker ?? LOBBY_TEXT.quoteKicker, intro: o?.intro ?? LOBBY_TEXT.quoteIntro, ref: o?.ref ?? o?.kicker ?? LOBBY_TEXT.quoteRef };
  };
  let qt = 1;
  const root = el('div', 'mk-tl');
  body.appendChild(root);

  // ── 탭 ──
  const tabs = el('div', 'mk-tl-tabs');
  tabs.setAttribute('role', 'tablist');
  if (LOBBY_TEXT.tabs.length > 2) tabs.classList.add('is-3');
  const tabBtns = LOBBY_TEXT.tabs.map((label, t) => {
    const b = el('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    if (t >= 1) b.innerHTML = `<i class="mk-tl-tabq">${QUOTE_MARK}</i>`;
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
  // 전해지는 이야기(확인된 사실과 따로)
  const tale = el('section', 'mk-tl-tale');
  const taleLab = el('b');
  const taleTxt = el('p');
  tale.append(taleLab, taleTxt);
  tale.hidden = true;
  p0.appendChild(tale);
  // 「무엇이 달랐나」가 없는 사건의 「함께 알아 둘 것」
  const also2 = el('p', 'mk-tl-also is-solo');
  const also2Txt = el('span');
  also2.append(el('b', '', LOBBY_TEXT.alsoLabel), also2Txt);
  also2.hidden = true;
  p0.appendChild(also2);

  const qref = el('button', 'mk-tl-qref');
  qref.type = 'button';
  const qrefMark = el('i');
  qrefMark.innerHTML = QUOTE_MARK;
  const qrefTxt = el('span');
  const qrefFoot = el('small', '', `${LOBBY_TEXT.quoteRef} · ${LOBBY_TEXT.quoteRefGo} ›`);
  const qrefLabel = (q: MuseumQuote): string => `${LOBBY_TEXT.quoteTabs ? qtText(tabOf(q)).ref : LOBBY_TEXT.quoteRef} · ${LOBBY_TEXT.quoteRefGo} ›`;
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
  const qIntro = el('p', 'mk-tl-intro', LOBBY_TEXT.quoteIntro);
  p1.appendChild(qIntro);
  const fig = el('figure', 'mk-q');
  const mark = el('div', 'mk-q-mark');
  mark.innerHTML = QUOTE_MARK;
  const head = el('div', 'mk-q-head');
  const qNo = el('span', 'mk-q-no');
  const qKicker = el('span', 'mk-q-kicker', LOBBY_TEXT.quoteKicker);
  head.append(qKicker, el('span', 'mk-q-tag', LOBBY_TEXT.quoteTag), qNo);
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
      p1.hidden = t === 0;
      if (t >= 1) {
        qt = t;
        if (LOBBY_TEXT.quoteTabs) {
          qIntro.textContent = qtText(t).intro;
          qKicker.textContent = qtText(t).kicker;
        }
        dotBtns.forEach((d, k) => (d.hidden = tabOf(QUOTES[k]!) !== qt));
      }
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
      diff.hidden = !d;
      if (d) {
        sBefore.li.hidden = !d.before;
        sBefore.lab.textContent = d.beforeLabel ?? '';
        sBefore.txt.textContent = d.before ?? '';
        sDid.lab.textContent = d.didLabel ?? LOBBY_TEXT.didLabel;
        sDid.txt.textContent = d.did;
        sAfter.lab.textContent = d.afterLabel ?? LOBBY_TEXT.afterLabel;
        sAfter.txt.textContent = d.after;
        also.hidden = !d.also;
        alsoTxt.textContent = d.also ?? '';
      }
      tale.hidden = !e.tale;
      taleLab.textContent = e.tale?.label ?? '';
      taleTxt.textContent = e.tale?.text ?? '';
      also2.hidden = !e.also;
      also2Txt.textContent = e.also ?? '';
      qrefIdx = QUOTES.findIndex((q) => q.event === i);
      qref.hidden = qrefIdx < 0;
      if (qrefIdx >= 0) {
        const q = QUOTES[qrefIdx]!;
        qref.style.setProperty('--q-c', css(quoteColor(q)));
        qrefTxt.textContent = `“${q.ko}”`;
        qrefFoot.textContent = qrefLabel(q);
      }
      go.textContent = goText;
      range.value = String(i);
      paintRange();
      pop(card);
      if (d) pop(diff);
      if (!p0.hidden) body.scrollTop = 0;
    },
    setQuote(q, onWall) {
      const it = QUOTES[q]!;
      fig.style.setProperty('--q-c', css(quoteColor(it)));
      const group = QUOTES.map((_, k) => k).filter((k) => tabOf(QUOTES[k]!) === tabOf(it));
      qNo.textContent = `${group.indexOf(q) + 1} / ${group.length}`;
      if (LOBBY_TEXT.quoteTabs) qKicker.textContent = qtText(tabOf(it)).kicker;
      ko.textContent = it.ko;
      ctx.hidden = !it.context;
      ctx.textContent = it.context ?? '';
      enTxt.textContent = it.en ? `“${it.en}”` : (it.enNote ?? '');
      enBox.classList.toggle('is-note', !it.en);
      enBox.hidden = !it.en && !it.enNote;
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
