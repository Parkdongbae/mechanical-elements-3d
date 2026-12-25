// future-nuclear 「원자력 발전」 — 원자로의 열 → 물 → 증기 → 터빈 → 발전기 → 전선 두 가닥 → 집을 카드로 차례로 잇는다(EV2-028·005, 판정 6: 원리는 여기까지).
// 카드를 이을 때마다 그 부품이 자리에 놓인다. 끝까지 이은 뒤 전등을 켜야 전기가 흐른다. 증기는 식어 물로 돌아가 길이 닫힌다(일반 원리).
// 「열을 내는 곳」을 화력의 불로 바꾸면 통 아래만 바뀌고 뒷부분은 그대로다.
// 실패: 차례가 다름(왜 앞의 것이 먼저인지) / 중간에서 전등 켜기 / 보통에서는 이 길에 없는 카드 둘.
// 그리기 호출: 열 1~2 + 부품 9 + 점 3 + 창 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, photoStand, plinthFor, tag, tagSheet, B_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { Flame, FlowDots, Lab, LampSet, PROBES, type Pt, type Seg, SMALL, addRow, addStat, boxG, cylG, houseG, localGroup, mergeGeos, pairG, pickSeg, rodG, shift, worldOf } from '../kit';
import { genG, turbineG } from '../power';

