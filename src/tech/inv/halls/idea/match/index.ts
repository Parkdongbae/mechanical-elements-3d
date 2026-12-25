// ★ idea-match 「기법 맞추기와 더하고 빼 보기」(주인) — 셋째 구역 북쪽 벽 앞 발명 작업실.
// 방 안에는 작업실 겉모습(낮은 판자 칸막이·나무 난간·간판·작은 일곱 칸 선반·작업대)만 두고, [E] 로 들어가면 전용 장면(scene.ts, isolate)에서 체험한다.
// 단계 셋: 1 일곱 칸 읽기(일곱 칸을 다 읽어야 2단계가 열림) → 2 카드 맞추기(세 판 8·7·7장, 칸 × 줄) → 3 더하고 빼 보기(연필·가방·자동차 + 「무엇이 더 편해졌나요?」).
// 실패: 바꾸기↔고치기 · 빌려 오기↔다르게 쓰기 · 다른 칸 · 꼬리표 줄 틀림(교과서↔실제) · 아직 안 열린 단계 · 쓰임 없는 부품 · 자동차에 붙이기 · 뗄 지붕 없음 · 쓰임 틀림 · 쓰임 칸 빈 채 끝내기.
// 「이 칸도 맞아요」: 쪽지 카드(다르게 쓰기 · 더하기). 결과 화면 + 「내가 만든 생각」 서랍(이 기기에만 남음).
// 검증 훅: window.__ideaMatch(개발 중에만).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type ResLine, Marker, Timeline, el, btn, row, resultLine, ensureCss, setHook, infoInto, canvasTex, box, ease, pickOn, IV_COLOR, C_COLOR } from '../common';
import { MATCH, SEVEN_Q, LABEL, STATIONS, UI, fill, type MatchCard, type SevenKey } from '../data';
import { SHOP_X, SHOP_FRONT, SHOP_W, type Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { buildMatchScene, drawShelf, drawStand, drawFly, drawSign, cellPos, ORIGIN, SH, ST, BENCH, BAG_LIFT, DRAWER_Z,COL_W, ROW_H, type MatchScene } from './scene';

const T = MATCH;
const KEYS = SEVEN_Q.map((s) => s.key) as SevenKey[];
const KIND_ROW = { real: 0, book: 1 } as const;
const MINE_KEY = 'tm:inv:idea:mine';

/** 작업실 겉모습 + 전시대 */
export function buildMatchShop(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const x0 = SHOP_X - SHOP_W / 2;
  const x1 = SHOP_X + SHOP_W / 2;
  const back = -11.95;
  const front = SHOP_FRONT;
  const f = new THREE.Group();
  const bx = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material): void => {
    f.add(box(mat, [w, h, d], [x, y, z]));
  };
  // 낮은 판자 칸막이(양옆) + 갓
  for (const x of [x0, x1]) {
    bx(0.12, 1.1, front - back, x, 0.55, (front + back) / 2, M.wood);
    bx(0.18, 0.06, front - back + 0.04, x, 1.13, (front + back) / 2, M.woodDark);
  }
  // 앞 나무 난간(가운데 1.6 m 트임)
  const gap = 1.6;
  const seg = (SHOP_W - gap) / 2;
  for (const sx of [-1, 1]) {
    const cx = SHOP_X + sx * (gap / 2 + seg / 2);
    bx(seg, 0.06, 0.08, cx, 0.95, front, M.wood);
    bx(seg, 0.05, 0.06, cx, 0.5, front, M.wood);
    for (let k = 0; k <= 3; k++) bx(0.07, 1.0, 0.07, cx - seg / 2 + (k * seg) / 3, 0.5, front, M.woodDark);
    c.kit.collider.addBox(cx, front, seg / 2, 0.12);
  }
  for (const x of [x0, x1]) c.kit.collider.addBox(x, (front + back) / 2, 0.12, (front - back) / 2);
  // 간판 기둥 둘
  for (const sx of [-1, 1]) bx(0.1, 3.0, 0.1, SHOP_X + sx * (gap / 2 + 0.1), 1.5, front, M.woodDark);
  // 안: 작은 일곱 칸 선반(색 칸) + 작업대
  bx(3.0, 1.4, 0.3, SHOP_X - 0.9, 1.3, back + 0.2, M.woodDark);
  const cellMats = [M.orange, M.yellow, M.green, M.blue, M.red, M.woodLight, M.paper];
  for (let i = 0; i < 7; i++) {
    for (let r = 0; r < 2; r++) bx(0.36, 0.5, 0.02, SHOP_X - 0.9 - 1.25 + i * 0.415, 1.62 - r * 0.62, back + 0.36, cellMats[i]!);
  }
  bx(1.6, 0.06, 0.7, SHOP_X + 1.6, 0.86, back + 1.4, M.wood);
  for (const dx of [-0.72, 0.72]) for (const dz of [-0.28, 0.28]) bx(0.06, 0.84, 0.06, SHOP_X + 1.6 + dx, 0.42, back + 1.4 + dz, M.woodDark);
  bx(0.5, 0.12, 0.3, SHOP_X + 1.3, 0.95, back + 1.4, M.red);
  bx(0.6, 0.4, 0.22, SHOP_X + 1.9, 1.09, back + 1.4, M.blue);
  c.kit.collider.addBox(SHOP_X - 0.9, back + 0.2, 1.55, 0.2);
  c.kit.collider.addBox(SHOP_X + 1.6, back + 1.4, 0.82, 0.38);
  f.traverse((o) => o.updateMatrix());
  for (const o of [...f.children]) {
    o.updateMatrix();
    c.statics.add(o);
  }
  // 간판(빛나는 판)
  const signTex = canvasTex(1024, 200, (q) => {
    q.fillStyle = '#3a2614';
    roundRect(q, 0, 0, 1024, 200, 22);
    q.fill();
    q.strokeStyle = css(IV_COLOR);
    q.lineWidth = 8;
    roundRect(q, 10, 10, 1004, 180, 16);
    q.stroke();
    q.fillStyle = '#fbf3e4';
    q.font = `900 66px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(`★ ${T.sign}`, 512, 74);
    q.fillStyle = '#ffd27a';
    q.font = `800 40px ${FONT}`;
    q.fillText(T.signSub, 512, 146);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.59), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: c.bright ? 0.5 : 0.9 }));
  sign.position.set(SHOP_X, 2.85, front + 0.07);
  c.kit.root.add(sign);
  tags.add(T.part, [SHOP_X, 2.38, front + 0.08], { color: C_COLOR });
  // 작업실 안 조명
  const lamp = new THREE.SpotLight(0xfff0dc, 300, 0, 0.55, 0.5, 2);
  lamp.position.set(SHOP_X, 4.6, -8.4);
  lamp.target.position.set(SHOP_X, 1.0, -10.6);
  c.kit.root.add(lamp, lamp.target);

  const scene = buildMatchScene(c);
  c.kit.root.add(scene.group);
  const exp = new MatchExp(scene, c);
  c.kit.station({ id: T.id, title: T.title, pos: [s.pos[0], s.pos[1] + 0.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: 2.4, verb: T.verb, experience: exp, desc: T.desc });
  return {
    dispose() {
      exp.exit();
      setHook('__ideaMatch', null);
    }
  };
}

type Stage = 0 | 1 | 2;
type Kind = 'real' | 'book';
interface Placed {
  id: string;
  col: number;
  row: number;
}

class MatchExp implements Experience {
  private x: ExperienceCtx | null = null;
  private host: HTMLElement | null = null;
  private res: ResLine | null = null;
  private stageCtl: { set(i: number): void } | null = null;
  private levelCtl: { set(i: number): void } | null = null;
  private levelHelp: HTMLElement | null = null;
  private stage: Stage = 0;
  private easy = true;
  private read = [false, false, false, false, false, false, false];
  private on = -1;
  private round = 0;
  private placed: Placed[] = [];
  private sel: string | null = null;
  private bad: { col: number; row: number } | null = null;
  private badT = 0;
  private shake: string | null = null;
  private matchDone = false;
  private bench = 0;
  private parts = [new Set<number>(), new Set<number>(), new Set<number>()];
  private used: (number | null)[] = [null, null, null];
  private askBlink = 0;
  private showResult = false;
  private demo = false;
  private tl = new Timeline();
  private marker = new Marker(0.09);
  private flyT = -1;
  private flyFrom = new THREE.Vector3();
  private flyTo = new THREE.Vector3();
  private roofY = 0;
  private drawerZ = 0;
  private drawerT = 0;
  private mineThing = 0;
  private minePart = 0;
  private stopPick: (() => void) | null = null;
  private blinkPhase = false;
  /** 검증용 시간 배속(개발 중만) */
  fast = 1;

  constructor(
    private s: MatchScene,
    private c: Ctx
  ) {
    setHook('__ideaMatch', this);
    s.group.add(this.marker.mesh);
    this.redrawAll();
  }

  // ───── 검증용 ─────
  state(): Record<string, unknown> {
    return {
      open: !!this.x,
      stage: this.stage,
      easy: this.easy,
      read: [...this.read],
      on: this.on,
      round: this.round,
      left: this.roundLeft().length,
      placed: this.placed.map((p) => `${p.id}@${KEYS[p.col]}/${p.row ? 'book' : 'real'}`),
      sel: this.sel,
      matchDone: this.matchDone,
      bench: this.bench,
      parts: this.parts.map((p) => [...p].sort()),
      used: [...this.used],
      result: this.showResult,
      demo: this.demo,
      marker: this.marker.mesh.visible,
      roof: +this.roofY.toFixed(2),
      drawer: +this.drawerZ.toFixed(2),
      mine: this.mineList().length,
      kind: this.res?.kind() ?? '',
      text: this.res?.text() ?? ''
    };
  }
  stageTo(i: number): void {
    this.goStage(i as Stage);
  }
  level(i: number): void {
    this.easy = i === 0;
    this.levelCtl?.set(i);
    this.syncHelp();
    this.render();
    this.redrawAll();
  }

  enter(x: ExperienceCtx): void {
    ensureCss();
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    const p = x.panel;
    p.title(T.title, T.line);
    this.levelCtl = p.choices(T.levels, (i) => this.level(i));
    this.levelHelp = el('p', 'mk-exp-note');
    p.body.appendChild(this.levelHelp);
    this.stageCtl = p.choices(T.stages, (i) => this.goStage(i as Stage));
    this.res = resultLine(p.body);
    this.host = el('div');
    p.body.appendChild(this.host);
    row(p.body, [
      [UI.demo, () => this.runDemo()],
      [UI.reset, () => this.resetAll()]
    ]);
    p.text(T.desc);
    const notes = el('p', 'mk-exp-note');
    notes.append(noteEl('practice'), ' ', noteEl('simple'));
    p.body.appendChild(notes);
    p.text(T.notes, 'mk-exp-note');
    infoInto(p, STATIONS[T.id]);
    this.easy = true;
    this.resetState();
    this.stopPick = this.listenPick();
    this.goStage(0);
  }

  exit(): void {
    if (!this.x) return;
    this.tl.cancel();
    this.stopPick?.();
    this.stopPick = null;
    this.s.group.visible = false;
    this.x = null;
    this.host = null;
    this.res = null;
    this.demo = false;
    this.marker.hide();
    this.s.fly.mesh.visible = false;
  }

  private syncHelp(): void {
    if (!this.levelHelp) return;
    const h = this.stage === 0 ? T.read : this.stage === 1 ? T.match : T.bench;
    this.levelHelp.textContent = this.easy ? h.easy : h.normal;
  }

  private view(): void {
    const x = this.x;
    if (!x) return;
    const o = ORIGIN;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.55 : 1.25;
    const side = asp >= 1.3 ? 0.75 : 0;
    if (this.stage < 2) {
      const tgt: [number, number, number] = [o.x + SH.x + side, 1.3 - (asp < 0.7 ? 0.45 : 0), o.z + SH.z + 0.6];
      x.focus({ pos: [tgt[0], tgt[1] + 0.75 * k, tgt[2] + 4.3 * k], target: tgt }, 0.9);
    } else {
      const tgt: [number, number, number] = [o.x + BENCH.x + side * 0.6, BENCH.top + 0.35 - (asp < 0.7 ? 0.3 : 0), o.z + BENCH.z];
      x.focus({ pos: [tgt[0] - 0.3, tgt[1] + 1.0 * k, tgt[2] + 3.0 * k], target: tgt }, 0.9);
    }
    x.setOrbitLimits(0.8, 6);
  }

  // ───── 상태 ─────

  private resetState(): void {
    this.read.fill(false);
    this.on = -1;
    this.round = 0;
    this.placed = [];
    this.sel = null;
    this.bad = null;
    this.shake = null;
    this.matchDone = false;
    this.bench = 0;
    this.parts = [new Set(), new Set(), new Set()];
    this.used = [null, null, null];
    this.showResult = false;
    this.roofY = 0;
    this.marker.hide();
    this.s.fly.mesh.visible = false;
    this.flyT = -1;
  }
  private resetAll(): void {
    this.tl.cancel();
    this.demo = false;
    const st = this.stage;
    if (st === 0) {
      this.read.fill(false);
      this.on = -1;
    } else if (st === 1) {
      this.round = 0;
      this.placed = [];
      this.sel = null;
      this.matchDone = false;
    } else {
      this.parts = [new Set(), new Set(), new Set()];
      this.used = [null, null, null];
      this.showResult = false;
    }
    this.bad = null;
    this.marker.hide();
    this.res?.set('', '');
    this.render();
    this.redrawAll();
  }

  private goStage(i: Stage, fromDemo = false): void {
    if (!fromDemo) {
      this.tl.cancel();
      this.demo = false;
    }
    // 잠긴 단계: 1단계를 다 읽어야 2·3단계가 열린다
    if (i > 0 && !this.read.every(Boolean)) {
      this.stage = 0;
      this.stageCtl?.set(0);
      this.syncHelp();
      this.render();
      this.redrawAll();
      this.res?.set('bad', T.read.locked, T.read.intro);
      this.view();
      return;
    }
    this.stage = i;
    this.stageCtl?.set(i);
    this.marker.hide();
    this.bad = null;
    this.res?.set('', '');
    this.syncHelp();
    this.render();
    this.redrawAll();
    this.view();
  }

  // ───── 1단계: 일곱 칸 읽기 ─────

  readCell(i: number): void {
    if (this.stage !== 0) return;
    this.on = i;
    this.read[i] = true;
    const q = SEVEN_Q[i]!;
    const n = this.read.filter(Boolean).length;
    if (n === 7) this.res?.set('ok', T.read.ok);
    else this.res?.set('info', `${q.name}${this.easy ? `(${q.word})` : ''}: ${q.q}`, fill(T.read.left, { 수: n }));
    this.render();
    this.redrawAll();
  }

  // ───── 2단계: 카드 맞추기 ─────

  private roundIds(): string[] {
    return T.rounds[this.round] ?? [];
  }
  private roundLeft(): string[] {
    const on = new Set(this.placed.map((p) => p.id));
    return this.roundIds().filter((id) => !on.has(id));
  }
  pick(id: string): void {
    if (this.stage !== 1) return;
    const done = this.placed.find((p) => p.id === id);
    if (done) {
      const cd = card(id);
      if (cd.alt && KEYS[done.col] === cd.alt) this.res?.set('info', T.match.keepAlt.what, T.match.keepAlt.why);
      return;
    }
    if (!this.roundIds().includes(id)) return;
    this.sel = this.sel === id ? null : id;
    this.bad = null;
    this.marker.hide();
    this.render();
    this.redrawAll();
  }
  place(id: string | null, key: SevenKey, kind: Kind): void {
    if (this.stage !== 1) return;
    if (!id) {
      this.res?.set('info', T.match.pickFirst);
      return;
    }
    const cd = card(id);
    const col = KEYS.indexOf(key);
    const rowI = KIND_ROW[kind];
    const keyOk = key === cd.ans || key === cd.alt;
    let fail: { what: string; why: string } | null = null;
    if (keyOk && kind !== cd.kind) fail = cd.kind === 'book' ? T.match.bookToReal : T.match.realToBook;
    else if (!keyOk) {
      const pair = new Set([cd.ans, key]);
      if (pair.has('sub') && pair.has('mod')) fail = T.match.subMod;
      else if (pair.has('borrow') && pair.has('use')) fail = T.match.borrowUse;
      else fail = { what: T.match.other.what, why: fill(T.match.other.why, { 질문: SEVEN_Q[col]!.q }) };
    }
    if (fail) {
      this.bad = { col, row: rowI };
      this.badT = 1.6;
      this.shake = id;
      this.sel = id;
      this.marker.at(this.s.group, cellPos(col, rowI, 1).toArray() as [number, number, number]);
      this.res?.set('bad', fail.what, fail.why);
      this.render();
      this.redrawAll();
      return;
    }
    // 맞음: 카드가 받침에서 칸으로 날아감
    this.bad = null;
    this.marker.hide();
    const k = this.placed.filter((p) => p.col === col && p.row === rowI).length;
    this.placed.push({ id, col, row: rowI });
    this.sel = null;
    this.startFly(id, col, rowI, k);
    if (key === cd.alt) this.res?.set('ok', fill(T.match.alsoOk, { 근거: cd.altWhy ?? '' }), T.match.keepAlt.what);
    else this.res?.set('ok', fill(T.match.placed, { 근거: cd.why }));
    if (!this.roundLeft().length) {
      if (this.round >= T.rounds.length - 1) {
        this.matchDone = true;
        this.res?.set('ok', T.match.ok);
      } else this.res?.set('ok', fill(T.match.roundOk, { 판: T.match.ord[this.round]! }));
    }
    this.render();
    this.redrawAll();
  }
  nextRound(): void {
    if (this.stage !== 1 || this.roundLeft().length || this.round >= T.rounds.length - 1) return;
    this.round++;
    this.sel = null;
    this.res?.set('', '');
    this.render();
    this.redrawAll();
  }
  private startFly(id: string, col: number, rowI: number, k: number): void {
    const i = this.roundIds().indexOf(id);
    const cx = (15 + (i % 4) * ((ST.pw - 30) / 4) + (ST.pw - 30) / 8) / ST.pw;
    const cy = (15 + Math.floor(i / 4) * ((ST.ph - 30) / 2) + (ST.ph - 30) / 4) / ST.ph;
    const local = new THREE.Vector3((cx - 0.5) * ST.w, (0.5 - cy) * ST.h, 0.02);
    local.applyEuler(new THREE.Euler(ST.tilt, 0, 0));
    this.flyFrom.set(ST.x + local.x, ST.y + local.y, ST.z + local.z);
    this.flyTo.copy(cellPos(col, rowI, k));
    this.s.fly.setDraw((q) => drawFly(q, id));
    this.s.fly.mesh.visible = true;
    this.s.fly.mesh.position.copy(this.flyFrom);
    this.flyT = 0;
  }

  // ───── 3단계: 더하고 빼 보기 ─────

  setBench(i: number): void {
    if (this.stage !== 2) return;
    this.bench = i;
    this.showResult = false;
    this.marker.hide();
    this.res?.set('', '');
    this.render();
    this.redrawAll();
  }
  /** 부품: 0 지우개 조각 · 1 바퀴 · 2 끄는 끈 · 3 지붕 떼기 */
  part(i: number): void {
    if (this.stage !== 2) return;
    const b = this.bench;
    const B = T.bench;
    const set = this.parts[b]!;
    this.used[b] = null;
    if (b === 0) {
      if (i === 0) {
        set.add(0);
        this.res?.set('info', B.needUse);
      } else if (i === 3) this.res?.set('bad', B.noRoof.what, B.noRoof.why);
      else this.res?.set('bad', B.noUse.what, B.noUse.why);
    } else if (b === 1) {
      if (i === 1 || i === 2) {
        set.add(i);
        if (set.has(1) && set.has(2)) this.res?.set('info', B.needUse);
        else this.res?.set('info', set.has(1) ? B.halfBag : B.halfBag2);
      } else if (i === 3) this.res?.set('bad', B.noRoof.what, B.noRoof.why);
      else this.res?.set('bad', B.noUse.what, B.noUse.why);
    } else {
      if (i === 3) {
        set.add(3);
        this.res?.set('info', B.needUse);
      } else this.res?.set('bad', B.carAdd.what, B.carAdd.why);
    }
    this.render();
    this.redrawAll();
  }
  undo(): void {
    if (this.stage !== 2) return;
    this.parts[this.bench] = new Set();
    this.used[this.bench] = null;
    this.res?.set('', '');
    this.render();
    this.redrawAll();
  }
  private ready(b: number): boolean {
    const set = this.parts[b]!;
    return b === 0 ? set.has(0) : b === 1 ? set.has(1) && set.has(2) : set.has(3);
  }
  use(i: number): void {
    if (this.stage !== 2) return;
    const b = this.bench;
    const B = T.bench;
    if (!this.ready(b)) {
      this.res?.set('info', B.useFirst);
      return;
    }
    const r = B.rows[b]!;
    if (i !== r.use) {
      this.used[b] = null;
      this.res?.set('bad', B.wrongUse.what, B.wrongUse.why);
      this.render();
      this.redrawAll();
      return;
    }
    this.used[b] = i;
    this.res?.set('ok', fill(B.done, { 쓰임: B.uses[i]! }), r.why);
    this.render();
    this.redrawAll();
  }
  finish(): void {
    if (this.stage !== 2) return;
    const B = T.bench;
    if (this.used[this.bench] === null) {
      this.askBlink = 3;
      this.marker.at(this.s.group, [BENCH.x, BENCH.top + 1.15, BENCH.z - 0.36]);
      this.res?.set('bad', B.emptyEnd.what, B.emptyEnd.why);
      return;
    }
    this.marker.hide();
    this.showResult = true;
    this.res?.set('ok', B.ok);
    this.render();
  }
  mine(thing: number, part: number, text = ''): void {
    const B = T.bench;
    const combo = `${B.mineThings[thing] ?? ''} + ${B.mineParts[part] ?? ''}`;
    const list = this.mineList();
    list.unshift({ combo, text: text.trim().slice(0, 60) });
    try {
      localStorage.setItem(MINE_KEY, JSON.stringify(list.slice(0, 8)));
    } catch {
      /* 저장할 수 없으면 이번만 보여 준다 */
    }
    this.drawerT = 1.6;
    this.res?.set('ok', fill(B.mineSaved, { 조합: combo }));
    this.render();
  }
  private mineList(): { combo: string; text: string }[] {
    try {
      const v = JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]') as unknown;
      return Array.isArray(v) ? (v as { combo: string; text: string }[]).filter((o) => o && typeof o.combo === 'string') : [];
    } catch {
      return [];
    }
  }

  // ───── 시범 ─────

  runDemo(): void {
    this.tl.cancel();
    this.demo = true;
    const st = this.stage;
    if (st === 0) {
      this.read.fill(false);
      this.res?.set('info', T.read.demo);
      for (let i = 0; i < 7; i++) this.tl.add(i ? 0.9 : 0.3, () => this.readCell(i));
    } else if (st === 1) {
      this.round = 0;
      this.placed = [];
      this.matchDone = false;
      this.res?.set('info', T.match.demo);
      this.tl.add(0.6, () => this.pick('m04'));
      this.tl.add(1.0, () => this.place('m04', 'add', 'real'));
      this.tl.add(1.6, () => this.pick('m08'));
      this.tl.add(1.0, () => this.place('m08', 'borrow', 'real'));
    } else {
      this.parts = [new Set(), new Set(), new Set()];
      this.used = [null, null, null];
      this.showResult = false;
      this.res?.set('info', T.bench.demo);
      this.tl.add(0.4, () => this.setBench(0));
      this.tl.add(0.9, () => this.part(0));
      this.tl.add(1.2, () => this.use(0));
    }
    this.tl.add(0.6, () => (this.demo = false));
    this.render();
    this.redrawAll();
  }

  // ───── 화면을 눌러 고르기(선반 칸 · 받침 카드) ─────

  private listenPick(): () => void {
    return pickOn(this.c, [this.s.shelf.mesh, this.s.stand.mesh], (hit) => {
      if (!hit.uv) return;
      const px = hit.uv.x;
      const py = 1 - hit.uv.y;
      if (hit.object === this.s.shelf.mesh) {
        const cx = px * SH.pw - SH.left;
        const cy = py * SH.ph;
        if (cx < 0) return;
        const col = Math.min(6, Math.floor(cx / COL_W));
        if (this.stage === 0) this.readCell(col);
        else if (this.stage === 1 && cy > SH.head) this.place(this.sel, KEYS[col]!, Math.floor((cy - SH.head) / ROW_H) ? 'book' : 'real');
      } else if (this.stage === 1) {
        const i = Math.floor((px * ST.pw - 15) / ((ST.pw - 30) / 4)) + 4 * Math.floor((py * ST.ph - 15) / ((ST.ph - 30) / 2));
        const id = this.roundIds()[i];
        if (id) this.pick(id);
      }
    });
  }

  // ───── 창 ─────

  private render(): void {
    const h = this.host;
    if (!h) return;
    h.replaceChildren();
    if (this.stage === 0) this.renderRead(h);
    else if (this.stage === 1) this.renderMatch(h);
    else this.renderBench(h);
  }
  private renderRead(h: HTMLElement): void {
    h.appendChild(el('p', '', T.read.intro));
    h.appendChild(el('div', 'iv-count', fill(T.read.left, { 수: this.read.filter(Boolean).length })));
    const pick = el('div', 'iv-pick');
    SEVEN_Q.forEach((q, i) => {
      const b = el('button', this.read[i] ? (i === this.on ? 'sel' : 'good') : '', this.easy ? `${q.name} (${q.word})` : q.name);
      b.type = 'button';
      b.addEventListener('click', () => this.readCell(i));
      pick.appendChild(b);
    });
    h.appendChild(pick);
    if (this.on >= 0) h.appendChild(el('div', 'iv-tip', SEVEN_Q[this.on]!.q));
    if (this.read.every(Boolean)) row(h, [[T.stages[1]!, () => this.goStage(1), true]]);
  }
  private renderMatch(h: HTMLElement): void {
    h.appendChild(el('p', '', T.match.intro));
    const left = this.roundLeft();
    h.appendChild(el('div', 'iv-count', fill(T.match.round, { 판: T.match.ord[this.round]!, 수: left.length })));
    const list = el('div', 'iv-cards');
    for (const id of this.roundIds()) {
      const cd = card(id);
      const done = !left.includes(id);
      const b = el('button', done ? 'done' : id === this.sel ? 'sel' : this.shake === id && this.bad ? 'bad' : '');
      b.type = 'button';
      const tagE = el('em', cd.kind === 'book' ? 'book' : '', cd.kind === 'book' ? LABEL.book : LABEL.real);
      b.append(tagE, cd.text);
      if (this.easy && !done) b.append(el('small', '', cd.clue));
      if (done) {
        const p = this.placed.find((q) => q.id === id)!;
        b.append(el('small', '', SEVEN_Q[p.col]!.name));
      }
      b.addEventListener('click', () => this.pick(id));
      list.appendChild(b);
    }
    h.appendChild(list);
    const grid = el('div', 'iv-grid');
    grid.append(el('span'), el('span', 'head', LABEL.real), el('span', 'head', LABEL.book));
    SEVEN_Q.forEach((q, col) => {
      const name = el('b', '', q.name);
      if (this.easy) name.appendChild(el('small', '', q.word));
      grid.appendChild(name);
      for (const kind of ['real', 'book'] as Kind[]) {
        const n = this.placed.filter((p) => p.col === col && p.row === KIND_ROW[kind]).length;
        const isBad = this.bad && this.bad.col === col && this.bad.row === KIND_ROW[kind];
        const b = el('button', isBad ? 'bad' : n ? 'good' : '', n ? fill(T.tags.count, { 수: n }) : '·');
        b.type = 'button';
        b.addEventListener('click', () => this.place(this.sel, q.key, kind));
        grid.appendChild(b);
      }
    });
    h.appendChild(grid);
    if (!left.length && this.round < T.rounds.length - 1) row(h, [[fill(T.match.next, { 판: T.match.ord[this.round + 1]! }), () => this.nextRound(), true]]);
    if (this.matchDone) row(h, [[T.stages[2]!, () => this.goStage(2), true]]);
  }
  private renderBench(h: HTMLElement): void {
    const B = T.bench;
    h.appendChild(el('p', '', B.intro));
    const benches = el('div', 'iv-pick');
    B.names.forEach((n, i) => {
      const b = el('button', i === this.bench ? 'sel' : this.used[i] !== null ? 'good' : '', n);
      b.type = 'button';
      b.addEventListener('click', () => this.setBench(i));
      benches.appendChild(b);
    });
    h.appendChild(benches);
    h.appendChild(el('div', 'iv-sec', MATCH.tags.parts));
    const want = this.bench === 0 ? [0] : this.bench === 1 ? [1, 2] : [3];
    const ps = el('div', 'iv-pick');
    B.parts.forEach((n, i) => {
      const on = this.parts[this.bench]!.has(i);
      const b = el('button', on ? 'good' : this.easy && want.includes(i) ? 'iv-blink' : '', n);
      b.type = 'button';
      b.addEventListener('click', () => this.part(i));
      ps.appendChild(b);
    });
    h.appendChild(ps);
    row(h, [[B.undo, () => this.undo()]]);
    h.appendChild(el('div', 'iv-sec', B.ask));
    const us = el('div', 'iv-pick');
    if (this.askBlink > 0) us.classList.add('iv-blink');
    B.uses.forEach((n, i) => {
      const b = el('button', this.used[this.bench] === i ? 'good' : '', n);
      b.type = 'button';
      b.addEventListener('click', () => this.use(i));
      us.appendChild(b);
    });
    h.appendChild(us);
    row(h, [[UI.finish, () => this.finish(), true]]);
    if (this.showResult) {
      const card = el('div', 'iv-tip');
      card.append(el('b', '', T.result.title), el('br'), T.result.body);
      h.appendChild(card);
      // 「내가 만든 생각」 서랍
      h.appendChild(el('div', 'iv-sec', B.mineTitle));
      h.appendChild(el('p', 'mk-exp-note', B.mineHelp));
      const th = el('div', 'iv-pick');
      B.mineThings.forEach((n, i) => {
        const b = el('button', i === this.mineThing ? 'sel' : '', n);
        b.type = 'button';
        b.addEventListener('click', () => {
          this.mineThing = i;
          this.render();
        });
        th.appendChild(b);
      });
      const pt = el('div', 'iv-pick');
      B.mineParts.forEach((n, i) => {
        const b = el('button', i === this.minePart ? 'sel' : '', n);
        b.type = 'button';
        b.addEventListener('click', () => {
          this.minePart = i;
          this.render();
        });
        pt.appendChild(b);
      });
      const inp = el('input', 'iv-input');
      inp.type = 'text';
      inp.maxLength = 60;
      inp.placeholder = B.mineAsk;
      h.append(th, pt, inp);
      btn(h, B.minePut, () => this.mine(this.mineThing, this.minePart, inp.value), true);
      const list = this.mineList();
      if (!list.length) h.appendChild(el('p', 'mk-exp-note', B.mineEmpty));
      else {
        const ul = el('div', 'iv-cards');
        for (const m of list) {
          const b = el('button', 'done');
          b.type = 'button';
          b.append(el('em', 'mine', LABEL.mine), m.combo);
          if (m.text) b.append(el('small', '', m.text));
          ul.appendChild(b);
        }
        h.appendChild(ul);
      }
    }
  }

  // ───── 3D ─────

  private redrawAll(): void {
    const s = this.s;
    const placedAll = this.stage === 0 ? [] : this.placed;
    s.shelf.setDraw((q) => drawShelf(q, { easy: this.easy, read: this.read, on: this.stage === 0 ? this.on : -1, placed: placedAll.filter((p) => !(this.flyT >= 0 && p === this.placed[this.placed.length - 1])), showRows: this.stage > 0, bad: this.bad, blink: this.blinkPhase }));
    const left = new Set(this.roundLeft());
    s.stand.setDraw((q) => drawStand(q, { ids: this.stage === 1 ? this.roundIds().map((id) => (left.has(id) ? id : null)) : [], sel: this.sel, easy: this.easy, shake: this.shake, flash: this.blinkPhase && !!this.bad }));
    const b = this.bench;
    const r = T.bench.rows[b]!;
    const u = this.used[b];
    s.sign.setDraw((q) => drawSign(q, { name: T.bench.names[b]!, use: u !== null && u !== undefined ? T.bench.uses[u]! : '', kind: u !== null && u !== undefined ? r.kind : '', ask: this.askBlink > 0, blink: this.blinkPhase }));
    s.things.forEach((t, i) => (t.visible = this.stage === 2 && i === b));
    s.eraser.visible = this.parts[0]!.has(0);
    s.wheels.visible = this.parts[1]!.has(1);
    s.things[1]!.position.y = BENCH.top + (s.wheels.visible ? BAG_LIFT : -BAG_LIFT);
    s.cord.visible = this.parts[1]!.has(2);
  }

  /** 체험이 열려 있는 동안 키트가 부른다 */
  update(dt: number, t: number): void {
    if (this.x) this.tick(dt, t);
  }

  tick(dt0: number, t: number): void {
    const dt = dt0 * this.fast;
    this.tl.update(dt);
    this.marker.update(t);
    // 깜빡임(틀린 칸·꼬리표·쓰임 칸)
    const ph = Math.sin(t * 8) > 0;
    if (this.badT > 0) {
      this.badT -= dt;
      if (this.badT <= 0) {
        this.bad = null;
        this.shake = null;
        this.render();
        this.redrawAll();
      }
    }
    if (this.askBlink > 0) {
      this.askBlink -= dt;
      if (this.askBlink <= 0) this.render();
    }
    if (ph !== this.blinkPhase && (this.badT > 0 || this.askBlink > 0)) {
      this.blinkPhase = ph;
      this.redrawAll();
    }
    // 날아가는 카드
    if (this.flyT >= 0) {
      this.flyT += dt / 0.8;
      const u = Math.min(1, this.flyT);
      const m = this.s.fly.mesh;
      m.position.lerpVectors(this.flyFrom, this.flyTo, u);
      m.position.y += Math.sin(u * Math.PI) * 0.35;
      m.rotation.x = ST.tilt * (1 - u);
      if (u >= 1) {
        this.flyT = -1;
        m.visible = false;
        this.redrawAll();
      }
    }
    // 지붕 떼기(위로 들려 옆에 놓임), 서랍
    const roofOff = this.parts[2]!.has(3);
    this.roofY = ease(this.roofY, roofOff ? 1 : 0, dt, 5);
    // 위로 들려 자동차 왼쪽 작업대 위에 눕는다
    this.s.roof.position.set(this.roofY * -0.62, this.roofY * -0.3275 + Math.sin(Math.PI * this.roofY) * 0.4, 0);
    if (this.drawerT > 0) this.drawerT -= dt;
    this.drawerZ = ease(this.drawerZ, this.drawerT > 0 ? 0.32 : 0, dt, 5);
    this.s.drawer.position.z = DRAWER_Z + this.drawerZ;
  }
}

function card(id: string): MatchCard {
  return MATCH.cards.find((m) => m.id === id)!;
}
