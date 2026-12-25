// parts-circuit 회로의 네 요소 — 네모난 길의 빈자리 넷에 카드(전원·부하·스위치·전선, 보통은 실도)를 놓아 닫힌 길을 만든다(값 표 E2-001·002).
// 자리의 순서는 상관없다. 전지는 어느 자리에 놓아도 전류가 시계 방향이 되게 놓인다. 실패: 빈자리 · 실 · 전원 없음 · 부하 없음(회로를 끊음) · 스위치 열림 · 스위치 없음.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, boxG, cylG, frameOf, light, mergeGeos, photoStand, plinth, register, rigid, schemBoard, wireG, A_COLOR } from '../common';
import { E_CIRCUIT as E, STATIONS, SYM, UI, fill } from '../data';
import { SLOTS } from '../zone';
import { Bulb, Knife, WY, cell, moved } from '../gear';
import { type SymItem, schem } from '../sym';

type Kind = 'battery' | 'lamp' | 'sw' | 'wire' | 'thread';
/** 빈자리 반 길이 */
const G = 0.17;
const BX = 0.62;
const BACK = -0.2;
const FRONT = 0.38;
const MID = (BACK + FRONT) / 2;
/** 자리 [x, z, 돌림] — 로컬 +x 가 전류 방향(시계 방향) */
const AT: [number, number, number][] = [
  [-BX, MID, Math.PI / 2],
  [0, BACK, 0],
  [BX, MID, -Math.PI / 2],
  [0, FRONT, Math.PI]
];
const PATH: Record<Kind, P3[]> = {
  battery: [[-G, WY, 0], [-0.12, 0.09, 0], [-0.11, 0.146, 0], [0.11, 0.146, 0], [0.12, 0.09, 0], [G, WY, 0]],
  lamp: [[-G, WY, 0], ...Bulb.path(), [G, WY, 0]],
  sw: [[-G, WY, 0], [-0.1, 0.075, 0], [0.1, 0.075, 0], [G, WY, 0]],
  wire: [[-G, WY, 0], [G, WY, 0]],
  thread: [[-G, WY, 0], [G, WY, 0]]
};

