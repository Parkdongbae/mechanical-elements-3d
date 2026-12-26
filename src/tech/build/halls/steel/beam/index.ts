// ★ steel-beam 「철근 콘크리트 보 만들기」 — 둘째 구역 북쪽 벽 앞의 보 마당(겉모습) + 전용 장면 체험.
// 네 단계(창 위 고르기): 1 휨 보기 · 2 철근 자리 · 3 붓고 굳히기 · 4 내민 보. 쉬움/보통, 「시범 보기」는 지금 단계의 시범.
// 실패: 1단계 — 윗면을 당김으로 · 아랫면을 누름으로 · 중립축을 겉면처럼 · 겉면을 중립축처럼 / 2단계 — 위쪽 · 가운데 · 「누르는 힘을 맡아요」 · 「가볍게 해 줘요」 /
//   3단계 — 이른 틀 떼기 · 물 많음 · 물 적음(0.3 아래) · 다지기 건너뜀 · 양생 안 함 · 철근 위쪽 · 차례 틀림(안내) / 4단계 — 아래쪽 · 가운데.
// 반응은 「휘어요」「금이 가요」까지. 계산은 sim.ts, 장면·모형은 scene.ts, 글은 data.ts 의 BEAM.
// 개발 중에는 window.__steelBeam 으로 상태를 읽고(검증 스크립트), fast 로 시간을 빠르게 돌린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, ensureCss, el, btn, resultLine, photosInto, photoStand, light, tag, pushPair2d, pullPair2d, B_COLOR, PUSH } from '../common';
import { BEAM, UI, FORCE, fill } from '../data';
import type { Slot } from '../zone';
import { YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { buildBeamScene, ORIGIN, CANT_X, CY, SEE,type BeamRig, type BeamScene } from './scene';
import { BARE, MAX_LOAD, capacity, castResult, type Mode, type Place } from './sim';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { sfx } from '../../../../../musk/kit/audio';
import { compileThen } from '../../../../shared/compileThen';

const F = BEAM;
type Stage = 0 | 1 | 2 | 3;
/** 틀을 떼도 되는 굳음(체험용) */
const READY = 0.45;

/** 보 마당 겉모습 + 전시대 */
export function buildBeamYard(c: Ctx, s: Slot): Part {
  const M = c.M;
  const back = -12.6;
  const yx = YARD_X;
  const g = new THREE.Group();
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
  };
  const bar = (x: number, y: number, z: number, len: number, r = 0.022): void => put(new THREE.CylinderGeometry(r, r, len, 8), M.rebar, x, y, z, 0, 0, Math.PI / 2);
  // 앞: 두 받침 위의 완성한 보 — 오른쪽 끝은 콘크리트를 걷어 아래쪽 철근이 보인다
  const bz = -9.6;
  const by = 1.05;
  for (const x of [yx - 2.0, yx + 1.5]) {
    put(new THREE.BoxGeometry(0.34, by - 0.25, 0.7), M.steelDark, x, (by - 0.25) / 2, bz);
    put(new THREE.BoxGeometry(0.6, 0.06, 0.9), M.steelDark, x, 0.03, bz);
  }
  put(new THREE.BoxGeometry(3.6, 0.5, 0.5), M.concrete, yx - 0.65, by, bz);
  for (const dz of [-0.16, 0, 0.16]) bar(yx + 0.1, by - 0.17, bz + dz, 4.0, 0.028);
  for (const dz of [-0.16, 0.16]) bar(yx + 0.1, by + 0.18, bz + dz, 4.0, 0.014);
  for (let i = 0; i < 5; i++) {
    const x = yx + 1.27 + i * 0.18;
    put(new THREE.BoxGeometry(0.014, 0.36, 0.014), M.rebar, x, by, bz - 0.18);
    put(new THREE.BoxGeometry(0.014, 0.36, 0.014), M.rebar, x, by, bz + 0.18);
    put(new THREE.BoxGeometry(0.014, 0.014, 0.36), M.rebar, x, by + 0.18, bz);
    put(new THREE.BoxGeometry(0.014, 0.014, 0.36), M.rebar, x, by - 0.18, bz);
  }
  // 보 위의 짐 상자
  for (const [dx, dy] of [
    [-0.32, 0],
    [0, 0],
    [0.32, 0],
    [-0.16, 0.26],
    [0.16, 0.26]
  ] as const)
    put(new THREE.BoxGeometry(0.29, 0.25, 0.34), M.ply, yx - 0.3 + dx, by + 0.375 + dy, bz);
  // 뒤: 철근을 넣어 둔 거푸집
  const fz = -11.4;
  put(new THREE.BoxGeometry(3.4, 0.08, 0.8), M.ply, yx - 0.9, 0.42, fz);
  put(new THREE.BoxGeometry(3.4, 0.5, 0.05), M.ply, yx - 0.9, 0.7, fz - 0.36);
  put(new THREE.BoxGeometry(3.4, 0.3, 0.05), M.ply, yx - 0.9, 0.6, fz + 0.36);
  for (const dx of [-1.4, 0, 1.4]) put(new THREE.BoxGeometry(0.12, 0.38, 0.8), M.woodDark, yx - 0.9 + dx, 0.19, fz);
  for (const dz of [-0.2, 0, 0.2]) bar(yx - 0.9, 0.54, fz + dz, 3.2);
  // 오른쪽 뒤: 철근 묶음과 시멘트 포대
  for (let i = 0; i < 6; i++) bar(yx + 2.3, 0.05 + Math.floor(i / 3) * 0.055, fz - 0.4 + (i % 3) * 0.06, 1.8, 0.024);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.SphereGeometry(0.5, 14, 10);
    b.scale(0.72, 0.22, 0.44);
    put(b, M.paper, yx + 2.55, 0.11 + i * 0.19, fz + 0.75, 0, i * 0.2, 0);
  }
  g.traverse((o) => o.updateMatrix());
  c.statics.add(g);
  const t = tag(F.yardTag, 0.15, B_COLOR);
  t.position.set(yx, 3.3, -12.86);
  t.name = 'steel:yardTag';
  c.kit.root.add(t);
  photoStand(c, s, 0, { lx: 2.55, lz: -1.95, y: 1.35, width: 0.95 });
  c.kit.collider.addBox(yx, (back + YARD_FRONT) / 2 - 0.05, YARD_W / 2 + 0.05, (YARD_FRONT - back) / 2 + 0.05);
  light(c, [yx, 4.9, YARD_FRONT + 1.6], [yx - 0.3, 0.9, bz], { intensity: 95, angle: 0.5, shadow: true });

  const scene = buildBeamScene(c);
  c.kit.root.add(scene.group);
  const exp = new BeamExp(scene);
  let frames = 0;
  let gone = false;
  c.kit.station({ id: F.id, title: F.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.6, verb: F.verb, experience: exp, desc: F.desc });
  return {
    update() {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warmBeam(c, scene, () => !gone && !exp.isOpen());
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게).
 * 들어가면 x.isolate 가 방(과 방의 조명)을 모두 숨기므로, 그때와 같은 조명 구성을 한순간 만들어 엮기만 시키고 곧바로 되돌린다
 * (화면에는 보이지 않는다). 그리기는 후처리용 그림판에 하므로 같은 꼴의 작은 그림판을 물려 둔다.
 * 엮기가 끝나면 그 작은 그림판에 한 번 그려 그림자용 그림 프로그램과 꼭짓점·그림자 지도까지 올려 둔다. alive 가 거짓이면(이미 들어갔거나 관을 나감) 그만둔다.
 */
function warmBeam(c: Ctx, scene: BeamScene, alive: () => boolean): void {
  const r = c.kit.renderer;
  const root = c.kit.root;
  const world = c.kit.scene;
  /** 체험에 들어간 때와 같은 조명·보임 상태에서 f 를 하고 되돌린다 */
  const staged = (f: () => void): void => {
    const saved: [THREE.Object3D, boolean][] = [];
    const put = (o: THREE.Object3D, v: boolean): void => {
      saved.push([o, o.visible]);
      o.visible = v;
    };
    for (const o of root.children) put(o, o === scene.group);
    // 걷는 사람이 든 보조 조명(체험 중에는 숨는다)
    world.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight && o.visible) put(o, false);
    });
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const prev = r.getRenderTarget();
    try {
      r.setRenderTarget(rt);
      // 단계에 따라 숨는 부품도 함께
      scene.group.traverse((o) => put(o, true));
      f();
    } catch (e) {
      console.warn('[steel] warm', e);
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
      cam.position.set(ORIGIN.x + 2, CY + 1, ORIGIN.z + 9);
      cam.lookAt(ORIGIN.x + 2, CY, ORIGIN.z);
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

type Timer = { at: number; fn: () => void };
interface Meter {
  set(k: number, text: string, color?: string): void;
}

class BeamExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private hud: HTMLCanvasElement | null = null;
  private hudWrap: HTMLElement | null = null;
  private hudBox: Element | null = null;
  private hudT = 0;
  private stageSeg: { el: HTMLElement; set(i: number): void } | null = null;
  private resultBox: HTMLElement | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private tip: HTMLElement | null = null;
  private stage: Stage = 0;
  private easy = true;
  private done = [false, false, false, false];
  private demo = false;
  private busy = false;
  private t = 0;
  private timers: Timer[] = [];
  /** 지금 버티는 짐(모르면 0) */
  private hold = 0;
  // 1단계
  private picks: (number | null)[] = [null, null, null];
  private cracked = false;
  // 2·4단계
  private place: Place = 0;
  private count = 1;
  /** 2단계에서 정한 철근 개수(3단계의 목표 짐) */
  private keepCount = 2;
  private exS: { set(v: number): void } | null = null;
  private askBox: HTMLElement | null = null;
  // 3단계
  private s3 = { form: false, bar: false, water: false, pour: false, vib: false, cure: false, strip: false };
  private lowBar = true;
  private wc = 0.5;
  private str = 0;
  private days = 0;
  private cureDays = 0;
  private pourK = 0;
  private vibK = -1;
  private btns: HTMLButtonElement[] = [];
  private testB: HTMLButtonElement | null = null;
  private strBar: Meter | null = null;
  private holdBar: Meter | null = null;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private s: BeamScene) {
    if (import.meta.env.DEV) (window as unknown as { __steelBeam?: BeamExp }).__steelBeam = this;
  }

  state(): Record<string, unknown> {
    const r = this.rig;
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      busy: this.busy,
      load: r.load,
      crack: +r.crackK.toFixed(2),
      hold: this.hold,
      place: this.place,
      count: this.count,
      s3: { ...this.s3 },
      wc: this.wc,
      str: +this.str.toFixed(2),
      kind_: this.res?.kind() ?? '',
      text: this.res?.el.textContent ?? '',
      tip: this.tip?.textContent ?? '',
      result: this.resultBox?.textContent ?? ''
    };
  }

  isOpen(): boolean {
    return !!this.x;
  }

  private get rig(): BeamRig {
    return this.stage === 3 ? this.s.cant : this.s.main;
  }
  private get mode(): Mode {
    return this.stage === 3 ? 'cantilever' : 'simple';
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    // 빈 점 조명(holdLamp)은 켜지 않는다 — isolate 가 방의 조명을 모두 숨기고, 켜 둔 채 넘기면 나온 뒤에도 켜진 채 남아 방의 조명 수가 바뀐다
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(F.title, F.line);
    const lv = p.choices(F.levels, (i) => {
      this.easy = i === 0;
      this.render();
    });
    lv.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.dataset.k = `lv${i}`));
    this.stageSeg = p.choices(F.stages, (i) => {
      this.stage = i as Stage;
      this.render();
    });
    this.stageSeg.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.dataset.k = `stage${i}`));
    this.host = el('div');
    p.body.appendChild(this.host);
    const row = el('div', 'sl-row');
    row.append(
      btn(UI.demo, 'demo', () => this.startDemo()),
      btn(UI.reset, 'resetAll', () => this.resetAll())
    );
    p.body.appendChild(row);
    this.resultBox = el('div');
    p.body.appendChild(this.resultBox);
    p.text(F.desc);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl(F.bigBend), ' ', noteEl('faster'));
    p.body.appendChild(n);
    p.text(F.also, 'mk-exp-note');
    p.text(F.more, 'mk-exp-note');
    photosInto(p.body, F.id);
    const phone = window.innerWidth < 700;
    this.hudWrap = el('div');
    Object.assign(this.hudWrap.style, {
      position: 'absolute',
      left: phone ? '50%' : 'max(290px, calc(50% - 190px))',
      top: phone ? '118px' : '12px',
      transform: 'translateX(-50%)',
      width: 'min(560px, 94vw)',
      padding: '6px 8px',
      borderRadius: '12px',
      background: 'rgba(24,28,32,.88)',
      border: '1px solid rgba(176,116,62,.65)',
      pointerEvents: 'none'
    });
    this.hud = el('canvas');
    this.hud.width = 1120;
    this.hud.height = 150;
    Object.assign(this.hud.style, { width: '100%', display: 'block' });
    this.hudWrap.appendChild(this.hud);
    x.layer.appendChild(this.hudWrap);
    this.hudBox = p.body.closest('.mk-exp');
    this.stage = 0;
    this.easy = true;
    this.render();
  }

  exit(): void {
    if (!this.x) return;
    this.s.group.visible = false;
    this.hudWrap?.remove();
    this.hudWrap = this.hud = null;
    this.x = null;
    this.host = this.resultBox = this.tip = this.askBox = null;
    this.res = null;
    this.btns = [];
    this.testB = null;
    this.strBar = this.holdBar = null;
    this.demo = this.busy = false;
    this.timers = [];
    this.s.main.reset();
    this.s.cant.reset();
  }

  private view(both = false): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.38 : 1.2;
    // 창이 가리는 만큼은 박물관이 화면을 옆으로 비켜 준다(focus) — 여기서는 보의 한가운데를 본다
    const cx = both ? CANT_X / 2 : this.stage === 3 ? CANT_X - 0.25 : 0;
    const tgt: [number, number, number] = [ORIGIN.x + cx, CY + (both ? 0 : 0.1), ORIGIN.z];
    if (asp < 0.7) tgt[1] -= both ? 2 : 0.95;
    const dist = both ? 10.2 : 5.3;
    x.focus({ pos: [tgt[0] + 0.25 * k, tgt[1] + 0.75 * k, tgt[2] + dist * k], target: tgt }, 0.8);
    x.setOrbitLimits(2.0, both ? 20 : 13);
  }

  private after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  private resetAll(): void {
    this.done = [false, false, false, false];
    this.keepCount = 2;
    this.stage = 0;
    this.stageSeg?.set(0);
    if (this.resultBox) this.resultBox.innerHTML = '';
    this.render();
  }

  // ───── 화면 짓기 ─────

  private render(): void {
    const h = this.host;
    if (!h || !this.x) return;
    h.innerHTML = '';
    this.demo = this.busy = false;
    this.timers = [];
    this.hold = 0;
    this.askBox = null;
    this.btns = [];
    this.testB = null;
    this.exS = null;
    this.strBar = this.holdBar = null;
    const { main, cant, form, cantHold } = this.s;
    main.reset();
    cant.reset();
    form.group.visible = false;
    form.snap(0);
    cantHold.visible = this.stage === 3;
    main.words = cant.words = this.easy || this.stage === 2;
    main.bands = cant.bands = true;
    const S = [F.s1, F.s2, F.s3, F.s4][this.stage]!;
    h.appendChild(el('p', '', S.how));
    h.appendChild(el('p', 'mk-exp-note', this.easy ? S.easy : S.normal));
    const ctl = el('div');
    h.appendChild(ctl);
    this.tip = el('div', 'sl-tip');
    this.res = resultLine(h);
    h.insertBefore(this.tip, this.res.el);
    if (this.stage === 0) this.render1(ctl);
    else if (this.stage === 1) this.render2(ctl);
    else if (this.stage === 2) this.render3(ctl);
    else this.render4(ctl);
    this.stageLabels();
    this.drawHud();
    this.view();
  }

  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => {
      b.textContent = this.done[i] ? `${F.stages[i]} · ${F.stageDone}` : F.stages[i]!;
    });
  }

  /** 하나 고르기 줄 */
  private pickRow(parent: HTMLElement, title: string, labels: string[], key: string, cur: number, onPick: (i: number, b: HTMLButtonElement) => void): HTMLButtonElement[] {
    parent.appendChild(el('div', 'sl-sec', title));
    const row = el('div', 'sl-pick');
    const list = labels.map((l, i) => {
      const b = btn(
        l,
        `${key}${i}`,
        () => {
          // 시범 중에 누르면 시범을 멈추고 처음 꼴로
          if (this.demo) return this.render();
          list.forEach((q, j) => q.classList.toggle('sel', j === i));
          onPick(i, b);
        },
        i === cur ? 'sel' : ''
      );
      row.appendChild(b);
      return b;
    });
    parent.appendChild(row);
    return list;
  }

  private meter(parent: HTMLElement, label: string): Meter {
    const d = el('div', 'sl-bar');
    const i = el('i');
    const b = el('b', '', label);
    d.append(i, b);
    parent.appendChild(d);
    return {
      set(k, text, color = 'rgba(176,116,62,.8)') {
        i.style.width = `${Math.max(0, Math.min(1, k)) * 100}%`;
        i.style.background = color;
        b.textContent = text ? `${label} · ${text}` : label;
      }
    };
  }

  // ───── 1단계: 휨 보기 ─────

  private render1(ctl: HTMLElement): void {
    this.picks = [null, null, null];
    this.cracked = false;
    const row = el('div', 'sl-row');
    row.append(
      btn(F.s1.add, 'add', () => this.bump(1), 'mk-btn mk-btn-primary'),
      btn(F.s1.sub, 'sub', () => this.bump(-1))
    );
    ctl.appendChild(row);
    F.s1.spots.forEach((sp, i) => {
      const list = this.pickRow(ctl, sp, F.s1.picks, `p${i}_`, -1, (j, b) => {
        list.forEach((q) => q.classList.remove('good', 'bad'));
        const ok = j === i;
        b.classList.add(ok ? 'good' : 'bad');
        this.picks[i] = j;
        if (ok) this.check1();
        else {
          const why = i === 1 ? F.s1.badAxis : j === 1 ? F.s1.badSurface : i === 0 ? F.s1.badTopPull : F.s1.badBottomPush;
          this.res?.set('bad', why);
        }
      });
    });
  }

  private bump(d: number): void {
    if (this.demo) this.render();
    const r = this.rig;
    const max = this.stage === 0 ? BARE + 2 : BARE;
    r.load = Math.max(0, Math.min(max, r.load + d));
    sfx('blip');
    if (this.stage === 0 && r.load > BARE && !this.cracked) {
      this.cracked = true;
      r.crackTo = 1;
      this.hold = BARE;
      this.after(0.8, () => this.check1());
    }
    this.drawHud();
  }

  private check1(): void {
    const ok = this.picks.every((v, i) => v === i);
    if (ok && this.cracked) this.succeed(0, F.s1.success);
    else if (ok) this.res?.set('info', F.s1.needCrack);
    else if (this.cracked) this.res?.set('info', F.s1.crack);
    else this.res?.set('', '');
  }

  // ───── 2단계: 철근 자리 ─────

  private render2(ctl: HTMLElement): void {
    this.place = 0;
    this.count = 1;
    const main = this.s.main;
    main.bands = this.easy;
    const show = (): void => {
      this.clearRun();
      main.setRebar(this.place, this.count, true);
    };
    this.pickRow(ctl, F.s3.rebarAt, F.s2.places, 'place', 0, (i) => {
      this.place = i as Place;
      show();
    });
    this.pickRow(ctl, F.s2.count, F.s2.counts, 'count', 0, (i) => {
      this.count = i + 1;
      show();
    });
    main.setRebar(0, 1);
    const row = el('div', 'sl-row');
    this.testB = btn(F.s2.test, 'test', () => {
      if (this.demo) this.render();
      else this.run(this.place, this.count, (hold) => this.judge2(hold));
    }, 'mk-btn mk-btn-primary');
    row.appendChild(this.testB);
    ctl.appendChild(row);
    // 떼어 보기: 짐을 내린 보에서 콘크리트 겉 → 철근 차례로
    const ex = this.x!.panel.slider({
      label: UI.explode,
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      ends: UI.explodeEnds,
      format: () => '',
      onInput: (v) => {
        if (this.demo) return ex.set(0);
        if (this.busy || main.load > 0) this.clearRun();
        main.explode = v;
        main.glassy = v > 0.02 ? 0.85 : SEE;
      }
    });
    this.exS = ex;
    ctl.appendChild(ex.el);
    this.meter(ctl, F.hud.none).set(BARE / MAX_LOAD, `${F.hud.hold} ${BARE}`, 'rgba(125,136,148,.7)');
    this.holdBar = this.meter(ctl, F.hud.hold);
    this.holdBar.set(0, '');
  }

  /** 짐을 내리고 금을 지운다 */
  private clearRun(): void {
    const r = this.rig;
    this.timers = [];
    this.busy = false;
    r.load = 0;
    r.crackTo = r.crackK = 0;
    this.hold = 0;
    this.holdBar?.set(0, '');
    this.askBox?.remove();
    this.askBox = null;
    this.res?.set('', '');
    if (!this.demo && this.tip) this.tip.textContent = '';
    if (this.stage === 1) r.bands = this.easy;
  }

  /** 짐을 한 칸씩 올려 버티는 짐을 찾는다(넘으면 더 휘고 금이 간다) */
  private run(place: Place, count: number, onEnd: (hold: number) => void): void {
    if (this.busy) return;
    this.clearRun();
    this.busy = true;
    const r = this.rig;
    r.setRebar(place, count);
    r.explode = 0;
    r.glassy = SEE;
    this.exS?.set(0);
    r.bands = true;
    const hold = capacity(this.mode, place, count);
    const last = Math.min(MAX_LOAD, hold + 1);
    for (let i = 1; i <= last; i++)
      this.after(0.25 + i * 0.3, () => {
        r.load = i;
        if (i <= hold) this.holdBar?.set(i / MAX_LOAD, String(i));
      });
    this.after(0.45 + last * 0.3, () => {
      r.crackTo = 1;
      this.hold = hold;
    });
    this.after(1.5 + last * 0.3, () => {
      this.busy = false;
      this.holdBar?.set(hold / MAX_LOAD, String(hold), hold > BARE + 1 ? 'rgba(63,191,106,.8)' : 'rgba(232,116,60,.8)');
      onEnd(hold);
    });
  }

  private judge2(hold: number): void {
    if (this.place === 0) this.res?.set('bad', F.s2.badTop);
    else if (this.place === 1) this.res?.set('bad', F.s2.badMid);
    else {
      this.keepCount = this.count;
      this.res?.set('info', `${F.hud.hold} ${BARE} → ${hold}. ${F.s2.more}`);
      if (this.done[1]) this.res?.set('ok', `${F.s2.success}. ${F.hud.hold} ${BARE} → ${hold}`);
      else this.ask();
    }
  }

  /** 「철근은 어떤 힘을 맡을까요」 */
  private ask(): void {
    const box = el('div', 'sl-why');
    box.appendChild(el('p', '', F.s2.ask));
    for (const i of [1, 0, 2])
      box.appendChild(
        btn(
          F.s2.asks[i]!,
          `ask${i}`,
          () => {
            if (i === 0) {
              box.remove();
              this.askBox = null;
              this.succeed(1, F.s2.success);
              if (this.tip) this.tip.textContent = F.s2.more;
            } else this.res?.set('bad', F.s2.askBad[i]!);
          },
          ''
        )
      );
    this.askBox = box;
    this.host?.appendChild(box);
  }

  // ───── 3단계: 붓고 굳히기 ─────

  private render3(ctl: HTMLElement): void {
    this.s3 = { form: false, bar: false, water: false, pour: false, vib: false, cure: false, strip: false };
    this.lowBar = true;
    this.wc = 0.5;
    this.str = this.days = this.cureDays = 0;
    this.pourK = 0;
    this.vibK = -1;
    const { main, form } = this.s;
    main.bands = false;
    main.glassy = 0.88;
    main.fill = 0;
    main.dry = 0;
    form.group.visible = true;
    form.snap(0);
    this.pickRow(ctl, F.s3.rebarAt, F.s3.places, 'bar', 1, (i) => {
      this.lowBar = i === 1;
      if (this.s3.bar && !this.s3.pour) main.setRebar(this.lowBar ? 2 : 0, this.keepCount, true);
    });
    const p = this.x!.panel;
    const sl = p.slider({
      label: F.s3.wc,
      min: 0.25,
      max: 0.7,
      step: 0.05,
      value: 0.5,
      ends: F.s3.wcEnds,
      format: (v) => v.toFixed(2),
      onInput: (v) => {
        if (this.s3.pour) return sl.set(this.wc);
        this.wc = v;
        this.s3.water = false;
        this.paint3();
      }
    });
    ctl.appendChild(sl.el);
    const pick = el('div', 'sl-pick');
    this.btns = F.s3.steps.map((t, i) => {
      const b = btn(t, `step${i}`, () => {
        if (this.demo) this.render();
        else this.step3(i);
      }, 'mk-btn');
      pick.appendChild(b);
      return b;
    });
    ctl.appendChild(pick);
    this.strBar = this.meter(ctl, F.labels.beam);
    const row = el('div', 'sl-row');
    this.testB = btn(F.s3.test, 'test3', () => {
      if (this.demo) this.render();
      else this.test3();
    }, 'mk-btn mk-btn-primary');
    row.appendChild(this.testB);
    ctl.appendChild(row);
    this.paint3();
  }

  private next3(): number {
    const q = this.s3;
    const i = [q.form, q.bar, q.water, q.pour, q.vib, q.cure, q.strip].findIndex((v) => !v);
    return i < 0 ? 7 : i;
  }

  private paint3(): void {
    const q = this.s3;
    const d = [q.form, q.bar, q.water, q.pour, q.vib, q.cure, q.strip];
    const n = this.next3();
    this.btns.forEach((b, i) => {
      b.textContent = this.easy ? `${i + 1}. ${F.s3.steps[i]}` : F.s3.steps[i]!;
      b.style.order = this.easy ? '' : String([4, 0, 6, 2, 5, 1, 3][i]);
      b.classList.toggle('sl-on', d[i]!);
      b.classList.toggle('sl-blink', this.easy && !this.demo && !q.strip && i === n && (i < 6 || this.str >= READY));
    });
    if (this.testB) {
      this.testB.disabled = !q.strip || this.s.main.spread > 0.05 || this.busy;
      this.testB.classList.toggle('sl-blink', this.easy && !this.demo && q.strip && !this.testB.disabled && !this.res?.kind());
    }
    const hard = this.str >= READY;
    this.strBar?.set(q.pour ? this.str : 0, q.pour ? (hard ? F.s3.hard : `${F.s3.wait} · ${F.s3.soft}`) : '', hard ? 'rgba(63,191,106,.8)' : 'rgba(232,116,60,.75)');
  }

  private step3(i: number): void {
    const q = this.s3;
    const { main, form } = this.s;
    const r = this.res;
    if (!r || q.strip) return;
    const order = (): void => r.set('info', fill(F.s3.order, { 일: F.s3.steps[Math.min(6, this.next3())]! }));
    if (i === 0) {
      q.form = true;
      form.up = 1;
      r.set('', '');
    } else if (!q.form) order();
    else if (i === 1) {
      if (q.pour) return;
      q.bar = true;
      main.setRebar(this.lowBar ? 2 : 0, this.keepCount, true);
      r.set('', '');
    } else if (!q.bar) order();
    else if (i === 2) {
      if (q.pour) return;
      if (this.wc < 0.299) r.set('bad', F.s3.badDry);
      else {
        q.water = true;
        r.set('', '');
      }
    } else if (!q.water) {
      if (this.wc < 0.299) r.set('bad', F.s3.badDry);
      else order();
    } else if (i === 3) {
      if (q.pour) return;
      q.pour = true;
      main.voids = 1;
      r.set('', '');
    } else if (!q.pour) order();
    else if (i === 4) {
      if (q.vib) return;
      if (this.str > 0.35) r.set('bad', F.s3.badNoVib);
      else {
        q.vib = true;
        this.vibK = 0;
        r.set('', '');
      }
    } else if (i === 5) {
      q.cure = !q.cure;
      form.cover = q.cure;
      r.set('', '');
    } else {
      q.strip = true;
      form.up = 0;
      form.cover = false;
      if (this.str < READY) r.set('bad', F.s3.badEarly);
      else r.set('', '');
    }
    sfx('blip');
    this.paint3();
  }

  private test3(): void {
    if (!this.s3.strip || this.busy) return;
    const main = this.s.main;
    const target = capacity('simple', 2, this.keepCount);
    const { hold, fail } = castResult({ place: this.lowBar ? 2 : 0, wc: this.wc, vib: this.s3.vib, cured: this.days > 0 ? this.cureDays / this.days : 0 }, this.keepCount);
    this.busy = true;
    main.bands = true;
    main.glassy = SEE;
    main.load = 0;
    main.crackTo = 0;
    const ok = hold >= target;
    const last = ok ? target : hold + 1;
    for (let i = 1; i <= last; i++) this.after(0.2 + i * 0.28, () => (main.load = i));
    this.after(0.5 + last * 0.28, () => {
      if (!ok) main.crackTo = 1;
      this.hold = hold;
    });
    this.after(1.5 + last * 0.28, () => {
      this.busy = false;
      if (ok) this.succeed(2, F.s3.success);
      else {
        const why = { top: F.s3.badTop, wet: F.s3.badWet, novib: F.s3.badNoVib, nocure: F.s3.badNoCure, '': '' }[fail];
        this.res?.set('bad', `${why} ${F.s3.weak}`);
      }
      this.paint3();
    });
  }

  private tick3(dt: number): void {
    const q = this.s3;
    const { main, form } = this.s;
    if (q.pour && this.pourK < 1) {
      this.pourK = Math.min(1, this.pourK + dt * 0.55);
      form.pour = this.pourK;
      main.fill = this.pourK;
    }
    if (this.vibK >= 0) {
      this.vibK += dt * 0.5;
      form.vib = this.vibK;
      main.voids = Math.max(0.06, 1 - this.vibK);
      if (this.vibK >= 1) this.vibK = form.vib = -1;
    }
    if (q.pour && this.pourK >= 1 && !q.strip) {
      const dd = dt * 0.85;
      this.days += dd;
      if (q.cure) this.cureDays += dd;
      const max = q.cure ? 1 : 0.5;
      if (this.str < max) this.str += ((max - this.str) * dd) / (q.cure ? 5.5 : 3);
      this.paint3();
    }
    main.dry = Math.min(1, this.str * 1.5);
    // 굳기 전에 틀을 떼면 옆으로 퍼진다
    if (q.strip && this.str < READY && main.spread < 1) {
      main.spread = Math.min(1, main.spread + dt * 0.8);
      main.voids = 0;
      this.paint3();
    }
  }

  // ───── 4단계: 내민 보 ─────

  private render4(ctl: HTMLElement): void {
    this.place = 2;
    this.count = 2;
    const cant = this.s.cant;
    cant.bands = this.easy;
    cant.bendHint = this.easy;
    const row0 = el('div', 'sl-row');
    row0.append(
      btn(F.s1.add, 'add', () => this.bump(1)),
      btn(F.s1.sub, 'sub', () => this.bump(-1))
    );
    ctl.appendChild(row0);
    this.pickRow(ctl, F.s3.rebarAt, F.s4.places, 'place', -1, (i) => {
      this.clearRun();
      this.place = i as Place;
      cant.bands = this.easy;
      cant.setRebar(this.place, 2, true);
      if (this.testB) this.testB.disabled = false;
    });
    const row = el('div', 'sl-row');
    this.testB = btn(F.s4.test, 'test', () => {
      if (this.demo) this.render();
      else
        this.run(this.place, 2, () => {
          if (this.place === 0) this.succeed(3, F.s4.success);
          else this.res?.set('bad', this.place === 1 ? F.s4.badMid : F.s4.badBottom);
          if (this.tip) this.tip.textContent = F.s4.derived;
        });
    }, 'mk-btn mk-btn-primary');
    this.testB.disabled = true;
    row.appendChild(this.testB);
    ctl.appendChild(row);
    this.holdBar = this.meter(ctl, F.hud.hold);
    this.holdBar.set(0, '');
  }

  // ───── 성공·결과 ─────

  private succeed(stage: number, text: string): void {
    this.res?.set('ok', text);
    if (this.demo) return;
    this.done[stage] = true;
    this.stageLabels();
    const b = this.resultBox;
    if (!b || b.childElementCount || !this.done.every(Boolean)) return;
    const d = el('div', 'sl-res ok');
    d.append(el('b', '', F.resultTitle), el('br'), F.result);
    b.appendChild(d);
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    this.render();
    this.demo = true;
    const { main, cant } = this.s;
    const T = (sec: number, fn: () => void): void => this.after(sec, () => this.demo && fn());
    if (this.tip) this.tip.textContent = [F.s1.demo, F.s2.demo, F.s3.demo, F.s4.demo][this.stage]!;
    main.words = cant.words = true;
    if (this.stage === 0) {
      for (let i = 1; i <= 3; i++) T(0.4 + i * 1.1, () => (main.load = i));
      T(4.4, () => {
        main.crackTo = 1;
        this.hold = BARE;
      });
      T(6.0, () => this.succeed(0, F.s1.success));
      T(6.1, () => (this.demo = false));
    } else if (this.stage === 1) {
      let at = 0.3;
      for (const pl of [0, 1, 2] as Place[]) {
        T(at, () => {
          this.busy = false;
          const t = this.timers;
          this.run(pl, 2, (hold) => {
            this.res?.set(pl === 2 ? 'ok' : 'info', `${F.s2.places[pl]} — ${F.hud.hold} ${hold}${pl === 2 ? `. ${F.s2.success}` : ''}`);
            if (pl === 2) this.demo = false;
          });
          // run 이 지운 뒤 시범의 남은 차례를 다시 넣는다
          this.timers.push(...t);
        });
        at += 3.6 + capacity('simple', pl, 2) * 0.3;
      }
    } else if (this.stage === 2) {
      [0, 1, 2, 3].forEach((i, k) => T(0.4 + k * 1.1, () => this.step3(i)));
      T(6.0, () => this.step3(4));
      T(8.4, () => this.step3(5));
      T(14.2, () => this.step3(6));
      T(15.4, () => this.test3());
      T(15.4 + 1.7 + capacity('simple', 2, this.keepCount) * 0.28, () => (this.demo = false));
    } else {
      this.view(true);
      main.bands = cant.bands = true;
      cant.bendHint = false;
      main.setRebar(2, 2, true);
      cant.setRebar(0, 2, true);
      for (let i = 1; i <= 6; i++)
        T(0.8 + i * 0.6, () => {
          main.load = cant.load = i;
        });
      T(6.0, () => this.succeed(3, F.s4.success));
      T(6.1, () => (this.demo = false));
    }
  }

  // ───── 매 틀 ─────

  update(dt0: number, t0: number): void {
    if (!this.x) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    this.t += dt;
    const due = this.timers.filter((q) => q.at <= this.t);
    if (due.length) {
      this.timers = this.timers.filter((q) => q.at > this.t);
      for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
    }
    if (this.stage === 2) this.tick3(dt);
    this.s.update(dt, t0);
    this.hudT -= dt0;
    if (this.hudT <= 0) {
      this.hudT = 0.2;
      this.drawHud();
      this.placeHud();
    }
  }

  /** 좁은 화면: 창이 아래에 있으면 계기를 창 바로 위로 내려 모형을 가리지 않게 */
  private placeHud(): void {
    const wrap = this.hudWrap;
    const box = this.hudBox?.getBoundingClientRect();
    if (!wrap || !box || window.innerWidth >= 700) return;
    wrap.style.top = box.top < window.innerHeight * 0.3 ? '118px' : `${Math.max(118, box.top - wrap.offsetHeight - 10)}px`;
  }

  /** 화면 위 계기: 힘의 색 범례 · 짐 눈금 12칸(철근 없음 2칸 표시, 버티는 짐 표시) · 단계 */
  private drawHud(): void {
    const cv = this.hud;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    const W = cv.width;
    g.clearRect(0, 0, W, cv.height);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = `800 30px ${FONT}`;
    pushPair2d(g, 70, 44, 6, 40, css(PUSH), 7);
    g.fillStyle = '#ff7a5c';
    g.fillText(FORCE.push, 142, 46);
    pullPair2d(g, 70, 108, 6, 40, '#5c9cff', 7);
    g.fillStyle = '#7fb4ff';
    g.fillText(FORCE.pull, 142, 110);
    const x0 = 310;
    const cw = 62;
    const load = Math.round(this.rig.load);
    g.fillStyle = '#e8ecf0';
    g.font = `800 28px ${FONT}`;
    g.fillText(`${F.hud.load} ${load}`, x0, 32);
    if (this.hold > 0) {
      g.fillStyle = '#8fe0a2';
      g.fillText(`${F.hud.hold} ${this.hold}`, x0 + 150, 32);
    }
    for (let i = 0; i < MAX_LOAD; i++) {
      g.fillStyle = i < load ? (this.hold && i >= this.hold ? '#ff8a5a' : '#e0b070') : 'rgba(255,255,255,.12)';
      roundRect(g, x0 + i * cw, 60, cw - 8, 34, 8);
      g.fill();
    }
    // 철근 없는 보가 버티는 짐 금
    const bx = x0 + BARE * cw - 4;
    g.fillStyle = '#c4ccd4';
    g.fillRect(bx - 2, 54, 4, 48);
    g.font = `800 24px ${FONT}`;
    g.fillText(`${F.hud.none} ${BARE}`, x0, 124);
    if (this.hold > BARE) {
      const hx = x0 + this.hold * cw - 4;
      g.fillStyle = '#8fe0a2';
      g.fillRect(hx - 2, 54, 4, 48);
      g.textAlign = 'center';
      g.fillText(`${F.hud.hold} ${this.hold}`, Math.min(hx, W - 110), 124);
    }
    g.fillStyle = '#d8b07a';
    g.font = `800 26px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(fill(F.hud.stage, { 단계: this.stage + 1 }), W - 12, 30);
  }
}
