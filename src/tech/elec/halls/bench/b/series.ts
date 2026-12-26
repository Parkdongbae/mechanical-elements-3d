// bench-series 직렬과 병렬 — 탭 1: 전구 둘(직렬/병렬, 전구 가 빼기), 탭 2: 건전지 둘(직렬/병렬).
// 전류계 둘은 전지 바로 앞뒤에 직렬로, 전압계는 전구 양 끝에 병렬로 댄다. 숫자·밝기는 모두 rig 가 셈한 값(전구 10 Ω, 건전지 1.5 V).
// 짜임 넷을 저마다 한 묶음으로 짓고 고른 것 하나만 보인다. 짜임을 바꾸면 스위치가 저절로 꺼진다.

import * as THREE from 'three';
import { type Ctx, type Frame, type P3, type Part, type Readout, StationLab, boxG, el, frameOf, light, plinth, register, schemBoard, tagsIn, B_COLOR } from '../common';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { collapseStatics } from '../../../../comm/halls/mergePanels';
import { E_SER as E, STATIONS, SYM, UI } from '../data';
import { SLOTS } from '../zone';
import { INK, text } from '../sym';
import { Rig, groupHost } from '../rig';

const Y = 0.07;
const OHM = 10;
interface Set4 {
  g: THREE.Group;
  rig: Rig;
  m: Readout[];
  volt: Readout;
  /** 전압계를 댄 전구 */
  at: string;
}

