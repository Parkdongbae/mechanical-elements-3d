// ★ parts-dim 「저항 바꿔 밝기 견주기」 — 둘째 구역 북쪽 벽 앞 마당(겉모습: 큰 회로에서 가변 저항기가 천천히 돌며 밝기가 바뀜) + 전용 장면 체험.
// 과제 넷: 1 밝게 켜기 · 2 어둡게 켜기 · 3 다른 전압으로 같은 밝기 · 4 저항을 두 배로(짐작 뒤 회로로 확인). 셈은 sim.ts, 모형은 scene.ts, 글은 data.ts 의 E_DIM.
// 실패: 전압 모자람 · 병렬 · 저항 0(회로를 끊음) · 전류 20 mA 넘음(회로를 끊음) · 발광 다이오드 거꾸로 · 짐작 틀림.
// 부품을 바꾸면 스위치가 저절로 꺼진다. 가변 저항기 손잡이만 켠 채로 돌릴 수 있다. 회로를 끊는 때는 스위치 날이 닿기 전에 열려 전류가 한순간도 흐르지 않는다.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, type View, StationLab, light, el, B_COLOR, boxG, tagSheet } from '../common';
import { STATIONS, E_DIM as E, UI, fill } from '../data';
import { SLOTS, YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { type DimScene, Rig, buildDimScene, DESK, ORIGIN, rigTags } from './scene';
import { CELLS, FIXED, I_MAX, V_ON, type Setup, current, mA, ohms, pct, percent, verdict, voltsOf } from './sim';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { compileThen } from '../../../../shared/compileThen';

/** 마당 겉모습 + 전시대 */
export function buildDim(c: Ctx): Part {
  const t = STATIONS['parts-dim'];
  const s = SLOTS['parts-dim'];
  const M = c.M;
  const K = 2.3;
  const bz = -9.6;
  const top = 0.7;
  const put = (g: THREE.BufferGeometry, m: THREE.Material): void => {
    c.statics.add(new THREE.Mesh(g, m));
  };
  put(boxG(5.4, 0.1, 2.7, YARD_X, top - 0.05, bz), M.cream);
  put(boxG(5.0, top - 0.1, 2.3, YARD_X, (top - 0.1) / 2, bz), M.grey);
  put(boxG(5.02, 0.05, 0.02, YARD_X, top - 0.2, bz + 1.16), M.glowB);
  const show = new Rig(c, c.beads, 0.03);
  const at = new THREE.Matrix4().makeScale(K, K, K).setPosition(YARD_X, top, bz - 0.05);
  for (const g of [show.group, show.fixed]) {
    at.decompose(g.position, g.quaternion, g.scale);
    g.updateMatrix();
  }
  c.statics.add(show.fixed);
  c.kit.root.add(show.group);
  show.group.updateMatrixWorld(true);
  show.flow.frame = show.group.matrixWorld;
  show.knife.snap(true);
  for (const q of rigTags(0)) c.labels.add(q.text, new THREE.Vector3(...q.pos).applyMatrix4(at).toArray() as P3, { color: B_COLOR });
  const tg = tagSheet([{ text: E.yardTag, pos: [YARD_X, 3.72, -11.7], color: B_COLOR }], 0.2);
  tg.name = 'parts:yardTag';
  c.kit.root.add(tg);
  c.titles.add(t.title, [YARD_X, 3.36, -11.7], { color: B_COLOR });
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2 - 0.5, 1.4);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.4], [YARD_X, 1.3, bz], { intensity: 95, angle: 0.55, shadow: true });

  const scene = buildDimScene(c);
  const lab = dimLab(c, scene);
  c.kit.station({ id: s.id, title: t.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.7, bubbleY: 2.7, verb: UI.try, experience: lab, desc: t.desc });
  let frames = 0;
  let gone = false;
  let ph = 0;
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !lab.isOpen()) warm(c, scene, () => !gone && !lab.isOpen());
      if (lab.isOpen()) return;
      const d = Math.min(0.05, dt);
      ph += d * 0.7;
      const v = Math.round((0.5 - 0.5 * Math.cos(ph)) * 20) * 20;
      if (v !== show.set.varr) {
        show.set.varr = v;
        show.sync();
      }
      show.update(d);
    },
    dispose() {
      gone = true;
      lab.exit();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게). 첫 관 ../../spark/crank 와 같은 처리:
 * x.isolate 가 방과 방의 조명을 모두 숨긴 때와 같은 조명 상태를 한순간 만들어 엮기만 시키고 곧바로 되돌린다(화면에는 보이지 않는다).
 */
