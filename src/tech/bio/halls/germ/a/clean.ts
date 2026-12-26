// germ-clean — 기구 셋을 물 대야 → 소독 칸 → 깨끗한 선반으로 옮긴다. 씻기는 균을 많이 떼어 내고, 소독 칸은 남은 균을 없앤다. 손을 씻지 않고 만지면 손의 균이 옮는다.
// 쉬움은 균이 알갱이로 보이고, 보통은 보이지 않는다(실제로 눈에 보이지 않는 것처럼). 소독 칸 속 물질·온도 같은 방법은 적지 않는다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, photoStand, plinthFor, A_COLOR } from '../common';
import { BIG, EXP, RULE, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, Lab, LampSet, SMALL, Swarm, addPaint, addRow, bar, boxG, cylG, latheG, localGroup, mesh, paint, pickSeg, rodG, sphG, worldOf } from '../kit';

const D = EXP.clean;
const L = STATIONS['germ-clean'].labels;
type Place = 'tray' | 'basin' | 'box' | 'shelf';
const TRAY: Pt[] = [[-1.08, 0.09, 0.34], [-0.88, 0.09, 0.34], [-0.68, 0.09, 0.34]];
const BASIN: Pt = [-0.42, 0.15, -0.1];
const BOX: Pt = [0.12, 0.24, 0.02];
const SHELF: Pt[] = [[0.62, 0.36, 0.02], [0.84, 0.36, 0.02], [1.06, 0.36, 0.02]];
const N = 26;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  const M = c.M;

  // ── 상자·대야·비누·소독 칸·선반 ──
  const wood = 0x9a6a3c;
  addPaint(
    s,
    top,
    paint(wood, boxG(0.72, 0.04, 0.36, -0.88, 0.02, 0.34), boxG(0.72, 0.06, 0.02, -0.88, 0.07, 0.17), boxG(0.72, 0.06, 0.02, -0.88, 0.07, 0.51), boxG(0.02, 0.06, 0.36, -1.23, 0.07, 0.34), boxG(0.02, 0.06, 0.36, -0.53, 0.07, 0.34)),
    paint(0xe8eef0, latheG([[0, 0.02], [0.18, 0.02], [0.27, 0.17], [0.29, 0.17], [0.2, 0], [0, 0]], BASIN[0], 0, BASIN[2], 36)),
    paint(0xf0d79a, boxG(0.12, 0.05, 0.08, -0.84, 0.05, -0.12)),
    paint(0xb9d8dc, boxG(0.17, 0.02, 0.12, -0.84, 0.012, -0.12)),
    // 소독 칸: 쇠 틀 상자(앞이 유리)
    paint(0x6b757c, boxG(0.4, 0.04, 0.4, BOX[0], 0.02, BOX[2]), boxG(0.4, 0.04, 0.4, BOX[0], 0.55, BOX[2]), boxG(0.4, 0.5, 0.02, BOX[0], 0.29, BOX[2] - 0.19), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => boxG(0.025, 0.5, 0.025, BOX[0] + a * 0.187, 0.29, BOX[2] + b * 0.187)))),
    paint(0x9aa4aa, boxG(0.34, 0.015, 0.32, BOX[0], 0.2, BOX[2])),
    // 깨끗한 선반
    paint(0xf4f6f4, boxG(0.72, 0.03, 0.34, 0.84, 0.31, 0.02), boxG(0.72, 0.03, 0.34, 0.84, 0.03, 0.02), boxG(0.03, 0.32, 0.34, 0.49, 0.16, 0.02), boxG(0.03, 0.32, 0.34, 1.19, 0.16, 0.02), boxG(0.72, 0.4, 0.02, 0.84, 0.36, -0.16))
  );
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.235, 32).rotateX(-Math.PI / 2).translate(BASIN[0], 0.12, BASIN[2]), c.P.get('gm:water', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x6db8d6 : 0x2b6c86, transparent: true, opacity: 0.75, roughness: 0.15 })));
  g.add(water);
  const pane = new THREE.Mesh(boxG(0.36, 0.48, 0.008, BOX[0], 0.29, BOX[2] + 0.19), M.glass);
  pane.renderOrder = 4;
  g.add(pane);
  const lamp = new LampSet([[BOX[0] + 0.14, 0.59, BOX[2] + 0.12]], cylG(0.022, 0.03, 'y', 0, 0, 0, 14), 0x55524c, 0x6bdc8c);
  g.add(lamp.mesh);
  // 거품
  const foam = new Swarm(22, 0.026, c.P.get('gm:foam', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xffffff : 0x9aa6aa, roughness: 0.4 })), (i) => [BASIN[0] + Math.cos(i * 2.4) * 0.17 * Math.sqrt((i + 1) / 22), 0.135, BASIN[2] + Math.sin(i * 2.4) * 0.17 * Math.sqrt((i + 1) / 22)], 0.012);
  g.add(foam.mesh);

  // ── 기구 셋: 집게 · 작은 그릇 · 유리 막대(원점 = 놓이는 바닥) ──
  const steel = 0xb4bdc4;
  const forms = [
    paint(steel, rodG([-0.045, 0.012, 0.12], [-0.006, 0.012, -0.12], 0.009, 8), rodG([0.045, 0.012, 0.12], [0.006, 0.012, -0.12], 0.009, 8), sphG(0.013, 0, 0.012, -0.125, 10)),
    paint(0xd8dfe2, latheG([[0, 0.006], [0.045, 0.006], [0.075, 0.05], [0.082, 0.05], [0.052, 0], [0, 0]], 0, 0, 0, 26)),
    paint(0x8fc8d4, cylG(0.012, 0.26, 'z', 0, 0.013, 0, 12), sphG(0.017, 0, 0.017, 0.13, 10))
  ];
  const tools = forms.map((f, i) => {
    const m = mesh(g, M.vc, f);
    m.position.set(...TRAY[i]!);
    return m;
  });
  const dots = tools.map((m) => {
    const w = new Swarm(N, 0.0085, M.germ, (i) => {
      const a = i * 2.39996;
      return [Math.cos(a) * 0.055, 0.03 + (i % 4) * 0.008, ((i / N) * 2 - 1) * 0.11];
    }, 0.004, 1.5);
    m.add(w.mesh);
    return w;
  });

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: A_COLOR });
  tg(L.tray!, -0.88, 0.05, 0.55);
  tg(L.basin!, BASIN[0] + 0.02, 0.05, 0.22);
  tg(L.box!, BOX[0], 0.05, 0.3);
  tg(L.shelf!, 0.84, 0.17, 0.22);
  photoStand(c, s, top, 'germ-clean-lister-spray', { lx: -0.42, lz: -0.62, y: 0.78, width: 0.72 });

  // ── 상태 ──
  let sel = 0;
  let at: Place[] = ['tray', 'tray', 'tray'];
  let load = [1, 1, 1];
  let shown = [1, 1, 1];
  let hand = false;
  let suds = 0;
  let boxOn = 0;
  let seg: Seg | null = null;
  let meter: Bar | null = null;
  let hEl: HTMLElement | null = null;
  let nEl: HTMLElement | null = null;
  const target = (i: number): Pt => (at[i] === 'tray' ? TRAY[i]! : at[i] === 'basin' ? BASIN : at[i] === 'box' ? BOX : SHELF[i]!);
  const sync = (): void => {
    seg?.set(sel);
    if (hEl) hEl.textContent = D.hands[hand ? 1 : 0]!;
    if (nEl) nEl.textContent = fill(D.count, { 수: at.filter((q) => q === 'shelf').length });
  };
  /** 대야와 소독 칸에는 하나씩만 — 먼저 있던 것은 상자로 */
  const move = (p: Place): boolean => {
    if (at[sel] === 'shelf') {
      const all = at.every((q) => q === 'shelf');
      lab.res?.set(all ? 'ok' : 'info', all ? D.success : D.already);
      return false;
    }
    at.forEach((q, i) => {
      if (i !== sel && q === p && p !== 'shelf') at[i] = 'tray';
    });
    at[sel] = p;
    return true;
  };
  const wash = (): void => {
    if (!move('basin')) return;
    suds = 1;
    // 보통: 씻지 않은 기구를 만지면 손에 균이 묻는다
    if (!lab.easy && load[sel]! > 0.5) hand = false;
    load[sel] = Math.min(load[sel]!, 0.28);
    lab.res?.set('info', `${D.washing} ${D.washed}`);
    sync();
  };
  const dis = (): void => {
    if (!move('box')) return;
    boxOn = 1.6;
    const dirty = load[sel]! > 0.5;
    if (!lab.easy && dirty) hand = false;
    load[sel] = dirty ? 0.4 : 0;
    lab.res?.set(dirty ? 'bad' : 'info', dirty ? D.halfDis : `${D.disinfecting} ${D.disinfected}`);
    sync();
  };
  const shelf = (): void => {
    if (at[sel] === 'shelf') return void move('shelf');
    if (load[sel]! > 0) return void lab.res?.set('bad', D.badNoDis);
    if (!hand) {
      load[sel] = 0.24;
      return void lab.res?.set('bad', D.badHand);
    }
    move('shelf');
    sync();
    if (at.every((q) => q === 'shelf')) {
      lab.demoing = false;
      return void lab.res?.set('ok', D.success);
    }
    lab.res?.set('info', fill(D.placed, { 기구: D.items[sel]! }));
    sel = at.findIndex((q) => q !== 'shelf');
    sync();
  };
  const washHand = (): void => {
    hand = true;
    suds = 1;
    lab.res?.set('info', D.handOk);
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['germ-clean'],
    exp: D,
    notes: [RULE, BIG, 'simple'],
    view: { pos: W(0.1, 1.4, 2.72), target: W(0.08, 0.36, 0) },
    bubbleY: top + 1.6,
    controls: (p) => {
      seg = pickSeg(p, D.pick, D.items, 'item', (i) => (lab.user(), (sel = i), sync()));
      meter = bar(p.body, D.bar, '#7fb63a');
      hEl = p.body.appendChild(el('p', 'gm-state'));
      addRow(p, btn(D.hand, 'hand', () => (lab.user(), washHand())), btn(D.wash, 'wash', () => (lab.user(), wash())));
      addRow(p, btn(D.dis, 'dis', () => (lab.user(), dis())), btn(D.shelf, 'shelf', () => (lab.user(), shelf()), 'mk-btn mk-btn-primary'));
      nEl = p.body.appendChild(el('p', 'gm-state'));
    },
    reset: () => {
      sel = 0;
      at = ['tray', 'tray', 'tray'];
      load = [1, 1, 1];
      hand = false;
      suds = boxOn = 0;
      sync();
    },
    demo: () => {
      let t = 1.2;
      for (let i = 0; i < 3; i++) {
        lab.after(t, () => ((sel = i), sync(), wash()));
        lab.after(t + 1.7, dis);
        if (i === 0 || !lab.easy) {
          lab.after(t + 3.2, washHand);
          t += 1.2;
        }
        lab.after(t + 3.5, shelf);
        t += 4.7;
      }
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      seg = null;
      meter = null;
      hEl = nEl = null;
    }
  });
  tags.add(STATIONS['germ-clean'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      suds = Math.max(0, suds - d * 0.4);
      boxOn = Math.max(0, boxOn - d);
      lamp.set(0, boxOn > 0 ? 1 : 0);
      foam.update(t, suds * 22);
      tools.forEach((m, i) => {
        const q = target(i);
        const far = Math.hypot(m.position.x - q[0], m.position.z - q[2]);
        m.position.set(ease(m.position.x, q[0], d, 5), ease(m.position.y, q[1] - (at[i] === 'tray' ? 0.05 : at[i] === 'shelf' ? 0.034 : at[i] === 'box' ? 0.032 : 0.02) + Math.min(0.32, far * 0.9), d, 9), ease(m.position.z, q[2], d, 5));
        shown[i] = ease(shown[i]!, load[i]!, d, 3);
        dots[i]!.update(t, (lab.easy || !lab.on) && shown[i]! > 0.02 ? shown[i]! * N : 0);
      });
      meter?.set(lab.easy ? shown[sel]! : 0, lab.easy ? '' : D.hidden);
    },
    dispose: () => lab.dispose()
  };
}