function build(c: Ctx, f: Frame, k: 0 | 1 | 2 | 3): Set4 {
  const L = STATIONS['bench-series'].labels;
  const h = groupHost(f.g, (st) => {
    mergeStatic(st);
    collapseStatics(st);
  });
  const rig = new Rig(c, h, { pool: c.beads, frame: f.g.matrixWorld, cap: 130, iRef: 0.15, speed: 0.2 });
  const tags: { text: string; pos: P3; color: number }[] = [];
  const tag = (s: string, x: number, z: number, y = 0.045): void => void tags.push({ text: s, pos: [x, y, z], color: B_COLOR });
  const m: Readout[] = [];
  let volt: Readout;
  const X = 1.3;
  if (k < 2) {
    const F = 0.52;
    rig.cells('bat', 2, 0.4, F, SYM.battery);
    rig.knife('sw', -0.5, F, SYM.sw);
    m.push(rig.meter('m1', 1.0, 0, SYM.meter), rig.meter('m2', -1.0, 0, SYM.meter));
    const zb = k ? -0.34 : 0;
    // 병렬: 뒤의 전구가 앞의 전구에 가리지 않게 좌우로도 비켜 놓는다
    const xa = k ? -0.12 : -0.36;
    const xb = k ? 0.26 : 0.36;
    rig.bulb('a', xa, 0, OHM, SYM.lampA);
    rig.bulb('b', xb, zb, OHM, SYM.lampB);
    // 전압계는 전구를 가리지 않게 옆으로 비켜 놓는다
    const xv = k ? -0.46 : -0.64;
    volt = rig.volt(xv, 0.22, [xa - 0.12, Y, 0], [xa + 0.12, Y, 0]);
    const ends = [
      { a: 'bat.b', b: 'm1.b', path: [[0.73, Y, F], [X, Y, F], [X, Y, 0], [1.14, Y, 0]] as P3[] },
      { a: 'm2.a', b: 'sw.a', path: [[-1.14, Y, 0], [-X, Y, 0], [-X, Y, F], [-0.6, Y, F]] as P3[] },
      { a: 'sw.b', b: 'bat.a', path: [[-0.4, Y, F], [0.07, Y, F]] as P3[] }
    ];
    if (k === 0) rig.setWires([...ends, { a: 'm1.a', b: 'b.b', path: [[0.86, Y, 0], [0.48, Y, 0]] }, { a: 'b.a', b: 'a.b', path: [[0.24, Y, 0], [-0.24, Y, 0]] }, { a: 'a.a', b: 'm2.b', path: [[-0.48, Y, 0], [-0.86, Y, 0]] }]);
    else {
      rig.node('J1', [0.6, Y, 0]);
      rig.node('J2', [-0.6, Y, 0]);
      rig.setWires([
        ...ends,
        { a: 'm1.a', b: 'J1', path: [[0.86, Y, 0], [0.6, Y, 0]] },
        { a: 'J1', b: 'a.b', path: [[0.6, Y, 0], [xa + 0.12, Y, 0]] },
        { a: 'a.a', b: 'J2', path: [[xa - 0.12, Y, 0], [-0.6, Y, 0]] },
        { a: 'J1', b: 'b.b', path: [[0.6, Y, 0], [0.6, Y, zb], [xb + 0.12, Y, zb]] },
        { a: 'b.a', b: 'J2', path: [[xb - 0.12, Y, zb],[-0.6, Y, zb], [-0.6, Y, 0]] },
        { a: 'J2', b: 'm2.b', path: [[-0.6, Y, 0], [-0.86, Y, 0]] }
      ]);
    }
    tag(L.a!, xa, k ? 0.17 : 0.115, k ? 0.045 : 0.42);
    tag(L.b!, xb, zb + (k ? 0.17 : 0.09), k ? 0.045 : 0.42);
    tag(L.battery!, 0.4, 0.69);
    tag(L.sw!, -0.5, 0.69);
    tag(L.m1!, 1.0, 0.075);
    tag(L.m2!, -1.0, 0.075);
    tag(L.volt!, xv, 0.3);
  } else {
    rig.bulb('a', 0, -0.2, OHM, SYM.lamp);
    volt = rig.volt(0.36, 0.02, [-0.12, Y, -0.2], [0.12, Y, -0.2]);
    rig.knife('sw', -0.62, 0.52, SYM.sw);
    if (k === 2) {
      rig.cells('bat', 2, 0.3, 0.52, SYM.battery);
      rig.setWires([
        { a: 'bat.b', b: 'a.b', path: [[0.63, Y, 0.52], [1, Y, 0.52], [1, Y, -0.2], [0.12, Y, -0.2]] },
        { a: 'a.a', b: 'sw.a', path: [[-0.12, Y, -0.2], [-1, Y, -0.2], [-1, Y, 0.52], [-0.72, Y, 0.52]] },
        { a: 'sw.b', b: 'bat.a', path: [[-0.52, Y, 0.52], [-0.03, Y, 0.52]] }
      ]);
    } else {
      rig.cells('bat', 1, 0.3, 0.36, SYM.battery);
      rig.cells('bat2', 1, 0.3, 0.62, SYM.battery);
      rig.node('J1', [0.7, Y, 0.52]);
      rig.node('J2', [-0.1, Y, 0.52]);
      rig.setWires([
        { a: 'bat.b', b: 'J1', path: [[0.51, Y, 0.36], [0.7, Y, 0.36], [0.7, Y, 0.52]] },
        { a: 'bat2.b', b: 'J1', path: [[0.51, Y, 0.62], [0.7, Y, 0.62], [0.7, Y, 0.52]] },
        { a: 'J1', b: 'a.b', path: [[0.7, Y, 0.52], [1, Y, 0.52], [1, Y, -0.2], [0.12, Y, -0.2]] },
        { a: 'a.a', b: 'sw.a', path: [[-0.12, Y, -0.2], [-1, Y, -0.2], [-1, Y, 0.52], [-0.72, Y, 0.52]] },
        { a: 'sw.b', b: 'J2', path: [[-0.52, Y, 0.52], [-0.1, Y, 0.52]] },
        { a: 'J2', b: 'bat.a', path: [[-0.1, Y, 0.52], [-0.1, Y, 0.36], [0.09, Y, 0.36]] },
        { a: 'J2', b: 'bat2.a', path: [[-0.1, Y, 0.52], [-0.1, Y, 0.62], [0.09, Y, 0.62]] }
      ]);
    }
    tag(L.cell!, 0.3, 0.71);
    tag(L.sw!, -0.62, 0.69);
    tag(L.lamp!, -0.3, -0.1);
    tag(L.vb!, 0.36, 0.1);
  }
  h.close();
  tagsIn(h.g, tags, 0.045);
  return { g: h.g, rig, m, volt, at: 'a' };
}

