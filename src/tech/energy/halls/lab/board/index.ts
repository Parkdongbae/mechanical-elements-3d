// ★ lab-design 「④ 구체화: 낮·밤 발전 장치 회로 잇기」 — 둘째 구역 북쪽 마당(겉모습: 교과서 실습 회로가 낮과 밤에 번갈아 일한다) + 전용 장면 체험.
// 세 단계: 1 낮·밤 회로(교과서 실습 그대로) · 2 모아 두기(충전지) · 3 거꾸로 막기(다이오드).
// 단자 둘을 차례로 눌러 전선을 잇는다(창 단추 또는 그림 속 단자). 정답 목록과 견주지 않고 이은 그대로 회로를 푼다(sim.ts) — 맞는 짜임이 여럿이면 모두 통한다.
// 「하루 보내기」는 드러난 전선에 테이프를 감아야 켜진다. 낮 → 밤 차례로 보내 하려던 일을 했는지 보고, 못 했으면 까닭을 말하고 끊긴 단자를 깜박인다.
// 개발 중에는 window.__labBoard 로 상태를 읽고 fast 로 시간을 빠르게 돌린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, TagBag, btn, el, ensureCss, infoInto, pickOn, resultLine, tag, B_COLOR, HALL_COLOR } from '../common';
import { BOARD, STATIONS, TEXT, UI, fill } from '../data';
import { type Slot, YARD_X, YARD_FRONT, YARD_W } from '../zone';
import { compileThen } from '../../../../shared/compileThen';
import { noteEl } from '../../../../shared/note';
import { findPhoto, photoFigure } from '../../../../shared/photo';
import { ELEC_PHOTOS } from '../../../../elec/photos';
import { type Bar, PROBES, type Pt, type Seg, addRow, bar, boxG, mergeGeos, pickSeg } from '../kit';
import { pieces } from '../gear';
import { BD, BW, Movers, ORIGIN, PLACE, WireSet, boardTags, buildBoardScene, idleView, motoring, partPieces, termTags, type BoardScene, type BoardView } from './scene';
import { EPS, EXAMPLE, FAN_FAST, FAN_MIN, GIVEN, MAX_WIRES, STAGE_PARTS, TEST, judge, loose, partOf, same, shorts, solve, stageTerms, termsOf, type Level, type PartId, type Sol, type Stage, type Term, type Why, type Wire, type World } from './sim';

const T = STATIONS['lab-design'];

