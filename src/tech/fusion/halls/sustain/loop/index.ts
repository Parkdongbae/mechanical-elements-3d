// ★ sustain-loop 「되돌려 쓰는 고리 잇기」 — 셋째 구역 북쪽의 고리 마당(물건이 스스로 돈다) + 전용 장면 체험.
// 물건 → 길 카드 → 하는 일 → 돌아갈 곳을 이어 「길 따라가 보기」. 끊긴 곳까지만 가고, 고리가 닫히면 초록으로 바뀐다. 새어 나가는 것도 함께 보인다.
// 규칙은 run.ts, 모형은 scene.ts, 글은 data.ts 의 X_LOOP. 점수·순위는 없다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { compileThen } from '../../../../shared/compileThen';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type Result, C_COLOR, btn, el, ensureCss, infoInto, light, photoStand, resultLine } from '../common';
import { LOOP, UI, X_LOOP as X, fill } from '../data';
import { DEV, Deck, DemoRow, TITLES, addRow } from '../kit';
import { YARD_BACK, YARD_FRONT, YARD_W, YARD_X, roofY, type Slot } from '../zone';
import { Runner, type Plan, chosenEdges, judge } from './run';
import { LoopMap, LoopScene, ORIGIN } from './scene';

/** 마당에서 차례로 보여 줄 [물건, 길] */
const SHOW: [number, number][] = [[0, 0], [1, 3], [2, 1], [3, 2], [0, 2], [1, 1], [2, 3], [3, 0]];

export function buildLoop(c: Ctx, s: Slot): Part {
  const bz = (YARD_BACK + YARD_FRONT) / 2;
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(YARD_X, y, bz);
    m.receiveShadow = true;
    c.statics.add(m);
  };
  put(new THREE.BoxGeometry(6.4, 0.08, 4.2), c.M.plinthTop, 0.055);
  put(new THREE.BoxGeometry(6.5, 0.05, 4.3), c.M.glowC, 0.03);
  const yard = new LoopMap(c, 0.15);
  yard.group.name = 'sustain:yard';
  yard.group.scale.setScalar(0.8);
  yard.group.position.set(YARD_X - 0.1, 0.095, bz - 0.36);
  c.kit.root.add(yard.group);
  const auto = new Runner(yard);
  let show = -1;
  let rest = 0;
  c.kit.collider.addBox(YARD_X, bz, YARD_W / 2, (YARD_FRONT - YARD_BACK) / 2);
  light(c, [YARD_X, 5.0, YARD_FRONT + 1.4], [YARD_X, 0.1, bz], { intensity: 130, angle: 0.72, shadow: true, hang: roofY(YARD_FRONT + 1.4) });
  TITLES.add(LOOP.title, [YARD_X, 0.2, YARD_FRONT + 0.1], { yaw: 0, color: C_COLOR });
  photoStand(c, s, 0, { lx: -1.7, lz: YARD_BACK - s.pos[1] + 0.12, y: 1.75, width: 1.3, index: 0 });
  photoStand(c, s, 0, { lx: 1.7, lz: YARD_BACK - s.pos[1] + 0.12, y: 1.75, width: 1.3, index: 1 });

  const scene = new LoopScene(c);
  c.kit.root.add(scene.group);
  const exp = new LoopExp(scene);
  c.kit.station({ id: LOOP.id, title: LOOP.title, pos: [s.pos[0], s.pos[1]], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, verb: LOOP.verb, experience: exp, desc: LOOP.desc });
  let frames = 0;
  let gone = false;
  DEV.report['sustain-loop:yard'] = () => ({ ...yard.report(), 차례: show });
  // 카드의 모든 짝(물건 4 × 길 5 × 하는 일 6 × 돌아갈 곳 4)을 셈해 본 결과(검증용)
  DEV.report['sustain-loop:all'] = () => {
    const out: Record<string, string> = {};
    for (let thing = 0; thing < 4; thing++)
      for (let way = 0; way < 5; way++)
        for (let work = -1; work < 5; work++)
          for (let dest = -1; dest < 3; dest++) {
            const v = judge({ thing, way, work, dest });
            if (v.kind !== 'bad') out[`${X.things[thing]}·${X.ways[way]}·${X.destShort[dest]}`] = `${v.kind} ${v.text}`;
            else if (!v.text || /\{|undefined/.test(v.text)) out[`빈 글 ${thing}${way}${work}${dest}`] = v.text;
          }
    return out;
  };
  return {
    update(dt) {
      if (frames < 3 && ++frames === 3 && !exp.isOpen()) warm(c, scene, () => !gone && !exp.isOpen());
      if (!exp.isOpen() && c.kit.camera.position.distanceTo(yard.group.position) < 17) {
        const d = Math.min(dt, 0.05);
        if (!auto.on && (rest -= d) <= 0) {
          show = (show + 1) % SHOW.length;
          const [thing, way] = SHOW[show]!;
          auto.go({ thing, way, work: way, dest: way === 2 ? 1 : 0 }, () => (rest = 6));
        }
        auto.update(d);
      }
      exp.update2(dt);
    },
    dispose() {
      gone = true;
      exp.exit();
      yard.dispose();
      scene.map.dispose();
    }
  };
}

