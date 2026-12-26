// ★ spark-crank 「손으로 돌려 불 켜기」 — 셋째 구역 북쪽 벽 앞 마당(겉모습: 큰 모형이 천천히 돌며 전구를 켬) + 전용 장면 체험.
// 과제 셋(창 위 고르기): 1 불 켜기(발광 다이오드 3초) · 2 방향 찾기(전구와 견줌) · 3 전지 잇기(저절로 돎). 셈은 sim.ts(R-01), 모형은 scene.ts, 글은 data.ts 의 E_CRANK.
// 실패: 너무 천천히 · 방향 반대 · 도선 뗌 · 돌리다 멈춤(전지 방향 바꿈은 실패 아님). 첫 실패는 까닭 한 줄과 「무엇을 바꿔 볼까요?」, 두 번째부터 힌트를 바로 보여 준다.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, type View, StationLab, light, el, ease, C_COLOR, boxG, tagSheet } from '../common';
import { STATIONS, E_CRANK as E, UI, fill } from '../data';
import { SLOTS, YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { type CrankScene, Rig, buildCrankScene, DESK, ORIGIN } from './scene';
import { BULB_SEEN, MAX_RPS, V_LED, bulbGlow, ledGlow, motorRps, volts } from './sim';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { compileThen } from '../../../../shared/compileThen';

/** 마당 겉모습 + 전시대 */
export function buildCrank(c: Ctx): Part {
  const t = STATIONS['spark-crank'];
  const s = SLOTS['spark-crank'];
  const M = c.M;
  const K = 2.3;
  const bz = -9.5;
  const top = 0.8;
  const put = (g: THREE.BufferGeometry, m: THREE.Material): void => {
    c.statics.add(new THREE.Mesh(g, m));
  };
  // 긴 작업대
  put(boxG(5.4, 0.1, 1.9, YARD_X, top - 0.05, bz), M.wood);
  for (const dx of [-2.5, 0, 2.5]) for (const dz of [-0.8, 0.8]) put(boxG(0.14, top - 0.1, 0.14, YARD_X + dx, (top - 0.1) / 2, bz + dz), M.woodDark);
  put(boxG(5.1, 0.08, 0.08, YARD_X, 0.25, bz), M.woodDark);
  const show = new Rig(c, c.beads, 0.032);
  const at = new THREE.Matrix4().makeScale(K, K, K).setPosition(YARD_X - 0.35, top, bz + 0.15);
  for (const g of [show.group, show.fixed]) {
    at.decompose(g.position, g.quaternion, g.scale);
    g.updateMatrix();
  }
  c.statics.add(show.fixed);
  c.kit.root.add(show.group);
  show.group.updateMatrixWorld(true);
  show.setLoad('bulb');
  // 알갱이 자리를 마당 모형 좌표로
  show.flow.frame = show.group.matrixWorld;
  const tg = tagSheet([{ text: E.yardTag, pos: [YARD_X, 3.35, -11.7], color: C_COLOR }], 0.2);
  tg.name = 'spark:yardTag';
  c.kit.root.add(tg);
  c.labels.add(t.part!, [YARD_X, 3.02, -11.7], { color: C_COLOR });
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2 - 0.4, 1.1);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.4], [YARD_X - 0.3, 1.3, bz], { intensity: 95, angle: 0.55, shadow: true });

  const scene = buildCrankScene(c);
  const lab = crankLab(c, scene);
  c.kit.station({ id: s.id, title: t.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.7, bubbleY: 2.7, verb: UI.try, experience: lab, desc: t.desc });
  let frames = 0;
  let gone = false;
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !lab.isOpen()) warm(c, scene, () => !gone && !lab.isOpen());
      if (lab.isOpen()) return;
      const d = Math.min(0.05, dt);
      show.angle += d * 1.9 * Math.PI;
      show.bulb = 0.75;
      show.flow.speed = 0.24;
      show.update(d);
    },
    dispose() {
      gone = true;
      lab.exit();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게). 본보기 관(철과 콘크리트의 관 beam/)과 같은 처리:
 * x.isolate 가 방과 방의 조명을 모두 숨긴 때와 같은 조명 상태를 한순간 만들어 엮기만 시키고 곧바로 되돌린다(화면에는 보이지 않는다).
 */