export function buildCircuit(c: Ctx): Part {
  const t = STATIONS['parts-circuit'];
  const s = SLOTS['parts-circuit'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  f.S(boxG(1.62, 0.02, 0.94, 0, 0.01, MID), M.pcb);
  // 모서리 전선과 자리 끝 단자
  const corner = (a: P3, m: P3, b: P3): THREE.BufferGeometry => wireG([a, m, b], 0.013);
  f.S(
    mergeGeos([
      corner([-BX, WY, MID - G], [-BX, WY, BACK], [-G, WY, BACK]),
      corner([G, WY, BACK], [BX, WY, BACK], [BX, WY, MID - G]),
      corner([BX, WY, MID + G], [BX, WY, FRONT], [G, WY, FRONT]),
      corner([-G, WY, FRONT], [-BX, WY, FRONT], [-BX, WY, MID + G])
    ]),
    M.copper
  );
  f.S(mergeGeos(AT.flatMap(([x, z, r]) => moved([[-G, 0, 0], [G, 0, 0]], x, z, r).map((p) => cylG(0.02, 0.026, 0.055, p[0], 0.02, p[2], 14)))), M.brass);
  const pad = new THREE.Mesh(boxG(0.3, 0.006, 0.16), M.yellow);
  f.g.add(pad);

  // 카드 부품: 전원·부하·스위치는 하나씩, 전선과 실은 자리마다
  const battery = new THREE.Group();
  const bc = cell(c);
  bc.position.y = 0.09;
  battery.add(bc, rigid([[boxG(0.2, 0.02, 0.11, 0, 0.032, 0), M.black], [mergeGeos([wireG([[-G, WY, 0], [-0.12, 0.09, 0]], 0.01), wireG([[G, WY, 0], [0.12, 0.09, 0]], 0.01)]), M.copper]]));
  const lamp = new THREE.Group();
  const bulb = new Bulb(c, lamp, 0, 0, 1);
  lamp.add(rigid([[mergeGeos([wireG([[-G, WY, 0], [-0.12, WY, 0]], 0.01), wireG([[G, WY, 0], [0.12, WY, 0]], 0.01)]), M.copper]]));
  const sw = new THREE.Group();
  const swFix = new THREE.Group();
  const knife = new Knife(c, { dyn: sw, put: (g, m) => void swFix.add(new THREE.Mesh(g, m)) }, 0, 0, 0.012);
  const parts: [THREE.BufferGeometry, THREE.Material][] = swFix.children.map((o) => [(o as THREE.Mesh).geometry, (o as THREE.Mesh).material as THREE.Material]);
  sw.add(rigid([...parts, [mergeGeos([wireG([[-G, WY, 0], [-0.1, 0.06, 0]], 0.01), wireG([[G, WY, 0], [0.1, 0.055, 0]], 0.01)]), M.copper]]));
  const wires = AT.map(() => rigid([[wireG([[-G, WY, 0], [G, WY, 0]], 0.017), M.red]]));
  const string = (): THREE.Group => {
    const p: P3[] = [];
    for (let i = 0; i <= 14; i++) p.push([-G + (i / 14) * 2 * G, WY - 0.012 * Math.sin((i / 14) * Math.PI), 0.018 * Math.sin(i * 1.3)]);
    return rigid([[wireG(p, 0.006), M.white]]);
  };
  const threads = AT.map(string);
  const place = (o: THREE.Object3D, i: number): void => {
    const [x, z, r] = AT[i]!;
    o.position.set(x, 0, z);
    o.rotation.y = r;
  };
  for (const o of [battery, lamp, sw, ...wires, ...threads]) f.g.add(o);
  wires.forEach(place);
  threads.forEach(place);
  f.label(t.labels.s0!, -0.92, 0.1, MID);
  f.label(t.labels.s1!, 0, 0.055, -0.045);
  f.label(t.labels.s2!, 0.92, 0.1, MID);
  f.label(t.labels.s3!, 0, 0.045, 0.52);

  const S = { slot: [null, null, null, null] as (Kind | null)[], sel: 0, on: false, lit: false };
  const flow = new Flow(c.beads, 34, [[0, 0, 0], [1, 0, 0]], f.g.matrixWorld, 0.0145);
  const has = (k: Kind): boolean => S.slot.includes(k);
  /** 길이 닫혔나(실은 전류가 흐르지 않는다). 부하 없이 전원만 이은 길은 이어 주지 않는다 */
  const live = (): boolean => S.slot.every((k) => k && k !== 'thread') && has('battery') && has('lamp') && (!has('sw') || knife.closed);

  const board = schemBoard(c, f, -0.28, 1.24, 0.6, (g, W, H) => {
    const it = (i: number): SymItem => {
      const k = S.slot[i];
      if (!k) return { k: 'gap', name: E.slots[i] };
      if (k === 'battery') return { k: 'battery', name: SYM.battery };
      if (k === 'lamp') return { k: 'box', name: SYM.lamp, lit: S.lit ? 0.9 : 0, a: 56 };
      if (k === 'sw') return { k: S.on ? 'swClosed' : 'swOpen', name: SYM.sw };
      return k === 'wire' ? { k: 'wire', name: E.cards.wire } : { k: 'gap', name: E.cards.thread };
    };
    schem(g, 190, 86, W - 190, H - 92, { left: [it(0)], top: [it(1)], right: [it(2)], bottom: [it(3)] }, { live: S.lit, a: 54, fs: 34, lw: 7 });
  });
  photoStand(c, f, { lx: 0.98, lz: -0.5, width: 0.46 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.36 });

  const show = (): void => {
    battery.visible = has('battery');
    lamp.visible = has('lamp');
    sw.visible = has('sw');
    S.slot.forEach((k, i) => {
      wires[i]!.visible = k === 'wire';
      threads[i]!.visible = k === 'thread';
      if (k === 'battery') place(battery, i);
      if (k === 'lamp') place(lamp, i);
      if (k === 'sw') place(sw, i);
    });
    const [x, z, r] = AT[S.sel]!;
    pad.position.set(x, 0.024, z);
    pad.rotation.y = r;
    if (S.slot.every(Boolean)) flow.setPath(S.slot.flatMap((k, i) => moved(PATH[k!], AT[i]![0], AT[i]![1], AT[i]![2])));
  };
  const put = (k: Kind | null, at = S.sel): void => {
    if (k === 'battery' || k === 'lamp' || k === 'sw') S.slot = S.slot.map((v) => (v === k ? null : v));
    if (k === 'sw' || S.slot[at] === 'sw') knife.snap((S.on = false));
    S.slot[at] = k;
    const next = [1, 2, 3].map((d) => (at + d) % 4).find((i) => !S.slot[i]);
    S.sel = k && next !== undefined ? next : at;
    show();
  };
  const judge = (l: StationLab): void => {
    const hole = S.slot.findIndex((k) => !k);
    if (hole >= 0) return l.fail(fill(E.badEmpty, { 자리: E.slots[hole]! }), E.hint);
    if (has('thread')) return l.fail(E.badThread, E.hint);
    if (!has('battery')) return l.fail(E.badNoPower, E.hint);
    if (!has('lamp')) return l.fail(E.badNoLoad, E.hint);
    if (!has('sw')) return l.fail(E.badNoSwitch, E.hint);
    if (!S.on) return l.fail(E.badOpen);
    if (l.easy || l.demoing) l.win(E.ok);
    else l.info(E.turnOff);
  };

  let ps: { set(i: number): void; list: HTMLButtonElement[] } | null = null;
  let bSw: HTMLButtonElement | null = null;
  const toggle = (l: StationLab): void => {
    const was = S.lit;
    S.on = !S.on;
    knife.want = S.on;
    if (S.on) judge(l);
    else if (was && !l.easy) l.win(E.opened, E.why, E.whyBad);
    else if (was) l.info(E.opened);
    else l.say('', '');
  };
  const lab = new StationLab(c, {
    t,
    color: A_COLOR,
    view: f.view(2.35, 1.5, 0.36),
    orbit: [1.2, 5],
    how: E.how,
    notes: ['simple'],
    ui(l, host) {
      ps = l.pick(host, E.slot, E.slots, 's', (i) => {
        S.sel = i;
        show();
      });
      ps.list.forEach((b) => (b.style.flexBasis = '40%'));
      const kinds: Kind[] = l.easy ? ['battery', 'lamp', 'sw', 'wire'] : ['battery', 'lamp', 'sw', 'wire', 'thread'];
      const pc = l.pick(host, E.card, [...kinds.map((k) => E.cards[k]!), E.cards.none!], 'c', (i) => {
        l.say('', '');
        put(kinds[i] ?? null);
      });
      pc.list.forEach((b) => (b.style.flexBasis = '40%'));
      bSw = l.btn('', 'sw', () => toggle(l));
      l.row(host, bSw, l.btn(E.test, 'test', () => judge(l)));
    },
    paint() {
      ps?.set(S.sel);
      ps?.list.forEach((b, i) => (b.textContent = `${E.slots[i]} · ${S.slot[i] ? E.cards[S.slot[i]!] : E.empty}`));
      if (bSw) {
        bSw.textContent = S.on ? UI.swOff : UI.swOn;
        bSw.disabled = !has('sw');
      }
    },
    reset() {
      S.slot = [null, null, null, null];
      S.sel = 0;
      knife.snap((S.on = false));
      show();
    },
    demo(l) {
      (['battery', 'sw', 'lamp', 'wire'] as Kind[]).forEach((k, i) => l.after(0.6 + i * 0.9, () => put(k, i)));
      l.after(4.8, () => toggle(l));
      l.after(8.5, () => l.demoEnd());
    },
    idle() {
      S.slot = ['battery', 'sw', 'lamp', 'wire'];
      knife.snap((S.on = true));
      show();
    },
    state: () => ({ slot: S.slot.join(), on: S.on, lit: S.lit, beads: flow.running })
  });
  lab.s.idle();
  register(c, f, lab, 1.2);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      knife.update(dt);
      pad.visible = lab.isOpen();
      S.lit = live();
      bulb.set(S.lit ? 0.85 : 0);
      flow.run(dt, S.lit ? 0.34 : 0);
      board.sync([...S.slot, S.on, S.lit].join());
    }
  };
}
