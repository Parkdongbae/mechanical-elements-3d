// arch-korea-bridge 「우리나라의 홍예다리」 — 돌을 쌓아 만든 무지개 꼴 다리와 그 아래로 흐르는 물.
// 모형: 승선교 꼴(반원 홍예 하나, 받침은 자연 바위) · 청운교·백운교(두 겹 홍예) · 금천교·옥천교(두 칸) · 화홍교(일곱 칸, 수문) — 그림 카드를 고르면 모형이 바뀐다(B1-131~133, B1-136, B1-137).
// 체험: ① 「받침」(자연 바위 / 무른 흙) — 무른 흙이면 받침이 벌어지고 홍예 꼭대기가 내려앉는다(옆으로 미는 힘, B1-122·B1-137).
//       ② 그림 카드(4)를 설명 카드(4)에 맞춘다 — 틀리면 그 그림의 설명이 뜬다(B1-131~133·B1-137).
//       받침을 자연 바위로 두고 카드를 모두 맞추면 성공 글. 쉬움은 승선교가 먼저 맞춰져 있고, 보통은 설명 카드가 섞여 있다.
// 크기 숫자는 값 표(B1-135)에 있는 것만 글에 쓰고, 모형은 단순하게 그린다(꼬리표).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, el, resultLine, levelRow, infoInto, light, plinthFor, wedgeGeo, tag, tagSheet, forceLegend, disposeTree, rng, ease, D_COLOR, PUSH } from '../common';
import { KOREA, STATIONS, UI, FORCE } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type PartDef, assemble, mergeAll, boxG, flowMat, resetBtn, demoBtn, exposeState, viewOf, tagSeg } from './util';

const D = KOREA;
const DEP = 0.5;
const END = 0.14;
const YS = 0.2;
const WATER_Y = 0.07;

interface Var {
  n: number;
  R: number;
  t: number;
  gap: number;
  rings: 1 | 2;
  ns: number;
}
/** 그림 카드 순서(청운교·백운교 / 금천교와 옥천교 / 화홍교 / 승선교)와 같다 */
const VARS: Var[] = [
  { n: 1, R: 0.5, t: 0.2, gap: 0, rings: 2, ns: 13 },
  { n: 2, R: 0.4, t: 0.1, gap: 0.14, rings: 1, ns: 11 },
  { n: 7, R: 0.09, t: 0.04, gap: 0.05, rings: 1, ns: 7 },
  { n: 1, R: 0.62, t: 0.15, gap: 0, rings: 1, ns: 13 }
];
const SEUNG = 3;

function rockGeo(seed: number, sx: number, sy: number, sz: number, r: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 0.86 + 0.28 * (0.5 + 0.5 * Math.sin(x * 23.1 + y * 11.7 + z * 17.3 + seed));
    p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
  }
  g.computeVertexNormals();
  return g;
}

function ringStones(v: Var, cx: number, r0: number, r1: number, depth: number, offset: boolean): { left: THREE.BufferGeometry[]; right: THREE.BufferGeometry[]; key: THREE.BufferGeometry[] } {
  const out = { left: [] as THREE.BufferGeometry[], right: [] as THREE.BufferGeometry[], key: [] as THREE.BufferGeometry[] };
  const st = Math.PI / v.ns;
  const bounds: number[] = [];
  if (offset) {
    bounds.push(0);
    for (let j = 0; j < v.ns; j++) bounds.push(Math.min(Math.PI, j * st + st / 2));
    if (bounds[bounds.length - 1]! < Math.PI) bounds.push(Math.PI);
  } else for (let j = 0; j <= v.ns; j++) bounds.push(j * st);
  for (let j = 0; j + 1 < bounds.length; j++) {
    const a0 = bounds[j]!;
    const a1 = bounds[j + 1]!;
    if (a1 - a0 < 1e-3) continue;
    const g = wedgeGeo(r0, r1, a0, a1, depth, 0.012, 3);
    g.translate(cx, YS, 0);
    const mid = (a0 + a1) / 2;
    if (!offset && Math.abs(mid - Math.PI / 2) < st * 0.3) out.key.push(g);
    else if (mid > Math.PI / 2) out.left.push(g);
    else out.right.push(g);
  }
  return out;
}

