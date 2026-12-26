// ★ bench-auto 「회로 잇고 센서로 자동 켜기」 — 셋째 구역 북쪽 벽 앞 마당(겉모습: 크게 지은 닫힌 회로) + 전용 장면 체험.
// 1 회로 잇기(단자 자유 배선) → 2 직렬과 병렬(자유 배선 · 쉬움은 한 번에 잇기 단추, 전구 빼기) → 3 센서로 켜기(가까이 오면 돈다 / 어두우면 켜진다 가운데 하나).
// 단자: 3D 단자 자리에 둥근 단추(.bn-pad)를 띄운다. 끌어서 놓거나, 둘을 차례로 누른다(글쇠도 됨). 이미 이은 둘을 다시 이으면 선을 뗀다.
// 맞는 짜임이 여럿이다: 이은 그대로를 net.ts 가 셈해 켜지는지만 본다(저항기·스위치·발광 다이오드의 차례는 상관없다).
// 스위치가 켜져 있으면 잇지 않는다. 이으면 합선이 되거나 저항기를 거치지 않게 되는 선은 잇지 않고 알린다(그런 전류는 한순간도 흐르지 않는다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type P3, type Part, type View, StationLab, boxG, el, light, mergeGeos, tagSheet, C_COLOR } from '../common';
import { STATIONS, E_AUTO as E, UI, fill } from '../data';
import { SLOTS, YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { groupHost } from '../rig';
import { type El, solve } from '../net';
import { type AutoScene, DESK, ORIGIN, PARALLEL, SERIES, type Unit, WIRES_A, buildAutoScene, partsA, pinRoute, route, tagsA } from './scene';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { collapseStatics } from '../../../../comm/halls/mergePanels';
import { compileThen } from '../../../../shared/compileThen';

export function buildAuto(c: Ctx): Part {
  const t = STATIONS['bench-auto'];
  const s = SLOTS['bench-auto'];
  const M = c.M;
  const K = 2.2;
  const bz = -9.7;
  const top = 0.7;
  const put = (g: THREE.BufferGeometry, m: THREE.Material): void => void c.statics.add(new THREE.Mesh(g, m));
  put(boxG(5.4, 0.1, 3.0, YARD_X, top - 0.05, bz), M.plinthTop);
  put(boxG(5.0, top - 0.1, 2.6, YARD_X, (top - 0.1) / 2, bz), M.plinth);
  put(mergeGeos([boxG(5.02, 0.05, 0.02, YARD_X, top - 0.2, bz + 1.305)]), M.glowC);
  const h = groupHost(c.kit.root, (st) => {
    mergeStatic(st);
    collapseStatics(st);
  });
  h.g.position.set(YARD_X, top, bz - 0.3);
  h.g.scale.setScalar(K);
  h.g.updateMatrixWorld(true);
  const show = partsA(c, h, c.beads, { frame: h.g.matrixWorld, r: 0.034, speed: 0.13 });
  h.close();
  show.setWires(WIRES_A.map(([a, b]) => ({ a, b, path: route(show, a, b) })));
  show.knives.sw!.snap(true);
  for (const q of tagsA()) c.labels.add(q.text, new THREE.Vector3(...q.pos).applyMatrix4(h.g.matrixWorld).toArray() as P3, { color: C_COLOR });
  const tg = tagSheet([{ text: E.stand, pos: [YARD_X, 3.5, -11.7], color: C_COLOR }], 0.16);
  tg.name = 'bench:yardTag';
  c.kit.root.add(tg);
  c.titles.add(t.title, [YARD_X, top - 0.34, bz + 1.315], { color: C_COLOR });
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2 - 0.5, 1.6);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.4], [YARD_X, 1.3, bz], { intensity: 95, angle: 0.55, shadow: true });

  const scene = buildAutoScene(c);
  const lab = autoLab(c, scene);
  c.kit.station({ id: s.id, title: t.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.7, bubbleY: 2.7, verb: UI.try, experience: lab, desc: t.desc });
  let frames = 0;
  let gone = false;
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !lab.isOpen()) warm(c, scene, () => !gone && !lab.isOpen());
      if (!lab.isOpen()) show.update(Math.min(0.05, dt));
    },
    dispose() {
      gone = true;
      lab.exit();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게). 본보기 관과 같은 처리:
 * x.isolate 가 방과 방의 조명을 모두 숨긴 때와 같은 조명 상태를 한순간 만들어 엮기만 시키고 곧바로 되돌린다(화면에는 보이지 않는다).
 */