/**
 * 체험 장면의 그림 프로그램과 그림을 미리 올려 둔다(처음 들어갈 때 화면이 멈추지 않게). 들어가면 x.isolate 가 방과 방의 조명을 숨기므로,
 * 그때와 같은 조명 구성을 한순간 만들어 엮기만 시키고 되돌린다. 다 엮이면 작은 그림판(후처리와 같은 꼴)에 두 번 그려 둔다 — 두 번째에 그림자 셰이더까지 갖춰진다.
 */
function warm(c: Ctx, scene: LoopScene, alive: () => boolean): void {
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
      console.warn('[sustain] warm', e);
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
      cam.position.set(ORIGIN.x, 5, ORIGIN.z + 5);
      cam.lookAt(ORIGIN.x, 0, ORIGIN.z);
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

class LoopExp implements Experience {
  private x: ExperienceCtx | null = null;
  private easy = true;
  private p: Plan = { thing: 0, way: -1, work: -1, dest: -1 };
  private run: Runner;
  private closed = [false, false, false, false];
  /** 마지막 결과(다시 고르면 지운다) */
  private end = '';
  private near = false;
  private tx = 0;
  private tz = 0;
  private res: Result | null = null;
  private demo = new DemoRow();
  private decks: Deck[] = [];
  private chain: HTMLElement[] = [];
  private count: HTMLElement | null = null;
  private goB: HTMLButtonElement | null = null;
  private viewB: HTMLButtonElement | null = null;
  constructor(private s: LoopScene) {
    this.run = new Runner(s.map);
    DEV.report[LOOP.id] = () => ({ ...this.s.map.report(), 고름: { ...this.p }, 가는중: this.run.on, 닫은고리: this.closed.map(Number), 끝: this.end, result: this.res?.kind(), err: 0 });
  }
  isOpen(): boolean {
    return !!this.x;
  }
  /** 사람이 누른 일: 시범이 돌고 있으면 멈추고 그 자리에서 이어 한다(끝까지 간 시범이면 비우고 시작) */
  private act<A extends unknown[]>(fn: (...a: A) => void): (...a: A) => void {
    return (...a) => {
      this.demo.touch(() => this.restart());
      fn(...a);
    };
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(LOOP.title, LOOP.line);
    this.easy = true;
    this.near = false;
    const help = el('p', 'mk-exp-note', X.easy);
    p.choices(UI.levels, (i) => {
      this.easy = i === 0;
      help.textContent = this.easy ? X.easy : X.normal;
      this.restart();
    });
    p.body.appendChild(help);
    p.text(X.how);
    const make = (k: number, key: string, items: readonly string[], cols: '' | 'two', pick: (i: number) => void): void => {
      p.body.appendChild(el('p', 'ssn-sec', X.heads[k]!));
      const d = new Deck(p.body, key, items.length, this.act(pick), cols);
      items.forEach((t, i) => d.set(i, { text: t }));
      this.decks.push(d);
    };
    make(0, 'thing', X.things, 'two', (i) => this.pickThing(i));
    make(1, 'way', X.ways, '', (i) => this.pick('way', i));
    make(2, 'work', X.works, 'two', (i) => this.pick('work', i));
    make(3, 'dest', X.dests, '', (i) => this.pick('dest', i));
    const row = el('div', 'ssn-chain');
    this.chain = [0, 1, 2, 3].map((i) => {
      if (i) row.append('→');
      const s = el('span');
      row.appendChild(s);
      return s;
    });
    p.body.appendChild(row);
    this.goB = btn(X.go, 'go', this.act(() => (this.run.on ? this.halt() : this.go())), 'mk-btn mk-btn-primary');
    this.viewB = btn(X.near, 'view', () => {
      this.near = !this.near;
      this.view();
    });
    addRow(p.body, this.goB, this.viewB);
    this.count = el('p', 'ssn-count');
    p.body.appendChild(this.count);
    this.res = resultLine(p.body);
    this.demo.build(p.body, () => this.demoSteps(), () => this.restart());
    const n = el('p', 'mk-exp-note');
    n.append(noteEl(X.note), ' ', noteEl(X.noteLeak), ' ', noteEl('simple'));
    p.body.appendChild(n);
    p.text(LOOP.desc);
    infoInto(p, LOOP, C_COLOR);
    this.restart();
    this.view();
  }
  exit(): void {
    if (!this.x) return;
    this.demo.close();
    this.run.home(0);
    this.s.group.visible = false;
    this.x = null;
    this.res = null;
    this.decks = [];
    this.chain = [];
    this.count = null;
    this.goB = this.viewB = null;
  }
  private restart(): void {
    this.demo.stop();
    this.closed = [false, false, false, false];
    this.p = { thing: 0, way: -1, work: -1, dest: -1 };
    this.back();
    this.say('', '');
  }
  private say(kind: 'ok' | 'bad' | 'info' | '', text: string): void {
    this.res?.set(kind, text);
  }
  /** 물건을 「쓰기」로 되돌리고 고른 카드대로 길을 다시 그린다 */
  private back(): void {
    this.end = '';
    this.run.home(this.p.thing, chosenEdges(this.p));
    this.paint();
    if (this.near) this.view();
  }
  private pickThing(i: number): void {
    this.p = { thing: i, way: -1, work: -1, dest: -1 };
    this.back();
    this.say('', '');
  }
  private pick(k: 'way' | 'work' | 'dest', i: number): void {
    this.p[k] = i;
    this.back();
    this.say('', '');
  }
  private halt(): void {
    this.back();
    this.say('', '');
  }
  private go(): void {
    this.end = '';
    this.run.go(this.p, (v) => {
      this.end = v.end;
      let text = v.text;
      if (v.end === 'closed') {
        this.closed[this.p.thing] = true;
        text += ` ${this.closed.every(Boolean) ? X.allDone : X.more}`;
      }
      this.say(v.kind, text);
      this.paint();
    });
    this.say('info', X.walking);
    this.paint();
    if (this.near) this.view();
  }
  private paint(): void {
    const { thing, way, work, dest } = this.p;
    const e = this.easy && !this.run.on && this.end !== 'closed';
    const [dT, dW, dK, dD] = this.decks;
    X.things.forEach((_, i) => dT?.set(i, { cls: i === thing ? 'sel' : this.closed[i] ? 'good' : '' }));
    X.ways.forEach((_, i) => dW?.set(i, { cls: i === way ? 'sel' : '', blink: e && way < 0 && i < 4 && !X.table[thing]![i]!.no }));
    X.works.forEach((_, i) => dK?.set(i, { cls: i === work ? 'sel' : '', blink: e && way >= 0 && work !== way && i === way }));
    const right = way === 4 ? 2 : way === 2 ? 1 : 0;
    X.dests.forEach((_, i) => dD?.set(i, { cls: i === dest ? 'sel' : '', blink: e && way >= 0 && work === way && dest !== right && i === right }));
    const words = [`${X.chainStart} · ${X.things[thing]!}`, X.ways[way], X.works[work], X.destShort[dest]];
    this.chain.forEach((s, i) => {
      s.textContent = words[i] ?? X.empty;
      s.className = words[i] ? (this.end === 'closed' ? 'on' : '') : 'empty';
    });
    if (this.goB) this.goB.textContent = this.run.on ? X.stop : X.go;
    if (this.count) {
      const list = X.things.filter((_, i) => this.closed[i]).join(', ');
      this.count.textContent = this.easy ? (list ? fill(X.closedList, { 글: list }) : '') : fill(X.closed, { 수: this.closed.filter(Boolean).length });
    }
  }
  private view(): void {
    const x = this.x;
    if (!x) return;
    if (this.viewB) this.viewB.textContent = this.near ? X.whole : X.near;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const tall = asp < 0.7;
    if (this.near) {
      this.tx = this.s.map.at.x;
      this.tz = this.s.map.at.z;
      const d = tall ? 3.0 : 2.3;
      x.focus({ pos: [ORIGIN.x + this.tx, 0.7 * d, ORIGIN.z + this.tz + 0.78 * d], target: [ORIGIN.x + this.tx, 0.15, ORIGIN.z + this.tz] }, 0.9);
    } else {
      const d = tall ? 10.2 : asp < 1.3 ? 8.6 : 7.2;
      x.focus({ pos: [ORIGIN.x + 0.15, d * 0.74, ORIGIN.z + 0.5 + d * 0.66], target: [ORIGIN.x + 0.15, 0, ORIGIN.z + 0.5] }, 0.8);
    }
    x.setOrbitLimits(1.2, 13);
  }
  private demoSteps(): [number, () => void][] {
    const out: [number, () => void][] = [];
    let t = 0.8;
    const at = (gap: number, f: () => void): void => {
      out.push([t, f]);
      t += gap;
    };
    at(1.2, () => this.pickThing(0));
    at(1.2, () => this.pick('way', 2));
    at(8.5, () => this.go()); // 하는 일이 비어 끊긴다
    at(1.2, () => this.pick('work', 2));
    at(1.2, () => this.pick('dest', 1));
    at(17, () => this.go());
    at(1.2, () => this.pickThing(1));
    at(1.2, () => this.pick('way', 3));
    at(1.2, () => this.pick('work', 3));
    at(1.2, () => this.pick('dest', 0));
    at(9, () => this.go());
    out.push([t, () => undefined]);
    return out;
  }
  update(): void {
    // 움직임은 update2 에서(관의 update 와 같은 걸음으로 한 번만)
  }
  update2(dt0: number): void {
    if (!this.x) return;
    const total = Math.min(dt0, 0.05) * DEV.fast;
    const n = Math.max(1, Math.ceil(total / 0.02));
    for (let i = 0; i < n; i++) {
      this.demo.update(total / n);
      this.run.update(total / n);
    }
    if (this.near && this.run.on && Math.hypot(this.s.map.at.x - this.tx, this.s.map.at.z - this.tz) > 0.7) this.view();
  }
}
