// telegraph-volta 볼타 더미 쌓기 — 나무 실험대 위의 볼타 더미(아연·소금물 판지·구리 판), 전선, 전선 곁 나침반.
// 전류의 길: 맨 아래 아연(−) → 더미 속 → 맨 위 구리(+) → 전선 → 나침반 위를 지나 → 맨 아래 아연(−) 으로 한 바퀴(닫힌 길).
// 실패(판지 없음·같은 금속·거꾸로 쌓은 칸)는 data.ts 의 까닭 글을 그대로 보인다.

import * as THREE from 'three';
import { type Ctx, type TagBag, deskPlinth, light, ease, clamp01, A_COLOR, OIL } from '../common';
import { A, UI, fill } from '../data';
import { TX } from './text';
import { Exp2, statusBox, btnRow, hint, addPhotos, addNote, Flow, polyPath, polyWire, makeCompass, type Compass } from './ui';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { textSprite } from '../../../../../musk/kit/text';
import { note3d } from '../../../../shared/note';
import { noteEl } from '../../../../shared/note';
import { COMM_PHOTOS } from '../../../photos';
import { photoFrame, photosFor } from '../../../../shared/photo';

export interface Part {
  update(dt: number, t: number): void;
}

const T = A.volta;
const X = -23.5;
const Z = -6.5;
const DESK = 0.9;
const BASE_TOP = DESK + 0.04;
const R = 0.11;
const TH = [0.022, 0.014, 0.022]; // 아연·판지·구리 두께
const CAP = 24;
const Y_WIRE = 1.58;
const PX = X - 0.25;
const CX = X + 0.62;
const CY = 1.5;

/** 0 = 아연, 1 = 소금물 판지, 2 = 구리 */
type Layer = 0 | 1 | 2;

