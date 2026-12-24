// net-web 월드 와이드 웹: 위층(웹 층: 문서 카드와 연결 고리) · 가운데(브라우저 창) · 아래층(인터넷 길: 조각이 오감).
// 체험 — 쉬움: 연결 고리를 눌러 문서 네 장 사이를 건너다니기 / 보통: 「웹일까, 인터넷일까」 카드 분류 / 전자 우편 주소(@) 만들기.
// 문서 글은 data.ts 의 웹 설명 문장 그대로(text.ts 가 가져옴). 첫 웹 사이트 주소(info.cern.ch)만 실제 주소, 나머지는 연습용.
// 모형은 원리 그림(실제 모습·크기와 달라요).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, WEB_COLOR, PACKET, OK_COLOR, BAD_COLOR, light, statusLine, Demo, Exp, addStation, addNote, woodPlinth, pickOn } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { DOCS, T, type Doc } from './text';
import { type Part, addPhoto, box, el, loc, panelView, stand, tagGate, wrapText } from '../bits/util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';
import { allSeen, mailAddress, sortRight } from './logic';

const S = TEXT.web.web;
const SLOT = SLOTS['net-web']!;
const SCREEN = '#07141a';
const CYAN = '#7fe8ff';
const BASE = 'home';

const docOf = (id: string): Doc => DOCS.find((d) => d.id === id)!;
/** 웹 층 그림판(1140×630)의 문서 카드 자리 */
const CARD: Record<string, { x: number; y: number; w: number; h: number }> = {
  home: { x: 70, y: 70, w: 330, h: 190 },
  start: { x: 740, y: 70, w: 330, h: 190 },
  browser: { x: 70, y: 370, w: 330, h: 190 },
  open: { x: 740, y: 370, w: 330, h: 190 }
};
const SORT_KEYS = ['doc', 'browser', 'mail', 'piece', 'road'] as const;

interface LinkRect {
  x: number;
  y: number;
  w: number;
  h: number;
  to: string | null;
}