function warm(c: Ctx, scene: AutoScene, alive: () => boolean): void {
  const r = c.kit.renderer;
  const root = c.kit.root;
  const world = c.kit.scene;
  const staged = (f: () => void): void => {
    const saved: [THREE.Object3D, boolean][] = [];
    const set = (o: THREE.Object3D, v: boolean): void => {
      saved.push([o, o.visible]);
      o.visible = v;
    };
    for (const o of root.children) set(o, o === scene.group);
    world.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight && o.visible) set(o, false);
    });
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const prev = r.getRenderTarget();
    try {
      r.setRenderTarget(rt);
      scene.group.traverse((o) => set(o, true));
      f();
    } catch (e) {
      console.warn('[bench] warm', e);
    } finally {
      r.setRenderTarget(prev);
      rt.dispose();
      for (const [o, v] of saved.reverse()) o.visible = v;
    }
  };
  // 첫 번째는 그림자·재질을 엮고, 두 번째에 그림자를 받는 꼴까지 엮인다
  const draw = (): void => {
    if (!alive()) return;
    staged(() => {
      const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 60);
      cam.layers.mask = c.kit.camera.layers.mask;
      cam.position.set(ORIGIN.x, DESK + 1, ORIGIN.z + 4);
      cam.lookAt(ORIGIN.x, DESK, ORIGIN.z);
      cam.updateMatrixWorld();
      r.render(world, cam);
      r.render(world, cam);
    });
  };
  staged(() => {
    root.remove(scene.group); // compile 이 장면과 묶음의 조명을 따로 세므로 두 번 세지 않게
    try {
      scene.group.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m?.map) r.initTexture(m.map);
      });
      compileThen(r, scene.group, c.kit.camera, world, alive, draw);
    } finally {
      root.add(scene.group);
    }
  });
}

type Stage = 0 | 1 | 2;
type Card = 0 | 1;
type Pair = [string, string];
const PINS: Pair[] = [['ir.p', 'dr.p'], ['ir.g', 'dr.g'], ['ir.s', 'dr.s']];
const partOf = (t: string): string => t.split('.')[0]!;

