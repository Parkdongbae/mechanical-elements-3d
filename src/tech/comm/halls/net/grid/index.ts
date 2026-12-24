// 둘째 구역 「그물을 잇다」(주인) — 계산 기계와 전화선 · 패킷 교환 ① 왜, 누가 · ② 어떻게 만들었나 · ③ 어디에 처음, 그래서.
// 모든 전시대는 자기 자리(zone.ts SLOTS)에서 통로 쪽(+z, yaw 로 돌림)을 본다. 정적인 몸체는 c.statics(합쳐짐), 움직이는 것은 kit.root.
// 숫자·이름은 data.ts(값 표 V3-xxx)에서만 읽는다. 모델은 「단순하게 그린 모형」 꼬리표를 단다.

import * as THREE from 'three';
import {
  type Ctx,
  type Status,
  TagBag,
  Exp,
  Demo,
  addStation,
  statusLine,
  levelChoice,
  light,
  hangPhoto,
  panelPhotos,
  woodPlinth,
  rod,
  frontView,
  Board,
  creamBack,
  inkCss,
  rng,
  clamp01,
  smooth,
  GRID_COLOR,
  BRASS,
  CREAM,
  PHOSPHOR,
  PACKET,
  SOUND,
  BIT_ON,
  OK_COLOR,
  BAD_COLOR,
  LIGHT
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H, type Zone } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { Explode, explodeSlider } from '../../../../shared/explode';
import type { ExpPanel } from '../../../../../musk/kit/ui';

const G_ = TEXT.grid;
const U = TEXT.ui;
const TOP = 0.8;

interface Part {
  stations: number;
  update(dt: number, t: number): void;
}

/** 전시대 자리 틀: G(움직이는 것, kit.root) · st(정적, c.statics) · toW(지역 → 세계) */
function frame(c: Ctx, id: string): { X: number; Z: number; yaw: number; G: THREE.Group; st: THREE.Group; toW(lx: number, ly: number, lz: number): [number, number, number] } {
  const s = SLOTS[id]!;
  const [X, Z] = s.pos;
  const yaw = s.yaw;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = yaw;
  c.kit.root.add(G);
  const st = new THREE.Group();
  st.position.copy(G.position);
  st.rotation.y = yaw;
  c.statics.add(st);
  const axis = new THREE.Vector3(0, 1, 0);
  return {
    X,
    Z,
    yaw,
    G,
    st,
    toW(lx, ly, lz) {
      const v = new THREE.Vector3(lx, ly, lz).applyAxisAngle(axis, yaw);
      return [X + v.x, v.y, Z + v.z];
    }
  };
}

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** 창 안 작은 단추 줄 */
function btnRow(p: ExpPanel): HTMLElement {
  const r = document.createElement('div');
  Object.assign(r.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
  p.body.appendChild(r);
  return r;
}
function mkBtn(parent: HTMLElement, label: string, on: () => void, primary = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = primary ? 'mk-btn mk-btn-primary' : 'mk-btn';
  b.textContent = label;
  b.addEventListener('click', on);
  parent.appendChild(b);
  return b;
}

/** 소리 조각 그림: 낮은 소리(느린 물결) / 높은 소리(빠른 물결) */
function wave(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, high: boolean, col: string, lw = 4): void {
  const cyc = high ? 4 : 1.5;
  g.strokeStyle = col;
  g.lineWidth = lw;
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const yy = y + h / 2 - Math.sin(u * Math.PI * 2 * cyc) * (h * 0.38);
    if (i === 0) g.moveTo(x + u * w, yy);
    else g.lineTo(x + u * w, yy);
  }
  g.stroke();
}

// ═════════════════ 계산 기계와 전화선(에니악 · 모뎀) ═════════════════

