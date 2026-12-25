// renew-geo 「지열」 — 땅을 자른 모형: 관을 한 칸씩 내려 뜨거운 층(여섯 칸 아래)에 닿으면 증기가 올라온다. 증기 → 터빈 → 발전기 → 전구, 또는 집 데우기(EV2-016).
// 실패: 관이 땅 위 / 얕음 / 증기 길을 닫음 / 관을 뽑아 올림. 보통은 땅속을 판으로 가리고 「관 끝의 뜨거움」 막대만 본다.
// 땅속 모양·깊이는 단순하게 그린 것(깊이는 「칸」으로만 말한다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, photoStand, plinthFor, tagSheet, C_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, FlowDots, Lab, Puffs, SMALL, addRow, addStat, bar, boxG, cylG, localGroup, pairG, pickSeg, rodG, shift, steamMat, worldOf } from '../kit';
import { Bulbs, Village, genG, turbineG } from '../power';

const D = EXP.geo;
const L = STATIONS['renew-geo'].labels;
/** 땅 윗면, 자른 면 z, 관 x, 한 칸 */
const GY = 0.62;
const FZ = 0.34;
const PX = -0.78;
const STEP = 0.068;
const HOT = 6;
const MAX = 8;
const TX = -0.12;
const TY = GY + 0.17;
const GX = 0.24;
const EZ = 0.08;
/** 전선 두 가닥의 반 간격 */
const OFF: Pt = [0, 0, 0.026];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 땅 층: 풀 / 흙 / 바위 / 뜨거운 층 ──
  const layer = (y0: number, y1: number, wob: number, seed: number): THREE.BufferGeometry => {
    const sh = new THREE.Shape();
    const n = 16;
    sh.moveTo(-1.22, y0);
    sh.lineTo(1.22, y0);
    for (let i = n; i >= 0; i--) {
      const x = -1.22 + (2.44 * i) / n;
      sh.lineTo(x, y1 + (y1 >= GY - 0.031 ? 0 : Math.sin(i * 1.1 + seed) * wob));
    }
    sh.closePath();
    const q = new THREE.ExtrudeGeometry(sh, { depth: 0.86, bevelEnabled: false });
    q.translate(0, 0, FZ - 0.86);
    return q;
  };
  const rock = c.P.get('rn:rock', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8c8378 : 0x575049, roughness: 0.95 }));
  const hotM = c.P.get('rn:hot', () => new THREE.MeshStandardMaterial({ color: 0xd4522a, emissive: 0xe0481c, emissiveIntensity: c.bright ? 0.45 : 0.8, roughness: 0.8 }));
  const hotTop = GY - HOT * STEP + 0.03;
  addStat(c, s, top, [layer(0, hotTop, 0.012, 1)], hotM);
  const r2 = layer(hotTop - 0.02, 0.42, 0.02, 3);
  r2.translate(0, 0, -0.004);
  addStat(c, s, top, [r2], rock);
  const r3 = layer(0.39, GY - 0.03, 0, 0);
  r3.translate(0, 0, -0.008);
  addStat(c, s, top, [r3], M.soil);
  addStat(c, s, top, [boxG(2.46, 0.03, 0.88, 0, GY - 0.015, FZ - 0.43)], M.grass);
  // 깊이 눈금
  addStat(c, s, top, [boxG(0.03, STEP * MAX, 0.012, PX - 0.22, GY - (STEP * MAX) / 2, FZ + 0.01)], M.paper);
  addStat(c, s, top, Array.from({ length: MAX + 1 }, (_, i) => boxG(0.055, 0.008, 0.016, PX - 0.21, GY - i * STEP, FZ + 0.012)), M.iron);
  // 관을 내리는 틀, 우물 머리, 증기관(→ 터빈, → 집)
  addStat(c, s, top, [rodG([PX - 0.12, GY, EZ + 0.1], [PX, GY + 0.62, FZ], 0.014), rodG([PX + 0.12, GY, EZ + 0.1], [PX, GY + 0.62, FZ], 0.014), boxG(0.12, 0.03, 0.1, PX, GY + 0.62, FZ - 0.03)], M.steelDark);
  addStat(c, s, top, [cylG(0.05, 0.09, 'y', PX, GY + 0.045, FZ + 0.005, 18), rodG([PX, GY + 0.07, FZ], [PX + 0.22, GY + 0.07, FZ - 0.06], 0.026, 12), rodG([PX + 0.22, GY + 0.07, FZ - 0.06], [PX + 0.22, TY + 0.14, EZ], 0.026, 12), rodG([PX + 0.22, TY + 0.14, EZ], [TX - 0.06, TY + 0.14, EZ], 0.026, 12), rodG([TX - 0.06, TY + 0.14, EZ], [TX - 0.06, TY + 0.08, EZ], 0.026, 12)], M.copper);
  addStat(c, s, top, [rodG([PX + 0.22, GY + 0.07, FZ - 0.06], [0.98, GY + 0.03, FZ - 0.06], 0.02, 12), rodG([0.98, GY + 0.03, FZ - 0.06], [0.98, GY + 0.03, 0.0], 0.02, 12)], M.brass);
  addStat(c, s, top, [boxG(0.04, 0.17, 0.05, TX - 0.13, GY + 0.085, EZ), boxG(0.04, 0.17, 0.05, TX + 0.12, GY + 0.085, EZ)], M.iron);
  const gen = genG(GX, TY, EZ, 0.095, GY);
  addStat(c, s, top, gen.iron, M.iron);
  addStat(c, s, top, gen.copper, M.copper);
  const wire: Pt[] = [
    [GX, TY + 0.09, EZ],
    [GX + 0.1, TY + 0.2, EZ],
    [0.56, TY + 0.2, EZ],
    [0.56, GY + 0.05, EZ]
  ];
  // 전선은 두 가닥(발전기에서 나가 전구를 거쳐 되돌아오는 닫힌 길)
  addStat(c, s, top, pairG(wire, 0.0065, OFF), M.copper);
  const bulb = new Bulbs(c, s, top, [[0.56, GY, EZ]], 0.095);
  const home = new Village(c, s, top, [[0.98, GY, -0.14]], 0.28, 0xff9a52);

  // ── 움직이는 것 ──
  const pipe = new THREE.Mesh(cylG(0.026, 1, 'y', 0, -0.5, 0, 16), M.steel);
  pipe.position.set(PX, GY + 0.06, FZ + 0.012);
  const valve = new THREE.Mesh(boxG(0.03, 0.14, 0.03, 0, 0.06, 0), M.heat);
  valve.position.set(PX + 0.12, GY + 0.1, FZ - 0.01);
  const spin = new THREE.Mesh(turbineG(1.0, 0.42, 0.12), M.steel);
  spin.position.set(TX, TY, EZ);
  const white = c.P.get('rn:steamDot', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45 }));
  const rise = new FlowDots([[PX, 0.1, FZ + 0.045], [PX, GY + 0.08, FZ + 0.045]], 10, 0.02, white);
  const go = new FlowDots([[PX, GY + 0.08, FZ + 0.03], [PX + 0.22, GY + 0.08, FZ - 0.03], [PX + 0.22, TY + 0.15, EZ + 0.03], [TX - 0.06, TY + 0.15, EZ + 0.03], [TX - 0.06, TY + 0.06, EZ + 0.03]], 14, 0.02, white);
  const warm = new FlowDots([[PX, GY + 0.08, FZ + 0.03], [PX + 0.22, GY + 0.08, FZ - 0.03], [0.98, GY + 0.05, FZ - 0.03], [0.98, GY + 0.05, 0.02]], 22, 0.018, M.heat);
  const elec = new FlowDots(shift(wire, OFF), 10, 0.0155, M.elec);
  const puffs = new Puffs(7, steamMat(c));
  // 땅속 가림판(보통)
  const cover = new THREE.Group();
  const plate = new THREE.Mesh(boxG(2.44, GY - 0.04, 0.012, 0, (GY - 0.04) / 2, FZ + 0.055), c.P.get('rn:cover', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x6b5a47 : 0x3f342a, roughness: 0.9 })));
  const ctag = tagSheet([{ text: D.normal.split('. ')[0]!.replace('보통: ', ''), pos: [0.25, 0.3, FZ + 0.066], color: C_COLOR }], 0.06);
  cover.add(plate, ctag);
  cover.visible = false;
  g.add(pipe, valve, spin, rise.mesh, go.mesh, warm.mesh, elec.mesh, puffs.mesh, bulb.group, home.win.mesh, cover);

  const tg = (t: string, x: number, y: number, z: number, col = C_COLOR): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: col });
  tg(L.depth!, PX - 0.27, GY + 0.055, FZ + 0.05);
  tg(L.pipe!, PX, GY + 0.72, FZ);
  tg(L.turbine!, TX, TY + 0.26, EZ);
  tg(L.gen!, GX - 0.01, TY + 0.26, EZ);
  tg(L.bulb!, 0.6, GY + 0.42, EZ);
  tg(L.home!, 0.98, GY + 0.52, -0.1);
  tg(L.hot!, 0.45, 0.09, FZ + 0.02, 0xff7a4a);
  tg(D.ground, 0.62, 0.34, FZ + 0.02);
  photoStand(c, s, top + GY, { lx: -0.28, lz: -0.42, y: 0.6, width: 0.5, index: 0 });

  // ── 상태 ──
  let step = 0;
  let shown = 0;
  let open = false;
  let use = 0;
  let w = 0;
  let heat = 0;
  let glow = 0;
  let hb: Bar | null = null;
  let seg: Seg | null = null;
  let vb: HTMLButtonElement | null = null;
  let lit = false;
  let warmed = false;

  const paint = (): void => {
    if (vb) vb.textContent = open ? D.close : D.valve;
    cover.visible = lab.on && !lab.easy;
  };
  const move = (k: number): void => {
    if (step + k > MAX) return void lab.res?.set('info', D.end);
    if (step + k < 0) return;
    const had = step >= HOT;
    step += k;
    if (open && had && step < HOT) {
      open = false;
      lit = warmed = false;
      lab.res?.set('bad', D.badUp);
    } else if (!open) lab.res?.set(step >= HOT ? 'info' : '', step >= HOT ? D.ready : '');
    paint();
  };
  const toggle = (): void => {
    if (open) {
      open = false;
      lit = warmed = false;
      lab.res?.set('bad', use ? D.badClosedHome : D.badClosed);
    } else if (step === 0) lab.res?.set('bad', D.badZero);
    else if (step < HOT) lab.res?.set('bad', D.badShallow);
    else {
      open = true;
      lab.res?.set('', '');
    }
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['renew-geo'],
    exp: D,
    notes: ['simple', D.ground],
    view: { pos: W(-0.15, 1.75, 2.85), target: W(0, 0.6, 0) },
    bubbleY: top + 1.85,
    controls: (p) => {
      addRow(p, btn(D.down, 'down', () => (lab.user(), move(1))), btn(D.up, 'up', () => (lab.user(), move(-1))));
      hb = bar(p.body, D.hot, 'rgba(232,80,44,.8)');
      vb = btn(D.valve, 'valve', () => (lab.user(), toggle()), 'mk-btn mk-btn-primary');
      addRow(p, vb);
      seg = pickSeg(p, D.use, D.uses, 'use', (i) => {
        lab.user();
        use = i;
        lit = warmed = false;
        lab.res?.set('', '');
      });
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      // 처음부터 다시 찾게 한다(보통에서는 땅속이 가려진다)
      step = 0;
      open = lit = warmed = false;
      lab.res?.set('', '');
      paint();
    },
    reset: () => {
      step = use = 0;
      open = lit = warmed = false;
      seg?.set(0);
      paint();
    },
    demo: () => {
      for (let i = 1; i <= HOT; i++) lab.after(0.3 + i * 0.4, () => move(1));
      lab.after(4.2, toggle);
    },
    exit: () => {
      hb = seg = null;
      vb = null;
      cover.visible = false;
    }
  });
  tags.add(STATIONS['renew-geo'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const st = lab.on ? step : 7;
      const op = lab.on ? open : true;
      const u = lab.on ? use : 0;
      shown = ease(shown, st, d, 6);
      pipe.scale.y = Math.max(0.06, 0.06 + shown * STEP);
      const has = shown > HOT - 0.4;
      const tip = GY - shown * STEP;
      if (has) rise.setPath([[PX, tip, FZ + 0.045], [PX, GY + 0.08, FZ + 0.045]]);
      const seen = !lab.on || lab.easy;
      rise.update(d, has && seen ? (op ? 0.55 : 0.12) : 0);
      go.update(d, has && op && u === 0 ? 0.7 : 0);
      warm.update(d, has && op && u === 1 ? 0.6 : 0);
      valve.rotation.z = ease(valve.rotation.z, op ? -Math.PI / 2 : 0, d, 8);
      w = ease(w, has && op && u === 0 ? 7 : 0, d, 1.7);
      if (w < 0.03) w = 0;
      spin.rotation.x += w * d;
      glow = clamp01((w - 2.2) / 4);
      bulb.set(0, glow);
      elec.update(d, glow > 0.05 ? 0.4 : 0);
      heat = ease(heat, has && op && u === 1 ? 1 : 0, d, 1.2);
      home.set(0, Math.round(heat * 20) / 20);
      // 터빈을 지난 증기는 위로 흩어진다
      puffs.update(w > 2, (i) => {
        const q = (t * 0.45 + i / 7) % 1;
        return [TX + 0.08 + Math.sin(i * 2.3) * 0.03, TY + 0.1 + q * 0.34, EZ - 0.08 - q * 0.08, 0.018 + q * 0.03 * (1 - q)];
      });
      if (!lab.on) return;
      hb?.set(clamp01(step / HOT), fill(D.depth, { 수: step }));
      if (open && use === 0 && glow > 0.9 && !lit) {
        lit = true;
        lab.demoing = false;
        lab.res?.set('ok', D.success);
      }
      if (open && use === 1 && heat > 0.85 && !warmed) {
        warmed = true;
        lab.res?.set('ok', D.heat);
      }
    },
    dispose: () => lab.dispose()
  };
}