function autoLab(c: Ctx, scene: AutoScene): StationLab {
  const t = STATIONS['bench-auto'];
  const { a, b, i: ir, d } = scene;
  const S = {
    stage: 0 as Stage,
    card: 0 as Card,
    done: [false, false, false],
    cards: [false, false],
    wires: [] as Pair[],
    sel: '',
    hot: [] as string[],
    judged: false,
    steady: 0,
    both: false,
    out: '' as '' | 'a' | 'b',
    dist: 40,
    sens: 15,
    light: 85,
    th: 50,
    seat: true,
    round: 0,
    was: false,
    bad: 0
  };
  const slot = (): 0 | 1 | 2 | 3 => (S.stage < 2 ? S.stage : S.card ? 3 : 2) as 0 | 1 | 2 | 3;
  const unit = (): Unit => [a, b, ir, d][slot()]!;
  const knife = () => unit().rig.knives.sw!;
  let host: HTMLElement | null = null;
  let stagePick: ReturnType<StationLab['pick']> | null = null;
  let paints: (() => void)[] = [];
  let x: ExperienceCtx | null = null;
  let hud: HTMLElement | null = null;
  let hudKey = '';
  let pads: Record<string, HTMLButtonElement> = {};
  let rubber: SVGSVGElement | null = null;
  let drag: { from: string; x: number; y: number; moved: boolean } | null = null;
  let me: StationLab | null = null;

  // ───────── 잇기 ─────────

  const setWires = (list: Pair[]): void => {
    S.wires = list;
    const u = unit();
    const way = S.stage === 2 ? pinRoute : route;
    u.rig.setWires([...u.base, ...list.map(([p, q]) => ({ a: p, b: q, path: way(u.rig, p, q) }))]);
    scene.look.pins = Object.fromEntries(list.filter(([p]) => p.startsWith('ir')));
    S.hot = [];
    Object.assign(S, { judged: false, steady: 0, both: false });
  };
  const pinsOk = (): boolean => S.wires.length === 3 && PINS.every(([p, q]) => S.wires.some((w) => w[0] === p && w[1] === q));
  const nameOf = (q: string): string => E.term[q] ?? q;
  const connect = (l: StationLab, p: string, q: string): void => {
    S.sel = '';
    if (p === q) return;
    const u = unit();
    if (knife().want) return l.fail(E.offFirst);
    if (S.stage === 2) {
      if (partOf(p) === partOf(q)) return l.fail(E.sideOnly);
      const w: Pair = p.startsWith('ir') ? [p, q] : [q, p];
      const had = S.wires.some((k) => k[0] === w[0] && k[1] === w[1]);
      const rest = S.wires.filter((k) => k[0] !== w[0] && k[1] !== w[1]);
      setWires(had ? rest : [...rest, w]);
      return l.info(fill(had ? E.cut : E.made, { 가: nameOf(w[0]), 나: nameOf(w[1]) }));
    }
    if (partOf(p) === partOf(q)) return l.fail(E.same);
    const k = S.wires.findIndex((w) => (w[0] === p && w[1] === q) || (w[0] === q && w[1] === p));
    if (k >= 0) {
      setWires(S.wires.filter((_, j) => j !== k));
      return l.info(fill(E.cut, { 가: nameOf(p), 나: nameOf(q) }));
    }
    const add: El = { id: 'try', k: 'link', a: p, b: q };
    const s1 = u.rig.probe(true, [add]).fault || u.rig.probe(false, [add]).fault;
    if (s1) return l.fail(s1 === 'short' ? E.noShort : E.noOver);
    setWires([...S.wires, [p, q]]);
    // 스위치를 끈 채인데 켜지는 짜임이면 바로 알린다
    if (S.stage === 0 && u.rig.probe(false).i.led! > 0) return l.fail(E.always);
    l.info(fill(E.made, { 가: nameOf(p), 나: nameOf(q) }));
  };
  const loose = (): string[] => {
    const used = new Set(S.wires.flat());
    return unit().pads.filter((q) => !used.has(q));
  };

  // ───────── 단자 단추 ─────────

  const at = new THREE.Vector3();
  const layPads = (): void => {
    if (!x) return;
    const cv = c.kit.renderer.domElement.getBoundingClientRect();
    const ly = x.layer.getBoundingClientRect();
    const u = unit();
    const xy: [number, number][] = [];
    for (const q in pads) {
      at.set(...u.rig.terms[q]!).add(ORIGIN);
      at.y += DESK;
      at.project(c.kit.camera);
      xy.push([cv.left - ly.left + ((at.x + 1) / 2) * cv.width, cv.top - ly.top + ((1 - at.y) / 2) * cv.height]);
    }
    // 폰에서 이웃한 단자가 서로 덮어 잘못 눌리지 않게, 가장 가까운 두 단자의 사이보다 작게 그린다
    let near = window.innerWidth <= 760 ? 30 : 34;
    for (let i = 0; i < xy.length; i++) for (let j = 0; j < i; j++) near = Math.min(near, Math.hypot(xy[i]![0] - xy[j]![0], xy[i]![1] - xy[j]![1]) - 1);
    const size = Math.max(18, Math.floor(near));
    let n = 0;
    for (const q in pads) {
      const e = pads[q]!;
      const [px, py] = xy[n++]!;
      e.style.width = e.style.height = `${size}px`;
      e.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
      e.style.left = `${px}px`;
      e.style.top = `${py}px`;
      e.classList.toggle('sel', S.sel === q || drag?.from === q);
      e.classList.toggle('used', S.wires.some((w) => w.includes(q)));
      e.classList.toggle('hot', S.hot.includes(q));
    }
  };
  const tap = (l: StationLab, q: string): void => {
    if (!S.sel) {
      S.sel = q;
      l.info(fill(E.from, { 이름: nameOf(q) }));
    } else connect(l, S.sel, q);
    l.s.paint?.(l);
  };
  const stretch = (e: PointerEvent): void => {
    if (!drag || !rubber || !x) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    const ly = x.layer.getBoundingClientRect();
    const ln = rubber.firstElementChild!;
    rubber.style.display = drag.moved ? '' : 'none';
    for (const [k, v] of [['x1', drag.x - ly.left], ['y1', drag.y - ly.top], ['x2', e.clientX - ly.left], ['y2', e.clientY - ly.top]] as const) ln.setAttribute(k, String(v));
  };
  const drop = (e: PointerEvent): void => {
    const g = drag;
    drag = null;
    if (rubber) rubber.style.display = 'none';
    const l = me;
    if (!g || !l || e.type === 'pointercancel') return;
    if (!g.moved) return tap(l, g.from);
    // 놓은 곳에서 가장 가까운 단자(손끝이 조금 벗어나도 된다)
    let best = '';
    let bd = 30;
    for (const q in pads) {
      const r = pads[q]!.getBoundingClientRect();
      const dd = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
      if (dd < bd) [bd, best] = [dd, q];
    }
    if (best && best !== g.from) connect(l, g.from, best);
    else S.sel = '';
    l.s.paint?.(l);
  };
  const makePads = (l: StationLab): void => {
    for (const q in pads) pads[q]!.remove();
    pads = {};
    if (!x) return;
    for (const q of unit().pads) {
      const e = el('button', 'bn-pad');
      e.type = 'button';
      e.dataset.t = q;
      e.setAttribute('aria-label', nameOf(q));
      e.title = nameOf(q);
      e.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        // 시범 중이면 처음 꼴로 되돌리며 단추가 새것으로 바뀐다 — 떼는 신호는 창 전체에서 받는다
        if (l.touch()) return;
        drag = { from: q, x: ev.clientX, y: ev.clientY, moved: false };
      });
      e.addEventListener('click', (ev) => {
        if (ev.detail) return; // 마우스·손가락은 위에서 이미 다뤘다
        if (l.touch()) return;
        tap(l, q);
      });
      x.layer.appendChild(e);
      pads[q] = e;
    }
    layPads();
  };

  // ───────── 단계 ─────────

  const stageOpen = (l: StationLab, k: number): boolean => k <= S.stage || S.done[k - 1]! || l.demoing;
  const go = (l: StationLab, k: Stage, card: Card = S.card): void => {
    Object.assign(S, { stage: k, card, sel: '', both: false, out: '', judged: false, steady: 0, round: 0, was: false, bad: 0, hot: [] });
    for (const u of [a, b, ir, d]) u.rig.knives.sw!.snap(false);
    for (const q of ['a', 'b'] as const) {
      b.rig.setOff(q, false);
      b.rig.bulbs[q]!.pull(false);
    }
    // 보통의 어두우면 켜진다: 자리가 뒤바뀐 채 밝을 때 정말 켜져 있어야 「밝을 때 켜져요」 가 눈에 보인다
    Object.assign(S, l.easy ? { dist: 40, sens: 15, light: 85, th: 50, seat: true } : { dist: 40, sens: 4, light: 85, th: 15, seat: false });
    d.seat(S.seat);
    scene.show(slot());
    setWires(k === 0 && l.easy ? WIRES_A.slice(0, 2) : k === 2 && !card && l.easy ? PINS.slice(0, 2) : []);
    if (x) x.focus(viewOf(), 0.6);
    l.wipe();
    l.setHow(k === 0 ? E.howA[l.easy ? 0 : 1]! : k === 1 ? E.howB[l.easy ? 0 : 1]! : (card ? E.howDark : E.howIr)[l.easy ? 0 : 1]!);
    makePads(l);
    render(l);
    l.s.paint?.(l);
  };
  const finish = (l: StationLab): void => {
    if (!l.demoing) {
      S.done[S.stage] = true;
      if (S.stage === 2) S.cards[S.card] = true;
    }
    l.s.paint?.(l);
  };
  const toggle = (l: StationLab): void => {
    const k = knife();
    k.want = !k.want;
    S.sel = '';
    S.hot = [];
    Object.assign(S, { judged: false, steady: 0, bad: 0 });
    if (l.kind() !== 'ok' || k.want) l.wipe();
  };
  const pull = (l: StationLab, q: 'a' | 'b'): void => {
    if (S.out) {
      const o = S.out;
      S.out = '';
      b.rig.setOff(o, false);
      b.rig.bulbs[o]!.pull(false);
      Object.assign(S, { judged: false, steady: 0 });
      l.wipe();
      return;
    }
    if (!S.both || !knife().closed) return l.info(E.bothFirst);
    S.out = q;
    b.rig.setOff(q, true);
    b.rig.bulbs[q]!.pull(true);
    Object.assign(S, { judged: false, steady: 0 });
    l.wipe();
  };

  // ───────── 판정 ─────────

  const judgeA = (l: StationLab): void => {
    const r = a.rig;
    if (r.I('led') > 0) {
      if (r.probe(false).i.led! > 0) return l.fail(E.always);
      return l.win(E.okA, E.whyA, E.whyABad, () => finish(l));
    }
    const flip = r.all().map((e) => (e.id === 'led' ? { ...e, a: e.b, b: e.a } : e));
    if (solve(flip).i.led! > 0) return l.fail(E.rev, E.hintRev);
    S.hot = loose();
    l.fail(E.open, S.hot.length ? E.hintOpen : E.hintOpen2);
  };
  const judgeB = (l: StationLab): void => {
    const r = b.rig;
    const on = (q: string): boolean => Math.abs(r.I(q)) > 1e-3;
    if (S.out) {
      if (on(S.out === 'a' ? 'b' : 'a')) return l.win(E.okB, E.whyB, E.whyBBad, () => finish(l));
      return l.fail(E.dark, E.hintB);
    }
    if (on('a') && on('b')) {
      S.both = true;
      return l.info(E.lit);
    }
    S.hot = loose();
    if (on('a') || on('b')) return l.fail(E.oneLit, E.hintB);
    l.fail(E.openB, S.hot.length ? E.hintOpen : E.hintB);
  };
  /** 3단계: 켜짐 → 꺼짐을 두 번 */
  const watch = (l: StationLab, dt: number): void => {
    const card = S.card;
    const u = unit();
    if (!knife().closed || S.judged) return;
    const on = card ? u.rig.I('led') > 0 : Math.abs(u.rig.I('mo')) > 0;
    const near = card ? S.light <= 30 : S.dist <= 10;
    const far = card ? S.light >= 70 : S.dist >= (l.easy ? 40 : 20);
    if (!card && !pinsOk()) {
      S.bad += dt;
      if (S.bad > 0.8) {
        S.judged = true;
        l.fail(E.pins, E.hintPins);
      }
      return;
    }
    const wrong = (near && !on) || (far && on);
    S.bad = wrong ? S.bad + dt : 0;
    if (S.bad > 1.1) {
      S.bad = -1e9; // 손잡이나 밝기를 다시 움직일 때까지 한 번만 말한다
      if (card && !S.seat) return l.fail(E.opposite, E.hintSeat);
      if (card) return l.fail(near ? E.tooDim : E.tooBright, E.hintTh);
      return l.fail(near ? E.tooShort : E.tooLong, E.hintSens);
    }
    S.steady = (S.was ? far && !on : near && on) ? S.steady + dt : 0;
    if (S.steady < 0.5) return;
    S.steady = 0;
    S.was = !S.was;
    if (S.was) l.info(card ? E.darkOn : E.irOn);
    else {
      S.round++;
      if (S.round >= 2) {
        S.judged = true;
        l.win(card ? E.okDark : E.okIr, E.whyC, E.whyCBad, () => finish(l));
      } else l.info(card ? E.darkOff : E.irOff);
    }
    l.s.paint?.(l);
  };

  // ───────── 조작 칸 ─────────

  const slide = (l: StationLab, box: HTMLElement, key: 'dist' | 'sens' | 'light' | 'th', o: { label: string; min: number; max: number; ends: string[]; unit: string }): void => {
    const s = l.x!.panel.slider({
      label: o.label,
      min: o.min,
      max: o.max,
      value: S[key],
      ends: o.ends as [string, string],
      format: (v) => `${v}${o.unit}`,
      onInput: (v) => {
        if (l.touch()) return;
        S[key] = v;
        S.bad = 0;
        if (l.kind() === 'bad') l.wipe();
        if (!knife().want && !l.kind()) l.info(E.needSw);
        l.s.paint?.(l);
      }
    });
    s.input.dataset.k = key;
    box.appendChild(s.el);
    paints.push(() => {
      if (Number(s.input.value) !== S[key]) s.set(S[key]);
    });
  };
  const render = (l: StationLab): void => {
    if (!host) return;
    host.innerHTML = '';
    paints = [];
    const goal = S.stage === 0 ? E.goalA : S.stage === 1 ? E.goalB : (S.card ? E.goalDark : E.goalIr)[l.easy ? 0 : 1]!;
    if (S.stage === 2) {
      const p = l.pick(host, E.cardPick, E.cards, 'card', (i) => go(l, 2, i as Card), '45%');
      paints.push(() => {
        p.set(S.card);
        p.list.forEach((q, i) => (q.textContent = S.cards[i] ? `${E.cards[i]} · ${UI.done}` : E.cards[i]!));
      });
    }
    host.appendChild(el('div', 'bn-goal', goal));
    const sw = l.btn('', 'sw', () => toggle(l));
    paints.push(() => {
      sw.textContent = knife().want ? UI.swOff : UI.swOn;
      sw.classList.toggle('bn-on', knife().want);
    });
    const wired = S.stage < 2 || !S.card;
    if (wired) {
      const undo = l.btn(E.undo, 'undo', () => {
        if (knife().want) return l.fail(E.offFirst);
        l.wipe();
        setWires(S.wires.slice(0, -1));
      });
      const clr = l.btn(E.clear, 'clear', () => {
        if (knife().want) return l.fail(E.offFirst);
        l.wipe();
        setWires([]);
      });
      paints.push(() => (undo.disabled = clr.disabled = !S.wires.length));
      if (S.stage === 1 && l.easy)
        l.row(host, ...E.preset.map((q, i) =>
          l.btn(q, `pre${i}`, () => {
            l.wipe();
            knife().snap(false);
            if (S.out) pull(l, 'a');
            setWires((i ? PARALLEL : SERIES).slice());
          })
        ));
      l.row(host, undo, clr);
    }
    l.row(host, sw);
    if (S.stage === 1) {
      const bs = (['a', 'b'] as const).map((q, i) => l.btn(E.out[i]!, `out${i}`, () => pull(l, q)));
      l.row(host, ...bs);
      paints.push(() =>
        bs.forEach((q, i) => {
          const k = (['a', 'b'] as const)[i]!;
          q.textContent = (S.out === k ? E.back : E.out)[i]!;
          q.disabled = !!S.out && S.out !== k;
        })
      );
    }
    if (S.stage !== 2) return;
    const box = el('div');
    host.appendChild(box);
    if (S.card) {
      slide(l, box, 'light', { label: E.light, min: 0, max: 100, ends: E.lightEnds, unit: '' });
      slide(l, box, 'th', { label: E.th, min: 10, max: 90, ends: E.thEnds, unit: '' });
      l.row(box, l.btn(E.swapSeat, 'seat', () => {
        if (knife().want) return l.fail(E.offFirst);
        l.wipe();
        S.seat = !S.seat;
        Object.assign(S, { round: 0, was: false, bad: 0, steady: 0 });
        d.seat(S.seat);
      }));
    } else {
      slide(l, box, 'dist', { label: E.dist, min: 0, max: 50, ends: E.distEnds, unit: ' cm' });
      slide(l, box, 'sens', { label: E.sens, min: 2, max: 30, ends: E.sensEnds, unit: ' cm' });
    }
    const rd = el('div', 'bn-sec');
    box.appendChild(rd);
    paints.push(() => (rd.textContent = fill(E.round, { 수: Math.min(2, S.round) })));
  };

  // ───────── 화면 위 계기 ─────────

  const drawHud = (): void => {
    if (!hud) return;
    const H = E.hud;
    const u = unit();
    const pc = (v: number): string => (v > 0.004 ? `${Math.round(v * 100)} %` : H.off);
    const list: [string, string][] = [];
    if (S.stage === 0) {
      const i = Math.max(0, a.rig.I('led'));
      list.push([H.cur, `${Math.round(i * 1000)} mA`], [H.led, i > 0 ? H.on : H.off]);
    } else if (S.stage === 1) {
      list.push([H.total, `${Math.abs(b.rig.I('bat')).toFixed(2)} A`]);
      for (const q of ['a', 'b'] as const) list.push([H[q], S.out === q ? H.gone : pc(b.rig.glow(q))]);
    } else if (S.card) list.push([H.light, String(S.light)], [H.th, String(S.th)], [H.led, u.rig.I('led') > 0 ? H.on : H.off]);
    else list.push([H.dist, `${S.dist} cm`], [H.th, `${S.sens} cm`], [H.sig, scene.look.sig ? H.yes : H.no], [H.motor, scene.look.run ? H.run : H.stop]);
    const key = list.flat().join('|');
    if (key === hudKey) return;
    hudKey = key;
    hud.innerHTML = '';
    for (const [k, v] of list) {
      const s = el('span', '', `${k} `);
      s.appendChild(el('i', '', v));
      hud.appendChild(s);
    }
  };

  const viewOf = (): View => {
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const wide = S.stage === 2;
    const k = (asp >= 1.3 ? 1 : asp < 0.7 ? (wide ? (S.card ? 1.16 : 1.52) : 1.22) : 1.3) * (wide ? 1.2 : S.stage ? 1.08 : 1);
    const ty = DESK + (asp < 0.7 ? 0.36 : 0.32);
    const tx = ORIGIN.x + (S.stage === 2 ? (S.card ? 0.06 : -0.06) : 0);
    return { pos: [tx, ty + 1.35 * k, ORIGIN.z + 2.15 * k], target: [tx, ty, ORIGIN.z] };
  };

  return new StationLab(c, {
    t,
    color: C_COLOR,
    get view(): View {
      return viewOf();
    },
    orbit: [1.1, 6],
    how: E.howA,
    notes: ['exp', 'simple', E.ignore],
    isolate: scene.group,
    opened(l, ctx) {
      x = ctx;
      me = l;
      hud = el('div', 'bn-hud');
      const phone = window.innerWidth < 700;
      Object.assign(hud.style, phone ? { left: '50%', bottom: 'calc(46vh + 14px)', width: '94vw', fontSize: '13px', padding: '4px 8px' } : { left: 'max(290px, calc(50% - 190px))', top: '12px' });
      rubber = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      rubber.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none');
      const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      for (const [k, v] of [['stroke', '#ff9a3c'], ['stroke-width', '6'], ['stroke-linecap', 'round']] as const) ln.setAttribute(k, v);
      rubber.appendChild(ln);
      ctx.layer.append(rubber, hud);
      hudKey = '';
      window.addEventListener('pointermove', stretch);
      window.addEventListener('pointerup', drop);
      window.addEventListener('pointercancel', drop);
    },
    closed() {
      window.removeEventListener('pointermove', stretch);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
      for (const q in pads) pads[q]!.remove();
      pads = {};
      hud?.remove();
      rubber?.remove();
      hud = rubber = host = x = me = null;
      drag = null;
      stagePick = null;
      paints = [];
    },
    ui(l, h) {
      stagePick = l.pick(h, '', E.stages, 'stage', (i) => {
        if (stageOpen(l, i)) go(l, i as Stage);
        else l.info(E.locked);
      });
      host = el('div');
      h.appendChild(host);
    },
    paint(l) {
      stagePick?.set(S.stage);
      stagePick?.list.forEach((q, i) => {
        q.textContent = S.done[i] ? `${E.stages[i]} · ${UI.done}` : E.stages[i]!;
        q.style.opacity = stageOpen(l, i) ? '' : '.5';
      });
      for (const f of paints) f();
    },
    reset(l) {
      S.done = [false, false, false];
      S.cards = [false, false];
      go(l, 0, 0);
    },
    demo(l) {
      let q = 1;
      const then = (gap: number, f: () => void): void => {
        l.after(q, f);
        q += gap;
      };
      for (const [m, n] of l.easy ? WIRES_A.slice(2) : WIRES_A) then(1, () => connect(l, m, n));
      then(3.4, () => toggle(l));
      then(0.8, () => go(l, 1));
      for (const [m, n] of PARALLEL) then(0.8, () => connect(l, m, n));
      then(2.4, () => toggle(l));
      then(3.4, () => pull(l, 'a'));
      then(0.8, () => go(l, 2, 0));
      for (const [m, n] of l.easy ? PINS.slice(2) : PINS) then(0.9, () => connect(l, m, n));
      then(0.5, () => (S.sens = 15));
      then(1, () => toggle(l));
      for (const v of [8, 40, 8, 40]) then(2.2, () => (S.dist = v));
      then(0, () => l.demoEnd());
    },
    tick(l, dt) {
      const u = unit();
      const k = slot();
      if (k === 2) {
        const works = knife().closed && pinsOk();
        const sig = works && S.dist < S.sens;
        ir.rig.setOff('ir', !works);
        ir.rig.setOff('isig', !sig);
        ir.rig.setOff('din', !sig);
        Object.assign(scene.look, { sig, run: sig });
        ir.pose(dt, S.dist, S.sens, sig, sig);
      } else if (k === 3) {
        const on = knife().closed && (S.seat ? S.light < S.th : S.light > S.th);
        d.rig.setOff('tr', !on);
        d.rig.setOff('be', !on);
        const ldr = 400 + (100 - S.light) * 60;
        d.rig.setR(S.seat ? 'dn' : 'up', ldr);
        d.rig.setR(S.seat ? 'up' : 'dn', 2000);
        scene.look.ok = S.seat;
        d.pose(S.light, S.th);
      }
      u.rig.update(dt);
      if (k === 1) b.meter.set(`${Math.abs(b.rig.I('M')).toFixed(2)} A`);
      scene.boards[k]!.sync([k, knife().want, u.rig.version, S.seat, scene.look.sig, S.wires.join()].join());
      if (S.stage === 2) watch(l, dt);
      else if (knife().closed && !S.judged) {
        S.steady += dt;
        if (S.steady > 0.6) {
          S.judged = true;
          (S.stage ? judgeB : judgeA)(l);
          l.s.paint?.(l);
        }
      }
      layPads();
      drawHud();
    },
    idle() {
      for (const u of [a, b, ir, d]) {
        u.rig.knives.sw!.snap(false);
        u.rig.hide();
      }
    },
    state: () => {
      const r = unit().rig;
      const lit = S.stage === 0 ? r.I('led') > 0 : S.stage === 1 ? r.glow('a') > 0 || r.glow('b') > 0 : S.card ? r.I('led') > 0 : scene.look.run;
      return { stage: S.stage, card: S.card, done: S.done.map(Number).join(''), wires: S.wires.map((w) => w.join('-')).join(' '), on: knife().want, closed: knife().closed, lit, beads: r.live, full: r.full, i: +(S.stage === 1 ? Math.abs(r.I('bat')) : Math.abs(r.I(S.stage === 2 && !S.card ? 'mo' : 'led'))).toFixed(3), sel: S.sel, out: S.out, both: S.both, round: S.round, dist: S.dist, sens: S.sens, light: S.light, th: S.th, seat: S.seat, always: S.stage === 0 && r.probe(false).i.led! > 0, dragging: !!drag };
    }
  });
}