/** 마당 겉모습 + 전시대 */
export function buildBoardYard(c: Ctx, s: Slot): Part {
  const M = c.M;
  const K = 0.94;
  const TOP = 0.74;
  const Z = -9.62;
  const g = new THREE.Group();
  g.position.set(YARD_X, TOP, Z);
  g.scale.setScalar(K);
  // 작업대(정적)
  const w = BW * K + 0.24;
  const d = BD * K + 0.2;
  for (const [geos, mat] of [
    [[boxG(w, 0.08, d, YARD_X, TOP - 0.06, Z)], M.wood],
    [[boxG(w - 0.16, 0.016, d - 0.14, YARD_X, TOP - 0.012, Z)], M.white],
    [[...[-1, 1].flatMap((a) => [-1, 1].map((b) => boxG(0.12, TOP - 0.1, 0.12, YARD_X + a * (w / 2 - 0.12), (TOP - 0.1) / 2, Z + b * (d / 2 - 0.12)))), boxG(w - 0.3, 0.06, 0.06, YARD_X, 0.22, Z - d / 2 + 0.12)], M.woodDark]
  ] as const) {
    const m = new THREE.Mesh(mergeGeos([...geos]), mat);
    m.receiveShadow = true;
    c.statics.add(m);
  }
  for (const p of STAGE_PARTS[0]!) {
    const [x, z] = PLACE[0]![p]!;
    for (const m of pieces(partPieces(c, p, 0), K, [YARD_X + x * K, TOP, Z + z * K])) c.statics.add(m);
  }
  const wires = new WireSet(c, 6);
  wires.set(0, EXAMPLE[0]!, true);
  const mv = new Movers(c);
  mv.place(0);
  g.add(wires.group, mv.group);
  const bag = new TagBag(0.12);
  boardTags(bag, 0);
  termTags(bag, 0);
  bag.flush(g, 'lab:yardTags');
  c.kit.root.add(g);
  const t1 = tag(BOARD.tag, 0.17, B_COLOR);
  t1.position.set(YARD_X, 3.05, -11.35);
  const t2 = tag(TEXT.road.title, 0.12, HALL_COLOR);
  t2.position.set(YARD_X, 2.68, -11.35);
  c.kit.root.add(t1, t2);
  c.kit.collider.addBox(YARD_X, (-11.9 + YARD_FRONT) / 2 - 0.3, YARD_W / 2, (YARD_FRONT + 11.9) / 2 - 0.3);

  const scene = buildBoardScene(c);
  c.kit.root.add(scene.group);
  const exp = new BoardExp(c, scene);
  let frames = 0;
  let gone = false;
  let u = 0;
  // 낮 0~7 · 쉼(스위치 넘기기) · 밤 8~15 · 쉼
  const sols: Sol[] = [true, false].map((day) => solve({ stage: 0, wires: EXAMPLE[0]!, day, sun: day ? 2 : 0, wind: day ? 0 : 2, q: 0 }));
  const none = idleView().sol;
  const phase = (): 0 | 1 | 2 => (u < 7 ? 0 : u > 8 && u < 15 ? 1 : 2);
  const used = (k: number): boolean => phase() < 2 && Math.abs(sols[phase()]!.w[k] ?? 0) > EPS;
  EXAMPLE[0]!.forEach((_, k) => PROBES.list.push({ name: `yard-wire${k}`, live: () => used(k), dots: [wires.dots[k]!] }));
  PROBES.list.push({ name: 'yard-led', live: () => phase() === 1, lamps: () => mv.led.lit(0) });
  c.kit.station({ id: s.id, title: T.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.35, verb: T.verb, experience: exp, desc: T.desc });
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warmScene(c, scene, () => !gone && !exp.isOpen());
      if (exp.isOpen()) return;
      const dd = Math.min(dt, 0.1);
      u = (u + dd) % 16;
      const p = phase();
      const sol = p < 2 ? sols[p]! : none;
      wires.flow(dd, sol.w);
      mv.update(dd, 0, sol, u < 7.4 || u > 15.6, p === 1 ? 2 : 0, 0);
    },
    dispose() {
      gone = true;
      exp.exit();
      wires.dispose();
    }
  };
}