function warm(c: Ctx, scene: CrankScene, alive: () => boolean): void {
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
      console.warn('[spark] warm', e);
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

function crankLab(c: Ctx, scene: CrankScene): StationLab {
  const t = STATIONS['spark-crank'];
  const rig = scene.rig;
  const S = {
    stage: 0 as Stage,
    done: [false, false, false],
    /** 한결같은 빠르기(미끄럼 막대) */
    set: 0,
    /** 손잡이 판으로 돌린 빠르기(부호 = 방향) */
    pad: 0,
    padOn: false,
    dir: 1,
    rps: 0,
    load: 0,
    joined: true,
    volt: 1,
    linked: false,
    bdir: 1,
    hold: 0,
    steady: 0,
    wasLit: false,
    ledRev: false,
    bulbRev: false,
    spun: 0,
    flash: 0
  };
  let host: HTMLElement | null = null;
  let stagePick: { set(i: number): void; list: HTMLButtonElement[] } | null = null;
  let paints: (() => void)[] = [];
  let slider: { el: HTMLElement; set(v: number): void } | null = null;
  let hud: HTMLCanvasElement | null = null;
  let hudWrap: HTMLElement | null = null;
  let hudKey = '';
  let pad: HTMLCanvasElement | null = null;

  const v = (): number => (S.stage === 2 ? (S.linked && S.joined ? (S.volt ? 3 : 1.5) : 0) : volts(S.rps));
  const loadOf = (): 'led' | 'bulb' | 'battery' => (S.stage === 2 ? 'battery' : S.stage === 1 && S.load === 1 ? 'bulb' : 'led');
  const setSlider = (n: number): void => {
    S.set = n;
    slider?.set(n);
  };
  const go = (l: StationLab, i: Stage): void => {
    S.stage = i;
    Object.assign(S, { set: 0, pad: 0, padOn: false, dir: 1, load: 0, joined: !(i === 2 && !l.easy), linked: false, bdir: 1, volt: 1, hold: 0, steady: 0, wasLit: false, ledRev: false, bulbRev: false, spun: 0 });
    rig.setLoad(loadOf());
    rig.cells(2);
    l.setHow(E.how[i]![l.easy ? 0 : 1]);
    l.say('', '');
    l.setTip(l.demoing ? UI.demoOn : '');
    render(l);
  };
  const finish = (l: StationLab, i: Stage): void => {
    if (!l.demoing) S.done[i] = true;
    if (S.done.every(Boolean)) l.setTip(`${E.resultTitle}. ${E.result}`);
    l.s.paint?.(l);
  };

  // ── 손잡이 판 ──
  const drawPad = (): void => {
    const cv = pad;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    const W = cv.width;
    g.clearRect(0, 0, W, W);
    const m = W / 2;
    g.fillStyle = 'rgba(216,138,42,.18)';
    g.strokeStyle = '#d88a2a';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(m, m, m - 8, 0, 7);
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(216,138,42,.6)';
    g.lineWidth = 4;
    g.setLineDash([10, 12]);
    g.beginPath();
    g.arc(m, m, m * 0.64, 0, 7);
    g.stroke();
    g.setLineDash([]);
    const a = rig.angle - Math.PI / 2;
    const x = m + Math.cos(a) * m * 0.64;
    const y = m + Math.sin(a) * m * 0.64;
    g.strokeStyle = '#b98a4a';
    g.lineWidth = 14;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(m, m);
    g.lineTo(x, y);
    g.stroke();
    g.fillStyle = '#6a4526';
    g.beginPath();
    g.arc(x, y, m * 0.19, 0, 7);
    g.fill();
    g.strokeStyle = '#f2c230';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#b98a4a';
    g.beginPath();
    g.arc(m, m, 12, 0, 7);
    g.fill();
  };
  const makePad = (l: StationLab, at: HTMLElement): void => {
    const cv = el('canvas', 'sk-pad');
    cv.width = cv.height = 260;
    const px = window.innerWidth < 760 ? 112 : 138;
    cv.style.width = cv.style.height = `${px}px`;
    cv.dataset.k = 'pad';
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', E.pad);
    let last = 0;
    let lastT = 0;
    const ang = (e: PointerEvent): number => {
      const b = cv.getBoundingClientRect();
      return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2);
    };
    cv.addEventListener('pointerdown', (e) => {
      l.touch();
      cv.setPointerCapture(e.pointerId);
      S.padOn = true;
      setSlider(0);
      last = ang(e);
      lastT = performance.now();
      e.preventDefault();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!S.padOn) return;
      const a = ang(e);
      const now = performance.now();
      let d = a - last;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      const dt = Math.max(0.004, (now - lastT) / 1000);
      last = a;
      lastT = now;
      // 움직임 알림이 몰려 와도 평균이 낮아지지 않게, 자르기는 고르게 한 뒤에 한다
      const w = d / dt / (Math.PI * 2);
      S.pad = Math.max(-MAX_RPS, Math.min(MAX_RPS, S.pad + (w - S.pad) * Math.min(1, dt * 9)));
      if (Math.abs(S.pad) > 0.15 && Math.sign(S.pad) !== S.dir) {
        S.dir = Math.sign(S.pad);
        l.s.paint?.(l);
      }
    });
    const up = (): void => {
      S.padOn = false;
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    at.appendChild(cv);
    at.appendChild(el('p', 'mk-exp-note', E.pad));
    pad = cv;
    drawPad();
  };

  // ── 조작 칸 ──
  const render = (l: StationLab): void => {
    if (!host) return;
    host.innerHTML = '';
    paints = [];
    slider = null;
    pad = null;
    host.appendChild(el('div', 'sk-goal', E.goals[S.stage]));
    const wire = l.btn('', 'wire', () => {
      S.joined = !S.joined;
      S.steady = 0;
      if (S.stage === 2 && S.linked) judgeMotor(l);
    });
    paints.push(() => (wire.textContent = S.joined ? UI.wireOff : UI.wireOn));
    if (S.stage < 2) {
      if (S.stage === 1) {
        const p = l.pick(host, E.load, E.loads, 'load', (i) => {
          S.load = i;
          S.steady = 0;
          rig.setLoad(loadOf());
        });
        paints.push(() => p.set(S.load));
      }
      slider = l.x!.panel.slider({
        label: E.speed,
        min: 0,
        max: MAX_RPS,
        step: 0.1,
        value: 0,
        ends: E.speedEnds,
        format: (n: number) => fill(E.perSec, { 수: n.toFixed(1) }),
        onInput: (n: number) => {
          l.touch();
          S.set = n;
          S.pad = 0;
          S.steady = 0;
        }
      });
      host.appendChild(slider.el);
      const d = l.pick(host, E.dir, E.dirs, 'dir', (i) => {
        S.dir = i === 0 ? 1 : -1;
        S.pad = 0;
        S.steady = 0;
      });
      paints.push(() => d.set(S.dir > 0 ? 0 : 1));
      makePad(l, host);
      l.row(host, wire);
    } else {
      const p = l.pick(host, E.volts, E.voltOpts, 'volt', (i) => {
        S.volt = i;
        rig.cells(i ? 2 : 1);
      });
      paints.push(() => p.set(S.volt));
      const b = l.btn('', 'link', () => {
        S.linked = !S.linked;
        S.spun = 0;
        judgeMotor(l);
      });
      paints.push(() => {
        b.textContent = S.linked ? E.disconnect : E.connect;
        b.classList.toggle('sk-on', S.linked);
      });
      l.row(host, b, l.btn(E.flip, 'flip', () => {
        S.bdir = -S.bdir;
        if (S.linked && S.joined) l.info(E.flipped);
      }));
      l.row(host, wire);
    }
  };
  const judgeMotor = (l: StationLab): void => {
    if (S.linked && !S.joined) l.fail(E.badWireMotor, E.hintWire);
    else if (!S.linked) l.say('', '');
  };
  const flash = (): void => {
    S.flash = 1.6;
  };

  /** 돌리는 동안의 판단(과제 1·2) */
  const judge = (l: StationLab, dt: number): void => {
    const rps = Math.abs(S.rps);
    const target = Math.max(Math.abs(S.pad), S.set);
    const V = v();
    const cur = S.joined;
    if (rps < 0.12 && target < 0.1) {
      S.steady = 0;
      if (S.wasLit && !S.done[S.stage] && l.kind() !== 'ok') l.fail(E.badStop, E.hintStop);
      S.wasLit = false;
      S.hold = 0;
      return;
    }
    // 빠르기가 자리 잡은 뒤에 판단한다
    if (S.padOn || Math.abs(rps - S.set) < 0.12) S.steady += dt;
    if (S.stage === 0) {
      const lit = cur && ledGlow(V, S.dir) > 0.02;
      if (lit) {
        S.wasLit = true;
        S.hold += dt;
        if (S.hold >= 3) {
          if (l.kind() !== 'ok') {
            l.win(E.ok[0]!);
            finish(l, 0);
          }
        } else if (l.kind() !== 'ok') l.info(E.holding);
        return;
      }
      S.hold = 0;
      if (S.steady < 1.5) return;
      if (!cur) l.fail(E.badWire, E.hintWire);
      else if (S.dir < 0) l.fail(E.badRev, E.hintRev, flash);
      else l.fail(E.badSlow, E.hintSlow, flash);
      return;
    }
    if (S.steady < 1.2) return;
    if (!cur) return l.fail(E.badWire, E.hintWire);
    if (S.load === 1) {
      if (bulbGlow(V) < BULB_SEEN) return l.fail(E.badBulbSlow, E.hintSlow, flash);
      if (S.dir > 0) {
        if (l.kind() !== 'ok') l.info(E.bulbOnFwd);
        return;
      }
      S.bulbRev = true;
      if (!S.ledRev) {
        if (l.kind() !== 'ok') l.info(E.bulbOnRev);
        return;
      }
    } else {
      if (V <= V_LED) return l.fail(E.badSlow, E.hintSlow, flash);
      if (S.dir > 0) {
        if (l.kind() !== 'ok') l.info(E.ledOnFwd);
        return;
      }
      S.ledRev = true;
      if (!S.bulbRev) {
        if (l.kind() !== 'ok') l.info(E.ledOffNow);
        return;
      }
    }
    if (l.kind() !== 'ok') {
      l.win(E.ok[1]!);
      finish(l, 1);
    }
  };

  // ── 위쪽 계기 ──
  const drawHud = (l: StationLab): void => {
    if (!hud) return;
    const V = v();
    const dir = S.rps > 0.05 ? 1 : S.rps < -0.05 ? -1 : 0;
    const key = [V.toFixed(2), S.rps.toFixed(1), dir, S.stage, l.easy, S.flash > 0 ? Math.floor(S.flash * 5) % 2 : 0].join();
    if (key === hudKey) return;
    hudKey = key;
    const g = hud.getContext('2d')!;
    const W = hud.width;
    const H = hud.height;
    g.clearRect(0, 0, W, H);
    g.textBaseline = 'middle';
    const text = (s: string, x: number, y: number, fs: number, color: string, align: CanvasTextAlign = 'left'): void => {
      g.font = `800 ${fs}px ${FONT}`;
      g.fillStyle = color;
      g.textAlign = align;
      g.fillText(s, x, y);
    };
    text(S.stage === 2 ? E.hud.motor : E.hud.gen, 20, 32, 30, '#ffd98a');
    text(`${dir > 0 ? '↻ ' : dir < 0 ? '↺ ' : ''}${dir > 0 ? E.hud.cw : dir < 0 ? E.hud.ccw : E.hud.rest}`, W / 2, 32, 32, '#fbf4e6', 'center');
    text(fill(E.perSec, { 수: Math.abs(S.rps).toFixed(1) }), W - 20, 32, 30, '#fbf4e6', 'right');
    const x0 = 150;
    const x1 = W - 170;
    const y = 88;
    text(E.hud.volt, 20, y, 30, '#fbf4e6');
    g.fillStyle = 'rgba(255,255,255,.14)';
    roundRect(g, x0, y - 18, x1 - x0, 36, 18);
    g.fill();
    const w = ((x1 - x0) * Math.min(3, V)) / 3;
    if (w > 4) {
      g.fillStyle = V > V_LED ? '#ff7a4a' : '#d88a2a';
      roundRect(g, x0, y - 18, Math.max(36, w), 36, 18);
      g.fill();
    }
    text(`${V.toFixed(1)} V`, W - 20, y, 36, '#ffd98a', 'right');
    if (S.stage < 2 && (l.easy || S.done[0] || S.flash > 0)) {
      const mx = x0 + ((x1 - x0) * V_LED) / 3;
      g.fillStyle = S.flash > 0 && Math.floor(S.flash * 5) % 2 ? '#ffffff' : '#ffe08a';
      g.fillRect(mx - 3, y - 26, 6, 52);
      text(E.hud.lit, mx, y + 42, 24, '#ffe08a', 'center');
    }
  };

  const viewOf = (): View => {
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.5 : 1.25;
    const tx = -0.08;
    const ty = DESK + 0.22 - (asp < 0.7 ? -0.08 : 0); // 세로 화면: 위쪽 계기와 아래 창 사이에 모형이 오게
    const pos: P3 = [ORIGIN.x + tx - 0.72 * k, ty + 0.86 * k, ORIGIN.z + 2.5 * k];
    return { pos, target: [ORIGIN.x + tx, ty, ORIGIN.z] };
  };
  const spec = {
    t,
    color: C_COLOR,
    get view(): View {
      return viewOf();
    },
    orbit: [1.1, 5.5] as [number, number],
    how: [E.how[0]![0], E.how[0]![1]],
    notes: ['exp', 'simple', E.model],
    isolate: scene.group,
    opened(_l: StationLab, x: { layer: HTMLElement }): void {
      const phone = window.innerWidth < 700;
      hudWrap = el('div');
      Object.assign(hudWrap.style, {
        position: 'absolute',
        left: phone ? '50%' : 'max(290px, calc(50% - 190px))',
        top: phone ? '118px' : '12px',
        transform: 'translateX(-50%)',
        width: 'min(540px, 94vw)',
        padding: '6px 8px',
        borderRadius: '12px',
        background: 'rgba(30,23,14,.9)',
        border: `1px solid ${css(C_COLOR)}`,
        pointerEvents: 'none'
      });
      hud = el('canvas');
      hud.width = 1080;
      hud.height = 150;
      Object.assign(hud.style, { width: '100%', display: 'block' });
      hudWrap.appendChild(hud);
      x.layer.appendChild(hudWrap);
      hudKey = '';
    },
    closed(): void {
      hudWrap?.remove();
      hudWrap = hud = null;
      host = null;
      slider = null;
      pad = null;
      stagePick = null;
      paints = [];
    },
    ui(l: StationLab, h: HTMLElement): void {
      stagePick = l.pick(h, '', E.stages, 'stage', (i) => go(l, i as Stage));
      host = el('div');
      h.appendChild(host);
    },
    paint(): void {
      stagePick?.set(S.stage);
      stagePick?.list.forEach((b, i) => (b.textContent = S.done[i] ? `${E.stages[i]} · ${E.stageDone}` : E.stages[i]!));
      for (const f of paints) f();
    },
    reset(l: StationLab): void {
      S.done = [false, false, false];
      S.rps = 0;
      go(l, 0);
    },
    demo(l: StationLab): void {
      l.after(0.6, () => setSlider(1.0));
      l.after(5.0, () => setSlider(2.2));
      l.after(10.6, () => go(l, 2));
      l.after(11.6, () => {
        S.joined = true;
        S.linked = true;
      });
      l.after(16.5, () => l.demoEnd());
    },
    tick(l: StationLab, dt: number): void {
      if (S.stage === 2) {
        const live = S.linked && S.joined;
        const want = live ? motorRps(S.volt ? 3 : 1.5, S.bdir) : 0;
        S.rps = ease(S.rps, want, dt, 3);
        if (live && Math.abs(S.rps) > 0.9) {
          S.spun += dt;
          if (S.spun > 1.2 && !S.done[2] && l.kind() !== 'ok') {
            S.spun = -99;
            l.win(E.ok[2]!, E.why, E.whyBad, () => finish(l, 2));
          }
        }
        rig.led = rig.bulb = 0;
        // 전지의 + 가 A 쪽이면 전류는 A 로 들어간다(발전기로 쓸 때와 반대)
        rig.flow.speed = live ? -S.bdir * 0.34 : 0;
      } else {
        // 손을 떼면 판의 빠르기는 금세 줄어든다
        if (!S.padOn) S.pad = ease(S.pad, 0, dt, 2.2);
        const want = Math.abs(S.pad) > 0.05 ? S.pad : S.set * S.dir;
        S.rps = ease(S.rps, want, dt, 5);
        const V = v();
        const d = S.rps >= 0 ? 1 : -1;
        const isLed = loadOf() === 'led';
        rig.led = S.joined && isLed ? ledGlow(V, d) : 0;
        rig.bulb = S.joined && !isLed ? bulbGlow(V) : 0;
        const g = isLed ? rig.led : rig.bulb;
        rig.flow.speed = g > 0.01 ? d * (0.1 + g * 0.35) : 0;
        judge(l, dt);
      }
      S.flash = Math.max(0, S.flash - dt);
      rig.joined = S.joined;
      rig.linked = S.linked;
      rig.batDir = S.bdir;
      // 눈으로 따라갈 수 있게 1초에 두 바퀴 반까지 실제 빠르기 그대로 돈다
      rig.angle += S.rps * Math.PI * 2 * dt;
      rig.update(dt);
      drawHud(l);
      drawPad();
    },
    idle(): void {},
    state: () => ({ stage: S.stage, done: S.done.map(Number).join(''), rps: +S.rps.toFixed(2), v: +v().toFixed(2), led: +rig.led.toFixed(2), bulb: +rig.bulb.toFixed(2), hold: +S.hold.toFixed(1), dir: S.dir, joined: S.joined, linked: S.linked })
  };
  return new StationLab(c, spec);
}
