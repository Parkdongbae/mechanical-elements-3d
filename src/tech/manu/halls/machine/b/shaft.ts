// machine-shaft 「물의 힘을 층마다 나눠요」(작업자 b/) — 공장 단면 모형: 수차 → 큰 축 → 톱니바퀴 → 세운 축 → 톱니바퀴 → 천장 가로 축 → 풀리 → 가죽 벨트 → 기계 넷(방적기·직기·선반·드릴).
// 체험: 기계 이름을 눌러 벨트를 하나씩 걸어 돌린다. 수차의 힘은 정해져 있어(체험용 숫자) 너무 많이 이으면 축이 느려지고, 벨트를 빼면 그 기계만 멈춘다.
// 실패: 너무 많이 이음 · 톱니바퀴 이음을 빠르게 돌림(거칠고 시끄러움, M2-033) · 물을 막음. 글은 data.ts 의 SHAFT(M2-031 ~ M2-033, M2-035).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, collapseKeep, rigid, B_COLOR, clamp01, ease } from '../common';
import { SHAFT, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { frameZ, viewOf, Blob, toothed, spokes, beltGeometry, beltTexture, box, Timeline, row } from './base';

const T = SHAFT.exp;
const L = SHAFT.labels;
const WX = -0.98; // 수차·세운 축 x
const LZ = -0.52; // 세운 축·가로 축 z
const LY = 1.2; // 가로 축 y
const PX = [-0.3, 0.12, 0.54, 0.96]; // 기계·풀리 x
const MZ = -0.05; // 기계 묶음 z
const PY = 0.62; // 기계 풀리 y
const CAP = T.capacity;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frameZ(c, s, tags, SHAFT.title, undefined, 1.78, c.M.glowB, B_COLOR);
  const g = f.g;
  const M = c.M;
  const body = new THREE.Group();
  g.add(body);

  // ── 바닥·뒷벽·걸이 ──
  body.add(box(M.woodDark, [2.5, 0.03, 1.5], [0, 0.015, 0]));
  body.add(box(M.plaster, [2.5, 1.5, 0.05], [0, 0.78, -0.745]));
  body.add(box(M.brick, [2.5, 0.22, 0.06], [0, 0.14, -0.74]));
  for (const x of [-0.62, 0.3, 0.75, 1.17]) {
    body.add(box(M.iron, [0.05, 0.08, 0.1], [x, LY - 0.06, LZ - 0.04]), box(M.iron, [0.07, 0.14, 0.02], [x, LY - 0.03, -0.71]));
  }
  // 수로(위에서 수차 꼭대기로 물을 떨어뜨린다)
  body.add(box(M.wood, [0.42, 0.04, 0.2], [-1.12, 1.0, 0.3]), box(M.wood, [0.02, 0.07, 0.2], [-1.32, 1.03, 0.3]));
  body.add(box(M.wood, [0.03, 1.0, 0.03], [-1.28, 0.5, 0.4]), box(M.wood, [0.03, 1.0, 0.03], [-1.28, 0.5, 0.2]));
  // 수차 받는 물받이 바닥
  body.add(box(M.water, [0.7, 0.012, 0.3], [-0.98, 0.036, 0.3]));

  // ── 수차(나무) ──
  const wheelG = new THREE.Group();
  wheelG.position.set(WX, 0.5, 0.3);
  const wb = new Blob();
  for (const z of [-0.075, 0.075]) wb.add(new THREE.TorusGeometry(0.42, 0.02, 6, 36), [0, 0, z]);
  for (let k = 0; k < 6; k++) wb.box([0.035, 0.84, 0.03], [0, 0, 0.0], [0, 0, (k * Math.PI) / 6]);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    wb.box([0.1, 0.02, 0.15], [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0], [0, 0, a + 0.35]);
  }
  wb.cyl(0.055, 0.2, [0, 0, 0], 'z', 14);
  wheelG.add(wb.mesh(M.wood));
  body.add(wheelG);

  // ── 큰 축(가로로 들어옴, z 방향) + 아래 톱니바퀴 ──
  const mainG = new THREE.Group();
  mainG.position.set(WX, 0.5, 0);
  const mb = new Blob();
  mb.cyl(0.03, 0.82, [0, 0, -0.06], 'z', 12);
  mb.box([0.014, 0.014, 0.16], [0.032, 0, 0.0]);
  mainG.add(mb.mesh(M.steel));
  body.add(mainG);
  const flowM = c.P.get('mc:b-flow', () => new THREE.MeshStandardMaterial({ color: 0x1b3a58, emissive: B_COLOR, emissiveIntensity: 0, roughness: 0.4 }));
  const flows: THREE.Mesh[] = [];
  const bandOn = (grp: THREE.Group, b: Blob): void => {
    const m = b.mesh(flowM);
    grp.add(m);
    flows.push(m);
  };
  bandOn(mainG, new Blob().cyl(0.036, 0.05, [0, 0, 0.12], 'z', 12).cyl(0.036, 0.05, [0, 0, -0.18], 'z', 12));

  const gearA = new THREE.Group(); // 큰 축 끝(축 z)
  gearA.position.set(WX, 0.5, LZ + 0.08);
  gearA.add(new THREE.Mesh(toothed(0.075, 12, 0.04), M.brass));
  const gearB = new THREE.Group(); // 세운 축 아래(축 y)
  gearB.position.set(WX, 0.5, LZ);
  const gbm = new THREE.Mesh(toothed(0.075, 12, 0.04), M.brass);
  gbm.rotation.x = Math.PI / 2;
  gearB.add(gbm);
  const gearC = new THREE.Group(); // 세운 축 위(축 y)
  gearC.position.set(WX, LY, LZ);
  const gcm = new THREE.Mesh(toothed(0.075, 12, 0.04), M.brass);
  gcm.rotation.x = Math.PI / 2;
  gearC.add(gcm);
  const gearD = new THREE.Group(); // 가로 축 끝(축 x)
  gearD.position.set(WX + 0.08, LY, LZ);
  const gdm = new THREE.Mesh(toothed(0.075, 12, 0.04), M.brass);
  gdm.rotation.y = Math.PI / 2;
  gearD.add(gdm);
  body.add(gearA, gearB, gearC, gearD);

  // ── 세운 축 ──
  const upG = new THREE.Group();
  upG.position.set(WX, 0.65, LZ);
  const ub = new Blob();
  ub.cyl(0.028, 1.3, [0, 0, 0], 'y', 12);
  ub.box([0.013, 0.5, 0.013], [0.03, -0.1, 0]);
  upG.add(ub.mesh(M.steel));
  bandOn(upG, new Blob().cyl(0.034, 0.05, [0, -0.35, 0], 'y', 12).cyl(0.034, 0.05, [0, 0.3, 0], 'y', 12));
  body.add(upG);
  body.add(box(M.iron, [0.1, 0.03, 0.1], [WX, 0.02, LZ]));

  // ── 천장 가로 축 + 풀리 ──
  const lineG = new THREE.Group();
  lineG.position.set(0.15, LY, LZ);
  const lb = new Blob();
  lb.cyl(0.028, 2.1, [0, 0, 0], 'x', 12);
  lb.box([0.5, 0.013, 0.013], [0.2, 0.03, 0]);
  lineG.add(lb.mesh(M.steel));
  const lp = new Blob();
  for (const x of PX) {
    lp.cyl(0.1, 0.08, [x - 0.15, 0, 0], 'x', 22);
    lp.cyl(0.108, 0.012, [x - 0.15 - 0.04, 0, 0], 'x', 22);
    lp.cyl(0.108, 0.012, [x - 0.15 + 0.04, 0, 0], 'x', 22);
  }
  lineG.add(lp.mesh(M.iron));
  bandOn(lineG, new Blob().cyl(0.036, 0.05, [-0.6, 0, 0], 'x', 12).cyl(0.036, 0.05, [1.0, 0, 0], 'x', 12));
  body.add(lineG);

  // ── 기계 넷(고정 부품은 body 에, 움직이는 부품은 묶음에) ──
    const mvPulley: THREE.Mesh[] = [];
  const mvAnim: THREE.Object3D[] = [];
  const mvSpin: THREE.Object3D[] = [];
  const stat = (m: THREE.Mesh, x: number): void => {
    m.position.x += x;
    body.add(m);
  };
  const sb = (mat: THREE.Material, fn: (b: Blob) => void, x: number): void => {
    const b = new Blob();
    fn(b);
    stat(b.mesh(mat), x);
  };
  PX.forEach((x) => {
    // 풀리 받침(기둥 + 팔)
    sb(M.iron, (b) => b.box([0.03, PY + 0.03, 0.03], [0, (PY + 0.03) / 2, LZ + 0.0]).box([0.03, 0.03, 0.26], [0, 0.52, MZ + (LZ - MZ) / 2 + 0.07]), x);
    const pm = new Blob().cyl(0.07, 0.08, [0, 0, 0], 'x', 20).cyl(0.078, 0.012, [-0.04, 0, 0], 'x', 20).cyl(0.078, 0.012, [0.04, 0, 0], 'x', 20).mesh(M.iron);
    pm.position.set(x, PY, LZ);
    body.add(pm);
    mvPulley.push(pm);
  });
  // 0 방적기: 받침 + 양쪽 틀 + 실패 + 앞 바퀴(돎)
  sb(M.woodDark, (b) => b.box([0.38, 0.05, 0.46], [0, 0.055, 0]).box([0.36, 0.03, 0.04], [0, 0.46, 0.14]).box([0.36, 0.03, 0.04], [0, 0.46, -0.14]), PX[0]!);
  sb(M.paint, (b) => b.box([0.03, 0.42, 0.4], [-0.17, 0.25, 0]).box([0.03, 0.42, 0.4], [0.17, 0.25, 0]), PX[0]!);
  sb(M.yarn, (b) => {
    for (const bx of [-0.11, -0.04, 0.03, 0.1]) {
      b.cyl(0.028, 0.12, [bx, 0.15, 0.1], 'y', 12).cyl(0.028, 0.12, [bx, 0.15, -0.06], 'y', 12);
      b.cyl(0.003, 0.3, [bx, 0.31, 0.1], 'y', 4).cyl(0.003, 0.3, [bx, 0.31, -0.06], 'y', 4);
    }
  }, PX[0]!);
  {
    const wm = new Blob();
    spokes(wm, 0.11, 4, 0.012);
    const m = wm.mesh(M.brass);
    m.position.set(PX[0]!, 0.3, MZ + 0.28);
    body.add(m);
    mvSpin.push(m);
  }
  // 1 직기: 네 기둥 + 들보 + 천 + 날실 + 앞뒤로 흔들리는 바디 + 북
  sb(M.woodLight, (b) => {
    for (const sx of [-0.16, 0.16]) for (const sz of [-0.2, 0.2]) b.box([0.03, 0.5, 0.03], [sx, 0.28, sz]);
    b.box([0.36, 0.03, 0.03], [0, 0.53, -0.2]).box([0.36, 0.03, 0.03], [0, 0.53, 0.2]).box([0.03, 0.03, 0.43], [-0.16, 0.53, 0]).box([0.03, 0.03, 0.43], [0.16, 0.53, 0]);
    b.box([0.36, 0.04, 0.4], [0, 0.07, 0]);
  }, PX[1]!);
  sb(M.paper, (b) => b.box([0.28, 0.012, 0.22], [0, 0.3, 0.1], [0.28, 0, 0]), PX[1]!);
  sb(M.yarn, (b) => {
    for (let k = 0; k < 7; k++) b.cyl(0.003, 0.4, [-0.12 + k * 0.04, 0.42, -0.02], 'z', 4);
  }, PX[1]!);
  const batten = new THREE.Group();
  batten.position.set(PX[1]!, 0.32, MZ + 0.03);
  batten.add(box(M.iron, [0.3, 0.02, 0.025], [0, 0.18, 0]), box(M.iron, [0.3, 0.02, 0.025], [0, -0.03, 0]));
  for (const sx of [-0.14, 0.14]) batten.add(box(M.iron, [0.02, 0.22, 0.025], [sx, 0.075, 0]));
  const shuttle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.025), M.brass);
  shuttle.position.set(0, 0.04, 0.02);
  batten.add(shuttle);
  body.add(batten);
  mvAnim.push(batten);
  // 2 선반: 받침대 + 주축대 + 심압대 + 왕복대 + 돌아가는 가공물
  sb(M.iron, (b) => b.box([0.38, 0.04, 0.22], [0, 0.14, 0]).box([0.04, 0.12, 0.2], [-0.15, 0.07, 0]).box([0.04, 0.12, 0.2], [0.15, 0.07, 0]), PX[2]!);
  sb(M.paint, (b) => b.box([0.1, 0.14, 0.15], [-0.14, 0.23, 0]).box([0.06, 0.1, 0.1], [0.15, 0.21, 0]).box([0.08, 0.05, 0.19], [0.0, 0.185, 0.0]).box([0.04, 0.05, 0.05], [0.0, 0.235, 0.07]), PX[2]!);
  {
    const wp = new Blob();
    wp.cyl(0.055, 0.03, [-0.06, 0, 0], 'x', 6);
    wp.cyl(0.035, 0.2, [0.04, 0, 0], 'x', 6);
    const m = wp.mesh(M.chrome);
    m.position.set(PX[2]!, 0.27, MZ);
    body.add(m);
    mvSpin.push(m);
  }
  // 3 드릴: 받침 + 기둥 + 머리 + 작업대, 위아래로 움직이는 날
  sb(M.iron, (b) => b.box([0.22, 0.04, 0.26], [0, 0.05, 0]).cyl(0.025, 0.55, [-0.06, 0.3, -0.04], 'y', 12), PX[3]!);
  sb(M.paint, (b) => b.box([0.14, 0.12, 0.16], [-0.01, 0.55, 0.02]).box([0.16, 0.02, 0.16], [0, 0.22, 0.02]).box([0.06, 0.05, 0.06], [0.0, 0.255, 0.02]), PX[3]!);
  {
    const dr = new THREE.Group();
    dr.position.set(PX[3]!, 0.4, MZ + 0.07);
    const bit = new Blob().cyl(0.012, 0.16, [0, 0.02, 0], 'y', 6).cyl(0.03, 0.04, [0, 0.12, 0], 'y', 10).mesh(M.chrome);
    dr.add(bit);
    body.add(dr);
    mvAnim.push(dr);
  }

  // ── 벨트(납작한 넓은 면이 풀리 테를 감싸고, 벨트 폭 방향 = 풀리 축 방향 x) ──
  const bt = beltTexture((gg, w, h) => {
    gg.fillStyle = '#4a2a14';
    gg.fillRect(0, 0, w, h);
    gg.fillStyle = '#2e1809';
    gg.fillRect(0, 0, 6, h);
  });
  const beltM = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.75, side: THREE.DoubleSide, emissive: B_COLOR, emissiveIntensity: 0 });
  const belts: THREE.Mesh[] = PX.map((x) => {
    const { geo } = beltGeometry({ c1: [LZ, LY], r1: 0.1, c2: [LZ, PY], r2: 0.07, thick: 0.014, width: 0.07, map: (u, v, w) => [x + w, v, u] });
    const m = new THREE.Mesh(geo, beltM);
    body.add(m);
    return m;
  });

  // ── 물 흐름(수로 위 물 + 떨어지는 물) ──
  const wt = beltTexture((gg, w, h) => {
    gg.fillStyle = '#3c86c8';
    gg.fillRect(0, 0, w, h);
    gg.fillStyle = '#bfe3fa';
    gg.fillRect(8, 0, 10, h);
    gg.fillRect(36, 0, 6, h);
  });
  wt.repeat.set(3, 1);
  const waterM = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.2, metalness: 0.1, emissive: 0x153a5a, emissiveIntensity: 0.4 });
  const flowSurf = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.014, 0.16), waterM);
  flowSurf.position.set(-1.12, 1.03, 0.3);
  const fall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.16), waterM);
  fall.position.set(-0.94, 0.97, 0.3);
  body.add(flowSurf, fall);

  collapseKeep(body, [wheelG, mainG, gearA, gearB, gearC, gearD, upG, lineG, ...mvPulley, ...belts, ...mvSpin, ...mvAnim, flowSurf, fall]);
  rigid([batten], [shuttle]); // 바디 틀은 묶음째 흔들리니 한 메시로(북은 따로 오가고, 묶음의 마지막 자식으로 남는다)

  // 떼어 보기: 가로 축 → 톱니바퀴 → 세운 축 순서로
  const ex = new Explode(
    [
      { obj: wheelG, dir: [-1, 0, 0.4], dist: 0.28, label: L.wheel },
      { obj: mainG, dir: [0, 0, 1], dist: 0.3, label: L.main, labelOffset: [0.12, 0.12, 0.08] },
      { obj: gearA, dir: [0, 0, 1], dist: 0.22, label: L.gear, labelOffset: [0.15, -0.1, 0.0] },
      { obj: gearB, dir: [-1, 0, 0], dist: 0.2 },
      { obj: upG, dir: [-1, 0, 0], dist: 0.34, label: L.upright, labelOffset: [-0.24, 0, 0] },
      { obj: gearC, dir: [-1, 0, 0], dist: 0.2 },
      { obj: gearD, dir: [0, 1, 0], dist: 0.18 },
      { obj: lineG, dir: [0, 1, 0], dist: 0.34, label: L.line, labelOffset: [0.8, 0.2, 0] }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.06 }
  );
  g.add(ex.labels);

  // ── 체험 상태 ──
  const marker = new Marker(0.09);
  const tl = new Timeline();
  const on = [false, false, false, false];
  let gate = true;
  let geared = false;
  let easy = true;
  let demo = false;
  let fast = 1;
  let spd = 1; // 축 빠르기(0~1), 보이는 값
  let target = 1;
  let ok = false;
  let result: '' | 'ok' | 'over' | 'gate' | 'fast' | 'more' | 'none' | 'out' = '';
  let ui: {
    res: ReturnType<typeof resultLine>;
    meter: { set(k: number, text?: string): void };
    tip: HTMLElement;
    mb: HTMLButtonElement[];
    gate: HTMLButtonElement;
    fast: HTMLButtonElement;
  } | null = null;
  const used = (): number => T.loads.reduce((a, l, i) => a + (on[i] ? l : 0), 0);
  const count = (): number => on.filter(Boolean).length;
  const speedOf = (): number => (!gate ? 0 : used() > CAP ? CAP / used() : 1);
  const paint = (): void => {
    if (!ui) return;
    const sp = speedOf();
    ui.meter.set(sp, fill(T.meterVal, { 값: Math.round(sp * 100) }));
    ui.tip.textContent = easy ? fill(T.tip, { 힘: CAP, 쓰는: used() }) : '';
    ui.mb.forEach((b, i) => {
      b.textContent = `${T.machines[i]} · ${on[i] ? T.beltOff : T.beltOn}`;
      b.classList.toggle('mc-on', on[i]!);
    });
    ui.gate.textContent = gate ? T.stop : T.run;
    ui.fast.textContent = geared ? T.slow : T.fast;
    ui.fast.classList.toggle('mc-on', geared);
  };
  const judge = (changed: number): void => {
    if (!ui) return;
    marker.hide();
    ok = false;
    const n = count();
    if (geared) {
      result = 'fast';
      ui.res.set('bad', T.failFast);
      marker.at(g, [WX, 0.62, LZ + 0.1], 0);
    } else if (!gate) {
      result = n ? 'gate' : '';
      if (n) {
        ui.res.set('bad', T.failGate);
        marker.at(g, [WX, 0.98, 0.42], 0);
      } else ui.res.set('info', T.none);
    } else if (used() > CAP) {
      result = 'over';
      ui.res.set('bad', T.failOver);
      marker.at(g, [0.15, LY + 0.15, LZ + 0.2], 0);
    } else if (n >= 3) {
      result = 'ok';
      ok = true;
      ui.res.set('ok', demo ? T.demo + ' ' + T.ok : T.ok);
      demo = false;
    } else if (n === 0) {
      result = 'none';
      ui.res.set('info', T.none);
    } else if (changed >= 0 && !on[changed]) {
      result = 'out';
      ui.res.set('info', fill(T.beltOut, { 기계: T.machines[changed]! }));
    } else {
      result = 'more';
      ui.res.set('info', fill(T.more, { 수: n }));
    }
    paint();
  };
  const toggle = (i: number): void => {
    on[i] = !on[i];
    judge(i);
  };
  const setGate = (v: boolean): void => {
    gate = v;
    judge(-1);
  };
  const setFast = (v: boolean): void => {
    geared = v;
    judge(-1);
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    on.fill(false);
    gate = true;
    geared = false;
    result = '';
    ok = false;
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    ui?.res.set('info', T.demo);
    tl.add(1.0, () => toggle(0));
    tl.add(1.2, () => toggle(1));
    tl.add(1.2, () => toggle(3));
  };

  const view = viewOf(f, 2.4, 1.4, 0.62, 0.75, -0.2);
  const exp = new Exp({
    title: SHAFT.title,
    line: SHAFT.line,
    desc: SHAFT.desc,
    view,
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.how);
      const meter = p.meter(T.meter);
      const tip = el('div', 'mc-tip');
      p.body.appendChild(tip);
      const grid = el('div', 'mc-grid2');
      const mb = T.machines.map((_n, i) => {
        const b = el('button', 'mk-btn');
        b.type = 'button';
        b.addEventListener('click', () => {
          if (demo) {
            tl.cancel();
            demo = false;
          }
          toggle(i);
        });
        grid.appendChild(b);
        return b;
      });
      p.body.appendChild(grid);
      const [gb, fb] = row(p.body, [
        [T.stop, () => setGate(!gate)],
        [T.fast, () => setFast(!geared)]
      ]);
      const res = resultLine(p.body);
      ui = { res, meter, tip, mb, gate: gb!, fast: fb! };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      explodeSlider(p, ex, UI.explode);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      resetRun();
      setHook('__mcB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[SHAFT.id], B_COLOR),
    exit: () => {
      resetRun();
      ex.set(0, true);
      ui = null;
      setHook('__mcB', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    toggle,
    gate: (v: number) => setGate(!!v),
    geared: (v: number) => setFast(!!v),
    reset: resetRun,
    demo: startDemo,
    state: () => ({ id: SHAFT.id, easy, demo, on: [...on], gate, geared, used: used(), speed: +speedOf().toFixed(2), result, ok, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: SHAFT.id, title: SHAFT.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.85, experience: exp, desc: SHAFT.desc });

  let loomPhase = 0;
  let drillPhase = 0;
  const gearJ = [gearA, gearB, gearC, gearD];
  const gearRest = gearJ.map((q) => q.position.clone());
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      ex.update(dt0);
      target = speedOf();
      spd = ease(spd, target, dt0, 2.2);
      const w = 1.1 * spd * (geared ? 2.6 : 1);
      wheelG.rotation.z -= dt0 * w;
      mainG.rotation.z -= dt0 * w;
      gearA.rotation.z -= dt0 * w;
      gearB.rotation.y -= dt0 * w;
      upG.rotation.y -= dt0 * w;
      gearC.rotation.y -= dt0 * w;
      gearD.rotation.x -= dt0 * w;
      lineG.rotation.x -= dt0 * w;
      // 톱니바퀴를 빠르게 돌리면 거칠게 덜덜 떤다
      gearJ.forEach((q, i) => {
        const r = gearRest[i]!;
        const sh = geared && spd > 0.1 ? 0.006 : 0;
        q.position.set(r.x + Math.sin(t * 61 + i * 2) * sh, r.y + Math.cos(t * 53 + i) * sh, r.z + Math.sin(t * 47 + i * 3) * sh);
      });
      // 물
      wt.offset.x -= dt0 * (gate ? 1.1 : 0);
      flowSurf.visible = gate;
      fall.visible = gate;
      // 힘이 가는 길(파란 띠): 물이 닿으면 켜지고, 벨트마다 걸리면 이어진다
      flowM.emissiveIntensity = gate ? 0.9 + spd * 0.9 : 0;
      const powered = gate && spd > 0.02;
      beltM.emissiveIntensity = powered ? 0.18 : 0;
      belts.forEach((b, i) => {
        b.visible = on[i]!;
        mvPulley[i]!.rotation.x -= dt0 * w * 1.43 * (on[i] && gate ? 1 : 0);
      });
      bt.offset.x -= dt0 * w * 0.9 * 0.2;
      // 기계별 움직임
      const sp = (i: number): number => (on[i] && gate ? spd * (geared ? 2.6 : 1) : 0);
      mvSpin[0]!.rotation.z -= dt0 * sp(0) * 5;
      loomPhase += dt0 * sp(1) * 4.2;
      batten.position.z = MZ + 0.03 + Math.sin(loomPhase) * 0.035;
      batten.children[batten.children.length - 1]!.position.x = Math.sin(loomPhase * 0.5) * 0.11;
      mvSpin[1]!.rotation.x -= dt0 * sp(2) * 7;
      drillPhase += dt0 * sp(3) * 3.4;
      mvAnim[1]!.position.y = 0.4 - (0.5 - 0.5 * Math.cos(drillPhase)) * 0.12;
      mvAnim[1]!.rotation.y += dt0 * sp(3) * 9;
      void ok;
      void clamp01;
    },
    dispose() {
      setHook('__mcB', null);
    }
  };
}
