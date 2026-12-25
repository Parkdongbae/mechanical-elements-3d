// change-rail 「철도와 조립 줄」 — 받침 뒤쪽: 항구(물·부두·기중기) ↔ 선로 다섯 조각 ↔ 공장, 증기 기관차(옆 막대가 바퀴를 돌림)와 짐차.
// 받침 앞쪽: 움직이는 조립 줄(납작 벨트가 두 롤러를 감싸고 돎)과 일꾼 표지 넷, 차대 → 바퀴 → 몸통 → 지붕 차례로 붙는 차 한 대.
// 체험 둘(탭): 「선로 놓기 → 출발」(선로가 끊긴 채 출발하면 실패) · 「조립 줄」(멈춘 자리 조립, 일꾼이 걸어 다니기는 실패).
// 막대의 시간·값은 값 표 그대로(data.ts RAIL), 차가 만들어지는 빠르기의 비(12시간 30분 : 5시간 50분)도 그대로 줄여 쓴다. 3D 자리·크기는 체험용.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, B_COLOR, Exp, Marker, Timeline, beltTexture, box, collapseKeep, cyl, ease, el, flatBelt, frame, frontView, infoInto, levelRow, pickOn, resultLine, rigid, row, setHook } from '../common';
import { RAIL, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { labelAt, sidePhoto, staticGroup } from './util';

const T = RAIL.exp;
/** 선로 줄·조립 줄의 앞뒤 자리 */
const RZ = -0.36;
const LZ = 0.44;
const N = 5;
const PL = 0.28;
const X0 = -0.84;
const pieceX = (i: number): number => X0 + PL * (i + 0.5);
/** 기관차 가운데 x: 처음과 끝, 앞머리까지 거리 */
const LOCO0 = -0.93;
const LOCO1 = 0.62;
const NOSE = 0.12;
const RAIL_Y = 0.075;
const WR = 0.04;
/** 조립 줄 */
const BELT_Y = 0.13;
const CAR0 = -0.86;
const CAR1 = 0.86;
const POSTS = [-0.6, -0.2, 0.2, 0.6];
/** 한 대 만드는 데 걸리는 화면 시간(초): 12시간 30분 : 5시간 50분 = 750 : 350 */
const T_LINE = 3.5;
const T_STOP = (3.5 * 750) / 350;

const tint = (geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = g.attributes.position!.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
const boxG = (hex: number, s: [number, number, number], p: [number, number, number]): THREE.BufferGeometry => tint(new THREE.BoxGeometry(...s).translate(...p), hex);
const cylG = (hex: number, r: number, len: number, p: [number, number, number], axis: 'x' | 'y' | 'z', seg = 14): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return tint(g.translate(...p), hex);
};

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, RAIL.title, undefined, 1.2);
  const g = f.g;
  const M = c.M;
  const sg = staticGroup(c, f);
  const vc = c.P.get('cg:railPaint', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }));

  // ── 정적: 땅·물·부두·기중기·공장·조립 줄 틀 ──
  sg.add(box(M.leaf, [2.5, 0.04, 0.66], [0, 0.02, RZ]));
  sg.add(box(M.stone, [2.5, 0.04, 0.72], [0, 0.02, 0.36]));
  sg.add(box(M.water, [0.34, 0.012, 0.3], [-1.08, 0.047, RZ - 0.18]));
  sg.add(box(M.stone, [0.44, 0.035, 0.28], [-1.04, 0.055, RZ + 0.04])); // 부두
  sg.add(box(M.woodDark, [0.24, 0.05, 0.09], [-1.08, 0.075, RZ - 0.2])); // 배
  sg.add(box(M.wood, [0.17, 0.05, 0.07], [-1.09, 0.12, RZ - 0.2]));
  sg.add(cyl(M.woodDark, 0.008, 0.26, [-1.06, 0.24, RZ - 0.2], 'y', 8));
  sg.add(box(M.white, [0.004, 0.16, 0.11], [-1.055, 0.26, RZ - 0.2]));
  sg.add(cyl(M.iron, 0.018, 0.42, [-0.9, 0.28, RZ - 0.1], 'y', 10)); // 기중기
  const jib = box(M.iron, [0.3, 0.02, 0.02], [-1.02, 0.5, RZ - 0.12]);
  jib.rotation.z = -0.18;
  sg.add(jib, cyl(M.steelDark, 0.004, 0.2, [-1.14, 0.42, RZ - 0.12], 'y', 6), box(M.woodLight, [0.07, 0.06, 0.07], [-1.14, 0.3, RZ - 0.12]));
  // 공장: 벽돌 몸 + 톱니 지붕 + 굴뚝
  sg.add(box(M.brick, [0.44, 0.3, 0.3], [1.0, 0.19, RZ - 0.14]));
  for (let i = 0; i < 3; i++) {
    const r = box(M.stoneDark, [0.17, 0.02, 0.32], [0.86 + i * 0.145, 0.375, RZ - 0.14]);
    r.rotation.z = -0.5;
    sg.add(r, box(M.glass, [0.01, 0.08, 0.3], [0.8 + i * 0.145, 0.375, RZ - 0.14]));
  }
  sg.add(cyl(M.brick, 0.035, 0.42, [1.17, 0.45, RZ - 0.22], 'y', 12));
  for (let i = 0; i < 3; i++) sg.add(box(M.screen, [0.07, 0.09, 0.01], [0.86 + i * 0.14, 0.2, RZ + 0.012]));
  // 부두·공장 쪽 붙박이 선로
  for (const [a, b] of [
    [-1.2, X0],
    [X0 + PL * N, 1.18]
  ] as const) {
    for (const dz of [-0.05, 0.05]) sg.add(box(M.steel, [b - a, 0.014, 0.012], [(a + b) / 2, RAIL_Y - 0.007, RZ + 0.12 + dz]));
    for (let x = a + 0.03; x < b; x += 0.07) sg.add(box(M.woodDark, [0.025, 0.014, 0.16], [x, RAIL_Y - 0.02, RZ + 0.12]));
  }
  // 조립 줄 틀: 옆판·다리·롤러 굴대 받침
  for (const dz of [-0.15, 0.15]) sg.add(box(M.iron, [2.0, 0.03, 0.015], [0, BELT_Y - 0.035, LZ + dz]));
  for (const x of [-0.9, -0.3, 0.3, 0.9]) for (const dz of [-0.15, 0.15]) sg.add(box(M.ironDark, [0.03, 0.08, 0.02], [x, 0.07, LZ + dz]));

  labelAt(tags, f, RAIL.parts.port, [-1.08, 0.66, RZ - 0.1]);
  labelAt(tags, f, RAIL.parts.factory, [0.96, 0.74, RZ - 0.1]);
  labelAt(tags, f, RAIL.parts.line, [0.98, 0.1, LZ + 0.3]);
  labelAt(tags, f, RAIL.parts.worker, [-1.0, 0.17, LZ - 0.24]);

  // ── 선로 조각(놓기 전에는 자리 표시) ──
  const pieceGeo = mergeGeometries([
    boxG(0xa8aeb4, [PL - 0.004, 0.014, 0.012], [0, -0.007, -0.05]),
    boxG(0xa8aeb4, [PL - 0.004, 0.014, 0.012], [0, -0.007, 0.05]),
    ...[-0.105, -0.035, 0.035, 0.105].map((x) => boxG(0x4e3019, [0.025, 0.014, 0.16], [x, -0.02, 0]))
  ])!;
  const pieces = new THREE.InstancedMesh(pieceGeo, vc, N);
  pieces.frustumCulled = false;
  const slotMat = new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: 0.6, depthWrite: false });
  const slotsM = new THREE.InstancedMesh(new THREE.PlaneGeometry(PL - 0.03, 0.17).rotateX(-Math.PI / 2), slotMat, N);
  slotsM.frustumCulled = false;
  const hitPlane = new THREE.Mesh(new THREE.PlaneGeometry(PL * N, 0.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false }));
  hitPlane.position.set(X0 + (PL * N) / 2, 0.09, RZ + 0.12);

  // ── 기관차(몸 + 바퀴 묶음 둘 + 옆 막대)와 짐차 ──
  const train = new THREE.Group();
  train.position.set(LOCO0, RAIL_Y, RZ + 0.12);
  const locoBody = new THREE.Mesh(
    mergeGeometries([
      boxG(0x2e3230, [0.21, 0.016, 0.085], [0, 0.055, 0]),
      cylG(0xd9a520, 0.034, 0.12, [0.025, 0.1, 0], 'x', 18),
      cylG(0x2e3230, 0.036, 0.012, [0.088, 0.1, 0], 'x', 18),
      cylG(0x1e2120, 0.012, 0.11, [0.07, 0.18, 0], 'y', 10),
      cylG(0x1e2120, 0.018, 0.015, [0.07, 0.24, 0], 'y', 10),
      boxG(0x8a3a28, [0.06, 0.08, 0.08], [-0.07, 0.1, 0]),
      boxG(0x1e2120, [0.03, 0.02, 0.1], [0.105, 0.045, 0]),
      // 실린더(양옆)
      cylG(0xc9a24a, 0.014, 0.05, [0.085, 0.05, 0.058], 'x', 10),
      cylG(0xc9a24a, 0.014, 0.05, [0.085, 0.05, -0.058], 'x', 10),
      // 짐차
      boxG(0x4e3019, [0.17, 0.02, 0.085], [-0.22, 0.052, 0]),
      boxG(0x8a5a32, [0.16, 0.05, 0.08], [-0.22, 0.085, 0]),
      boxG(0xc8b48a, [0.05, 0.05, 0.06], [-0.255, 0.13, 0]),
      boxG(0xc8b48a, [0.05, 0.04, 0.06], [-0.195, 0.128, 0]),
      boxG(0x2e3230, [0.04, 0.01, 0.015], [-0.12, 0.052, 0])
    ])!,
    vc
  );
  train.add(locoBody);
  const wheelGeo = mergeGeometries(
    [-0.045, 0.045].flatMap((z) => [
      cylG(0x8a3a28, WR, 0.01, [0, 0, z], 'z', 20),
      cylG(0xd8d2c0, WR * 0.35, 0.013, [0, 0, z], 'z', 10),
      boxG(0xf1ede6, [WR * 1.7, 0.006, 0.013], [0, 0, z]),
      boxG(0xf1ede6, [0.006, WR * 1.7, 0.013], [0, 0, z])
    ])
  )!;
  const wheelX = [-0.06, 0.03, -0.27, -0.17];
  const wheels = new THREE.InstancedMesh(wheelGeo, vc, 4);
  wheels.frustumCulled = false;
  // 옆 막대: 두 바퀴의 핀을 이어 함께 돌림
  const rodM = new THREE.Mesh(mergeGeometries([boxG(0xd8dde2, [0.11, 0.008, 0.006], [0, 0, 0.058]), boxG(0xd8dde2, [0.11, 0.008, 0.006], [0, 0, -0.058])])!, vc);
  train.add(wheels, rodM);
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xdfe3e6, transparent: true, opacity: 0.6, depthWrite: false });
  const smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), smokeMat, 6);
  smoke.frustumCulled = false;

  // ── 조립 줄: 벨트(넓은 면이 롤러를 감쌈) + 롤러 ──
  const bt = beltTexture();
  bt.repeat.set(5, 1);
  const belt = new THREE.Mesh(flatBelt([-0.96, BELT_Y - 0.04], 0.035, [0.96, BELT_Y - 0.04], 0.035, 0.26, 0.005, 12), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.8, side: THREE.DoubleSide }));
  belt.position.z = LZ;
  const rollers = [-0.96, 0.96].map((x) => {
    const r = new THREE.Group();
    r.position.set(x, BELT_Y - 0.04, LZ);
    r.add(cyl(M.steel, 0.034, 0.27, [0, 0, 0], 'z', 16), box(M.red, [0.04, 0.012, 0.276], [0, 0, 0]));
    return r;
  });
  rigid(rollers);

  // 차 한 대: 차대·바퀴·몸통·지붕(붙는 차례대로 네 조각)
  const car = new THREE.Group();
  const carParts = [
    new THREE.Mesh(mergeGeometries([boxG(0x3a3f42, [0.24, 0.015, 0.09], [0, 0.045, 0]), boxG(0x3a3f42, [0.06, 0.045, 0.07], [0.085, 0.072, 0])])!, vc),
    new THREE.Mesh(mergeGeometries([-0.075, 0.075].flatMap((x) => [-0.055, 0.055].flatMap((z) => [cylG(0x1c1c1c, 0.032, 0.014, [x, 0.032, z], 'z', 18), cylG(0xd9c27a, 0.016, 0.017, [x, 0.032, z], 'z', 12)])))!, vc),
    new THREE.Mesh(mergeGeometries([boxG(0x2f5f9a, [0.14, 0.05, 0.095], [-0.035, 0.08, 0]), boxG(0x2f5f9a, [0.06, 0.035, 0.075], [0.075, 0.085, 0]), boxG(0x8a5a32, [0.03, 0.045, 0.08], [-0.06, 0.12, 0])])!, vc),
    new THREE.Mesh(mergeGeometries([boxG(0x222222, [0.15, 0.01, 0.1], [-0.035, 0.185, 0]), ...[-0.1, 0.03].flatMap((x) => [-0.045, 0.045].map((z) => boxG(0x222222, [0.006, 0.085, 0.006], [x, 0.145, z])))])!, vc)
  ];
  car.add(...carParts);
  // 일꾼 표지(이름 없는 나무 인형 꼴) 넷, 손에 든 부품 색 상자
  const workGeo = mergeGeometries([
    cylG(0xc49a64, 0.035, 0.014, [0, 0.007, 0], 'y', 16),
    cylG(0xc49a64, 0.022, 0.12, [0, 0.07, 0], 'y', 14),
    tint(new THREE.SphereGeometry(0.026, 12, 10).translate(0, 0.155, 0), 0xe6cda0),
    boxG(0x5d7a8a, [0.05, 0.05, 0.034], [0, 0.095, 0])
  ])!;
  const workers = new THREE.InstancedMesh(workGeo, vc, 4);
  workers.frustumCulled = false;
  const HOLD = [0x3a3f42, 0xd9c27a, 0x2f5f9a, 0x222222];
  const held = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.03, 0.03), new THREE.MeshStandardMaterial({ roughness: 0.5 }), 4);
  held.frustumCulled = false;
  HOLD.forEach((h, i) => held.setColorAt(i, new THREE.Color(h)));

  g.add(pieces, slotsM, hitPlane, train, smoke, belt, ...rollers, car, workers, held);
  collapseKeep(g, [pieces, slotsM, hitPlane, train, smoke, belt, ...rollers, car, workers, held]);
  sidePhoto(c, f, s, sg, 1.78, 0.7);

  // ── 상태 ──
  const marker = new Marker(0.09);
  const tl = new Timeline();
  let on = false;
  let easy = true;
  let demo = false;
  let fast = 1;
  let tab = 0;
  let laid: boolean[] = Array.from({ length: N }, () => true);
  let locoX = LOCO0;
  let dir = 1;
  let going: '' | 'run' | 'gap' | 'free' = 'free'; // free = 다 이어진 뒤 오감
  let spin = 0;
  let speed = 0;
  let mode = 1;
  let walk = false;
  let make: { t: number; mode: number; walk: boolean } | null = null;
  let parts = 0;
  let carX = CAR0;
  let beltV = 0;
  const did = [false, false];
  let unpick: (() => void) | null = null;
  let ui: {
    res: ReturnType<typeof resultLine>;
    mt: { set(k: number, text?: string): void }[];
    tabs: { set(i: number): void };
    modes: { set(i: number): void };
    walkB: HTMLButtonElement;
    secs: HTMLElement[];
  } | null = null;

  const firstGap = (): number => laid.indexOf(false);
  const say = (k: 'ok' | 'bad' | 'info' | '', t: string): void => ui?.res.set(k, t);
  const paintBars = (): void => {
    if (!ui) return;
    const cell = (i: number, m: number, k: number, t: string): void => ui!.mt[i]!.set(did[m] ? k : 0, did[m] ? (easy ? t : '') : '');
    cell(0, 0, 1, T.timeBefore);
    cell(1, 1, 350 / 750, T.timeAfter);
    cell(2, 0, 1, T.priceBefore);
    cell(3, 1, 260 / 850, T.priceAfter);
  };
  const layAt = (i: number): void => {
    if (going === 'run' || going === 'free' || i < 0 || laid[i]) return;
    marker.hide();
    if (going === 'gap') {
      going = '';
      locoX = LOCO0;
    }
    laid[i] = true;
    say('', '');
  };
  const go = (): void => {
    if (going === 'run' || going === 'free') return;
    marker.hide();
    say('', '');
    locoX = LOCO0;
    dir = 1;
    going = 'run';
  };
  const resetTrack = (): void => {
    laid = laid.map(() => false);
    locoX = LOCO0;
    dir = 1;
    going = '';
  };
  const resetLine = (): void => {
    make = null;
    parts = 0;
    carX = CAR0;
    did[0] = did[1] = false;
    walk = false;
    mode = 0;
    ui?.modes.set(0);
    ui?.walkB.classList.remove('cg-on');
    if (ui) ui.walkB.disabled = true;
    paintBars();
  };
  const setMode = (m: number): void => {
    mode = m;
    make = null;
    parts = 0;
    carX = CAR0;
    marker.hide();
    say('', '');
    if (m === 0) walk = false;
    if (ui) {
      ui.walkB.disabled = m === 0;
      ui.walkB.classList.toggle('cg-on', walk);
    }
  };
  const startMake = (): void => {
    if (make) return;
    marker.hide();
    say('', '');
    parts = 0;
    make = { t: 0, mode, walk };
  };
  const showTab = (i: number): void => {
    tab = i;
    ui?.secs.forEach((e, k) => (e.style.display = k === i ? '' : 'none'));
    marker.hide();
    say('', '');
  };
  const resetAll = (): void => {
    tl.cancel();
    demo = false;
    marker.hide();
    resetTrack();
    resetLine();
    say('', '');
  };
  const stopDemo = (): void => {
    if (!demo) return;
    demo = false;
    tl.cancel();
  };
  const startDemo = (): void => {
    resetAll();
    ui?.tabs.set(0);
    showTab(0);
    demo = true;
    say('info', T.demo);
    for (let i = 0; i < N; i++) tl.add(0.55, () => demo && layAt(i));
    tl.add(0.6, () => demo && go());
    tl.add(4.6, () => {
      if (!demo) return;
      ui?.tabs.set(1);
      showTab(1);
      did[0] = true;
      paintBars();
      ui?.modes.set(1);
      setMode(1);
    });
    tl.add(0.8, () => demo && startMake());
    tl.add(T_LINE + 0.6, () => {
      demo = false;
    });
  };

  const exp = new Exp({
    title: RAIL.title,
    line: STATIONS[RAIL.id].line,
    desc: STATIONS[RAIL.id].desc,
    view: frontView(f, 2.7, 1.75, 0.12, 0.35),
    orbit: [0.8, 5],
    build: (_x: ExperienceCtx, p) => {
      on = true;
      const tabs = p.choices(RAIL.scenes, (i) => {
        stopDemo();
        showTab(i);
      }, 0);
      p.text(RAIL.moveNote, 'mk-exp-note');
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paintBars();
      });
      const wrap = (fn: () => void): HTMLElement => {
        const d = el('div');
        const start = p.body.childNodes.length;
        fn();
        const moved = [...p.body.childNodes].slice(start);
        p.body.appendChild(d);
        moved.forEach((n) => d.appendChild(n));
        return d;
      };
      const secA = wrap(() => {
        p.text(T.howA);
        row(p.body, [
          [T.lay, () => {
            stopDemo();
            layAt(firstGap());
          }],
          [T.go, () => {
            stopDemo();
            go();
          }, true]
        ]);
      });
      let mt: { set(k: number, text?: string): void }[] = [];
      let modes!: { set(i: number): void };
      let walkB!: HTMLButtonElement;
      const secB = wrap(() => {
        p.text(T.howB);
        modes = p.choices(T.modes, (i) => {
          stopDemo();
          setMode(i);
        }, 0);
        [walkB] = row(p.body, [
          [T.walk, () => {
            stopDemo();
            if (make) return;
            walk = !walk;
            walkB.classList.toggle('cg-on', walk);
          }],
          [T.make, () => {
            stopDemo();
            startMake();
          }, true]
        ]) as [HTMLButtonElement, HTMLButtonElement];
        p.body.appendChild(el('p', 'cg-sec', T.timeLabel));
        mt = [p.meter(T.modes[0]!), p.meter(T.modes[1]!)];
        p.body.appendChild(el('p', 'cg-sec', T.priceLabel));
        mt.push(p.meter(T.modes[0]!), p.meter(T.modes[1]!));
      });
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'), ' ', noteEl('faster'));
      p.body.appendChild(n);
      p.text(T.barNote, 'mk-exp-note');
      ui = { res, mt, tabs, modes, walkB, secs: [secA, secB] };
      resetAll();
      showTab(0);
      unpick = pickOn(c, [hitPlane], (h) => {
        if (tab !== 0) return;
        stopDemo();
        const lx = g.worldToLocal(h.point.clone()).x;
        layAt(Math.max(0, Math.min(N - 1, Math.floor((lx - X0) / PL))));
      });
      setHook('__cgB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[RAIL.id], B_COLOR),
    exit: () => {
      resetAll();
      ui = null;
      on = false;
      unpick?.();
      unpick = null;
      laid = laid.map(() => true);
      going = 'free';
      mode = 1;
      setHook('__cgB', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    lay: (i: number) => layAt(i),
    state: () => ({ id: RAIL.id, easy, demo, tab, laid: [...laid], going, locoX, mode, walk, making: !!make, parts, did: [...did], kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: RAIL.id, title: RAIL.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[RAIL.id].desc });

  // ── 매 프레임 ──
  const m4 = new THREE.Matrix4();
  const v3 = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const q0 = new THREE.Quaternion();
  const zAx = new THREE.Vector3(0, 0, 1);
  const finishMake = (): void => {
    const k = make!;
    make = null;
    if (k.mode === 1 && k.walk) {
      say('bad', T.failWalk);
      marker.at(g, [POSTS[1]!, 0.18, LZ - 0.2]);
      return;
    }
    did[k.mode] = true;
    if (k.mode === 0) {
      paintBars();
      say('bad', T.failNoLine);
      marker.at(g, [CAR1 - 0.1, BELT_Y + 0.03, LZ + 0.16]);
    } else {
      did[0] = true; // 앞(멈춘 자리)의 막대도 함께 보여 견준다
      paintBars();
      say('ok', T.okLine);
    }
  };

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      // 선로
      for (let i = 0; i < N; i++) {
        pieces.setMatrixAt(i, m4.compose(v3.set(pieceX(i), RAIL_Y, RZ + 0.12), q0, laid[i] ? sc.set(1, 1, 1) : sc.set(0, 0, 0)));
        const show = !laid[i];
        slotsM.setMatrixAt(i, m4.compose(v3.set(pieceX(i), 0.046, RZ + 0.12), q0, show ? sc.set(1, 1, 1) : sc.set(0, 0, 0)));
        const lit = easy && i === firstGap() ? 0.55 + 0.45 * Math.sin(t * 6) : 0.16;
        slotsM.setColorAt(i, new THREE.Color(1, 1, 1).multiplyScalar(0.25 + 0.75 * lit));
      }
      pieces.instanceMatrix.needsUpdate = slotsM.instanceMatrix.needsUpdate = true;
      if (slotsM.instanceColor) slotsM.instanceColor.needsUpdate = true;
      // 기관차
      const gap = firstGap();
      const vmax = 0.42;
      let vGoal = 0;
      if (going === 'run') {
        const stop = gap < 0 ? LOCO1 : X0 + PL * gap - NOSE - 0.005;
        vGoal = vmax;
        if (locoX >= stop - 0.002) {
          locoX = stop;
          speed = 0;
          vGoal = 0;
          if (gap < 0) {
            going = 'free';
            dir = -1;
            if (!demo) say('ok', T.okTrack);
          } else {
            going = 'gap';
            say('bad', T.failBroken);
            marker.at(g, [pieceX(gap), RAIL_Y + 0.05, RZ + 0.22]);
          }
        } else vGoal = Math.min(vmax, 0.05 + (stop - locoX) * 2.2);
      } else if (going === 'free') {
        const end = dir > 0 ? LOCO1 : LOCO0;
        const left = Math.abs(end - locoX);
        vGoal = Math.min(vmax * 0.7, 0.04 + left * 1.6);
        if (left < 0.006) dir *= -1;
      }
      speed = ease(speed, going === 'run' || going === 'free' ? vGoal : 0, dt, 5);
      if (going === 'run' || going === 'free') {
        const d = (going === 'run' ? 1 : dir) * Math.min(speed * dt, 0.05);
        locoX += d;
        spin -= d / WR;
      }
      train.position.x = locoX;
      q.setFromAxisAngle(zAx, spin);
      wheelX.forEach((x, i) => wheels.setMatrixAt(i, m4.compose(v3.set(x, WR, 0), q, sc.set(1, 1, 1))));
      wheels.instanceMatrix.needsUpdate = true;
      const pr = WR * 0.6;
      rodM.position.set((wheelX[0]! + wheelX[1]!) / 2 + Math.cos(spin) * pr, WR + Math.sin(spin) * pr, 0);
      const mv = speed > 0.02 && going !== '' && going !== 'gap';
      for (let i = 0; i < 6; i++) {
        const u = (t * 0.7 + i / 6) % 1;
        const r = mv ? 0.012 + u * 0.028 : 0;
        smoke.setMatrixAt(i, m4.compose(v3.set(locoX + 0.07 - u * 0.16 * dir, RAIL_Y + 0.26 + u * 0.14, RZ + 0.12), q0, sc.set(r, r, r)));
      }
      smoke.instanceMatrix.needsUpdate = true;

      // 조립 줄
      const idle = !on;
      if (idle && !make) make = { t: 0, mode: 1, walk: false };
      let lineOn = false;
      if (make) {
        make.t += dt;
        const dur = make.mode === 0 ? T_STOP : idle ? 9 : T_LINE;
        const u = Math.min(1, make.t / dur);
        if (make.mode === 1) {
          lineOn = true;
          carX = CAR0 + (CAR1 - CAR0) * u;
          parts = make.walk ? 0 : POSTS.filter((x) => carX >= x - 0.01).length;
        } else {
          carX = 0;
          parts = Math.min(4, Math.floor(u * 4 + 0.02));
        }
        if (u >= 1) {
          if (idle) make = null;
          else finishMake();
        }
      } else if (on && !did[mode] && parts === 0) carX = mode === 0 ? 0 : CAR0;
      const vb = lineOn ? (CAR1 - CAR0) / (idle ? 9 : T_LINE) : 0;
      beltV = ease(beltV, vb, dt, 12);
      bt.offset.x = (bt.offset.x + beltV * bt.repeat.x * dt) % 1;
      for (const r of rollers) r.rotation.z -= (beltV / 0.035) * dt;
      car.position.set(carX, BELT_Y, LZ);
      carParts.forEach((m, i) => (m.visible = i < parts || (i === 0 && !!make && !make.walk) || (i === 0 && !make)));
      // 일꾼: 움직이는 줄에서는 한자리, 멈춘 자리 조립에서는 부품을 들고 차까지 걸어갔다 옴, 「걸어 다니게」면 줄 뒤를 오감
      for (let i = 0; i < 4; i++) {
        let x = POSTS[i]!;
        let z = LZ - 0.24;
        let bob = 0;
        let carry = parts <= i ? 1 : 0;
        if (make?.mode === 0) {
          const u = (make.t / T_STOP) * 4 - i; // i 번째 일꾼 차례
          if (u > 0 && u < 1) {
            const go2 = u < 0.5 ? u * 2 : (1 - u) * 2;
            const k = Math.min(1, go2 * 1.15);
            x = POSTS[i]! + (0 + (i - 1.5) * 0.05 - POSTS[i]!) * k;
            z = LZ - 0.24 + 0.04 * k;
            bob = Math.abs(Math.sin(make.t * 9)) * 0.012;
          }
        } else if (make?.walk || (walk && on && tab === 1)) {
          x = POSTS[i]! + 0.17 * Math.sin(t * 2.2 + i * 1.7);
          bob = Math.abs(Math.sin(t * 8 + i)) * 0.012;
        } else if (make && Math.abs(carX - x) < 0.12) z += 0.03;
        workers.setMatrixAt(i, m4.compose(v3.set(x, 0.04 + bob, z), q0, sc.set(1, 1, 1)));
        if (idle) carry = 1;
        held.setMatrixAt(i, m4.compose(v3.set(x, 0.15 + bob, z + 0.035), q0, carry ? sc.set(1, 1, 1) : sc.set(0, 0, 0)));
      }
      workers.instanceMatrix.needsUpdate = held.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      unpick?.();
      setHook('__cgB', null);
    }
  };
}
