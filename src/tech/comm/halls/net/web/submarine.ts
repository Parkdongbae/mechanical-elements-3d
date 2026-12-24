// net-submarine 바다 밑 광케이블: 바다 단면 위에 놓인 케이블과 대륙 두 곳, 케이블 속을 오가는 빛 점, 케이블 단면 모형(보호 껍질·광섬유 줄 — 원리 그림).
// 값 표 값만: 1988년 12월 대서양 첫 광섬유 케이블 · 전화 약 4만 통화 · 구리 케이블의 약 열 배 · 통신량 약 99퍼센트(추정) · 뉴욕~런던 왕복 약 0.07초(측정된 값).
// 위성과 견주지 않는다(판정). 케이블 층·굵기 값은 없어 쓰지 않는다 — 단면은 원리 그림이다.

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, WEB_COLOR, LIGHT, light, statusLine, Demo, Exp, addStation, addNote, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { T } from './text';
import { type Part, addPhoto, box, cyl, loc, mergePieces, panelView, stand, tagGate, wrapText } from '../bits/util';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';

const S = TEXT.web.submarine;
const SLOT = SLOTS['net-submarine']!;
const SCREEN = '#06131a';
const sents = (t: string): string[] => t.split(/(?<=요\.)\s+/).filter(Boolean);
const D0 = sents(S.desc[0]!);
const D1 = sents(S.desc[1]!);

