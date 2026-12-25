// machine-interchange 「바꿔 끼우는 부품」 — 작업대 위 시계 틀 셋(뒤판 + 축)과 왼쪽 부품 상자(톱니바퀴 부품이 누워 있음), 오른쪽 앞에 한계 게이지(통과 쪽·멈춤 쪽).
// 체험: 부품 상자(손으로 맞춘 부품 · 기계로 규격에 맞춘 부품)를 고르고, 부품 하나와 틀 하나를 골라 「끼우기」. 부품의 구멍과 틀의 축 치수 차이로 맞음·헐거움·안 들어감이 정해진다.
//   손으로 맞춘 부품은 자기 틀에만 맞는다(틀마다 축 치수가 달라서). 기계로 규격에 맞춘 부품은 어느 틀에도 맞고, 규격에서 벗어난 부품(헐거움·좁음)은 맞지 않는다.
//   「한계 게이지로 가리기」: 통과 쪽은 들어가야 하고 멈춤 쪽은 들어가면 안 된다 — 벗어난 부품은 골라낸다.
// 성공: 기계로 규격에 맞춘 부품으로 세 틀을 모두 채운다. 실패 갈래: 손으로 맞춘 부품을 다른 틀에(헐거움/안 들어감) · 규격 상자의 너무 큰 구멍(헐거움) · 너무 작은 구멍(안 들어감).
// 치수는 모두 체험용 숫자(5 mm 안팎, 허용 범위 ±0.02 mm), 모형은 단순하게 그리고 구멍·축 차이는 보이게 부풀렸다. 글은 data.ts 의 INTER(M2-079~081, 일반 원리).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, C_COLOR, clamp01, smooth } from '../common';
import { INTER, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frameC, frontView, world, row, box, cyl, Timeline, gearGeo, fuse, fuseAuto, pickRow, sec } from './base';

const T = INTER.exp;
const PIN_R = 0.035;
const mmR = (mm: number): number => PIN_R + (mm - 5) * 0.045; // 치수 차이를 보이게 부풀린 반지름
const FX = [-0.1, 0.45, 1.0]; // 시계 틀 x
const PLATE_Z = -0.3;
const PIN_Y = 0.24;
const Z_APPROACH = 0.02;
const Z_FIT = -0.255;
const Z_TOUCH = -0.185;
const TRAY: [number, number][] = [
  [-1.05, 0.06],
  [-0.83, 0.06],
  [-0.61, 0.06],
  [-0.94, 0.3],
  [-0.72, 0.3]
];
const TRAY_Y = 0.095;
const RACK: [number, number][] = [
  [0.8, 0.36],
  [0.95, 0.36]
];
const HAND_PINS = [5.0, 5.3, 4.75];
const MACH_PINS = [5.0, 5.0, 5.0];
const TOL = 0.06; // 맞음 판정(축과 구멍 차이, mm)
const GO = 4.98;
const NOGO = 5.02;
interface PartDef {
  letter: string;
  color: number;
  bore: number;
}
const HAND: PartDef[] = [
  { letter: '가', color: 0xd9534f, bore: 5.3 },
  { letter: '나', color: 0x4a90c8, bore: 4.75 },
  { letter: '다', color: 0x5cb85c, bore: 5.0 }
];
const MACH: PartDef[] = [
  { letter: '가', color: 0xd9534f, bore: 5.01 },
  { letter: '나', color: 0x4a90c8, bore: 5.15 },
  { letter: '다', color: 0x5cb85c, bore: 4.99 },
  { letter: '라', color: 0xe8b923, bore: 4.85 },
  { letter: '마', color: 0xa66bbe, bore: 5.0 }
];
type Fit = 'fit' | 'loose' | 'tight';
const fitOf = (bore: number, pin: number): Fit => (bore - pin > TOL ? 'loose' : bore - pin < -TOL ? 'tight' : 'fit');
const gaugeOf = (bore: number): 'good' | 'loose' | 'tight' => (bore < GO ? 'tight' : bore > NOGO ? 'loose' : 'good');
type Anim =
  | { kind: 'insert'; part: number; frame: number; res: Fit; t: number; dur: number }
  | { kind: 'gauge'; part: number; res: 'good' | 'loose' | 'tight'; t: number; dur: number };
