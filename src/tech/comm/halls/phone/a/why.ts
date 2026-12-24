// phone-why 왜 전화가 필요했나, 누가 만들었나(기둥 묶음 ① 왜 · 누가·언제 · 가벼운 끌기 체험).
// 받침 위: 전신선 한 줄에 전신기 두 대 — 선 위로 신호 점이 하나씩만 간다(한 줄에 한 번에 소식 하나, 값 표 V1-111).
// 뒤쪽 왼판: 벨 특허 그림 7 을 단순하게 그린 그림(보내는 쪽·받는 쪽의 떨림판·전자석·전지·선 — V2-005~007).
// 뒤쪽 오른판: 「누가 시도했나」 연표 — 손잡이를 끌면 1861 라이스 → 1871 메우치 → 1876 그레이·벨(신청) → 벨(특허) 카드가 차례로 나타나고,
// 카드를 누르면 설명이 뜬다. 모든 카드를 열면 「여러 사람의 시도가 이어졌어요」. 틀리는 조작은 없다.

import * as THREE from 'three';
import {
  type Ctx,
  type TagBag,
  Exp,
  addStation,
  statusLine,
  light,
  hangPhoto,
  panelPhotos,
  woodPlinth,
  rod,
  frontView,
  Board,
  creamBack,
  inkCss,
  A_COLOR,
  BRASS,
  CURRENT,
  SOUND,
  type Status
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { testHook } from './util';
import type { Part } from './index';

const S = TEXT.why;
const SLOT = SLOTS['phone-why']!;
const TOP = 0.8;

export function buildWhy(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = yaw;
  k.root.add(G);
  const st = new THREE.Group();
  st.position.copy(G.position);
  st.rotation.y = yaw;
  c.statics.add(st);
  woodPlinth(c, X, Z, 1.5, 0.5, TOP, yaw);
  const toW = (lx: number, ly: number, lz: number): [number, number, number] => {
    const v = new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    return [X + v.x, v.y, Z + v.z];
  };

  // 전신기 두 대(나무 받침 + 황동 누름쇠 + 손잡이) — 걸어 둔 종이 띠 감개
  for (const s of [-1, 1]) {
    const x = s * 1.05;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.18), c.M.wood);
    base.position.set(x, TOP + 0.02, 0.15);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.03), c.M.brass);
    lever.position.set(x, TOP + 0.07, 0.15);
    lever.rotation.z = 0.06 * s;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 14), c.M.ebonite);
    knob.position.set(x + 0.1 * -s, TOP + 0.09, 0.15);
    const pivot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.05), c.M.brass);
    pivot.position.set(x + 0.05 * s, TOP + 0.05, 0.15);
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 18), c.M.paper);
    reel.rotation.x = Math.PI / 2;
    reel.position.set(x, TOP + 0.08, -0.05);
    st.add(base, lever, knob, pivot, reel);
  }
  // 전신선 한 줄(기둥 둘 + 선)
  const LY = 1.08;
  for (const s of [-1, 1]) st.add(rod([s * 0.85, TOP, 0.15], [s * 0.85, LY + 0.04, 0.15], 0.012, c.M.wood, 6));
  st.add(rod([-0.85, LY, 0.15], [0.85, LY, 0.15], 0.005, c.M.cord, 6));
  st.add(rod([-1.05, TOP + 0.08, 0.15], [-0.85, LY, 0.15], 0.004, c.M.cord, 4), rod([1.05, TOP + 0.08, 0.15], [0.85, LY, 0.15], 0.004, c.M.cord, 4));
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), c.M.current);
  dot.position.set(-0.85, LY, 0.15);
  G.add(dot);

  // 특허 그림 7(단순하게 그린 그림) 판
  const fig = new Board(760, 520, 1.1, 0.75, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    const ink = inkCss(c.bright);
    g.fillStyle = ink;
    g.font = `900 34px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(S.figTitle, w / 2, 20, w - 40);
    const unitAt = (cx: number, o: number, label: string): void => {
      const y = 250;
      // 떨림판(세로 선) · 쇳조각 · 전자석(코일 감은 막대)
      g.strokeStyle = css(SOUND);
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(cx + o * 70, y - 60);
      g.lineTo(cx + o * 70, y + 60);
      g.stroke();
      g.fillStyle = '#5d6168';
      g.fillRect(cx + o * 56 - 7, y - 22, 14, 44);
      g.fillStyle = '#8a8f96';
      g.fillRect(cx - 50, y - 9, 90, 18);
      g.strokeStyle = '#b06a34';
      g.lineWidth = 5;
      for (let i = -36; i <= 26; i += 9) {
        g.beginPath();
        g.ellipse(cx + i, y, 4, 22, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = ink;
      g.font = `800 26px ${FONT}`;
      g.fillText(label, cx, y + 80);
    };
    unitAt(170, -1, S.figSend);
    unitAt(w - 170, 1, S.figRecv);
    // 선(위·아래) + 전지
    g.strokeStyle = css(CURRENT);
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(210, 241);
    g.lineTo(210, 150);
    g.lineTo(w - 210, 150);
    g.lineTo(w - 210, 241);
    g.moveTo(130, 259);
    g.lineTo(130, 420);
    g.lineTo(w / 2 - 40, 420);
    g.moveTo(w / 2 + 40, 420);
    g.lineTo(w - 130, 420);
    g.lineTo(w - 130, 259);
    g.stroke();
    g.strokeStyle = ink;
    g.lineWidth = 6;
    for (const [dx, hh] of [
      [-40, 50],
      [-14, 26],
      [14, 50],
      [40, 26]
    ] as const) {
      g.beginPath();
      g.moveTo(w / 2 + dx, 420 - hh / 2);
      g.lineTo(w / 2 + dx, 420 + hh / 2);
      g.stroke();
    }
    g.font = `700 22px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(TEXT.ui.simple, w / 2, h - 44);
  });
  fig.mesh.position.set(-0.68, 1.5, -0.32);
  G.add(fig.mesh);
  // 연표 판
  let shown = 0;
  const opened = new Set<number>();
  const line = new Board(900, 520, 1.3, 0.75, () => {}, c.bright ? 0.4 : 0.7);
  line.mesh.position.set(0.72, 1.5, -0.32);
  G.add(line.mesh);
  const drawLine = (): void =>
    line.setDraw((g, w, h) => {
      creamBack(g, w, h, c.bright);
      const ink = inkCss(c.bright);
      g.fillStyle = ink;
      g.font = `900 34px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(S.timeline.replace('끌기', '').replace(/[「」]/g, '').trim(), w / 2, 20, w - 40);
      const y = 270;
      g.strokeStyle = ink;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(50, y);
      g.lineTo(w - 50, y);
      g.stroke();
      S.cards.forEach((cd, i) => {
        const x = 110 + i * ((w - 220) / 4);
        const vis = i < shown;
        g.fillStyle = vis ? css(opened.has(i) ? A_COLOR : BRASS) : c.bright ? '#e4d6ba' : '#3a2e22';
        roundRect(g, x - 78, y - 150, 156, 120, 14);
        g.fill();
        g.fillStyle = vis ? '#1c130c' : inkCss(c.bright);
        g.globalAlpha = vis ? 1 : 0.35;
        g.font = `900 34px ${FONT}`;
        g.fillText(cd.year, x, y - 140);
        g.font = `800 24px ${FONT}`;
        g.fillText(vis ? cd.name : '?', x, y - 90, 148);
        g.globalAlpha = 1;
        g.fillStyle = ink;
        g.beginPath();
        g.arc(x, y, 10, 0, Math.PI * 2);
        g.fill();
      });
      g.font = `700 24px ${FONT}`;
      g.fillStyle = ink;
      g.fillText(S.stayNote, w / 2, h - 110, w - 50);
    });
  drawLine();
  for (const lx of [-0.68, 0.72]) {
    const bk = new THREE.Mesh(new THREE.BoxGeometry(lx < 0 ? 1.14 : 1.34, 0.79, 0.03), c.M.wood);
    bk.position.set(lx, 1.5, -0.34);
    st.add(bk);
    st.add(rod([lx, TOP, -0.34], [lx, 1.12, -0.34], 0.018, c.M.brass, 8));
  }

  tags.add(S.tags.key, toW(-1.05, TOP + 0.22, 0.2), { yaw, color: A_COLOR });
  tags.add(S.tags.line, toW(0.45, LY + 0.1, 0.18), { yaw, color: A_COLOR });
  // 판 아랫변의 「단순하게 그린 그림」 글을 덮지 않게 조금 낮추고 앞으로
  tags.add(S.tags.signal, toW(-0.3, LY + 0.09, 0.3), { yaw, color: A_COLOR });
  tags.add(S.tags.fig, toW(-0.68, 1.95, -0.3), { yaw, color: A_COLOR });
  light(c, [X - 1.0, ROOM_H - 0.4, Z - 2.6], [X, 1.2, Z], { intensity: 170, angle: 0.42 });
  hangPhoto(c, S.id, [X + 2.6, 1.7, 11.85], Math.PI, 0.8);

  // ── 체험 ──
  let status: Status | null = null;
  let cardsEl: HTMLElement | null = null;
  let readEl: HTMLElement | null = null;
  let countEl: HTMLElement | null = null;
  let slider: { set(v: number): void } | null = null;
  const paintCards = (): void => {
    if (!cardsEl) return;
    cardsEl.innerHTML = '';
    S.cards.forEach((cd, i) => {
      if (i >= shown) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-btn';
      b.textContent = `${cd.year} ${cd.name}`;
      if (opened.has(i)) b.style.borderColor = css(A_COLOR);
      b.addEventListener('click', () => openCard(i));
      cardsEl!.appendChild(b);
    });
    if (countEl) countEl.textContent = S.opened(opened.size, S.cards.length);
  };
  const openCard = (i: number): void => {
    opened.add(i);
    if (readEl) readEl.textContent = `${S.cards[i]!.year} · ${S.cards[i]!.name} — ${S.cards[i]!.text}`;
    paintCards();
    drawLine();
    if (opened.size === S.cards.length) status?.set(S.allOpen, 'ok');
  };
  const setShown = (n: number): void => {
    shown = n;
    paintCards();
    drawLine();
  };
  let dotT = 0;
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: S.six,
    sixStart: 'why',
    notes: ['simple'],
    more: S.more,
    view: frontView(X, 1.35, Z, yaw, 3.3, 0.45),
    viewPhone: { pos: [X, 2.6, Z - 5.6], target: [X, 1.05, Z] },
    build(_x, p) {
      status = statusLine(p);
      status.set(S.cardsHint);
      slider = p.slider({ label: S.timeline, min: 0, max: S.cards.length, value: shown, format: (v) => `${v} / ${S.cards.length}`, ends: S.timelineEnds, onInput: (v) => setShown(v) });
      cardsEl = document.createElement('div');
      Object.assign(cardsEl.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      p.body.appendChild(cardsEl);
      readEl = p.text('');
      countEl = p.text('', 'mk-exp-note');
      p.text(S.stayNote, 'mk-exp-note');
      paintCards();
      panelPhotos(p, S.id);
    },
    exit() {
      status = null;
      cardsEl = null;
      readEl = null;
      countEl = null;
      slider = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z - 1.3], exp, reach: 2.8, bubbleY: 2.3 });
  testHook(S.id, {
    drag: () => {
      slider?.set(S.cards.length);
      setShown(S.cards.length);
      openCard(0);
    },
    all: () => {
      for (let i = 0; i < S.cards.length; i++) openCard(i);
    }
  });
  return {
    stations: 1,
    update(dt) {
      // 신호 점 하나가 선을 따라 갔다가 다음 소식이 출발(한 번에 하나)
      dotT = (dotT + dt * 0.45) % 1.25;
      const u = Math.min(1, dotT);
      dot.position.x = -0.85 + u * 1.7;
      dot.visible = dotT < 1;
    }
  };
}