export function buildSubmarine(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const PH = 0.8;
  woodPlinth(c, px, pz, 1.7, 0.5, PH, SLOT.yaw);
  const { st, dyn } = stand(c, px, PH, pz, SLOT.yaw);
  const M = c.M;
  box(3.4, 1.9, 0.06, M.steel, 0, 0.95, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 1.92, -0.42, st);
  box(3.46, 0.05, 0.1, M.brass, 0, 0.0, -0.42, st);

  const state = { tab: 0, time: 0, shots: [] as number[] };
  const scene = new Board(1200, 520, 2.3, 1.0, () => {}, 0.85);
  scene.mesh.position.set(-0.55, 1.4, -0.385);
  const info = new Board(1200, 340, 2.3, 0.65, () => {}, 0.85);
  info.mesh.position.set(-0.55, 0.55, -0.385);
  dyn.add(scene.mesh, info.mesh);

  // 케이블 단면 모형(원리 그림): 보호 껍질(투명한 쇠 빛)과 안의 광섬유 줄
  const shellMat = c.P.get('net:cableShell', () => new THREE.MeshStandardMaterial({ color: 0x8f9aa0, roughness: 0.4, metalness: 0.6, transparent: true, opacity: 0.45, depthWrite: false }));
  const shell = cyl(0.22, 0.22, 0.34, shellMat, 1.3, 0.95, -0.2, dyn, 28);
  shell.rotation.x = Math.PI / 2;
  const strands: { geo: THREE.BufferGeometry; p: [number, number, number] }[] = [];
  const mkStrands = (): THREE.BufferGeometry =>
    mergePieces(
      [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * Math.PI * 2) * 0.1, Math.sin((i / 6) * Math.PI * 2) * 0.1])].map(([x, y]) => ({
        geo: new THREE.CylinderGeometry(0.035, 0.035, 0.4, 10),
        p: [x as number, 0, y as number] as [number, number, number]
      }))
    );
  void strands;
  const bundle = new THREE.Mesh(mkStrands(), c.M.light);
  bundle.position.set(1.3, 0.95, -0.2);
  bundle.rotation.x = Math.PI / 2;
  dyn.add(bundle);

  // ── 그림판 ──
  const bez = (u: number): [number, number] => {
    // 왼쪽 해안에서 바다 바닥으로 내려가 건너가 오른쪽 해안으로 올라오는 곡선(그림 좌표)
    const pts: [number, number][] = [[210, 250], [260, 400], [400, 430], [600, 440], [800, 430], [940, 400], [990, 250]];
    const n = pts.length - 1;
    const f = u * n;
    const i = Math.min(n - 1, Math.floor(f));
    const t = f - i;
    const a = pts[i]!;
    const b = pts[i + 1]!;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const drawScene = (): void => {
    scene.setDraw((g, w, h) => {
      g.fillStyle = SCREEN;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 7;
      g.strokeRect(3.5, 3.5, w - 7, h - 7);
      // 바다
      g.fillStyle = c.bright ? '#1c5a7a' : '#10405a';
      g.fillRect(190, 200, w - 380, h - 240);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 6; i++) g.fillRect(200, 214 + i * 6, w - 400, 2);
      // 바다 바닥
      g.fillStyle = '#4a3b2c';
      g.beginPath();
      g.moveTo(190, h - 40);
      g.lineTo(190, 330);
      g.lineTo(300, 440);
      g.lineTo(w - 300, 440);
      g.lineTo(w - 190, 330);
      g.lineTo(w - 190, h - 40);
      g.closePath();
      g.fill();
      // 대륙 두 곳
      for (const [x0, name] of [[40, T.sub.land1], [w - 190, T.sub.land2]] as [number, string][]) {
        g.fillStyle = '#2f6b4a';
        g.fillRect(x0, 200, 150, h - 240);
        g.fillStyle = '#ffd36a';
        for (let k = 0; k < 3; k++) g.fillRect(x0 + 24 + k * 38, 150 - k * 12, 28, 50 + k * 12);
        g.fillStyle = '#eafff6';
        g.font = `800 32px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(name, x0 + 75, 120);
      }
      // 케이블(굵은 선) — 케이블 속 광섬유와 빛 점
      g.lineCap = 'round';
      g.strokeStyle = '#d6d9d6';
      g.lineWidth = 14;
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const [x, y] = bez(i / 60);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      g.strokeStyle = '#7fe8ff';
      g.lineWidth = 4;
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const [x, y] = bez(i / 60);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = '#ffffff';
      const dots: number[] = [];
      for (let k = 0; k < 4; k++) dots.push(((state.time * 0.22 + k * 0.25) % 1 + 1) % 1);
      for (const s of state.shots) dots.push(s);
      for (const u of dots) {
        if (u < 0 || u > 1) continue;
        const [x, y] = bez(u);
        g.beginPath();
        g.arc(x, y, 9, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#9fd6c0';
      g.font = `700 26px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(T.sub.seaLabel, w / 2, 250);
      g.fillText(S.tags.seabed, w / 2, h - 54);
      g.fillStyle = '#eafff6';
      g.fillText(S.tags.cable, w / 2, 410);
    });
  };
  const drawInfo = (): void => {
    info.setDraw((g, w, h) => {
      g.fillStyle = SCREEN;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillStyle = '#5dff9a';
      g.font = `800 34px ${FONT}`;
      g.fillText(T.sub.tabs[state.tab]!, 30, 40);
      g.fillStyle = '#eafff6';
      g.font = `600 28px ${FONT}`;
      if (state.tab === 0) {
        wrapText(g, D0[0]!, 30, 90, w - 60, 34, 2);
        // 구리 케이블 한 칸 vs 광섬유 케이블 약 열 칸
        g.font = `700 24px ${FONT}`;
        g.fillStyle = '#d8f5e6';
        g.fillText(T.sub.oldCopper, 30, 190);
        g.fillStyle = '#b87a4a';
        g.fillRect(380, 172, 50, 36);
        g.fillStyle = '#d8f5e6';
        g.fillText(T.sub.firstFiber, 30, 252);
        g.fillStyle = '#7fe8ff';
        for (let k = 0; k < 10; k++) g.fillRect(380 + k * 56, 234, 50, 36);
        g.fillStyle = '#ffd36a';
        g.font = `800 28px ${FONT}`;
        g.fillText(`${T.sub.tenX} · ${T.sub.calls}`, 380, 304, w - 400);
      } else if (state.tab === 1) {
        // 99퍼센트 고리
        const cx = 190;
        const cy = 195;
        g.lineWidth = 34;
        g.strokeStyle = '#26404a';
        g.beginPath();
        g.arc(cx, cy, 90, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = '#7fe8ff';
        g.beginPath();
        g.arc(cx, cy, 90, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.99);
        g.stroke();
        g.textAlign = 'center';
        g.fillStyle = '#eafff6';
        g.font = `800 34px ${FONT}`;
        g.fillText(T.sub.ring99, cx, cy - 8, 130);
        g.fillStyle = '#ffd36a';
        g.font = `700 26px ${FONT}`;
        g.fillText(T.sub.ringNote, cx, cy + 30);
        g.textAlign = 'left';
        g.fillStyle = '#eafff6';
        g.font = `600 28px ${FONT}`;
        wrapText(g, D1[0]!, 340, 110, w - 380, 36, 4);
        g.fillStyle = '#e4c88a';
        g.font = `700 24px ${FONT}`;
        wrapText(g, S.also, 340, 270, w - 380, 32, 2);
      } else {
        g.textAlign = 'left';
        g.fillStyle = '#eafff6';
        g.font = `600 28px ${FONT}`;
        wrapText(g, S.now, 30, 100, w - 60, 36, 2);
        // 뉴욕 ↔ 런던
        g.fillStyle = '#ff8a4a';
        g.beginPath();
        g.arc(160, 230, 16, 0, Math.PI * 2);
        g.arc(w - 160, 230, 16, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#7fe8ff';
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(190, 222);
        g.lineTo(w - 190, 222);
        g.moveTo(w - 190, 242);
        g.lineTo(190, 242);
        g.stroke();
        g.fillStyle = '#eafff6';
        g.font = `800 28px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(T.sub.ny, 160, 276);
        g.fillText(T.sub.london, w - 160, 276);
        g.fillStyle = '#ffd36a';
        g.font = `800 36px ${FONT}`;
        g.fillText(`${T.sub.rt} ${T.sub.sec007}`, w / 2, 214);
        g.fillStyle = '#9fd6c0';
        g.font = `700 24px ${FONT}`;
        g.fillText(S.nowNote, w / 2, 304);
      }
    });
  };
  const refresh = (): void => {
    drawScene();
    drawInfo();
  };

  const ex = new Explode(
    [
      { obj: shell, dir: [0, 1, 0.8], dist: 0.55, label: S.tags.shell, labelOffset: [0, 0.3, 0] },
      { obj: bundle, dir: [0, 0, 0.3], dist: 0.15, label: S.tags.fiber, labelOffset: [0, -0.28, 0] }
    ],
    { bright: c.bright, color: WEB_COLOR, labelH: 0.06 }
  );
  dyn.add(ex.labels);

  const yaw = SLOT.yaw;
  tags.add(S.tags.land, loc(px, PH, pz, yaw, -1.5, 1.98, -0.3), { yaw, color: WEB_COLOR });
  tags.add(T.sub.section, loc(px, PH, pz, yaw, 1.3, 1.3, -0.1), { yaw, color: WEB_COLOR });
  light(c, [px, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.8, pz], { intensity: 95, angle: 0.55, lens: 'cool', color: 0xf2fbff });

  // ── 체험 ──
  const demo = new Demo();
  const gate = tagGate(c, 'net:wtags');
  let status: ReturnType<typeof statusLine> | null = null;
  let tabSeg: { set(i: number): void } | null = null;
  let running = false;

  const setTab = (i: number): void => {
    state.tab = i;
    tabSeg?.set(i);
    drawInfo();
    status?.set([`${D0[0]} ${D0[1]}`, `${D1[0]}`, `${S.now} ${S.nowNote}`][i]!, 'info');
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, `${S.bookLen} (${S.bookNote.replace(/\.$/, '')})`, S.move, `${TEXT.ui.also} — ${S.also}`],
    get view() {
      return panelView(px, PH + 0.85, pz, SLOT.yaw, 4.4, 0.45, 0.12);
    },
    notes: ['simple', 'size'],
    more: S.more,
    orbit: [2.2, 6],
    build(x, p) {
      status = statusLine(p);
      tabSeg = p.choices([...T.sub.tabs], (i) => setTab(i), state.tab);
      p.button(T.sub.sendBtn, () => {
        state.shots.push(0);
        status?.set(T.sub.lightTip, 'info');
      }, true);
      p.text(T.sub.sectionHint);
      explodeSlider(p, ex);
      addNote(p, 'simple');
      addNote(p, 'size');
      addPhoto(x, S.id);
      running = true;
      void demo;
      refresh();
      setTab(state.tab);
    },
    update(dt) {
      ex.update(dt);
      gate(ex.value < 0.12);
      if (!running) return;
      state.time += dt;
      state.shots = state.shots.map((u) => u + dt / 3.2).filter((u) => u <= 1.02);
      drawScene();
    },
    exit() {
      running = false;
      ex.set(0, true);
      gate(true);
      state.tab = 0;
      state.shots = [];
      refresh();
      status = null;
      tabSeg = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.3 });
  refresh();
  void LIGHT;
  return { stations: 1, update() {} };
}