export function buildVolta(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  deskPlinth(c, X, Z, 1.0, 0.62, DESK, 0, true);
  // 받침판(나무)과 유리 막대 셋(더미가 쓰러지지 않게)
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.4), M.woodDark);
  base.position.set(PX, DESK + 0.02, Z);
  c.statics.add(base);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 6), M.glassJar);
    rod.position.set(PX + Math.cos(a) * (R + 0.03), BASE_TOP + 0.31, Z + Math.sin(a) * (R + 0.03));
    c.statics.add(rod);
  }
  // 나침반 받침(나무 기둥)
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, CY - DESK, 12), M.wood);
  post.position.set(CX, DESK + (CY - DESK) / 2, Z);
  c.statics.add(post);
  // 부품 쟁반: 아연 판·구리 판·소금물 판지 더미(눈으로 보는 재료)
  const trayX = X - 0.62;
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.78), M.woodLight);
  tray.position.set(trayX, DESK + 0.0125, Z + 0.0);
  c.statics.add(tray);
  const stacks: [number, number, THREE.Material][] = [
    [-0.26, 0, M.zinc],
    [0, 1, M.paper],
    [0.26, 2, M.copper]
  ];
  for (const [dz, kind, mat] of stacks) {
    const n = 4;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.82, R * 0.82, TH[kind]!, 24), mat);
      d.position.set(trayX, DESK + 0.025 + TH[kind]! * (i + 0.5), Z + dz);
      c.statics.add(d);
    }
  }
  // 소금물 단지와 책 한 권(실험실 소품)
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 16), M.glassJar);
  jar.position.set(X + 0.2, DESK + 0.08, Z + 0.4);
  const jarWater = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.1, 16), c.P.get('tg:brine', () => new THREE.MeshStandardMaterial({ color: 0x9fc8c4, roughness: 0.2, metalness: 0 })));
  jarWater.position.set(X + 0.2, DESK + 0.055, Z + 0.4);
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.19), M.woodDark);
  book.position.set(X + 0.1, DESK + 0.02, Z - 0.42);
  book.rotation.y = 0.3;
  c.statics.add(jar, jarWater, book);
  // 나침반
  const comp: Compass = makeCompass(c, k.root, CX, CY, Z, 0.1);
  // 이름표(정적)
  const L = T.labels;
  tags.add(L.zinc, [trayX - 0.12, DESK + 0.56, Z], { color: A_COLOR });
  tags.add(L.card, [trayX - 0.12, DESK + 0.42, Z], { color: A_COLOR });
  tags.add(L.copper, [trayX - 0.12, DESK + 0.28, Z], { color: A_COLOR });
  tags.add(L.compass, [CX, CY + 0.28, Z + 0.1], { color: A_COLOR });
  tags.add(L.wire, [PX + 0.28, Y_WIRE + 0.1, Z - 0.42], { color: A_COLOR });
  tags.add(L.pile, [PX, 1.88, Z], { color: A_COLOR });
  const sz = note3d('size', c.bright, 0.07);
  sz.position.set(X + 0.55, DESK + 0.1, Z + 0.52);
  k.root.add(sz);
  light(c, [X, 5.6, Z + 1.6], [X, 1.2, Z], { intensity: 170, angle: 0.42, lens: 'warm', color: OIL });

  // ── 더미(층마다 따로 서는 판 — 종류별 InstancedMesh 3개) ──
  const geo = new THREE.CylinderGeometry(R, R, 1, 36);
  const paperWet = c.P.get('tg:cardWet', () => new THREE.MeshStandardMaterial({ color: 0xe6dcc0, roughness: 0.95 }));
  const inst = [new THREE.InstancedMesh(geo, M.zinc, CAP), new THREE.InstancedMesh(geo, paperWet, CAP), new THREE.InstancedMesh(geo, M.copper, CAP)];
  for (const m of inst) {
    m.frustumCulled = false;
    m.count = 0;
    k.root.add(m);
  }
  const wires = new THREE.Group();
  k.root.add(wires);
  const flow = new Flow(10, 0.016, M.current);
  k.root.add(flow.mesh);
  // 떼어 볼 때 이름표(스프라이트)
  const sprites = [L.zinc, L.card, L.copper].map((t) => {
    const s = textSprite(t, 0.05, { size: 48, weight: 800, color: c.bright ? '#1b2230' : '#fff6e0', bg: c.bright ? 'rgba(255,250,238,0.94)' : 'rgba(20,16,10,0.85)', pad: 14, radius: 16 });
    s.visible = false;
    k.root.add(s);
    return s;
  });
  // 사진 액자(표에 사진이 있을 때만)
  const frames: THREE.Group[] = [];
  for (const ph of photosFor(COMM_PHOTOS, T.id)) {
    const f = photoFrame('comm', ph, { width: 0.9, bright: c.bright });
    if (f) {
      f.position.set(X + frames.length * 1.0, 1.8, -13.85);
      k.root.add(f);
      frames.push(f);
    }
  }

  // ── 상태 ──
  let layers: Layer[] = [];
  let mode = 0;
  let goal = T.exp.goal;
  let spread = 0;
  let spreadTo = 0;
  let drop = 0; // 맨 위 판이 내려앉는 거리(애니메이션)
  let queue: Layer[] = [];
  let qT = 0;
  let needleTo = 0;
  let net = 0;
  let wiresTop = -1;
  let demo = false;
  let demoStep = 0;
  let demoT = 0;
  let active = false;
  let ui: { status: ReturnType<typeof statusBox>; card: CardH | null } | null = null;
  const m4 = new THREE.Matrix4();

  function evaluate(): { good: number; flip: number; noCard: boolean; same: boolean } {
    let good = 0;
    let flip = 0;
    let noCard = false;
    for (let i = 0; i + 1 < layers.length; i++) if (layers[i] === 0 && layers[i + 1] === 2) noCard = true;
    for (let i = 0; i + 2 < layers.length; i++) {
      if (layers[i] === 0 && layers[i + 1] === 1 && layers[i + 2] === 2) good++;
      else if (layers[i] === 2 && layers[i + 1] === 1 && layers[i + 2] === 0) flip++;
    }
    const metals = new Set(layers.filter((l) => l !== 1));
    const same = layers.length >= 2 && metals.size === 1 ? true : layers.some((l, i) => i + 2 < layers.length && l === layers[i + 2] && l !== 1 && layers[i + 1] === 1);
    return { good, flip, noCard, same };
  }

  /** 층 i 의 아래 높이 */
  const yOf = (i: number): number => {
    let y = BASE_TOP;
    for (let j = 0; j < i; j++) y += TH[layers[j]!]! + 0.034 * spread;
    return y;
  };
  const topY = (): number => (layers.length ? yOf(layers.length - 1) + TH[layers[layers.length - 1]!]! : BASE_TOP);

  function layout(): void {
    const cnt = [0, 0, 0];
    layers.forEach((t, i) => {
      const y = yOf(i) + TH[t]! / 2 + (i === layers.length - 1 ? drop : 0);
      m4.compose(new THREE.Vector3(PX, y, Z), new THREE.Quaternion(), new THREE.Vector3(1, TH[t]!, 1));
      inst[t]!.setMatrixAt(cnt[t]!++, m4);
    });
    for (let t = 0; t < 3; t++) {
      inst[t]!.count = cnt[t]!;
      inst[t]!.instanceMatrix.needsUpdate = true;
    }
    // 이름표: 가장 위에 놓인 종류별 판 곁
    for (let t = 0; t < 3; t++) {
      let idx = -1;
      for (let i = layers.length - 1; i >= 0; i--) if (layers[i] === t) { idx = i; break; }
      sprites[t]!.visible = spread > 0.15 && idx >= 0 && active;
      if (idx >= 0) sprites[t]!.position.set(PX + 0.34, yOf(idx) + 0.02, Z + 0.1);
    }
  }

  function rebuildWire(): void {
    const top = topY();
    if (Math.abs(top - wiresTop) < 1e-4) return;
    wiresTop = top;
    while (wires.children.length) {
      const o = wires.children[0]!;
      (o as THREE.Mesh).geometry?.dispose();
      wires.remove(o);
    }
    const ext: [number, number, number][] = [
      [PX, top + 0.005, Z],
      [PX, Y_WIRE, Z],
      [PX, Y_WIRE, Z - 0.4],
      [CX, Y_WIRE, Z - 0.4],
      [CX, Y_WIRE, Z + 0.4],
      [PX + 0.19, Y_WIRE, Z + 0.4],
      [PX + 0.19, BASE_TOP, Z + 0.4],
      [PX + 0.19, BASE_TOP, Z],
      [PX, BASE_TOP, Z]
    ];
    wires.add(polyWire(ext, 0.008, M.copper));
    mergeStatic(wires);
    flow.setPath(polyPath([[PX, BASE_TOP, Z], ...ext], false));
  }

  function refresh(msg = true): void {
    const e = evaluate();
    // 거꾸로 쌓은 칸(구리·판지·아연)도 전기를 낸다 — 방향만 반대. 바늘은 합친 값의 부호대로 기운다
    const signed = e.good - e.flip;
    net = Math.max(0, signed);
    needleTo = Math.sign(signed) * clamp01(Math.abs(signed) / 8) * 1.25;
    flow.on = signed !== 0 && active;
    flow.speed = Math.sign(signed) * (0.12 + 0.03 * Math.abs(signed));
    rebuildWire();
    layout();
    if (!ui) return;
    ui.card?.set(fill(UI.cells, { n: e.good }), T.exp.count, '');
    if (!msg) return;
    if (!layers.length) {
      ui.status.set(mode === 0 ? T.exp.easy : T.exp.normal, 'info');
    } else if (e.noCard) {
      ui.status.set(T.exp.failNoCard, 'bad');
    } else if (e.same) {
      ui.status.set(T.exp.failSame, 'bad');
    } else if (e.flip > 0 && e.good === 0) {
      ui.status.set(T.exp.failReverse, 'bad');
    } else if (e.flip > 0) {
      ui.status.set(T.exp.failFlip, 'bad');
    } else if (net >= goal) {
      ui.status.set(`${T.exp.success} · ${T.exp.successMore}`, 'ok');
    } else {
      ui.status.set(`${net}/${goal}`, 'info');
    }
    updateHint();
  }

  let addBtns: HTMLButtonElement[] = [];
  let order: Layer[] = [0, 1, 2];
  function nextNeeded(): Layer {
    const top = layers[layers.length - 1];
    return top === undefined ? 0 : (((top + 1) % 3) as Layer);
  }
  function updateHint(): void {
    const need = nextNeeded();
    addBtns.forEach((b, i) => hint(b, mode === 0 && net < goal && order[i] === need));
  }

  function push(t: Layer): void {
    if (layers.length >= CAP) return;
    layers.push(t);
    drop = 0.2;
    refresh();
  }
  function pushCell(): void {
    const first = nextNeeded();
    const q: Layer[] = [];
    let t = first;
    for (let i = 0; i < 3; i++) {
      q.push(t);
      if (t === 2) break;
      t = ((t + 1) % 3) as Layer;
    }
    queue = q;
    qT = 0;
  }

  function reset(): void {
    layers = [];
    queue = [];
    demo = false;
    drop = 0;
    refresh();
  }

  const exp = new Exp2({
    title: T.exp.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [X + 0.3, 1.95, Z + 3.1], target: [X + 0.35, 1.2, Z] },
    orbit: [1.2, 6],
    build(_x, p) {
      active = true;
      mode = 0;
      goal = T.exp.goal;
      order = [0, 1, 2];
      const ctl = p.choices(TX.levels, (i) => {
        mode = i;
        reset();
        order = i === 0 ? [0, 1, 2] : ([1, 2, 0].sort(() => Math.random() - 0.5) as Layer[]);
        addBtns.forEach((b, j) => (b.textContent = [T.exp.addZinc, T.exp.addCard, T.exp.addCopper][order[j]!]!));
        goalSlider.el.style.display = i === 1 ? '' : 'none';
        goal = i === 1 ? goalSlider.input.valueAsNumber : T.exp.goal;
        refresh();
      });
      void ctl;
      const card = makeCard(p);
      ui = { status: statusBox(p, T.exp.easy), card: card.card };
      addBtns = btnRow(
        p,
        [0, 1, 2].map((j) => ({
          label: [T.exp.addZinc, T.exp.addCard, T.exp.addCopper][j]!,
          onClick: () => {
            if (demo) return;
            const t = order[j]!;
            push(t);
          }
        }))
      );
      btnRow(p, [
        { label: T.exp.oneMore, primary: true, onClick: () => !demo && pushCell() },
        { label: TX.undo, onClick: () => { if (!demo) { layers.pop(); refresh(); } } },
        { label: T.exp.reset, onClick: () => reset() }
      ]);
      const goalSlider = p.slider({ label: TX.goalPick, min: 3, max: 8, step: 1, value: 4, format: (v) => fill(UI.cells, { n: v }), onInput: (v) => { goal = v; refresh(); } });
      goalSlider.el.style.display = 'none';
      p.slider({
        label: UI.explode,
        min: 0,
        max: 100,
        step: 1,
        value: 0,
        format: (v) => `${v}%`,
        ends: UI.explodeEnds,
        onInput: (v) => {
          spreadTo = v / 100;
        }
      });
      btnRow(p, [
        {
          label: TX.demo,
          onClick: () => {
            reset();
            demo = true;
            demoStep = 0;
            demoT = 0;
            ui?.status.set(T.exp.demo, 'info');
          }
        }
      ]);
      addNote(p, 'exp');
      refresh();
    },
    tail(_x, p) {
      const d = p.text(T.also, 'mk-exp-note');
      d.appendChild(noteEl('exp'));
      p.text(T.more, 'mk-exp-note');
      addPhotos(p, T.id);
    },
    update(dt) {
      void dt;
    },
    exit() {
      active = false;
      reset();
      spread = spreadTo = 0;
      layout();
      flow.on = false;
      for (const s of sprites) s.visible = false;
      ui = null;
    }
  });

  c.kit.station({ id: T.id, title: T.title, pos: [X, Z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.0, bubbleY: 2.3, experience: exp });

  return {
    update(dt) {
      if (!active) return;
      spread = ease(spread, spreadTo, dt, 7);
      drop = ease(drop, 0, dt, 9);
      if (queue.length) {
        qT -= dt;
        if (qT <= 0) {
          push(queue.shift()!);
          qT = 0.22;
        }
      }
      if (demo) {
        demoT -= dt;
        if (demoT <= 0) {
          const seq: Layer[] = [0, 1, 2, 0, 1, 2, 0, 1, 2];
          if (demoStep < seq.length) {
            push(seq[demoStep]!);
            demoStep++;
            demoT = 0.7;
            if (demoStep % 3 === 0) ui?.status.set(T.exp.demo, 'info');
          } else demo = false;
        }
      }
      layout();
      comp.set(ease(comp.angle, needleTo, dt, 4));
      flow.update(dt);
    }
  };
}

type CardH = { el: HTMLElement; set(big: string, title: string, note?: string): void };

function makeCard(p: import('../../../../../musk/kit/ui').ExpPanel): { card: CardH } {
  const card = p.card();
  card.set(fill(UI.cells, { n: 0 }), T.exp.count, '');
  return { card };
}
