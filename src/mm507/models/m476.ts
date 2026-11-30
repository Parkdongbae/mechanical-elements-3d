// 476 증기 사이펀 펌프(랜스델 특허) — 갈림목 한가운데로 노즐이 위를 보고 증기를 뿜으면 관 속 공기가 끌려 나가고,
// 빈자리로 양쪽 다리(흡입관)의 물이 올라와 목에서 합쳐져 배출관 C 로 끊김 없이 나간다. 움직이는 부품은 콕 손잡이뿐.
// 증기 콕 열림 V(t) 하나만 시간표, 물·점은 모두 t 의 닫힌 식. 설계표 docs/mm507-sheets/476.md · 키트 kit/k476.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { zExt, zRod } from '../kit/k336';
import { lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, copper, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { K476, flowArrow476, legWaterPoly476, neckWaterPoly476, route476, state476, stripC476, wallShapes476, type Route476, type State476 } from '../kit/k476';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 맑은 물 — 반짝임(clearcoat) 없이 */
function clearWater(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.9;
  m.envMapIntensity = 0.25;
  return m;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 표시용 물 몸체 — 검사의 지시선·박힘 검사에서 빠진다 */
function flow<T extends THREE.Object3D>(o: T): T {
  setMM(o, { kind: 'flow' });
  return o;
}

interface Dots {
  m: THREE.InstancedMesh;
  set(i: number, x: number, y: number, z: number, s?: number): void;
  hide(i: number): void;
  done(): void;
}

function makeDots(n: number, r: number, mat: THREE.Material, name: string): Dots {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 12, 8), mat, n);
  m.name = name;
  m.frustumCulled = false;
  m.castShadow = false;
  m.receiveShadow = false;
  flow(m);
  const mtx = new THREE.Matrix4();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    m,
    set(i, x, y, z, s = 1) {
      mtx.makeScale(s, s, s);
      mtx.setPosition(x, y, z);
      m.setMatrixAt(i, mtx);
    },
    hide(i) {
      m.setMatrixAt(i, zero);
    },
    done() {
      m.instanceMatrix.needsUpdate = true;
    }
  };
}

