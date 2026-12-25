// arch-icehouse 「석빙고의 홍예 천장」 — 반쯤 땅속에 지은 얼음 창고의 단면(앞쪽 반을 열어 둔 모형).
// 모형: 땅 판 자리 → 돌 벽 → 홍예 5개 → 홍예 사이 긴 돌 → 흙 → 잔디(B1-138~143, B1-146), 바닥의 배수로·배수구, 홍예와 홍예 사이마다의 바람구멍에 세운 벽과 뚜껑(B1-142, B1-147).
// 체험: 쌓기 차례 카드 6개를 차례로 놓는다. 차례를 어기면 까닭이 뜬다(홍예 전에 흙 → failSoil, 긴 돌 전에 흙 → failSlab, 그 밖에 → failOrder).
//       「바닥 만들기」(배수로·배수구)와 「바람구멍 만들기」(벽·뚜껑)를 켜고, 「녹은 물 흘려 보기」로 얼음에서 녹은 물이 배수로 → 배수구 → 밖의 물받이로 끝까지 빠지는지 본다.
//       배수로나 배수구가 없으면 물이 바닥에 고이고(failPool), 바람구멍의 벽·뚜껑이 없으면 알려 준다(failVent). 모두 짓고 물이 빠지면 성공 글.
// 열 풀이(흙이 열을 막는다·더운 공기가 빠진다)는 쓰지 않는다(판정 J-05). 바닥 기울기 방향은 그리지 않는다(판정).
// 평소 모형은 재질별로 합쳐 그리고, 체험 중에는 부품마다 메시로 나눠 하나씩 놓이게 한다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, levelRow, infoInto, light, plinthFor, wedgeGeo, tagSheet, disposeTree, ease, clamp01, D_COLOR } from '../common';
import { ICEHOUSE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type PartDef, assemble, mergeAll, boxG, flowMat, resetBtn, demoBtn, kBtn, exposeState, viewOf, tagSeg } from './util';

const D = ICEHOUSE;
const XL = 1.0; // 안쪽 반길이
const WT = 0.08; // 끝 벽 두께
const SP = 0.38; // 홍예가 시작하는 높이
const RV = 0.45; // 안쪽 반지름
const GL = 0.4; // 땅 높이
const FL = 0.07; // 바닥 윗면
const ZC = 0.12; // 모형 전체를 앞으로 미는 양(앞쪽 물받이 자리)
const RIBS = [-0.9, -0.45, 0, 0.45, 0.9];
const RT = 0.07; // 홍예 두께(x 방향)
const VENT_Z = -0.12;

/** 반 단면(z·y 평면) 모양을 x 방향으로 depth 만큼 민 기하. x 가 x0 ~ x0+depth */
function sectionX(sh: THREE.Shape, x0: number, depth: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 18 });
  g.translate(0, 0, -depth / 2);
  g.rotateY(-Math.PI / 2); // 모양의 x → z, 민 방향 → x
  g.translate(x0 + depth / 2, 0, 0);
  return g;
}

/** 안쪽 반원 홍예 한 조각(사분원, 뒤쪽 반): r0~r1, x 방향 두께 th */
function quarter(r0: number, r1: number, xc: number, th: number, n: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const st = Math.PI / 2 / n;
  for (let i = 0; i < n; i++) {
    const g = wedgeGeo(r0, r1, i * st, (i + 1) * st, th, 0.014, 2, false);
    g.rotateY(Math.PI / 2); // 고리 면(x·y) → (z·y), 민 방향 → x
    g.translate(xc, SP, 0);
    out.push(g);
  }
  return out;
}

/** 바닥(gx 방향으로 흐르는) 물 판: 밑그림 좌표를 구워 넣어 한 재질로 두 방향 흐름을 모두 낸다 */
function flowPlane(x0: number, x1: number, z0: number, z1: number, y: number, dir: 'x-' | 'z+'): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i);
    const pz = p.getZ(i);
    if (dir === 'x-') uv.setXY(i, pz / 0.2, px / 0.7);
    else uv.setXY(i, px / 0.2, -pz / 0.7);
  }
  return g;
}

function ventX(): number[] {
  const out: number[] = [];
  for (let i = 0; i + 1 < RIBS.length; i++) out.push((RIBS[i]! + RIBS[i + 1]!) / 2);
  return out;
}
const ventY = (): number => GL + 0.78 * Math.sqrt(1 - (VENT_Z / 0.83) ** 2);