export function buildSeries(c: Ctx): Part {
  const t = STATIONS['bench-series'];
  const s = SLOTS['bench-series'];
  const f = frameOf(c, s, plinth(c, s, t));
  f.S(boxG(2.8, 0.02, 1.2, 0, 0.01, 0.15), c.M.pcb);
  const sets = ([0, 1, 2, 3] as const).map((k) => build(c, f, k));
  const S = { tab: 0, kind: 0, out: false, seen: new Set<string>(), judged: false, hold: 0, won: [false, false] };
  const cur = (): Set4 => sets[S.tab * 2 + S.kind]!;
  const board = schemBoard(c, f, 0, 2.2, 0.74, (g, W, H) => {
    const q = cur();
    const r = q.rig;
    const zs = Object.values(r.terms).map((p) => p[2]);
    const z0 = Math.min(...zs);
    const z1 = Math.max(...zs);
    const y0 = 62;
    const y1 = H - 88;
    // 병렬 회로의 두 갈래가 겹치지 않게 앞뒤 간격을 고르게 편다
    const yOf = (z: number): number => {
      if (S.tab === 0 && S.kind === 1) return z < -0.1 ? 52 : z < 0.3 ? 142 : y1;
      if (S.tab === 1 && S.kind === 1) return z < 0 ? 46 : z < 0.4 ? 142 : z < 0.55 ? 200 : y1;
      return y0 + ((z - z0) / (z1 - z0)) * (y1 - y0);
    };
    // 아래 줄의 이름은 글 띠에 덮이지 않게 기호 위에 적는다
    r.plan(g, (x, z) => [W / 2 + x * 330, yOf(z)], { a: 46, fs: 24, lw: 6, name: { bat: [0, -44], bat2: [0, -44], sw: [0, -34] } });
    const pc = (id: string): string => {
      if (r.el(id).off) return E.gone;
      const v = Math.round(r.glow(id) * 100);
      return v ? `${v} %` : E.none;
    };
    const amp = Math.abs(r.I('sw'));
    const list = S.tab ? [`${E.bars.cur} ${amp.toFixed(2)} A`, `${E.bars.lamp} ${pc('a')}`] : [`${E.bars.cur} ${amp.toFixed(2)} A`, `${E.bars.a} ${pc('a')}`, `${E.bars.b} ${pc('b')}`];
    g.fillStyle = '#3a2756';
    g.fillRect(12, H - 52, W - 24, 40);
    text(g, list.join('   ·   '), W / 2, H - 31, 27, '#ffe6a6', 'center', W - 60);
    g.fillStyle = INK;
  }, { y: 0.86, lz: -0.62 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.42, shadow: true });

  const swap = (tab: number, kind: number): void => {
    for (const q of sets) {
      q.g.visible = false;
      q.rig.hide();
      q.rig.knives.sw!.snap(false);
    }
    Object.assign(S, { tab, kind, out: false, judged: false, hold: 0 });
    pull(false);
    cur().g.visible = true;
  };
  const pull = (out: boolean): void => {
    S.out = out;
    S.judged = false;
    S.hold = 0;
    const q = cur().rig;
    q.setOff('a', out);
    q.bulbs.a!.pull(out);
  };
  const knife = () => cur().rig.knives.sw!;
  let tabs: ReturnType<StationLab['pick']> | null = null;
  let kinds: ReturnType<StationLab['pick']> | null = null;
  let sw: HTMLButtonElement | null = null;
  let bOut: HTMLButtonElement | null = null;
  let marks: HTMLElement | null = null;
  let goal: HTMLElement | null = null;
  let box: HTMLElement | null = null;
  const render = (l: StationLab): void => {
    if (!box) return;
    box.innerHTML = '';
    goal = el('div', 'bn-goal', E.goals[S.tab]!);
    box.appendChild(goal);
    kinds = l.pick(box, S.tab ? E.kind2 : E.kind, E.kinds, 'kind', (i) => {
      l.wipe();
      swap(S.tab, i);
    }, '45%');
    sw = l.btn('', 'sw', () => {
      l.wipe();
      knife().want = !knife().want;
      Object.assign(S, { judged: false, hold: 0 });
    });
    bOut = S.tab
      ? null
      : l.btn('', 'out', () => {
          l.wipe();
          pull(!S.out);
          if (S.out && !knife().want) l.info(E.offOut);
        });
    l.row(box, ...(bOut ? [sw, bOut] : [sw]));
    marks = el('div', 'bn-pick');
    box.appendChild(marks);
  };
  const go = (l: StationLab, tab: number): void => {
    l.wipe();
    swap(tab, 0);
    l.setHow(E.how[tab]![l.easy ? 0 : 1]!);
    render(l);
  };
  const judge = (l: StationLab): void => {
    const key = `${S.tab}${S.kind}${S.out ? 1 : 0}`;
    S.seen.add(key);
    const msg = S.tab ? (S.kind ? E.p2 : E.s2) : S.kind ? (S.out ? E.pOut : E.pOn) : S.out ? E.sOut : E.sOn;
    const need = S.tab ? ['100', '110'] : ['000', '001', '010', '011'];
    if (!S.won[S.tab] && need.every((k) => S.seen.has(k))) {
      const i = S.tab;
      l.win(`${msg} ${i ? E.ok2 : E.ok}`, i ? E.why2 : E.why, i ? E.why2Bad : E.whyBad, () => (S.won[i] = true));
    } else l.info(msg);
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: B_COLOR,
    view: f.view(2.85, 1.95, 0.4),
    orbit: [1.1, 5],
    how: E.how[0]!,
    notes: ['exp', E.ignore],
    ui(l, host) {
      tabs = l.pick(host, '', E.tabs, 'tab', (i) => i !== S.tab && go(l, i), '45%');
      box = el('div');
      host.appendChild(box);
    },
    paint() {
      tabs?.set(S.tab);
      kinds?.set(S.kind);
      if (sw) {
        sw.textContent = knife().want ? UI.swOff : UI.swOn;
        sw.classList.toggle('bn-on', knife().want);
      }
      if (bOut) bOut.textContent = S.out ? E.back : E.out;
      if (marks) {
        const list = S.tab ? E.marks2 : E.marks;
        const keys = S.tab ? ['100', '110'] : ['000', '001', '010', '011'];
        marks.innerHTML = '';
        list.forEach((q, i) => marks!.appendChild(el('span', '', `${S.seen.has(keys[i]!) ? '●' : '○'} ${q}`)));
      }
    },
    reset(l) {
      S.seen.clear();
      S.won = [false, false];
      go(l, 0);
    },
    demo(l) {
      const on = (): void => void (knife().want = true);
      l.after(1, on);
      l.after(4.5, () => pull(true));
      l.after(8, () => {
        l.wipe();
        swap(0, 1);
      });
      l.after(9, on);
      l.after(12.5, () => pull(true));
      l.after(17, () => l.demoEnd());
    },
    idle() {
      swap(0, 1);
      knife().snap(true);
    },
    closed() {
      tabs = kinds = null;
      sw = bOut = null;
      marks = goal = box = null;
    },
    state: () => {
      const r = cur().rig;
      return { tab: S.tab, kindOf: S.kind, out: S.out, seen: [...S.seen].join(), on: knife().want, closed: knife().closed, i: +r.I('sw').toFixed(3), a: +r.glow('a').toFixed(2), b: S.tab ? 0 : +r.glow('b').toFixed(2), lit: r.glow('a') > 0 || (!S.tab && r.glow('b') > 0), beads: r.live, full: r.full };
    }
  });
  lab.s.idle();
  register(c, f, lab, 1.55);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      const q = cur();
      q.rig.update(dt);
      q.m.forEach((r, i) => r.set(`${Math.abs(q.rig.I(i ? 'm2' : 'm1')).toFixed(2)} A`));
      // 전구를 뺀 빈자리에는 전류가 흐르지 않아도 전지의 전압이 그대로 걸린다(전압계는 받침의 두 단자에 대어 있다)
      q.volt.set(`${(q.rig.el(q.at).off ? (knife().closed ? 3 : 0) : Math.abs(q.rig.I(q.at) * OHM)).toFixed(1)} V`);
      board.sync([S.tab, S.kind, S.out, knife().want, q.rig.version, q.rig.I('sw').toFixed(3)].join());
      if (!lab.isOpen() || S.judged || !knife().closed) return;
      S.hold += dt;
      if (S.hold < 1.2) return;
      S.judged = true;
      judge(lab);
      lab.s.paint?.(lab);
    }
  };
}