export default function buildM476(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const W = wallShapes476();

  // ── 벽: 바깥 둘 · 안쪽 둘(청회색, z 0.10 ~ 0.248) + 자른 면(주황) ──
  const wallMat = (): THREE.Material => paint(0x47647d);
  const wallOuterL = named(mesh(zExt(shapeFrom(W.outerL), 0.1, 0.248), wallMat()), 'wallOuterL');
  const wallOuterR = named(mesh(zExt(shapeFrom(W.outerR), 0.1, 0.248), wallMat()), 'wallOuterR');
  const wallInnerL = named(mesh(zExt(shapeFrom(W.innerL), 0.1, 0.248), wallMat()), 'wallInnerL');
  const wallInnerR = named(mesh(zExt(shapeFrom(W.innerR), 0.1, 0.248), wallMat()), 'wallInnerR');
  const cutFace = named(
    mesh(
      merge([W.outerL, W.outerR, W.innerL, W.innerR].map((p) => zExt(shapeFrom(p), 0.248, 0.252))),
      paint(0xf08c1e)
    ),
    'cutFace'
  );
  cutFace.castShadow = false;
  g.add(wallOuterL, wallOuterR, wallInnerL, wallInnerR, cutFace);

  // ── 뒤판 조각(밝은 크림) ──
  const backPlate = named(mesh(zExt(shapeFrom(W.back), 0.06, 0.1), paint(0xeee4cc)), 'backPlate');
  g.add(backPlate);

  // ── 배출관 C: 구리 벽 둘 + 노란 자른 면 + 크림 뒤판 ──
  const LC = K476.LC;
  const wallStrips = [stripC476(0, LC, 0.105, 0.145), stripC476(0, LC, -0.145, -0.105)];
  const pipeC = named(mesh(zExt(wallStrips.map((p) => shapeFrom(p)), 0.1, 0.248), copper()), 'pipeC');
  const pipeCCut = named(mesh(zExt(wallStrips.map((p) => shapeFrom(p)), 0.248, 0.252), paint(0xf2c84a)), 'pipeCCut');
  pipeCCut.castShadow = false;
  const backPlateC = named(mesh(zExt(shapeFrom(stripC476(0.2, LC, -0.145, 0.145)), 0.06, 0.1), paint(0xeee4cc)), 'backPlateC');
  g.add(pipeC, pipeCCut, backPlateC);

  // ── 노즐(놋쇠, 뒤 반쪽) + 빨간 자른 면 ──
  const nozProfile: V2[] = [
    [0.06, 1.36],
    [0.085, 1.36],
    [0.085, 1.45],
    [0.068, 1.7],
    [0.035, 1.7],
    [0.06, 1.45],
    [0.06, 1.36]
  ];
  const nozzle = named(mesh(lathe(nozProfile, 48, Math.PI / 2, Math.PI), brass()), 'nozzle');
  nozzle.position.set(0, 0, 0.248);
  const nozPoly: V2[] = nozProfile.slice(0, 6);
  const nozPolyL: V2[] = nozPoly.map(([x, y]): V2 => [-x, y]).reverse();
  const nozzleCut = named(mesh(zExt([shapeFrom(nozPoly), shapeFrom(nozPolyL)], 0.249, 0.255), paint(0xe23b2e)), 'nozzleCut');
  nozzleCut.castShadow = false;
  g.add(nozzle, nozzleCut);

  // ── 증기 분사관 A(반투명 구리) + 위 끝 테 ──
  const curve = new THREE.CatmullRomCurve3(
    [
      v(0, 1.36, 0.25),
      v(0, 1.26, 0.25),
      v(0.03, 1.14, 0.22),
      v(0.12, 1.05, 0.12),
      v(0.24, 1.02, 0),
      v(0.38, 1.02, -0.05),
      v(0.56, 1.04, -0.05),
      v(0.74, 1.12, -0.05),
      v(0.83, 1.26, -0.05),
      v(0.84, 1.42, -0.05),
      v(0.84, 2.45, -0.05)
    ],
    false,
    'centripetal'
  );
  const pipeAMat = copper();
  pipeAMat.transparent = true;
  pipeAMat.opacity = 0.62;
  pipeAMat.depthWrite = false;
  const pipeA = named(mesh(new THREE.TubeGeometry(curve, 160, 0.08, 20, false), pipeAMat), 'pipeA');
  pipeA.castShadow = false;
  const pipeARim = named(mesh(lathe(tubeProfile(0.078, 0.12, 2.42, 2.46)), darkSteel()), 'pipeARim');
  pipeARim.position.set(0.84, 0, -0.05);
  g.add(pipeA, pipeARim);

  // ── 증기 콕: 몸 · 마개 대 · 손잡이(돌아감) ──
  const bodyGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.24, 40);
  bodyGeo.translate(0.84, 1.98, -0.05);
  const cockBody = named(mesh(bodyGeo, brass()), 'cockBody');
  const cockStem = named(mesh(zRod(0.03, 0.05, 0.18, 0, 0, 24), steel()), 'cockStem');
  cockStem.position.set(0.84, 1.98, 0);
  const cockHandle = new THREE.Group();
  cockHandle.name = 'cockHandle';
  cockHandle.position.set(0.84, 1.98, 0);
  cockHandle.add(named(mesh(boxGeo(-0.04, 0.04, -0.05, 0.32, 0.13, 0.17), paint(0xd8432f)), 'cockHandleBar'));
  g.add(cockBody, cockStem, cockHandle);

  // ── 받침 팔 다섯(한 메시) ──
  const brackets = named(
    mesh(
      merge([
        boxGeo(-0.06, 0.06, 2.05, 2.25, -0.3, 0.062),
        boxGeo(-0.7, -0.58, 2.94, 3.06, -0.3, 0.062),
        boxGeo(-0.6, -0.48, 0.95, 1.1, -0.3, 0.062),
        boxGeo(0.5, 0.6, 1.22, 1.32, -0.3, 0.062),
        boxGeo(0.8, 0.88, 1.5, 1.6, -0.3, -0.11)
      ]),
      castIron()
    ),
    'brackets'
  );
  g.add(brackets);

  // ── 흡입 물통(앞이 열린 나무 상자) + 물 ──
  const suctionTank = named(
    mesh(
      merge([
        boxGeo(-1.0, 1.0, 0.18, 0.21, -0.15, 0.45),
        boxGeo(-1.0, -0.97, 0.21, 0.85, -0.15, 0.45),
        boxGeo(0.97, 1.0, 0.21, 0.85, -0.15, 0.45),
        boxGeo(-0.97, 0.97, 0.21, 0.85, -0.15, -0.12)
      ]),
      wood(0x8a6a48)
    ),
    'suctionTank'
  );
  const tankWater = named(flow(mesh(boxGeo(-0.968, 0.968, 0.212, 0.75, -0.118, 0.05), clearWater(0x1a8fdc, 0.8))), 'tankWater');
  tankWater.castShadow = false;
  const tankWaterFront = named(
    flow(mesh(new THREE.PlaneGeometry(1.936, 0.538).translate(0, 0.481, 0.44), clearWater(0x12a0e0, 0.16))),
    'tankWaterFront'
  );
  tankWaterFront.castShadow = false;
  // 다리 앞면 높이의 물빛 — 다리 자리는 비워 자른 면 색이 그대로 보이게
  const around = [
    [-0.968, 0.968, 0.212, 0.398],
    [-0.968, -0.717, 0.398, 0.75],
    [-0.403, 0.403, 0.398, 0.75],
    [0.717, 0.968, 0.398, 0.75]
  ].map(([x0, x1, y0, y1]) => new THREE.PlaneGeometry(x1! - x0!, y1! - y0!).translate((x0! + x1!) / 2, (y0! + y1!) / 2, 0.2535));
  const tankWaterMid = named(flow(mesh(merge(around), clearWater(0x12a0e0, 0.45))), 'tankWaterMid');
  tankWaterMid.castShadow = false;
  g.add(suctionTank, tankWater, tankWaterFront, tankWaterMid);

  // ── 받는 통 + 기둥 ──
  const catchTank = named(
    mesh(
      merge([
        boxGeo(-1.65, -0.85, 0.95, 0.98, -0.05, 0.45),
        boxGeo(-1.65, -1.62, 0.98, 1.42, -0.05, 0.45),
        boxGeo(-0.88, -0.85, 0.98, 1.42, -0.05, 0.45),
        boxGeo(-1.65, -0.85, 0.98, 1.42, -0.05, -0.02),
        boxGeo(-1.65, -0.85, 0.98, 1.1, 0.42, 0.45)
      ]),
      wood(0x9a7448)
    ),
    'catchTank'
  );
  const catchWater = named(flow(mesh(boxGeo(-1.618, -0.882, 0.982, 1.08, -0.018, 0.418), clearWater(0x1a8fdc, 0.85))), 'catchWater');
  catchWater.castShadow = false;
  const catchPost = named(mesh(boxGeo(-1.6, -1.1, 0.18, 0.95, 0.0, 0.4), wood(0x6a4a2a)), 'catchPost');
  g.add(catchTank, catchWater, catchPost);

  // ── 관 속 물(매 프레임 다시 만듦) ──
  const waterMat = (): THREE.Material => clearWater(0x1672d8, 0.93);
  const mkWater = (name: string): THREE.Mesh => {
    const m = named(flow(mesh(new THREE.BufferGeometry(), waterMat())), name);
    m.castShadow = false;
    m.visible = false;
    g.add(m);
    return m;
  };
  const waterL = mkWater('waterL');
  const waterR = mkWater('waterR');
  const waterNeck = mkWater('waterNeck');
  const waterC = mkWater('waterC');
  const reshape = (m: THREE.Mesh, polys: V2[][] | null): void => {
    if (polys === null) {
      m.visible = false;
      return;
    }
    const old = m.geometry;
    m.geometry = zExt(polys.map((p) => shapeFrom(p)), 0.104, 0.24);
    old.dispose();
    m.visible = true;
  };

  // ── 점 ──
  const NW = 38;
  const NA = 26;
  const NS = 22;
  const NJ = 18;
  const NF = 24;
  const waterDots = makeDots(NW * 2, 0.018, glow(0xd8f2ff, 0.7), 'waterDots');
  const airDots = makeDots(NA * 2, 0.018, paint(0x5f6a73), 'airDots');
  const steamDots = makeDots(NS, 0.022, glow(0xffffff, 0.9), 'steamDots');
  const jetDots = makeDots(NJ, 0.022, glow(0xffffff, 0.9), 'jetDots');
  const fallDots = makeDots(NF, 0.022, glow(0x7cc4ff, 0.6), 'fallDots');
  waterDots.m.renderOrder = 4; // 물통 물빛에 묻히지 않게 나중에 그림
  (waterDots.m.material as THREE.Material).transparent = true;
  g.add(waterDots.m, airDots.m, steamDots.m, jetDots.m, fallDots.m);

  // 쏟아지는 물줄기(점과 함께 — 입을 떠난 때로 위·아래 끝이 정해짐)
  const fallStream = named(flow(mesh(boxGeo(-1.335, -1.165, 0, 1, 0.1, 0.13), clearWater(0x1672d8, 0.93))), 'fallStream');
  fallStream.castShadow = false;
  g.add(fallStream);

  // ── 흐름 화살표 ──
  const arrowL = flowArrow476([v(-0.29, 0.4, 0.48), v(-0.29, 0.7, 0.48)], 0xffd23a, 'arrowL');
  const arrowR = flowArrow476([v(0.29, 0.4, 0.48), v(0.29, 0.7, 0.48)], 0xffd23a, 'arrowR');
  const arrowSteam = flowArrow476([v(1.05, 2.6, 0.1), v(1.05, 2.25, 0.1)], 0xffffff, 'arrowSteam');
  g.add(arrowL, arrowR, arrowSteam);

  // ── 이름표 여덟(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('A 증기 분사관', v(1.68, 1.4, 0.5)), 'pipeA'),
    leaderTo(tag('노즐', v(-0.68, 1.98, 0.3)), 'nozzle'),
    leaderTo(tag('B 왼쪽 흡입관', v(-1.78, 0.62, 0.6)), 'wallOuterL'),
    leaderTo(tag('B 오른쪽 흡입관', v(1.66, 0.95, 0.5)), 'wallOuterR'),
    leaderTo(tag('C 배출관', v(0.9, 2.9, 0.5)), 'pipeC'),
    leaderTo(tag('증기 콕', v(1.9, 2.0, 0.5)), 'cockHandle'),
    leaderTo(tag('흡입 물통', v(1.72, 0.4, 0.7)), 'suctionTank'),
    leaderTo(tag('받는 통', v(-1.98, 1.68, 0.5)), 'catchTank')
  );

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  let st: State476 = state476(0);
  let lastKey = '';

  const inWater = (r: Route476): boolean => {
    if (r.zone === 'tank') return true;
    if (r.zone === 'leg') return r.s < st.sL;
    if (r.zone === 'neck') return st.yn !== null && r.y < st.yn;
    return st.sa !== null && st.sb !== null && r.s > st.sa && r.s < st.sb;
  };

  const apply = (): void => {
    st = state476(t);
    const tc = st.tc;
    cockHandle.rotation.z = st.handle;

    // 물 띠 넷 — 값이 바뀔 때만 다시 만든다
    const key = [st.sL, st.yn, st.sa, st.sb].join('|');
    if (key !== lastKey) {
      lastKey = key;
      reshape(waterL, [legWaterPoly476(st.sL, 'L')]);
      reshape(waterR, [legWaterPoly476(st.sL, 'R')]);
      const nl = st.yn === null ? null : neckWaterPoly476(st.yn, 'L');
      const nr = st.yn === null ? null : neckWaterPoly476(st.yn, 'R');
      reshape(waterNeck, nl !== null && nr !== null ? [nl, nr] : null);
      const okC = st.sa !== null && st.sb !== null && st.sb - st.sa >= 0.02;
      reshape(waterC, okC ? [stripC476(st.sa as number, st.sb as number, -0.104, 0.104)] : null);
    }

    // 물 점·공기 점
    const wShow = tc >= 1.5 && tc < 11.0;
    const aShow = tc >= 0.8 && tc < 5.4;
    for (let side = 0; side < 2; side++) {
      const sd = side === 0 ? 'L' : 'R';
      for (let j = 0; j < NW; j++) {
        const i = side * NW + j;
        const sg = (((K476.LQ * (j + 0.5 * side)) / NW + 0.9 * t) % K476.LQ + K476.LQ) % K476.LQ;
        const r = route476(sg, sd);
        if (wShow && inWater(r)) waterDots.set(i, r.x, r.y, 0.262);
        else waterDots.hide(i);
      }
      for (let j = 0; j < NA; j++) {
        const i = side * NA + j;
        const sg = (((K476.LQ * (j + 0.5 * side)) / NA + 0.9 * t) % K476.LQ + K476.LQ) % K476.LQ;
        const r = route476(sg, sd);
        if (aShow && sg >= K476.Q_TANK && !inWater(r)) airDots.set(i, r.x, r.y, 0.262);
        else airDots.hide(i);
      }
    }
    waterDots.done();
    airDots.done();

    // 증기 점(관 속) · 분사 점(노즐 위)
    const steamOn = st.V > 0.05;
    for (let j = 0; j < NS; j++) {
      if (!steamOn) {
        steamDots.hide(j);
        continue;
      }
      const u = frac(j / NS + 0.33 * t);
      const p = curve.getPointAt(1 - u);
      steamDots.set(j, p.x, p.y, p.z);
    }
    steamDots.done();
    for (let j = 0; j < NJ; j++) {
      if (!steamOn) {
        jetDots.hide(j);
        continue;
      }
      const q = frac(j / NJ + t / 0.6);
      const y = 1.38 + 1.05 * q;
      const x = y < 1.7 ? 0 : 0.07 * ((y - 1.7) / 0.73) * Math.sin(2.4 * j);
      const s = y < 1.7 ? 1 : 1 - (0.65 * (y - 1.7)) / 0.73;
      jetDots.set(j, x, y, 0.262, s);
    }
    jetDots.done();

    // 받는 통으로 떨어지는 물
    for (let j = 0; j < NF; j++) {
      const tau = 0.4991 * frac(j / NF + t / 0.4991);
      const te = (((t - tau) % K476.T) + K476.T) % K476.T;
      const y = 2.55 - 0.5 * tau - 4.9 * tau * tau;
      if (te >= 5.4 && te < 11.6 && y > 1.08) fallDots.set(j, -1.25 + 0.07 * Math.sin(1.9 * j), y, 0.175 + 0.04 * Math.cos(1.9 * j));
      else fallDots.hide(j);
    }
    fallDots.done();
    const tau0 = Math.max(0, tc - 11.6);
    const tau1 = Math.min(0.4991, tc - 5.4);
    fallStream.visible = tau1 - tau0 > 0.01;
    if (fallStream.visible) {
      const yTop = 2.55 - 0.5 * tau0 - 4.9 * tau0 * tau0;
      const yBot = 2.55 - 0.5 * tau1 - 4.9 * tau1 * tau1;
      fallStream.scale.y = yTop - yBot;
      fallStream.position.y = yBot;
    }

    // 화살표
    const arrowsOn = tc >= 1.5 && tc < 11.0;
    arrowL.visible = arrowsOn;
    arrowR.visible = arrowsOn;
    arrowSteam.visible = st.V > 0.05;
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.1, 1.85, 6.1], target: [-0.1, 1.68, 0.1] },
    notes: () => {
      const tc = st.tc;
      const V = st.V;
      return [
        { label: '증기 콕', value: V > 0.95 ? '열림' : V > 0.05 ? '움직이는 중' : '닫힘' },
        {
          label: '지금',
          value:
            tc < 0.5 || tc >= 13
              ? '쉬는 중(관 속 물 높이가 물통과 같음)'
              : tc < 1.5
                ? '증기가 공기를 몰아내기 시작'
                : tc < 4
                  ? '공기가 빠져 물이 올라오는 중'
                  : tc < 5.4
                    ? '물이 갈림목을 지나 배출관으로'
                    : tc < 11
                      ? '끊김 없이 흐르는 중'
                      : '증기가 멈춰 물이 내려가는 중'
        },
        { label: '다리 물 높이', value: (((st.sL - K476.SL0) / (K476.SL1 - K476.SL0)) * 100).toFixed(0) + ' 퍼센트' },
        { label: '메모', value: '증기가 공기를 끌고 나가 흡입관 속 압력이 낮아지면, 물통 물을 누르는 바깥 공기가 물을 양쪽 관으로 밀어 올린다' },
        { label: '메모', value: '노즐이 갈림목 한가운데에서 위를 보므로 물길을 막지 않는다. 흰 점은 증기, 회색 점은 공기. 물통·받는 통·콕은 판화에 없는 보충' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