export function buildWebStation(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.7, 0.5, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;
  box(3.4, 1.9, 0.06, M.steel, 0, 0.95, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 1.92, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 0.0, -0.42, st);

  const state = {
    mode: 0 as 0 | 1 | 2,
    cur: BASE,
    seen: new Set<string>([BASE]),
    done0: false,
    sort: new Array<boolean | null>(SORT_KEYS.length).fill(null),
    sortOk: false,
    person: 0,
    computer: 0,
    made: false,
    sent: false,
    fetch: 0,
    fetchDir: -1 as 1 | -1,
    dead: false
  };
  let linkRects: LinkRect[] = [];

  const browser = new Board(750, 630, 1.25, 1.05, () => {}, 0.85);
  browser.mesh.position.set(-1.0, 1.32, -0.385);
  const webLayer = new Board(1140, 630, 1.9, 1.05, () => {}, 0.85);
  webLayer.mesh.position.set(0.72, 1.32, -0.385);
  const netLayer = new Board(1900, 300, 3.1, 0.49, () => {}, 0.85);
  netLayer.mesh.position.set(0, 0.45, -0.385);
  dyn.add(browser.mesh, webLayer.mesh, netLayer.mesh);
  // 아래층 길을 오가는 조각(작은 상자 여섯 개)
  const pk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.07, 0.04), c.M.packet, 6);
  pk.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pk.frustumCulled = false;
  dyn.add(pk);
  const dm = new THREE.Object3D();
  const placePk = (): void => {
    for (let i = 0; i < 6; i++) {
      if (state.fetch <= 0) dm.scale.setScalar(0.0001);
      else {
        const lead = 1.4 - state.fetch;
        const u = Math.min(1, Math.max(0, (lead - i * 0.11) / 0.9));
        const x = state.fetchDir === -1 ? 1.2 - u * 2.4 : -1.2 + u * 2.4;
        dm.position.set(x, 0.45, -0.34);
        dm.scale.setScalar(u > 0 && u < 1 ? 1 : 0.0001);
      }
      dm.updateMatrix();
      pk.setMatrixAt(i, dm.matrix);
    }
    pk.instanceMatrix.needsUpdate = true;
  };

  const frame = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    g.fillStyle = SCREEN;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a24a';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
  };

  const drawBrowser = (): void => {
    browser.setDraw((g, w, h) => {
      g.fillStyle = '#e9f3f0';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#c3d3ce';
      g.fillRect(0, 0, w, 64);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
      linkRects = [];
      g.textBaseline = 'middle';
      if (state.mode === 0) {
        const d = docOf(state.cur);
        g.fillStyle = '#ffffff';
        g.fillRect(16, 10, w - 32, 44);
        g.fillStyle = '#16323a';
        g.textAlign = 'left';
        g.font = `700 25px ${FONT}`;
        g.fillText(state.dead ? '—' : d.addr, 28, 33);
        g.fillStyle = '#16323a';
        g.font = `800 36px ${FONT}`;
        g.fillText(state.dead ? S.deadLink : d.title, 28, 100, w - 56);
        g.font = `500 26px ${FONT}`;
        g.fillStyle = '#243d44';
        let y = 150;
        if (!state.dead) y = wrapText(g, d.body.join(' '), 28, y, w - 56, 34, 9);
        // 연결 고리(파란 밑줄)
        let ly = Math.max(y + 10, 420);
        g.font = `800 28px ${FONT}`;
        d.links.forEach((l, i) => {
          const tw = g.measureText(l.text).width;
          const x = 28 + (i % 2) * 360;
          if (i % 2 === 0 && i > 0) ly += 52;
          g.fillStyle = l.to === null ? '#8a6a6a' : '#1a58c8';
          g.fillText(l.text, x, ly);
          g.fillRect(x, ly + 18, tw, 3);
          linkRects.push({ x: x - 6, y: ly - 22, w: tw + 12, h: 48, to: l.to });
        });
      } else if (state.mode === 1) {
        g.fillStyle = '#16323a';
        g.textAlign = 'center';
        g.font = `800 36px ${FONT}`;
        g.fillText(S.sortTitle, w / 2, 100);
        g.font = `700 28px ${FONT}`;
        const cols: [string, number, boolean][] = [[S.sortWeb, w * 0.27, true], [S.sortNet, w * 0.73, false]];
        for (const [name, cx, isWeb] of cols) {
          g.fillStyle = isWeb ? '#dfeefc' : '#e6f6e4';
          g.fillRect(cx - 160, 150, 320, 430);
          g.strokeStyle = isWeb ? '#4a82d8' : '#4aa86a';
          g.lineWidth = 5;
          g.strokeRect(cx - 160, 150, 320, 430);
          g.fillStyle = '#16323a';
          g.font = `800 34px ${FONT}`;
          g.fillText(name, cx, 190);
          let k = 0;
          SORT_KEYS.forEach((key, i) => {
            if (state.sort[i] === isWeb) {
              const right = sortRight(S.sortAnswer[i]!, isWeb);
              g.fillStyle = right ? '#bfe8cd' : '#f6c6c0';
              g.fillRect(cx - 140, 220 + k * 66, 280, 54);
              g.fillStyle = '#16323a';
              g.font = `700 25px ${FONT}`;
              g.fillText(`${S.sortCards[i]}`, cx, 247 + k * 66, 260);
              k++;
            }
            void key;
          });
        }
        g.fillStyle = '#16323a';
        g.font = `600 24px ${FONT}`;
        g.fillText(T.web.sortLeft(state.sort.filter((x) => x === null).length), w / 2, 610);
      } else {
        g.fillStyle = '#16323a';
        g.textAlign = 'left';
        g.font = `800 36px ${FONT}`;
        g.fillText(T.web.mailTitle, 28, 100, w - 56);
        g.font = `700 26px ${FONT}`;
        g.fillText(T.web.to, 28, 190);
        g.fillStyle = '#ffffff';
        g.fillRect(28, 215, w - 56, 80);
        g.strokeStyle = '#4a82d8';
        g.lineWidth = 4;
        g.strokeRect(28, 215, w - 56, 80);
        g.fillStyle = state.made ? '#16323a' : '#7a8a88';
        g.font = `800 40px ${FONT}`;
        g.fillText(state.made ? mailAddress(T.web.persons[state.person]!, T.web.computers[state.computer]!) : `${T.web.persons[state.person]} ? ${T.web.computers[state.computer]}`, 44, 257, w - 90);
        if (state.sent) {
          g.fillStyle = '#1f7a45';
          g.font = `700 28px ${FONT}`;
          g.fillText(T.web.mailBox, 28, 360);
        }
      }
    });
  };

  const drawWebLayer = (): void => {
    webLayer.setDraw((g, w, h) => {
      frame(g, w, h);
      g.fillStyle = '#5dff9a';
      g.font = `800 28px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(T.web.webLayer, 18, 34);
      // 연결 고리(실)
      const mid = (id: string): [number, number] => [CARD[id]!.x + CARD[id]!.w / 2, CARD[id]!.y + CARD[id]!.h / 2];
      const seenLink = (a: string, b: string): boolean => state.seen.has(a) && state.seen.has(b);
      const pairs: [string, string][] = [
        ['home', 'start'], ['home', 'browser'], ['start', 'browser'], ['start', 'open'], ['browser', 'open'], ['open', 'home']
      ];
      g.lineWidth = 5;
      for (const [a, b] of pairs) {
        const [x0, y0] = mid(a);
        const [x1, y1] = mid(b);
        g.strokeStyle = seenLink(a, b) ? 'rgba(127,232,255,0.9)' : 'rgba(127,232,255,0.35)';
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
      // 끊긴 고리(주소 없음): 열린 웹 카드에서 밖으로 짧게
      const [ox, oy] = mid('open');
      g.setLineDash([10, 8]);
      g.strokeStyle = '#ff8f84';
      g.beginPath();
      g.moveTo(ox + 90, oy + 60);
      g.lineTo(ox + 180, oy + 100);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#ff8f84';
      g.font = `800 30px ${FONT}`;
      g.fillText('✕', ox + 182, oy + 112);
      // 카드
      for (const d of DOCS) {
        const r = CARD[d.id]!;
        const cur = state.mode === 0 && d.id === state.cur;
        const seen = state.seen.has(d.id);
        g.fillStyle = cur ? '#274a52' : '#16303a';
        g.fillRect(r.x, r.y, r.w, r.h);
        g.strokeStyle = cur ? '#ffd36a' : seen ? '#4cc47a' : '#587a82';
        g.lineWidth = cur ? 8 : 5;
        g.strokeRect(r.x, r.y, r.w, r.h);
        g.textAlign = 'center';
        g.fillStyle = '#eafff6';
        g.font = `800 32px ${FONT}`;
        g.fillText(d.title, r.x + r.w / 2, r.y + 62, r.w - 24);
        g.font = `600 24px ${FONT}`;
        g.fillStyle = '#9fd6c0';
        g.fillText(d.addr, r.x + r.w / 2, r.y + 112, r.w - 24);
        if (seen) {
          g.fillStyle = '#4cc47a';
          g.font = `800 34px ${FONT}`;
          g.fillText('✓', r.x + r.w - 28, r.y + 34);
        }
      }
    });
  };

  const drawNet = (): void => {
    netLayer.setDraw((g, w, h) => {
      frame(g, w, h);
      g.fillStyle = '#5dff9a';
      g.font = `800 28px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(T.web.netLayer, 20, 34);
      // 길과 갈림길
      const y = h / 2 + 26;
      g.strokeStyle = '#4fa5b8';
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(180, y);
      g.lineTo(w - 190, y);
      g.stroke();
      g.strokeStyle = 'rgba(79,165,184,0.5)';
      g.lineWidth = 8;
      for (const x of [560, 950, 1340]) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 70, y - 70);
        g.lineTo(x + 170, y - 70);
        g.stroke();
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 70, y + 70);
        g.lineTo(x + 170, y + 70);
        g.stroke();
      }
      g.fillStyle = '#16303a';
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 5;
      g.fillRect(40, y - 52, 140, 104);
      g.strokeRect(40, y - 52, 140, 104);
      g.fillRect(w - 190, y - 52, 150, 104);
      g.strokeRect(w - 190, y - 52, 150, 104);
      g.fillStyle = '#eafff6';
      g.font = `700 26px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(S.tags.browser.slice(0, 4), 110, y + 8, 120);
      g.fillText(S.tags.server, w - 115, y + 8, 130);
    });
  };
  const refresh = (): void => {
    drawBrowser();
    drawWebLayer();
    drawNet();
  };

  const ex = new Explode(
    [
      { obj: webLayer.mesh, dir: [0, 1, 0.6], dist: 0.4, label: T.web.webLayer, labelOffset: [0, 0.6, 0.05] },
      { obj: netLayer.mesh, dir: [0, -0.6, 0.8], dist: 0.35, label: T.web.netLayer, labelOffset: [0, -0.32, 0.05] }
    ],
    { bright: c.bright, color: WEB_COLOR, labelH: 0.06 }
  );
  dyn.add(ex.labels);

  const yaw = SLOT.yaw;
  tags.add(S.tags.browser, loc(px, PH, pz, yaw, -1.0, 1.92, -0.3), { yaw, color: WEB_COLOR });
  tags.add(S.tags.doc, loc(px, PH, pz, yaw, 0.2, 1.92, -0.3), { yaw, color: WEB_COLOR });
  tags.add(S.tags.link, loc(px, PH, pz, yaw, 0.72, 1.28, -0.3), { yaw, color: WEB_COLOR });
  tags.add(S.tags.net, loc(px, PH, pz, yaw, 0.0, 0.14, -0.3), { yaw, color: WEB_COLOR });
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.8, pz], { intensity: 95, angle: 0.55, lens: 'cool', color: 0xf2fbff });

  // ── 체험 ──
  const demo = new Demo();
  const gate = tagGate(c, 'net:wtags');
  let status: ReturnType<typeof statusLine> | null = null;
  let modeSeg: { set(i: number): void } | null = null;
  let boxes: [HTMLElement | null, HTMLElement | null, HTMLElement | null] = [null, null, null];
  let browserBody: HTMLElement | null = null;
  let seenEl: HTMLElement | null = null;
  let sortRows: HTMLElement[] = [];
  let sortNote: HTMLElement | null = null;
  let mailOut: HTMLElement | null = null;
  let stopPick: (() => void) | null = null;
  let personSeg: { el: HTMLElement; set(i: number): void } | null = null;
  let compSeg: { el: HTMLElement; set(i: number): void } | null = null;

  const startFetch = (dir: 1 | -1): void => {
    state.fetch = 1.4;
    state.fetchDir = dir;
  };
  const renderDom0 = (): void => {
    if (!browserBody) return;
    const d = docOf(state.cur);
    browserBody.innerHTML = '';
    const addr = el('div', { font: `700 14px ${FONT}`, padding: '6px 10px', borderRadius: '8px', background: 'rgba(127,232,255,0.14)', margin: '2px 0 6px' });
    addr.appendChild(el('span', { opacity: '0.7', marginRight: '8px' }, T.web.address));
    addr.appendChild(el('b', {}, state.dead ? '—' : d.addr));
    browserBody.appendChild(addr);
    browserBody.appendChild(el('div', { font: `800 18px ${FONT}`, margin: '4px 0' }, state.dead ? S.deadLink : d.title));
    if (!state.dead) {
      for (const para of d.body) browserBody.appendChild(el('p', { margin: '4px 0', lineHeight: '1.5' }, para));
    }
    const lw = el('div', { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '8px 0' });
    for (const l of d.links) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-btn';
      b.textContent = l.to === null ? `${l.text} (${T.web.dead})` : l.text;
      b.addEventListener('click', () => {
        demo.stop();
        open(l.to);
      });
      lw.appendChild(b);
    }
    browserBody.appendChild(lw);
    if (seenEl) seenEl.textContent = T.web.seen(state.seen.size, DOCS.length);
  };
  const open = (to: string | null): void => {
    if (to === null) {
      state.dead = true;
      status?.set(S.deadLink, 'bad');
      refresh();
      renderDom0();
      return;
    }
    state.dead = false;
    state.cur = to;
    state.seen.add(to);
    startFetch(-1);
    refresh();
    renderDom0();
    if (allSeen(state.seen, DOCS.map((d) => d.id))) {
      state.done0 = true;
      status?.set(S.okDocs, 'ok');
    } else status?.set(`${T.web.fetching} ${docOf(to).addr}`, 'info');
  };
  const paintSort = (): void => {
    sortRows.forEach((row, i) => {
      const pick = state.sort[i] ?? null;
      row.querySelectorAll('button').forEach((b, k) => b.classList.toggle('is-on', pick !== null && (k === 0) === pick));
      const mark = row.querySelector('.mark') as HTMLElement;
      if (pick === null) mark.textContent = '';
      else mark.textContent = sortRight(S.sortAnswer[i]!, pick) ? '✓' : '✕';
      mark.style.color = pick !== null && sortRight(S.sortAnswer[i]!, pick) ? '#1f7a45' : '#c0392b';
    });
    if (sortNote) sortNote.textContent = T.web.sortLeft(state.sort.filter((x) => x === null).length);
  };
  const pickSort = (i: number, web: boolean): void => {
    state.sort[i] = web;
    const key = SORT_KEYS[i]!;
    const right = sortRight(S.sortAnswer[i]!, web);
    refresh();
    paintSort();
    if (right) status?.set(T.web.sortRight[key], 'ok');
    else if (key === 'mail') status?.set(S.mailWrong, 'bad');
    else status?.set(T.web.sortWrong[key as 'doc' | 'browser' | 'piece' | 'road'], 'bad');
    const all = state.sort.every((v, k) => v !== null && sortRight(S.sortAnswer[k]!, v));
    if (all) {
      state.sortOk = true;
      status?.set(S.okSort, 'ok');
    }
  };
  const setMode = (m: 0 | 1 | 2): void => {
    demo.stop();
    state.mode = m;
    modeSeg?.set(m);
    boxes.forEach((b, i) => {
      if (b) b.style.display = i === m ? '' : 'none';
    });
    refresh();
    if (m === 0) {
      renderDom0();
      status?.set(T.web.startHint, 'info');
    } else if (m === 1) {
      paintSort();
      status?.set(T.web.sortHint, 'info');
    } else status?.set(T.web.mailHint, 'info');
  };
  const resetAll = (): void => {
    state.cur = BASE;
    state.seen = new Set([BASE]);
    state.done0 = false;
    state.dead = false;
    state.sort = new Array<boolean | null>(SORT_KEYS.length).fill(null);
    state.sortOk = false;
    state.made = false;
    state.sent = false;
    state.fetch = 0;
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, `${TEXT.ui.also} — ${S.also}`, S.lowerNote],
    get view() {
      return panelView(px, PH + 0.85, pz, SLOT.yaw, 4.4, 0.45, 0.12);
    },
    notes: ['simple', 'practice'],
    more: S.more,
    orbit: [2.2, 6],
    build(x, p) {
      modeSeg = p.choices([`${T.web.modeEasy} · ${T.web.modes[0]}`, `${T.web.modeNormal} · ${T.web.modes[1]}`, T.web.modes[2]], (i) => setMode(i as 0 | 1 | 2), state.mode);
      status = statusLine(p);
      // ── 연결 고리 따라가기 ──
      const b0 = el('div', {});
      browserBody = el('div', { padding: '8px 10px', border: '2px solid rgba(127,232,255,0.4)', borderRadius: '10px' });
      b0.appendChild(browserBody);
      seenEl = el('div', { fontWeight: '800', margin: '6px 0' });
      b0.appendChild(seenEl);
      const homeBtn = document.createElement('button');
      homeBtn.type = 'button';
      homeBtn.className = 'mk-btn';
      homeBtn.textContent = S.home;
      homeBtn.addEventListener('click', () => {
        demo.stop();
        open(BASE);
      });
      b0.appendChild(homeBtn);
      b0.appendChild(el('p', { margin: '6px 0', opacity: '0.8', fontSize: '13px' }, T.web.practiceAddr));
      // ── 웹일까, 인터넷일까 ──
      const b1 = el('div', {});
      sortRows = [];
      S.sortCards.forEach((label, i) => {
        const row = el('div', { display: 'flex', alignItems: 'center', gap: '6px', margin: '6px 0', flexWrap: 'wrap' });
        row.appendChild(el('b', { flex: '1 1 120px' }, label));
        const bw = document.createElement('button');
        bw.type = 'button';
        bw.className = 'mk-btn';
        bw.textContent = S.sortWeb;
        bw.addEventListener('click', () => pickSort(i, true));
        const bn = document.createElement('button');
        bn.type = 'button';
        bn.className = 'mk-btn';
        bn.textContent = S.sortNet;
        bn.addEventListener('click', () => pickSort(i, false));
        const mk = el('span', { fontWeight: '800', minWidth: '18px' });
        mk.className = 'mark';
        row.append(bw, bn, mk);
        b1.appendChild(row);
        sortRows.push(row);
      });
      sortNote = el('div', { fontWeight: '700', margin: '4px 0' });
      b1.appendChild(sortNote);
      const rs = document.createElement('button');
      rs.type = 'button';
      rs.className = 'mk-btn';
      rs.textContent = TEXT.ui.reset;
      rs.addEventListener('click', () => {
        state.sort = new Array<boolean | null>(SORT_KEYS.length).fill(null);
        state.sortOk = false;
        refresh();
        paintSort();
        status?.set(T.web.sortHint, 'info');
      });
      b1.appendChild(rs);
      // ── 전자 우편 주소 ──
      const b2 = el('div', {});
      b2.appendChild(el('div', { fontWeight: '800', margin: '4px 0' }, T.web.mailPerson));
      personSeg = p.choices(T.web.persons, (i) => {
        state.person = i;
        state.made = false;
        refresh();
      }, state.person);
      b2.appendChild(personSeg.el);
      b2.appendChild(el('div', { fontWeight: '800', margin: '8px 0 4px' }, T.web.mailComputer));
      compSeg = p.choices(T.web.computers, (i) => {
        state.computer = i;
        state.made = false;
        refresh();
      }, state.computer);
      b2.appendChild(compSeg.el);
      const mb = document.createElement('button');
      mb.type = 'button';
      mb.className = 'mk-btn mk-btn-primary';
      mb.textContent = T.web.mailBtn;
      mb.addEventListener('click', () => {
        state.made = true;
        state.sent = false;
        refresh();
        const a = mailAddress(T.web.persons[state.person]!, T.web.computers[state.computer]!);
        if (mailOut) mailOut.textContent = a;
        status?.set(T.web.mailMade(a), 'ok');
      });
      const sb = document.createElement('button');
      sb.type = 'button';
      sb.className = 'mk-btn';
      sb.textContent = T.web.mailSend;
      sb.addEventListener('click', () => {
        if (!state.made) {
          status?.set(T.web.mailNeed, 'bad');
          return;
        }
        state.sent = true;
        startFetch(1);
        refresh();
        status?.set(T.web.mailDone(mailAddress(T.web.persons[state.person]!, T.web.computers[state.computer]!)), 'ok');
      });
      mailOut = el('div', { font: `800 26px ${FONT}`, margin: '8px 0', padding: '8px 12px', borderRadius: '10px', background: 'rgba(127,232,255,0.14)' }, '');
      const mrow = el('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '8px 0' });
      mrow.append(mb, sb);
      b2.append(mrow, mailOut);
      b2.appendChild(el('p', { margin: '6px 0', lineHeight: '1.5' }, TEXT.grid.first.six.after![0]!));
      boxes = [b0, b1, b2];
      p.body.append(b0, b1, b2);
      // 시범 보기: 연결 고리 따라 세 장
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        resetAll();
        setMode(0);
        dbtn.textContent = TEXT.ui.demoStop;
        demo.start([
          { at: 0.6, run: () => open('start') },
          { at: 3.4, run: () => open('browser') },
          { at: 6.2, run: () => open('open') },
          { at: 9.5, run: () => {
              dbtn.textContent = TEXT.ui.demo;
              status?.set(TEXT.ui.demoEnd, 'ok');
            } }
        ]);
      });
      explodeSlider(p, ex);
      addNote(p, 'simple');
      addPhoto(x, S.id);
      // 3D 에서 누르기: 웹 층의 문서 카드·브라우저 창의 연결 고리
      stopPick = pickOn(c, [webLayer.mesh, browser.mesh], (hit) => {
        const uv = hit.uv;
        if (!uv) return;
        demo.stop();
        if (hit.object === webLayer.mesh && state.mode === 0) {
          const X = uv.x * 1140;
          const Y = (1 - uv.y) * 630;
          for (const d of DOCS) {
            const r = CARD[d.id]!;
            if (X >= r.x && X <= r.x + r.w && Y >= r.y && Y <= r.y + r.h) {
              open(d.id);
              return;
            }
          }
        } else if (hit.object === browser.mesh && state.mode === 0) {
          const X = uv.x * 750;
          const Y = (1 - uv.y) * 630;
          for (const r of linkRects) {
            if (X >= r.x && X <= r.x + r.w && Y >= r.y && Y <= r.y + r.h) {
              open(r.to);
              return;
            }
          }
        }
      });
      setMode(state.mode);
    },
    update(dt) {
      demo.update(dt);
      ex.update(dt);
      gate(ex.value < 0.12);
      if (state.fetch > 0) {
        state.fetch = Math.max(0, state.fetch - dt);
        placePk();
      }
    },
    exit() {
      demo.stop();
      ex.set(0, true);
      gate(true);
      stopPick?.();
      stopPick = null;
      state.mode = 0;
      state.person = 0;
      state.computer = 0;
      resetAll();
      placePk();
      refresh();
      status = null;
      modeSeg = null;
      personSeg = compSeg = null;
      boxes = [null, null, null];
      browserBody = seenEl = sortNote = mailOut = null;
      sortRows = [];
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.3 });
  placePk();
  refresh();
  void OK_COLOR;
  void BAD_COLOR;
  void PACKET;
  void CYAN;
  return { stations: 1, update() {} };
}
