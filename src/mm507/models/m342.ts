// 342 옛 대기압 빔 양수 기관 — 빔이 벽 위에서 시소처럼 흔들리고, 양 끝 아치 머리(받침점이 원점인 호)에 사슬이 감기고 풀리며
// 피스톤 막대와 펌프 막대를 곧게 당긴다. 빔 각만 시간표, 나머지는 닫힌 식. 설계표 docs/mm507-sheets/342.md · 키트 kit/k342.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { markPin } from '../kit/mm';
import { brass, bronze, castIron, copper, ghost, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { zExt, zRod, zTube } from '../kit/k336';
import { K342, arch342, bearing342, chainLink342, chainPoint342, state342, type State342 } from '../kit/k342';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const ZB = K342.ZB;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

export default function buildM342(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);

  // ── 벽 · 건물 들보(고정) ──
  const wall = mesh(boxGeo(-0.3, 0.3, 0.18, 2.03, -0.2, 0.5), paint(0x9a8f80));
  wall.name = 'wall';
  const houseBeam = mesh(boxGeo(-1.95, 1.95, 1.96, 2.14, -0.28, -0.16), wood());
  houseBeam.name = 'houseBeam';
  g.add(wall, houseBeam);

  // ── 베어링 둘(벽 위) ──
  const bearingBack = mesh(zExt(bearing342(), -0.08, 0.04), frameMat);
  bearingBack.name = 'bearingBack';
  const bearingFront = mesh(zExt(bearing342(), 0.26, 0.38), frameMat);
  bearingFront.name = 'bearingFront';
  g.add(bearingBack, bearingFront);

  // ── 빔 묶음(원점 F, 흔들림) ──
  const beamGroup = new THREE.Group();
  beamGroup.name = 'beamGroup';
  beamGroup.position.set(K342.F[0], K342.F[1], 0);
  markPin(beamGroup, [0, 0, 0]);
  const gudgeon = mesh(merge([zRod(0.05, -0.08, 0.38, 0, 0, 40), zTube(0.048, 0.08, 0.04, 0.093, 0, 40), zTube(0.048, 0.08, 0.207, 0.26, 0, 40)]), steel());
  gudgeon.name = 'gudgeon';
  const bodyShape = shapeFrom([[-1.42, -0.07], [0, -0.11], [1.42, -0.07], [1.42, 0.07], [0, 0.11], [-1.42, 0.07]]);
  bodyShape.holes.push(circlePath(0, 0, 0.052));
  const beam = mesh(zExt(bodyShape, 0.092, 0.208), wood());
  beam.name = 'beam';
  const archL = mesh(arch342(152 * DEG, 200 * DEG), wood());
  archL.name = 'archL';
  const archR = mesh(arch342(-20 * DEG, 28 * DEG), wood());
  archR.name = 'archR';
  const kingPost = mesh(zExt(shapeFrom([[-0.06, 0.1], [0.06, 0.1], [0.06, 0.7], [0, 0.78], [-0.06, 0.7]]), 0.094, 0.21), wood());
  kingPost.name = 'kingPost';
  beamGroup.add(gudgeon, beam, archL, archR, kingPost);

  const brace = (name: string, a: V2, b: V2, z0: number, z1: number): void => {
    const m = mesh(zExt(stadiumShape(a[0], a[1], b[0], b[1], 0.025), z0, z1, 0, 16), steel());
    m.name = name;
    beamGroup.add(m);
  };
  brace('braceL1', [0, 0.7], [-1.362, -0.365], 0.21, 0.24);
  brace('braceR1', [0, 0.7], [1.362, -0.365], 0.21, 0.24);
  brace('braceL2', [-1.307, 0.528], [-0.6, 0.095], 0.06, 0.09);
  brace('braceR2', [1.307, 0.528], [0.6, 0.095], 0.06, 0.09);

  const lugGeo = boxGeo(-0.04, 0.04, -0.03, 0.03, 0.12, 0.18);
  const lugL = mesh(lugGeo, steel());
  lugL.name = 'lugL';
  lugL.position.set(-1.3595, 0.6339, 0);
  lugL.rotation.z = 155 * DEG;
  const lugR = mesh(lugGeo.clone(), steel());
  lugR.name = 'lugR';
  lugR.position.set(1.3595, 0.6339, 0);
  lugR.rotation.z = 25 * DEG;
  markPin(lugL, [0, 0, 0]);
  markPin(lugR, [0, 0, 0]);
  beamGroup.add(lugL, lugR);
  g.add(beamGroup);

  // ── 사슬 2: 고리 하나하나가 메시 ──
  const linkGeo = chainLink342();
  const chainL: THREE.Mesh[] = [];
  const chainR: THREE.Mesh[] = [];
  for (let k = 0; k < K342.NL; k++) {
    const m = mesh(linkGeo, steel());
    m.name = `chainL_${k}`;
    m.rotation.order = 'ZXY';
    chainL.push(m);
    g.add(m);
  }
  for (let k = 0; k < K342.NR; k++) {
    const m = mesh(linkGeo, steel());
    m.name = `chainR_${k}`;
    m.rotation.order = 'ZXY';
    chainR.push(m);
    g.add(m);
  }

  // ── 왼쪽: 열린 실린더·피스톤 ──
  const cylL = new THREE.Group();
  cylL.position.set(-1.5, 0, ZB);
  const cylinder = mesh(lathe(tubeProfile(0.33, 0.36, 0.26, 1.07), 64), ghost(0x9fb4c8, 0.35));
  cylinder.castShadow = false;
  cylinder.name = 'cylinder';
  const cylBottom = mesh(lathe(rodProfile(0.38, 0.18, 0.26, 0, 0.008), 64), castIron());
  cylBottom.name = 'cylBottom';
  const cylRim = mesh(lathe(tubeProfile(0.328, 0.38, 1.06, 1.1, 0.006), 64), castIron());
  cylRim.name = 'cylRim';
  cylL.add(cylinder, cylBottom, cylRim);
  g.add(cylL);
  const piston = mesh(lathe(rodProfile(0.328, -0.08, 0, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  const pistonRod = mesh(lathe(rodProfile(0.035, 0, 0.75), 32), steel());
  pistonRod.name = 'pistonRod';
  const rodHeadL = mesh(boxGeo(-0.07, 0.07, -0.1, 0, -0.07, 0.07), steel());
  rodHeadL.name = 'rodHeadL';
  g.add(piston, pistonRod, rodHeadL);

  // ── 오른쪽: 펌프 ──
  const pump = new THREE.Group();
  pump.position.set(1.5, 0, ZB);
  const pumpBarrel = mesh(lathe(tubeProfile(0.17, 0.2, 0.26, 1.07), 48), ghost(0x9fb4c8, 0.35));
  pumpBarrel.castShadow = false;
  pumpBarrel.name = 'pumpBarrel';
  const pumpBottom = mesh(lathe(rodProfile(0.24, 0.18, 0.26, 0, 0.008), 48), castIron());
  pumpBottom.name = 'pumpBottom';
  const pumpRim = mesh(lathe(tubeProfile(0.168, 0.24, 1.06, 1.1, 0.006), 48), castIron());
  pumpRim.name = 'pumpRim';
  pump.add(pumpBarrel, pumpBottom, pumpRim);
  g.add(pump);
  const pumpBucket = mesh(lathe(rodProfile(0.168, -0.08, 0, 0.006, 0.006), 48), brass());
  pumpBucket.name = 'pumpBucket';
  const pumpRod = mesh(lathe(rodProfile(0.03, 0, 0.75), 32), steel());
  pumpRod.name = 'pumpRod';
  const pumpWeight = mesh(boxGeo(-0.15, 0.15, -0.16, 0, -0.1, 0.1), castIron());
  pumpWeight.name = 'pumpWeight';
  g.add(pumpBucket, pumpRod, pumpWeight);

  // ── 증기·찬물 설비 ──
  const PY = 0.29; // 모든 관 중심 높이(실린더 안쪽 바닥 0.26, 피스톤 맨 아래 0.318 사이)
  const pipe = (name: string, mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.Mesh => {
    const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 20), mat);
    m.name = name;
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
    return m;
  };
  const ball = (name: string, mat: THREE.Material, p: THREE.Vector3, r: number): THREE.Mesh => {
    const m = mesh(new THREE.SphereGeometry(r, 20, 14), mat);
    m.name = name;
    m.position.copy(p);
    return m;
  };
  // 밸브: 몸통(앞뒤로 누운 원통) + 줄기 + 손잡이 막대(관과 나란하면 열림, 직각이면 닫힘)
  const makeValve = (nm: string, x: number, y: number): THREE.Group => {
    const vg = new THREE.Group();
    vg.position.set(x, y, ZB);
    const body = mesh(zRod(0.042, -0.05, 0.05, 0.004, 0.004, 24), brass());
    body.name = nm;
    const stem = mesh(zRod(0.012, 0.04, 0.1, 0, 0, 12), brass());
    stem.name = nm + 'Stem';
    const handle = new THREE.Group();
    handle.position.z = 0.1;
    const bar = mesh(boxGeo(-0.065, 0.065, -0.012, 0.012, -0.004, 0.016), brass());
    bar.name = nm + 'Bar';
    handle.add(bar);
    vg.add(body, stem, handle);
    g.add(vg);
    return handle;
  };

  // 증기: 보일러 → 구리 관 → 증기 밸브 → 실린더 바닥 옆
  const BX = -2.08;
  const BZ = -0.19;
  const boiler = mesh(lathe([[0, 0.178], [0.1, 0.178], [0.1, 0.5], [0.08, 0.55], [0.03, 0.58], [0, 0.58]], 48), bronze());
  boiler.name = 'boiler';
  boiler.position.set(BX, 0, BZ);
  const boilerBand = mesh(lathe(tubeProfile(0.098, 0.106, 0.3, 0.33), 48), castIron());
  boilerBand.name = 'boilerBand';
  boilerBand.position.set(BX, 0, BZ);
  const cu = copper();
  const steamPipeA = pipe('steamPipeA', cu, v(BX, PY, BZ + 0.09), v(BX, PY, ZB), 0.025);
  const steamElbow = ball('steamElbow', cu, v(BX, PY, ZB), 0.03);
  const steamPipeB = pipe('steamPipeB', cu, v(BX, PY, ZB), v(-1.84, PY, ZB), 0.025);
  g.add(boiler, boilerBand, steamPipeA, steamElbow, steamPipeB);
  const steamHandle = makeValve('steamValve', -1.97, PY);

  // 찬물: 벽에 매단 물통 → 파란 관 → 분사 밸브 → 실린더 바닥 옆 → 안쪽 노즐
  const TX = -0.45;
  const tank = mesh(lathe([[0, 1.26], [0.12, 1.26], [0.13, 1.28], [0.13, 1.6], [0.12, 1.64], [0, 1.64]], 48), paint(0x5a8fc4));
  tank.name = 'waterTank';
  tank.position.set(TX, 0, ZB);
  const tankBand1 = mesh(lathe(tubeProfile(0.128, 0.136, 1.34, 1.37), 48), castIron());
  tankBand1.name = 'tankBand1';
  tankBand1.position.set(TX, 0, ZB);
  const tankBand2 = mesh(lathe(tubeProfile(0.128, 0.136, 1.53, 1.56), 48), castIron());
  tankBand2.name = 'tankBand2';
  tankBand2.position.set(TX, 0, ZB);
  const tankArm1 = mesh(boxGeo(-0.34, -0.29, 1.3, 1.33, ZB - 0.08, ZB + 0.08), castIron());
  tankArm1.name = 'tankArm1';
  const tankArm2 = mesh(boxGeo(-0.34, -0.29, 1.55, 1.58, ZB - 0.08, ZB + 0.08), castIron());
  tankArm2.name = 'tankArm2';
  const bl = paint(0x2468c9);
  const waterPipe = pipe('waterPipe', bl, v(TX, 1.27, ZB), v(TX, PY, ZB), 0.025);
  const waterElbow = ball('waterElbow', bl, v(TX, PY, ZB), 0.03);
  const waterPipeB = pipe('waterPipeB', bl, v(TX, PY, ZB), v(-1.16, PY, ZB), 0.025);
  const waterPipeIn = pipe('waterPipeIn', bl, v(-1.16, PY, ZB), v(-1.5, PY, ZB), 0.02);
  const sprayNozzle = ball('sprayNozzle', brass(), v(-1.5, PY, ZB), 0.024);
  g.add(tank, tankBand1, tankBand2, tankArm1, tankArm2, waterPipe, waterElbow, waterPipeB, waterPipeIn, sprayNozzle);
  const waterHandle = makeValve('sprayValve', TX, 0.8);

  // 증기 덩어리(피스톤 아래 빈 곳) · 흐름 점 · 물방울 · 대기압 화살표
  const steamGeo = new THREE.CylinderGeometry(0.322, 0.322, 1, 48);
  steamGeo.translate(0, 0.5, 0);
  const steamMat = ghost(0xffffff, 0.55);
  const steam = mesh(steamGeo, steamMat);
  steam.name = 'steam';
  steam.castShadow = false;
  steam.position.set(-1.5, 0.263, ZB);
  g.add(steam);
  const dotGeo = new THREE.SphereGeometry(0.013, 10, 8);
  const steamDots: THREE.Mesh[] = [];
  const waterDots: THREE.Mesh[] = [];
  for (let k = 0; k < 6; k++) {
    const a = mesh(dotGeo, glow(0xffffff, 0.9));
    a.name = `steamDot_${k}`;
    a.castShadow = false;
    steamDots.push(a);
    const b = mesh(dotGeo, glow(0x4aa8ff, 0.9));
    b.name = `waterDot_${k}`;
    b.castShadow = false;
    waterDots.push(b);
    g.add(a, b);
  }
  const NDROP = 20;
  const dropGeo = new THREE.SphereGeometry(0.016, 12, 8);
  const dropMat = glow(0x4aa8ff, 0.8);
  const drops: THREE.Mesh[] = [];
  for (let k = 0; k < NDROP; k++) {
    const m = mesh(dropGeo, dropMat);
    m.name = `drop_${k}`;
    m.castShadow = false;
    drops.push(m);
    g.add(m);
  }
  const arrowMat = glow(0x2f7de1, 0.8);
  const atmoArrow = new THREE.Group();
  atmoArrow.name = 'atmoArrow';
  const arrowShaft = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 14), arrowMat);
  arrowShaft.position.y = 0.19;
  const arrowHead = mesh(new THREE.ConeGeometry(0.05, 0.1, 18), arrowMat);
  arrowHead.rotation.x = Math.PI;
  arrowHead.position.y = 0.05;
  arrowShaft.castShadow = false;
  arrowHead.castShadow = false;
  atmoArrow.add(arrowShaft, arrowHead);
  g.add(atmoArrow);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('빔', v(0.55, 3.15, 0.7)), 'beam'),
    leaderTo(tag('아치 머리', v(-1.05, 3.2, 0.7)), 'archL'),
    leaderTo(tag('사슬', v(-0.85, 1.55, 0.7)), 'chainL_16'),
    leaderTo(tag('피스톤', v(-1.0, 0.62, 0.7)), 'piston'),
    leaderTo(tag('열린 실린더', v(-0.5, 0.05, 0.7)), 'cylinder'),
    leaderTo(tag('펌프 막대', v(0.8, 1.3, 0.7)), 'pumpRod'),
    leaderTo(tag('벽', v(0.62, 0.55, 0.7)), 'wall'),
    leaderTo(tag('증기 관', v(-1.95, 0.05, 0.7)), 'steamPipeA'),
    leaderTo(tag('증기 밸브', v(-1.7, -0.2, 0.7)), 'steamValve'),
    leaderTo(tag('증기', v(-2.25, 1.1, 0.7)), 'steam'),
    leaderTo(tag('물 분사', v(-0.9, -0.2, 0.7)), 'sprayNozzle'),
    leaderTo(tag('찬물 분사 관', v(-0.9, 1.05, 0.7)), 'waterPipe')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State342 = state342(0);
  const place = (m: THREE.Mesh, side: 'L' | 'R', k: number, psi: number): void => {
    const p = chainPoint342(side, (k + 0.5) * K342.PITCH, psi);
    m.position.set(p.x, p.y, ZB);
    m.rotation.set(k % 2 === 1 ? Math.PI / 2 : 0, 0, p.ang);
  };

  // ── 증기·물 흐름: 시간 t 만의 함수(주기 6초: 0~3 올림, 3~6 내림) ──
  const sm = (a: number, b: number, x: number): number => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const frac = (x: number): number => x - Math.floor(x);
  let tc = 0;
  let openS = 0;
  let openW = 0;
  const LA = ZB - BZ - 0.09; // 증기 관 앞쪽(보일러→굽이) 길이
  const steamPath = (s: number, out: THREE.Vector3): void => {
    if (s < LA) out.set(BX, PY + 0.032, BZ + 0.09 + s);
    else out.set(BX + (s - LA), PY, ZB + 0.032);
  };
  const waterPath = (s: number, out: THREE.Vector3): void => {
    const L1 = 1.27 - PY;
    if (s < L1) out.set(TX, 1.27 - s, ZB + 0.032);
    else out.set(TX - (s - L1), PY, ZB + 0.032);
  };
  const SP_LEN = LA + (-1.84 - BX); // 보일러~실린더 벽
  const WP_LEN = 1.27 - PY + (TX + 1.16);
  const tmp = v(0, 0, 0);
  const applyFlow = (): void => {
    tc = ((t % K342.PERIOD) + K342.PERIOD) % K342.PERIOD;
    openS = sm(0, 0.3, tc) * (1 - sm(2.7, 3.0, tc));
    openW = sm(3.0, 3.3, tc) * (1 - sm(3.9, 4.2, tc));
    steamHandle.rotation.z = (1 - openS) * (Math.PI / 2);
    waterHandle.rotation.z = openW * (Math.PI / 2);
    // 증기 덩어리: 피스톤 아래 빈 곳. 올림 구간 진하게, 물이 뿜기 시작하면 옅어짐
    const pb = st.pistonTop - 0.08 - 0.003;
    steam.scale.y = Math.max(0.01, pb - 0.263);
    steamMat.opacity = 0.55 * sm(0, 0.4, tc) * (1 - sm(3.0, 3.45, tc));
    steam.visible = steamMat.opacity > 0.004;
    // 흐름 점
    steamDots.forEach((m, k) => {
      steamPath(0.03 + frac(tc * 0.5 + k / steamDots.length) * (SP_LEN - 0.03), tmp);
      m.position.copy(tmp);
      m.visible = openS > 0.5 && Math.abs(tmp.x + 1.97) > 0.055;
    });
    waterDots.forEach((m, k) => {
      waterPath(frac(tc * 0.55 + k / waterDots.length) * WP_LEN, tmp);
      m.position.copy(tmp);
      m.visible = openW > 0.5 && Math.abs(tmp.y - 0.8) > 0.055;
    });
    // 물방울: 노즐에서 위로 튀었다 떨어지는 포물선(방울마다 출발 시각이 다름), 피스톤 밑면에 닿으면 사라짐
    const G = 3.2;
    drops.forEach((m, k) => {
      const d = (k / NDROP) * 0.7;
      const tau = tc - 3.0 - d;
      const vy = 1.35 + 0.25 * frac(k * 0.37 + 0.11);
      const T = (2 * vy) / G;
      const vh = 0.1 + 0.18 * frac(k * 0.618 + 0.3);
      const th = k * 2.39996;
      const y = PY + 0.024 + vy * tau - 0.5 * G * tau * tau;
      m.visible = tau >= 0 && tau < T && y < pb - 0.02;
      m.position.set(-1.5 + vh * tau * Math.cos(th), y, ZB + vh * tau * Math.sin(th));
    });
    // 대기압 화살표: 내림 구간에 피스톤 위
    atmoArrow.visible = tc > 3.3 && tc < 5.9;
    atmoArrow.position.set(-1.33, st.pistonTop + 0.03 + 0.02 * Math.sin(tc * 9), ZB);
  };
  const apply = (): void => {
    st = state342(t);
    beamGroup.rotation.z = st.psi;
    chainL.forEach((m, k) => place(m, 'L', k, st.psi));
    chainR.forEach((m, k) => place(m, 'R', k, st.psi));
    rodHeadL.position.set(-1.5, st.hL, ZB);
    pistonRod.position.set(-1.5, st.pistonTop, ZB);
    piston.position.set(-1.5, st.pistonTop, ZB);
    pumpWeight.position.set(1.5, st.hR, ZB);
    pumpRod.position.set(1.5, st.bucketTop, ZB);
    pumpBucket.position.set(1.5, st.bucketTop, ZB);
    applyFlow();
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.95, 6.2], target: [0, 1.7, 0.15] },
    notes: () => [
      { label: '빔 각', value: (st.psi / DEG).toFixed(1) + '°' },
      { label: '단계', value: tc < 3 ? '증기 들어감 — 펌프 쪽 무게가 피스톤을 올림' : tc < 3.8 ? '찬물 분사 — 증기가 식어 진공' : '대기압이 피스톤을 누름 — 펌프 막대가 들림' },
      { label: '증기 밸브', value: openS > 0.5 ? '열림' : '닫힘' },
      { label: '분사 밸브', value: openW > 0.5 ? '열림' : '닫힘' },
      { label: '왼쪽 사슬 감긴 각', value: (st.wL / DEG).toFixed(1) + '°' },
      { label: '피스톤 높이', value: st.pistonTop.toFixed(3) },
      { label: '원리', value: '아치 머리는 받침점을 원점으로 한 호라서, 빔이 흔들려도 사슬은 늘 같은 세로선으로 떨어져 피스톤 막대를 곧게 당긴다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