function buildEniac(c: Ctx, tags: TagBag): Part {
  const S = G_.eniac;
  const F = frame(c, S.id);
  const { G, st, toW, X, Z, yaw } = F;
  const ink = inkCss(c.bright);

  // 바닥 틀: 에니악 방 넓이(가로 약 9 m · 세로 약 15 m)를 1/7.5 로 줄인 평면(바닥에 눕힘)
  const PW = 9 / 7.5;
  const PD = 15 / 7.5;
  const PX = -1.75;
  const plan = new Board(480, 800, PW, PD, (g, w, h) => {
    g.fillStyle = c.bright ? 'rgba(243,230,196,0.9)' : 'rgba(30,40,32,0.9)';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = css(GRID_COLOR);
    g.lineWidth = 10;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.setLineDash([18, 12]);
    g.lineWidth = 4;
    g.strokeRect(40, 40, w - 80, h - 80);
    g.setLineDash([]);
    g.fillStyle = c.bright ? '#2a1d12' : '#dff7e8';
    g.font = `900 44px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(S.planW, w / 2, 80);
    g.save();
    g.translate(80, h / 2);
    g.rotate(-Math.PI / 2);
    g.fillText(S.planD, 0, 0);
    g.restore();
    g.font = `800 30px ${FONT}`;
    g.fillText(S.planTitle, w / 2, h / 2 - 20, w - 140);
    g.fillText(S.planYear, w / 2, h / 2 + 28);
  }, 0.35);
  plan.mesh.rotation.x = -Math.PI / 2;
  plan.mesh.position.set(PX, 0.025, 0);
  G.add(plan.mesh);
  for (const [w, d, x, z] of [
    [PW + 0.06, 0.04, PX, -PD / 2],
    [PW + 0.06, 0.04, PX, PD / 2],
    [0.04, PD, PX - PW / 2, 0],
    [0.04, PD, PX + PW / 2, 0]
  ] as const)
    st.add(box(w, 0.04, d, c.M.brass, x, 0.02, z));

  // 진공관 함(일부만 그림): 강판 함 앞면에 빛나는 진공관 줄
  const CX = -0.35;
  st.add(box(0.95, 1.9, 0.42, c.M.cabinet, CX, 0.95, -0.55));
  st.add(box(0.85, 1.2, 0.02, c.M.ink, CX, 1.15, -0.33));
  const COLS = 8;
  const ROWS = 9;
  const tubes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.09, 8), new THREE.MeshStandardMaterial({ color: 0xffb070, emissive: 0xff8a3a, emissiveIntensity: 1.4, roughness: 0.4 }), COLS * ROWS);
  const m4 = new THREE.Matrix4();
  for (let r = 0; r < ROWS; r++)
    for (let k = 0; k < COLS; k++) {
      m4.makeTranslation(CX - 0.35 + k * 0.1, 0.65 + r * 0.12, -0.3);
      tubes.setMatrixAt(r * COLS + k, m4);
    }
  G.add(tubes);
  c.kit.collider.addBox(...((): [number, number, number, number] => {
    const p = toW(CX, 0, -0.55);
    return [p[0], p[2], 0.55, 0.3];
  })());

  // 책상 + 모뎀 두 대 + 전화선
  const DX = 1.3;
  woodPlinth(c, ...((): [number, number] => {
    const p = toW(DX, 0, 0.15);
    return [p[0], p[2]];
  })(), 1.0, 0.42, TOP, yaw);
  const MX = [DX - 0.72, DX + 0.72];
  for (const mx of MX) {
    st.add(box(0.36, 0.14, 0.26, c.M.cabinet, mx, TOP + 0.07, 0.2));
    st.add(box(0.3, 0.02, 0.005, c.M.phosphor, mx, TOP + 0.1, 0.333));
  }
  const LY = TOP + 0.05;
  st.add(rod([MX[0]! + 0.18, LY, 0.25], [MX[1]! - 0.18, LY, 0.25], 0.008, c.M.cord, 6));
  // 컴퓨터(단말) 두 대 — 화면
  for (const mx of MX) st.add(box(0.06, 0.32, 0.06, c.M.steel, mx, TOP + 0.3, -0.05));
  // 소리 조각(움직임): 선 위를 지나는 작은 상자 8 개
  const N = 8;
  const toneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.4 });
  const tones = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), toneMat, N);
  tones.count = 0;
  G.add(tones);
  const colLow = new THREE.Color(SOUND);
  const colHigh = new THREE.Color(LIGHT);
  // 뒤 그림판: 보내는 줄 · 소리 조각 · 받는 줄
  let bits: number[] = [];
  let line: number[] = []; // 전화선을 지난 뒤의 소리(잡음 반영) 0 낮은 · 1 높은
  let recv: (number | null)[] = [];
  let phase: 'idle' | 'line' | 'recv' | 'done' = 'idle';
  let level: 0 | 1 = 0;
  let noise = 0;
  let sel = 0;
  let flipAt = -1;
  const board = new Board(1100, 620, 1.9, 1.07, () => {}, c.bright ? 0.4 : 0.75);
  board.mesh.position.set(DX, 1.62, -0.25);
  G.add(board.mesh);
  st.add(box(1.96, 1.13, 0.03, c.M.wood, DX, 1.62, -0.27));
  st.add(rod([DX - 0.8, TOP, -0.27], [DX - 0.8, 1.1, -0.27], 0.018, c.M.brass, 8), rod([DX + 0.8, TOP, -0.27], [DX + 0.8, 1.1, -0.27], 0.018, c.M.brass, 8));
  const drawBoard = (): void =>
    board.setDraw((g, w, h) => {
      creamBack(g, w, h, c.bright);
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const cw = 100;
      const x0 = 250;
      const row = (y: number, label: string, cell: (i: number, x: number) => void): void => {
        g.fillStyle = ink;
        g.font = `800 28px ${FONT}`;
        g.fillText(label, 24, y, 220);
        for (let i = 0; i < N; i++) {
          const x = x0 + i * cw;
          g.strokeStyle = c.bright ? '#b9a682' : '#6d5d47';
          g.lineWidth = 3;
          roundRect(g, x + 4, y - 50, cw - 8, 100, 10);
          g.stroke();
          cell(i, x);
        }
      };
      row(110, S.sendLabel, (i, x) => {
        g.fillStyle = bits[i] ? css(BIT_ON) : ink;
        g.font = `900 64px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(String(bits[i] ?? ''), x + cw / 2, 112);
        g.textAlign = 'left';
      });
      row(290, S.toneLabel, (i, x) => {
        if (phase === 'idle' || line[i] === undefined) return;
        wave(g, x + 12, 250, cw - 24, 80, line[i] === 1, line[i] === 1 ? css(LIGHT) : css(SOUND), 6);
        if (i === flipAt && phase !== 'line') {
          g.fillStyle = css(BAD_COLOR);
          g.font = `900 26px ${FONT}`;
          g.textAlign = 'center';
          g.fillText(S.noise, x + cw / 2, 350);
          g.textAlign = 'left';
        }
      });
      row(470, S.recvLabel, (i, x) => {
        const v = recv[i];
        g.fillStyle = v === null || v === undefined ? (c.bright ? '#b9a682' : '#6d5d47') : v === bits[i] ? css(OK_COLOR) : css(BAD_COLOR);
        g.font = `900 64px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(v === null || v === undefined ? '?' : String(v), x + cw / 2, 472);
        g.textAlign = 'left';
      });
      g.font = `800 26px ${FONT}`;
      g.fillStyle = ink;
      g.fillText(level === 0 ? S.rule : S.ruleHidden.split('.')[0] + '.', 24, h - 40, w - 48);
    });
  // 이름표
  tags.add(S.tags.room, toW(PX, 0.12, PD / 2 + 0.12), { yaw, pitch: -1.2, color: GRID_COLOR });
  tags.add(S.tags.tubes, toW(CX, 2.05, -0.4), { yaw, color: GRID_COLOR });
  tags.add(S.tags.modem, toW(MX[0]!, TOP + 0.26, 0.36), { yaw, color: GRID_COLOR });
  tags.add(S.tags.modem2, toW(MX[1]!, TOP + 0.26, 0.36), { yaw, color: GRID_COLOR });
  tags.add(S.tags.line, toW(DX, LY + 0.1, 0.36), { yaw, color: GRID_COLOR });
  light(c, toW(0.2, ROOM_H - 0.4, 2.6), toW(0.2, 1.0, 0), { intensity: 190, angle: 0.5 });
  hangPhoto(c, S.id, toW(-1.75, 1.75, -1.25), yaw, 0.75);

  // ── 체험 ──
  let status: Status | null = null;
  let slotsEl: HTMLElement | null = null;
  let noiseSl: { set(v: number): void } | null = null;
  let lineT = 0;
  let seed = 3;
  const demo = new Demo();
  const newRow = (): void => {
    const r = rng(seed++);
    bits = Array.from({ length: N }, () => (r() < 0.5 ? 0 : 1));
    if (bits.every((b) => b === bits[0])) bits[3] = 1 - bits[0]!;
    line = [];
    recv = bits.map(() => null);
    phase = 'idle';
    flipAt = -1;
    sel = 0;
    tones.count = 0;
    status?.set(S.needMod);
    drawBoard();
    paintSlots();
  };
  const paintSlots = (): void => {
    if (!slotsEl) return;
    slotsEl.innerHTML = '';
    for (let i = 0; i < N; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-btn';
      b.setAttribute('aria-label', S.slot(i + 1));
      Object.assign(b.style, { minWidth: '44px', padding: '4px 2px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' });
      if (i === sel && phase === 'recv') b.style.outline = `3px solid ${css(GRID_COLOR)}`;
      const cv = document.createElement('canvas');
      cv.width = 80;
      cv.height = 40;
      cv.style.width = '40px';
      cv.style.height = '20px';
      const g = cv.getContext('2d')!;
      if (line[i] !== undefined && phase !== 'idle' && phase !== 'line') wave(g, 2, 0, 76, 40, line[i] === 1, line[i] === 1 ? css(LIGHT) : css(SOUND), 4);
      const v = document.createElement('b');
      v.textContent = recv[i] === null || recv[i] === undefined ? '?' : String(recv[i]);
      b.append(cv, v);
      b.addEventListener('click', () => {
        sel = i;
        paintSlots();
      });
      slotsEl.appendChild(b);
    }
  };
  const modulate = (): void => {
    if (phase === 'line') return;
    if (phase !== 'idle') {
      recv = bits.map(() => null);
      flipAt = -1;
    }
    // 잡음: 잡음 크기만큼 한 칸의 높낮이가 뒤집힐 수 있다(체험용 — 보통에서만)
    line = bits.slice();
    flipAt = -1;
    if (level === 1 && noise > 0) {
      const r = rng(seed * 7 + Math.round(noise * 100));
      if (r() < 0.25 + noise * 0.7) {
        flipAt = Math.floor(r() * N);
      }
    }
    phase = 'line';
    lineT = 0;
    tones.count = N;
    status?.set(S.sending);
    drawBoard();
    paintSlots();
  };
  const pick = (v: number): void => {
    if (phase !== 'recv') {
      status?.set(S.needMod, 'bad');
      return;
    }
    recv[sel] = v;
    sel = Math.min(N - 1, sel + 1);
    drawBoard();
    paintSlots();
  };
  const demodulate = (): boolean => {
    if (phase === 'idle' || phase === 'line') {
      status?.set(S.needMod, 'bad');
      return false;
    }
    const miss = recv.findIndex((v) => v === null);
    if (miss >= 0) {
      sel = miss;
      paintSlots();
      status?.set(S.pickHint, 'bad');
      return false;
    }
    if (recv.every((v, i) => v === 1 - line[i]!)) {
      status?.set(S.flipped, 'bad');
      return false;
    }
    const bad = recv.findIndex((v, i) => v !== line[i]);
    if (bad >= 0) {
      status?.set(S.wrong(bad + 1), 'bad');
      return false;
    }
    const noisy = recv.findIndex((v, i) => v !== bits[i]);
    phase = 'done';
    drawBoard();
    if (noisy >= 0) status?.set(S.noisy(noisy + 1), 'bad');
    else status?.set(S.ok, 'ok');
    return noisy < 0;
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    notes: ['exp', 'simple', S.modemRule, S.tubes, S.plan],
    more: S.more,
    view: frontView(X, 1.2, Z, yaw, 4.6, 0.9),
    viewPhone: { pos: toW(0.4, 3.4, 6.2), target: toW(0.4, 1.0, 0) },
    build(_x, p) {
      levelChoice(p, (lv) => {
        level = lv;
        demo.stop();
        noise = 0;
        noiseSl?.set(0);
        newRow();
        status?.set(lv === 0 ? S.needMod : `${S.needMod} ${S.ruleHidden}`);
      });
      status = statusLine(p);
      const r1 = btnRow(p);
      mkBtn(r1, S.modBtn, modulate, true);
      mkBtn(r1, S.demodBtn, demodulate);
      mkBtn(r1, S.newBtn, () => {
        demo.stop();
        newRow();
      });
      mkBtn(r1, U.demo, () => {
        // 시범은 쉬움 줄 하나(잡음 없이)를 변조 → 전화선 → 복조까지
        noise = 0;
        noiseSl?.set(0);
        newRow();
        demo.start([
          { at: 0.3, run: () => (modulate(), status?.set(`${U.demo}: ${S.demo[0]}`)) },
          { at: 1.2, run: () => status?.set(`${U.demo}: ${S.demo[1]}`) },
          {
            at: 3.0,
            run: () => {
              status?.set(`${U.demo}: ${S.demo[2]}`);
              recv = line.slice();
              drawBoard();
              paintSlots();
            }
          },
          { at: 4.6, run: () => (demodulate() ? status?.set(`${S.ok} ${U.demoEnd}`, 'ok') : status?.set(`${status.el.textContent} ${U.demoEnd}`, 'bad')) }
        ]);
      });
      p.text(S.pickHint, 'mk-exp-note');
      slotsEl = document.createElement('div');
      Object.assign(slotsEl.style, { display: 'flex', flexWrap: 'wrap', gap: '4px', margin: '6px 0' });
      p.body.appendChild(slotsEl);
      const r2 = btnRow(p);
      mkBtn(r2, S.pick0, () => pick(0));
      mkBtn(r2, S.pick1, () => pick(1));
      noiseSl = p.slider({
        label: S.noise,
        min: 0,
        max: 100,
        step: 5,
        value: 0,
        format: (v) => `${v}%`,
        ends: S.noiseEnds,
        onInput: (v) => {
          if (level === 0) {
            noiseSl?.set(0);
            status?.set(S.noiseOff);
            return;
          }
          noise = v / 100;
        }
      });
      panelPhotos(p, S.id);
      newRow();
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      status = null;
      slotsEl = null;
      noiseSl = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [toW(0.6, 0, 1.6)[0], toW(0.6, 0, 1.6)[2]], exp, reach: 3.0, bubbleY: 2.4, verb: S.verb });
  drawBoard();

  const col = new THREE.Color();
  let blinkT = 0;
  return {
    stations: 1,
    update(dt, t) {
      // 진공관 깜박임(몇 개만)
      blinkT += dt;
      if (blinkT > 0.25) {
        blinkT = 0;
        for (let i = 0; i < 6; i++) {
          const k = Math.floor(((t * 13.7 + i * 17) % 1) * COLS * ROWS);
          col.setHSL(0.07, 1, 0.45 + ((i + Math.floor(t * 3)) % 2) * 0.2);
          tubes.setColorAt(k, col);
        }
        if (tubes.instanceColor) tubes.instanceColor.needsUpdate = true;
      }
      if (phase === 'line') {
        lineT += dt / 2.2;
        const x0 = MX[0]! + 0.2;
        const x1 = MX[1]! - 0.2;
        for (let i = 0; i < N; i++) {
          const u = clamp01(lineT * 1.6 - i * 0.08);
          const hi = line[i] === 1;
          m4.makeTranslation(x0 + (x1 - x0) * smooth(0, 1, u), LY + 0.05 + (hi ? 0.03 : 0) + Math.sin(t * (hi ? 18 : 7) + i) * 0.01, 0.25);
          tones.setMatrixAt(i, m4);
          tones.setColorAt(i, i === flipAt && u > 0.5 ? (hi ? colLow : colHigh) : hi ? colHigh : colLow);
        }
        tones.instanceMatrix.needsUpdate = true;
        if (tones.instanceColor) tones.instanceColor.needsUpdate = true;
        if (lineT >= 1) {
          // 잡음이 낀 칸은 높낮이가 바뀐 채 도착
          if (flipAt >= 0) line[flipAt] = 1 - line[flipAt]!;
          phase = 'recv';
          sel = 0;
          status?.set(S.arrived);
          drawBoard();
          paintSlots();
        }
      }
    }
  };
}

// ═════════════════ 패킷 교환 ① 왜, 누가(두 방식 견주기) ═════════════════

function buildWhy(c: Ctx, tags: TagBag): Part {
  const S = G_.why;
  const F = frame(c, S.id);
  const { G, st, toW, X, Z, yaw } = F;
  const [wx, , wz] = toW(0, 0, 0);
  woodPlinth(c, wx, wz, 1.45, 0.62, TOP, yaw);
  const Y = TOP + 0.06;
  // 뒤 줄: 전화 방식(가운데 교환국)
  const CZ = -0.3;
  const ex = { x: 0, z: CZ - 0.05 };
  const houses = { A: [-1.25, CZ], B: [1.25, CZ], C: [-0.9, CZ - 0.24], D: [0.9, CZ - 0.24] } as const;
  const exch = box(0.22, 0.16, 0.16, c.M.cabinet, ex.x, Y + 0.08, ex.z);
  G.add(exch);
  const houseMat = c.M.woodLight;
  for (const [x, z] of Object.values(houses)) st.add(box(0.12, 0.1, 0.1, houseMat, x, Y + 0.05, z));
  const cLines: THREE.Mesh[] = [];
  const lineMat = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0x8a9a90, emissive: 0x000000, roughness: 0.5 });
  for (const k of ['A', 'B', 'C', 'D'] as const) {
    const [x, z] = houses[k];
    const m = rod([x, Y + 0.05, z], [ex.x, Y + 0.05, ex.z], 0.012, lineMat(), 6);
    cLines.push(m);
    G.add(m);
  }
  // 앞 줄: 패킷 방식(그물)
  const PZ = 0.3;
  const P: Record<string, [number, number]> = { A: [-1.25, PZ], R1: [-0.55, PZ - 0.16], R2: [-0.55, PZ + 0.18], R3: [0.15, PZ - 0.16], R4: [0.15, PZ + 0.18], R5: [0.7, PZ], B: [1.25, PZ] };
  const links: [string, string][] = [
    ['A', 'R1'],
    ['A', 'R2'],
    ['R1', 'R2'],
    ['R1', 'R3'],
    ['R2', 'R4'],
    ['R3', 'R4'],
    ['R3', 'R5'],
    ['R4', 'R5'],
    ['R5', 'B']
  ];
  const pLines = new Map<string, THREE.Mesh>();
  for (const [a, b] of links) {
    const m = rod([P[a]![0], Y + 0.03, P[a]![1]], [P[b]![0], Y + 0.03, P[b]![1]], 0.01, lineMat(), 6);
    pLines.set(`${a}-${b}`, m);
    G.add(m);
  }
  for (const [k, [x, z]] of Object.entries(P)) {
    if (k === 'A' || k === 'B') st.add(box(0.12, 0.1, 0.1, houseMat, x, Y + 0.05, z));
    else st.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14), c.M.steel).translateX(x).translateY(Y + 0.025).translateZ(z));
  }
  // 움직이는 점: 전화 방식 말 점(4) + 패킷 조각(6: 주황 3 · 회색 3)
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.5 }), 4);
  const pieces = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.035, 0.045), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45 }), 6);
  const waitDot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: 0x9a9a9a }));
  waitDot.position.set(houses.C[0], Y + 0.14, houses.C[1]);
  G.add(dots, pieces, waitDot);
  const cOrange = new THREE.Color(PACKET);
  const cGrey = new THREE.Color(0x9aa29e);
  const cVoice = new THREE.Color(SOUND);
  for (let i = 0; i < 6; i++) pieces.setColorAt(i, i < 3 ? cOrange : cGrey);
  for (let i = 0; i < 4; i++) dots.setColorAt(i, cVoice);
  // 이름표
  tags.add(S.tags.center, toW(0, Y + 0.32, CZ - 0.05), { yaw, color: GRID_COLOR });
  tags.add(S.tags.mesh, toW(-0.2, Y + 0.14, PZ + 0.44), { yaw, color: GRID_COLOR });
  tags.add(S.tags.piece, toW(1.0, Y + 0.2, PZ + 0.25), { yaw, color: GRID_COLOR });
  tags.add(S.waiting, toW(houses.C[0] - 0.05, Y + 0.24, houses.C[1]), { yaw, color: GRID_COLOR });
  // 두 줄 이름 판
  const rowsBoard = new Board(900, 300, 1.5, 0.5, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    g.fillStyle = inkCss(c.bright);
    g.font = `900 40px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(`${S.back} · ${S.rowCircuit}`, 30, h * 0.33, w - 60);
    g.fillText(`${S.front} · ${S.rowPacket}`, 30, h * 0.7, w - 60);
  }, c.bright ? 0.4 : 0.7);
  rowsBoard.mesh.position.set(0, 1.5, -0.6);
  G.add(rowsBoard.mesh);
  st.add(box(1.56, 0.56, 0.03, c.M.wood, 0, 1.5, -0.62), rod([0, TOP, -0.62], [0, 1.22, -0.62], 0.018, c.M.brass, 8));
  light(c, toW(0, ROOM_H - 0.4, 2.4), toW(0, 1.0, 0), { intensity: 170, angle: 0.42 });

  // ── 상태 ──
  let running = false;
  let centerBroken = false;
  let linkBroken = false;
  let t = 0;
  let status: Status | null = null;
  const paintLines = (): void => {
    const lit = (m: THREE.Mesh, col: number | null, broken = false): void => {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.set(broken ? BAD_COLOR : col ?? 0x8a9a90);
      mat.emissive.set(broken ? BAD_COLOR : col ?? 0x000000);
      mat.emissiveIntensity = broken || col ? 0.5 : 0;
    };
    cLines.forEach((m, i) => lit(m, running && i < 2 ? SOUND : null, centerBroken));
    exch.rotation.z = centerBroken ? 0.35 : 0;
    exch.position.y = centerBroken ? Y + 0.05 : Y + 0.08;
    for (const [k, m] of pLines) lit(m, running ? PACKET : null, linkBroken && k === 'R1-R3');
  };
  paintLines();
  const pathMain = ['A', 'R1', 'R3', 'R5', 'B'];
  const pathAlt = ['A', 'R2', 'R4', 'R5', 'B'];
  const greyPath = ['R1', 'R3', 'R5', 'B'];
  const greyAlt = ['A', 'R2', 'R4', 'R5'];
  const along = (path: string[], u: number): [number, number] => {
    const segs = path.length - 1;
    const f = clamp01(u) * segs;
    const i = Math.min(segs - 1, Math.floor(f));
    const k = f - i;
    const a = P[path[i]!]!;
    const b = P[path[i + 1]!]!;
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  const m4 = new THREE.Matrix4();
  const check = (): void => {
    if (centerBroken && linkBroken && running) status?.set(S.ok, 'ok');
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: S.six,
    sixStart: 'why',
    notes: ['simple'],
    view: frontView(X, 1.05, Z, yaw, 3.0, 1.0),
    viewPhone: { pos: toW(0, 2.5, 3.1), target: toW(0, 0.85, 0) },
    build(_x, p) {
      status = statusLine(p);
      status.set(S.hint);
      const r = btnRow(p);
      mkBtn(
        r,
        S.runBtn,
        () => {
          running = true;
          t = 0;
          paintLines();
          status?.set(centerBroken ? S.brokeCircuit : S.idleCircuit);
        },
        true
      );
      mkBtn(r, S.breakBtn, () => {
        centerBroken = true;
        paintLines();
        status?.set(S.brokeCircuit, 'bad');
        check();
      });
      mkBtn(r, S.breakLinkBtn, () => {
        linkBroken = true;
        paintLines();
        status?.set(running ? S.brokePacket : S.hint, running ? 'ok' : 'info');
        check();
      });
      mkBtn(r, S.fixBtn, () => {
        centerBroken = false;
        linkBroken = false;
        paintLines();
        status?.set(S.hint);
      });
      p.text(S.legend, 'mk-exp-note');
    },
    update(dt) {
      if (!running) return;
      t += dt;
      // 상태 글: 쉬는 동안 번갈아 알림
      const ph = Math.floor(t / 4) % 2;
      if (!centerBroken && !linkBroken && Math.abs((t % 4) - 0.02) < dt) status?.set(ph === 0 ? S.idleCircuit : S.idlePacket);
    },
    exit() {
      status = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [toW(0, 0, 1.4)[0], toW(0, 0, 1.4)[2]], exp, reach: 2.6, bubbleY: 2.2, verb: S.verb });
  return {
    stations: 1,
    update(dt) {
      const tt = (running ? t : 0) + 0 * dt;
      // 전화 방식: 말(점)은 몰려 가다 쉰다 — 쉬는 동안에도 길은 두 사람 몫(색 유지)
      for (let i = 0; i < 4; i++) {
        const cyc = (tt * 0.5 + i * 0.12) % 2;
        const on = running && !centerBroken && cyc < 1;
        const u = cyc;
        const x = u < 0.5 ? houses.A[0] + (ex.x - houses.A[0]) * (u * 2) : ex.x + (houses.B[0] - ex.x) * ((u - 0.5) * 2);
        const z = u < 0.5 ? houses.A[1] + (ex.z - houses.A[1]) * (u * 2) : ex.z + (houses.B[1] - ex.z) * ((u - 0.5) * 2);
        m4.makeScale(on ? 1 : 0.0001, on ? 1 : 0.0001, on ? 1 : 0.0001).setPosition(x, Y + 0.08, z);
        dots.setMatrixAt(i, m4);
      }
      dots.instanceMatrix.needsUpdate = true;
      waitDot.position.y = Y + 0.14 + (running ? Math.sin(tt * 3) * 0.01 : 0);
      // 패킷: 주황(우리 조각) · 회색(다른 사람 조각)이 같은 길을 나눠 씀
      for (let i = 0; i < 6; i++) {
        const mine = i < 3;
        const u = ((tt * 0.22 + (i % 3) * 0.33 + (mine ? 0 : 0.16)) % 1.2) / 1.0;
        let path = mine ? pathMain : greyPath;
        if (linkBroken) path = mine ? pathAlt : greyAlt;
        const [x, z] = along(path, u);
        const vis = running && u <= 1;
        m4.makeScale(vis ? 1 : 0.0001, vis ? 1 : 0.0001, vis ? 1 : 0.0001).setPosition(x, Y + 0.07, z);
        pieces.setMatrixAt(i, m4);
      }
      pieces.instanceMatrix.needsUpdate = true;
    }
  };
}

// ═════════════════ 패킷 교환 ② 어떻게 만들었나(조각 떼어 보기) ═════════════════

function buildHow(c: Ctx, tags: TagBag): Part {
  const S = G_.how;
  const F = frame(c, S.id);
  const { G, st, toW, X, Z, yaw } = F;
  const [wx, , wz] = toW(0, 0, 0);
  woodPlinth(c, wx, wz, 1.45, 0.62, TOP, yaw);
  const Y = TOP;
  const words = S.letter.split(' ');
  // 왼쪽: 편지 판 · 가운데: 교환 장치 · 오른쪽: 합치기 판
  const letter = new Board(600, 220, 0.62, 0.23, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    g.fillStyle = inkCss(c.bright);
    g.font = `900 44px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(S.letter, w / 2, h / 2, w - 30);
  }, c.bright ? 0.4 : 0.7);
  letter.mesh.rotation.x = -0.9;
  letter.mesh.position.set(-1.0, Y + 0.14, -0.25);
  G.add(letter.mesh);
  st.add(box(0.66, 0.02, 0.2, c.M.wood, -1.0, Y + 0.05, -0.28));
  st.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16), c.M.steel).translateY(Y + 0.06).translateZ(-0.25));
  st.add(box(0.7, 0.02, 0.24, c.M.ink, 1.0, Y + 0.01, -0.25));
  const path = (k: number): [number, number, number][] => [
    [-0.7, Y + 0.08, -0.25],
    [-0.35, Y + 0.08, -0.25 + k * 0.18],
    [0, Y + 0.14, -0.25],
    [0.35, Y + 0.08, -0.25 - k * 0.18],
    [0.68, Y + 0.08, -0.25]
  ];
  for (const k of [-1, 1]) {
    const pts = path(k);
    for (let i = 0; i < pts.length - 1; i++) st.add(rod(pts[i]!, pts[i + 1]!, 0.006, c.M.cord, 5));
  }
  // 작은 조각 6 개(글 칸에 낱말)
  const small: THREE.Mesh[] = words.map((wd, i) => {
    const tex = new Board(256, 128, 0.12, 0.06, (g, w, h) => {
      g.fillStyle = css(PACKET);
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#3a2410';
      g.fillRect(0, 0, 70, h);
      g.fillStyle = '#ffe9c4';
      g.font = `900 56px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(i + 1), 35, h / 2);
      g.fillStyle = '#1a0f04';
      g.fillText(wd, 163, h / 2);
    }, 0.5);
    tex.mesh.visible = false;
    G.add(tex.mesh);
    return tex.mesh;
  });
  // 큰 조각 모형(떼어 보기): 받는 주소 · 순서 번호(머리표) + 글 칸
  const big = new THREE.Group();
  big.position.set(0, Y + 0.12, 0.25);
  G.add(big);
  const partTex = (label: string, col: number, w: number): THREE.MeshStandardMaterial => {
    const b = new Board(Math.round(w * 800), 140, 1, 1, (g, ww, hh) => {
      g.fillStyle = css(col);
      g.fillRect(0, 0, ww, hh);
      g.fillStyle = '#1a120a';
      g.font = `900 64px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, ww / 2, hh / 2, ww - 20);
    });
    const m = b.mesh.material as THREE.MeshStandardMaterial;
    m.emissiveIntensity = 0.25;
    b.mesh.geometry.dispose();
    return m;
  };
  const mkPart = (w: number, x: number, label: string, col: number): THREE.Mesh => {
    const side = new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 });
    const face = partTex(label, col, w);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.16), [side, side, side, side, face, side]);
    m.position.set(x, 0, 0);
    big.add(m);
    return m;
  };
  const pTo = mkPart(0.34, -0.42, S.parts[0]!.k, LIGHT);
  const pNum = mkPart(0.3, -0.1, S.parts[1]!.k, BIT_ON);
  const pBody = mkPart(0.58, 0.36, `${S.parts[2]!.k} 「우리」`, CREAM);
  const ex = new Explode(
    [
      { obj: pTo, dir: [-0.6, 0.8, 0.2], dist: 0.22, label: S.tags.to },
      { obj: pNum, dir: [0, 1, 0.3], dist: 0.22, label: S.tags.num },
      { obj: pBody, dir: [0.7, 0.5, 0.2], dist: 0.22, label: S.tags.body }
    ],
    { bright: c.bright, color: GRID_COLOR, labelH: 0.045 }
  );
  big.add(ex.labels);
  tags.add(S.tags.letter, toW(-1.0, Y + 0.32, -0.25), { yaw, color: GRID_COLOR });
  tags.add(S.tags.router, toW(0, Y + 0.3, -0.25), { yaw, color: GRID_COLOR });
  tags.add(S.tags.join, toW(1.0, Y + 0.2, -0.25), { yaw, color: GRID_COLOR });
  tags.add(S.tags.head, toW(-0.26, Y + 0.38, 0.25), { yaw, color: GRID_COLOR });
  light(c, toW(0, ROOM_H - 0.4, 2.4), toW(0, 1.0, 0), { intensity: 170, angle: 0.42 });

  // ── 체험 ──
  let status: Status | null = null;
  let anim = -1;
  let withNum = true;
  const arriveOrder = [1, 0, 3, 2, 5, 4]; // 도착 순서(서로 다른 길 — 체험용)
  let highlight: THREE.Mesh | null = null;
  const send = (num: boolean): void => {
    withNum = num;
    anim = 0;
    status?.set(S.sending);
  };
  const pickPart = (i: number): void => {
    const m = [pTo, pNum, pBody][i]!;
    highlight = m;
    status?.set(`${S.parts[i]!.k}: ${S.parts[i]!.t}`, 'info');
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: S.six,
    sixStart: 'build',
    notes: ['simple', 'exp'],
    more: S.more,
    view: frontView(X, 1.05, Z, yaw, 2.8, 0.95),
    viewPhone: { pos: toW(0, 2.5, 3.1), target: toW(0, 0.85, 0) },
    build(_x, p) {
      status = statusLine(p);
      status.set(S.hint);
      explodeSlider(p, ex, U.explode);
      p.text(S.pickPart, 'mk-exp-note');
      const r = btnRow(p);
      S.parts.forEach((pt, i) => mkBtn(r, pt.k, () => pickPart(i)));
      const r2 = btnRow(p);
      mkBtn(r2, S.cutBtn, () => send(true), true);
      mkBtn(r2, S.noNumBtn, () => send(false));
    },
    exit() {
      status = null;
      highlight = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [toW(0, 0, 1.4)[0], toW(0, 0, 1.4)[2]], exp, reach: 2.6, bubbleY: 2.2, verb: S.verb });
  const v = new THREE.Vector3();
  const lerpPath = (pts: [number, number, number][], u: number): THREE.Vector3 => {
    const f = clamp01(u) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const k = f - i;
    return v.set(pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * k, pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * k, pts[i]![2] + (pts[i + 1]![2] - pts[i]![2]) * k);
  };
  return {
    stations: 1,
    update(dt, t) {
      ex.update(dt);
      for (const m of [pTo, pNum, pBody]) {
        const mats = m.material as THREE.MeshStandardMaterial[];
        mats[4]!.emissiveIntensity = m === highlight ? 0.45 + Math.sin(t * 6) * 0.2 : 0.25;
      }
      if (anim < 0) return;
      anim += dt;
      // 0~3 초: 조각이 두 길로 나뉘어 감 · 3~4.5 초: 도착 순서대로 쌓임 · 4.5~ 초: 번호대로 정렬(번호가 있을 때)
      small.forEach((m, i) => {
        m.visible = true;
        const k = i % 2 === 0 ? -1 : 1;
        const start = i * 0.35;
        const u = clamp01((anim - start) / 1.6);
        const slotArr = arriveOrder.indexOf(i);
        const pArr: [number, number, number] = [0.72 + (slotArr % 3) * 0.13 - 0.13, Y + 0.05, -0.31 + Math.floor(slotArr / 3) * 0.12];
        const pSort: [number, number, number] = [0.72 + (i % 3) * 0.13 - 0.13, Y + 0.05, -0.31 + Math.floor(i / 3) * 0.12];
        if (u < 1) {
          m.position.copy(lerpPath(path(k), u));
          m.rotation.set(-Math.PI / 2, 0, 0);
        } else {
          const s = withNum ? smooth(4.5, 5.5, anim) : 0;
          m.position.set(pArr[0] + (pSort[0] - pArr[0]) * s, pArr[1], pArr[2] + (pSort[2] - pArr[2]) * s);
          m.rotation.set(-Math.PI / 2, 0, 0);
        }
      });
      if (anim > 3.6 && anim - dt <= 3.6) status?.set(S.shuffleNote);
      if (anim > 5.6 && anim - dt <= 5.6) {
        if (withNum) status?.set(`${S.joinNote} 「${S.letter}」`, 'ok');
        else status?.set(S.noNum(arriveOrder.map((i) => words[i]).join(' ')), 'bad');
      }
    }
  };
}

// ═════════════════ 패킷 교환 ③ 어디에 처음, 그래서(첫 메시지 「lo」) ═════════════════

function buildFirst(c: Ctx, tags: TagBag): Part {
  const S = G_.first;
  const F = frame(c, S.id);
  const { G, st, toW, X, Z, yaw } = F;
  const [wx, , wz] = toW(0, 0, 0);
  woodPlinth(c, wx, wz, 1.45, 0.62, TOP, yaw);
  const Y = TOP;
  // 보내는 컴퓨터 · 교환 장치(IMP — 원리 그림) · 받는 컴퓨터
  const term = (x: number): Board => {
    st.add(box(0.42, 0.3, 0.3, c.M.cabinet, x, Y + 0.15, -0.1));
    st.add(box(0.44, 0.03, 0.18, c.M.steel, x, Y + 0.015, 0.2));
    const b = new Board(320, 200, 0.32, 0.2, () => {}, 1.0);
    b.mesh.position.set(x, Y + 0.17, 0.052);
    G.add(b.mesh);
    return b;
  };
  const sendScr = term(-1.05);
  const recvScr = term(1.05);
  st.add(box(0.36, 0.82, 0.34, c.M.cabinet, 0, Y + 0.41, -0.2));
  st.add(box(0.3, 0.3, 0.01, c.M.phosphor, 0, Y + 0.56, -0.025));
  st.add(rod([-0.84, Y + 0.08, -0.1], [-0.18, Y + 0.08, -0.1], 0.008, c.M.cord, 6), rod([0.18, Y + 0.08, -0.1], [0.84, Y + 0.08, -0.1], 0.008, c.M.cord, 6));
  const msg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshStandardMaterial({ color: PACKET, emissive: PACKET, emissiveIntensity: 0.5 }));
  msg.visible = false;
  G.add(msg);
  // 뒤 판: 네 곳 · 시각
  const back = new Board(1000, 420, 1.7, 0.72, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    const ink = inkCss(c.bright);
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 40px ${FONT}`;
    g.fillText(S.sitesTitle, w / 2, 50);
    S.sites.forEach((s, i) => {
      const x = 130 + i * 247;
      g.fillStyle = css(GRID_COLOR);
      g.beginPath();
      g.arc(x, 150, 22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = ink;
      g.font = `800 26px ${FONT}`;
      const parts = s.length > 8 ? [s.slice(0, Math.ceil(s.length / 2)), s.slice(Math.ceil(s.length / 2))] : [s];
      parts.forEach((pp, k) => g.fillText(pp, x, 205 + k * 32, 240));
    });
    g.font = `900 36px ${FONT}`;
    g.fillStyle = css(BRASS);
    g.fillText(S.time, w / 2, 330);
    g.font = `700 24px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(TEXT.ui.simple, w / 2, 385);
  }, c.bright ? 0.4 : 0.7);
  back.mesh.position.set(0, 2.12, -0.5);
  G.add(back.mesh);
  st.add(box(1.76, 0.78, 0.03, c.M.wood, 0, 2.12, -0.52), rod([-0.7, Y, -0.52], [-0.7, 1.76, -0.52], 0.018, c.M.brass, 8), rod([0.7, Y, -0.52], [0.7, 1.76, -0.52], 0.018, c.M.brass, 8));
  tags.add(S.tags.sender, toW(-1.05, Y + 0.42, 0.05), { yaw, color: GRID_COLOR });
  tags.add(S.tags.imp, toW(0, Y + 0.95, -0.05), { yaw, color: GRID_COLOR });
  tags.add(S.tags.receiver, toW(1.05, Y + 0.42, 0.05), { yaw, color: GRID_COLOR });
  tags.add(S.tags.line, toW(-0.5, Y + 0.16, -0.02), { yaw, color: GRID_COLOR });
  light(c, toW(0, ROOM_H - 0.4, 2.4), toW(0, 1.1, 0), { intensity: 170, angle: 0.42 });
  hangPhoto(c, S.id, toW(-2.2, 1.7, -0.6), yaw, 0.6);

  // ── 체험 ──
  const word = S.word;
  let sent = 0; // 보낸 글자 수
  let crashed = false;
  let done = false;
  let phase: 'idle' | 'send' | 'wait' | 'retry' = 'idle';
  let t = 0;
  let status: Status | null = null;
  const screen = (b: Board, text: string, bad: boolean, label: string): void =>
    b.setDraw((g, w, h) => {
      g.fillStyle = '#04100a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = css(PHOSPHOR);
      g.font = `700 24px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(label, 14, 12, w - 28);
      g.font = `900 64px monospace`;
      g.fillText(text + (Math.floor(performance.now() / 500) % 2 ? '_' : ''), 18, 60);
      if (bad) {
        g.fillStyle = css(BAD_COLOR);
        g.font = `900 30px ${FONT}`;
        g.fillText(S.crash, 18, 150);
      }
    });
  const paint = (): void => {
    screen(sendScr, phase === 'idle' && !done ? '' : word, false, S.tags.sender);
    screen(recvScr, word.slice(0, sent), crashed, S.tags.receiver);
  };
  paint();
  const start = (): void => {
    if (phase === 'send' || phase === 'retry') return;
    sent = 0;
    crashed = false;
    done = false;
    phase = 'send';
    t = 0;
    status?.set(S.hint);
    paint();
  };
  const retry = (): void => {
    if (!crashed) {
      status?.set(S.needSend, 'bad');
      return;
    }
    phase = 'retry';
    sent = 0;
    crashed = false;
    t = 0;
    status?.set(`${S.later} …`);
    paint();
  };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: S.six,
    sixStart: 'first',
    notes: ['simple'],
    more: S.more,
    view: frontView(X, 1.25, Z, yaw, 3.2, 0.9),
    viewPhone: { pos: toW(0, 2.6, 3.6), target: toW(0, 1.2, 0) },
    build(_x, p) {
      status = statusLine(p);
      status.set(S.hint);
      const r = btnRow(p);
      mkBtn(r, S.sendBtn, start, true);
      mkBtn(r, S.retryBtn, retry);
      p.text(S.time, 'mk-exp-note');
      panelPhotos(p, S.id);
    },
    exit() {
      status = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [toW(0, 0, 1.4)[0], toW(0, 0, 1.4)[2]], exp, reach: 2.6, bubbleY: 2.4, verb: S.verb });
  let scrT = 0;
  return {
    stations: 1,
    update(dt) {
      scrT += dt;
      if (scrT > 0.5) {
        scrT = 0;
        paint();
      }
      if (phase === 'idle' || phase === 'wait') {
        msg.visible = false;
        return;
      }
      t += dt;
      const per = 1.1;
      const delay = phase === 'retry' ? 1.6 : 0;
      const tt = t - delay;
      if (tt < 0) return;
      const i = Math.floor(tt / per);
      const u = (tt % per) / per;
      // 처음 보낼 때는 세 번째 글자(g)가 가다가 멈춤
      if (phase === 'send' && i === 2 && u > 0.45) {
        crashed = true;
        phase = 'wait';
        msg.visible = false;
        status?.set(S.stopped, 'bad');
        paint();
        return;
      }
      if (i >= word.length) {
        phase = 'idle';
        done = true;
        sent = word.length;
        status?.set(S.retried, 'ok');
        paint();
        return;
      }
      msg.visible = true;
      msg.position.set(-0.84 + 1.68 * u, Y + 0.13 + Math.sin(u * Math.PI) * 0.05, -0.1);
      if (u + dt / per >= 1 && sent < i + 1) {
        sent = i + 1;
        paint();
      }
    }
  };
}

// ═════════════════ 구역 묶음 ═════════════════

export function buildGrid(c: Ctx): Zone {
  const tags = new TagBag(0.05, 'net:grid:tags');
  const parts: Part[] = [];
  for (const f of [buildEniac, buildWhy, buildHow, buildFirst]) {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[컴퓨터·인터넷관] 둘째 구역 전시대를 짓지 못했어요', e);
    }
  }
  tags.flush(c.kit.root);
  return {
    stations: parts.reduce((s, p) => s + p.stations, 0),
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {}
  };
}