interface PartState {
  st: 'tray' | 'frame' | 'gone';
  fr: number;
  spin: number;
}
const seg = (u: number, a: number, b: number): number => smooth(0, 1, clamp01((u - a) / (b - a)));
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frameC(c, s, tags, INTER.title, undefined, 1.28);
  const g = f.g;
  const M = c.M;
  const body = new THREE.Group();
  g.add(body);
  // ── 정적: 작업대 판, 부품 상자, 시계 틀 뒤판·시계판 ──
  /** 작업대·상자·시계 틀·틀 축(축 굵기는 상자에 따라 바뀜)을 한 덩이씩(쇠 / 그 밖)으로 합친다 */
  const makeStatic = (mm: number[]): THREE.Mesh[] => {
  const st: THREE.Mesh[] = [box(M.woodDark, [2.4, 0.05, 0.9], [0, 0.025, 0.05]), box(M.wood, [0.78, 0.03, 0.62], [-0.83, 0.065, 0.2])];
  for (const [w, d, x, z] of [
    [0.78, 0.03, -0.83, -0.1],
    [0.78, 0.03, -0.83, 0.5],
    [0.03, 0.62, -1.22, 0.2],
    [0.03, 0.62, -0.44, 0.2]
  ] as [number, number, number, number][])
    st.push(box(M.wood, [w, 0.07, d], [x, 0.1, z]));
  st.push(box(M.woodLight, [0.34, 0.05, 0.14], [0.875, 0.075, 0.36]));
  for (const x of FX) {
    st.push(box(M.brass, [0.44, 0.5, 0.04], [x, 0.3, PLATE_Z]));
    const dial = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 8, 28), M.steelDark);
    dial.position.set(x, 0.46, PLATE_Z + 0.025);
    st.push(dial, box(M.steelDark, [0.012, 0.06, 0.006], [x, 0.48, PLATE_Z + 0.025]), box(M.steelDark, [0.045, 0.012, 0.006], [x + 0.02, 0.46, PLATE_Z + 0.025]));
  }
  FX.forEach((x, i) => st.push(cyl(M.steel, mmR(mm[i]!), 0.08, [x, PIN_Y, -0.24], 'z', 16)));
  return fuseAuto(c, st);
  };
  let statics: THREE.Mesh[] = [];
  FX.forEach((x, i) => tags.add(fill(T.frameName, { 번: i + 1 }), world(f, [x, 0.62, PLATE_Z + 0.03]), { yaw: s.yaw, color: C_COLOR }));
  // ── 움직이는 것: 틀 축 셋(굵기가 바뀜), 부품 다섯, 게이지 둘, 고리 둘 ──
  const setPins = (mm: number[]): void => {
    for (const m of statics) {
      body.remove(m);
      m.geometry.dispose();
    }
    statics = makeStatic(mm);
    body.add(...statics);
  };
  const partMats = [0xd9534f, 0x4a90c8, 0x5cb85c, 0xe8b923, 0xa66bbe].map((col) => c.P.get(`mc:part${col.toString(16)}`, () => new THREE.MeshStandardMaterial({ color: col, metalness: 0.35, roughness: 0.42 })));
  const meshes = partMats.map((m) => {
    const q = new THREE.Mesh(gearGeo(0.1, 14, 0.03, PIN_R), m);
    body.add(q);
    return q;
  });
  const rodGeo = (r: number): THREE.BufferGeometry => {
    const shaft = cyl(M.steel, r, 0.26, [0, 0, 0], 'y', 14);
    const cap = cyl(M.steel, 0.03, 0.05, [0, 0.155, 0], 'y', 14);
    return fuse(M.steel, [shaft, cap]).geometry;
  };
  const goRod = new THREE.Mesh(rodGeo(mmR(GO)), c.P.get('mc:goRod', () => new THREE.MeshStandardMaterial({ color: 0x3aa860, metalness: 0.5, roughness: 0.35 })));
  const stopRod = new THREE.Mesh(rodGeo(mmR(NOGO)), c.P.get('mc:stopRod', () => new THREE.MeshStandardMaterial({ color: 0xd04a38, metalness: 0.5, roughness: 0.35 })));
  body.add(goRod, stopRod);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, depthTest: false });
  const partRing = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.006, 6, 32), ringMat);
  partRing.rotation.x = -Math.PI / 2;
  partRing.renderOrder = 5;
  const frameRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.006, 6, 32), ringMat);
  frameRing.renderOrder = 5;
  body.add(partRing, frameRing);

  const marker = new Marker(0.14);
  const tl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let box_ = 0;
  let selPart = 0;
  let selFrame = 0;
  let defs: PartDef[] = HAND;
  let pinMm = HAND_PINS;
  let ps: PartState[] = [];
  let frameOf: (number | null)[] = [null, null, null];
  let anim: Anim | null = null;
  let fast = 1;
  let ui: {
    res: ReturnType<typeof resultLine>;
    boxes: ReturnType<typeof pickRow>;
    parts: ReturnType<typeof pickRow>;
    frames: ReturnType<typeof pickRow>;
    left: HTMLElement;
    btns: HTMLButtonElement[];
  } | null = null;

  const applyBox = (): void => {
    defs = box_ === 0 ? HAND : MACH;
    pinMm = box_ === 0 ? HAND_PINS : MACH_PINS;
    meshes.forEach((m, i) => {
      const d = defs[i];
      m.visible = !!d;
      if (!d) return;
      m.geometry.dispose();
      m.geometry = gearGeo(0.1, 14, 0.03, mmR(d.bore));
      m.material = partMats[i]!;
    });
    setPins(pinMm);
    ps = defs.map(() => ({ st: 'tray', fr: -1, spin: 0 }));
    frameOf = [null, null, null];
    selPart = 0;
    selFrame = 0;
  };
  const paint = (): void => {
    if (!ui) return;
    ui.boxes.setSel(box_);
    ui.parts.btns.forEach((b, i) => {
      const d = defs[i];
      b.style.display = d ? '' : 'none';
      if (!d) return;
      const p = ps[i]!;
      b.textContent = '';
      const dot = el('span', '', '● ');
      dot.style.color = `#${d.color.toString(16).padStart(6, '0')}`;
      b.append(dot, fill(T.partName, { 글: d.letter }));
      if (easy) b.append(` · ${fill(T.holeSize, { 값: d.bore.toFixed(2) })}`);
      b.classList.toggle('used', p.st !== 'tray');
      b.disabled = p.st === 'gone';
    });
    ui.parts.setSel(selPart);
    ui.frames.btns.forEach((b, i) => {
      b.textContent = fill(T.frameName, { 번: i + 1 }) + (frameOf[i] !== null ? ' ✓' : '') + (easy ? ` · ${fill(T.pinSize, { 값: pinMm[i]!.toFixed(2) })}` : '');
    });
    ui.frames.setSel(selFrame);
    ui.left.textContent = fill(T.left, { 수: frameOf.filter((v) => v === null).length });
    ui.btns.forEach((b) => (b.disabled = !!anim));
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    anim = null;
    marker.hide();
    ui?.res.set('', '');
    applyBox();
    paint();
  };
  const pickPart = (i: number): void => {
    if (anim || ps[i]?.st === 'gone') return;
    selPart = i;
    paint();
  };
  const insert = (pi: number, fi: number): void => {
    if (anim || !ui) return;
    const p = ps[pi];
    if (!p || p.st === 'gone') return;
    if (p.st === 'frame') {
      // 끼워 둔 부품을 다시 고르면 틀에서 뺀다
      frameOf[p.fr] = null;
      p.st = 'tray';
      p.fr = -1;
    }
    if (frameOf[fi] !== null) {
      const old = ps[frameOf[fi]!]!;
      old.st = 'tray';
      old.fr = -1;
      frameOf[fi] = null;
    }
    marker.hide();
    const res = fitOf(defs[pi]!.bore, pinMm[fi]!);
    anim = { kind: 'insert', part: pi, frame: fi, res, t: 0, dur: res === 'fit' ? 2.0 : 3.0 };
    if (!demo) ui.res.set('', '');
    paint();
  };
  const gauge = (pi: number): void => {
    if (anim || !ui) return;
    const p = ps[pi];
    if (!p) return;
    if (box_ === 0) return void ui.res.set('info', T.gaugeHand);
    if (p.st === 'gone') return void ui.res.set('info', T.gaugeGone);
    if (p.st === 'frame') {
      frameOf[p.fr] = null;
      p.st = 'tray';
      p.fr = -1;
    }
    marker.hide();
    anim = { kind: 'gauge', part: pi, res: gaugeOf(defs[pi]!.bore), t: 0, dur: 3.4 };
    if (!demo) ui.res.set('', '');
    paint();
  };
  const finish = (a: Anim): void => {
    if (!ui) return;
    if (a.kind === 'gauge') {
      const p = ps[a.part]!;
      if (a.res === 'good') ui.res.set('info', T.gaugeGood);
      else {
        p.st = 'gone';
        ui.res.set('info', a.res === 'tight' ? T.gaugeTight : T.gaugeLoose);
      }
      marker.hide();
      if (selPart === a.part && p.st === 'gone') selPart = Math.max(0, ps.findIndex((q) => q.st !== 'gone'));
      paint();
      return;
    }
    const p = ps[a.part]!;
    if (a.res === 'fit') {
      p.st = 'frame';
      p.fr = a.frame;
      frameOf[a.frame] = a.part;
      const filled = frameOf.every((v) => v !== null);
      if (box_ === 1 && filled) ui.res.set('ok', T.ok);
      else ui.res.set('info', box_ === 0 ? T.handOk : T.fitOne);
    } else {
      const why = a.res === 'loose' ? T.failLoose : T.failTight;
      ui.res.set('bad', `${box_ === 0 ? T.failHand : T.failRange} ${why}`);
    }
    paint();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    box_ = 1;
    applyBox();
    ui?.res.set('info', T.demo);
    paint();
    tl.add(0.5, () => gauge(1));
    tl.add(3.9, () => gauge(3));
    tl.add(3.9, () => insert(0, 0));
    tl.add(2.4, () => insert(2, 1));
    tl.add(2.4, () => insert(4, 2));
    tl.add(2.6, () => {
      demo = false;
      paint();
    });
  };

  const view = frontView(f, 2.6, 1.3, 0.25, -0.15);
  const exp = new Exp({
    title: INTER.title,
    line: INTER.line,
    desc: INTER.desc,
    view,
    orbit: [1.0, 4.4],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.how);
      const boxes = pickRow(p.body, T.boxes, (i) => {
        if (anim) return;
        box_ = i;
        tl.cancel();
        demo = false;
        marker.hide();
        ui?.res.set('', '');
        applyBox();
        paint();
      });
      sec(p.body, T.pick);
      const parts = pickRow(p.body, ['', '', '', '', ''], pickPart);
      const frames = pickRow(p.body, ['', '', ''], (i) => {
        if (anim) return;
        selFrame = i;
        paint();
      });
      const left = el('p', 'mc-count');
      p.body.appendChild(left);
      const btns = row(p.body, [
        [T.put, () => (demo ? undefined : insert(selPart, selFrame)), true],
        [T.gauge, () => (demo ? undefined : gauge(selPart))]
      ]);
      p.text(T.gaugeHow, 'mk-exp-note');
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      ui = { res, boxes, parts, frames, left, btns };
      resetRun();
      setHook('__mcC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[INTER.id], C_COLOR),
    exit: () => {
      resetRun();
      ui = null;
      setHook('__mcC', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: INTER.id, easy, demo, box: box_, busy: !!anim, parts: ps.map((q) => q.st + (q.fr >= 0 ? q.fr : '')), frames: frameOf.slice(), kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: INTER.id, title: INTER.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: INTER.desc });
  applyBox();

  /** 부품 한 개의 자세(끼우는 동안) */
  const poseInsert = (m: THREE.Mesh, a: Extract<Anim, { kind: 'insert' }>): void => {
    const u = a.t / a.dur;
    const [tx, tz] = TRAY[a.part]!;
    const fx = FX[a.frame]!;
    const fit = a.res === 'fit';
    const zEnd = a.res === 'tight' ? Z_TOUCH : Z_FIT;
    const T1 = fit ? 0.25 : 0.17;
    const T2 = fit ? 0.5 : 0.34;
    const T3 = fit ? 0.88 : 0.55;
    const k1 = seg(u, 0, T1);
    const k2 = seg(u, T1, T2);
    const k3 = seg(u, T2, T3);
    let x = tx;
    let y = TRAY_Y;
    let z = tz;
    let rx = -Math.PI / 2;
    let rz = 0;
    // 들어 올려 세우기
    y = mix(TRAY_Y, 0.5, k1);
    rx = mix(-Math.PI / 2, 0, k1);
    // 틀 앞으로
    x = mix(tx, fx, k2);
    y = mix(y, PIN_Y, k2);
    z = mix(tz, Z_APPROACH, k2);
    // 축에 밀어 넣기
    z = mix(z, zEnd, k3);
    if (!fit) {
      const kr = seg(u, 0.55, 0.72);
      if (a.res === 'loose') {
        rz = Math.sin(a.t * 24) * 0.18 * kr * (1 - seg(u, 0.68, 0.72));
        y += Math.sin(a.t * 30) * 0.012 * kr * (1 - seg(u, 0.68, 0.72));
      } else z += Math.sin(a.t * 30) * 0.006 * kr * (1 - seg(u, 0.64, 0.72));
      // 되돌아가기: 거꾸로
      const b1 = seg(u, 0.72, 0.82);
      const b2 = seg(u, 0.82, 0.91);
      const b3 = seg(u, 0.91, 1);
      z = mix(z, Z_APPROACH, b1);
      x = mix(x, tx, b2);
      y = mix(y, 0.5, b2);
      z = mix(z, tz, b2);
      y = mix(y, TRAY_Y, b3);
      rx = mix(rx, -Math.PI / 2, b3);
    }
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
  };
  const poseGauge = (a: Extract<Anim, { kind: 'gauge' }>): void => {
    const u = a.t / a.dur;
    const [tx, tz] = TRAY[a.part]!;
    const top = TRAY_Y + 0.015;
    const hoverY = 0.46;
    const restY = 0.075 + 0.13 + 0.01;
    const inY = 0.08 + 0.13; // 구멍을 지나 바닥까지
    const blockY = top + 0.13;
    // 통과 쪽
    {
      const a1 = seg(u, 0, 0.14);
      const a2 = seg(u, 0.14, 0.28);
      const a3 = seg(u, 0.4, 0.5);
      const a4 = seg(u, 0.5, 0.6);
      const dn = a.res === 'tight' ? blockY : inY;
      let x = mix(RACK[0]![0], tx, a1);
      let z = mix(RACK[0]![1], tz, a1);
      let y = mix(restY, hoverY, a1);
      y = mix(y, dn, a2);
      y = mix(y, hoverY, a3);
      x = mix(x, RACK[0]![0], a4);
      z = mix(z, RACK[0]![1], a4);
      y = mix(y, restY, a4);
      goRod.position.set(x, y, z);
    }
    // 멈춤 쪽
    {
      const b1 = seg(u, 0.5, 0.64);
      const b2 = seg(u, 0.64, 0.78);
      const b3 = seg(u, 0.86, 0.94);
      const b4 = seg(u, 0.94, 1);
      const dn = a.res === 'loose' ? inY : blockY;
      let x = mix(RACK[1]![0], tx, b1);
      let z = mix(RACK[1]![1], tz, b1);
      let y = mix(restY, hoverY, b1);
      y = mix(y, dn, b2);
      y = mix(y, hoverY, b3);
      x = mix(x, RACK[1]![0], b4);
      z = mix(z, RACK[1]![1], b4);
      y = mix(y, restY, b4);
      stopRod.position.set(x, y, z);
    }
    // 걸린 자리를 붉은 고리로
    const bad = (a.res === 'tight' && u > 0.28 && u < 0.5) || (a.res === 'loose' && u > 0.78 && u < 0.9);
    if (bad) {
      marker.at(body, [tx, TRAY_Y + 0.02, tz], 0);
      marker.mesh.rotation.x = -Math.PI / 2;
    } else marker.hide();
  };

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      if (anim) {
        anim.t += dt;
        if (anim.kind === 'gauge') poseGauge(anim);
        else {
          poseInsert(meshes[anim.part]!, anim);
          // 걸리는 순간 붉은 고리
          const u = anim.t / anim.dur;
          if (anim.res !== 'fit' && u > 0.5 && u < 0.72) {
            marker.at(body, [FX[anim.frame]!, PIN_Y, Z_FIT + 0.02], 0);
          } else if (anim.res !== 'fit') marker.hide();
        }
        if (anim.t >= anim.dur) {
          const done = anim;
          anim = null;
          finish(done);
        }
      }
      // 자리 잡은 부품들
      meshes.forEach((m, i) => {
        const p = ps[i];
        if (!p || (anim?.kind === 'insert' && anim.part === i)) return;
        if (p.st === 'tray') {
          const [tx, tz] = TRAY[i]!;
          const sel = i === selPart && !anim;
          m.position.set(tx, TRAY_Y + (sel ? 0.035 : 0), tz);
          m.rotation.set(-Math.PI / 2, 0, 0);
          m.scale.setScalar(1);
          if (anim?.kind === 'gauge' && anim.part === i && anim.t / anim.dur > 0.9 && anim.res !== 'good') m.scale.setScalar(Math.max(0.01, 1 - seg(anim.t / anim.dur, 0.9, 1)));
        } else if (p.st === 'frame') {
          p.spin += dt * (p.fr % 2 ? -1.6 : 1.6);
          m.position.set(FX[p.fr]!, PIN_Y, Z_FIT);
          m.rotation.set(0, 0, p.spin);
        } else m.scale.setScalar(0.0001);
      });
      // 고르기 고리
      const showRing = !anim && !!ui;
      const sp = ps[selPart];
      partRing.visible = showRing && !!sp && sp.st === 'tray';
      if (sp) partRing.position.set(TRAY[selPart]![0], TRAY_Y - 0.03, TRAY[selPart]![1]);
      frameRing.visible = showRing;
      frameRing.position.set(FX[selFrame]!, PIN_Y, PLATE_Z + 0.04);
      if (!anim || anim.kind !== 'gauge') {
        goRod.position.set(RACK[0]![0], 0.215, RACK[0]![1]);
        stopRod.position.set(RACK[1]![0], 0.215, RACK[1]![1]);
      }
    },
    dispose() {
      setHook('__mcC', null);
      meshes.forEach((m) => m.geometry.dispose());
      statics.forEach((m) => m.geometry.dispose());
      goRod.geometry.dispose();
      stopRod.geometry.dispose();
    }
  };
}
