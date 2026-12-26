// smart-energy 「건물과 에너지」 — 똑같은 방 둘. 왼쪽은 조명과 냉난방을 늘 켜 두고, 오른쪽은 규칙을 정해 하루를 돌린 뒤 쓴 에너지의 막대 길이만 견준다(숫자 없음, 판정 2).
// 쉬움: 조명 규칙만 · 보통: 조명과 냉난방 규칙. 실패: 늘 켜 두기(똑같음) · 늘 꺼 두기(어둡거나 지내기 불편함) · 하나만 줄임(더 줄일 수 있음).
// 건물 겉의 태양 전지는 사진과 짧은 글만 — 원리는 에너지 박물관이 주인.
// 그리기 호출: 방 벽 2 · 사람 1 · 전등 1 · 바람 점 1 · 등 1 · 그림판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, photoWall } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, FlowDots, Lab, LampSet, addRow, backBoard, boardBg, boardBox, boardText, inst, pBox, pCyl, pRod, pickSeg, setAt, stage } from '../kit';
import { personG } from '../models';

const D = EXP.energy;
const T = STATIONS['smart-energy'];
const L = T.labels;
const CX = [-0.62, 0.62];
const W = 1.08;
const H = 0.62;
const ZB = -0.45;
const ZF = 0.2;
/** 하루(체험용): 7시에서 21시까지, 사람이 있는 때 */
const DAY0 = 7;
const DAY1 = 21;
const HERE = [
  [9, 12],
  [13.5, 17.5]
];
const DAYSEC = 11;
const isHere = (h: number): boolean => HERE.some(([a, b]) => h >= a! && h < b!);

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  photoWall(c, s, 'smart-energy-solar-facade', { lx: -1.35, y: 3.3, h: 0.95 });
  photoWall(c, s, 'smart-energy-solar-shingles', { lx: 0.5, y: 3.3, h: 0.76 });
  const g: THREE.BufferGeometry[] = [];
  const dz = ZF - ZB;
  const cz = (ZF + ZB) / 2;
  for (const x of CX) {
    g.push(pBox(0xc9d3d6, W, 0.03, dz, x, 0.015, cz), pBox(0x4a78b8, W + 0.04, 0.03, dz + 0.03, x, H, cz));
    for (const k of [-1, 1]) g.push(pBox(0xf1ede4, 0.025, H, dz, x + k * (W / 2 - 0.012), H / 2, cz));
    // 책상과 의자
    g.push(pBox(0xb98a5a, 0.34, 0.02, 0.18, x + 0.12, 0.2, -0.28), pBox(0x9a7046, 0.02, 0.17, 0.16, x - 0.03, 0.115, -0.28), pBox(0x9a7046, 0.02, 0.17, 0.16, x + 0.27, 0.115, -0.28), pBox(0x2b3a48, 0.14, 0.09, 0.01, x + 0.12, 0.265, -0.32));
    // 냉난방기 · 전등 줄 · 센서
    g.push(pBox(0xf8fbfb, 0.26, 0.08, 0.09, x - 0.3, 0.52, ZB + 0.05), pBox(0x9fb0b7, 0.2, 0.01, 0.01, x - 0.3, 0.49, ZB + 0.098), pRod(0x59666c, [x + 0.12, H, -0.15], [x + 0.12, 0.53, -0.15], 0.005), pCyl(0x59666c, 0.025, 0.03, 'y', x + 0.12, 0.525, -0.15, 18, 0.08));
    // 지붕 위 태양 전지(비스듬한 판)
    for (const k of [-0.3, 0, 0.3]) {
      const q = pBox(0x24406e, 0.26, 0.012, 0.3, 0, 0, 0);
      q.rotateX(0.35);
      q.translate(x + k, H + 0.085, cz);
      g.push(q, pBox(0x9fb0b7, 0.02, 0.1, 0.02, x + k, H + 0.055, cz - 0.1));
    }
  }
  g.push(pCyl(0xf8fbfb, 0.035, 0.02, 'y', CX[1]! + 0.36, H - 0.025, 0.02, 18));
  st.put(g, M.paint);
  st.tg(L.left!, CX[0]!, 0.06, 0.38);
  st.tg(L.right!, CX[1]!, 0.06, 0.38);
  st.tg(L.sensor!, CX[1]! + 0.24, H - 0.09, 0.22);
  st.tg(L.cell!, CX[0]! + 0.35, H + 0.06, 0.24);

  const walls = CX.map((x) => {
    const m = new THREE.MeshBasicMaterial({ color: 0xfff2c4, toneMapped: false });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.05, H - 0.04), m);
    p.position.set(x, H / 2, ZB + 0.004);
    st.g.add(p);
    return m;
  });
  const people = inst(personG(0.33, 0xe07b2e), M.paint, 2, st.g);
  const bulbs = new LampSet(CX.map((x): Pt => [x + 0.12, 0.505, -0.15]), new THREE.SphereGeometry(0.032, 16, 10), st.g, 0x6a7276, 0xfff0a8);
  const eye = new LampSet([[CX[1]! + 0.36, H - 0.04, 0.02]], new THREE.SphereGeometry(0.014, 12, 8), st.g);
  const wind = new FlowDots(CX.map((x): Pt[] => [[x - 0.3, 0.48, -0.35], [x - 0.28, 0.32, -0.15], [x - 0.05, 0.14, 0.02]]), 6, 0.013, M.drop, st.g, 0.4);

  let light = 0;
  let air = 0;
  /** 하루의 시각(−1 = 돌리지 않음) */
  let h = -1;
  let used = [0, 0];
  let running = false;
  let easyB = true;

  const board = backBoard(c, st, { pw: 1200, ph: 360, w: 1.95, y: 1.18 }, (q, w, bh) => {
    boardBg(q, w, bh);
    boardText(q, D.board, 40, 48, 40, '#9fdbe2');
    if (h >= 0) boardText(q, isHere(h) ? D.here : D.away, w - 40, 48, 40, isHere(h) ? '#ffd65a' : '#b9dbe0', 'right');
    D.bars.forEach((t, i) => {
      const y = 90 + i * 92;
      boardText(q, t, 40, y + 34, 40);
      boardBox(q, 250, y, w - 290, 68, 14, 'rgba(255,255,255,.12)');
      if (used[i]! > 0.004) boardBox(q, 250, y, Math.max(18, (w - 290) * used[i]!), 68, 14, i ? '#5fc7a0' : '#ff9d5c');
    });
    // 하루 자
    const x0 = 250;
    const W2 = w - 290;
    const px = (v: number): number => x0 + ((v - DAY0) / (DAY1 - DAY0)) * W2;
    boardBox(q, x0, 290, W2, 16, 8, '#42606a');
    for (const [a, b] of HERE) boardBox(q, px(a!), 290, px(b!) - px(a!), 16, 6, '#ffd65a');
    if (h >= 0) boardBox(q, px(h) - 5, 278, 10, 40, 5, '#ffffff');
    D.clock.forEach((t, i) => boardText(q, t, px([8, 13, 20][i]!), 334, 30, '#b9dbe0', 'center'));
  });

  const lightOn = (i: number): boolean => (i === 0 ? true : light === 0 || (light === 1 && h >= 0 && isHere(h)));
  const airOn = (i: number): boolean => !easyB && (i === 0 ? true : air === 0 || (air === 1 && h >= 0 && isHere(h)));

  let lightSeg: Seg | null = null;
  let airSeg: (Seg & { box: HTMLElement }) | null = null;
  const sync = (): void => {
    easyB = lab.easy;
    lightSeg?.set(light);
    airSeg?.set(air);
    if (airSeg) airSeg.box.style.display = lab.easy ? 'none' : '';
    board.redraw();
  };
  const stop = (): void => {
    running = false;
    h = -1;
    used = [0, 0];
  };
  const judge = (): void => {
    running = false;
    if (!lab.on) return;
    lab.demoing = false;
    const r = lab.res;
    if (light === 2) r?.set('bad', D.dark);
    else if (!lab.easy && air === 2) r?.set('bad', D.cold);
    else if (lab.easy ? light === 0 : light === 0 && air === 0) r?.set('bad', fill(D.same, { 장치: D.things[lab.easy ? 0 : 2]! }));
    else if (!lab.easy && (light === 0 || air === 0)) r?.set('bad', fill(D.half, { 장치: D.things[light === 0 ? 0 : 1]! }));
    else r?.set('ok', D.success);
  };
  const go = (): void => {
    stop();
    running = true;
    h = DAY0;
    lab.res?.set('info', D.running);
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', 'faster'],
    view: { pos: st.W(0, 1.35, 2.85), target: st.W(0, 0.6, 0) },
    bubbleY: st.top + 1.7,
    controls: (p) => {
      const set = (f: () => void) => (): void => {
        lab.user();
        f();
        stop();
        lab.res?.set('', '');
        sync();
      };
      lightSeg = pickSeg(p, D.light, D.rules, 'light', (i) => set(() => (light = i))());
      airSeg = pickSeg(p, D.air, D.rules, 'air', (i) => set(() => (air = i))());
      addRow(p.body, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      light = air = 0;
      stop();
      sync();
    },
    demo: () => {
      lab.after(0.8, () => {
        light = air = 1;
        sync();
      });
      lab.after(1.8, () => {
        running = true;
        h = DAY0;
      });
    },
    exit: () => {
      lightSeg = airSeg = null;
    }
  });

  const DARK = new THREE.Color(0x474d58);
  const LIT = new THREE.Color(0xfff2c4);
  const walk = [1, 1];
  let rest = 0;
  let tick = 0;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on && !running) {
        rest -= d;
        if (rest <= 0) {
          rest = 3;
          light = air = 1;
          easyB = false;
          stop();
          running = true;
          h = DAY0;
        }
      }
      if (running) {
        const dh = ((DAY1 - DAY0) / DAYSEC) * d;
        const tot = (DAY1 - DAY0) * (easyB ? 1 : 3);
        h += dh;
        for (const i of [0, 1]) used[i] = clamp01(used[i]! + (dh * ((lightOn(i) ? 1 : 0) + (airOn(i) ? 2 : 0))) / tot);
        tick += d;
        if (tick > 0.08) {
          tick = 0;
          board.redraw();
        }
        if (h >= DAY1) {
          h = DAY1;
          board.redraw();
          judge();
        }
      }
      const here = h < 0 ? true : isHere(h);
      for (const i of [0, 1]) {
        // 앞쪽 문으로 들어와 책상 앞에 선다
        walk[i] = ease(walk[i]!, here ? 1 : 0, d, 3);
        const k = walk[i]!;
        setAt(people, i, CX[i]! - 0.12 - (1 - k) * 0.24, 0.03, -0.12 + (1 - k) * 0.55, k < 0.04 ? 0 : Math.min(1, k * 4), here ? Math.PI * 0.85 : 0);
        walls[i]!.color.lerp(lightOn(i) || (h < 0 && light !== 2) ? LIT : DARK, Math.min(1, d * 6));
        bulbs.set(i, lightOn(i) || (h < 0 && light === 1) ? 1 : 0);
        wind.on[i] = airOn(i) && h >= 0;
      }
      eye.set(0, here ? 1 : 0);
      wind.update(d);
    },
    dispose: () => lab.dispose()
  };
}
