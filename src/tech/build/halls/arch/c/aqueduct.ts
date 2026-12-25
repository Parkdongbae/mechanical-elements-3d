// arch-aqueduct 「수도교」 — 네모 받침 위에 골짜기(양쪽 둔덕 + 강) 하나와 그 위를 건너는 3층 아치 다리, 맨 위의 물길을 크게 세운 모형.
// 체험: 「물길의 기울기」(평평하게 · 조금씩 낮아지게 · 가파르게)를 고르고, 골짜기에서 「아치 다리 놓기」를 눌러 물길 높이를 이어 준 뒤 「물 흘리기」.
//   · 다리를 놓지 않으면 물길이 골짜기 바닥으로 내려가 물이 거기 고인다(B1-176, 일반 원리).
//   · 평평하면 물이 흐르지 못하고 고이고(B1-188), 가파르면 물이 세게 달려 물길 밖으로 넘친다(일반 원리).
//   · 조금씩 낮아지고 다리를 놓으면 물이 저절로 끝까지 흘러 성공 글. 「연습용 계산」 1 km 에 25 cm 씩 50 km 면 약 12.5 m(B1-187·188).
//   「미는 힘 보기」: 줄지은 아치의 가운데 기둥은 양쪽에서 미는 힘이 서로 맞서고, 양 끝 받침만 바깥으로 밀린다(일반 원리).
// 그리기 호출: 아치 층 셋 + 물길 + 물(한 번에 그리는 InstancedMesh) + 이름표 1 (물·화살표는 체험 중에만). 둔덕·강은 정적 묶음.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, el, infoInto, light, plinthFor, slotView, tag, tagSheet, disposeTree, forceLegend, ease, smooth, C_COLOR, PUSH } from '../common';
import { AQUEDUCT, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { boxG, btn, addRow, paintToggle, Lab, v3, mergeGeos } from '../b/kit';

const D = AQUEDUCT;
const H0 = 0.95; // 둔덕 윗면
const RIV = 0.1; // 강 높이
const YC = 1.1; // 물길 왼쪽 끝 높이
/** 물길 기울기별 오른쪽 끝이 낮아지는 양(모형 m) */
const DROP = [0, 0.05, 0.18];
const NS = 49;
const NI = 48;
const NSPILL = 12;
const XL = -1.26;
const XR = 1.26;

const terrainY = (x: number): number => {
  const ax = Math.abs(x);
  if (ax >= 0.92) return H0;
  if (ax <= 0.5) return RIV;
  return RIV + ((ax - 0.5) / 0.42) * (H0 - RIV);
};

/** 아치 구멍이 뚫린 층(원점은 층 아래 가운데) */
function tierGeo(half: number, y0: number, y1: number, n: number, pierW: number, springH: number, depth: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(-half, 0);
  sh.lineTo(half, 0);
  sh.lineTo(half, y1 - y0);
  sh.lineTo(-half, y1 - y0);
  sh.closePath();
  const aw = (2 * half - (n + 1) * pierW) / n;
  for (let k = 0; k < n; k++) {
    const hx0 = -half + pierW + k * (aw + pierW);
    const r = aw / 2;
    const p = new THREE.Path();
    p.moveTo(hx0, 0.01);
    p.lineTo(hx0 + aw, 0.01);
    p.lineTo(hx0 + aw, springH);
    p.absarc(hx0 + r, springH, r, 0, Math.PI, false);
    p.lineTo(hx0, 0.01);
    sh.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** 물길의 높이 선(왼쪽 → 오른쪽) */
function pathY(bridged: boolean, slope: number): { px: number[]; py: number[] } {
  const px: number[] = [];
  const py: number[] = [];
  for (let i = 0; i < NS; i++) {
    const x = XL + ((XR - XL) * i) / (NS - 1);
    const base = bridged ? YC : terrainY(x) + (YC - H0);
    px.push(x);
    const y = base - (DROP[slope]! * (x - XL)) / (XR - XL);
    py.push(bridged ? y : Math.max(y, terrainY(x) + 0.06));
  }
  return { px, py };
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowC);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  const addS = (geo: THREE.BufferGeometry, mat: THREE.Material, lx: number, ly: number, lz: number): void => {
    const m = new THREE.Mesh(geo, mat);
    const w = W(lx, ly, lz);
    m.position.set(w[0], w[1], w[2]);
    m.rotation.y = s.yaw;
    c.statics.add(m);
  };

  // ── 움직이지 않는 땅: 둔덕(흙) + 윗면 풀 + 강 ──
  const terr = new THREE.Shape();
  terr.moveTo(-1.28, 0);
  terr.lineTo(-1.28, H0);
  terr.lineTo(-0.92, H0);
  terr.lineTo(-0.5, RIV);
  terr.lineTo(0.5, RIV);
  terr.lineTo(0.92, H0);
  terr.lineTo(1.28, H0);
  terr.lineTo(1.28, 0);
  terr.closePath();
  const tg = new THREE.ExtrudeGeometry(terr, { depth: 0.26, bevelEnabled: false });
  tg.translate(0, 0, -0.13);
  addS(tg, M.soil, 0, 0, 0);
  addS(boxG(0.36, 0.03, 0.26, 0, 0, 0), M.grass, -1.1, H0 + 0.012, 0);
  addS(boxG(0.36, 0.03, 0.26, 0, 0, 0), M.grass, 1.1, H0 + 0.012, 0);
  const riv = new THREE.PlaneGeometry(1.0, 0.26);
  riv.rotateX(-Math.PI / 2);
  addS(riv, M.water, 0, RIV + 0.004, 0);

  // ── 아치 3층(위로 갈수록 아치가 작고 많다 — 단순한 모형, 실제 수와 달라요) ──
  const tierSpec: { half: number; y0: number; y1: number; n: number; pw: number; sp: number }[] = [
    { half: 0.74, y0: RIV, y1: 0.44, n: 3, pw: 0.12, sp: 0.12 },
    { half: 0.86, y0: 0.44, y1: 0.72, n: 5, pw: 0.08, sp: 0.09 },
    { half: 0.96, y0: 0.72, y1: H0, n: 9, pw: 0.05, sp: 0.08 }
  ];
  const tiers = tierSpec.map((t, i) => {
    let geo = tierGeo(t.half, t.y0, t.y1, t.n, t.pw, t.sp, 0.34);
    if (i === 1) {
      // 비계를 걸치려고 일부러 튀어나오게 쌓은 돌(앞면에 몇 개)
      const juts = [-0.55, -0.2, 0.2, 0.55].map((jx) => boxG(0.07, 0.04, 0.07, jx, 0.62 - t.y0, 0.2));
      geo = mergeGeos([geo, ...juts]);
    }
    const m = new THREE.Mesh(geo, M.stone);
    m.position.set(0, t.y0, 0);
    g.add(m);
    return m;
  });
  // 물길(높이 선을 따라 올린 돌 띠)
  const chan = new THREE.Mesh(new THREE.BufferGeometry(), M.stoneLight);
  g.add(chan);
  // 물(작은 상자들이 줄지어 흐름) + 넘치는 물방울
  const waterGeo = new THREE.BoxGeometry(0.075, 0.05, 0.2);
  const water = new THREE.InstancedMesh(waterGeo, M.water, NI + NSPILL);
  water.frustumCulled = false;
  water.visible = false;
  {
    const z0 = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let k = 0; k < NI + NSPILL; k++) water.setMatrixAt(k, z0);
  }
  g.add(water);
  // 이름표
  const L = D.labels;
  const names = tagSheet(
    [
      { text: L.tiers, pos: [-0.82, 0.1, 0.62], color: C_COLOR },
      { text: L.river, pos: [0, 0.1, 0.62], color: C_COLOR },
      { text: L.channel, pos: [0, 1.36, 0.2], color: C_COLOR }
    ],
    0.06
  );
  g.add(names);
  const lblMid = tag(D.exp.tags.mid, 0.055, PUSH);
  const lblEnd = tag(D.exp.tags.end, 0.055, PUSH);
  lblMid.position.set(0.1, 0.55 - 0.3, 0.45);
  lblEnd.position.set(-0.78, 0.5, 0.45);
  g.add(lblMid, lblEnd);
  // 미는 힘 화살표(맨 아래 층): 아치마다 발 두 곳에서 바깥으로 + 양 끝 받침이 버티는 안쪽 화살표 둘
  const pierW = tierSpec[0]!.pw;
  const aw1 = (2 * tierSpec[0]!.half - 4 * pierW) / 3;
  const feet: number[] = []; // 아치 발의 x(안쪽 면)
  for (let k = 0; k < 3; k++) {
    const hx0 = -tierSpec[0]!.half + pierW + k * (aw1 + pierW);
    feet.push(hx0, hx0 + aw1);
  }
  const FY = RIV + tierSpec[0]!.sp;
  const thrustA = feet.map(() => new Arrow3(M.push, 0.014));
  const holdA = [new Arrow3(M.push, 0.014), new Arrow3(M.push, 0.014)];
  feet.forEach((fxv, i) => {
    const dir = i % 2 === 0 ? -1 : 1; // 왼발은 왼쪽 받침으로, 오른발은 오른쪽 받침으로
    thrustA[i]!.set(v3(fxv, FY, 0.2), v3(fxv + dir * pierW, FY, 0.2));
  });
  holdA[0]!.set(v3(-0.74 - 0.2, FY, 0.2), v3(-0.74 - 0.02, FY, 0.2));
  holdA[1]!.set(v3(0.74 + 0.2, FY, 0.2), v3(0.74 + 0.02, FY, 0.2));
  for (const a of [...thrustA, ...holdA]) {
    a.visible = false;
    g.add(a.group);
  }
  lblMid.visible = lblEnd.visible = false;
  light(c, W(0, 3.8, 1.9), W(0, 0.6, 0), { intensity: 190, angle: 0.52 });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  let slope = 1;
  let bridged = true;
  let bridgeK = 1;
  let flowing = false;
  let front = 0;
  let pool = 0;
  let stopU = 1;
  let speed = 0.3;
  let outcome: 'ok' | 'valley' | 'flat' | 'steep' = 'ok';
  let force = false;
  let demo = -1;
  let slopeSeg: { set(i: number): void } | null = null;
  let bridgeBtn: HTMLButtonElement | null = null;
  let flowBtn: HTMLButtonElement | null = null;
  let forceBtn: HTMLButtonElement | null = null;
  let calcEl: HTMLElement | null = null;
  let PX: number[] = [];
  let PY: number[] = [];
  const dummy = new THREE.Object3D();

  const rebuildChannel = (): void => {
    const r = pathY(bridged, slope);
    PX = r.px;
    PY = r.py;
    const pts: [number, number][] = [];
    for (let i = 0; i < NS; i++) pts.push([PX[i]!, PY[i]!]);
    const bot: [number, number][] = [];
    for (let i = NS - 1; i >= 0; i--) bot.push([PX[i]!, bridged ? Math.min(H0 - 0.02, PY[i]! - 0.05) : terrainY(PX[i]!) - 0.01]);
    const sh = new THREE.Shape([...pts, ...bot].map(([a, b]) => new THREE.Vector2(a, b)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.26, bevelEnabled: false });
    geo.translate(0, 0, -0.13);
    chan.geometry.dispose();
    chan.geometry = geo;
  };
  const decide = (): void => {
    let low = 0;
    let lowU = 0;
    PY.forEach((v, i) => {
      if (i === 0 || v < PY[low]!) {
        low = i;
        lowU = i / (NS - 1);
      }
    });
    if (!bridged) {
      outcome = 'valley';
      stopU = lowU;
      speed = 0.32;
    } else if (slope === 0) {
      outcome = 'flat';
      stopU = 0.1;
      speed = 0.3;
    } else if (slope === 2) {
      outcome = 'steep';
      stopU = 1;
      speed = 0.85;
    } else {
      outcome = 'ok';
      stopU = 1;
      speed = 0.3;
    }
  };
  const paint = (): void => {
    paintToggle(bridgeBtn, bridged, D.exp.bridgeOn, D.exp.bridge);
    paintToggle(flowBtn, flowing, D.exp.flowStop, D.exp.flow);
    paintToggle(forceBtn, force, D.exp.forceOff, D.exp.force);
    if (calcEl) calcEl.textContent = slope === 1 ? D.exp.calc : '';
    const vis = active && force;
    for (const a of [...thrustA, ...holdA]) a.visible = vis;
    lblMid.visible = lblEnd.visible = vis;
    water.visible = active && (flowing || front > 0);
  };
  const stopFlow = (): void => {
    flowing = false;
    front = 0;
    pool = 0;
    lab.res?.set('', '');
    lab.clearAsk();
  };
  const startFlow = (): void => {
    decide();
    front = 0;
    pool = 0;
    flowing = true;
    const r = lab.res;
    if (!r) return;
    if (outcome === 'valley') {
      if (lab.easy) r.set('bad', D.exp.failValley);
      else {
        r.set('bad', D.exp.failValley.split('. ')[0]! + '.');
        lab.askOnce('valley', D.exp.askValley, D.exp.failValley);
      }
    } else if (outcome === 'flat') {
      if (lab.easy) r.set('bad', D.exp.failFlat);
      else {
        r.set('bad', D.exp.failFlat.split('. ')[0]! + '.');
        lab.askOnce('flat', D.exp.askFlat, D.exp.failFlat);
      }
    } else if (outcome === 'steep') {
      if (lab.easy) r.set('bad', D.exp.failSteep);
      else {
        r.set('bad', D.exp.failSteep.split('. ')[0]! + '.');
        lab.askOnce('steep', D.exp.askSteep, D.exp.failSteep);
      }
    } else r.set('', '');
  };
  const setBridge = (on: boolean): void => {
    bridged = on;
    rebuildChannel();
  };
  const setSlope = (i: number): void => {
    slope = i;
    slopeSeg?.set(i);
    rebuildChannel();
  };
  const reset = (): void => {
    demo = -1;
    flowing = false;
    front = 0;
    pool = 0;
    force = false;
    slope = 1;
    bridged = false;
    bridgeK = 0;
    slopeSeg?.set(1);
    lab.res?.set('', '');
    lab.clearAsk();
    rebuildChannel();
    paint();
  };

  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: slotView(s, top, 3.3, 1.35),
    orbit: [1.4, 6],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      lab.top(p, D.exp, () => {
        stopFlow();
        paint();
      });
      p.body.appendChild(forceLegend(false));
      p.body.appendChild(el('div', 'ar-sec', D.exp.slope));
      slopeSeg = p.choices(D.exp.slopes, (i) => {
        demo = -1;
        stopFlow();
        setSlope(i);
        paint();
      }, 1);
      calcEl = el('p', 'mk-exp-note');
      p.body.appendChild(calcEl);
      bridgeBtn = btn(D.exp.bridge, 'bridge', () => {
        demo = -1;
        stopFlow();
        setBridge(!bridged);
        paint();
      });
      flowBtn = btn(D.exp.flow, 'flow', () => {
        demo = -1;
        if (flowing) {
          stopFlow();
          paint();
          return;
        }
        startFlow();
        paint();
      }, true);
      forceBtn = btn(D.exp.force, 'force', () => {
        force = !force;
        if (force) lab.res?.set('info', D.exp.forceInfo);
        else lab.res?.set('', '');
        paint();
      });
      addRow(p, bridgeBtn, flowBtn);
      addRow(p, forceBtn);
      lab.bottom(
        p,
        () => {
          reset();
          demo = 0;
        },
        reset
      );
      reset();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      infoInto(p, STATIONS[D.id], C_COLOR);
    },
    exit: () => {
      active = false;
      demo = -1;
      lab.exit();
      slopeSeg = null;
      bridgeBtn = flowBtn = forceBtn = null;
      calcEl = null;
      slope = 1;
      bridged = true;
      bridgeK = 1;
      flowing = false;
      front = 0;
      force = false;
      rebuildChannel();
      for (const a of [...thrustA, ...holdA]) a.visible = false;
      lblMid.visible = lblEnd.visible = false;
      water.visible = false;
    }
  });
  rebuildChannel();
  tiers.forEach((m) => (m.visible = true));

  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.7, verb: STATIONS[D.id].verb, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: C_COLOR });
  tags.add(D.part, W(0, -0.4, 0.815), { yaw: s.yaw, color: C_COLOR });
  void UI;

  return {
    update(dt, t) {
      if (demo >= 0) {
        demo += dt;
        // 다리 없이 흘려 보기 → 다리 놓기 → 흘리기 → 성공
        if (demo > 0.4 && demo < 0.6 && !flowing && !bridged) {
          startFlow();
          paint();
        }
        if (demo > 3.4 && !bridged) {
          stopFlow();
          setBridge(true);
          paint();
        }
        if (demo > 5.6 && bridged && !flowing) {
          startFlow();
          paint();
        }
        if (demo > 14) demo = -1;
      }
      // 다리가 한 층씩 올라간다
      const bt = bridged ? 1 : 0;
      bridgeK = ease(bridgeK, bt, dt, 1.6);
      if (Math.abs(bridgeK - bt) < 0.01) bridgeK = bt;
      tiers.forEach((m, i) => {
        const k = smooth(i / 3, (i + 1) / 3, bridgeK);
        m.visible = k > 0.001;
        m.scale.y = Math.max(0.001, k);
      });
      if (!active) return;
      if (flowing) {
        front = Math.min(1, front + speed * dt);
        if (front >= stopU - 1e-3 && stopU < 1) pool = Math.min(1, pool + dt * 0.35);
        if (front >= 0.999 && outcome === 'ok' && lab.res && lab.res.kind() !== 'ok') lab.res.set('ok', D.exp.success);
      }
      if (water.visible || flowing) {
        const spillOn = flowing && outcome === 'steep' && front > 0.35;
        for (let k = 0; k < NI; k++) {
          const u = k / (NI - 1);
          const showU = Math.min(front, stopU);
          const on = u <= showU && (flowing || front > 0);
          const fi = u * (NS - 1);
          const i0 = Math.min(NS - 2, Math.floor(fi));
          const fr = fi - i0;
          const px = PX[i0]! + (PX[i0 + 1]! - PX[i0]!) * fr;
          const pyy = PY[i0]! + (PY[i0 + 1]! - PY[i0]!) * fr;
          const ang = Math.atan2(PY[i0 + 1]! - PY[i0]!, PX[i0 + 1]! - PX[i0]!);
          let sy = 1;
          let lift = 0.03;
          if (outcome !== 'ok' && stopU < 1 && u <= stopU && u >= stopU - 0.18) {
            const w = 1 - (stopU - u) / 0.18;
            sy = 1 + pool * 1.8 * w;
            lift += pool * 0.05 * w;
          }
          sy *= 1 + 0.12 * Math.sin(t * 7 + k * 0.9);
          dummy.position.set(px, pyy + lift * (sy > 1 ? 1 : 1), 0);
          dummy.rotation.set(0, 0, ang);
          dummy.scale.set(on ? 1 : 0, on ? sy : 0, on ? (spillOn ? 1.3 : 1) : 0);
          dummy.updateMatrix();
          water.setMatrixAt(k, dummy.matrix);
        }
        for (let j = 0; j < NSPILL; j++) {
          const ph = (t * 1.5 + j * 0.37) % 1;
          const u = 0.45 + 0.5 * ((j * 0.31) % 1);
          const fi = u * (NS - 1);
          const i0 = Math.min(NS - 2, Math.floor(fi));
          const fr = fi - i0;
          const px = PX[i0]! + (PX[i0 + 1]! - PX[i0]!) * fr;
          const pyy = PY[i0]! + (PY[i0 + 1]! - PY[i0]!) * fr;
          dummy.position.set(px, pyy + 0.03 - ph * ph * 0.55, (j % 2 ? 1 : -1) * (0.14 + ph * 0.07));
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(spillOn ? 0.5 : 0);
          dummy.updateMatrix();
          water.setMatrixAt(NI + j, dummy.matrix);
        }
        water.instanceMatrix.needsUpdate = true;
      }
      void dt;
    },
    dispose() {
      exp.exit();
      disposeTree(g);
    }
  };
}
