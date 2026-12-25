// steam-flange 「바퀴의 턱과 굽은 길」 — 둥근 받침 위에 곧은 길 / 굽은 길 레일(고르면 바뀜)과 굴러가는 바퀴 한 쌍(원뿔꼴 · 원통).
// 원뿔 기울기는 보이게 하려고 실제보다 크게 그렸다(꼬리표 「실제보다 크게 그렸어요」). 값 표 T1-136 ~ T1-143, E-05.
// 움직임은 흉내 낸 것: 굴대가 바깥으로 쏠린 만큼 바깥 바퀴가 굵은 쪽을 타고 올라 스스로 길을 따라 돈다(원뿔) / 그렇지 못해 바깥으로 쏠려 턱이 긁는다(원통).
// 체험: 바퀴 모양 · 길 모양 · 턱 떼기 → 「달리기」. 원뿔 + 굽은 길 = success, 원통 + 굽은 길 = failCylinder, 턱 없이 원통 = failNoFlange, 곧은 길 = infoStraight.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Part, type TagBag, Exp, ensureCss, el, resultLine, infoInto, light, plinthFor, B_COLOR, GAS } from '../common';
import { FLANGE, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { BOX, CYL, pc, bakeMesh, bakeGeo, bakeMat, stage, put, legend, levelsIn, inHost, btn, ensureBCss, type Piece } from './kit';

const F = FLANGE;
const GB = 0.26; // 레일 가운데에서 길 가운데까지
const TREAD = 0.14;
const R1 = 0.178; // 굵은 쪽(안쪽, 턱 쪽) 반지름 — 실제보다 크게 기울였다
const R2 = 0.122; // 가는 쪽(바깥쪽) 반지름
const R0 = 0.15; // 가운데(레일에 닿는 곳) 반지름 · 원통 바퀴 반지름
const KCONE = (R1 - R2) / TREAD; // 옆으로 1 m 쏠릴 때 닿는 반지름이 바뀌는 몫
const RAILTOP = 0.08; // 레일 윗면 높이(받침 윗면에서)
const DELTA = 0.05; // 턱과 레일 사이 틈
const SPEED = 0.5;
const S0 = R0 + 0.04; // 바퀴가 레일 끝에서 떠 보이지 않게 길 끝에서 이만큼 안쪽에서 출발·멈춤
// 굽은 길: 곧은 구간 → 도는 구간 → 곧은 구간(받침 지역 좌표)
const C0 = { x: -0.62, z: 0.36 };
const C_STR1 = 0.3;
const C_R = 0.62;
const C_ANG = (100 * Math.PI) / 180;
const C_STR2 = 0.28;
const CURVE_LEN = C_STR1 + C_R * C_ANG + C_STR2;
const STRAIGHT = { x: -0.88, z: 0.3, len: 1.76 };

interface Pt {
  x: number;
  z: number;
  psi: number;
  curved: boolean;
}

/** 굽은 길(돌리기 전 꼴): 앞으로 곧게 → 돌기 → 곧게 */
function pathCurve0(s: number): Pt {
  if (s <= C_STR1) return { x: C0.x + s, z: C0.z, psi: 0, curved: false };
  const cx = C0.x + C_STR1;
  const cz = C0.z - C_R;
  if (s <= C_STR1 + C_R * C_ANG) {
    const phi = (s - C_STR1) / C_R;
    return { x: cx + C_R * Math.sin(phi), z: cz + C_R * Math.cos(phi), psi: phi, curved: true };
  }
  const ex = cx + C_R * Math.sin(C_ANG);
  const ez = cz + C_R * Math.cos(C_ANG);
  const d = s - C_STR1 - C_R * C_ANG;
  return { x: ex + d * Math.cos(C_ANG), z: ez - d * Math.sin(C_ANG), psi: C_ANG, curved: false };
}
/** 굽은 길을 받침 위에서 돌려 놓는다: 뒤쪽에서 보는 사람 쪽으로 오다가 돌아, 앞쪽에서 옆으로 곧게 나간다(멈춘 바퀴가 가까이 보이게) */
const C_TURN = -C_ANG;
function pathCurve(s: number): Pt {
  const a = pathCurve0(s);
  const cs = Math.cos(C_TURN);
  const sn = Math.sin(C_TURN);
  return { x: a.x * cs + a.z * sn, z: -a.x * sn + a.z * cs, psi: a.psi + C_TURN, curved: a.curved };
}
function pathStraight(s: number): Pt {
  return { x: STRAIGHT.x + s, z: STRAIGHT.z, psi: 0, curved: false };
}

/** 길 한 줄: 레일 두 줄 + 침목(굽은 길은 레일마다 제 둘레를 따라 짧은 조각을 이어 붙인다) */
function trackPieces(f: (s: number) => Pt, len: number): Piece[] {
  const ps: Piece[] = [];
  const step = 0.06;
  for (let s0 = 0; s0 < len - 1e-6; s0 += step) {
    const a = f(s0);
    const b = f(Math.min(len, s0 + step));
    for (const sd of [-1, 1]) {
      const ax = a.x + sd * GB * Math.sin(a.psi);
      const az = a.z + sd * GB * Math.cos(a.psi);
      const bx = b.x + sd * GB * Math.sin(b.psi);
      const bz = b.z + sd * GB * Math.cos(b.psi);
      const l = Math.hypot(bx - ax, bz - az) + 0.008;
      const yaw = Math.atan2(-(bz - az), bx - ax);
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      // 레일 발(넓은 밑) · 몸 · 머리(닿는 윗면, 밝은 쇠)
      ps.push(pc(BOX(l, 0.014, 0.06), 0x7d8287, mx, 0.019, mz, 0, yaw, 0));
      ps.push(pc(BOX(l, 0.03, 0.016), 0x8a8f94, mx, 0.04, mz, 0, yaw, 0));
      ps.push(pc(BOX(l, 0.025, 0.036), 0xc9ced3, mx, RAILTOP - 0.0125, mz, 0, yaw, 0));
    }
  }
  for (let s0 = 0.04; s0 < len; s0 += 0.11) {
    const a = f(s0);
    ps.push(pc(BOX(0.06, 0.024, GB * 2 + 0.22), 0x3a2a1c, a.x, 0.012, a.z, 0, a.psi, 0));
  }
  return ps;
}

/** 바퀴 한 쌍(굴대 z, 앞 +x): 원뿔(안쪽이 굵음) 또는 원통, 바퀴 바깥 면에 줄무늬 */
function wheelsetPieces(cone: boolean, color: number): Piece[] {
  const ps: Piece[] = [];
  ps.push(pc(CYL(0.022, GB * 2 + 0.2, 12), 0x8a8f94, 0, 0, 0, Math.PI / 2, 0, 0));
  for (const sd of [-1, 1]) {
    // sd = +1 오른쪽(굽은 길 바깥) 바퀴. 안쪽 끝(−sd 쪽)이 굵다
    const rIn = cone ? R1 : R0;
    const rOut = cone ? R2 : R0;
    // CylinderGeometry(top, bottom): rotateX(π/2) 하면 +y → +z. 오른쪽 바퀴는 +z 끝이 바깥(가늘다), 왼쪽 바퀴는 +z 끝이 안쪽(굵다)
    const g = sd > 0 ? new THREE.CylinderGeometry(rOut, rIn, TREAD, 28) : new THREE.CylinderGeometry(rIn, rOut, TREAD, 28);
    g.rotateX(Math.PI / 2);
    ps.push(pc(g, color, 0, 0, sd * GB));
    const zf = sd * (GB + TREAD / 2 + 0.002);
    for (let k = 0; k < 2; k++) ps.push(pc(BOX(R2 * 1.6, 0.022, 0.006), 0xf4efe0, 0, 0, zf, 0, 0, k * (Math.PI / 2)));
    // 바퀴통
    ps.push(pc(CYL(0.04, TREAD + 0.02, 14), 0x5a5f64, 0, 0, sd * GB, Math.PI / 2, 0, 0));
  }
  return ps;
}

interface Sim {
  s: number;
  y: number;
  yp: number;
  roll: number;
  derailed: boolean;
  scrape: boolean;
  done: boolean;
  fall: number;
}
const newSim = (): Sim => ({ s: S0, y: 0, yp: 0, roll: 0, derailed: false, scrape: false, done: false, fall: 0 });

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const M = c.M;
  const { st, mv } = stage(c, s, top);
  // 받침 위 바닥 판(자갈 빛 돌판)
  put(st, CYL(0.98, 0.012, 40), M.stone, 0, 0.006, 0);

  // ── 길 둘(보이는 것만 그린다) ──
  const mat = bakeMat(c, 0.6, 0.45);
  const railCurve = new THREE.Mesh(bakeGeo(trackPieces(pathCurve, CURVE_LEN)), mat);
  const railStr = new THREE.Mesh(bakeGeo(trackPieces(pathStraight, STRAIGHT.len)), mat);
  mv.add(railCurve, railStr);

  // ── 바퀴 한 쌍 둘(원뿔 · 원통), 턱, 닿는 자리 표시 ──
  interface Set {
    pivot: THREE.Group;
    /** 턱 있는 것 / 턱 뗀 것(둘 중 하나만 그린다) */
    ws: THREE.Mesh;
    wsNo: THREE.Mesh;
  }
  const mkSet = (cone: boolean, color: number): Set => {
    const pivot = new THREE.Group();
    const fr = (cone ? R1 : R0) + 0.04;
    const flange = (): Piece[] => [-1, 1].map((sd) => pc(CYL(fr, 0.018, 32), 0x4d5258, 0, 0, sd * (GB - TREAD / 2 - 0.009), Math.PI / 2, 0, 0));
    const ws = bakeMesh(c, [...wheelsetPieces(cone, color), ...flange()], 0.3, 0.5);
    const wsNo = bakeMesh(c, wheelsetPieces(cone, color), 0.3, 0.5);
    ws.position.y = wsNo.position.y = RAILTOP + R0;
    pivot.add(ws, wsNo);
    mv.add(pivot);
    return { pivot, ws, wsNo };
  };
  const cone = mkSet(true, B_COLOR);
  const cyl = mkSet(false, 0xd98a3a);
  const markMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const marks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), markMat, 3);
  marks.frustumCulled = false;
  marks.setColorAt(0, new THREE.Color(0xffc23a));
  marks.setColorAt(1, new THREE.Color(0xffc23a));
  marks.setColorAt(2, new THREE.Color(0xff3b2a));
  marks.visible = false;
  mv.add(marks);

  tags.add(F.title, [x, top + 0.72, z - 0.05], { yaw: s.yaw, color: B_COLOR });
  light(c, [x, 5.6, z - 2.2], [x, top + 0.2, z], { intensity: 150, angle: 0.36, lens: 'warm', color: GAS });

  // ── 상태 ──
  let inExp = false;
  let easy = true;
  let wheelType = 0; // 0 원뿔 1 원통
  let curved = true;
  let flangeOn = true;
  let demoT = -1;
  let running = false;
  let demoBoth = false;
  /** 시범 차례: 0 원뿔꼴 혼자 → 1 원통 혼자(둘을 한 길에 겹쳐 놓지 않는다) */
  let demoPhase = 0;
  let tip: HTMLElement | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let trackSeg: { set(i: number): void } | null = null;
  let flBtn: HTMLButtonElement | null = null;
  const sims: Record<'cone' | 'cyl', Sim> = { cone: newSim(), cyl: newSim() };
  let announced = false;
  let idleWait = 0;

  const resetSims = (): void => {
    sims.cone = newSim();
    sims.cyl = newSim();
    announced = false;
    idleWait = 0;
  };
  const paintFlBtn = (): void => {
    if (flBtn) flBtn.textContent = flangeOn ? F.exp.removeFlange : F.exp.putFlange;
  };
  const startRun = (both = false): void => {
    resetSims();
    running = true;
    demoBoth = both;
    demoPhase = 0;
    res?.set('', '');
    if (tip) tip.textContent = '';
  };
  const finish = (kind: 'cone' | 'cyl'): void => {
    const X = F.exp;
    const sm = sims[kind];
    if (demoBoth) {
      // 시범: 원뿔꼴은 스스로 돌고 원통은 턱이 긁는 것을 나란히 본 뒤 성공 글로 끝낸다
      res?.set('ok', X.success);
      if (tip) tip.textContent = `${X.wheels[1]}: ${X.failCylinder} ${X.successNote}`;
      return;
    }
    if (sm.derailed) res?.set('bad', X.failNoFlange);
    else if (!curved) res?.set('info', X.infoStraight);
    else if (kind === 'cone') {
      res?.set('ok', X.success);
      if (tip) tip.textContent = X.successNote;
    } else res?.set('bad', X.failCylinder);
  };

  const renderUI = (p: ExpPanel, host: HTMLElement): void => {
    const X = F.exp;
    levelsIn(p, host, UI.levels, [X.easy, X.normal], easy, (e) => {
      easy = e;
    });
    host.appendChild(el('p', '', X.how));
    inHost(p, host, () => {
      p.choices(X.wheels, (i) => { wheelType = i; demoT = -1; running = false; demoBoth = false; res?.set('', ''); resetSims(); }, wheelType);
      trackSeg = p.choices(X.tracks, (i) => { curved = i === 1; demoT = -1; running = false; demoBoth = false; res?.set('', ''); resetSims(); }, curved ? 1 : 0);
    });
    const row = el('div', 'st-row');
    btn(row, X.run, () => { demoT = -1; startRun(); }, true);
    flBtn = btn(row, X.removeFlange, () => { flangeOn = !flangeOn; demoT = -1; running = false; demoBoth = false; resetSims(); res?.set('', ''); paintFlBtn(); });
    host.appendChild(row);
    host.appendChild(noteEl('bigger'));
    tip = el('div', 'st-tip');
    host.appendChild(tip);
    res = resultLine(host);
    const row2 = el('div', 'st-row');
    btn(row2, UI.demo, () => { curved = true; trackSeg?.set(1); flangeOn = true; paintFlBtn(); startRun(true); demoT = 0; if (tip) tip.textContent = X.demoLine; });
    btn(row2, UI.reset, () => { demoT = -1; running = false; demoBoth = false; resetSims(); res?.set('', ''); if (tip) tip.textContent = ''; });
    host.appendChild(row2);
    paintFlBtn();
  };

  const exp = new Exp({
    title: F.title,
    line: F.line,
    desc: F.desc,
    view: { pos: [x + 0.2, top + 2.05, z + 2.25 * Math.cos(s.yaw)], target: [x + 0.2, top + 0.05, z + 0.05 * Math.cos(s.yaw)] },
    orbit: [1.2, 4.6],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      ensureBCss();
      inExp = true;
      wheelType = 0;
      curved = true;
      flangeOn = true;
      running = false;
      demoBoth = false;
      resetSims();
      const host = el('div');
      p.body.appendChild(host);
      renderUI(p, host);
      p.body.appendChild(noteEl('simple'));
    },
    after: (_x, p) => {
      legend(p.body, Object.values(F.labels));
      infoInto(p, STATIONS[F.id], B_COLOR);
    },
    update: (dt) => {
      if (demoT >= 0) {
        demoT += dt;
        if (demoT > 9) demoT = -1;
      }
    },
    exit: () => {
      inExp = false;
      demoT = -1;
      running = false;
      demoBoth = false;
      res = null;
      tip = null;
      trackSeg = null;
      flBtn = null;
      flangeOn = true;
      curved = true;
      resetSims();
    }
  });
  c.kit.station({ id: F.id, title: F.title, pos: [x + Math.sin(s.yaw) * 1.3, z + Math.cos(s.yaw) * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.0, experience: exp, desc: STATIONS[F.id].desc });

  /** 한 걸음(굴림·쏠림 흉내) */
  const step = (sm: Sim, isCone: boolean, dt: number, pathLen: number, pathFn: (s: number) => Pt, flange: boolean): void => {
    if (sm.done) return;
    const ds = SPEED * dt;
    if (sm.derailed) {
      sm.fall = Math.min(1, sm.fall + dt * 1.6);
      if (sm.fall >= 1) sm.done = true;
      return;
    }
    const pt = pathFn(sm.s);
    const a = pt.curved ? 0.7 : 0; // 굽은 길에서 바깥으로 밀리는 가속(길이 쏙 들어가는 만큼)
    const k = isCone ? 17.9 : 0;
    const cc = isCone ? 6.8 : 0;
    const acc = a - k * sm.y - cc * sm.yp;
    sm.yp += acc * ds;
    sm.y += sm.yp * ds;
    sm.scrape = false;
    if (Math.abs(sm.y) >= DELTA) {
      if (flange) {
        sm.y = Math.sign(sm.y) * DELTA;
        sm.yp = sm.yp * Math.sign(sm.y) > 0 ? -sm.yp * 0.2 : sm.yp;
        sm.scrape = true;
      } else if (Math.abs(sm.y) > DELTA + 0.03) {
        sm.derailed = true;
      }
    }
    sm.s += ds;
    sm.roll += ds / R0;
    if (sm.s >= pathLen - S0) {
      sm.s = pathLen - S0;
      sm.done = true;
    }
  };

  const place = (set: Set, sm: Sim, pathFn: (s: number) => Pt, visible: boolean): void => {
    set.pivot.visible = visible;
    if (!visible) return;
    const pt = pathFn(sm.s);
    const rx = Math.sin(pt.psi);
    const rz = Math.cos(pt.psi);
    const lat = sm.y;
    const fall = sm.fall;
    set.pivot.position.set(pt.x + lat * rx, -fall * 0.12, pt.z + lat * rz);
    // 길과 바퀴 한 쌍의 어긋난 각(쏠림에 따라 약간 틀어진다). 원뿔꼴은 바깥 바퀴가 굵은 쪽으로 닿아 바깥 끝이 조금 올라간다
    const tilt = set === cone && !fall ? -Math.atan((Math.max(-DELTA, Math.min(DELTA, lat)) * KCONE) / GB) : 0;
    set.pivot.rotation.set(tilt - fall * 0.5, pt.psi - sm.yp * 1.2, 0, 'YXZ');
    set.ws.visible = flangeOn;
    set.wsNo.visible = !flangeOn;
    set.ws.rotation.z = set.wsNo.rotation.z = -sm.roll;
  };

  const tmpM = new THREE.Matrix4();
  return {
    update(dt) {
      const pathLen = curved ? CURVE_LEN : STRAIGHT.len;
      const pathFn = curved ? pathCurve : pathStraight;
      railCurve.visible = curved;
      railStr.visible = !curved;
      let showCone = true;
      let showCyl = false;
      if (!inExp) {
        // 걷는 동안: 원뿔 바퀴가 굽은 길을 되풀이해서 돈다
        curved = true;
        flangeOn = true;
        showCone = true;
        const sm = sims.cone;
        step(sm, true, dt, CURVE_LEN, pathCurve, true);
        if (sm.done) {
          idleWait += dt;
          if (idleWait > 1.6) resetSims();
        }
      } else {
        showCone = demoBoth ? demoPhase === 0 : wheelType === 0;
        showCyl = demoBoth ? demoPhase === 1 : wheelType === 1;
        if (running) {
          let allDone = true;
          if (showCone) {
            step(sims.cone, true, dt, pathLen, pathFn, flangeOn);
            allDone = allDone && sims.cone.done;
          }
          if (showCyl) {
            step(sims.cyl, false, dt, pathLen, pathFn, flangeOn);
            allDone = allDone && sims.cyl.done;
            // 원통: 턱이 긁기 시작하면 바로 까닭을 보인다
            if (!announced && !demoBoth && sims.cyl.scrape && curved) {
              announced = true;
              res?.set('bad', F.exp.failCylinder);
            }
          }
          if (demoBoth && demoPhase === 0 && allDone) {
            // 원뿔꼴이 다 돈 뒤 원통 차례
            demoPhase = 1;
            sims.cyl = newSim();
            allDone = false;
            if (tip) tip.textContent = `${F.exp.wheels[1]}: ${F.exp.failCylinder}`;
          }
          if (allDone && !announced) {
            announced = true;
            finish(showCone ? 'cone' : 'cyl');
          }
          if (allDone) running = false;
          // 쉬움: 어디가 닿는지 말풍선 글
          if (easy && tip && showCone && curved && !sims.cone.done && sims.cone.s > 0.45) tip.textContent = `${F.exp.outer} · ${F.exp.inner}`;
        }
      }
      place(cone, sims.cone, pathFn, showCone);
      place(cyl, sims.cyl, pathFn, showCyl);
      // 닿는 자리 표시(쉬움 · 한 쌍일 때)
      const showMarks = inExp && (easy || demoBoth) && (showCone !== showCyl) && !sims.cone.derailed && !sims.cyl.derailed;
      marks.visible = showMarks;
      if (showMarks) {
        const sm = showCone ? sims.cone : sims.cyl;
        const pt = pathFn(sm.s);
        const rx = Math.sin(pt.psi);
        const rz = Math.cos(pt.psi);
        // 바퀴가 레일에 닿는 자리(레일 가운데)
        for (const [i, sd] of [-1, 1].entries()) {
          tmpM.makeTranslation(pt.x + sd * GB * rx, RAILTOP + 0.014, pt.z + sd * GB * rz);
          marks.setMatrixAt(i, tmpM);
        }
        // 턱이 레일을 긁는 자리(붉은 점)
        const sg = Math.sign(sm.y) || 1;
        const k = sm.scrape ? 1 : 0.0001;
        tmpM.makeScale(k, k, k);
        tmpM.setPosition(pt.x + sg * (GB - 0.02) * rx, RAILTOP + 0.07, pt.z + sg * (GB - 0.02) * rz);
        marks.setMatrixAt(2, tmpM);
        marks.instanceMatrix.needsUpdate = true;
        if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      exp.exit();
    }
  };
}
