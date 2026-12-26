// ★ semi-diode 「한쪽으로만 흘러요」 — 셋째 구역 북쪽 벽 앞 마당(겉모습: 큰 교류 회로에 다이오드가 끼워져 출력이 위쪽만 남음) + 전용 장면 체험.
// 1 전지로 발광 다이오드 켜기(뒤집기 · 저항기) · 2 교류를 한 방향으로(다이오드 자리: 전선 · 끼우기 · 뒤집기) · 덤 다이오드 넷(판정 없음).
// 셈은 sim.ts, 모형은 scene.ts, 글은 data.ts 의 E_DIO.
// 실패: 발광 다이오드 거꾸로 · 저항기 없음(회로를 끊음 — 날이 닿기 전에 열려 전류가 한순간도 흐르지 않는다) · 다이오드 거꾸로 · 전선만.
// 부품을 바꾸면 스위치가 저절로 꺼진다.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, type View, StationLab, light, el, C_COLOR, boxG, mergeGeos, tagSheet } from '../common';
import { STATIONS, E_DIO as E, UI } from '../data';
import { SLOTS, YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { type DiodeScene, RigB, buildDiodeScene, DESK, ORIGIN } from './scene';
import { HZ, I_MAX, type Seat, type SetA, V_AC, currentA, verdict } from './sim';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { compileThen } from '../../../../shared/compileThen';

/** 마당 겉모습 + 전시대 */
export function buildDiode(c: Ctx): Part {
  const t = STATIONS['semi-diode'];
  const s = SLOTS['semi-diode'];
  const M = c.M;
  const K = 2.3;
  const bz = -9.6;
  const top = 0.7;
  const put = (g: THREE.BufferGeometry, m: THREE.Material): void => {
    c.statics.add(new THREE.Mesh(g, m));
  };
  put(boxG(5.4, 0.1, 3.0, YARD_X, top - 0.05, bz - 0.1), M.plinthTop);
  put(boxG(5.0, top - 0.1, 2.6, YARD_X, (top - 0.1) / 2, bz - 0.1), M.plinth);
  put(mergeGeos([boxG(5.02, 0.05, 0.02, YARD_X, top - 0.2, bz + 1.205)]), M.glowC);
  const show = new RigB(c, c.beads, 0.03);
  const at = new THREE.Matrix4().makeScale(K, K, K).setPosition(YARD_X, top, bz);
  for (const g of [show.group, show.fixed]) {
    at.decompose(g.position, g.quaternion, g.scale);
    g.updateMatrix();
  }
  c.statics.add(show.fixed);
  c.kit.root.add(show.group);
  show.group.updateMatrixWorld(true);
  show.flow.frame = show.group.matrixWorld;
  show.knife.snap(true);
  for (const q of show.tags()) c.labels.add(q.text, new THREE.Vector3(...q.pos).applyMatrix4(at).toArray() as P3, { color: C_COLOR });
  const tg = tagSheet([{ text: E.stand, pos: [YARD_X, 3.5, -11.7], color: C_COLOR }], 0.16);
  tg.name = 'semi:yardTag';
  c.kit.root.add(tg);
  c.titles.add(t.title, [YARD_X, top - 0.34, bz + 1.215], { color: C_COLOR });
  c.kit.collider.addBox(YARD_X, bz - 0.1, YARD_W / 2 - 0.5, 1.6);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.4], [YARD_X, 1.3, bz], { intensity: 95, angle: 0.55, shadow: true });

  const scene = buildDiodeScene(c);
  const lab = diodeLab(c, scene);
  c.kit.station({ id: s.id, title: t.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.7, bubbleY: 2.7, verb: UI.try, experience: lab, desc: t.desc });
  let frames = 0;
  let gone = false;
  let ph = 0;
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !lab.isOpen()) warm(c, scene, () => !gone && !lab.isOpen());
      if (lab.isOpen()) return;
      const d = Math.min(0.05, dt);
      ph = (ph + d * HZ) % 1;
      show.update(d, V_AC * Math.sin(ph * Math.PI * 2));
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
function warm(c: Ctx, scene: DiodeScene, alive: () => boolean): void {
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
      console.warn('[semi] warm', e);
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

type Stage = 0 | 1 | 2;

function diodeLab(c: Ctx, scene: DiodeScene): StationLab {
  const t = STATIONS['semi-diode'];
  const { a, b, c3 } = scene;
  const S = { stage: 0 as Stage, done: [false, false], cut: false, judged: false, steady: 0, ph: 0 };
  let host: HTMLElement | null = null;
  let stagePick: { set(i: number): void; list: HTMLButtonElement[] } | null = null;
  let paints: (() => void)[] = [];
  let hud: HTMLCanvasElement | null = null;
  let hudWrap: HTMLElement | null = null;
  let hudKey = '';
  const knife = (): RigB['knife'] => [a, b, c3][S.stage]!.knife;

  const go = (l: StationLab, i: Stage): void => {
    Object.assign(S, { stage: i, cut: false, judged: false, steady: 0, ph: 0 });
    for (const r of [a, b, c3]) r.knife.snap(false);
    if (i === 0) Object.assign(a.set, { rev: true, res: l.easy });
    b.seat = l.easy ? 0 : 2;
    a.sync();
    b.sync();
    b.scope.clear();
    c3.scope.clear();
    scene.show(i);
    if (hudWrap) hudWrap.style.display = i ? 'none' : '';
    l.wipe();
    l.setHow(E.how[i]![l.easy ? 0 : 1]!);
    render(l);
    l.s.paint?.(l);
  };
  const finish = (l: StationLab, i: number): void => {
    if (!l.demoing) S.done[i] = true;
    l.s.paint?.(l);
  };
  const toggle = (l: StationLab): void => {
    Object.assign(S, { cut: false, judged: false, steady: 0 });
    const k = knife();
    if (l.asking()) l.wipe();
    if (k.want) {
      k.want = false;
      if (l.kind() !== 'ok') l.wipe();
      return;
    }
    if (S.stage === 0) {
      const v = verdict(a.set);
      if (v === 'over') {
        k.snap(false);
        S.cut = true;
        return l.fail(E.badRes, E.hintRes);
      }
      k.want = true;
      if (v === 'rev') return l.fail(E.badRev, E.hintRev);
      if (l.kind() === 'bad') l.wipe();
      return;
    }
    k.want = true;
    l.wipe();
    if (S.stage === 1) l.info(E.watch);
  };
  /** 부품 바꾸기: 켜져 있었으면 스위치를 끄고 알린다 */
  const change = (l: StationLab, p: Partial<SetA>, seat?: Seat): void => {
    Object.assign(S, { cut: false, judged: false, steady: 0 });
    const k = knife();
    l.wipe();
    if (k.want) {
      k.want = false;
      l.info(E.autoOff);
    }
    if (seat !== undefined) {
      b.seat = seat;
      b.sync();
    } else {
      Object.assign(a.set, p);
      a.sync();
    }
  };
  const judge = (l: StationLab): void => {
    if (S.stage === 0) l.win(E.ok1, undefined, [], () => finish(l, 0));
    else if (S.stage === 2) l.info(E.bonus);
    else if (b.seat === 1) l.win(E.ok2, E.why, E.whyBad, () => finish(l, 1));
    else if (b.seat === 2) l.fail(E.badDown, E.hintDown);
    else l.fail(E.badWire, E.hintWire);
  };

  const render = (l: StationLab): void => {
    if (!host) return;
    host.innerHTML = '';
    paints = [];
    host.appendChild(el('div', 'se-goal', E.goals[S.stage]!));
    const sw = l.btn('', 'sw', () => toggle(l));
    if (S.stage === 0) {
      const flip = l.btn(E.flip, 'flip', () => change(l, { rev: !a.set.rev }));
      const res = l.btn('', 'res', () => change(l, { res: !a.set.res }));
      l.row(host, flip, res);
      paints.push(() => (res.textContent = a.set.res ? E.resOut : E.resIn));
    } else if (S.stage === 1) {
      const p = l.pick(host, E.seat, E.seats, 'seat', (i) => i !== b.seat && change(l, {}, i as Seat));
      paints.push(() => p.set(b.seat));
    }
    l.row(host, sw);
    paints.push(() => {
      const on = knife().want;
      sw.textContent = on ? UI.swOff : UI.swOn;
      sw.classList.toggle('se-on', on);
    });
  };

  const drawHud = (): void => {
    if (!hud || S.stage) return;
    const i = a.live ? currentA(a.set) : 0;
    const key = [i, S.cut, a.knife.want].join();
    if (key === hudKey) return;
    hudKey = key;
    const g = hud.getContext('2d')!;
    const W = hud.width;
    g.clearRect(0, 0, W, hud.height);
    g.textBaseline = 'middle';
    const put = (s: string, x: number, y: number, fs: number, color: string, align: CanvasTextAlign = 'left'): void => {
      g.font = `800 ${fs}px ${FONT}`;
      g.fillStyle = color;
      g.textAlign = align;
      g.fillText(s, x, y);
    };
    put(E.panel.cur, 22, 38, 32, '#c4dcea');
    put(`${i} mA`, 100, 38, 42, '#ffe08a');
    put(a.live ? E.panel.lit : S.cut ? E.panel.cut : a.knife.want ? E.panel.none : E.panel.off, W - 22, 38, 32, S.cut ? '#ffb49a' : '#fbfcfe', 'right');
    put(E.panel.bright, 22, 96, 32, '#c4dcea');
    const x0 = 110;
    const x1 = W - 140;
    g.fillStyle = 'rgba(255,255,255,.14)';
    roundRect(g, x0, 78, x1 - x0, 36, 18);
    g.fill();
    const w = ((x1 - x0) * i) / I_MAX;
    if (w > 1) {
      g.save();
      roundRect(g, x0, 78, x1 - x0, 36, 18);
      g.clip();
      g.fillStyle = '#ff6a4a';
      g.fillRect(x0, 78, w, 36);
      g.restore();
    }
    put(`${(i / I_MAX) * 100} %`, W - 22, 96, 36, '#ffe08a', 'right');
  };

  const viewOf = (): View => {
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.55 : 1.3;
    const ty = DESK + (asp < 0.7 ? 0.6 : 0.4);
    return { pos: [ORIGIN.x, ty + 1.05 * k, ORIGIN.z + 2.5 * k], target: [ORIGIN.x, ty, ORIGIN.z] };
  };
  return new StationLab(c, {
    t,
    color: C_COLOR,
    get view(): View {
      return viewOf();
    },
    orbit: [1.1, 5.5],
    how: [E.how[0]![0]!, E.how[0]![1]!],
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
        width: 'min(500px, 94vw)',
        padding: '6px 8px',
        borderRadius: '12px',
        background: 'rgba(12,30,40,.92)',
        border: `1px solid ${css(C_COLOR)}`,
        pointerEvents: 'none'
      });
      hud = el('canvas');
      hud.width = 1000;
      hud.height = 128;
      Object.assign(hud.style, { width: '100%', display: 'block' });
      hudWrap.appendChild(hud);
      x.layer.appendChild(hudWrap);
      hudKey = '';
    },
    closed() {
      hudWrap?.remove();
      hudWrap = hud = null;
      host = null;
      stagePick = null;
      paints = [];
    },
    ui(l, h) {
      stagePick = l.pick(h, '', E.stages, 'stage', (i) => go(l, i as Stage));
      host = el('div');
      h.appendChild(host);
    },
    paint() {
      stagePick?.set(S.stage);
      stagePick?.list.forEach((q, i) => (q.textContent = S.done[i] ? `${E.stages[i]} · ${UI.done}` : E.stages[i]!));
      for (const f of paints) f();
    },
    reset(l) {
      S.done = [false, false];
      go(l, 0);
    },
    demo(l) {
      l.after(1, () => change(l, { rev: false }));
      if (!l.easy) l.after(2, () => change(l, { res: true }));
      l.after(3, () => toggle(l));
      l.after(7.5, () => go(l, 1));
      l.after(8.5, () => change(l, {}, 1));
      l.after(9.5, () => toggle(l));
      l.after(15.5, () => l.demoEnd());
    },
    tick(l, dt) {
      S.ph = (S.ph + dt * HZ) % 1;
      const v = V_AC * Math.sin(S.ph * Math.PI * 2);
      if (S.stage === 0) a.update(dt);
      else if (S.stage === 1) b.update(dt, v);
      else c3.update(dt, v);
      // 다른 단계의 알갱이가 남지 않게
      if (S.stage !== 0) a.flow.run(dt, 0);
      if (S.stage !== 1) b.flow.run(dt, 0);
      if (S.stage !== 2) for (const f of c3.flows) f.run(dt, 0);
      const on = S.stage === 0 ? a.live : knife().closed;
      if (on && !S.judged) {
        S.steady += dt;
        if (S.steady > (S.stage ? 2.2 : 0.6)) {
          S.judged = true;
          judge(l);
        }
      }
      drawHud();
    },
    idle() {
      for (const r of [a, b, c3]) r.knife.snap(false);
    },
    state: () => ({
      stage: S.stage,
      done: S.done.map(Number).join(''),
      ...a.set,
      seat: b.seat,
      on: knife().want,
      closed: knife().closed,
      lit: S.stage === 0 && a.live,
      i: S.stage === 0 && a.live ? currentA(a.set) : 0,
      out: S.stage === 1 ? b.out : S.stage === 2 ? c3.out : 0,
      cut: S.cut,
      beads: a.flow.running || b.flow.running || c3.flows.some((f) => f.running)
    })
  });
}