/** 다리 하나의 부품들(승선교 꼴 = 3). soil 이면 받침 바위 대신 무른 흙 */
function bridgeDefs(c: Ctx, vi: number, soil: boolean): { defs: PartDef[]; half: number; H: number } {
  const v = VARS[vi]!;
  const M = c.M;
  const pitch = 2 * (v.R + v.t) + v.gap;
  const half = (v.n * 2 * (v.R + v.t) + (v.n - 1) * v.gap) / 2 + END;
  const H = YS + v.R + v.t + 0.14;
  const cx = (k: number): number => (k - (v.n - 1) / 2) * pitch;
  const defs: PartDef[] = [];
  // 홍예 위를 채운 돌(홍예 자리는 비워 둔다)
  const sh = new THREE.Shape();
  sh.moveTo(-half, YS);
  sh.lineTo(-half, H);
  sh.lineTo(half, H);
  sh.lineTo(half, YS);
  for (let k = v.n - 1; k >= 0; k--) {
    sh.lineTo(cx(k) + v.R + v.t, YS);
    sh.absarc(cx(k), YS, v.R + v.t, 0, Math.PI, false);
  }
  sh.closePath();
  const fill = new THREE.ExtrudeGeometry(sh, { depth: DEP, bevelEnabled: false, curveSegments: 20 });
  fill.translate(0, 0, -DEP / 2);
  defs.push({ key: 'fill', mat: M.stone, geo: fill });
  // 물속 기둥(홍예와 홍예 사이)
  if (v.n > 1) {
    const pl: THREE.BufferGeometry[] = [];
    for (let k = 0; k + 1 < v.n; k++) {
      const x0 = cx(k) + v.R;
      const x1 = cx(k + 1) - v.R;
      pl.push(boxG(x1 - x0, YS + 0.02, DEP, (x0 + x1) / 2, (YS + 0.02) / 2 - 0.01, 0));
    }
    defs.push({ key: 'piers', mat: M.stoneDark, geo: mergeAll(pl) });
  }
  // 홍예 돌: 왼쪽 반 · 오른쪽 반 · 이맛돌
  const L: THREE.BufferGeometry[] = [];
  const R: THREE.BufferGeometry[] = [];
  const K: THREE.BufferGeometry[] = [];
  const O: THREE.BufferGeometry[] = [];
  for (let k = 0; k < v.n; k++) {
    if (v.rings === 2) {
      const mid = v.R + v.t / 2;
      const a = ringStones(v, cx(k), v.R, mid, DEP + 0.04, false);
      L.push(...a.left);
      R.push(...a.right);
      K.push(...a.key);
      const b = ringStones(v, cx(k), mid, v.R + v.t, DEP, true);
      O.push(...b.left, ...b.right, ...b.key);
    } else {
      const a = ringStones(v, cx(k), v.R, v.R + v.t, DEP + 0.04, false);
      L.push(...a.left);
      R.push(...a.right);
      K.push(...a.key);
    }
  }
  defs.push({ key: 'ringL', mat: M.granite, geo: mergeAll(L) });
  defs.push({ key: 'ringR', mat: M.granite, geo: mergeAll(R) });
  defs.push({ key: 'keys', mat: M.stoneLight, geo: mergeAll(K) });
  if (O.length) defs.push({ key: 'ring2', mat: M.stoneDark, geo: mergeAll(O) });
  // 위의 길(+ 낮은 난간)
  const road = [boxG(half * 2 + 0.04, 0.05, DEP + 0.1, 0, H + 0.025, 0), boxG(half * 2 + 0.04, 0.05, 0.04, 0, H + 0.075, DEP / 2 + 0.03), boxG(half * 2 + 0.04, 0.05, 0.04, 0, H + 0.075, -DEP / 2 - 0.03)];
  defs.push({ key: 'deck', mat: M.stoneLight, geo: mergeAll(road) });
  // 받침: 자연 바위(거친 돌덩이) 또는 무른 흙(둥근 흙더미)
  const rx = half - 0.1;
  const mk = (sx: number, seed: number): THREE.BufferGeometry => {
    const g = soil ? new THREE.SphereGeometry(0.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2) : rockGeo(seed, 1.15, 0.85, 1.7, 0.27);
    if (soil) g.scale(1.1, 0.7, 1.6);
    g.translate(sx * rx, soil ? 0 : YS * 0.5, 0);
    return g;
  };
  defs.push({ key: 'rockL', mat: soil ? M.soil : M.granite, geo: mk(-1, 1) });
  defs.push({ key: 'rockR', mat: soil ? M.soil : M.granite, geo: mk(1, 4) });
  // 둑(풀)
  const bw = Math.max(0.05, 1.28 - half);
  defs.push({ key: 'bank', mat: M.grass, geo: mergeAll([boxG(bw, 0.14, 1.56, -half - bw / 2 + 0.02, 0.07, 0), boxG(bw, 0.14, 1.56, half + bw / 2 - 0.02, 0.07, 0)]) });
  return { defs, half, H };
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowD);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  const zf = DEP / 2 + 0.1;

  // ── 모형 상태 ──
  let vi = SEUNG;
  let soil = false;
  let active = false;
  let model = new THREE.Group();
  g.add(model);
  let mesh = new Map<string, THREE.Mesh>();
  let half = 1;
  const water = flowMat(c, 1, 3);
  let waterMesh: THREE.Mesh | null = null;
  const arrows = new THREE.Group();
  g.add(arrows);
  const arrOut = [new Arrow3(M.push, 0.02), new Arrow3(M.push, 0.02)];
  const arrIn = [new Arrow3(M.push, 0.02), new Arrow3(M.push, 0.02)];
  for (const a of [...arrOut, ...arrIn]) arrows.add(a.group);
  const footX = VARS[SEUNG]!.R + VARS[SEUNG]!.t / 2;
  const AY = YS + 0.05;
  const AZ = DEP / 2 + 0.18;
  [-1, 1].forEach((sx, k) => {
    arrOut[k]!.set(new THREE.Vector3(sx * (footX + 0.02), AY, AZ), new THREE.Vector3(sx * (footX + 0.24), AY, AZ));
    arrIn[k]!.set(new THREE.Vector3(sx * (footX + 0.62), AY, AZ), new THREE.Vector3(sx * (footX + 0.3), AY, AZ));
  });
  const tThrust = tag(FORCE.thrust, 0.05, PUSH);
  tThrust.position.set(0.82, YS + 0.2, AZ + 0.06);
  const tResist = tag(FORCE.resist, 0.05, PUSH);
  tResist.position.set(0.82, YS - 0.12, AZ + 0.06);
  arrows.add(tThrust, tResist);
  arrows.visible = false;

  const rebuild = (): void => {
    disposeTree(model);
    const b = bridgeDefs(c, vi, soil);
    half = b.half;
    const a = assemble(b.defs, active);
    model = a.group;
    mesh = a.mesh;
    g.add(model);
    // 물: 다리 아래를 지나 앞쪽으로 흐른다
    if (waterMesh) {
      waterMesh.geometry.dispose();
      waterMesh.removeFromParent();
    }
    waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, 1.56), water.mat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = WATER_Y;
    water.tex.repeat.set((half * 2) / 0.7, 1.56 / 0.7);
    model.add(waterMesh);
    // 이름표(고른 다리에 맞게)
    const L = D.labels;
    const items: { text: string; pos: [number, number, number]; color?: number }[] = [];
    const v = VARS[vi]!;
    items.push({ text: L.road, pos: [0, b.H + 0.17, 0.2], color: D_COLOR });
    if (vi === SEUNG) {
      items.push({ text: L.arch, pos: [0, YS + 0.3, zf], color: D_COLOR });
      items.push({ text: L.granite, pos: [0, b.H - 0.06, zf], color: D_COLOR });
      items.push({ text: soil ? L.soil : L.rock, pos: [half - 0.1, 0.62, zf + 0.1], color: D_COLOR });
      items.push({ text: L.water, pos: [-0.62, 0.14, 0.6], color: D_COLOR });
    } else {
      items.push({ text: D.exp.descs[vi]!, pos: [0, YS + v.R * 0.6 + 0.05, zf], color: D_COLOR });
      items.push({ text: L.water, pos: [-half + 0.5, 0.14, 0.6], color: D_COLOR });
    }
    model.add(tagSheet(items, 0.05));
  };
  rebuild();
  light(c, W(0, 3.6, 1.8), W(0, 0.5, 0), { intensity: 170, angle: 0.45 });

  // ── 체험 상태 ──
  let easy = true;
  let base = 0;
  let sel = -1;
  let matched = [false, false, false, false];
  let order = [0, 1, 2, 3];
  let demo = false;
  let demoT = 0;
  let demoStep = -1;
  let failK = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let baseSeg: { el: HTMLElement; set(i: number): void } | null = null;
  let picBtns: HTMLButtonElement[] = [];
  let descBtns: HTMLButtonElement[] = [];
  let descBox: HTMLElement | null = null;
  let badFlash = -1;
  const ok = (): boolean => matched.every(Boolean);

  const setVariant = (i: number): void => {
    if (vi === i) return;
    vi = i;
    rebuild();
  };
  const setSoil = (on: boolean): void => {
    if (soil === on) return;
    soil = on;
    rebuild();
  };
  const paint = (): void => {
    picBtns.forEach((b, i) => {
      b.classList.toggle('done', matched[i]!);
      b.classList.toggle('sel', sel === i);
    });
    descBtns.forEach((b, j) => {
      b.classList.toggle('done', matched[j]!);
      b.classList.toggle('bad', badFlash === j);
      b.classList.toggle('ar-blink', easy && sel >= 0 && j === sel && !matched[j]);
    });
  };
  const evaluate = (): void => {
    if (!res) return;
    if (base === 1) {
      res.set('bad', D.exp.failSoft);
      return;
    }
    if (ok()) res.set('ok', D.exp.success);
  };
  const doBase = (i: number): void => {
    base = i;
    baseSeg?.set(i);
    if (i === 1) setVariant(SEUNG);
    setSoil(i === 1);
    if (i === 0 && res && res.kind() === 'bad') res.set('info', D.exp.okBase);
    evaluate();
    paint();
  };
  const doPic = (i: number): void => {
    if (matched[i]) return;
    sel = i;
    if (base === 1 && i !== SEUNG) {
      base = 0;
      baseSeg?.set(0);
      setSoil(false);
    }
    setVariant(i);
    res?.set('info', D.exp.pickDesc);
    paint();
  };
  const doDesc = (j: number): void => {
    // 이미 맞춘 설명 카드는 아무 일도 하지 않는다(다 맞춘 뒤 성공 글을 「먼저 그림 카드를…」로 덮지 않게)
    if (matched[j]) return;
    if (sel < 0) {
      res?.set('info', D.exp.pickFirst);
      return;
    }
    if (j === sel) {
      matched[sel] = true;
      const f = D.exp.facts[sel]!;
      sel = -1;
      badFlash = -1;
      res?.set('info', `${D.exp.matched} ${f}`);
      evaluate();
    } else {
      badFlash = j;
      res?.set('bad', `${UI.whyWrong} ${D.exp.facts[sel]!}`);
    }
    paint();
  };
  const reset = (): void => {
    demo = false;
    base = 0;
    sel = -1;
    badFlash = -1;
    matched = [false, false, false, easy];
    const r = rng(11);
    order = [0, 1, 2, 3];
    if (!easy) for (let i = 3; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    baseSeg?.set(0);
    soil = false;
    vi = SEUNG;
    rebuild();
    res?.set('', '');
    if (descBox) {
      descBtns.sort((a, b) => order.indexOf(Number(a.dataset.i)) - order.indexOf(Number(b.dataset.i)));
      for (const b of descBtns) descBox.appendChild(b);
    }
    paint();
  };

  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: viewOf(s, top, 3.5, 1.7, 0.55),
    orbit: [1.2, 5.5],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      easy = true;
      levelRow(p, D.exp.easy, D.exp.normal, (e) => {
        easy = e;
        reset();
      });
      tagSeg(p.body.querySelector('.mk-exp-seg'), 'lv');
      p.text(D.exp.how);
      p.body.appendChild(el('div', 'ar-sec', D.exp.base));
      baseSeg = p.choices(D.exp.bases, (i) => {
        demo = false;
        doBase(i);
      });
      tagSeg(baseSeg.el, 'base');
      p.body.appendChild(forceLegend(false));
      p.body.appendChild(el('div', 'ar-sec', D.exp.picHead));
      const pics = el('div', 'ar-pick');
      picBtns = D.exp.pics.map((t, i) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.dataset.k = `pic${i}`;
        b.addEventListener('click', () => {
          demo = false;
          doPic(i);
        });
        pics.appendChild(b);
        return b;
      });
      p.body.appendChild(pics);
      p.body.appendChild(el('div', 'ar-sec', D.exp.descHead));
      descBox = el('div', 'ar-pick');
      descBtns = D.exp.descs.map((t, j) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.dataset.k = `desc${j}`;
        b.dataset.i = String(j);
        b.addEventListener('click', () => {
          demo = false;
          doDesc(j);
        });
        return b;
      });
      for (const b of descBtns) descBox.appendChild(b);
      p.body.appendChild(descBox);
      res = resultLine(p.body);
      const row = el('div', 'ar-row');
      row.append(
        demoBtn(() => {
          reset();
          demo = true;
          demoT = 0;
          demoStep = -1;
          res?.set('info', D.exp.demo);
        }),
        resetBtn(p, reset)
      );
      p.body.appendChild(row);
      reset();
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
      base = 0;
      sel = -1;
      res = null;
      baseSeg = null;
      picBtns = [];
      descBtns = [];
      descBox = null;
      soil = false;
      vi = SEUNG;
      rebuild();
    }
  });
  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 1.6, verb: UI.look, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });
  tags.add(D.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: D_COLOR });
  const unexpose = exposeState('korea', () => ({ vi, base, soil, sel, matched: [...matched], order: [...order], easy, kind: res?.kind() ?? '', demo, failK: +failK.toFixed(2), active }));

  return {
    update(dt) {
      water.tex.offset.y += dt * 0.35;
      if (demo) {
        demoT += dt;
        const step = Math.floor(demoT / 1.3);
        while (demoStep < step) {
          demoStep++;
          // 0 무른 흙 → 2 자연 바위 → 그림 카드 고르고 설명 카드 맞추기를 차례로
          if (demoStep === 0) doBase(1);
          else if (demoStep === 2) doBase(0);
          else if (demoStep >= 3 && demoStep <= 10) {
            const i = [3, 0, 1, 2][(demoStep - 3) >> 1]!;
            if (matched[i]) continue;
            if ((demoStep - 3) % 2 === 0) doPic(i);
            else doDesc(i);
          } else if (demoStep > 10) {
            demo = false;
            evaluate();
          }
        }
      }
      // 무른 흙이면 받침이 벌어지고 홍예 꼭대기가 내려앉는다(승선교 꼴에서만)
      const target = soil && vi === SEUNG && active ? 1 : 0;
      failK = ease(failK, target, dt, 3);
      const rl = mesh.get('ringL');
      const rr = mesh.get('ringR');
      const ky = mesh.get('keys');
      const bl = mesh.get('rockL');
      const br = mesh.get('rockR');
      if (rl && rr && ky && bl && br) {
        rl.position.x = -0.07 * failK;
        rr.position.x = 0.07 * failK;
        ky.position.y = -0.05 * failK;
        bl.position.x = -0.1 * failK;
        br.position.x = 0.1 * failK;
        bl.position.y = br.position.y = -0.025 * failK;
      }
      arrows.visible = active && vi === SEUNG;
      if (arrows.visible) {
        for (const a of arrIn) a.visible = !soil;
        tResist.visible = !soil;
        const shift = 0.07 * failK;
        arrOut[0]!.group.position.x = -shift;
        arrOut[1]!.group.position.x = shift;
      }
    },
    dispose() {
      unexpose();
      exp.exit();
    }
  };
}
