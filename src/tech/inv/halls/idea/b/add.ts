// idea-add 「더하기와 빼기」 — 네모 받침 위 연필·가방·자동차, 앞쪽 부품 상자, 뒤쪽 「쓰임」 표시판. 단순하게 그린 모형이에요.
// 체험: 작업대(물건)를 고르고 부품을 붙이거나 지붕을 뗀 뒤 「무엇이 더 편해졌나요?」 칸을 골라 끝내요. 연필+지우개, 가방+바퀴·끄는 끈, 자동차−지붕이 쓰임이 바뀌는 조합.
// 다른 조합은 붙였다가 되돌아가고 까닭을 말해요(「내가 만든 생각」 서랍에 따로 모을 수 있어요). 연필·가방에서 떼기는 「빼기는 교과서의 보기로만」.
// 글은 data.ts 의 ADD.

import * as THREE from 'three';
import { type Ctx, type Part, type ResLine, TagBag, Marker, Board, tag, el, row, btn, resultLine, levelRow, setHook, rigid, frame, frontView, box, cyl, pickOn, Timeline, ease, clamp01, ZONE_COLOR } from '../common';
import { ADD, LABEL, UI, fill } from '../data';
import type { Slot } from '../zone';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { register, cardBtn, fit, flat, settle } from './kit';

