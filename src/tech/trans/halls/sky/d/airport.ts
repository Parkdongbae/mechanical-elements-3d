// sky-airport 「활주로와 바람」 — 받침 위 작은 공항 모형: 활주로(가운데 점선·양 끝 줄무늬) · 유도로 · 계류장과 터미널 · 관제탑(꼭대기 신호 등) · 바람 자루(바람 따라 돌고 흔들림).
// 비행기 둘(떠나는 비행기 = 흰색, 도착하는 비행기 = 붉은색)이 활주로를 달리고, 바람 알갱이가 바람 방향으로 활주로 위를 흐른다.
// 체험 둘(체험용 숫자, 일반 원리 T2-126 · T2-128 · T2-144):
//  ① 맞바람으로 뜨기: 바람이 어느 쪽에서 부는지 바람 자루(쉬움은 화살표와 글도)를 보고 출발 끝을 고르고, 바람 세기를 정해 「달리기」.
//     뜨기까지 달린 거리 = 기준 거리 × ((55 ∓ 바람)/55)² (맞바람이면 −, 뒷바람이면 +; 바람 약함 8 · 셈 20). 맞바람이면 기준보다 짧아 성공, 뒷바람이면 길어 실패.
//  ② 차례 세우기: 한 활주로를 도착 비행기와 떠나는 비행기가 함께 쓴다. 「두 대를 동시에」 보내면 「간격이 모자라요」(두 대가 멈추고 탑 등이 붉어짐, 부딪치는 장면 없음),
//     한 대씩 차례로(도착 먼저 / 떠나는 비행기 먼저) 허가하면 활주로가 빈 뒤 다음 비행기가 움직여 성공.
// 시범: ① 뒷바람 쪽으로 달려 긴 거리를 보인 뒤 맞바람 쪽으로 달려 성공 글로 끝난다. 「처음부터」는 바람·선택·비행기를 처음 자리로 돌린다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow, el, resultLine, levelRow, infoInto, light, slotView, clamp01, D_COLOR, FLOW } from '../common';
import { AIRPORT, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { base, register, devState, ensureDCss, btnRow } from './kit';

const E = AIRPORT.exp;
const RZ = -0.22; // 활주로 가운데 z
const D0 = 0.9; // 바람 없을 때 뜨기까지 달린 거리(모형 m)
const V0 = 55;
const WIND = [8, 20];
const ACC = 0.45;
const NW = 22;

/** 비행기 한 대(한 재질로 합침) — 코는 +x */
function planeGeo(): THREE.BufferGeometry {
  const l: THREE.BufferGeometry[] = [];
  const f = new THREE.CylinderGeometry(0.03, 0.03, 0.3, 12);
  f.rotateZ(Math.PI / 2);
  l.push(f);
  const n = new THREE.SphereGeometry(0.03, 10, 8);
  n.scale(1.5, 1, 1);
  n.translate(0.15, 0, 0);
  l.push(n);
  const w = new THREE.BoxGeometry(0.1, 0.012, 0.34);
  w.translate(0.0, -0.005, 0);
  l.push(w);
  const st = new THREE.BoxGeometry(0.05, 0.01, 0.13);
  st.translate(-0.14, 0.0, 0);
  l.push(st);
  const fin = new THREE.BoxGeometry(0.06, 0.07, 0.01);
  fin.translate(-0.135, 0.04, 0);
  l.push(fin);
  const m = mergeGeometries(l, false)!;
  l.forEach((g) => g.dispose());
  return m;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = base(c, s);
  const { top, root, fixed } = b;
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0): THREE.Mesh => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.rotation.y = ry;
    fixed.add(o);
    return o;
  };
  // ───── 움직이지 않는 것 ─────
  add(new THREE.BoxGeometry(2.2, 0.012, 0.3), M.asphalt, 0, 0.006, RZ);
  for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(0.12, 0.004, 0.015), M.white, -0.96 + i * 0.24, 0.014, RZ);
  for (const sx of [-1, 1]) {
    for (let k = -3; k <= 3; k++) add(new THREE.BoxGeometry(0.1, 0.004, 0.018), M.white, sx * 1.0, 0.014, RZ + k * 0.036);
  }
  add(new THREE.BoxGeometry(2.0, 0.01, 0.07), M.asphalt, 0, 0.005, 0.12);
  for (const sx of [-0.75, 0.75]) add(new THREE.BoxGeometry(0.07, 0.01, 0.2), M.asphalt, sx, 0.005, -0.0);
  add(new THREE.BoxGeometry(1.0, 0.01, 0.36), M.steel, 0.4, 0.005, 0.5);
  add(new THREE.BoxGeometry(0.5, 0.12, 0.15), M.white, 0.4, 0.07, 0.6);
  add(new THREE.BoxGeometry(0.46, 0.04, 0.005), M.glass, 0.4, 0.08, 0.683);
  const pg = planeGeo();
  add(pg.clone().scale(0.8, 0.8, 0.8), M.white, 0.08, 0.04, 0.42, 0.4);
  add(pg.clone().scale(0.8, 0.8, 0.8), M.white, 0.28, 0.04, 0.36, -0.2);
  // 관제탑(가는 몸통 + 유리 방 + 지붕)
  add(new THREE.CylinderGeometry(0.035, 0.05, 0.5, 14), M.white, -0.6, 0.25, 0.5);
  add(new THREE.CylinderGeometry(0.1, 0.075, 0.08, 14), M.steelDark, -0.6, 0.54, 0.5);
  add(new THREE.CylinderGeometry(0.095, 0.095, 0.09, 14), M.glass, -0.6, 0.62, 0.5);
  add(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 14), M.steelDark, -0.6, 0.675, 0.5);
  // 바람 자루 기둥
  add(new THREE.CylinderGeometry(0.012, 0.014, 0.5, 8), M.steelDark, 1.0, 0.25, 0.68);

  // ───── 움직이는 것 ─────
  const matW = c.P.get('sky:d:planeW', () => new THREE.MeshStandardMaterial({ color: 0xf4f1ea, metalness: 0.1, roughness: 0.45 }));
  const matR = c.P.get('sky:d:planeR', () => new THREE.MeshStandardMaterial({ color: 0xd9604a, metalness: 0.1, roughness: 0.45 }));
  const planeW = new THREE.Mesh(pg, matW);
  const planeR = new THREE.Mesh(pg.clone(), matR);
  planeW.rotation.order = 'YZX';
  planeR.rotation.order = 'YZX';
  root.add(planeW, planeR);
  // 바람 자루(꼭대기에서 바람 쪽으로 흔들림)
  const sockG = new THREE.Group();
  sockG.position.set(1.0, 0.5, 0.68);
  const sockGeo = new THREE.ConeGeometry(0.07, 0.3, 14, 1, true);
  sockGeo.rotateZ(-Math.PI / 2);
  sockGeo.translate(0.15, 0, 0);
  sockG.add(new THREE.Mesh(sockGeo, M.clothRed));
  root.add(sockG);
  // 탑 신호 등
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x3fe08a });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), lampMat);
  lamp.position.set(-0.6, 0.72, 0.5);
  root.add(lamp);
  // 바람 알갱이 · 바람 방향 화살표(쉬움)
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 6, 5), new THREE.MeshBasicMaterial({ color: FLOW }), NW);
  dots.frustumCulled = false;
  root.add(dots);
  const windArrow = new Arrow(0x8fd0ff, 0.014, 0.08);
  windArrow.group.position.set(-0.5, 0.88, RZ);
  root.add(windArrow.group);

  const L = AIRPORT.labels;
  tags.add(L.runway, b.W(-0.1, 0.5, RZ - 0.1), { yaw: s.yaw, color: D_COLOR });
  tags.add(L.sock, b.W(1.0, 0.95, 0.68), { yaw: s.yaw, color: D_COLOR });
  tags.add(L.tower, b.W(-0.6, 0.92, 0.5), { yaw: s.yaw, color: D_COLOR });
  tags.add(L.apron, b.W(0.45, 0.3, 0.55), { yaw: s.yaw, color: D_COLOR });
  tags.add(AIRPORT.title, b.W(0, 1.45, 0), { yaw: s.yaw, color: D_COLOR });
  const c0 = b.W(0, 0, 0);
  light(c, [c0[0] + b.fx * 2.2, 5.2, c0[2] + b.fz * 2.2], [c0[0], top + 0.4, c0[2]], { intensity: 170, angle: 0.42 });

  // ───── 상태 ─────
  type Scn = { kind: 'none' } | { kind: 'run'; d: number; dist: number; T: number; t: number } | { kind: 'seq'; order: number; t: number; conflict: boolean };
  let easy = true;
  let mode = 0; // 0 맞바람 뜨기 · 1 차례 세우기
  let wind = 1; // +1: 왼쪽 → 오른쪽(+x)으로 분다
  let windI = 0; // 바람 세기 0 약 · 1 셈
  let startI = 1; // 0: 오른쪽 끝에서 왼쪽으로(바람이 +x 일 때 맞바람) · 1: 왼쪽 끝에서 오른쪽으로(처음엔 뒷바람 쪽)
  let orderI = 0;
  let scn: Scn = { kind: 'none' };
  let afterT = 0;
  let demoStep = -1;
  let demoT = 0;
  let distRatio = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  let distM: { set(k: number, t?: string): void } | null = null;
  let startCh: { set(i: number): void } | null = null;
  let windCh: { set(i: number): void } | null = null;
  let orderCh: { set(i: number): void } | null = null;
  let segCh: { set(i: number): void } | null = null;
  let windLive: HTMLElement | null = null;
  const secs: HTMLElement[] = [];
  const sI = (): number => (mode === 0 ? startI : 0);
  const dirOf = (): number => (sI() === 0 ? -1 : 1); // 달리는 방향 부호
  const xStart = (): number => (sI() === 0 ? 1.0 : -1.0);
  const head = (): boolean => dirOf() * wind < 0; // 달리는 방향과 바람 방향이 반대면 맞바람
  const park = (): void => {
    planeW.visible = true;
    planeW.position.set(xStart(), 0.04, RZ);
    planeW.rotation.set(0, dirOf() < 0 ? Math.PI : 0, 0);
    planeR.visible = mode === 1;
  };
  const section = (p: ExperienceCtx['panel'], fn: () => void): void => {
    const before = new Set(Array.from(p.body.children));
    fn();
    const w = el('div', 'sk-sec');
    for (const e of Array.from(p.body.children)) if (!before.has(e)) w.appendChild(e);
    p.body.appendChild(w);
    secs.push(w);
  };
  const showMode = (): void => {
    secs.forEach((w, i) => (w.style.display = i === mode ? '' : 'none'));
    scn = { kind: 'none' };
    afterT = 0;
    res?.set('', '');
    distM?.set(0, '');
    park();
  };
  const reset = (): void => {
    mode = 0;
    wind = 1;
    windI = 0;
    startI = 1;
    orderI = 0;
    demoStep = -1;
    segCh?.set(0);
    startCh?.set(1);
    windCh?.set(0);
    orderCh?.set(0);
    showMode();
    if (tip) tip.textContent = '';
  };
  const startRun = (): void => {
    const ratio = head() ? ((V0 - WIND[windI]!) / V0) ** 2 : ((V0 + WIND[windI]!) / V0) ** 2;
    const dist = ratio * D0;
    distRatio = ratio;
    scn = { kind: 'run', d: dirOf(), dist, T: Math.sqrt((2 * dist) / ACC), t: 0 };
    res?.set('', '');
    distM?.set(0, '');
    park();
  };
  const startSeq = (): void => {
    scn = { kind: 'seq', order: orderI, t: 0, conflict: false };
    res?.set('', '');
    park();
  };
  const exp = new Exp({
    title: AIRPORT.title,
    line: AIRPORT.line,
    desc: AIRPORT.desc,
    view: ((v) => ({ pos: v.pos, target: b.W(0, 0.2, 0.1) }))(slotView(s, top, 3.4, 1.7)),
    orbit: [1.4, 6.5],
    build: (_x: ExperienceCtx, p) => {
      ensureDCss();
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        reset();
      });
      segCh = p.choices(E.seg, (i) => {
        demoStep = -1;
        mode = i;
        // 차례 세우기의 두 비행기는 머리를 −x 로 뜨고 내린다 — 바람은 +x 로 불어 와 맞바람이 되게 둔다
        if (i === 1) wind = 1;
        showMode();
      });
      section(p, () => {
        p.text(E.how);
        windLive = el('p', 'sk-live');
        p.body.appendChild(windLive);
        p.button(E.windFlip, () => {
          demoStep = -1;
          wind = -wind;
          res?.set('', '');
          scn = { kind: 'none' };
          park();
        });
        p.body.appendChild(el('div', 'sk-sec2', E.runwayLabel));
        startCh = p.choices(
          E.ends,
          (i) => {
            demoStep = -1;
            startI = i;
            scn = { kind: 'none' };
            res?.set('', '');
            park();
          },
          1
        );
        p.body.appendChild(el('div', 'sk-sec2', E.windLabel));
        windCh = p.choices(E.winds, (i) => {
          demoStep = -1;
          windI = i;
        });
        p.button(
          E.run,
          () => {
            demoStep = -1;
            startRun();
          },
          true
        );
        distM = p.meter(E.distBar);
      });
      section(p, () => {
        p.text(E.howSeq);
        orderCh = p.choices(E.orders, (i) => {
          demoStep = -1;
          orderI = i;
          scn = { kind: 'none' };
          res?.set('', '');
          park();
        });
        p.button(
          E.permit,
          () => {
            demoStep = -1;
            startSeq();
          },
          true
        );
      });
      tip = el('div', 'sk-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      btnRow(p, [
        [
          UI.demo,
          () => {
            reset();
            demoStep = 0;
            demoT = 0;
            if (tip) tip.textContent = E.demo;
          }
        ],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      showMode();
    },
    after: (_x, p) => infoInto(p, STATIONS[AIRPORT.id], D_COLOR),
    update: (dt) => {
      // 시범: 뒷바람 쪽(왼쪽 끝 → 오른쪽)으로 달려 긴 거리를 보인 뒤, 맞바람 쪽으로 달려 성공
      if (demoStep >= 0) {
        demoT += dt;
        if (demoStep === 0 && demoT > 0.6) {
          startI = 1;
          startCh?.set(1);
          windI = 1;
          windCh?.set(1);
          park();
          startRun();
          demoStep = 1;
          demoT = 0;
        } else if (demoStep === 1 && scn.kind === 'none' && afterT > 1.4) {
          startI = 0;
          startCh?.set(0);
          park();
          startRun();
          demoStep = 2;
          demoT = 0;
        } else if (demoStep === 2 && scn.kind === 'none') demoStep = -1;
      }
    },
    exit: () => {
      demoStep = -1;
    }
  });
  register(c, s, b, { title: AIRPORT.title, desc: AIRPORT.desc, exp, bubble: 1.8 });
  devState('__skyAirport', () => ({ easy, mode, wind, windI, startI, orderI, scn: scn.kind, head: head(), ratio: Math.round(distRatio * 100) / 100, res: res?.kind() ?? '', text: res?.el.textContent ?? '' }));

  // 알갱이
  let sd = 3;
  const rnd = (): number => {
    sd = (sd * 1664525 + 1013904223) >>> 0;
    return sd / 4294967296;
  };
  const wx: number[] = [];
  const wy: number[] = [];
  const wz: number[] = [];
  for (let i = 0; i < NW; i++) {
    wx.push(-1.2 + rnd() * 2.4);
    wy.push(0.1 + rnd() * 0.3);
    wz.push(RZ - 0.4 + rnd() * 0.8);
  }
  const dummy = new THREE.Object3D();
  const one = new THREE.Vector3();
  const setPose = (pl: THREE.Mesh, x: number, y: number, headDir: number, pitch = 0): void => {
    pl.position.set(x, 0.04 + y, RZ);
    pl.rotation.set(0, headDir < 0 ? Math.PI : 0, pitch);
  };
  /** 도착 비행기(머리 −x): 기다리는 자리 → 내려앉음 → 달려서 멈춤 */
  const arrivalPose = (t: number): boolean => {
    // 0 ~ 1.6 초 접근, 1.6 ~ 3.6 초 달림
    if (t < 0) return false;
    if (t < 1.6) {
      const k = t / 1.6;
      setPose(planeR, 1.25 - 0.35 * k, 0.75 * (1 - k) ** 1.5, -1, -0.15 * (1 - k));
      return true;
    }
    if (t < 3.6) {
      const k = (t - 1.6) / 2;
      setPose(planeR, 0.9 - 1.3 * (1 - (1 - k) ** 2), 0, -1);
      return true;
    }
    return false;
  };
  /** 떠나는 비행기(머리 −x, 오른쪽 끝에서): 달리다 뜸 */
  const departurePose = (t: number): boolean => {
    if (t < 0) return false;
    const T = 2.6;
    if (t < T) {
      setPose(planeW, 1.0 - 0.5 * ACC * t * t, 0, -1);
      return true;
    }
    if (t < 4.2) {
      const k = (t - T) / (4.2 - T);
      setPose(planeW, 1.0 - 0.5 * ACC * T * T - ACC * T * (t - T), 0.55 * k, -1, 0.3);
      return true;
    }
    return false;
  };
  return {
    update(dt, tm) {
      // 바람 자루와 알갱이
      sockG.rotation.y = wind > 0 ? 0 : Math.PI;
      sockG.scale.setScalar(easy ? 1.6 : 1); // 쉬움: 바람 자루를 크게(E.easy 글과 맞춤)
      sockG.rotation.z = Math.sin(tm * 3) * 0.06 - 0.12;
      const ws = 0.35 + 0.35 * windI;
      for (let i = 0; i < NW; i++) {
        wx[i] = wx[i]! + wind * ws * dt;
        if (wx[i]! > 1.2) wx[i] = -1.2;
        if (wx[i]! < -1.2) wx[i] = 1.2;
        dummy.position.set(wx[i]!, wy[i]!, wz[i]!);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        dots.setMatrixAt(i, dummy.matrix);
      }
      dots.instanceMatrix.needsUpdate = true;
      windArrow.group.visible = easy;
      windArrow.set(0.5, one.set(wind, 0, 0));
      if (windLive) windLive.textContent = easy ? fill(E.windNow, { 쪽: wind > 0 ? E.right : E.left }) : '';
      lampMat.color.setHex(scn.kind === 'seq' && scn.conflict ? 0xff4a3a : 0x3fe08a);
      // 장면
      if (scn.kind === 'none') {
        afterT += dt;
        if (mode === 1) {
          planeW.visible = true;
          setPose(planeW, 1.0, 0, -1);
          planeR.visible = true;
          setPose(planeR, 1.25, 0.75 + Math.sin(tm * 1.5) * 0.02, -1, -0.12);
        }
        return;
      }
      if (scn.kind === 'run') {
        scn.t += dt;
        const { d, dist, T, t } = scn;
        const x0 = d < 0 ? 1.0 : -1.0;
        if (t < T) {
          setPose(planeW, x0 + d * 0.5 * ACC * t * t, 0, d);
        } else if (t < T + 1.5) {
          const k = (t - T) / 1.5;
          const v = ACC * T;
          setPose(planeW, x0 + d * (dist + v * (t - T)), 0.6 * k, d, 0.3);
          if (t - T < dt * 2) {
            distM?.set(clamp01(distRatio / 2), easy ? fill(E.distPct, { 수: Math.round(distRatio * 100) }) : '');
            if (head()) res?.set('ok', E.success);
            else res?.set('bad', E.fail);
          }
        } else {
          scn = { kind: 'none' };
          afterT = 0;
          park();
        }
        return;
      }
      // 차례 세우기
      scn.t += dt;
      const t = scn.t;
      planeW.visible = true;
      planeR.visible = true;
      if (scn.order === 0) {
        // 동시에: 잠깐 움직이다 멈추고 탑 등이 붉어짐, 2.8초 뒤 처음 자리로
        const tt = Math.min(t, 0.9);
        departurePose(tt);
        arrivalPose(tt * 0.9);
        if (t > 0.9 && !scn.conflict) {
          scn.conflict = true;
          res?.set('bad', E.seqFail);
        }
        if (t > 3.2) {
          scn = { kind: 'none' };
          afterT = 0;
        }
        return;
      }
      const arrFirst = scn.order === 1;
      const tA = arrFirst ? t : t - 4.4;
      const tD = arrFirst ? t - 3.9 : t;
      if (arrFirst) {
        planeR.visible = arrivalPose(tA);
        if (tD < 0) {
          planeW.visible = true;
          setPose(planeW, 1.0, 0, -1);
        } else planeW.visible = departurePose(tD);
      } else {
        planeW.visible = departurePose(tD);
        if (tA < 0) {
          planeR.visible = true;
          setPose(planeR, 1.25, 0.75 + Math.sin(tm * 1.5) * 0.02, -1, -0.12);
        } else planeR.visible = arrivalPose(tA);
      }
      if (t > 8.2) {
        res?.set('ok', E.seqOk);
        scn = { kind: 'none' };
        afterT = 0;
      }
    },
    dispose() {
      exp.exit();
    }
  };
}