/** 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게) — 앞 관 day/index.ts 의 방법 그대로 */
function warmScene(c: Ctx, scene: BoardScene, alive: () => boolean): void {
  const r = c.kit.renderer;
  const root = c.kit.root;
  const world = c.kit.scene;
  const staged = (f: () => void): void => {
    const saved: [THREE.Object3D, boolean][] = [];
    const put = (o: THREE.Object3D, v: boolean): void => {
      saved.push([o, o.visible]);
      o.visible = v;
    };
    for (const o of root.children) put(o, o === scene.group);
    world.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight && o.visible) put(o, false);
    });
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const prev = r.getRenderTarget();
    try {
      r.setRenderTarget(rt);
      scene.group.traverse((o) => put(o, true));
      f();
    } catch (e) {
      console.warn('[lab] warm', e);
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
      cam.position.set(ORIGIN.x, 5, ORIGIN.z + 7);
      cam.lookAt(ORIGIN.x, 0.4, ORIGIN.z);
      cam.updateMatrixWorld();
      // 그림자 프로그램은 바로 앞 틀의 조명 구성으로 엮이므로 두 번 그려야 체험 장면의 것이 나온다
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

/** 하루 보내기의 낮·밤 길이(초) */
const DAY_SEC = 3.4;
const NIGHT_SEC = 3.4;

class BoardExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private stageSeg: Seg | null = null;
  private res: ReturnType<typeof resultLine> | null = null;
  private termBox: HTMLElement | null = null;
  private wireBox: HTMLElement | null = null;
  private nowLine: HTMLElement | null = null;
  private tapeB: HTMLButtonElement | null = null;
  private goB: HTMLButtonElement | null = null;
  private goNote: HTMLElement | null = null;
  private swSeg: Seg | null = null;
  private sunSeg: Seg | null = null;
  private windSeg: Seg | null = null;
  private qBar: Bar | null = null;
  private unpick: (() => void) | null = null;
  private stage: Stage = 0;
  private easy = true;
  private done = [false, false, false];
  private wires: Wire[] = [];
  private picked: Term | null = null;
  private blink: Term[] = [];
  private taped = false;
  private day = true;
  private sun: Level = 2;
  private wind: Level = 0;
  private q = 0;
  /** 하루 보내기: 0 쉼 · 1 낮 · 2 밤 */
  private run: 0 | 1 | 2 = 0;
  private runT = 0;
  private demo = false;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  private sol: Sol = idleView().sol;
  private solKey = '';
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(private c: Ctx, private s: BoardScene) {
    if (import.meta.env.DEV) (window as unknown as { __labBoard?: BoardExp }).__labBoard = this;
  }

  /** 「끊긴 길에 불빛이 남지 않나」(개발 중만): 그리기에 쓴 값이 아니라 지금 조작 상태로 회로를 따로 다시 풀어, 이번 틀에 그려질 점·불빛과 견준다 */
  private check(): void {
    const now = solve(this.world());
    const bad = (name: string): void => void (PROBES.leaks[name] = (PROBES.leaks[name] ?? 0) + 1);
    this.s.wires.dots.forEach((d, k) => {
      PROBES.checks++;
      if (Math.abs(now.w[k] ?? 0) > EPS) return;
      PROBES.dead++;
      if (d.mesh.visible) bad(`board-wire${k}`);
    });
    PROBES.checks++;
    if (now.i.led > EPS) return;
    PROBES.dead++;
    if (this.s.movers.led.lit(0)) bad('board-led');
  }

  private world(): World {
    return { stage: this.stage, wires: this.wires, day: this.day, sun: this.sun, wind: this.wind, q: this.q };
  }

  state(): Record<string, unknown> {
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      done: [...this.done],
      demo: this.demo,
      wires: this.wires.map((w) => w.join('>')),
      picked: this.picked,
      blink: [...this.blink],
      taped: this.taped,
      sw: this.day ? '낮' : '밤',
      sun: this.sun,
      wind: this.wind,
      q: +this.q.toFixed(2),
      run: this.run,
      i: Object.fromEntries(Object.entries(this.sol.i).map(([k, v]) => [k, +v.toFixed(3)])),
      kind_: this.res?.kind() ?? '',
      text: this.res?.el.textContent ?? '',
      now: this.nowLine?.textContent ?? ''
    };
  }
  /** 검사용: 그림 속 단자의 화면 자리(px) */
  screenOf(t: Term): [number, number] {
    const i = stageTerms(this.stage).indexOf(t);
    const m = new THREE.Matrix4();
    this.s.hit.getMatrixAt(i, m);
    const v = new THREE.Vector3().setFromMatrixPosition(m).add(ORIGIN).project(this.c.kit.camera);
    const r = this.c.kit.renderer.domElement.getBoundingClientRect();
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
  }

  isOpen(): boolean {
    return !!this.x;
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(T.title, T.line);
    this.stage = 0;
    this.easy = true;
    this.done = [false, false, false];
    pickSeg(p, '', UI.levels, 'lv', (i) => {
      this.easy = i === 0;
      this.render();
    });
    this.stageSeg = pickSeg(p, '', BOARD.stages, 'stage', (i) => {
      this.stage = i as Stage;
      this.render();
    });
    this.host = el('div', 'lw-host');
    p.body.appendChild(this.host);
    addRow(
      p,
      btn(UI.demo, 'demo', () => this.startDemo()),
      btn(UI.reset, 'resetAll', () => this.render())
    );
    p.text(T.desc);
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('simple'), ' ', noteEl(BOARD.note));
    p.body.appendChild(n);
    infoInto(p, T, B_COLOR);
    // 실제 부품 사진(전기·전자 박물관의 사진 표에서)
    for (const id of ['semi-led-red-led', 'parts-active-diode-1n4007']) {
      const f = findPhoto(ELEC_PHOTOS, id);
      const fig = f && photoFigure('elec', f, f.title);
      if (fig) p.body.appendChild(fig);
    }
    this.unpick = pickOn(this.c, [this.s.hit], (h) => {
      const t = h.instanceId !== undefined ? stageTerms(this.stage)[h.instanceId] : undefined;
      if (t) this.tap(t);
    });
    this.render();
  }

  exit(): void {
    if (!this.x) return;
    this.unpick?.();
    this.unpick = null;
    // 흐르던 것을 모두 멈춘 꼴로 한 번 그려 둔다(다음에 들어올 때 남지 않게)
    this.wires = [];
    this.s.update(0, 0, idleView());
    this.s.group.visible = false;
    this.x = null;
    this.host = this.termBox = this.wireBox = this.nowLine = this.goNote = null;
    this.res = null;
    this.stageSeg = this.swSeg = this.sunSeg = this.windSeg = null;
    this.tapeB = this.goB = null;
    this.qBar = null;
    this.timers = [];
    this.run = 0;
    this.demo = false;
    this.solKey = '';
  }

  private look(): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.95 : 1.3;
    x.focus({ pos: [ORIGIN.x, 0.3 + 4.5 * k, ORIGIN.z + 5.3 * k], target: [ORIGIN.x, 0.3, ORIGIN.z - 0.35] }, 0.8);
    x.setOrbitLimits(3, 15);
  }

  private after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }

  // ───── 창 짓기 ─────

  private render(): void {
    const h = this.host;
    const p = this.x?.panel;
    if (!h || !p) return;
    h.innerHTML = '';
    this.demo = false;
    this.timers = [];
    this.run = 0;
    this.picked = null;
    this.blink = [];
    this.taped = false;
    this.day = true;
    this.sun = 2;
    this.wind = this.stage === 0 ? 2 : 0;
    this.q = 0;
    this.solKey = '';
    this.sol = idleView().sol; // 앞 회로의 전류로 충전지가 한 틀 차지 않게
    const st = this.stage;
    this.wires = this.easy ? GIVEN[st]!.map((i) => [...EXAMPLE[st]![i]!] as Wire) : [];
    h.append(el('p', '', BOARD.goals[st]), el('p', 'mk-exp-note', BOARD.how), el('p', 'mk-exp-note', this.easy ? BOARD.easy[st] : BOARD.normal));
    h.appendChild(el('div', 'lw-sec', BOARD.termT));
    this.termBox = el('div');
    for (const part of STAGE_PARTS[st]!) {
      const row = el('div', 'lw-row');
      row.style.cssText = 'align-items:center;flex-wrap:nowrap;margin:3px 0';
      const nm = el('b', '', this.partName(part));
      nm.style.cssText = 'flex:1 1 auto;font-size:13.5px';
      row.appendChild(nm);
      for (const t of termsOf(part, st)) {
        const b = btn(this.endName(t), `t-${t}`, () => this.tap(t));
        b.style.cssText = `flex:0 0 auto;min-width:46px;padding:7px 8px;white-space:nowrap${t.endsWith('+') ? ';border-color:#e0392e' : t.endsWith('-') ? ';border-color:#2b5fb8' : ''}`;
        b.setAttribute('aria-label', this.termName(t));
        row.appendChild(b);
      }
      this.termBox.appendChild(row);
    }
    h.appendChild(this.termBox);
    this.res = resultLine(h);
    this.wireBox = el('div');
    h.appendChild(this.wireBox);
    // 움직여 보기
    h.appendChild(el('div', 'lw-sec', BOARD.tryT));
    const grab = (f: () => Seg): Seg => {
      const n0 = p.body.childElementCount;
      const seg = f();
      const box = el('div');
      box.append(...[...p.body.children].slice(n0));
      h.appendChild(box);
      return seg;
    };
    this.swSeg = grab(() => pickSeg(p, st === 2 ? BOARD.sw1 : BOARD.swT, st === 2 ? BOARD.swOn : BOARD.sw, 'sw', (i) => (this.hand(), (this.day = i === 0), this.keep())));
    this.sunSeg = grab(() => pickSeg(p, BOARD.sunT, BOARD.levels, 'sun', (i) => (this.hand(), (this.sun = i as Level), this.keep()), 2));
    this.windSeg = st === 0 ? grab(() => pickSeg(p, BOARD.windT, BOARD.levels, 'wind', (i) => (this.hand(), (this.wind = i as Level), this.keep()), this.wind)) : null;
    if (st > 0) {
      const b = el('div');
      this.qBar = bar(b, BOARD.battery, '#2f9a5a');
      h.appendChild(b);
    } else this.qBar = null;
    this.nowLine = el('p', 'lw-state');
    h.appendChild(this.nowLine);
    const r = el('div', 'lw-row');
    this.tapeB = btn(BOARD.tape, 'tape', () => (this.hand(), this.wrap()));
    this.goB = btn(BOARD.go, 'go', () => (this.hand(), this.go()), 'mk-btn mk-btn-primary lw-go');
    r.append(this.tapeB, this.goB);
    h.appendChild(r);
    this.goNote = el('p', 'mk-exp-note', BOARD.needTape);
    h.append(this.goNote, el('p', 'mk-exp-note', BOARD.dots));
    this.paint();
    this.stageLabels();
    this.look();
  }

  private stageLabels(): void {
    this.stageSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.done[i] ? `${BOARD.stages[i]} · ${BOARD.done}` : BOARD.stages[i]!));
  }
  private partName(p: PartId): string {
    return p === 'sw' && this.stage === 2 ? BOARD.sw1 : BOARD.parts[p];
  }
  private endName(t: Term): string {
    const k = t.startsWith('sw') ? t.slice(2) : t.slice(-1);
    return (t.startsWith('sw') && this.stage === 2 ? BOARD.terms1[k] : BOARD.terms[k]) ?? k;
  }
  private termName(t: Term): string {
    return `${this.partName(partOf(t))} ${this.endName(t)}`;
  }

  /** 전선 목록·단추 꼴 */
  private paint(): void {
    const st = this.stage;
    this.termBox?.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      const t = b.dataset.k!.slice(2) as Term;
      b.classList.toggle('lw-on', this.picked === t);
      b.classList.toggle('lw-blink', this.blink.includes(t));
      b.style.opacity = this.wires.some((w) => w.includes(t)) ? '0.72' : '1';
    });
    const w = this.wireBox;
    if (w) {
      w.innerHTML = '';
      w.appendChild(el('div', 'lw-sec', `${BOARD.wireT} · ${fill(BOARD.wireN, { 수: this.wires.length })}`));
      if (!this.wires.length) w.appendChild(el('p', 'mk-exp-note', BOARD.noWire));
      this.wires.forEach((q, i) => {
        const row = el('div', 'lw-row');
        row.style.cssText = 'align-items:center;flex-wrap:nowrap;margin:2px 0';
        const nm = el('span', '', `${this.termName(q[0])} — ${this.termName(q[1])}`);
        nm.style.cssText = 'flex:1 1 auto;font-size:13px;font-weight:700';
        const b = btn(BOARD.cut, `cut${i}`, () => (this.hand(), this.cut(i)));
        b.style.cssText = 'flex:0 0 auto;padding:5px 9px;white-space:nowrap';
        b.setAttribute('aria-label', `${nm.textContent} ${BOARD.cut}`);
        row.append(nm, b);
        w.appendChild(row);
      });
    }
    this.swSeg?.set(this.day ? 0 : 1);
    this.sunSeg?.set(this.sun);
    this.windSeg?.set(this.wind);
    if (this.goB) this.goB.disabled = !this.taped || this.run > 0;
    if (this.tapeB) this.tapeB.classList.toggle('lw-on', this.taped);
    if (this.goNote) this.goNote.style.display = this.taped ? 'none' : '';
    void st;
  }

  /** 사용자가 손댔다 — 시범·하루 보내기면 멈춘다 */
  private hand(): void {
    if (!this.demo && !this.run) return;
    // 시범이 집어 둔 단자는 내려놓는다(사용자가 누른 단자와 이어지지 않게)
    this.picked = null;
    this.demo = false;
    this.run = 0;
    this.timers = [];
    this.res?.set('', '');
    this.paint();
  }
  /** 날씨·스위치를 바꾸면 앞 결과를 지운다 */
  private keep(): void {
    this.blink = [];
    this.res?.set('', '');
    this.paint();
  }

  // ───── 전선 ─────

  private tap(t: Term): void {
    this.hand();
    this.blink = [];
    if (!this.picked) {
      this.picked = t;
      this.res?.set('info', fill(BOARD.picked, { 단자: this.termName(t) }));
    } else if (this.picked === t) {
      this.picked = null;
      this.res?.set('info', BOARD.sameTerm);
    } else {
      const w: Wire = [this.picked, t];
      this.picked = null;
      this.join(w);
    }
    this.paint();
  }
  private join(w: Wire): void {
    if (this.wires.some((q) => same(q, w))) return void this.res?.set('info', BOARD.dup);
    if (this.wires.length >= MAX_WIRES) return void this.res?.set('bad', fill(BOARD.full, { 수: MAX_WIRES }));
    if (shorts(this.stage, this.wires, w)) return void this.res?.set('bad', BOARD.short);
    this.wires = [...this.wires, w];
    this.taped = false;
    this.res?.set('info', fill(BOARD.joined, { 가: this.termName(w[0]), 나: this.termName(w[1]) }));
  }
  private cut(i: number): void {
    this.wires = this.wires.filter((_, k) => k !== i);
    this.picked = null;
    this.blink = [];
    if (!this.wires.length) this.taped = false;
    this.res?.set('info', BOARD.removed);
    this.paint();
  }
  private wrap(): void {
    if (!this.wires.length) return void this.res?.set('bad', BOARD.noTape);
    this.taped = true;
    this.res?.set('info', BOARD.taped);
    this.paint();
  }

  // ───── 하루 보내기 ─────

  private go(): void {
    if (!this.taped) return;
    this.picked = null;
    this.blink = [];
    this.run = 1;
    this.runT = 0;
    this.q = this.stage ? 0.1 : 0;
    Object.assign(this, TEST.day);
    if (this.stage) this.wind = 0;
    this.res?.set('info', BOARD.goDay);
    this.paint();
  }
  private stepRun(dt: number): void {
    this.runT += dt;
    if (this.runT < (this.run === 1 ? DAY_SEC : NIGHT_SEC)) return;
    const why = judge(this.stage, this.wires, this.run === 2);
    if (why !== 'ok') return this.fail(why);
    if (this.run === 1) {
      this.run = 2;
      this.runT = 0;
      Object.assign(this, TEST.night);
      if (this.stage) this.wind = 0;
      this.res?.set('info', this.stage ? BOARD.goNight2 : BOARD.goNight);
      this.paint();
      return;
    }
    this.run = 0;
    // 시범은 결과만 보여 주고 「됨」 으로 치지 않는다
    if (!this.demo) {
      this.done[this.stage] = true;
      this.stageLabels();
    }
    // 다 이었다는 말은 셋을 정말 다 이었을 때만. 덜 이은 단계가 있으면 그 단계를 알려 준다
    const left = this.done.indexOf(false);
    const next = this.demo ? BOARD.demoEnd : left < 0 ? BOARD.next[2]! : this.stage < 2 && !this.done[this.stage + 1] ? BOARD.next[this.stage]! : fill(BOARD.left, { 단계: BOARD.stages[left]! });
    this.res?.set('ok', `${BOARD.ok[this.stage]} ${next}`);
    this.demo = false;
    this.paint();
  }
  private fail(why: Exclude<Why, 'ok'>): void {
    const night = this.run === 2;
    this.run = 0;
    this.demo = false;
    this.res?.set('bad', why === 'leak' ? BOARD.why.leak[this.stage]! : BOARD.why[why]);
    const ends = loose(this.stage, this.wires);
    const only = (...ps: PartId[]): Term[] => ends.filter((t) => ps.includes(partOf(t)));
    const both = (p: PartId): Term[] => termsOf(p, this.stage);
    this.blink =
      why === 'dayOpen' ? only('solar', 'fan', 'sw').filter((t) => t !== 'swn')
      : why === 'noCharge' ? only('solar', 'batt', 'diode')
      : why === 'nightOpen' ? only(this.stage ? 'batt' : 'wind', 'led', 'sw').filter((t) => t !== 'swd')
      : why === 'fanBack' ? both('fan')
      : why === 'ledBack' ? both('led')
      : why === 'battBack' ? both('batt')
      : why === 'diodeBack' ? both('diode')
      : why === 'leak' ? both('solar')
      : night || why === 'dayLed' || why === 'dayTogether' || why === 'ledAlways' ? both('sw')
      : [];
    this.paint();
  }

  // ───── 시범(지금 단계) ─────

  private startDemo(): void {
    this.render();
    this.wires = [];
    this.demo = true;
    this.res?.set('info', BOARD.demo[this.stage]!);
    this.paint();
    let at = 1;
    for (const w of EXAMPLE[this.stage]!) {
      this.after(at, () => {
        this.picked = w[0];
        this.paint();
      });
      this.after(at + 0.55, () => {
        this.picked = null;
        this.wires = [...this.wires, [...w] as Wire];
        this.paint();
      });
      at += 1;
    }
    this.after(at + 0.4, () => {
      this.taped = true;
      this.paint();
    });
    this.after(at + 1.4, () => this.go());
  }

  // ───── 매 틀 ─────

  private statusText(): string {
    const S = BOARD.st;
    const i = this.sol.i;
    const out: string[] = [];
    if (i.fan < -FAN_MIN) out.push(S.fanBack);
    else if (i.fan > FAN_FAST) out.push(S.fanFast);
    else if (i.fan > FAN_MIN) out.push(S.fanSlow);
    if (i.led > EPS) out.push(S.led);
    if (motoring(i.wind, this.wind)) out.push(S.windMotor);
    if (i.solar > EPS) out.push(this.stage ? S.leak : S.leak0);
    else if (this.stage && i.batt > EPS) out.push(i.batt > 0.1 ? S.charge : S.slow);
    if (this.stage && this.q >= 1) out.push(S.full);
    if (this.stage && this.q <= 0 && this.sun === 0) out.push(S.empty);
    if (!out.length) out.push(this.stage === 0 && this.wind === 1 && !this.day ? S.weak : S.none);
    return `${BOARD.now}: ${out.join(' · ')}`;
  }

  update(dt0: number, t: number): void {
    if (!this.x) return;
    const dt = Math.min(0.05, dt0) * this.fast;
    this.t += dt;
    const due = this.timers.filter((q) => q.at <= this.t);
    if (due.length) {
      this.timers = this.timers.filter((q) => q.at > this.t);
      for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
    }
    if (this.run) this.stepRun(dt);
    // 충전지: 들어오면 차고 나가면 준다. 다 쓰면 그 틀에 바로 꺼진다
    const b = this.sol.i.batt;
    if (this.stage && b) this.q = Math.min(1, Math.max(0, this.q + (b > 0 ? Math.max(0.03, b * (this.run ? 0.5 : 0.3)) : -Math.max(0.03, Math.min(0.25, -b * 1.6))) * dt));
    // 조작 상태가 바뀐 그 틀에 회로를 다시 푼다
    const w = this.world();
    const key = `${w.stage}|${w.wires.map((q) => q.join()).join('|')}|${w.day}|${w.sun}|${w.wind}|${w.q <= 0 ? 0 : w.q >= 1 ? 2 : 1}`;
    if (key !== this.solKey) {
      this.solKey = key;
      this.sol = solve(w);
    }
    const v: BoardView = { stage: this.stage, wires: this.wires, day: this.day, sun: this.sun, wind: this.wind, q: this.q, taped: this.taped, sol: this.sol, picked: this.picked, blink: this.blink };
    this.s.update(dt, t, v);
    if (import.meta.env.DEV) this.check();
    this.qBar?.set(this.q, `${this.q <= 0 ? 0 : Math.max(1, Math.round(this.q * 5))} / 5`);
    const txt = this.statusText();
    if (this.nowLine && this.nowLine.textContent !== txt) this.nowLine.textContent = txt;
  }
}
export type { Pt };