function warm(c: Ctx, scene: DimScene, alive: () => boolean): void {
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
      console.warn('[parts] warm', e);
    } finally {
      r.setRenderTarget(prev);
      rt.dispose();
      for (const [o, v] of saved.reverse()) o.visible = v;
    }
  };
  const draw = (): void => {
    if (!alive()) return;
    staged(() => {
      const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 60);
      cam.layers.mask = c.kit.camera.layers.mask;
      cam.position.set(ORIGIN.x, DESK + 1, ORIGIN.z + 4);
      cam.lookAt(ORIGIN.x, DESK, ORIGIN.z);
      cam.updateMatrixWorld();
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

type Stage = 0 | 1 | 2 | 3;
/** 밝기 목표(%) [쉬움, 보통] */
const BRIGHT = [50, 90];
const DIM = [5, 3];
/** 같은 밝기로 보는 전류 차이(적어 둔 전류에 대한 비율) — 10 mA 면 1 mA · 0.5 mA */
const SAME = [0.1, 0.05];
/** 적어 두는 밝기 */
type Note = { v: number; r: number; i: number };
const same = (i: number, to: number, k: number): boolean => Math.abs(i - to) <= to * SAME[k]! + 1e-6;
/** 다른 전압에서 같은 밝기를 만들 수 있는가(손잡이가 10 Ω 씩 움직여서 안 되는 밝기가 있다) */
function matchable(n: Note, k: number): boolean {
  for (const [cell, q] of CELLS.entries())
    if (q.v > V_ON && q.v !== n.v)
      for (let fixed = 0; fixed < FIXED.length; fixed++)
        for (let varr = 0; varr <= 1000; varr += 10) {
          const i = current({ cell, fixed, varr, rev: false });
          if (i > 0 && same(i, n.i, k)) return true;
        }
  return false;
}

function dimLab(c: Ctx, scene: DimScene): StationLab {
  const t = STATIONS['parts-dim'];
  const rig = scene.rig;
  const set = rig.set;
  const S = { stage: 0 as Stage, done: [false, false, false, false], cut: false, judged: false, steady: 0, note: null as Note | null, pick: -1, busy: false };
  let host: HTMLElement | null = null;
  let stagePick: { set(i: number): void; list: HTMLButtonElement[] } | null = null;
  let paints: (() => void)[] = [];
  let slider: { el: HTMLElement; set(v: number): void } | null = null;
  let hud: HTMLCanvasElement | null = null;
  let hudWrap: HTMLElement | null = null;
  let hudKey = '';
  const lv = (l: StationLab): number => (l.easy ? 0 : 1);

  const setVar = (v: number): void => {
    set.varr = Math.round(v / 10) * 10;
    slider?.set(set.varr);
    rig.sync();
  };
  const apply = (p: Partial<Setup>): void => {
    Object.assign(set, p);
    slider?.set(set.varr);
    rig.sync();
  };
  const go = (l: StationLab, i: Stage): void => {
    S.stage = i;
    Object.assign(S, { cut: false, judged: false, steady: 0, pick: -1, busy: false });
    S.note = i === 2 && l.easy ? { v: 3, r: 100, i: 10 } : null;
    rig.knife.snap(false);
    render(l);
    apply(i === 0 ? (l.easy ? { cell: 0, fixed: 1, varr: 0, rev: false } : { cell: 1, fixed: 2, varr: 0, rev: true }) : { cell: 1, fixed: 1, varr: 0, rev: false });
    l.setHow(E.how[i]![l.easy ? 0 : 1]);
    l.say('', '');
    l.setTip(l.demoing ? UI.demoOn : '');
    l.s.paint?.(l);
  };
  const finish = (l: StationLab, i: Stage): void => {
    if (!l.demoing) S.done[i] = true;
    if (S.done.every(Boolean)) l.setTip(`${E.resultTitle}. ${E.result}`);
    l.s.paint?.(l);
  };

  /** 회로를 끊어야 하면 끊고 까닭을 알린다. 켜 둘 수 있으면 true */
  const guard = (l: StationLab): boolean => {
    const v = verdict(set);
    if (v !== 'zero' && v !== 'over') return true;
    rig.knife.snap(false);
    S.cut = true;
    l.fail(v === 'zero' ? E.badZero : E.badOver, E.hintRes);
    return false;
  };
  const toggle = (l: StationLab): void => {
    S.cut = false;
    S.judged = false;
    S.steady = 0;
    if (rig.knife.want) {
      rig.knife.want = false;
      if (l.kind() !== 'ok') l.say('', '');
      return;
    }
    if (!guard(l)) return;
    rig.knife.want = true;
    const v = verdict(set);
    if (v === 'volt') l.fail(E.badVolt, E.hintVolt);
    else if (v === 'par') l.fail(E.badPar, E.hintVolt);
    else if (v === 'rev') l.fail(E.badRev, E.hintRev);
    else if (l.kind() === 'bad') l.say('', '');
  };
  /** 부품 바꾸기: 켜져 있었으면 스위치를 끄고 알린다 */
  const change = (l: StationLab, p: Partial<Setup>): void => {
    S.cut = false;
    S.judged = false;
    S.steady = 0;
    if (rig.knife.want) {
      rig.knife.want = false;
      l.info(E.autoOff);
    } else l.say('', '');
    apply(p);
  };
  const noteNow = (l: StationLab): void => {
    if (!rig.live) return l.info(E.hud.none);
    const n = { v: voltsOf(set), r: ohms(set), i: current(set) };
    if (!matchable(n, lv(l))) {
      S.judged = true; // 바로 뒤의 판단 글이 이 까닭을 덮지 않게
      return l.info(E.noteHard);
    }
    S.note = n;
    S.judged = false;
    S.steady = 0;
  };

  /** 켜진 채 잠깐 두었을 때의 판단(과제 1~3) */
  const judge = (l: StationLab): void => {
    const i = current(set);
    const p = percent(i);
    const k = lv(l);
    const say = (s: string): void => l.info(fill(s, { 밝기: pct(i), 전류: mA(S.note && S.stage === 2 ? S.note.i : i) }));
    if (S.stage === 0) {
      if (p >= BRIGHT[k]! - 1e-6) l.win(E.ok[0]!, undefined, [], () => finish(l, 0));
      else say(E.moreBright);
    } else if (S.stage === 1) {
      if (p <= DIM[k]! + 1e-6) l.win(E.ok[1]!, undefined, [], () => finish(l, 1));
      else say(E.moreDim);
    } else if (!S.note) say(E.needNote);
    else if (S.note.v === voltsOf(set)) say(E.sameCell);
    else if (!same(i, S.note.i, k)) say(E.notSame);
    else l.win(E.ok[2]!, E.why, E.whyBad, () => finish(l, 2));
  };

  /** 과제 4: 짐작을 고르면 100 Ω → 200 Ω 을 회로로 보여 준 뒤 알려 준다 */
  const guess = (l: StationLab, i: number): void => {
    if (S.busy) return;
    S.pick = i;
    S.busy = true;
    l.say('', '');
    apply({ cell: 1, fixed: 1, varr: 0, rev: false });
    rig.knife.want = true;
    for (let k = 1; k <= 10; k++) l.after(1.8 + k * 0.12, () => setVar(k * 10));
    l.after(4, () => {
      S.busy = false;
      if (i === 0) l.win(E.ok[3]!, undefined, [], () => finish(l, 3));
      else l.fail(E.wrong[i]!);
    });
  };

  // ── 조작 칸 ──
  const render = (l: StationLab): void => {
    if (!host) return;
    host.innerHTML = '';
    paints = [];
    slider = null;
    const st = S.stage;
    host.appendChild(el('div', 'pt-goal', fill(E.goalOf[st]!, { 수: st === 0 ? BRIGHT[lv(l)]! : DIM[lv(l)]! })));
    if (st === 3) {
      const p = l.pick(host, E.ask, E.answers, 'ans', (i) => guess(l, i));
      p.list.forEach((b) => (b.style.flexBasis = '100%'));
      paints.push(() => {
        p.set(S.pick);
        p.list.forEach((b) => (b.disabled = S.busy));
      });
      return;
    }
    const cells = l.pick(host, E.cells, E.cellOpts, 'cell', (i) => i !== set.cell && change(l, { cell: i }));
    cells.list.forEach((b) => (b.style.flexBasis = '44%'));
    const fixed = l.pick(host, E.fixed, E.fixedOpts, 'fix', (i) => i !== set.fixed && change(l, { fixed: i }));
    slider = l.x!.panel.slider({
      label: E.varr,
      min: 0,
      max: 1000,
      step: 10,
      value: set.varr,
      ends: E.ends,
      format: (n: number) => `${n.toLocaleString('en-US')} Ω`,
      onInput: (n: number) => {
        l.touch();
        setVar(n);
        S.judged = false;
        S.steady = 0;
        S.cut = false;
        if (rig.knife.want) guard(l);
        else if (l.kind() === 'bad') l.say('', '');
        l.s.paint?.(l);
      }
    });
    host.appendChild(slider.el);
    const sw = l.btn('', 'sw', () => toggle(l));
    l.row(host, sw, l.btn(E.flip, 'flip', () => change(l, { rev: !set.rev })));
    paints.push(() => {
      cells.set(set.cell);
      fixed.set(set.fixed);
      sw.textContent = rig.knife.want ? UI.swOff : UI.swOn;
      sw.classList.toggle('pt-on', rig.knife.want);
      const safe = rig.knife.want && set.varr === 0 && verdict(set) === 'lit';
      if (!l.demoing && !S.done.every(Boolean)) l.setTip(safe ? E.safe : '');
    });
    if (st === 2) {
      const p = el('p', 'mk-exp-note');
      host.appendChild(p);
      l.row(host, l.btn(E.note, 'note', () => noteNow(l)));
      paints.push(() => (p.textContent = S.note ? fill(E.noted, { 전압: S.note.v, 저항: S.note.r, 전류: mA(S.note.i) }) : E.notedNone));
    }
  };

  // ── 위쪽 계기 ──
  const drawHud = (): void => {
    if (!hud) return;
    const i = rig.live ? current(set) : 0;
    const key = [i.toFixed(3), S.cut, rig.knife.want, set.cell, set.fixed, set.varr].join();
    if (key === hudKey) return;
    hudKey = key;
    const g = hud.getContext('2d')!;
    const W = hud.width;
    g.clearRect(0, 0, W, hud.height);
    g.textBaseline = 'middle';
    const text = (s: string, x: number, y: number, fs: number, color: string, align: CanvasTextAlign = 'left'): void => {
      g.font = `800 ${fs}px ${FONT}`;
      g.fillStyle = color;
      g.textAlign = align;
      g.fillText(s, x, y);
    };
    text(E.hud.cur, 22, 36, 32, '#cfe6d4');
    text(rig.live ? mA(i) : '0 mA', 100, 36, 42, '#ffe08a');
    text(E.hud.max, W - 22, 36, 28, '#ffb49a', 'right');
    text(E.hud.bright, 22, 92, 32, '#cfe6d4');
    const x0 = 110;
    const x1 = W - 140;
    g.fillStyle = 'rgba(255,255,255,.14)';
    roundRect(g, x0, 74, x1 - x0, 36, 18);
    g.fill();
    const w = (x1 - x0) * Math.min(1, i / I_MAX);
    if (w > 1) {
      g.save();
      roundRect(g, x0, 74, x1 - x0, 36, 18);
      g.clip();
      g.fillStyle = '#ff6a4a';
      g.fillRect(x0, 74, w, 36);
      g.restore();
    }
    text(`${pct(i)} %`, W - 22, 92, 36, '#ffe08a', 'right');
    const line = rig.live ? fill(E.hud.eq, { 전압: voltsOf(set) - V_ON, 전류: mA(i), 저항: ohms(set).toLocaleString('en-US') }) : S.cut ? E.hud.cut : rig.knife.want ? E.hud.none : E.hud.off;
    text(line, W / 2, 146, 32, S.cut ? '#ffb49a' : '#fbf8ee', 'center');
  };

  const viewOf = (): View => {
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.55 : 1.3;
    // 폰에서는 전류·밝기 판이 위를 가리므로 회로를 조금 아래로 내려 보인다
    const ty = DESK + (asp < 0.7 ? 0.66 : 0.44);
    return { pos: [ORIGIN.x, ty + 1.0 * k, ORIGIN.z + 2.45 * k], target: [ORIGIN.x, ty, ORIGIN.z] };
  };
  return new StationLab(c, {
    t,
    color: B_COLOR,
    get view(): View {
      return viewOf();
    },
    orbit: [1.1, 5.5],
    how: [E.how[0]![0], E.how[0]![1]],
    notes: ['exp', 'simple', E.ignore],
    isolate: scene.group,
    opened(_l, x) {
      const phone = window.innerWidth < 700;
      hudWrap = el('div');
      Object.assign(hudWrap.style, {
        position: 'absolute',
        left: phone ? '50%' : 'max(290px, calc(50% - 190px))',
        top: phone ? '118px' : '12px',
        transform: 'translateX(-50%)',
        width: 'min(520px, 94vw)',
        padding: '6px 8px',
        borderRadius: '12px',
        background: 'rgba(15,32,22,.92)',
        border: `1px solid ${css(B_COLOR)}`,
        pointerEvents: 'none'
      });
      hud = el('canvas');
      hud.width = 1040;
      hud.height = 176;
      Object.assign(hud.style, { width: '100%', display: 'block' });
      hudWrap.appendChild(hud);
      x.layer.appendChild(hudWrap);
      hudKey = '';
    },
    closed() {
      hudWrap?.remove();
      hudWrap = hud = null;
      host = null;
      slider = null;
      stagePick = null;
      paints = [];
    },
    ui(l, h) {
      stagePick = l.pick(h, '', E.stages, 'stage', (i) => go(l, i as Stage));
      stagePick.list.forEach((b) => (b.style.flexBasis = '44%'));
      host = el('div');
      h.appendChild(host);
    },
    paint() {
      stagePick?.set(S.stage);
      stagePick?.list.forEach((b, i) => (b.textContent = S.done[i] ? `${E.stages[i]} · ${E.stageDone}` : E.stages[i]!));
      for (const f of paints) f();
    },
    reset(l) {
      S.done = [false, false, false, false];
      go(l, 0);
    },
    demo(l) {
      const hard = !l.easy;
      if (hard) l.after(0.7, () => change(l, { rev: false }));
      l.after(1.4, () => change(l, { cell: hard ? 2 : 1 }));
      if (hard) l.after(2.2, () => change(l, { fixed: 1, varr: 30 }));
      l.after(3.2, () => toggle(l));
      l.after(8, () => go(l, 1));
      l.after(9, () => change(l, { fixed: 4 }));
      l.after(10, () => toggle(l));
      if (hard) for (let k = 1; k <= 20; k++) l.after(11 + k * 0.1, () => setVar(k * 40));
      l.after(17, () => l.demoEnd());
    },
    tick(l, dt) {
      rig.update(dt);
      if (S.stage < 3 && rig.live && !S.judged) {
        S.steady += dt;
        if (S.steady > 0.6) {
          S.judged = true;
          judge(l);
        }
      }
      drawHud();
    },
    idle() {
      rig.knife.snap(false);
    },
    state: () => ({ stage: S.stage, done: S.done.map(Number).join(''), ...set, on: rig.knife.want, lit: rig.live, i: rig.live ? +current(set).toFixed(2) : 0, cut: S.cut, note: S.note?.i ?? null, busy: S.busy, beads: rig.flow.running })
  });
}
