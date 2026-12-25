// mass-plastic 「플라스틱과 사출 성형」 — 왼쪽부터 전동기·깔때기·가열 통(앞이 잘려 나사 축이 보인다)·노즐·금형 두 쪽(단면)·여닫는 유압통.
// 컵은 축이 가로인 단면으로: 바닥(노즐 쪽) → 위·아래 옆벽 순서로 채워진다. 움직이는 쪽 금형(안틀)이 물러나면 줄어든 컵이 안틀에 붙어 따라가고,
// 밀어내는 핀이 밀어 아래 받는 판으로 떨어뜨린다. 둘째 탭: 가열판 위 두 재료(열가소성은 다시 물러지고, 열경화성은 그대로).
// 글은 data.ts 의 PLASTIC(M2-142~155, R-08). 10초·크기는 체험용.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, Timeline, el, resultLine, levelRow, row, infoInto, setHook, hangPhoto, focusFit, B_COLOR, clamp01, lerp, ensureCss } from '../common';
import { PLASTIC, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { K, bx, cy, solid, many, put, stage, still, tagsTo, notes, picks, paint, viewAt } from './base';

const T = PLASTIC.exp;
const L = PLASTIC.labels;
/** 통·금형 축 높이, 금형 뒤로 물러난 깊이 */
const AY = 0.5;
/** 고정 쪽 금형의 왼·오른 끝, 컵 길이·반지름·두께 */
const FX0 = -0.16;
const PL = 0.04;
const CLEN = 0.17;
const CR = 0.12;
const CW = 0.028;
/** 다 벌렸을 때 움직이는 쪽이 가는 거리 */
const OPEN = 0.34;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, PLASTIC.title, B_COLOR, 1.24, c.M.glowB);
  const g = st.g;
  const Z = -0.1;

  // ── 고정 부품 ──
  const barrel: THREE.BufferGeometry[] = [];
  // 가열 통(뒤쪽 반 원통) + 가열 띠
  const half = (r: number, len: number, color: number, x: number): THREE.BufferGeometry => {
    const geo = new THREE.CylinderGeometry(r, r, len, 20, 1, true, Math.PI, Math.PI);
    geo.rotateZ(Math.PI / 2);
    return paint(geo, color, x, AY, Z);
  };
  barrel.push(half(0.105, 0.62, K.steelDark, -0.53));
  for (const x of [-0.72, -0.55, -0.38]) barrel.push(half(0.125, 0.07, K.copper, x));
  const barrelMesh = new THREE.Mesh(
    new THREE.BufferGeometry(),
    c.P.get('ms:b:vcDS', () => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.55, side: THREE.DoubleSide }))
  );
  {
    const tmp = new THREE.Group();
    const m = solid(c, tmp, barrel);
    barrelMesh.geometry = m.geometry;
  }
  g.add(barrelMesh);
  const fixed: THREE.BufferGeometry[] = [
    // 바닥 틀·받침
    bx(1.3, 0.06, 0.26, K.iron, -0.55, 0.03, Z - 0.06),
    bx(0.06, AY - 0.1, 0.1, K.iron, -0.74, (AY - 0.1) / 2, Z - 0.08),
    bx(0.06, AY - 0.1, 0.1, K.iron, -0.36, (AY - 0.1) / 2, Z - 0.08),
    // 전동기·기어(나사를 돌린다)
    bx(0.16, 0.2, 0.2, K.steelDark, -0.91, AY, Z),
    cy(0.09, 0.14, K.green, -1.06, AY, Z, 'x'),
    bx(0.14, AY - 0.1, 0.12, K.iron, -0.95, (AY - 0.1) / 2, Z - 0.04),
    // 깔때기
    paint(new THREE.CylinderGeometry(0.17, 0.045, 0.2, 18, 1, true), K.yellow, -0.72, AY + 0.27, Z - 0.02),
    cy(0.045, 0.09, K.yellow, -0.72, AY + 0.14, Z - 0.02),
    // 노즐
    paint(new THREE.CylinderGeometry(0.02, 0.075, 0.07, 14).rotateZ(-Math.PI / 2), K.brass, -0.19, AY, Z),
    // 타이바(금형이 미끄러지는 막대)·끝판·유압통
    cy(0.018, 0.98, K.chrome, 0.32, AY + 0.24, Z - 0.06, 'x'),
    cy(0.018, 0.98, K.chrome, 0.32, AY - 0.24, Z - 0.06, 'x'),
    bx(0.07, 0.62, 0.22, K.blue, 0.83, AY - 0.04, Z - 0.05),
    bx(0.3, 0.14, 0.18, K.blue, 1.0, AY, Z - 0.03),
    bx(0.3, AY - 0.07, 0.1, K.iron, 0.98, (AY - 0.07) / 2, Z - 0.05),
    bx(0.07, AY - 0.3, 0.1, K.iron, FX0 + 0.03, (AY - 0.3) / 2 + 0.01, Z - 0.1),
    // 받는 판(컵이 떨어지는 곳)
    bx(0.44, 0.03, 0.3, K.steel, 0.14, 0.03, Z),
    bx(0.44, 0.07, 0.02, K.steel, 0.14, 0.07, Z + 0.15),
    // 가열판(둘째 탭)
    bx(0.66, 0.06, 0.24, K.steelDark, -0.55, 0.03, 0.5),
    bx(0.24, 0.012, 0.18, K.red, -0.71, 0.066, 0.5),
    bx(0.24, 0.012, 0.18, K.red, -0.39, 0.066, 0.5)
  ];
  still(c, st, fixed);

  // 고정 쪽 금형(바깥 틀) 단면: 컵 바깥 꼴만큼 파이고, 가운데 노즐 구멍
  const profile = (pts: [number, number][][], z0: number, z1: number, color: number): THREE.BufferGeometry => {
    const shapes = pts.map((p) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))));
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: z1 - z0, bevelEnabled: false });
    geo.translate(0, AY, z0);
    return paint(geo, color);
  };
  const xb = PL - CLEN;
  const H = 0.19;
  still(c, st, [
    profile(
      [
        [
          [FX0, 0.012],
          [xb, 0.012],
          [xb, CR],
          [PL, CR],
          [PL, H],
          [FX0, H]
        ],
        [
          [FX0, -0.012],
          [FX0, -H],
          [PL, -H],
          [PL, -CR],
          [xb, -CR],
          [xb, -0.012]
        ]
      ],
      Z - 0.13,
      Z,
      K.steel
    )
  ]);
  // 움직이는 쪽(안틀 + 핀 구멍) — 닫힘 자리 기준
  const core = CR - CW;
  const mold = new THREE.Group();
  g.add(mold);
  solid(c, mold, [
    profile(
      [
        [
          [PL, 0.02],
          [xb + CW, 0.02],
          [xb + CW, core],
          [PL, core],
          [PL, H],
          [PL + 0.19, H],
          [PL + 0.19, 0.02]
        ],
        [
          [PL, -0.02],
          [PL + 0.19, -0.02],
          [PL + 0.19, -H],
          [PL, -H],
          [PL, -core],
          [xb + CW, -core],
          [xb + CW, -0.02]
        ]
      ],
      Z - 0.13,
      Z,
      K.chrome
    )
  ]);
  const piston = many(c, g, [cy(0.04, 1, K.chrome, 0, 0, 0, 'x')], 1);
  const pin = new THREE.Group();
  g.add(pin);
  solid(c, pin, [cy(0.015, 0.36, K.yellow, xb + CW + 0.18, AY, Z - 0.02, 'x'), cy(0.035, 0.014, K.yellow, xb + CW + 0.007, AY, Z - 0.02, 'x')]);

  // ── 나사 축(뒤틀림 띠) ──
  const screw = new THREE.Group();
  g.add(screw);
  const helix = new THREE.CatmullRomCurve3(Array.from({ length: 97 }, (_, i) => new THREE.Vector3(-0.3 + (0.6 * i) / 96, Math.cos((i / 96) * Math.PI * 12) * 0.065, Math.sin((i / 96) * Math.PI * 12) * 0.065)));
  solid(c, screw, [paint(new THREE.TubeGeometry(helix, 160, 0.012, 6), K.chrome), cy(0.032, 0.62, K.steel, 0, 0, 0, 'x'), paint(new THREE.ConeGeometry(0.035, 0.05, 12).rotateZ(-Math.PI / 2), K.steel, 0.33, 0, 0)]);
  // 알갱이(깔때기 → 통 → 녹음)
  const NP = 44;
  const pellets = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.017, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), NP);
  pellets.frustumCulled = false;
  g.add(pellets);
  const RAW = new THREE.Color(0xf0e6c8);
  const MELT = new THREE.Color(0xe86a2a);
  // 녹은 플라스틱(노즐 앞)·흘러나옴
  const plasticMat = c.P.get('ms:b:meltPlastic', () => new THREE.MeshStandardMaterial({ color: 0xe8552a, emissive: 0x6a1a04, emissiveIntensity: 0.7, roughness: 0.4 }));
  const fill = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.012), plasticMat, 5);
  fill.frustumCulled = false;
  g.add(fill);
  const dent = many(c, g, [paint(new THREE.CircleGeometry(1, 16, -Math.PI / 2, Math.PI), K.steel)], 1, new THREE.MeshBasicMaterial({ color: 0x1b1d20 }));
  // 빠져나온 컵(돌림체)
  const cupGeo = new THREE.LatheGeometry(
    [
      [0, 0],
      [CR, 0],
      [CR, CLEN],
      [core, CLEN],
      [core, CW],
      [0, CW]
    ].map(([a, b]) => new THREE.Vector2(a!, b!)),
    28
  );
  const cup = new THREE.Mesh(cupGeo, plasticMat);
  g.add(cup);

  // ── 둘째 탭: 두 재료 ──
  const samples = [new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.11), c.M.plasticRed), new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.11), c.M.woodDark)];
  g.add(...samples);
  const heat = many(c, g, [paint(new THREE.ConeGeometry(0.016, 0.05, 8), K.yellow)], 8, c.M.hot);

  // ── 이름표 ──
  tagsTo(
    tags,
    st,
    s.yaw,
    [
      [L.hopper, -0.74, 0.95, 0.04],
      [L.barrel, -0.55, 0.3, 0.08],
      [L.nozzle, -0.27, 0.69, 0.06],
      [L.mold, 0.06, 0.86, 0.06],
      [L.ejector, 0.56, 0.66, 0.08],
      [L.part, 0.5, 0.1, 0.2]
    ],
    B_COLOR
  );
  // 이름이 길어 조금 작게(왼쪽 것이 체험 화면 밖으로 잘리지 않게)
  tagsTo(
    tags,
    st,
    s.yaw,
    [
      [T.cards[0]!, -0.78, 0.27, 0.5],
      [T.cards[1]!, -0.24, 0.27, 0.5]
    ],
    B_COLOR,
    0.042
  );
  hangPhoto(c, s.id, st.w([0.66, 1.0, -0.62]), s.yaw, 0.5);

  const marker = new Marker(0.07);
  const tl = new Timeline();
  // ── 상태 ──
  let tab = 0;
  let easy = true;
  let fast = 1;
  let active = false;
  let demo = false;
  /** 끝낸 차례 수(0~5) */
  let done = 0;
  /** 지금 움직이는 차례(0~4) · 시간 */
  let anim: { k: number; t: number } | null = null;
  let pins = true;
  let fail: '' | 'open' | 'hold' | 'eject' = '';
  let leakT = 0;
  let card = -1;
  const binned: number[] = [-1, -1];
  let heating = 0;
  let spin = 0;
  let idle = 0;
  let ui: {
    x: ExperienceCtx;
    res: ReturnType<typeof resultLine>;
    t0: HTMLElement;
    t1: HTMLElement;
    steps: ReturnType<typeof picks>;
    pin: ReturnType<typeof picks>;
    cards: ReturnType<typeof picks>;
    bins: ReturnType<typeof picks>;
    meter: { set(k: number, text?: string): void };
    tip: HTMLElement;
  } | null = null;

  const WHY = [T.failOpen, PLASTIC.line, T.failHold, PLASTIC.line, T.failEject];
  const paintUi = (): void => {
    if (!ui) return;
    ui.t0.style.display = tab === 0 ? '' : 'none';
    ui.t1.style.display = tab === 1 ? '' : 'none';
    ui.steps.bs.forEach((b, i) => {
      b.classList.toggle('good', i < done);
      b.classList.toggle('ms-blink', easy && !demo && !anim && i === (fail ? 0 : done));
    });
    ui.pin.set(pins ? 0 : 1);
    const k = ui.res.kind();
    ui.tip.textContent = easy && !demo && !fail && tab === 0 && done < 5 && k !== 'bad' && k !== 'ok' ? WHY[anim ? anim.k : done]! : '';
    ui.meter.set(done / 5, T.clock.replace('{값}', String(done * 2)));
    ui.cards.set(card);
    ui.cards.bs.forEach((b, i) => {
      b.textContent = easy ? `${T.cards[i]} · ${T.cardsEasy[i]}` : T.cards[i]!;
      b.classList.toggle('good', binned[i] === i);
    });
  };
  const viewFor = (): { pos: [number, number, number]; target: [number, number, number] } => (tab === 0 ? viewAt(st, -0.05, 0.45, 2.15, 0.6) : viewAt(st, -0.55, 0.18, 1.7, 0.75));
  const resetMold = (): void => {
    done = 0;
    anim = null;
    fail = '';
    leakT = 0;
    marker.hide();
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    resetMold();
    pins = true;
    card = -1;
    binned[0] = -1;
    binned[1] = -1;
    heating = 0;
    ui?.res.set('', '');
    paintUi();
  };
  const press = (k: number): void => {
    if (anim) return;
    if (done === 5 || fail) {
      if (k !== 0) {
        // 다 만들었거나 잘못된 뒤에는 처음부터 — 눌러도 아무 말이 없지 않게
        ui?.res.set('info', T.again);
        return;
      }
      resetMold();
      ui?.res.set('', '');
    }
    if (k !== done) {
      if (k === 1 && done === 0) {
        fail = 'open';
        leakT = 0.001;
        ui?.res.set('bad', T.failOpen);
        marker.at(g, [PL + 0.02, AY, Z + 0.02]);
      } else if (k === 3 && done === 2) {
        // 누르기(보압)를 건너뛰고 식힘
        fail = 'hold';
        ui?.res.set('bad', T.failHold);
        marker.at(g, [xb + CW / 2, AY - 0.05, Z + 0.03]);
      } else {
        ui?.res.set('info', T.order);
      }
      paintUi();
      return;
    }
    marker.hide();
    ui?.res.set('', '');
    if (k === 4 && !pins) fail = 'eject';
    anim = { k, t: 0 };
    paintUi();
  };
  const DUR = [0.9, 1.6, 1.0, 1.4, 2.0];
  const endStep = (): void => {
    const k = anim!.k;
    anim = null;
    if (k === 4 && fail === 'eject') {
      ui?.res.set('bad', T.failEject);
      marker.at(g, [xb + CW + OPEN, AY, Z + 0.03]);
    } else {
      done = k + 1;
      if (done === 5) ui?.res.set('ok', `${T.ok} ${T.realTime}`);
    }
    paintUi();
  };
  const putBin = (bin: number): void => {
    if (card < 0) {
      ui?.res.set('info', T.needCard);
      return;
    }
    heating = 2.4;
    if (bin === card) {
      binned[card] = bin;
      if (binned[0] === 0 && binned[1] === 1) ui?.res.set('ok', T.thermoOk);
      else ui?.res.set('info', T.cardsEasy[card]!);
    } else {
      binned[card] = -1;
      ui?.res.set('bad', card === 1 ? T.thermoBad : T.cardsEasy[0]!);
    }
    card = -1;
    paintUi();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    paintUi();
    if (tab === 0) {
      [0, 1, 2, 3, 4].forEach((k) => tl.add(k ? DUR[k - 1]! + 0.5 : 0.5, () => press(k)));
      tl.add(DUR[4]! + 0.5, () => {
        demo = false;
        paintUi();
      });
    } else {
      tl.add(0.5, () => {
        card = 0;
        putBin(0);
      });
      tl.add(1.0, () => {
        card = 1;
        putBin(1);
      });
      tl.add(0.5, () => {
        demo = false;
        paintUi();
      });
    }
  };

  const exp = new Exp({
    title: PLASTIC.title,
    line: PLASTIC.line,
    desc: PLASTIC.desc,
    view: viewAt(st, -0.05, 0.45, 2.15, 0.6),
    orbit: [0.8, 4.5],
    build: (x: ExperienceCtx, p) => {
      ensureCss();
      active = true;
      easy = true;
      tab = 0;
      p.choices(T.tabs, (i) => {
        tab = i;
        tl.cancel();
        demo = false;
        ui?.res.set('', '');
        marker.hide();
        paintUi();
        if (ui) focusFit(ui.x, viewFor(), 0.8);
      });
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      const t0 = el('div');
      p.body.appendChild(t0);
      t0.appendChild(el('p', 'ms-sec', T.how));
      const steps = picks(t0, T.steps, (i) => !demo && press(i));
      const pin = picks(t0, T.pins, (i) => {
        if (demo || anim) return;
        pins = i === 0;
        if (fail === 'eject') {
          resetMold();
          ui?.res.set('', '');
        }
        paintUi();
      });
      const meter = p.meter(T.time);
      t0.appendChild(t0.parentElement!.lastElementChild as HTMLElement);
      notes(t0, 'exp'); // 10초는 체험용
      const tip = el('div', 'ms-tip');
      t0.appendChild(tip);
      const t1 = el('div');
      p.body.appendChild(t1);
      const cards = picks(t1, T.cards, (i) => {
        if (demo) return;
        card = i;
        paintUi();
      });
      const bins = picks(t1, T.binsT, (i) => !demo && putBin(i));
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      notes(p.body, 'simple', 'size');
      ui = { x, res, t0, t1, steps, pin, cards, bins, meter, tip };
      reset();
      setHook('__msPlastic', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[PLASTIC.id], B_COLOR),
    exit: () => {
      active = false;
      reset();
      ui = null;
      easy = true;
      tab = 0;
      setHook('__msPlastic', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ tab, done, anim: anim?.k ?? -1, pins, fail, demo, card, binned: [...binned], kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: PLASTIC.id, title: PLASTIC.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + 1.55, experience: exp, desc: PLASTIC.desc });

  const tmp = new THREE.Color();
  const put1 = (i: number, x: number, y: number, w: number, h: number): void => put(fill, i, x, y, Z + 0.008, w > 0.002 && h > 0.002 ? { sx: w, sy: h, sz: 1 } : { s: 0 });
  let t9 = 0;
  const step = (dt: number): void => {
    t9 += dt;
    if (anim) {
      anim.t += dt;
      if (anim.t >= DUR[anim.k]!) endStep();
    }
    const at = anim ? clamp01(anim.t / DUR[anim.k]!) : 0;
    const k = anim ? anim.k : -1;
    // 틀 열림(0 닫힘 ~ 1 다 벌림)
    let openK = done === 0 ? 1 : done === 5 ? 1 : 0;
    if (k === 0) openK = 1 - at;
    if (k === 4) openK = clamp01(at / 0.5);
    if (fail === 'open') openK = 0.12;
    if (fail === 'eject' && !anim) openK = 1;
    const shift = OPEN * openK;
    mold.position.x = shift;
    // 유압통 막대: 끝판(0.8)에서 움직이는 틀 뒤까지
    const a = PL + 0.19 + shift;
    put(piston, 0, (a + 0.81) / 2, AY, Z - 0.03, { sx: Math.max(0.01, 0.81 - a), sy: 1, sz: 1 });
    // 핀: 벌어진 뒤 안틀 앞으로 밀고 나온다
    let push = 0;
    if (k === 4 && pins && at > 0.55) push = Math.sin(clamp01((at - 0.55) / 0.3) * Math.PI) * 0.19;
    pin.position.x = shift - push;
    // 나사: 밀어 넣을 때 앞으로, 식힐 때 돌며 뒤로 물러난다
    let sx = -0.6;
    if (k === 1) sx = -0.6 + 0.06 * at;
    else if (done === 2 || k === 2) sx = -0.54 + (k === 2 ? 0.015 * at : 0);
    else if (k === 3) sx = -0.525 - 0.075 * at;
    else if (done === 3) sx = -0.525;
    if (k === 3 || (!anim && done === 0)) spin += dt * (k === 3 ? 7 : 2);
    screw.position.set(sx, AY, Z);
    screw.rotation.x = spin;
    // 알갱이: 깔때기에서 내려와 통 속을 오른쪽으로 가며 녹는다
    const flow = (t9 * 0.06 + spin * 0.02) % 1;
    for (let i = 0; i < NP; i++) {
      if (i < 14) {
        const u = (i * 0.618) % 1;
        const rr = 0.03 + u * 0.09;
        put(pellets, i, -0.72 + Math.cos(i * 2.4) * rr * 0.9, AY + 0.19 + u * 0.16, Z - 0.02 + Math.sin(i * 2.4) * rr * 0.7, { rx: i, ry: i * 2 });
        pellets.setColorAt(i, RAW);
      } else {
        const u = ((i - 14) / (NP - 14) + flow) % 1;
        const x = -0.72 + u * 0.46;
        const y = u < 0.1 ? AY + 0.16 - u * 2 : AY + Math.cos(i * 2.4 + spin) * 0.05;
        put(pellets, i, x, y, Z + Math.abs(Math.sin(i * 2.4 + spin)) * 0.05, { rx: i, ry: i, s: u > 0.7 ? 1.25 : 1 });
        pellets.setColorAt(i, tmp.copy(RAW).lerp(MELT, clamp01((u - 0.3) / 0.4)));
      }
    }
    if (pellets.instanceColor) pellets.instanceColor.needsUpdate = true;
    // 채움: 노즐 구멍 → 바닥판 → 옆벽
    let f = 0;
    if (k === 1) f = at;
    else if (done >= 2 || k >= 2) f = 1;
    if (done >= 4 && !anim) f = done === 4 ? 1 : 0;
    if (k === 4) f = 1;
    const eject = k === 4 && pins && at > 0.55;
    const inMold = f > 0 && !eject && done < 5 && !(fail === 'eject' && !anim && false);
    const stick = k === 4 || (fail === 'eject' && !anim) ? shift : 0;
    const shrink = done >= 4 || (k === 3 && at > 0.6) || k === 4 ? 0.97 : 1;
    const short = (done === 2 && !anim) || fail === 'hold' ? 0.94 : 1;
    if (inMold) {
      put1(0, (FX0 - 0.06 + xb) / 2 + stick, AY, (xb - FX0 + 0.06) * clamp01(f / 0.25), 0.022);
      const bf = clamp01((f - 0.2) / 0.3);
      put1(1, xb + CW / 2 + stick, AY, CW, 2 * CR * bf * shrink);
      const wf = clamp01((f - 0.5) / 0.5);
      const wl = (CLEN - CW) * wf * short;
      for (const sg of [1, -1]) put1(sg > 0 ? 2 : 3, xb + CW + wl / 2 + stick, AY + sg * (CR - CW / 2) * shrink, wl, CW * shrink);
    } else for (let i = 0; i < 4; i++) put1(i, 0, 0, 0, 0);
    if (fail === 'open') {
      leakT = Math.min(1, leakT + dt * 0.8);
      put1(4, PL + 0.02, AY - 0.1 - 0.1 * leakT, 0.035, 0.2 * leakT);
    } else put1(4, 0, 0, 0, 0);
    // 오목하게 꺼진 자리(보압을 빼면)
    put(dent, 0, xb, AY - 0.05, Z + 0.018, fail === 'hold' ? { s: 0.038 } : { s: 0 });
    // 컵(빠져나온 뒤): 안틀에서 밀려 나와 아래 받는 판으로
    if (eject || done === 5) {
      const u = done === 5 ? 1 : clamp01((at - 0.6) / 0.4);
      const cx = lerp(xb + OPEN, xb + OPEN - 0.18, clamp01(u * 2.5));
      const fall = clamp01((u - 0.35) / 0.65);
      cup.visible = true;
      cup.position.set(lerp(cx, 0.14, fall), lerp(AY, 0.045, fall * fall), Z);
      cup.rotation.z = lerp(-Math.PI / 2, 0, fall);
    } else cup.visible = false;
    // 가열판 위 두 재료
    heating = Math.max(0, heating - dt);
    const hk = heating > 0 ? clamp01(Math.min(2.4 - heating, heating) * 2) : 0;
    samples.forEach((m, i) => {
      const soft = i === 0 ? hk : 0;
      m.scale.set(1 + soft * 0.45, 1 - soft * 0.6, 1 + soft * 0.3);
      m.position.set(i ? -0.39 : -0.71, 0.072 + 0.07 * m.scale.y, 0.5);
    });
    for (let i = 0; i < 8; i++) {
      const bin = i < 4 ? -0.71 : -0.39;
      const off = [-0.09, -0.03, 0.03, 0.09][i % 4]!;
      put(heat, i, bin + off, 0.09, 0.6, hk > 0 ? { s: hk * (0.8 + 0.3 * Math.sin(t9 * 17 + i)) } : { s: 0 });
    }
  };
  pellets.setColorAt(0, RAW);
  step(0);

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      if (!active && !anim) {
        idle += dt;
        if (idle > 1.2) {
          idle = 0;
          if (done >= 5) resetMold();
          else anim = { k: done, t: 0 };
        }
      }
      step(dt);
    },
    dispose() {
      setHook('__msPlastic', null);
    }
  };
}