type Key = 'earth' | 'pit' | 'walls' | 'ribs' | 'slabs' | 'mound' | 'holes' | 'turf' | 'ice' | 'floor' | 'trough' | 'basin' | 'ventWalls' | 'lids' | 'wGroove' | 'wTrough' | 'pool';

function defsOf(c: Ctx, iceMat: THREE.Material, flow: THREE.Material, dark: THREE.Material): PartDef[] {
  const M = c.M;
  const defs: PartDef[] = [];
  // 땅 판 자리: 둘레 흙(뒤·오른쪽)과 파낸 바닥
  defs.push({ key: 'earth', mat: M.soil, geo: mergeAll([boxG(2.38, GL, 0.28, 0.11, GL / 2, -0.66), boxG(0.22, GL, 0.8, 1.19, GL / 2, -0.4)]) });
  defs.push({ key: 'pit', mat: M.soil, geo: mergeAll([boxG(2.16, 0.012, 0.52, 0, 0.006, -0.26)]) });
  // 돌 벽: 끝 벽 둘(반원 단면) + 뒤 벽
  const ep = new THREE.Shape();
  ep.moveTo(-0.52, 0);
  ep.lineTo(0, 0);
  ep.lineTo(0, SP + 0.52);
  ep.absarc(0, SP, 0.52, Math.PI / 2, Math.PI, false);
  ep.lineTo(-0.52, 0);
  defs.push({ key: 'walls', mat: M.stoneDark, geo: mergeAll([sectionX(ep, -XL - WT, WT), sectionX(ep, XL, WT), boxG(2 * XL, SP, 0.07, 0, SP / 2, -0.485)]) });
  // 홍예 5개(안쪽 사분원) · 홍예 사이 긴 돌
  const rg: THREE.BufferGeometry[] = [];
  for (const rx of RIBS) rg.push(...quarter(RV, RV + 0.07, rx, RT, 5));
  defs.push({ key: 'ribs', mat: M.granite, geo: mergeAll(rg) });
  const sg: THREE.BufferGeometry[] = [];
  const edges: [number, number][] = [[-XL, RIBS[0]! - RT / 2]];
  for (let i = 0; i + 1 < RIBS.length; i++) edges.push([RIBS[i]! + RT / 2, RIBS[i + 1]! - RT / 2]);
  edges.push([RIBS[RIBS.length - 1]! + RT / 2, XL]);
  for (const [a, b] of edges) sg.push(...quarter(RV + 0.05, RV + 0.12, (a + b) / 2, b - a - 0.012, 5));
  defs.push({ key: 'slabs', mat: M.stone, geo: mergeAll(sg) });
  // 흙(둥근 언덕) · 잔디
  const ms = new THREE.Shape();
  ms.moveTo(-0.8, GL);
  ms.absellipse(0, GL, 0.8, 0.75, Math.PI, Math.PI / 2, true);
  ms.lineTo(0, SP + RV + 0.12);
  ms.absarc(0, SP, RV + 0.12, Math.PI / 2, Math.PI, false);
  ms.lineTo(-0.8, SP);
  ms.closePath();
  defs.push({ key: 'mound', mat: M.soil, geo: sectionX(ms, -XL - WT, 2 * (XL + WT)) });
  const ts = new THREE.Shape();
  ts.moveTo(-0.83, GL);
  ts.absellipse(0, GL, 0.83, 0.78, Math.PI, Math.PI / 2, true);
  ts.lineTo(0, GL + 0.75);
  ts.absellipse(0, GL, 0.8, 0.75, Math.PI / 2, Math.PI, false);
  ts.closePath();
  defs.push({ key: 'turf', mat: M.grass, geo: mergeAll([sectionX(ts, -XL - WT, 2 * (XL + WT)), boxG(2.38, 0.02, 0.28, 0.11, GL + 0.01, -0.66), boxG(0.22, 0.02, 0.8, 1.19, GL + 0.01, -0.4)]) });
  // 바람구멍: 구멍 · 벽 · 뚜껑
  const vy = ventY();
  const holes: THREE.BufferGeometry[] = [];
  const vw: THREE.BufferGeometry[] = [];
  const lid: THREE.BufferGeometry[] = [];
  for (const vx of ventX()) {
    const h = new THREE.CircleGeometry(0.045, 14);
    h.rotateX(-Math.PI / 2);
    h.translate(vx, vy + 0.004, VENT_Z);
    holes.push(h);
    for (const [w, d, ox, oz] of [
      [0.13, 0.03, 0, 0.05],
      [0.13, 0.03, 0, -0.05],
      [0.03, 0.07, 0.05, 0],
      [0.03, 0.07, -0.05, 0]
    ] as const) vw.push(boxG(w, 0.1, d, vx + ox, vy + 0.03, VENT_Z + oz));
    lid.push(boxG(0.19, 0.025, 0.19, vx, vy + 0.135, VENT_Z));
    for (const [ox, oz] of [
      [0.07, 0.07],
      [-0.07, 0.07],
      [0.07, -0.07],
      [-0.07, -0.07]
    ] as const) lid.push(boxG(0.025, 0.04, 0.025, vx + ox, vy + 0.1, VENT_Z + oz));
  }
  defs.push({ key: 'holes', mat: dark, geo: mergeAll(holes) });
  defs.push({ key: 'ventWalls', mat: M.stoneDark, geo: mergeAll(vw) });
  defs.push({ key: 'lids', mat: M.stoneLight, geo: mergeAll(lid) });
  // 바닥(홈이 있는 판) · 물받이 홈과 물받이 그릇
  defs.push({ key: 'floor', mat: M.stone, geo: mergeAll([boxG(2 * XL, FL, 0.36, 0, FL / 2, -0.27), boxG(2 * XL, 0.025, 0.09, 0, 0.0125, -0.045)]) });
  defs.push({
    key: 'trough',
    mat: M.stoneDark,
    geo: mergeAll([
      boxG(0.1, 0.1, 0.1, -XL - WT - 0.05, 0.05, -0.055),
      boxG(0.1, 0.02, 0.08, -1.16, 0.01, -0.055),
      boxG(0.09, 0.02, 0.62, -1.19, 0.01, 0.22),
      boxG(0.02, 0.06, 0.62, -1.245, 0.03, 0.22),
      boxG(0.02, 0.06, 0.62, -1.135, 0.03, 0.22),
      boxG(0.23, 0.02, 0.23, -1.18, 0.01, 0.6),
      boxG(0.02, 0.07, 0.23, -1.29, 0.035, 0.6),
      boxG(0.02, 0.07, 0.23, -1.07, 0.035, 0.6),
      boxG(0.23, 0.07, 0.02, -1.18, 0.035, 0.71)
    ])
  });
  const bw = new THREE.BoxGeometry(0.19, 0.04, 0.19);
  bw.translate(0, 0.02, 0);
  bw.translate(-1.18, 0.02, 0.6);
  defs.push({ key: 'basin', mat: M.water, geo: bw });
  // 물: 홈 안(오른쪽 → 왼쪽 끝 벽 밖으로), 밖의 물받이 홈(앞쪽으로)
  defs.push({ key: 'wGroove', mat: flow, geo: flowPlane(-XL - WT - 0.01, XL - 0.05, -0.086, -0.006, 0.032, 'x-') });
  defs.push({ key: 'wTrough', mat: flow, geo: mergeAll([flowPlane(-1.185, -1.15, -0.088, -0.022, 0.026, 'x-'), flowPlane(-1.225, -1.155, -0.02, 0.52, 0.026, 'z+')]) });
  const pl = new THREE.PlaneGeometry(1, 1);
  pl.rotateX(-Math.PI / 2);
  pl.translate(0, FL + 0.004, 0);
  defs.push({ key: 'pool', mat: M.water, geo: pl });
  // 얼음 더미
  const ic: THREE.BufferGeometry[] = [];
  const sizes: [number, number, number, number, number][] = [
    [0.38, 0, -0.3, 0.2, 0.2],
    [0.62, 0, -0.32, 0.2, 0.2],
    [0.86, 0, -0.28, 0.2, 0.2],
    [0.5, 0.2, -0.3, 0.2, 0.2],
    [0.74, 0.2, -0.3, 0.2, 0.2],
    [0.62, 0.4, -0.3, 0.18, 0.18],
    [0.5, 0, -0.12, 0.17, 0.17],
    [0.74, 0, -0.12, 0.17, 0.17]
  ];
  for (const [ix, iy, iz, sx, sz] of sizes) ic.push(boxG(sx, 0.19, sz, ix, FL + iy + 0.095, iz));
  defs.push({ key: 'ice', mat: iceMat, geo: mergeAll(ic) });
  return defs;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowD);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  const inner = new THREE.Group();
  inner.position.z = ZC;
  g.add(inner);

  const flow = flowMat(c, 1, 1);
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xcfe9f7, roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.88 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x14100c });
  let model = new THREE.Group();
  let mesh = new Map<string, THREE.Mesh>();
  let labels: THREE.Mesh | null = null;
  let active = false;

  // ── 체험 상태 ──
  let easy = true;
  let steps = 0;
  let drainOn = false;
  let outletOn = false;
  let wallOn = false;
  let lidOn = false;
  let melt = -1; // -1 = 안 흘림, 0~1 = 흐르는 중, 2 = 끝남
  let demo = false;
  let demoT = 0;
  let demoStep = -1;
  let res: ReturnType<typeof resultLine> | null = null;
  let stepBtns: HTMLButtonElement[] = [];
  let toggles: Record<string, HTMLButtonElement> = {};
  let meltBtn: HTMLButtonElement | null = null;
  const shown = new Map<string, number>();
  const base = new Map<string, THREE.Vector3>();
  const complete = (): boolean => steps >= 6 && drainOn && outletOn && wallOn && lidOn;

  const target = (k: Key): boolean => {
    if (!active) return !(k === 'pool');
    switch (k) {
      case 'earth':
      case 'pit':
        return steps >= 1;
      case 'walls':
        return steps >= 2;
      case 'ribs':
        return steps >= 3;
      case 'slabs':
        return steps >= 4;
      case 'mound':
      case 'holes':
        return steps >= 5;
      case 'turf':
      case 'ice':
        return steps >= 6;
      case 'floor':
        return drainOn;
      case 'trough':
      case 'basin':
        return outletOn;
      case 'ventWalls':
        return wallOn;
      case 'lids':
        return lidOn;
      case 'wGroove':
        return drainOn && melt >= 0 && melt > 0.12;
      case 'wTrough':
        return outletOn && drainOn && melt > 0.5;
      // (물받이 홈의 물은 앞쪽 끝까지 이어져 보이게 한꺼번에 나타난다)
      case 'pool':
        return melt > 0.3 && !(drainOn && outletOn);
    }
  };

  const rebuild = (): void => {
    disposeTree(model);
    const a = assemble(defsOf(c, iceMat, flow.mat, dark), active);
    model = a.group;
    mesh = a.mesh;
    inner.add(model);
    // 이름표
    if (labels) {
      labels.geometry.dispose();
      labels.removeFromParent();
    }
    const L = D.labels;
    const vy = ventY();
    const col = D_COLOR;
    const items: { text: string; pos: [number, number, number]; color?: number }[] = [
      { text: L.turf, pos: [-0.62, GL + 0.8, 0.0], color: col },
      { text: L.soil, pos: [0.3, 1.06, 0.03], color: col },
      { text: L.vent, pos: [0.62, vy + 0.3, 0.0], color: col },
      { text: L.slabs, pos: [-0.45, 0.88, 0.03], color: col },
      { text: L.arches, pos: [0.52, 0.62, 0.02], color: col },
      { text: L.wall, pos: [-0.98, 0.2, 0.02], color: col },
      { text: L.drain, pos: [-0.2, 0.1, 0.16], color: col },
      { text: L.outlet, pos: [-1.2, 0.22, 0.2], color: col },
      { text: L.ice, pos: [0.62, 0.38, 0.14], color: col }
    ];
    labels = tagSheet(items, 0.055);
    inner.add(labels);
    labels.visible = !active || steps >= 6;
    shown.clear();
    base.clear();
    if (active) {
      // 줄어들거나 자라는 부품은 제 가운데(축)를 원점으로 옮겨 둔다
      pivot('ice', 0.62, FL, -0.22);
      pivot('wGroove', 0.95, 0, 0);
    }
    for (const k of mesh.keys()) {
      const m = mesh.get(k)!;
      base.set(k, m.position.clone());
      shown.set(k, target(k as Key) ? 1 : 0);
      m.visible = shown.get(k)! > 0.02;
    }
  };
  const pivot = (key: string, px: number, py: number, pz: number): void => {
    const m = mesh.get(key);
    if (!m) return;
    m.geometry.translate(-px, -py, -pz);
    m.position.set(px, py, pz);
  };
  rebuild();
  light(c, W(0, 3.6, 1.8), W(0, 0.5, 0), { intensity: 170, angle: 0.45 });

  const setRes = (kind: 'ok' | 'bad' | 'info' | '', text: string): void => res?.set(kind, text);
  const paint = (): void => {
    stepBtns.forEach((b, i) => {
      b.classList.toggle('done', i < steps);
      b.classList.toggle('ar-blink', easy && i === steps && steps < 6);
    });
    const on = (k: string, v: boolean): void => void toggles[k]?.classList.toggle('ar-on', v);
    on('drain', drainOn);
    on('outlet', outletOn);
    on('vwall', wallOn);
    on('vlid', lidOn);
    if (easy) {
      toggles.drain?.classList.toggle('ar-blink', steps >= 2 && !drainOn);
      toggles.outlet?.classList.toggle('ar-blink', steps >= 2 && drainOn && !outletOn);
      toggles.vwall?.classList.toggle('ar-blink', steps >= 5 && !wallOn);
      toggles.vlid?.classList.toggle('ar-blink', steps >= 5 && wallOn && !lidOn);
      meltBtn?.classList.toggle('ar-blink', complete() && melt < 0);
    } else for (const b of Object.values(toggles)) b.classList.remove('ar-blink');
    if (!easy) meltBtn?.classList.remove('ar-blink');
    if (labels) labels.visible = !active || steps >= 6;
  };
  const changed = (what: string): void => {
    melt = -1;
    if (complete()) setRes('info', D.exp.meltAsk);
    else setRes('info', what);
    paint();
  };
  const placeStep = (i: number): void => {
    if (i < steps) return;
    if (i === steps) {
      steps++;
      changed(fill(D.exp.placed, { 이름: D.exp.steps[i]! }));
      return;
    }
    // 차례를 어김
    if (i >= 4 && steps < 4) {
      if (steps < 3) setRes('bad', D.exp.failSoil);
      else setRes('bad', D.exp.failSlab);
    } else if (i === 3 && steps < 3) setRes('bad', D.exp.failSlab);
    else setRes('bad', D.exp.failOrder);
  };
  const toggle = (k: 'drain' | 'outlet' | 'vwall' | 'vlid'): void => {
    const need = k === 'vwall' || k === 'vlid' ? 5 : 2;
    if (steps < need) {
      setRes('bad', D.exp.failOrder);
      return;
    }
    if (k === 'drain') drainOn = !drainOn;
    else if (k === 'outlet') outletOn = !outletOn;
    else if (k === 'vwall') wallOn = !wallOn;
    else lidOn = !lidOn;
    const name = { drain: D.labels.drain, outlet: D.labels.outlet, vwall: D.exp.wallBtn, vlid: D.exp.lidBtn }[k];
    changed(fill(D.exp.placed, { 이름: name }));
  };
  const doMelt = (): void => {
    if (steps < 6) {
      setRes('bad', D.exp.failOrder);
      return;
    }
    melt = 0;
    setRes('info', D.exp.melt);
    paint();
  };
  const finishMelt = (): void => {
    melt = 2;
    if (!(drainOn && outletOn)) setRes('bad', D.exp.failPool);
    else if (!(wallOn && lidOn)) setRes('bad', D.exp.failVent);
    else setRes('ok', D.exp.success);
    paint();
  };
  const reset = (): void => {
    demo = false;
    steps = 0;
    drainOn = outletOn = wallOn = lidOn = false;
    melt = -1;
    setRes('', '');
    for (const [k, m] of mesh) {
      shown.set(k, target(k as Key) ? 1 : 0);
      m.visible = shown.get(k)! > 0.02;
    }
    paint();
  };

  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: viewOf(s, top, 2.9, 1.55, 0.55, -1.7),
    orbit: [1.2, 5.5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      easy = true;
      steps = 0;
      drainOn = outletOn = wallOn = lidOn = false;
      melt = -1;
      rebuild();
      levelRow(p, D.exp.easy, D.exp.normal, (e) => {
        easy = e;
        paint();
      });
      tagSeg(p.body.querySelector('.mk-exp-seg'), 'lv');
      p.text(D.exp.how);
      p.body.appendChild(el('div', 'ar-sec', D.exp.stackHead));
      const grid = el('div', 'ar-pick');
      stepBtns = D.exp.steps.map((t, i) => {
        const b = kBtn(`st${i}`, `${i + 1} ${t}`, () => {
          demo = false;
          placeStep(i);
        });
        grid.appendChild(b);
        return b;
      });
      p.body.appendChild(grid);
      p.body.appendChild(el('div', 'ar-sec', D.exp.floorHead));
      const r1 = el('div', 'ar-row');
      const bDrain = kBtn('drain', D.exp.drainBtn, () => {
        demo = false;
        toggle('drain');
      });
      const bOutlet = kBtn('outlet', D.exp.outletBtn, () => {
        demo = false;
        toggle('outlet');
      });
      r1.append(bDrain, bOutlet);
      p.body.appendChild(r1);
      p.body.appendChild(el('div', 'ar-sec', D.exp.ventHead));
      const r2 = el('div', 'ar-row');
      const bWall = kBtn('vwall', D.exp.wallBtn, () => {
        demo = false;
        toggle('vwall');
      });
      const bLid = kBtn('vlid', D.exp.lidBtn, () => {
        demo = false;
        toggle('vlid');
      });
      toggles = { drain: bDrain, outlet: bOutlet, vwall: bWall, vlid: bLid };
      r2.append(bWall, bLid);
      p.body.appendChild(r2);
      const r3 = el('div', 'ar-row');
      meltBtn = kBtn('melt', D.exp.melt, () => {
        demo = false;
        doMelt();
      }, 'mk-btn mk-btn-primary');
      r3.appendChild(meltBtn);
      p.body.appendChild(r3);
      res = resultLine(p.body);
      const r4 = el('div', 'ar-row');
      r4.append(
        demoBtn(() => {
          reset();
          demo = true;
          demoT = 0;
          demoStep = -1;
          setRes('info', D.exp.demo);
        }),
        resetBtn(p, reset)
      );
      p.body.appendChild(r4);
      paint();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      infoInto(p, STATIONS[D.id], D_COLOR);
    },
    exit: () => {
      active = false;
      demo = false;
      res = null;
      stepBtns = [];
      toggles = {};
      meltBtn = null;
      steps = 0;
      drainOn = outletOn = wallOn = lidOn = false;
      melt = -1;
      rebuild();
    }
  });
  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 1.6, verb: UI.look, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });
  tags.add(D.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: D_COLOR });
  const unexpose = exposeState('icehouse', () => ({ steps, drainOn, outletOn, wallOn, lidOn, melt: +melt.toFixed(2), easy, kind: res?.kind() ?? '', demo, active }));

  return {
    update(dt) {
      flow.tex.offset.y += dt * 0.4;
      if (demo) {
        demoT += dt;
        const step = Math.floor(demoT / 0.9);
        while (demoStep < step) {
          demoStep++;
          if (demoStep < 6) placeStep(demoStep);
          else if (demoStep === 6) toggle('drain');
          else if (demoStep === 7) toggle('outlet');
          else if (demoStep === 8) toggle('vwall');
          else if (demoStep === 9) toggle('vlid');
          else if (demoStep === 10) doMelt();
        }
        if (melt >= 2 && demoStep > 10) demo = false;
      }
      if (melt >= 0 && melt < 1) {
        melt += dt / 5;
        if (melt >= 1) finishMelt();
      }
      // 부품이 하나씩 내려앉듯 나타난다
      for (const [k, m] of mesh) {
        const tg = target(k as Key) ? 1 : 0;
        const v = ease(shown.get(k) ?? tg, tg, dt, 7);
        shown.set(k, v);
        m.visible = v > 0.02;
        const b0 = base.get(k);
        if (b0 && k !== 'wGroove' && k !== 'wTrough' && k !== 'pool' && k !== 'basin') m.position.y = b0.y + (1 - v) * 0.3;
      }
      const m = melt >= 0 ? Math.min(1, melt) : 0;
      const ice = mesh.get('ice');
      if (ice) ice.scale.set(1 - 0.1 * m, 1 - 0.3 * m, 1 - 0.1 * m);
      const wg = mesh.get('wGroove');
      if (wg) wg.scale.x = Math.max(0.01, clamp01((m - 0.12) / 0.35));
      const bs = mesh.get('basin');
      if (bs) bs.scale.y = 0.2 + 0.8 * clamp01((m - 0.7) / 0.3);
      const pool = mesh.get('pool');
      if (pool) {
        const k = clamp01((m - 0.3) / 0.5);
        pool.scale.set(0.05 + 1.85 * k, 1, 0.05 + 0.33 * k);
        pool.position.set(0.55 - 0.55 * k, 0, -0.27);
      }
    },
    dispose() {
      unexpose();
      exp.exit();
    }
  };
}
