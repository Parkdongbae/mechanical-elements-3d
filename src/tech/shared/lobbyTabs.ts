// 기술 박물관 로비 가운데 창(일곱 박물관 공용): 세 탭 「연표」/「발명가」/「사진 출처」(docs/tech-museum-prd.md 1절 로비 공통).
//  연표 탭: 거르기(전체 / 우리나라만 / 관별) + 사건 카드(연도·제목·한 줄 → 그때는 → 이렇게 했어요 → 그래서 + 함께 알아 둘 것 + 관) + 연도 줄(누르면 그 사건)
//  발명가 탭: 거르기(전체 / 관별) + 이름·연도·한 일·관 카드(초상 없음, 사용자 답). 카드를 누르면 그 관 문을 비춘다(로비 코드가 handlers.inventor 로)
//  사진 출처 탭: 머리글 + 라이선스 풀이 + 사진 표(사진 이름 / 어느 전시대 / 저작자 / 라이선스 / 원본 주소 / 고친 내용). 표가 비면 empty 글
// 글은 모두 박물관의 lobbyData 에서 받는다(여기에는 글을 두지 않는다 — 탭 구조만).
// 쓰는 법: const ui = buildLobbyTabs(x.panel.body, content, { tab, event, inventor }); ui.showTab(0); ui.setEvent(i)

import { css } from '../../musk/kit/text';
import { licenseLabel, type PhotoInfo } from './photo';

export interface TechEvent {
  year: string;
  title: string;
  /** 한 줄 */
  line: string;
  before?: string;
  did: string;
  after?: string;
  also?: string;
  /** 이어지는 관 id(없으면 null) */
  hall: string | null;
  /** 우리나라에서 있었던 일 */
  korea?: boolean;
}

export interface TechInventor {
  name: string;
  year: string;
  did: string;
  hall: string;
  /** 줄 아래 「함께 알아 둘 것」 */
  also?: string;
}

export interface LobbyTabsText {
  tabs: [string, string, string];
  /** 연표 탭 읽는 법 */
  timelineHow: string;
  filterAll: string;
  filterKorea: string;
  koreaTag: string;
  beforeLabel: string;
  didLabel: string;
  afterLabel: string;
  alsoLabel: string;
  hallLabel: string;
  noHall: string;
  prev: string;
  next: string;
  inventorHead: string;
  photoHead: string;
  /** 라이선스 이름 줄 풀이 */
  licenseNotes: string[];
  /** 표 머리: 사진 이름 / 어느 전시대 / 저작자 / 라이선스 / 원본 주소 / 고친 내용 */
  photoCols: [string, string, string, string, string, string];
  /** 표가 비었을 때 */
  photoEmpty: string;
  /** 고친 내용이 없을 때 */
  photoNoEdit: string;
}

export interface LobbyTabsContent {
  events: TechEvent[];
  inventors: TechInventor[];
  photos: readonly PhotoInfo[];
  /** 관 id → 이름·색 */
  halls: { id: string; name: string; short: string; color: number }[];
  /** 전시대 id → 이름(사진 출처 표의 「어느 전시대」, 없으면 id 그대로) */
  stationName?(id: string): string;
  text: LobbyTabsText;
  /** 사건·카드 기본색 */
  color: number;
}

export interface LobbyTabsHandlers {
  tab(t: number): void;
  event(i: number): void;
  inventor(i: number): void;
}

export interface LobbyTabsUI {
  showTab(t: number): void;
  setEvent(i: number): void;
  /** 지금 거르기에서 보이는 사건 번호들 */
  visibleEvents(): number[];
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

const ARROW_L = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ARROW_R = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** 거르기 단추 줄. 고른 값(key)을 onPick 으로 */
function filterRow(items: { key: string; label: string; color?: number }[], onPick: (k: string) => void): { el: HTMLElement; set(k: string): void } {
  const d = el('div', 'tm-filter');
  const set = (k: string): void => d.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('is-on', b.dataset.k === k));
  for (const it of items) {
    const b = el('button', '', it.label);
    b.type = 'button';
    b.dataset.k = it.key;
    if (it.color !== undefined) b.style.setProperty('--tm-hc', css(it.color));
    b.addEventListener('click', () => {
      set(it.key);
      onPick(it.key);
    });
    d.appendChild(b);
  }
  return { el: d, set };
}

