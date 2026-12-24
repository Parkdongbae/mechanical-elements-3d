// net-korea 우리나라 인터넷: 한반도 남쪽 바닥판 위의 두 곳(서울대·구미의 한국전자기술연구소) 연결과 시간 띠(1982년 5월 → 1994년 6월),
// 「시대마다 1초에 보낼 수 있던 양」 막대(눈금이 고르지 않아요 · 서로 다른 것의 값이에요). 지도는 원리 그림(실제 거리·위치는 단순화).
// 1982년 5월·두 곳 이름만(날·순위 말 없음), 1994년 6월 일반 가입 서비스는 한국통신이 낸 서비스(V3-055~059).

import { type Ctx, type TagBag, Board, WEB_COLOR, LIGHT, light, statusLine, Demo, Exp, addStation, addNote, woodPlinth, rng, clamp01, smooth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, loc, panelView, stand, tagGate, wrapText } from '../bits/util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';
import { logBar } from './logic';
import { noteText } from '../../../../shared/note';

const S = TEXT.web.korea;
const SLOT = SLOTS['net-korea']!;
const SCREEN = '#071417';
const CYAN = '#7fe8ff';

/** 남쪽 땅 둘레(경도, 위도) — 단순하게 그린 모양 */
const OUTLINE: [number, number][] = [
  [126.5, 37.75], [126.9, 38.0], [127.3, 38.3], [127.9, 38.35], [128.4, 38.62], [128.65, 38.2], [129.0, 37.65], [129.3, 37.0], [129.4, 36.3],
  [129.45, 35.6], [129.3, 35.2], [128.9, 35.0], [128.4, 34.85], [127.8, 34.6], [127.3, 34.45], [126.7, 34.35], [126.3, 34.7], [126.3, 35.2],
  [126.55, 35.7], [126.5, 36.2], [126.2, 36.7], [126.55, 37.1], [126.4, 37.5]
];
const SEOUL: [number, number] = [127.0, 37.55];
const GUMI: [number, number] = [128.35, 36.12];
const LON0 = 125.9;
const LON1 = 129.8;
const LAT0 = 34.1;
const LAT1 = 38.8;

