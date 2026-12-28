// ★ fire-iron-game 「쇠 부리기」 — 넷째 구역 북쪽 마당(크기를 맞춘 큰 노 단면) + 전용 장면 체험.
// 차례: 광석 볶기 → 숯불 → 바람 → 광석·숯 번갈아 → 쇠찌꺼기 빼기 → 남은 숯 태우기 → 꺼내기 → 두드리기.
// 쉬움은 차례가 틀리면 까닭을 말하고 막는다. 보통은 막지 않고(할 수 없는 일만 막는다) 끝난 뒤 까닭을 말한다. 세 번 가운데 두 번이면 숙련.
// 셈은 sim.ts, 장면은 scene.ts, 글은 data.ts 의 X_GAME. 조작 칸은 들어올 때 한 번만 짓고 글과 상태만 바꾼다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import { compileThen } from '../../../../shared/compileThen';
import { type Ctx, type Part, D_COLOR, btn, el, ensureCss, infoInto, light, resultLine } from '../common';
import { GAME, UI, X_GAME as X, fill } from '../data';
import { Flame, Flow, Glow } from '../fx';
import { DEV, Moves, Script, TITLES, addRow, bar, blinkOnly, setText, show, type Bar } from '../kit';
import { COL, join } from '../shape';
import { FURN, bed } from '../d/furnace';
import { ROOM_H, YARD_BACK, YARD_FRONT, YARD_W, YARD_X, type Slot } from '../zone';
import { ORIGIN, SmeltScene, yardFurnace } from './scene';
import { BAND, MAX_ORE, MELT, Smelt, dry } from './sim';

const TMAX = 1650;
const CW = 300;
const CH = 120;

export function buildSmelt(c: Ctx, s: Slot): Part {
  // ── 관 안 마당: 되살린 노의 안지름·높이에 맞춘 단면 ──
  const YZ = (YARD_BACK + YARD_FRONT) / 2 + 0.3;
  const root = new THREE.Group();
  root.name = 'mfire:yard';
  root.position.set(YARD_X, 0, YZ);
  c.kit.root.add(root);
  const big = new THREE.Mesh(yardFurnace(), c.M.vc);
  big.castShadow = big.receiveShadow = true;
  root.add(big);
  const coals = new Glow(root, join([...bed(2.4, 0.07, 0.42, 120, 0.034, COL.charcoal, 610), ...bed(2.4, 0.42, 0.5, 26, 0.03, COL.ore, 640), ...bed(2.4, 0.5, 0.66, 52, 0.034, COL.charcoal, 650), ...bed(2.4, 0.66, 0.73, 24, 0.03, COL.ore, 670), ...bed(2.4, 0.73, 0.84, 34, 0.034, COL.charcoal, 680)]));
  coals.set(0.55);
  const fire = new Flame(root, 7, 0.55, 0.2, 0.5, 31);
  fire.mesh.position.set(0, 2.4 * 0.84, -0.2);
  fire.set(0.8);
  const by = FURN.blow * 2.4;
  const air = new Flow(root, [[-2.0, by, 0.08], [-1.3, by, 0.06], [-0.9, by, 0.05], [-0.56, by, 0.06]], 5, 0x4aa3df, 0.035);
  const gas = [-0.2, 0.2].map((x) => new Flow(root, [[x * 0.6, by + 0.12, 0.08], [x, 1.3, 0.08], [x * 0.8, 2.4, 0.04], [x, 3.0, 0]], 8, 0xff8a2a, 0.03));
  air.on = true;
  for (const g of gas) g.on = true;
  c.kit.collider.addBox(YARD_X, (YARD_BACK + YARD_FRONT) / 2, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.2, YARD_FRONT + 1.8], [YARD_X, 1.1, YZ], { intensity: 150, angle: 0.62, shadow: true, hang: ROOM_H });
  TITLES.add(GAME.title, [YARD_X, 0.42, YARD_FRONT - 0.35], { yaw: 0, color: D_COLOR });

  const scene = new SmeltScene(c);
  c.kit.root.add(scene.group);
  const exp = new SmeltExp(scene);
  c.kit.station({ id: GAME.id, title: GAME.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: GAME.verb, experience: exp, desc: GAME.desc });
  let frames = 0;
  let gone = false;
  DEV.report['fire-iron-game:dry'] = dry;
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen() && c.kit.camera.position.distanceTo(root.position) < 20) {
        const d = Math.min(dt, 0.05);
        fire.update(d);
        air.update(d, 0.5);
        for (const g of gas) g.update(d, 0.4);
      }
      exp.update2(dt);
    },
    dispose() {
      gone = true;
      exp.exit();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게). 들어가면 x.isolate 가 방과 방의 조명을 숨기므로,
 * 그때와 같은 조명 구성을 한순간 만들어 엮기만 시키고 되돌린다. 엮기가 끝나면 작은 그림판(후처리와 같은 꼴)에 두 번 그려 둔다 — 두 번째에 그림자 셰이더까지 갖춰진다.
 */
