// steam-trevithick 「작고 센 기관, 첫 기관차」 — 네모 받침 위: 뒤쪽에 낮은 압력의 큰 기관과 높은 압력의 작은 기관(피스톤이 오르내림),
// 앞쪽에 주철 레일 위 작은 기관차와 화차(단순하게 그린 모형, 크기 근거 없음). 값 표 T1-098 ~ T1-108.
// 체험 둘(창 위 고르기):
//   「압력과 피스톤 넓이」: 압력 × 넓이 = 힘. 큰 기관(와트식 증기)과 같은 힘이 나게 작은 기관의 압력·넓이를 맞춘다. 맞으면 success,
//     힘이 크면 failBig, 모자라면 failSmall, 불만 더 때면 failTemp. 쉬움: 짝 안내(압력이 k배면 넓이는 k분의 1).
//   「무거운 기관차와 레일」: 기관차 무게 + 레일(무른 주철 / 튼튼한 레일) → 달리기. 주철 레일 + 무거움 → 레일이 깨져 failBreak, 튼튼한 레일 → success.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, ensureCss, el, resultLine, infoInto, light, plinthFor, ease, B_COLOR, GAS } from '../common';
import { TREV, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { BOX, CYL, pc, bakeMesh, instanced, wheelPieces, stage, put, bar, legend, tabs, levelsIn, btn, ensureBCss } from './kit';

const T = TREV;
const G_WATT_P = 1; // 큰 기관 증기를 1배로(체험용 눈금)
const G_WATT_A = 100;
const GOAL = G_WATT_P * G_WATT_A;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const M = c.M;
  const { st, mv } = stage(c, s, top);

  // ── 움직이지 않는 것: 받침 위 바닥 판, 두 기관의 밑판·몸통 테, 침목 ──
  const zE = -0.34;
  const xL = -0.68;
  const xR = 0.62;
  for (const ex of [xL, xR]) {
    put(st, BOX(0.62, 0.05, 0.62), M.ironDark, ex, 0.025, zE);
    put(st, CYL(0.05, 0.1, 10), M.iron, ex, 0.1, zE);
  }
  // 큰 기관의 몸통(속이 보이는 유리 통 + 윗테·아랫테)
  put(st, new THREE.CylinderGeometry(0.265, 0.265, 0.5, 32, 1, true), M.glass, xL, 0.33, zE);
  // 증기 관(밑판 → 몸통 아래)
  put(st, CYL(0.025, 0.28, 8), M.copper, xL + 0.32, 0.14, zE, 0, 0, Math.PI / 2);
  put(st, CYL(0.025, 0.28, 8), M.copper, xR - 0.32, 0.14, zE, 0, 0, Math.PI / 2);
  // 레일 밑 침목
  const railZ = 0.5;
  for (let sx = -1.1; sx <= 1.12; sx += 0.22) put(st, BOX(0.09, 0.03, 0.46), M.sleeper, sx, 0.015, railZ);

  // ── 움직이는 것 ──
  // 피스톤(몸통 안 판 + 위로 뻗는 막대)
  const pistonPcs = (): ReturnType<typeof pc>[] => [pc(CYL(0.25, 0.05, 28), 0x6e7378, 0, 0, 0), pc(CYL(0.045, 0.55, 10), 0xb7bcc2, 0, 0.27, 0)];
  const pists = instanced(c, pistonPcs(), 2, 0.7, 0.4);
  const pM = new THREE.Matrix4();
  const pQ = new THREE.Quaternion();
  const pS = new THREE.Vector3();
  const pP = new THREE.Vector3();
  // 작은 기관 몸통(통 + 테) — 압력이 세면 붉은 기운
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xbfd8d0, metalness: 0.1, roughness: 0.12, transparent: true, opacity: 0.34, depthWrite: false, emissive: 0xff7a30, emissiveIntensity: 0 });
  const shellR = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.5, 32, 1, true), shellMat);
  shellR.position.set(xR, 0.33, zE);
  // 레일(주철 / 튼튼한 쪽 — 같은 재질 색만 바꾼다): 곧은 것과 깨진 것
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4d4640, metalness: 0.5, roughness: 0.55 });
  const railPcs = (): ReturnType<typeof pc>[] => [
    pc(BOX(2.3, 0.035, 0.05), 0xffffff, 0, 0.05, railZ - 0.15),
    pc(BOX(2.3, 0.035, 0.05), 0xffffff, 0, 0.05, railZ + 0.15),
    pc(BOX(2.3, 0.025, 0.1), 0xffffff, 0, 0.03, railZ - 0.15),
    pc(BOX(2.3, 0.025, 0.1), 0xffffff, 0, 0.03, railZ + 0.15)
  ];
  const railGood = new THREE.Mesh(bakeMesh(c, railPcs()).geometry, railMat);
  const railBroken = new THREE.Mesh(
    bakeMesh(c, [
      ...[-0.15, 0.15].flatMap((dz) => [
        pc(BOX(1.15, 0.035, 0.05), 0xffffff, -0.725 - 0.0, 0.05, railZ + dz),
        pc(BOX(1.15, 0.025, 0.1), 0xffffff, -0.725, 0.03, railZ + dz),
        pc(BOX(0.7, 0.035, 0.05), 0xffffff, 0.2, 0.025, railZ + dz, 0, 0, -0.28),
        pc(BOX(0.7, 0.025, 0.1), 0xffffff, 0.2, 0.01, railZ + dz, 0, 0, -0.28),
        pc(BOX(0.45, 0.035, 0.05), 0xffffff, 0.92, 0.05, railZ + dz, 0, 0, 0.25),
        pc(BOX(0.45, 0.025, 0.1), 0xffffff, 0.92, 0.03, railZ + dz, 0, 0, 0.25)
      ])
    ]).geometry,
    railMat
  );
  railBroken.visible = false;
  // 기관차 + 화차(함께 움직인다): 보일러 통·굴뚝·화차 몸
  const trainG = new THREE.Group();
  const trainBody = bakeMesh(c, [
    pc(CYL(0.085, 0.4, 20), 0x3d6b4a, 0.05, 0.19, 0, 0, 0, Math.PI / 2),
    pc(CYL(0.035, 0.16, 12), 0x26282a, 0.2, 0.34, 0),
    pc(CYL(0.05, 0.03, 12), 0x26282a, 0.2, 0.43, 0),
    pc(BOX(0.12, 0.1, 0.2), 0x2c2f2d, -0.17, 0.2, 0),
    pc(BOX(0.34, 0.13, 0.24), 0x7a4f2c, -0.55, 0.18, 0),
    pc(BOX(0.34, 0.03, 0.26), 0x4a2e18, -0.55, 0.25, 0),
    pc(BOX(0.1, 0.02, 0.03), 0x6e7378, -0.31, 0.1, 0),
    pc(BOX(0.64, 0.02, 0.28), 0x2c2f2d, -0.18, 0.1, 0)
  ]);
  trainG.add(trainBody);
  // 바퀴 8 + 큰 쇠바퀴 1(한 번에 그림)
  const wheels = instanced(c, wheelPieces(0.05, 0.025, 0x2c2f2d, 0xb8bcc0), 9, 0.6, 0.45);
  trainG.add(wheels);
  trainG.position.set(-0.3, 0, railZ);
  mv.add(pists, shellR, railGood, railBroken, trainG);
  const WH: [number, number][] = [
    [0.12, -0.14],
    [0.12, 0.14],
    [-0.12, -0.14],
    [-0.12, 0.14],
    [-0.42, -0.14],
    [-0.42, 0.14],
    [-0.62, -0.14],
    [-0.62, 0.14]
  ];
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const setWheels = (ang: number): void => {
    WH.forEach(([wx, wz], i) => {
      tmpQ.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -ang);
      tmpM.compose(tmpP.set(wx, 0.05, wz), tmpQ, tmpS.set(1, 1, 1));
      wheels.setMatrixAt(i, tmpM);
    });
    // 큰 쇠바퀴(보일러 옆)
    tmpQ.setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang * 0.5);
    tmpM.compose(tmpP.set(-0.02, 0.26, 0.12), tmpQ, tmpS.set(2.4, 2.4, 1));
    wheels.setMatrixAt(8, tmpM);
    wheels.instanceMatrix.needsUpdate = true;
  };
  setWheels(0);

  tags.add(T.title, [x, top + 1.42, z - 0.05], { yaw: s.yaw, color: B_COLOR });
  tags.add(T.expPressure.watt, [x + xL * Math.cos(s.yaw), top + 1.08, z + zE * Math.cos(s.yaw)], { yaw: s.yaw, color: B_COLOR });
  tags.add(T.expPressure.trev, [x + xR * Math.cos(s.yaw), top + 1.08, z + zE * Math.cos(s.yaw)], { yaw: s.yaw, color: B_COLOR });
  light(c, [x, 5.6, z + 2.2], [x, top + 0.5, z], { intensity: 160, angle: 0.36, lens: 'warm', color: GAS });

  // ── 상태 ──
  let inExp = false;
  let tab = 0;
  let easy = true;
  let demoT = -1;
  let pr = G_WATT_P; // 압력(체험용 파운드 눈금)
  let area = G_WATT_A; // 피스톤 넓이(큰 기관 대비 %)
  let aVis = 1;
  let heat = 0; // 불 더 때기(몸통 붉은 기운)
  let phase = 0;
  let stroking = 0; // 남은 시간(움직여 보기)
  let weight = 3;
  let rails = 1; // 0 주철 1 튼튼
  let runT = -1;
  let broken = false;
  let trainX = -0.3;
  let trainTilt = 0;
  let wheelAng = 0;
  let idleDir = 1;
  let res: ReturnType<typeof resultLine> | null = null;
  let barForce: ReturnType<typeof bar> | null = null;
  let barW: ReturnType<typeof bar> | null = null;
  let barS: ReturnType<typeof bar> | null = null;
  let tip: HTMLElement | null = null;
  let sliderP: { set(v: number): void } | null = null;
  let sliderA: { set(v: number): void } | null = null;
  let sliderW: { set(v: number): void } | null = null;
  let railSeg: { set(i: number): void } | null = null;
  let strokeWait = false;

  const force = (): number => pr * area;
  const paintForce = (): void => {
    barForce?.set(Math.min(1, force() / 400), '', GOAL / 400);
    barForce?.el.classList.toggle('over', force() > GOAL);
    if (tip) tip.textContent = easy && pr > G_WATT_P ? fill(T.expPressure.tipEasy, { 배: pr / G_WATT_P }) : '';
  };
  const paintRail = (): void => {
    const str = rails === 1 ? 1 : 0.55;
    barW?.set(weight / 5, '');
    barS?.set(str, '', undefined);
    barW?.el.classList.toggle('over', rails === 0 && weight / 5 > str);
  };
  const resetRun = (): void => {
    runT = -1;
    broken = false;
    trainX = -0.3;
    trainTilt = 0;
    res?.set('', '');
  };
  const evalPressure = (): void => {
    const f = force();
    const k = pr / G_WATT_P;
    if (f === GOAL) {
      if (pr === G_WATT_P) res?.set('info', T.expPressure.same);
      else res?.set('ok', fill(T.expPressure.success, { 배: k }));
    } else if (f > GOAL) res?.set('bad', T.expPressure.failBig);
    else res?.set('bad', T.expPressure.failSmall);
  };
  const startStroke = (): void => {
    stroking = 4.4;
    strokeWait = true;
    res?.set('', '');
  };
  const startRun = (): void => {
    resetRun();
    runT = 0;
  };

  const renderPressure = (host: HTMLElement, p: import('../../../../../musk/kit/ui').ExpPanel): void => {
    const X = T.expPressure;
    levelsIn(p, host, UI.levels, [X.easy, X.normal], easy, (e) => {
      easy = e;
      paintForce();
    });
    host.appendChild(el('p', '', X.how));
    const cards = el('div', 'st-sec', '');
    cards.append(el('div', '', X.cardWatt), el('div', '', X.cardTrev));
    cards.style.fontSize = '12.5px';
    cards.style.lineHeight = '1.5';
    host.appendChild(cards);
    sliderP = p.slider({ label: X.pressure, min: 1, max: 10, step: 1, value: pr, format: (v) => fill(X.pFmt, { 수: v }), onInput: (v) => { pr = v; res?.set('', ''); paintForce(); } });
    sliderA = p.slider({ label: X.area, min: 5, max: 100, step: 5, value: area, format: (v) => fill(X.aFmt, { 수: v }), onInput: (v) => { area = v; res?.set('', ''); paintForce(); } });
    barForce = bar(host, X.force);
    tip = el('div', 'st-tip');
    host.appendChild(tip);
    const row = el('div', 'st-row');
    btn(row, UI.run, () => { demoT = -1; startStroke(); }, true);
    btn(row, X.fire, () => { demoT = -1; heat = 1; res?.set('bad', X.failTemp); });
    host.appendChild(row);
    host.appendChild(noteEl('exp'));
    res = resultLine(host);
    const row2 = el('div', 'st-row');
    btn(row2, UI.demo, () => { pr = G_WATT_P; area = G_WATT_A; sliderP?.set(pr); sliderA?.set(area); paintForce(); res?.set('', ''); demoT = 0; if (tip) tip.textContent = X.demoLine; });
    btn(row2, UI.reset, () => { demoT = -1; pr = G_WATT_P; area = G_WATT_A; heat = 0; sliderP?.set(pr); sliderA?.set(area); stroking = 0; strokeWait = false; res?.set('', ''); paintForce(); });
    host.appendChild(row2);
    paintForce();
  };

  const renderRail = (host: HTMLElement, p: import('../../../../../musk/kit/ui').ExpPanel): void => {
    const X = T.expRail;
    levelsIn(p, host, UI.levels, [X.easy, X.normal], easy, (e) => {
      easy = e;
      if (barS) barS.el.hidden = !easy;
    });
    host.appendChild(el('p', '', X.how));
    railSeg = p.choices(X.rails, (i) => { rails = i; resetRun(); paintRail(); }, rails);
    sliderW = p.slider({ label: X.weight, min: 1, max: 5, step: 1, value: weight, ends: X.ends as [string, string], format: (v) => String(v), onInput: (v) => { weight = v; resetRun(); paintRail(); } });
    barW = bar(host, X.weight);
    barS = bar(host, X.strength);
    barS.el.hidden = !easy;
    const row = el('div', 'st-row');
    btn(row, X.run, () => { demoT = -1; startRun(); }, true);
    host.appendChild(row);
    host.appendChild(noteEl('exp'));
    res = resultLine(host);
    const row2 = el('div', 'st-row');
    btn(row2, UI.demo, () => { resetRun(); weight = 5; rails = 0; sliderW?.set(5); railSeg?.set(0); paintRail(); demoT = 0; res?.set('info', X.demoLine); });
    btn(row2, UI.reset, () => { demoT = -1; resetRun(); });
    host.appendChild(row2);
    paintRail();
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [x + 0.4, top + 1.9, z + 3.7 * Math.cos(s.yaw)], target: [x + 0.4, top + 0.3, z] },
    orbit: [1.4, 5.5],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      ensureBCss();
      inExp = true;
      tab = 0;
      pr = G_WATT_P;
      area = G_WATT_A;
      heat = 0;
      weight = 3;
      rails = 1;
      resetRun();
      tabs(p, [T.expPressure.title, T.expRail.title], (i, host) => {
        tab = i;
        demoT = -1;
        res = null;
        if (i === 0) renderPressure(host, p);
        else renderRail(host, p);
      });
      p.body.appendChild(noteEl('simple'));
    },
    after: (_x, p) => {
      legend(p.body, Object.values(T.labels));
      infoInto(p, STATIONS[T.id], B_COLOR);
    },
    update: (dt) => {
      if (demoT < 0) return;
      const before = demoT;
      demoT += dt;
      const at = (t: number): boolean => before < t && demoT >= t;
      if (tab === 0) {
        if (at(0.6)) startStroke();
        if (at(5.6)) {
          pr = 10;
          area = 10;
          sliderP?.set(pr);
          sliderA?.set(area);
          paintForce();
        }
        if (at(6.6)) startStroke();
        if (demoT > 12) demoT = -1;
      } else {
        if (at(0.8)) startRun();
        if (at(7)) {
          rails = 1;
          railSeg?.set(1);
          paintRail();
          startRun();
        }
        if (demoT > 14) demoT = -1;
      }
    },
    exit: () => {
      inExp = false;
      demoT = -1;
      res = null;
      barForce = barW = barS = null;
      tip = null;
      sliderP = sliderA = sliderW = null;
      railSeg = null;
      stroking = 0;
      strokeWait = false;
      heat = 0;
      pr = G_WATT_P;
      area = G_WATT_A;
      resetRun();
      rails = 1;
    }
  });
  c.kit.station({ id: T.id, title: T.title, pos: [x + Math.sin(s.yaw) * 1.4, z + Math.cos(s.yaw) * 1.4], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.5, experience: exp, desc: STATIONS[T.id].desc });

  const castC = new THREE.Color(0x4d4640);
  const steelC = new THREE.Color(0xc4c9ce);
  return {
    update(dt) {
      // 피스톤: 걷는 동안 천천히, 움직여 보기 때는 빠르게
      phase += dt * (stroking > 0 ? 5.2 : inExp ? 0.8 : 1.5);
      if (stroking > 0) {
        stroking -= dt;
        if (stroking <= 0 && strokeWait) {
          strokeWait = false;
          evalPressure();
        }
      }
      const k = 0.5 + 0.5 * Math.sin(phase);
      aVis = ease(aVis, Math.sqrt((inExp ? area : 10) / G_WATT_A), dt, 6);
      pM.compose(pP.set(xL, 0.17 + 0.28 * k, zE), pQ, pS.set(1, 1, 1));
      pists.setMatrixAt(0, pM);
      pM.compose(pP.set(xR, 0.17 + 0.28 * k, zE), pQ, pS.set(aVis, 1, aVis));
      pists.setMatrixAt(1, pM);
      pists.instanceMatrix.needsUpdate = true;
      shellR.scale.set(aVis, 1, aVis);
      shellMat.emissiveIntensity = ease(shellMat.emissiveIntensity, (inExp ? ((pr - G_WATT_P) / 9) * 0.9 : 0.8) + heat * 0.7, dt, 4);
      heat = Math.max(0, heat - dt * 0.15);
      // 레일 색(주철 ↔ 튼튼)
      const steel = !inExp || rails === 1;
      railMat.color.copy(steel ? steelC : castC);
      railMat.metalness = steel ? 0.9 : 0.4;
      railMat.roughness = steel ? 0.3 : 0.6;
      railBroken.visible = broken;
      railGood.visible = !broken;
      // 기관차
      const x0 = trainX;
      if (!inExp || tab === 0) {
        // 걷는 동안(또는 압력 체험 중): 튼튼한 레일 위를 오간다
        if (!inExp) {
          trainX += idleDir * dt * 0.16;
          if (trainX > 0.85) idleDir = -1;
          if (trainX < -0.3) idleDir = 1;
        }
      } else if (runT >= 0) {
        runT += dt;
        const u = Math.min(1, runT / 4);
        const tgtX = -0.3 + 1.15 * u;
        if (!broken && rails === 0 && weight >= 3 && tgtX > 0.12) {
          broken = true;
          res?.set('bad', T.expRail.failBreak);
          runT = -2;
        }
        if (runT >= 0) {
          trainX = tgtX;
          if (u >= 1) {
            runT = -1;
            if (rails === 1) res?.set('ok', T.expRail.success);
            else res?.set('info', T.expRail.okLight);
          }
        }
      }
      if (broken) {
        // 깨진 자리로 기관차 앞이 기운다
        trainX = ease(trainX, 0.32, dt, 3);
        trainTilt = ease(trainTilt, -0.26, dt, 4);
      } else trainTilt = ease(trainTilt, 0, dt, 5);
      wheelAng += (trainX - x0) / 0.05;
      trainG.position.set(trainX, broken ? -0.015 : 0, railZ);
      trainG.rotation.z = trainTilt;
      const w = 0.85 + weight * 0.06;
      trainBody.scale.set(1, inExp && tab === 1 ? w : 1, inExp && tab === 1 ? w : 1);
      setWheels(wheelAng);
    },
    dispose() {
      exp.exit();
    }
  };
}