const D = EXP.nuclear;
const L = STATIONS['future-nuclear'].labels;
const VX = -0.92;
const TX = -0.2;
const TY = 0.5;
const GX = 0.28;
const OFF: Pt = [0.018, 0, 0.018];
const HOMES = [0.62, 0.88, 1.14];
/** 보이는 카드 차례(섞어 둠) */
const ORDER = [2, 4, 0, 6, 5, 1, 7, 3];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 늘 있는 것: 바닥, 물 끓이는 통, 식히는 곳과 돌아가는 관 ──
  addStat(c, s, top, [boxG(2.5, 0.03, 1.46, 0, 0.015, 0)], M.stoneDark);
  addStat(c, s, top, [cylG(0.25, 0.62, 'y', VX, 0.53, 0, 36)], M.glass);
  addStat(c, s, top, [cylG(0.265, 0.03, 'y', VX, 0.215, 0, 36), cylG(0.265, 0.03, 'y', VX, 0.85, 0, 36), ...[0, 1, 2, 3].map((i) => cylG(0.02, 0.2, 'y', VX + Math.cos(i * 1.57 + 0.78) * 0.22, 0.11, Math.sin(i * 1.57 + 0.78) * 0.22, 12))], M.steel);
  addStat(c, s, top, [cylG(0.235, 0.36, 'y', VX, 0.41, 0, 34)], M.water);

  const put = (geos: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(mergeGeos(geos), mat);
    g.add(m);
    return m;
  };
  const pipe = (p: Pt[], r: number): THREE.BufferGeometry[] => p.slice(1).map((q, i) => rodG(p[i]!, q, r, 14));
  // ── 열을 내는 곳 둘 ──
  const rods = put([0, 1, 2, 3, 4, 5, 6].map((i) => cylG(0.024, 0.26, 'y', VX + (i ? Math.cos(i * 1.047) * 0.11 : 0), 0.38, i ? Math.sin(i * 1.047) * 0.11 : 0, 14)), M.heat);
  const flame = new Flame(8, 0.13, 0.17);
  flame.mesh.position.set(VX, 0.035, 0);
  // ── 카드로 놓는 부품 ──
  const sp: Pt[] = [[VX, 0.86, 0], [VX, 1.02, 0], [TX - 0.1, 1.02, 0], [TX - 0.1, TY + 0.14, 0]];
  const back: Pt[] = [[TX + 0.1, TY - 0.14, 0.02], [TX + 0.1, 0.12, 0.02], [TX + 0.1, 0.09, 0.3], [VX, 0.09, 0.3], [VX, 0.24, 0.2]];
  const steamPipe = put(pipe(sp, 0.042), M.glass);
  const casing = put([cylG(0.155, 0.34, 'x', TX, TY, 0, 32), ...pipe(back, 0.036)], M.glass);
  const rings = put([cylG(0.163, 0.022, 'x', TX - 0.17, TY, 0, 32), cylG(0.163, 0.022, 'x', TX + 0.17, TY, 0, 32), boxG(0.03, TY - 0.14, 0.2, TX - 0.17, (TY - 0.14) / 2 + 0.03, 0), boxG(0.03, TY - 0.14, 0.2, TX + 0.17, (TY - 0.14) / 2 + 0.03, 0)], M.steelDark);
  const cool = put([boxG(0.3, 0.14, 0.24, TX + 0.1, 0.1, 0.3), ...[-0.1, 0, 0.1].map((x) => boxG(0.03, 0.17, 0.26, TX + 0.1 + x, 0.1, 0.3))], c.P.get('nw:cool', () => new THREE.MeshStandardMaterial({ color: 0x6f9cc4, roughness: 0.45, metalness: 0.3 })));
  const spin = new THREE.Mesh(turbineG(1.5, 0.6, 0.22), M.steel);
  spin.position.set(TX, TY, 0);
  g.add(spin);
  const gen = genG(GX, TY, 0, 0.14, 0.03);
  const genI = put(gen.iron, M.iron);
  const genC = put(gen.copper, M.copper);
  const wire: Pt[] = [[GX, TY + 0.14, 0], [GX + 0.02, 0.92, 0], [0.62, 0.92, -0.2], [0.62, 0.42, -0.22], [0.88, 0.42, -0.22], [1.14, 0.42, -0.22]];
  const wires = put([...pairG(wire, 0.008, OFF), ...HOMES.flatMap((x) => [-1, 1].map((k) => rodG([x + k * 0.02, 0.42, -0.22 + k * OFF[2]], [x + k * 0.02, 0.3, -0.24 + k * OFF[2]], 0.006)))], M.copper);
  const poles = put([rodG([GX + 0.02, TY + 0.1, -0.12], [GX + 0.02, 0.94, -0.02], 0.012), rodG([0.62, 0.03, -0.42], [0.62, 0.94, -0.22], 0.014), boxG(0.1, 0.014, 0.08, 0.62, 0.91, -0.2)], M.woodDark);
  const hs = HOMES.map((x, i) => houseG(0.2, 0.2, 0.24, x, 0.03, i === 1 ? -0.2 : -0.2));
  const hw = put(hs.map((h) => h.wall), M.wall);
  const hr = put(hs.map((h) => h.roof), M.roof);
  const win = new LampSet(HOMES.flatMap((x) => [[x - 0.045, 0.14, -0.076] as Pt, [x + 0.045, 0.14, -0.076] as Pt]), new THREE.BoxGeometry(0.055, 0.07, 0.008), 0x3a3f46, 0xffae1a);
  // 끓는 물 방울 / 증기 / 식어 돌아가는 물 / 전기
  const boil = new FlowDots([[VX - 0.12, 0.27, 0.12], [VX - 0.12, 0.57, 0.12], [VX + 0.14, 0.27, 0.06], [VX + 0.14, 0.57, 0.06], [VX, 0.27, 0.17], [VX, 0.57, 0.17]], 22, 0.014, c.P.get('nw:bubble', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfe6ff, emissiveIntensity: 0.4, transparent: true, opacity: 0.8 })));
  const white = c.P.get('nw:steamDot', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 }));
  const steam = new FlowDots([[VX, 0.62, 0], ...sp, [TX - 0.02, TY, 0.1]], 18, 0.024, white);
  const water = new FlowDots(back, 15, 0.019, M.drop);
  const elec = new FlowDots(shift(wire, OFF), 17, 0.017, M.elec);
  g.add(flame.mesh, win.mesh, boil.mesh, steam.mesh, water.mesh, elec.mesh);
  photoStand(c, s, top, { lx: 0.82, lz: -0.62, y: 1.36, width: 0.6 });

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  // 열을 내는 곳의 이름표는 고른 것만 보인다
  const heatTag = [L.heatN!, L.heatF!].map((t) => {
    const m = tag(t, 0.055, B_COLOR);
    m.position.set(VX, 0.075, 0.46);
    g.add(m);
    return m;
  });
  tg(L.water!, VX, 0.62, 0.28);
  // 놓은 부품의 이름표만 보인다: 놓는 차례로 한 판에 모아 그리는 범위만 늘린다(그리기 호출 1)
  const partTag = tagSheet(
    ([[L.steam!, -0.56, 1.12, 0.05], [L.turbine!, TX - 0.06, 0.74, 0.12], [L.cool!, TX + 0.16, 0.08, 0.5], [L.gen!, GX + 0.09, 0.27, 0.16], [L.wire!, 0.46, 1.0, 0], [L.home!, 0.88, 0.07, 0.02]] as [string, number, number, number][]).map(([text, ...pos]) => ({ text, pos, color: B_COLOR })),
    0.055
  );
  g.add(partTag);
  const TAGS = [0, 0, 1, 3, 4, 5, 6];

  // ── 상태 ──
  let step = 0;
  let on = false;
  let src = 0;
  let cardB: { i: number; b: HTMLButtonElement }[] = [];
  let chain: HTMLElement | null = null;
  let segH: Seg | null = null;
  const paint = (): void => {
    for (const { i, b } of cardB) {
      b.style.display = i >= 6 && lab.easy ? 'none' : '';
      b.disabled = i < step;
      b.classList.toggle('done', i < step);
      b.classList.toggle('nw-blink', lab.easy && i === step);
    }
    if (chain) chain.textContent = [D.start[src]!, ...D.cards.slice(0, step), ...(step < 6 ? ['?'] : [])].join(' → ');
  };
  const pick = (i: number): void => {
    if (i === step) {
      step++;
      lab.res?.set('ok', D.ok[i]!);
    } else if (i >= 6) lab.res?.set('bad', fill(D.decoy, { 카드: D.cards[i]! }));
    else lab.res?.set('bad', fill(D.bad, { 카드: D.cards[i]!, 까닭: D.why[step]! }));
    paint();
  };
  const light = (): void => {
    if (step < 6) return void lab.res?.set('bad', fill(D.badCut, { 카드: step ? D.cards[step - 1]! : D.start[src]! }));
    on = true;
    lab.res?.set('ok', D.success);
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['future-nuclear'],
    exp: D,
    notes: ['simple', 'size'],
    view: { pos: W(0.02, 1.5, 2.85), target: W(0, 0.52, 0) },
    bubbleY: top + 1.85,
    controls: (p) => {
      p.body.appendChild(el('div', 'nw-sec', D.chain));
      chain = el('p', 'nw-state');
      chain.dataset.k = 'chain';
      p.body.append(chain, el('div', 'nw-sec', D.pick));
      const grid = el('div', 'nw-grid');
      cardB = ORDER.map((i) => ({ i, b: btn(D.cards[i]!, `card${i}`, () => (lab.user(), pick(i)), '') }));
      grid.append(...cardB.map((q) => q.b));
      p.body.appendChild(grid);
      addRow(p, btn(D.go, 'go', () => (lab.user(), light()), 'mk-btn mk-btn-primary'));
      segH = pickSeg(p, D.heat, D.start, 'heat', (i) => {
        lab.user();
        src = i;
        paint();
        lab.res?.set('info', i ? D.fire : D.nuc);
      });
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      step = 0;
      on = false;
      paint();
    },
    reset: () => {
      step = src = 0;
      on = false;
      segH?.set(0);
      paint();
    },
    demo: () => {
      for (let i = 0; i < 6; i++) lab.after(0.9 + i * 1.3, () => pick(i));
      lab.after(9.2, () => ((lab.demoing = false), light()));
    },
    exit: () => {
      cardB = [];
      chain = null;
      segH = null;
    }
  });
  tags.add(STATIONS['future-nuclear'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });

  const st = (): number => (lab.on ? step : 6);
  const lit = (): boolean => !lab.on || (on && step === 6);
  PROBES.list.push(
    { name: 'nuc-boil', live: () => st() >= 1, dots: [boil] },
    { name: 'nuc-steam', live: () => st() >= 2, dots: [steam] },
    { name: 'nuc-water', live: () => st() >= 3, dots: [water] },
    { name: 'nuc-elec', live: lit, dots: [elec], lamps: () => win.lit(0) || win.lit(5) }
  );
  let w = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const k = st();
      const fire = lab.on && src === 1;
      rods.visible = heatTag[0]!.visible = !fire;
      heatTag[1]!.visible = fire;
      partTag.visible = k >= 2;
      partTag.geometry.setDrawRange(0, 6 * TAGS[k]!);
      flame.update(t, fire ? 1 : 0);
      steamPipe.visible = k >= 2;
      casing.visible = rings.visible = spin.visible = cool.visible = k >= 3;
      genI.visible = genC.visible = k >= 4;
      wires.visible = poles.visible = k >= 5;
      hw.visible = hr.visible = win.mesh.visible = k >= 6;
      boil.update(d, k >= 1 ? 0.22 : 0);
      steam.update(d, k >= 2 ? 0.7 : 0);
      water.update(d, k >= 3 ? 0.4 : 0);
      w = ease(w, k >= 3 ? 6 : 0, d, 2);
      spin.rotation.x += w * d;
      elec.update(d, lit() ? 0.6 : 0);
      for (let i = 0; i < 6; i++) win.set(i, lit() ? 1 : 0);
    },
    dispose: () => lab.dispose()
  };
}