function warm(c: Ctx, scene: SmeltScene, alive: () => boolean): void {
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
      console.warn('[fire] warm', e);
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
      cam.position.set(ORIGIN.x, 2, ORIGIN.z + 4.2);
      cam.lookAt(ORIGIN.x, 0.8, ORIGIN.z);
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

type Key = keyof typeof X.keys;
const KEYS: Key[] = ['roast', 'light', 'ore', 'coal', 'tap', 'burn', 'take', 'beat', 'keep', 'next'];

class SmeltExp implements Experience {
  private x: ExperienceCtx | null = null;
  private sim = new Smelt();
  private mv = new Moves();
  private script = new Script();
  private easy = true;
  private near = false;
  /** 시범이 채운 상태가 남아 있나 */
  private shown = false;
  /** 이번 시험이 끝났나(좋든 나쁘든) */
  private over = false;
  /** 다 끝났나(쉬움 = 한 번 성공, 보통 = 세 번) */
  private done = false;
  private last = '';
  private trial = 1;
  private wins = 0;
  private heat = 0;
  private told = '';
  private res: ReturnType<typeof resultLine> | null = null;
  private goal: HTMLElement | null = null;
  private slider: { input: HTMLInputElement; set(v: number): void } | null = null;
  private b: Partial<Record<Key, HTMLButtonElement>> = {};
  private viewB: HTMLButtonElement | null = null;
  private tempB: Bar | null = null;
  private coalB: Bar | null = null;
  private oreB: Bar | null = null;
  private bloomB: Bar | null = null;
  private cv: CanvasRenderingContext2D | null = null;
  private lensP: HTMLElement | null = null;
  private lt = 0;
  private drawAt = 0;

  constructor(private s: SmeltScene) {
    DEV.report[GAME.id] = () => ({
      단계: this.stage(), T: Math.round(this.sim.T), 바람: this.sim.wind, 숯: +this.sim.coal.toFixed(2), 쇠: +this.sim.iron.toFixed(2), 고임: +this.sim.pool.toFixed(2), 섞임: +this.sim.mixed.toFixed(2), 넣음: `${this.sim.oreN}/${this.sim.coalN}`,
      두드림: this.sim.beats, 끝: this.over, 다끝: this.done, 시험: this.trial, 덩이: this.wins, busy: this.mv.busy, 시범: this.script.on, res: this.res?.kind()
    });
  }
  isOpen(): boolean {
    return !!this.x;
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    // 빈 점 조명(holdLamp)은 켜지 않는다 — isolate 가 방의 조명을 모두 숨긴다
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(GAME.title, GAME.line);
    this.easy = true;
    this.near = false;
    const how = el('p', 'mk-exp-note', X.levels[0]!);
    p.choices(UI.levels, (i) => {
      this.easy = i === 0;
      setText(how, X.levels[i]!);
      this.restart();
    });
    p.body.appendChild(how);
    this.goal = el('p', 'mfr-tip');
    p.body.appendChild(this.goal);
    const q = p.slider({ label: X.wind, min: 0, max: 4, value: 0, ends: X.windEnds as [string, string], format: (v) => X.winds[v]!, onInput: (v) => this.blow(v) });
    q.input.dataset.k = 'wind';
    this.slider = q;
    this.tempB = bar(p.body, X.temp, [BAND[0] / TMAX, BAND[1] / TMAX]);
    // 쇠가 녹는 온도의 붉은 줄
    const line = el('u');
    Object.assign(line.style, { left: `${(MELT / TMAX) * 100}%`, width: '3px', background: '#d02a1a', borderColor: '#d02a1a' });
    p.body.lastElementChild!.appendChild(line);
    p.body.appendChild(el('p', '', X.marks)).style.fontSize = '13px';
    const mk = (k: Key, cls?: string): HTMLButtonElement => (this.b[k] = btn(X.keys[k], k, () => this.act(() => this.key(k)), cls));
    addRow(p.body, mk('roast'), mk('light'));
    addRow(p.body, mk('ore'), mk('coal'));
    addRow(p.body, mk('tap'), mk('burn'));
    addRow(p.body, mk('take'), mk('beat'));
    addRow(p.body, mk('keep'), mk('next', 'mk-btn mk-btn-primary'));
    this.res = resultLine(p.body);
    this.coalB = bar(p.body, X.coal);
    this.oreB = bar(p.body, X.ore);
    this.bloomB = bar(p.body, X.bloom);
    p.body.appendChild(el('p', 'mfr-sec', X.lens));
    const cv = el('canvas', 'mfr-cv');
    cv.width = CW * 2;
    cv.height = CH * 2;
    cv.style.width = '100%';
    cv.style.borderRadius = '8px';
    p.body.appendChild(cv);
    this.cv = cv.getContext('2d')!;
    this.lensP = el('p', 'mk-exp-note');
    p.body.appendChild(this.lensP);
    this.viewB = btn(X.view, 'view', () => {
      this.near = !this.near;
      this.view();
    });
    addRow(p.body, this.viewB);
    addRow(
      p.body,
      btn(UI.demo, 'demo', () => {
        this.restart();
        this.shown = true;
        this.script.start(this.demoSteps());
      }),
      btn(UI.reset, 'reset', () => this.restart())
    );
    const n = el('p', 'mk-exp-note');
    n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl(X.noteRatio), ` ${X.ratio}`);
    p.body.appendChild(n);
    for (const d of GAME.desc) p.text(d);
    infoInto(p, GAME, D_COLOR);
    this.restart();
    this.view();
  }

  exit(): void {
    if (!this.x) return;
    this.script.stop();
    this.mv.clear();
    this.s.group.visible = false;
    this.x = null;
    this.res = null;
    this.goal = this.lensP = null;
    this.viewB = null;
    this.slider = null;
    this.b = {};
    this.tempB = this.coalB = this.oreB = this.bloomB = null;
    this.cv = null;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    setText(this.viewB, this.near ? X.whole : X.view);
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp < 0.7 ? 1.7 : asp < 1.3 ? 1.3 : 1;
    if (this.near) x.focus({ pos: [ORIGIN.x + 0.1, 0.95, ORIGIN.z + 1.9 * k], target: [ORIGIN.x, 0.62, ORIGIN.z] }, 0.8);
    else x.focus({ pos: [ORIGIN.x + 0.25, 1.75, ORIGIN.z + 4.0 * k], target: [ORIGIN.x, 0.88, ORIGIN.z] }, 0.8);
    x.setOrbitLimits(0.8, 8);
  }

  // ── 상태 ──
  private restart(): void {
    this.script.stop();
    this.shown = false;
    this.done = false;
    this.trial = 1;
    this.wins = 0;
    this.fresh();
    this.res?.set('', '');
  }
  private fresh(): void {
    this.mv.clear();
    this.sim = new Smelt();
    this.over = false;
    this.last = '';
    this.told = '';
    this.heat = 0;
    this.slider?.set(0);
    this.s.rest();
    this.draw();
  }
  private act(f: () => void): void {
    if (this.script.on || this.shown) {
      const note = this.script.on || !this.over ? UI.cut : UI.clean;
      this.restart();
      f();
      if (!this.over) this.res?.set('info', note);
      this.draw();
      return;
    }
    if (this.done) {
      this.res?.set('ok', `${this.last} ${UI.again}`);
      return;
    }
    f();
  }
  private blow(v: number): void {
    this.act(() => {
      this.sim.wind = v;
      this.slider?.set(v);
      this.told = '';
      this.draw();
    });
  }
  /** 쉬움의 차례 번호(X.goal) */
  private stage(): number {
    const s = this.sim;
    if (!s.roasted) return 0;
    if (!s.lit) return 1;
    if (s.out) return 7;
    if (s.burnt) return 6;
    if (s.burning) return 5;
    if (s.oreN === 0 && !s.inBand) return 2;
    if (s.oreN < MAX_ORE || s.coalN < MAX_ORE) return 3;
    // 고인 쇠찌꺼기를 뺀 뒤 태우기
    return s.tapped > 0.5 && s.pool < 0.3 ? 5 : 4;
  }
  /** 이제 흘려 뺄 만큼 고였나(쉬움: 광석이 거의 다 바뀐 뒤) */
  private get ready(): boolean {
    const s = this.sim;
    return s.iron > 0.93 * s.oreN && s.mixed < 0.05 && s.pool > 0.3;
  }
  /** 쉬움: 광석이 다 바뀌기 전에 숯이 거의 다 탔나(이때는 차례와 상관없이 숯부터 넣는다) */
  private get starved(): boolean {
    const s = this.sim;
    const st = this.stage();
    return this.easy && s.lit && s.coal <= 0.5 && (st === 2 || st === 3 || (st === 4 && !this.ready));
  }
  private info(t: string): void {
    this.res?.set('info', t);
  }
  /** 하려던 일이 안 되는 까닭(되면 '') */
  private why(k: Key): string {
    const s = this.sim;
    const N = X.no;
    const E = this.easy;
    if (k === 'roast') return s.roasted ? N.roasted : '';
    if (k === 'light') return s.lit ? N.lit : E && !s.roasted ? N.rawEasy : '';
    if (this.starved && k !== 'coal' && k !== 'beat' && k !== 'keep') return N.noCoal;
    if (k === 'ore' || k === 'coal') {
      if (s.out) return N.out;
      if (!s.lit) return E && !s.roasted ? N.rawEasy : N.notLit;
      if (s.burning) return N.burning;
      if (k === 'ore') {
        if (E && !s.roasted) return N.rawEasy;
        if (s.oreN >= MAX_ORE) return N.enough;
        if (E && s.T < BAND[0]) return N.coldEasy;
        if (E && s.coalN < s.oreN) return N.coalNext;
      } else if (E) {
        // 숯이 거의 다 탔으면 언제든 넣을 수 있다
        if (s.coal > 0.5) {
          if (s.oreN === 0 && s.T < BAND[0]) return N.coldEasy;
          if (s.coalN >= s.oreN) return s.oreN >= MAX_ORE ? N.enough : N.oreNext;
        }
      }
      return s.full ? N.full : '';
    }
    if (k === 'tap') {
      if (s.out) return N.out;
      if (!s.lit) return N.notLit;
      return s.pool > 0.15 && (!E || this.ready) ? '' : N.noSlag;
    }
    if (k === 'burn') {
      if (s.out) return N.out;
      if (!s.lit) return N.notLit;
      if (s.burning) return N.burning;
      if (!s.oreN) return N.noOre;
      if (E && this.stage() < 4) return s.coalN < s.oreN ? N.coalNext : N.oreNext;
      if (E && this.stage() === 4) return this.ready ? N.slagFirst : N.noSlag;
      return s.wind ? '' : N.windFirst;
    }
    if (k === 'take') {
      if (s.out) return N.out;
      if (!s.oreN) return N.noOre;
      if (E && s.pool > 0.3) return N.slagFirst;
      if (!s.burnt && !s.spent) return s.burning ? (s.wind ? N.burning : N.windFirst) : N.burnFirst;
      return '';
    }
    if (k === 'beat' || k === 'keep') return s.out ? '' : N.notOut;
    return '';
  }
  private key(k: Key): void {
    const s = this.sim;
    if (k === 'next') {
      if (this.easy || !this.over) return;
      this.trial++;
      this.fresh();
      this.res?.set('', '');
      return;
    }
    if (this.over) {
      this.info(this.easy ? X.no.overEasy : X.no.over);
      return;
    }
    if (this.mv.busy) {
      this.info(UI.wait);
      return;
    }
    const no = this.why(k);
    if (no) {
      this.res?.set('bad', no);
      return;
    }
    this.info(k === 'keep' ? '' : X.say[k as keyof typeof X.say]);
    this.told = '';
    const end = (): void => this.draw();
    if (k === 'roast')
      this.s.bringRoast(this.mv, () => {
        s.roasted = true;
        this.info(X.say.roasted);
        end();
      });
    else if (k === 'light') s.light();
    else if (k === 'ore' || k === 'coal') {
      this.s.feed(this.mv, k, () => {
        if (k === 'ore') s.addOre();
        else s.addCoal();
        end();
      });
    } else if (k === 'tap') this.s.pour(this.mv, () => {
      s.tap();
      end();
    });
    else if (k === 'burn') s.burning = true;
    else if (k === 'take') {
      s.out = true;
      this.heat = 1;
      this.s.take(this.mv, () => {
        // 덩이를 보고 바로 알 수 있는 까닭은 여기서 말한다
        const f = s.judge(false);
        if (f) this.fail(f);
        end();
      });
    } else if (k === 'beat')
      this.s.hit(this.mv, s.beats, () => {
        s.beats++;
        if (s.beats >= 3) this.finish();
        end();
      });
    else if (k === 'keep') this.finish();
    this.draw();
  }
  private fail(f: keyof typeof X.bad): void {
    this.over = true;
    this.res?.set('bad', X.bad[f]);
    this.last = X.bad[f];
    this.count();
  }
  private finish(): void {
    const f = this.sim.judge(true);
    if (f) return this.fail(f);
    this.over = true;
    this.wins++;
    this.last = this.easy ? X.ok : X.okNormal;
    this.res?.set('ok', this.last);
    if (this.easy) this.done = true;
    this.count();
  }
  /** 보통: 세 번이 끝나면 마무리 말을 잇는다 */
  private count(): void {
    if (this.easy || this.trial < 3) return;
    this.done = true;
    const ok = this.wins >= 2;
    this.last = `${this.last} ${fill(ok ? X.master : X.fall, { 수: this.wins })}`;
    this.res?.set(ok ? 'ok' : 'info', this.last);
  }

  private draw(): void {
    if (!this.x) return;
    const E = this.easy;
    const st = this.stage();
    const s = this.sim;
    let g = E ? fill(X.goal[st]!, { 수: st === 7 ? s.beats : s.oreN }) : fill(X.free, { 수: this.trial, 덩이: this.wins });
    if (E && st === 4 && !this.ready) g = X.no.noSlag;
    if (this.starved) g = X.no.noCoal;
    setText(this.goal, g);
    show(this.goal, !(E && this.over));
    const b = this.b;
    show(b.keep ?? null, !E && s.out && !this.over);
    show(b.next ?? null, !E && this.over && !this.done);
    let on: HTMLElement | null | undefined = null;
    if (E && !this.over && !this.mv.busy) {
      if (st === 0) on = b.roast;
      else if (st === 1) on = b.light;
      else if (this.starved) on = b.coal;
      else if (st === 3) on = s.coalN < s.oreN ? b.coal : s.T >= BAND[0] ? b.ore : null;
      else if (st === 4) on = this.ready ? b.tap : null;
      else if (st === 5) on = s.burning ? null : b.burn;
      else if (st === 6) on = s.pool > 0.3 ? b.tap : b.take;
      else if (st === 7) on = b.beat;
    } else if (!E && this.over && !this.done) on = b.next;
    blinkOnly(KEYS.map((k) => b[k]), on);
    this.slider?.input.classList.toggle('mfr-blink', E && !this.over && ((st === 2 && s.wind < 2) || (st > 2 && st < 6 && !s.wind)));
  }

  private demoSteps(): [number, () => void][] {
    const k = (q: Key) => (): void => this.key(q);
    const w = (v: number) => (): void => {
      this.sim.wind = v;
      this.slider?.set(v);
      this.draw();
    };
    return [
      [0.6, k('roast')], [4, k('light')], [5.2, w(2)],
      [15, k('ore')], [17.4, k('coal')], [19.8, k('ore')], [22.2, k('coal')], [24.6, k('ore')], [27, k('coal')],
      [42, k('tap')], [45, k('burn')], [66, k('take')], [69, k('beat')], [72.5, k('beat')], [76, k('beat')]
    ];
  }

  update(): void {
    // 움직임은 update2 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  update2(dt0: number): void {
    if (!this.x) return;
    const total = Math.min(dt0, 0.05) * DEV.fast;
    const n = Math.max(1, Math.ceil(total / 0.02));
    for (let i = 0; i < n && this.x; i++) {
      const dt = total / n;
      this.script.update(dt);
      this.mv.step(dt);
      if (!this.over) this.sim.step(dt);
      if (this.sim.out) this.heat = Math.max(0, this.heat - dt * 0.05);
    }
    if (!this.x) return;
    this.s.update(total, this.sim, this.sim.out, this.heat);
    this.gauges(total);
  }
  private gauges(dt: number): void {
    const s = this.sim;
    this.tempB?.set(s.T / TMAX, fill(X.tempSay, { 수: (Math.round(s.T / 10) * 10).toLocaleString('en-US') }), s.T > BAND[1] ? 'rgba(224,70,50,.85)' : undefined);
    this.coalB?.set(s.coal / 6, '', 'rgba(90,84,80,.85)');
    const left = s.out ? 0 : s.oreN - s.iron;
    this.oreB?.set(left / MAX_ORE, '', 'rgba(150,70,48,.85)');
    this.bloomB?.set(s.iron / MAX_ORE, '', 'rgba(110,130,150,.9)');
    if (this.easy && !this.over && s.lit && !s.out && !this.mv.busy) {
      // 쉬움: 바람이 너무 세거나 멈췄을 때 한 번씩 알려 준다
      if (s.T > BAND[1] + 20 && this.told !== 'hot') {
        this.told = 'hot';
        this.res?.set('bad', X.no.tooHot);
      } else if (s.burning && !s.burnt && !s.wind && this.told !== 'wind') {
        this.told = 'wind';
        this.res?.set('bad', X.no.windFirst);
      } else if (this.told === 'hot' && s.inBand) {
        this.told = '';
        this.res?.set('', '');
      }
    }
    this.drawAt += dt;
    if (this.drawAt > 0.15) {
      this.drawAt = 0;
      this.draw();
    }
    this.lt += dt;
    this.lens();
  }
  /** 돋보기: 가스가 광석 알갱이의 산소를 떼어 가고 쇠가 남는다 */
  private lens(): void {
    const g = this.cv;
    if (!g) return;
    const s = this.sim;
    setText(this.lensP, X.lensSay[s.gas ? 1 : 0]!);
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.fillStyle = '#fbf4ea';
    g.fillRect(0, 0, CW, CH);
    const dot = (x: number, y: number, r: number, col: string): void => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.strokeStyle = 'rgba(50,40,30,.35)';
      g.lineWidth = 1;
      g.stroke();
    };
    const FE = '#7f868c';
    const OX = '#d8452e';
    const CB = '#2e2a28';
    // 광석 알갱이: 쇠 12 개와 산소 12 개가 붙어 있다
    const cx = 196;
    const cy = 50;
    const taken = Math.round(12 * (s.oreN ? s.iron / s.oreN : 0));
    if (s.oreN) {
      for (let i = 0; i < 12; i++) {
        const x = cx + ((i % 4) - 1.5) * 24;
        const y = cy + (Math.floor(i / 4) - 1) * 24;
        dot(x, y, 10, FE);
      }
      for (let i = taken; i < 12; i++) {
        const x = cx + ((i % 4) - 1.5) * 24 + 11;
        const y = cy + (Math.floor(i / 4) - 1) * 24 + 11;
        dot(x, y, 6, OX);
      }
    }
    // 가스 알갱이(탄소 하나 + 산소 하나)가 다가가 산소를 하나 더 얻어 위로 나간다
    if (s.gas) {
      const work = s.oreN > 0 && taken < 12;
      for (let q = 0; q < 3; q++) {
        const u = (this.lt * 0.28 + q / 3) % 1;
        const y0 = 94 - q * 26;
        const near = work ? cx - 62 : 118;
        const go = Math.min(1, u / 0.55);
        const up = Math.max(0, (u - 0.6) / 0.4);
        const x = 14 + (near - 14) * go - up * 40;
        const y = y0 - up * (y0 + 14);
        dot(x, y, 6, CB);
        dot(x + 9, y - 3, 6, OX);
        if (work && u > 0.58) dot(x - 9, y - 3, 6, OX);
      }
    }
    g.font = `700 10px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const leg: [string, string][] = [[FE, X.lensParts[0]!], [OX, X.lensParts[1]!], [CB, X.lensParts[2]!]];
    let lx = 10;
    g.fillStyle = 'rgba(251,244,234,.9)';
    g.fillRect(0, CH - 18, CW, 18);
    leg.forEach(([c, t], i) => {
      dot(lx + 4, CH - 9, 4, c);
      if (i === 2) {
        dot(lx + 11, CH - 10, 4, OX);
        lx += 7;
      }
      g.fillStyle = '#4a3c30';
      g.fillText(t, lx + 12, CH - 8);
      lx += 24 + g.measureText(t).width;
    });
  }
}