const T = ADD.exp;
type Kind = 'eraser' | 'wheels' | 'cord' | 'roof';
const KINDS: Kind[] = ['eraser', 'wheels', 'cord', 'roof'];
/** 작업대마다 쓰임이 바뀌는 부품 */
const NEED: Kind[][] = [['eraser'], ['wheels', 'cord'], ['roof']];
const BX = [-0.84, 0.06, 0.88];
const PART_BOX = new THREE.Vector3(0.06, 0.12, 0.6);
/** 부품이 붙는 자리(물건 좌표) */
const ATTACH: Record<Exclude<Kind, 'roof'>, [number, number, number]> = { eraser: [-0.31, 0.17, 0], wheels: [0, -0.045, 0], cord: [0.18, 0.5, 0.3] };

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, ADD.title, ADD.part, 1.7);
  const g = f.g;
  const M = c.M;
  const color = ZONE_COLOR[s.zone];
  const pink = c.P.get('iv:pinkRubber', () => new THREE.MeshStandardMaterial({ color: 0xe98aa0, roughness: 0.8 }));
  const caseM = c.P.get('iv:bagCloth', () => new THREE.MeshStandardMaterial({ color: 0x3f6e9a, roughness: 0.85 }));

  // ── 연필(받침 두 개 위에 누움, 심이 +x, 지우개는 -x 끝의 홈) ──
  const pencil = new THREE.Group();
  pencil.position.set(BX[0]!, 0, 0.05);
  const pBody = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.54, 6), M.yellow);
    body.rotation.z = Math.PI / 2;
    body.position.set(0, 0.17, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 6), M.woodLight);
    tip.rotation.z = -Math.PI / 2;
    tip.position.set(0.33, 0.17, 0);
    const lead = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.04, 6), M.ink);
    lead.rotation.z = -Math.PI / 2;
    lead.position.set(0.39, 0.17, 0);
    // 지우개를 넣을 끝(나무와 홈)
    pBody.add(body, tip, lead, cyl(M.woodLight, 0.042, 0.008, [-0.273, 0.17, 0], 'x', 6), cyl(M.ink, 0.024, 0.004, [-0.278, 0.17, 0], 'x', 12));
    pBody.add(box(M.woodDark, [0.05, 0.125, 0.14], [-0.16, 0.0625, 0]), box(M.woodDark, [0.05, 0.125, 0.14], [0.16, 0.0625, 0]));
  }
  // 움직이지 않는 것(연필 몸통·자동차 몸체·부품 상자·판 기둥)은 한 묶음으로 합친다
  const fixed = new THREE.Group();
  g.add(fixed);
  pBody.position.copy(pencil.position);
  flat(fixed, pBody);
  const mkEraser = (): THREE.Group => {
    const e = new THREE.Group();
    e.add(cyl(pink, 0.024, 0.1, [-0.31, 0.17, 0], 'x', 14));
    return e;
  };

  // ── 가방(눕지 않은 짐 가방) ──
  const bag = new THREE.Group();
  bag.position.set(BX[1]!, 0, -0.06);
  const bagBody = new THREE.Group();
  bagBody.add(box(caseM, [0.44, 0.44, 0.2], [0, 0.22, 0]), box(M.ink, [0.16, 0.035, 0.05], [0, 0.475, 0]), box(M.ink, [0.025, 0.04, 0.05], [-0.07, 0.45, 0]), box(M.ink, [0.025, 0.04, 0.05], [0.07, 0.45, 0]));
  for (const x of [-0.11, 0.11]) bagBody.add(box(M.woodDark, [0.03, 0.445, 0.205], [x, 0.222, 0]));
  rigid([bagBody]);
  bag.add(bagBody);
  const mkWheels = (): THREE.Group => {
    const w = new THREE.Group();
    for (const x of [-0.17, 0.17])
      for (const z of [-0.065, 0.065]) {
        w.add(cyl(M.rubber, 0.045, 0.034, [x, -0.045, z], 'x', 16), box(M.steel, [0.05, 0.02, 0.03], [x, -0.008, z]));
      }
    rigid([w]);
    return w;
  };
  const mkCord = (): THREE.Group => {
    const g0 = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.14, 0.43, 0.1), new THREE.Vector3(0.17, 0.5, 0.2), new THREE.Vector3(0.19, 0.53, 0.32), new THREE.Vector3(0.2, 0.52, 0.42)]);
    g0.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.012, 6, false), M.red));
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 18), M.red);
    loop.position.set(0.2, 0.52, 0.46);
    loop.rotation.x = Math.PI / 2;
    g0.add(loop);
    rigid([g0]);
    return g0;
  };

  // ── 자동차(몸체 + 바퀴 넷 + 앞 유리 + 지붕) ──
  const car = new THREE.Group();
  car.position.set(BX[2]!, 0, -0.02);
  const carBody = new THREE.Group();
  {
    carBody.add(box(M.green, [0.6, 0.12, 0.3], [0, 0.125, 0]), box(M.green, [0.14, 0.06, 0.28], [0.22, 0.2, 0]));
    for (const x of [-0.19, 0.19])
      for (const z of [-0.16, 0.16]) carBody.add(cyl(M.rubber, 0.068, 0.045, [x, 0.068, z], 'z', 18), cyl(M.steel, 0.028, 0.05, [x, 0.068, z], 'z', 10));
    carBody.add(box(M.woodDark, [0.08, 0.09, 0.2], [-0.09, 0.21, 0]), box(M.woodDark, [0.02, 0.1, 0.2], [-0.135, 0.25, 0]));
    const wind = box(M.steelDark, [0.015, 0.13, 0.28], [0.13, 0.26, 0]);
    wind.rotation.z = 0.35;
    carBody.add(wind);
  }
  carBody.position.copy(car.position);
  flat(fixed, carBody);
  const roof = new THREE.Group();
  roof.add(box(M.green, [0.34, 0.028, 0.3], [-0.06, 0.375, 0]));
  for (const z of [-0.14, 0.14]) roof.add(box(M.green, [0.024, 0.18, 0.02], [-0.22, 0.27, z]), box(M.green, [0.024, 0.075, 0.02], [0.095, 0.325, z]));
  rigid([roof]);
  car.add(roof);
  // 바람(지붕을 떼면)
  const breeze = new THREE.Group();
  const breezeM = c.P.get('iv:breeze', () => new THREE.MeshBasicMaterial({ color: 0x9fd4f0 }));
  const gusts = [0, 1, 2].map((i) => {
    const m = box(breezeM, [0.13, 0.008, 0.008], [0, 0.31 + (i % 2) * 0.07, -0.08 + i * 0.08]);
    breeze.add(m);
    return m;
  });
  breeze.visible = false;
  car.add(breeze);
  g.add(pencil, bag, car);

  // 붙는 부품(맞는 것)과 잘못 붙여 보는 것(따로)
  const parts: { kind: Exclude<Kind, 'roof'>; obj: THREE.Group; owner: number; k: number }[] = [
    { kind: 'eraser', obj: mkEraser(), owner: 0, k: 0 },
    { kind: 'wheels', obj: mkWheels(), owner: 1, k: 0 },
    { kind: 'cord', obj: mkCord(), owner: 1, k: 0 }
  ];
  const owners = [pencil, bag, car];
  for (const p of parts) {
    p.obj.visible = false;
    owners[p.owner]!.add(p.obj);
  }
  const ghosts: Record<Exclude<Kind, 'roof'>, THREE.Group> = { eraser: new THREE.Group(), wheels: new THREE.Group(), cord: new THREE.Group() };
  ghosts.eraser.add(cyl(pink, 0.035, 0.12, [0, 0, 0], 'x', 14));
  for (const x of [-0.07, 0.07]) ghosts.wheels.add(cyl(M.rubber, 0.05, 0.035, [x, 0, 0], 'x', 16));
  ghosts.cord.add(new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 8, 24), M.red));
  for (const q of Object.values(ghosts)) {
    rigid([q]);
    q.visible = false;
    g.add(q);
  }

  // ── 부품 상자 ──
  const bx = new THREE.Group();
  bx.position.copy(PART_BOX).setY(0);
  bx.add(box(M.woodDark, [0.62, 0.02, 0.26], [0, 0.01, 0]));
  for (const z of [-0.13, 0.13]) bx.add(box(M.red, [0.62, 0.09, 0.02], [0, 0.045, z]));
  for (const x of [-0.31, 0.31]) bx.add(box(M.red, [0.02, 0.09, 0.26], [x, 0.045, 0]));
  flat(fixed, bx);
  const inBox: Record<Exclude<Kind, 'roof'>, THREE.Group> = { eraser: new THREE.Group(), wheels: new THREE.Group(), cord: new THREE.Group() };
  inBox.eraser.add(cyl(pink, 0.03, 0.13, [0, 0, 0], 'x', 14));
  for (const x of [-0.05, 0.05]) inBox.wheels.add(cyl(M.rubber, 0.045, 0.034, [x, 0, 0], 'x', 16));
  inBox.cord.add(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 24), M.red));
  inBox.cord.rotation.x = 0;
  (['eraser', 'wheels', 'cord'] as const).forEach((k, i) => {
    const q = inBox[k];
    rigid([q]);
    // 누를 자리(작은 부품이라 넉넉하게)
    q.add(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.17, 0.24), new THREE.MeshBasicMaterial({ visible: false })));
    q.position.set(PART_BOX.x - 0.2 + i * 0.2, 0.09, PART_BOX.z);
    q.userData.part = k;
    g.add(q);
  });

  // ── 고른 작업대 표시(빛 띠) ──
  const pad = new THREE.Group();
  for (const [w, d, x, z] of [
    [0.76, 0.012, 0, 0.27],
    [0.76, 0.012, 0, -0.27],
    [0.012, 0.54, 0.38, 0],
    [0.012, 0.54, -0.38, 0]
  ] as const)
    pad.add(box(M.glow, [w, 0.008, d], [x, 0.005, z]));
  g.add(pad);
  rigid([pad]);
  const hits = BX.map((x, i) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.45), new THREE.MeshBasicMaterial({ visible: false }));
    h.position.set(x, 0.28, -0.02);
    h.userData.bench = i;
    g.add(h);
    return h;
  });

  // ── 「쓰임」 표시판 ──
  fixed.add(box(M.woodDark, [0.045, 0.86, 0.045], [-0.6, 0.43, -0.68]), box(M.woodDark, [0.045, 0.86, 0.045], [0.6, 0.43, -0.68]));
  settle(c, g, fixed);
  let cur = 0;
  let easy = true;
  const got: Set<Kind>[] = [new Set(), new Set(), new Set()];
  const chosen: number[] = [-1, -1, -1];
  const done = [false, false, false];
  let askBlink = 0;
  const board = new Board(
    1024,
    300,
    1.34,
    0.39,
    (q, w, h) => {
      q.fillStyle = '#2f2418';
      roundRect(q, 0, 0, w, h, 26);
      q.fill();
      q.textAlign = 'left';
      q.textBaseline = 'middle';
      q.fillStyle = '#ffd27a';
      q.font = `900 52px ${FONT}`;
      q.fillText(`${ADD.tags.sign} · ${T.benches[cur]!.name}`, 36, 62);
      q.fillStyle = askBlink > 0 && Math.floor(askBlink * 5) % 2 ? 'rgba(255,190,80,.6)' : 'rgba(255,255,255,.12)';
      roundRect(q, 28, 122, w - 56, 150, 20);
      q.fill();
      q.fillStyle = '#fbf3e4';
      q.textAlign = 'center';
      fit(q, done[cur] ? T.benches[cur]!.use : T.ask, w / 2, 198, w - 100, 68, 2);
    },
    0.85
  );
  board.mesh.position.set(0, 0.95, -0.65);
  g.add(board.mesh);

  const small = new TagBag(0.06);
  small.add(ADD.tags.pencil, [BX[0]!, 0.05, 0.3], { color });
  small.add(ADD.tags.bag, [BX[1]! - 0.3, 0.52, -0.06], { color });
  small.add(ADD.tags.car, [BX[2]!, 0.05, 0.34], { color });
  small.add(ADD.tags.box, [PART_BOX.x, 0.24, PART_BOX.z + 0.15], { color });
  small.flush(g, 'iv:add:tags');
  const mkTag = (text: string, pos: [number, number, number]): THREE.Mesh => {
    const t = tag(text, 0.06, color);
    t.position.set(...pos);
    t.visible = false;
    g.add(t);
    return t;
  };
  const eraserTag = mkTag(ADD.tags.eraser, [BX[0]! - 0.3, 0.32, 0.05]);
  const wheelTag = mkTag(ADD.tags.wheel, [BX[1]! - 0.32, 0.05, 0.14]);
  const cordTag = mkTag(ADD.tags.cord, [BX[1]! + 0.2, 0.66, 0.4]);
  const roofTag = mkTag(ADD.tags.roof, [BX[2]!, 0.5, 0]);
  roofTag.visible = true;

  // ── 상태·체험 ──
  const marker = new Marker(0.08);
  const tl = new Timeline();
  const mine: string[] = [];
  let lastCombo = '';
  let ghost: { kind: Exclude<Kind, 'roof'>; t: number; to: THREE.Vector3 } | null = null;
  let demo = false;
  let fast = 1;
  let clock = 0;
  let ui: { res: ResLine; tip: HTMLElement; benches: HTMLButtonElement[]; parts: HTMLElement; uses: HTMLElement; mine: HTMLElement; level: { set(i: number): void } } | null = null;
  let stopPick: (() => void) | null = null;

  const ready = (i: number): boolean => NEED[i]!.every((k) => got[i]!.has(k));
  const paint = (): void => {
    board.redraw();
    roofTag.position.set(BX[2]! + (got[2]!.has('roof') ? -0.06 : 0), got[2]!.has('roof') ? 0.33 : 0.5, got[2]!.has('roof') ? -0.34 : 0);
    if (!ui) return;
    ui.benches.forEach((b, i) => b.classList.toggle('mk-btn-primary', i === cur));
    ui.parts.replaceChildren();
    KINDS.forEach((k, i) => {
      const need = easy && !done[cur] && NEED[cur]!.includes(k) && !got[cur]!.has(k);
      cardBtn(ui!.parts, T.parts[i]!,`${got[cur]!.has(k) ? 'good' : ''} ${need ? 'iv-blink' : ''}`.trim(), () => part(k));
    });
    ui.uses.replaceChildren();
    T.benches.forEach((b, i) => cardBtn(ui!.uses, b.use, done[cur] && i === cur ? 'good' : chosen[cur] === i ? 'sel' : '', () => use(i)));
    ui.mine.replaceChildren();
    if (lastCombo) {
      ui.mine.appendChild(el('div', 'iv-sec', `${LABEL.mine}: ${lastCombo}`));
      btn(ui.mine, T.minePut, () => {
        mine.push(lastCombo);
        ui?.res.set('info', fill(T.mineSaved, { 조합: lastCombo }));
        lastCombo = '';
        paint();
      });
    }
    if (mine.length) {
      ui.mine.appendChild(el('div', 'iv-sec', LABEL.mine));
      const ul = el('ul', 'iv-list');
      for (const m of mine) ul.appendChild(el('li', '', m));
      ui.mine.append(ul, el('p', 'mk-exp-note', T.mine));
    }
    const now = T.benches[cur]!;
    ui.tip.textContent = done[cur] ? `${LABEL[now.label]} · ${now.why}` : '';
  };
  const bench = (i: number): void => {
    cur = i;
    lastCombo = '';
    ghost = null;
    for (const q of Object.values(ghosts)) q.visible = false;
    marker.hide();
    ui?.res.set('info', done[i] ? fill(T.done, { 쓰임: T.benches[i]!.use }) : T.intro);
    paint();
  };
  const part = (k: Kind): void => {
    lastCombo = '';
    const i = cur;
    if (got[i]!.has(k)) return;
    if (NEED[i]!.includes(k)) {
      got[i]!.add(k);
      done[i] = false;
      marker.hide();
      if (i === 1 && !ready(1)) ui?.res.set('info', k === 'wheels' ? T.halfWheel : T.halfCord);
      else ui?.res.set('info', T.ask);
      paint();
      return;
    }
    const at: [number, number, number] = [BX[i]!, i === 0 ? 0.17 : i === 1 ? 0.3 : 0.26, i === 1 ? 0.14 : 0.18];
    marker.at(g, at);
    if (k === 'roof') {
      ui?.res.set('bad', T.noRoof.what, T.noRoof.why);
    } else {
      ghost = { kind: k, t: 0, to: new THREE.Vector3(...at) };
      const msg = i === 2 ? T.carAdd : T.noUse;
      ui?.res.set('bad', msg.what, msg.why);
      // 바퀴가 이미 있는 자동차에 바퀴는 새 조합이 아니에요
      if (!(i === 2 && k === 'wheels')) lastCombo = `${T.benches[i]!.name} + ${T.partNames[k === 'eraser' ? 0 : k === 'wheels' ? 1 : 2]!}`;
    }
    paint();
  };
  const use = (i: number): void => {
    if (!got[cur]!.size) {
      ui?.res.set('info', T.useFirst);
      return;
    }
    chosen[cur] = i;
    done[cur] = false;
    paint();
    finish();
  };
  const finish = (): void => {
    const i = cur;
    if (!ready(i)) {
      if (i === 1 && got[1]!.size) ui?.res.set('info', got[1]!.has('wheels') ? T.halfWheel : T.halfCord);
      else ui?.res.set('info', T.useFirst);
      return;
    }
    if (chosen[i]! < 0) {
      askBlink = 2.4;
      ui?.res.set('bad', T.emptyUse.what, T.emptyUse.why);
      return;
    }
    if (chosen[i] !== i) {
      ui?.res.set('bad', T.wrongUse.what, T.wrongUse.why);
      return;
    }
    done[i] = true;
    marker.hide();
    ui?.res.set('ok', `${fill(T.done, { 쓰임: T.benches[i]!.use })} ${T.ok}`);
    paint();
  };
  const undo = (): void => {
    got[cur]!.clear();
    chosen[cur] = -1;
    done[cur] = false;
    lastCombo = '';
    ghost = null;
    for (const q of Object.values(ghosts)) q.visible = false;
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    for (let i = 0; i < 3; i++) {
      got[i]!.clear();
      chosen[i] = -1;
      done[i] = false;
    }
    mine.length = 0;
    lastCombo = '';
    askBlink = 0;
    ghost = null;
    for (const q of Object.values(ghosts)) q.visible = false;
    for (const p of parts) p.k = 0;
    roofK = 0;
    cur = 0;
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  let roofK = 0;
  const runDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    const seq: [number, Kind[]][] = [
      [0, ['eraser']],
      [1, ['wheels', 'cord']],
      [2, ['roof']]
    ];
    for (const [i, ks] of seq) {
      tl.add(0.8, () => bench(i));
      for (const k of ks) tl.add(0.8, () => part(k));
      tl.add(1.2, () => use(i));
    }
    tl.add(0.5, () => (demo = false));
  };
  const level = (i: number): void => {
    easy = i === 0;
    ui?.level.set(i);
    paint();
  };
  const hook = {
    state: () => ({ easy, cur, got: got.map((x) => [...x]), chosen: [...chosen], done: [...done], mine: [...mine], lastCombo, demo, roofK: +roofK.toFixed(2), parts: parts.map((p) => +p.k.toFixed(2)), kind: ui?.res.kind() ?? '', text: ui?.res.text() ?? '' }),
    bench,
    part,
    use,
    finish,
    undo,
    level,
    demo: runDemo,
    reset,
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    }
  };

  const exp = register(c, s, f, {
    title: ADD.title,
    line: ADD.line,
    desc: ADD.desc,
    view: frontView(f, 2.5, 1.7, 0.4),
    build: (_x, p) => {
      const lv = levelRow(p, T.easy, T.normal, (e) => level(e ? 0 : 1));
      p.text(T.intro, 'mk-exp-note');
      const benches = row(p.body, T.benches.map((b, i) => [b.name, () => bench(i)] as [string, () => void]));
      const res = resultLine(p.body);
      const partsEl = el('div', 'iv-pick');
      p.body.appendChild(partsEl);
      row(p.body, [[T.undo, undo]]);
      p.body.appendChild(el('div', 'iv-sec', T.ask));
      const uses = el('div', 'iv-pick');
      const tip = el('div', 'iv-tip');
      const mineEl = el('div');
      p.body.append(uses, tip, mineEl);
      row(p.body, [
        [UI.finish, finish, true],
        [UI.demo, runDemo],
        [UI.reset, reset]
      ]);
      ui = { res, tip, benches, parts: partsEl, uses, mine: mineEl, level: lv };
      easy = true;
      reset();
      stopPick = pickOn(c, [...hits, ...Object.values(inBox)], (hit) => {
        let o: THREE.Object3D | null = hit.object;
        while (o && o.userData.part === undefined && o.userData.bench === undefined) o = o.parent;
        if (!o) return;
        if (o.userData.part !== undefined) part(o.userData.part as Kind);
        else bench(o.userData.bench as number);
      });
      setHook('__ideaAdd', hook);
    },
    update: (dt0, t) => {
      tl.update(dt0 * fast);
      marker.update(t);
    },
    exit: () => {
      stopPick?.();
      stopPick = null;
      ui = null;
      easy = true;
      reset();
      setHook('__ideaAdd', null);
    }
  });

  const from = new THREE.Vector3();
  return {
    update(dt0) {
      const dt = dt0 * fast;
      clock += dt;
      // 부품이 상자에서 날아와 붙음
      for (const p of parts) {
        const on = got[p.owner]!.has(p.kind);
        p.k = clamp01(p.k + (on ? dt * 1.4 : -dt * 3));
        p.obj.visible = p.k > 0;
        const o = owners[p.owner]!;
        const at = ATTACH[p.kind];
        const u = p.k * p.k * (3 - 2 * p.k);
        from.set(PART_BOX.x - o.position.x - at[0], 0.12 - at[1], PART_BOX.z - o.position.z - at[2]).multiplyScalar(1 - u);
        p.obj.position.copy(from);
        p.obj.position.y += Math.sin(u * Math.PI) * 0.35;
      }
      eraserTag.visible = parts[0]!.k >= 1;
      wheelTag.visible = parts[1]!.k >= 1;
      cordTag.visible = parts[2]!.k >= 1;
      // 바퀴가 붙으면 가방이 바퀴 위에 올라서고, 끈까지 있으면 끌려 감
      const w = parts[1]!.k;
      bag.position.y = 0.09 * w * w * (3 - 2 * w);
      const rolls = parts[1]!.k >= 1 && parts[2]!.k >= 1;
      bag.position.z = ease(bag.position.z, rolls ? -0.06 + Math.sin(clock * 1.6) * 0.07 : -0.06, dt, 6);
      // 지붕: 들려서 뒤쪽 바닥에 놓임
      roofK = clamp01(roofK + (got[2]!.has('roof') ? dt * 0.9 : -dt * 2));
      const u = roofK * roofK * (3 - 2 * roofK);
      roof.position.set(-0.06 * u, -0.18 * u + Math.sin(u * Math.PI) * 0.4, -0.36 * u);
      breeze.visible = roofK >= 1;
      if (breeze.visible) gusts.forEach((m, i) => (m.position.x = 0.34 - ((clock * 0.7 + i * 0.23) % 0.68)));
      // 상자 속 부품: 쉬움이면 쓸 부품이 들썩임
      (['eraser', 'wheels', 'cord'] as const).forEach((k) => {
        const need = !!ui && easy && NEED[cur]!.includes(k) && !got[cur]!.has(k);
        inBox[k].position.y = need ? 0.11 + Math.abs(Math.sin(clock * 4)) * 0.05 : 0.09;
      });
      // 고른 작업대 빛 띠
      pad.position.x = ease(pad.position.x, BX[cur]!, dt, 8);
      // 잘못 붙여 본 부품: 다가갔다가 되돌아감
      if (ghost) {
        ghost.t += dt / 2.2;
        const k = ghost.t < 0.4 ? ghost.t / 0.4 : ghost.t < 0.7 ? 1 : 1 - (ghost.t - 0.7) / 0.3;
        const q = ghosts[ghost.kind];
        q.visible = true;
        q.position.lerpVectors(from.set(PART_BOX.x, 0.15, PART_BOX.z), ghost.to, clamp01(k));
        q.position.y += Math.sin(clamp01(k) * Math.PI) * 0.2;
        if (ghost.t >= 1) {
          q.visible = false;
          ghost = null;
          marker.hide();
        }
      }
      if (askBlink > 0) {
        askBlink -= dt;
        board.redraw();
      }
    },
    dispose() {
      exp.exit();
      setHook('__ideaAdd', null);
    }
  };
}