function inside(p: [number, number]): boolean {
  let c = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i]!;
    const [xj, yj] = OUTLINE[j]!;
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function buildKorea(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.7, 0.5, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;
  box(3.4, 1.9, 0.06, M.steel, 0, 0.95, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 1.92, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 0.0, -0.42, st);

  // 집(일반 가입자) 자리: 땅 안에서 정해진 난수로
  const rand = rng(1994);
  const homes: [number, number][] = [];
  while (homes.length < 18) {
    const p: [number, number] = [126.3 + rand() * 3.1, 34.5 + rand() * 4.0];
    if (inside(p) && Math.hypot(p[0] - SEOUL[0], p[1] - SEOUL[1]) > 0.18 && Math.hypot(p[0] - GUMI[0], p[1] - GUMI[1]) > 0.18) homes.push(p);
  }
  homes.sort((a, b) => a[1] - b[1]);

  const state = { t: 0, bar: -1, time: 0 };
  const map = new Board(700, 820, 1.2, 1.4, () => {}, 0.85);
  map.mesh.position.set(-1.0, 1.05, -0.385);
  const bars = new Board(900, 470, 1.75, 0.92, () => {}, 0.85);
  bars.mesh.position.set(0.72, 1.42, -0.385);
  const cardA = new Board(420, 210, 0.82, 0.41, () => {}, 0.85);
  cardA.mesh.position.set(0.32, 0.72, -0.385);
  const cardB = new Board(420, 210, 0.82, 0.41, () => {}, 0.85);
  cardB.mesh.position.set(1.14, 0.72, -0.385);
  const track = new Board(900, 90, 1.75, 0.18, () => {}, 0.85);
  track.mesh.position.set(0.72, 0.38, -0.385);
  dyn.add(map.mesh, bars.mesh, cardA.mesh, cardB.mesh, track.mesh);

  const spread = (): number => smooth(0.5, 1, state.t);
  const MX = (lon: number, w: number): number => 40 + ((lon - LON0) / (LON1 - LON0)) * (w - 80);
  const MY = (lat: number, h: number): number => 60 + (1 - (lat - LAT0) / (LAT1 - LAT0)) * (h - 120);

  const drawMap = (): void => {
    map.setDraw((g, w, h) => {
      g.fillStyle = SCREEN;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 7;
      g.strokeRect(3.5, 3.5, w - 7, h - 7);
      // 땅
      g.beginPath();
      OUTLINE.forEach(([lo, la], i) => {
        const x = MX(lo, w);
        const y = MY(la, h);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      });
      g.closePath();
      g.fillStyle = c.bright ? '#1f4a3e' : '#17382f';
      g.fill();
      g.strokeStyle = '#4fa58a';
      g.lineWidth = 5;
      g.stroke();
      const sx = MX(SEOUL[0], w);
      const sy = MY(SEOUL[1], h);
      const gx = MX(GUMI[0], w);
      const gy = MY(GUMI[1], h);
      const sp = spread();
      // 일반 가입자 집과 선(1994년 쪽으로 갈수록 늘어남)
      const nHome = Math.round(homes.length * sp);
      g.lineWidth = 3;
      for (let i = 0; i < nHome; i++) {
        const [lo, la] = homes[i]!;
        const hx = MX(lo, w);
        const hy = MY(la, h);
        const nearS = Math.hypot(lo - SEOUL[0], la - SEOUL[1]) < Math.hypot(lo - GUMI[0], la - GUMI[1]);
        g.strokeStyle = 'rgba(127,232,255,0.55)';
        g.beginPath();
        g.moveTo(nearS ? sx : gx, nearS ? sy : gy);
        g.lineTo(hx, hy);
        g.stroke();
        g.fillStyle = '#ffd36a';
        g.fillRect(hx - 8, hy - 8, 16, 16);
        g.beginPath();
        g.moveTo(hx - 11, hy - 8);
        g.lineTo(hx, hy - 20);
        g.lineTo(hx + 11, hy - 8);
        g.fill();
      }
      // 두 곳 연결선(1982년 5월)
      g.strokeStyle = CYAN;
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(gx, gy);
      g.stroke();
      // 연결선 위를 오가는 점
      for (let k = 0; k < 3; k++) {
        const u = (state.time * 0.35 + k / 3) % 1;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(sx + (gx - sx) * u, sy + (gy - sy) * u, 9, 0, Math.PI * 2);
        g.fill();
      }
      // 두 곳
      for (const [x, y, name] of [[sx, sy, T.korea.twoSites[0]], [gx, gy, T.korea.twoSites[1]]] as [number, number, string][]) {
        g.fillStyle = '#ff8a4a';
        g.beginPath();
        g.arc(x, y, 18, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#fff';
        g.lineWidth = 4;
        g.stroke();
        g.fillStyle = '#eafff6';
        g.font = `800 36px ${FONT}`;
        g.textAlign = x < w / 2 ? 'right' : 'left';
        g.fillText(name, x + (x < w / 2 ? -28 : 28), y + 12);
      }
      g.textAlign = 'center';
      g.font = `800 34px ${FONT}`;
      g.fillStyle = '#5dff9a';
      g.fillText(sp > 0.5 ? S.timeCards[1]!.year : S.timeCards[0]!.year, w / 2, 44);
      g.font = `700 24px ${FONT}`;
      g.fillStyle = '#9fd6c0';
      g.fillText(noteText('size'), w / 2, h - 18);
    });
  };

  const drawBars = (): void => {
    bars.setDraw((g, w, h) => {
      g.fillStyle = SCREEN;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.fillStyle = '#5dff9a';
      g.font = `800 36px ${FONT}`;
      g.fillText(S.barsTitle, w / 2, 40);
      const rows = S.bars;
      const x0 = 40;
      const x1 = w - 40;
      rows.forEach((r, i) => {
        const y = 100 + i * 150;
        g.textAlign = 'left';
        g.font = `700 29px ${FONT}`;
        g.fillStyle = '#d8f5e6';
        g.fillText(r.label, x0, y);
        const L = 0.12 + 0.88 * logBar(r.value, 100, 2400);
        g.fillStyle = state.bar === i ? '#ffd36a' : '#4fa5b8';
        g.fillRect(x0, y + 22, (x1 - x0) * L, 52);
        g.fillStyle = '#04201a';
        g.font = `800 34px ${FONT}`;
        g.fillText(`${r.value.toLocaleString('ko-KR')}`, x0 + 16, y + 49);
      });
      g.textAlign = 'center';
      g.fillStyle = '#e4c88a';
      g.font = `700 24px ${FONT}`;
      g.fillText(T.korea.barsRule, w / 2, h - 60, w - 60);
      g.fillStyle = '#9fd6c0';
      g.fillText(S.barsRef, w / 2, h - 26, w - 60);
    });
  };
  const drawCard = (b: Board, i: 0 | 1): void => {
    b.setDraw((g, w, h) => {
      const on = (i === 0) === (state.t < 0.5);
      g.fillStyle = on ? '#1d3b36' : '#10201f';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = on ? '#ffd36a' : '#586a64';
      g.lineWidth = 7;
      g.strokeRect(3.5, 3.5, w - 7, h - 7);
      g.fillStyle = on ? '#ffd36a' : '#9fb3ab';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 44px ${FONT}`;
      g.fillText(S.timeCards[i]!.year, w / 2, 48);
      g.font = `600 25px ${FONT}`;
      g.fillStyle = on ? '#eafff6' : '#8aa098';
      wrapText(g, S.timeCards[i]!.text, w / 2, 110, w - 40, 32);
    });
  };
  const drawTrack = (): void => {
    track.setDraw((g, w, h) => {
      g.fillStyle = SCREEN;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#586a64';
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(60, h / 2);
      g.lineTo(w - 60, h / 2);
      g.stroke();
      g.fillStyle = '#4fa5b8';
      g.fillRect(60, h / 2 - 4, (w - 120) * state.t, 8);
      g.fillStyle = '#ffd36a';
      g.beginPath();
      g.arc(60 + (w - 120) * state.t, h / 2, 18, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#9fb3ab';
      g.font = `700 26px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(T.korea.startEnd[0], 10, 22);
      g.textAlign = 'right';
      g.fillText(T.korea.startEnd[1], w - 10, h - 12);
    });
  };
  const refresh = (): void => {
    drawMap();
    drawBars();
    drawCard(cardA, 0);
    drawCard(cardB, 1);
    drawTrack();
  };

  const ex = new Explode(
    [
      { obj: cardA.mesh, dir: [0, -0.2, 1], dist: 0.55, label: S.timeCards[0]!.year, labelOffset: [0, 0.3, 0.05] },
      { obj: cardB.mesh, dir: [0.3, -0.2, 1], dist: 0.55, label: S.timeCards[1]!.year, labelOffset: [0, 0.3, 0.05] }
    ],
    { bright: c.bright, color: WEB_COLOR, labelH: 0.06 }
  );
  dyn.add(ex.labels);

  const yaw = SLOT.yaw;
  tags.add(S.tags.snu, loc(px, PH, pz, yaw, -1.28, 1.5, -0.3), { yaw, color: WEB_COLOR });
  tags.add(S.tags.kiet, loc(px, PH, pz, yaw, -0.62, 0.78, -0.3), { yaw, color: WEB_COLOR });
  tags.add(S.tags.line, loc(px, PH, pz, yaw, -1.0, 1.9, -0.3), { yaw, color: WEB_COLOR });
  tags.add(S.tags.time, loc(px, PH, pz, yaw, 0.72, 0.22, -0.3), { yaw, color: WEB_COLOR });
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.8, pz], { intensity: 95, angle: 0.55, lens: 'cool', color: 0xf2fbff });

  // ── 체험 ──
  const demo = new Demo();
  const gate = tagGate(c, 'net:wtags');
  let status: ReturnType<typeof statusLine> | null = null;
  let slider: { set(v: number): void } | null = null;
  let barBtns: HTMLButtonElement[] = [];
  let timer = 0;

  const setT = (v: number): void => {
    state.t = clamp01(v);
    refresh();
    status?.set(spread() > 0.05 ? T.korea.spreadNow : T.korea.mapHint, 'info');
    if (state.t >= 0.97) status?.set(`${S.timeCards[1]!.text} ${S.spread}`, 'ok');
    else if (state.t <= 0.03) status?.set(`${S.timeCards[0]!.text} ${S.firstSent}`, 'info');
  };
  const pickBar = (i: number): void => {
    state.bar = state.bar === i ? -1 : i;
    refresh();
    barBtns.forEach((b, k) => b.classList.toggle('is-on', k === state.bar));
    if (state.bar >= 0) status?.set(`${S.bars[state.bar]!.label}: ${S.bars[state.bar]!.text}`, 'info');
    else status?.set(T.korea.barsHint, 'info');
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, `${TEXT.ui.also} — ${S.also}`],
    get view() {
      return panelView(px, PH + 0.85, pz, SLOT.yaw, 4.4, 0.45, 0.12);
    },
    notes: ['simple', 'scale'],
    more: S.more,
    orbit: [2.2, 6],
    build(x, p) {
      status = statusLine(p);
      slider = p.slider({
        label: T.korea.timeLabel,
        min: 0,
        max: 100,
        step: 1,
        value: Math.round(state.t * 100),
        format: (v) => (v < 50 ? S.timeCards[0]!.year : S.timeCards[1]!.year),
        ends: [T.korea.startEnd[0], T.korea.startEnd[1]],
        onInput: (v) => {
          demo.stop();
          setT(v / 100);
        }
      });
      barBtns = S.bars.map((r, i) => p.button(r.label, () => pickBar(i)));
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        dbtn.textContent = TEXT.ui.demoStop;
        setT(0);
        slider?.set(0);
        timer = 0;
        demo.start([
          { at: 0.3, run: () => status?.set(S.timeCards[0]!.text, 'info') },
          { at: 2.0, run: () => (timer = 1) },
          { at: 9.0, run: () => {
              timer = 0;
              dbtn.textContent = TEXT.ui.demo;
              setT(1);
              slider?.set(100);
            } }
        ]);
      });
      explodeSlider(p, ex);
      addNote(p, 'simple');
      addNote(p, 'scale');
      addPhoto(x, S.id);
      refresh();
      status.set(T.korea.mapHint, 'info');
    },
    update(dt) {
      demo.update(dt);
      ex.update(dt);
      gate(ex.value < 0.12);
      state.time += dt;
      if (timer === 1) {
        state.t = clamp01(state.t + dt / 7);
        slider?.set(Math.round(state.t * 100));
        drawTrack();
        drawCard(cardA, 0);
        drawCard(cardB, 1);
      }
      drawMap();
    },
    exit() {
      demo.stop();
      timer = 0;
      ex.set(0, true);
      gate(true);
      state.t = 0;
      state.bar = -1;
      refresh();
      status = null;
      slider = null;
      barBtns = [];
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.3 });
  refresh();
  void LIGHT;
  return { stations: 1, update() {} };
}