export function buildLobbyTabs(body: HTMLElement, c: LobbyTabsContent, h: LobbyTabsHandlers): LobbyTabsUI {
  const T = c.text;
  const hallOf = (id: string | null): LobbyTabsContent['halls'][number] | undefined => c.halls.find((x) => x.id === id);
  const root = el('div', 'tm-tabs-win');
  root.style.setProperty('--tm-c', css(c.color));
  body.appendChild(root);

  // ── 탭 ──
  const tabs = el('div', 'tm-tabs');
  tabs.setAttribute('role', 'tablist');
  const tabBtns = T.tabs.map((label, t) => {
    const b = el('button', '', label);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.addEventListener('click', () => h.tab(t));
    tabs.appendChild(b);
    return b;
  });
  root.appendChild(tabs);

  // ── 연표 ──
  const p0 = el('div', 'tm-pane');
  p0.appendChild(el('p', 'tm-how', T.timelineHow));
  let evFilter = 'all';
  const evRow = filterRow(
    [{ key: 'all', label: T.filterAll }, { key: 'korea', label: T.filterKorea }, ...c.halls.map((x) => ({ key: x.id, label: x.short, color: x.color }))],
    (k) => {
      evFilter = k;
      paintYears();
      const vis = visible();
      if (vis.length && !vis.includes(cur)) h.event(vis[0]!);
      else if (vis.includes(cur)) paintYears();
    }
  );
  p0.appendChild(evRow.el);
  const card = el('article', 'tm-ev');
  const cHead = el('header');
  const cYear = el('strong');
  const cKorea = el('span', 'tm-ev-korea', T.koreaTag);
  const cTitle = el('b');
  cHead.append(cYear, cKorea, cTitle);
  const cLine = el('p', 'tm-ev-line');
  const steps = el('ol', 'tm-ev-steps');
  const mk = (cls: string, lab: string): { li: HTMLLIElement; txt: HTMLElement } => {
    const li = el('li', cls);
    li.appendChild(el('span', 'tm-ev-lab', lab));
    const txt = el('p');
    li.appendChild(txt);
    steps.appendChild(li);
    return { li, txt };
  };
  const sBefore = mk('is-before', T.beforeLabel);
  const sDid = mk('is-did', T.didLabel);
  const sAfter = mk('is-after', T.afterLabel);
  const also = el('p', 'tm-ev-also');
  const alsoTxt = el('span');
  also.append(el('b', '', T.alsoLabel), alsoTxt);
  const go = el('p', 'tm-ev-go');
  card.append(cHead, cLine, steps, also, go);
  p0.appendChild(card);
  const nav = el('div', 'tm-ev-nav');
  const prev = el('button', 'tm-arrow');
  prev.type = 'button';
  prev.innerHTML = ARROW_L;
  prev.setAttribute('aria-label', T.prev);
  const next = el('button', 'tm-arrow');
  next.type = 'button';
  next.innerHTML = ARROW_R;
  next.setAttribute('aria-label', T.next);
  const years = el('div', 'tm-years');
  const yearBtns = c.events.map((e, i) => {
    const b = el('button', e.korea ? 'is-korea' : '', e.year);
    b.type = 'button';
    b.style.setProperty('--tm-hc', css(hallOf(e.hall)?.color ?? c.color));
    b.addEventListener('click', () => h.event(i));
    years.appendChild(b);
    return b;
  });
  nav.append(prev, years, next);
  p0.appendChild(nav);
  root.appendChild(p0);

  const visible = (): number[] =>
    c.events.map((_, i) => i).filter((i) => {
      const e = c.events[i]!;
      return evFilter === 'all' || (evFilter === 'korea' ? !!e.korea : e.hall === evFilter);
    });
  let cur = 0;
  const step = (d: number): void => {
    const vis = visible();
    if (!vis.length) return;
    const at = vis.indexOf(cur);
    const k = at < 0 ? 0 : Math.max(0, Math.min(vis.length - 1, at + d));
    if (vis[k] !== cur) h.event(vis[k]!);
  };
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  const paintYears = (): void => {
    const vis = new Set(visible());
    yearBtns.forEach((b, i) => {
      b.hidden = !vis.has(i);
      b.classList.toggle('is-on', i === cur);
    });
  };

  // ── 발명가 ──
  const p1 = el('div', 'tm-pane');
  p1.appendChild(el('p', 'tm-how', T.inventorHead));
  const invList = el('div', 'tm-inv');
  const invCards = c.inventors.map((v, i) => {
    const hl = hallOf(v.hall);
    const b = el('button', 'tm-inv-card');
    b.type = 'button';
    b.style.setProperty('--tm-hc', css(hl?.color ?? c.color));
    const head = el('span', 'tm-inv-head');
    head.append(el('strong', '', v.name), el('small', '', v.year));
    b.append(head, el('span', 'tm-inv-did', v.did), el('span', 'tm-inv-hall', hl?.name ?? ''));
    if (v.also) {
      const a = el('span', 'tm-inv-also');
      a.append(el('b', '', T.alsoLabel), el('span', '', v.also));
      b.appendChild(a);
    }
    b.addEventListener('click', () => {
      invCards.forEach((o) => o.classList.toggle('is-on', o === b));
      h.inventor(i);
    });
    invList.appendChild(b);
    return b;
  });
  const invRow = filterRow([{ key: 'all', label: T.filterAll }, ...c.halls.map((x) => ({ key: x.id, label: x.short, color: x.color }))], (k) => {
    invCards.forEach((b, i) => (b.hidden = k !== 'all' && c.inventors[i]!.hall !== k));
  });
  invRow.set('all');
  p1.append(invRow.el, invList);
  root.appendChild(p1);

  // ── 사진 출처 ──
  const p2 = el('div', 'tm-pane');
  p2.appendChild(el('p', 'tm-how', T.photoHead));
  const lic = el('ul', 'tm-lic');
  for (const n of T.licenseNotes) lic.appendChild(el('li', '', n));
  p2.appendChild(lic);
  if (!c.photos.length) p2.appendChild(el('p', 'tm-photo-empty', T.photoEmpty));
  else {
    const list = el('div', 'tm-ptable');
    for (const p of c.photos) {
      const row = el('div', 'tm-prow');
      const cell = (k: number, v: string, cls = ''): void => {
        const d = el('div', `tm-pcell ${cls}`);
        d.append(el('small', '', T.photoCols[k]), el('span', '', v));
        row.appendChild(d);
      };
      cell(0, p.title, 'is-title');
      cell(1, p.station ? (c.stationName?.(p.station) ?? p.station) : '—');
      cell(2, p.author);
      cell(3, licenseLabel(p.license));
      const src = el('div', 'tm-pcell is-src');
      const a = el('a', '', p.source.replace(/^https?:\/\//, ''));
      a.href = p.source;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      src.append(el('small', '', T.photoCols[4]), a);
      row.appendChild(src);
      cell(5, p.edit ?? T.photoNoEdit);
      list.appendChild(row);
    }
    p2.appendChild(list);
  }
  root.appendChild(p2);

  const panes = [p0, p1, p2];
  evRow.set('all');
  return {
    showTab(t) {
      tabBtns.forEach((b, k) => {
        b.classList.toggle('is-on', k === t);
        b.setAttribute('aria-selected', String(k === t));
      });
      panes.forEach((p, k) => (p.hidden = k !== t));
      body.scrollTop = 0;
    },
    setEvent(i) {
      const e = c.events[i];
      if (!e) return;
      cur = i;
      const hl = hallOf(e.hall);
      card.style.setProperty('--tm-hc', css(hl?.color ?? c.color));
      cYear.textContent = e.year;
      cKorea.hidden = !e.korea;
      cTitle.textContent = e.title;
      cLine.textContent = e.line;
      sBefore.li.hidden = !e.before;
      sBefore.txt.textContent = e.before ?? '';
      sDid.txt.textContent = e.did;
      sAfter.li.hidden = !e.after;
      sAfter.txt.textContent = e.after ?? '';
      also.hidden = !e.also;
      alsoTxt.textContent = e.also ?? '';
      go.textContent = hl ? `${T.hallLabel}: ${hl.name}` : T.noHall;
      paintYears();
      // 해 단추 줄만 가로로 옮긴다(scrollIntoView 는 창 전체를 세로로도 움직여 탭 줄이 글을 덮는다)
      const yb = yearBtns[i];
      if (yb) years.scrollLeft = yb.offsetLeft - years.offsetLeft - years.clientWidth / 2 + yb.offsetWidth / 2;
      card.classList.remove('pop');
      void card.offsetWidth;
      card.classList.add('pop');
    },
    visibleEvents: visible
  };
}
