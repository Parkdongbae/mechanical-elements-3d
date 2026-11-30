// 499 부르동 압력계 — 압력이 들어오면 굽은 관이 펴지며 두 끝이 벌어지고, 두 링크가 부채꼴을 반시계로 돌리며,
// 바깥 물림 작은 기어와 바늘이 2.5 배로 시계 방향으로 돈다. 압력 Q(t) 하나만 시간표, 나머지는 모두 t 의 닫힌 식(키트 k499 state499).
// 설계표 docs/mm507-sheets/499.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, spurGear, tag } from '../kit';
import { setMM } from '../kit/mm';
import { K499, LH499, NDOT499, dots499, sector499, state499, tubeShape499, type State499 } from '../kit/k499';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, darkSteel, glow, paint, steel } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** z 축 원기둥(CylinderGeometry — 끝면이 둥근 판) */
function cylZ(r: number, z0: number, z1: number, cx: number, cy: number, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}

/** y 축 원기둥 */
function cylY(r: number, y0: number, y1: number, cx: number, cz: number, seg = 40, open = false): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, seg, 1, open);
  g.translate(cx, (y0 + y1) / 2, cz);
  return g;
}

/** 모양을 z0~z1 깊이로 압출 */
function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 두 점 사이 속 빈 원기둥 */
function cylBetween(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 20, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.clone().normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

function pipeMat(): THREE.MeshStandardMaterial {
  // 청회색 — 구리빛은 크림 바탕에서 분홍으로 비쳐 바늘·굽은 관과 헷갈린다
  const m = paint(0x4f7696);
  m.transparent = true;
  m.opacity = 0.62;
  m.depthWrite = false;
  return m;
}

/** 링크: 양 끝 고리(반지름 0.027) + 막대(반폭 0.016) + 핀 구멍 */
function linkShape(len: number, holeA: number, holeB: number): THREE.Shape {
  const rr = 0.027;
  const w = 0.016;
  const b = Math.asin(w / rr);
  const s = new THREE.Shape();
  s.moveTo(len + rr * Math.cos(-b), -w);
  s.absarc(len, 0, rr, -b, b, false);
  s.lineTo(rr * Math.cos(Math.PI - b), w);
  s.absarc(0, 0, rr, Math.PI - b, Math.PI + b, false);
  s.closePath();
  s.holes.push(circlePath(0, 0, holeA), circlePath(len, 0, holeB));
  return s;
}

function arc(c: V2, r: number, a0: number, a1: number, n: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
  return out;
}

/** 벌어짐 화살표 — 원점 = 꼬리, +x 로 뻗음. len 은 원뿔 포함 전체 길이 */
function spreadArrow(name: string): { g: THREE.Group; set: (len: number) => void } {
  const g = new THREE.Group();
  g.name = name;
  const mat = glow(0xff5a3c, 0.8);
  const shaftGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 12);
  shaftGeo.rotateZ(-Math.PI / 2);
  shaftGeo.translate(0.5, 0, 0);
  const shaft = mesh(shaftGeo, mat);
  const coneGeo = new THREE.ConeGeometry(0.028, 0.06, 16);
  coneGeo.rotateZ(-Math.PI / 2);
  const cone = mesh(coneGeo, mat);
  g.add(shaft, cone);
  setMM(g, { kind: 'arrow' });
  const set = (len: number): void => {
    const sl = Math.max(0.001, len - 0.06);
    shaft.scale.set(sl, 1, 1);
    cone.position.set(sl + 0.03, 0, 0);
  };
  return { g, set };
}

export default function buildM499(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [OX, OY] = K499.O;
  const [NX, NY] = K499.N;
  const [SX, SY] = K499.S;

  // ── 통: 테 · 뒷판 · 뒤판 볼트 ──
  const ringGeo = lathe(tubeProfile(1.05, 1.22, -0.25, 0.1, 0.02), 96);
  ringGeo.rotateX(Math.PI / 2);
  const caseRing = mesh(ringGeo, brass({ roughness: 0.4 }));
  caseRing.name = 'caseRing';
  caseRing.position.set(OX, OY, 0);
  const caseBack = mesh(cylZ(1.06, -0.25, -0.22, OX, OY, 96), paint(0xf1e6c8));
  caseBack.name = 'caseBack';
  const caseBolts = mesh(merge([cylZ(0.05, -0.305, -0.24, -0.6, 2.5, 24), cylZ(0.05, -0.305, -0.24, 0.6, 2.5, 24)]), darkSteel());
  caseBolts.name = 'caseBolts';
  g.add(caseRing, caseBack, caseBolts);

  // ── 아래 이음: 목 · 너트 · 홈 띠 · 아래 관 ──
  const neck = mesh(cylY(0.12, 0.64, 0.83, 0, -0.05), brass());
  neck.name = 'neck';
  const unionNut = mesh(cylY(0.19, 0.44, 0.655, 0, -0.05, 48), paint(0x4a525e));
  unionNut.name = 'unionNut';
  const unionBand = mesh(cylY(0.192, 0.545, 0.553, 0, -0.05, 48), paint(0x20252c));
  unionBand.name = 'unionBand';
  const inletPipe = mesh(cylY(0.07, 0.18, 0.45, 0, -0.05, 32, true), pipeMat());
  inletPipe.name = 'inletPipe';
  inletPipe.castShadow = false;
  g.add(neck, unionNut, unionBand, inletPipe);

  // ── 공급관(보충): 아래 관 → 토막 C ──
  const fp: THREE.Vector3[] = [v3(0, 0.92, -0.17), v3(0, 0.985, -0.17), v3(0.14, 1.1, -0.17), v3(0.1, 2.95, -0.17)];
  const feedGeos: THREE.BufferGeometry[] = [];
  for (let i = 1; i < fp.length; i++) feedGeos.push(cylBetween(fp[i - 1]!, fp[i]!, 0.03));
  for (const i of [1, 2]) {
    const s = new THREE.SphereGeometry(0.031, 16, 12);
    s.translate(fp[i]!.x, fp[i]!.y, fp[i]!.z);
    feedGeos.push(s);
  }
  const feedPipe = mesh(merge(feedGeos), pipeMat());
  feedPipe.name = 'feedPipe';
  feedPipe.castShadow = false;
  g.add(feedPipe);

  // ── 토막 C ──
  const blockC = mesh(boxGeo(-0.15, 0.15, 2.87, 3.08, -0.225, 0.02), paint(0x2e3a48));
  blockC.name = 'blockC';
  const blockBolts = mesh(merge([cylZ(0.025, 0.015, 0.035, -0.1, 2.96, 20), cylZ(0.025, 0.015, 0.035, 0.1, 2.96, 20)]), steel());
  blockBolts.name = 'blockBolts';
  g.add(blockC, blockBolts);

  // ── 굽은 관 B 두 반(매번 다시 만듦) · 속 홈 ──
  const tubeMat = paint(0xd9772e);
  const grooveMat = paint(0x3a1f10);
  const tubeL = mesh(new THREE.BufferGeometry(), tubeMat);
  tubeL.name = 'tubeL';
  const tubeR = mesh(new THREE.BufferGeometry(), tubeMat);
  tubeR.name = 'tubeR';
  const grooveL = mesh(new THREE.BufferGeometry(), grooveMat);
  grooveL.name = 'grooveL';
  const grooveR = mesh(new THREE.BufferGeometry(), grooveMat);
  grooveR.name = 'grooveR';
  g.add(tubeL, tubeR, grooveL, grooveR);
  const rebuild = (m: THREE.Mesh, e: number, side: 1 | -1, halfW: number, sEnd: number, z0: number, z1: number): void => {
    const old = m.geometry;
    m.geometry = zExt(shapeFrom(tubeShape499(e, side, halfW, sEnd)), z0, z1);
    old.dispose();
  };

  // ── 끝 마개 · 끝 핀 ──
  const capMat = paint(0x2e3a48);
  const capBoxGeo = merge([boxGeo(-0.08, -0.03, -0.065, 0.065, -0.105, -0.01), zExt(ledgeShape(), -0.06, -0.012)]);
  function ledgeShape(): THREE.Shape {
    // 귀: 스타디움 (−0.05,0) ~ (0,0), 반폭 0.034
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.034, -Math.PI / 2, Math.PI / 2, false);
    s.absarc(-0.05, 0, 0.034, Math.PI / 2, Math.PI * 1.5, false);
    s.closePath();
    return s;
  }
  const makeCap = (name: string, pinName: string): { cap: THREE.Group; pin: THREE.Group } => {
    const cap = new THREE.Group();
    cap.name = name;
    const body = mesh(capBoxGeo, capMat);
    body.name = `${name}Body`;
    cap.add(body);
    const pin = new THREE.Group();
    pin.name = pinName;
    pin.position.set(0, 0, 0.066);
    pin.add(mesh(cylZ(0.016, -0.086, 0.02, 0, 0, 20), steel()));
    cap.add(pin);
    return { cap, pin };
  };
  const { cap: capL } = makeCap('capL', 'pinE1');
  const { cap: capR } = makeCap('capR', 'pinE2');
  g.add(capL, capR);

  // ── 부채꼴(그룹) ──
  const sector = new THREE.Group();
  sector.name = 'sector';
  sector.position.set(SX, SY, 0);
  const sShape = shapeFrom(sector499());
  sShape.holes.push(circlePath(0, 0, 0.0215));
  const sectorBody = mesh(extrude(sShape, 0.05), brass());
  sectorBody.name = 'sectorBody';
  sectorBody.position.z = 0.025;
  setMM(sectorBody, { kind: 'gear', fn: 'sector499', teeth: 30, module: 0.012, rp: 0.18, ra: 0.192, rf: 0.165, width: 0.05, axis: 'z' });
  sector.add(sectorBody);
  for (const [nm, y] of [
    ['pinP1', 0.1],
    ['pinP2', -0.1]
  ] as const) {
    const p = new THREE.Group();
    p.name = nm;
    p.position.set(0, y, 0.066);
    p.add(mesh(cylZ(0.014, -0.021, 0.02, 0, 0, 16), steel()));
    sector.add(p);
  }
  g.add(sector);

  // 부채꼴 축 · 뒤 받침 통(고정)
  const sectorPin = mesh(merge([cylZ(0.02, -0.225, 0.062, SX, SY, 24), cylZ(0.032, 0.0515, 0.064, SX, SY, 24)]), steel());
  sectorPin.name = 'sectorPin';
  const sectorBoss = mesh(cylZ(0.05, -0.225, -0.004, SX, SY, 24), darkSteel());
  sectorBoss.name = 'sectorBoss';
  g.add(sectorPin, sectorBoss);

  // ── 바늘 축 묶음 ──
  const spindle = new THREE.Group();
  spindle.name = 'spindle';
  spindle.position.set(NX, NY, 0);
  const spindleRod = mesh(cylZ(0.0235, -0.215, 0.125, 0, 0, 20), steel());
  spindleRod.name = 'spindleRod';
  const pinion = spurGear(12, 0.012, { width: 0.05, spokes: 0, driver: true });
  pinion.name = 'pinion';
  pinion.position.z = 0.025;
  pinion.rotation.z = K499.PIN0;
  const pointerPts: V2[] = [
    [0.03, -0.02],
    [0.98, -0.01],
    [1.0, -0.032],
    [1.13, 0],
    [1.0, 0.032],
    [0.98, 0.01],
    [0.03, 0.02]
  ];
  const pointer = mesh(extrude(shapeFrom(pointerPts), 0.015), paint(0xc62218));
  pointer.name = 'pointer';
  pointer.position.z = 0.1075;
  pointer.rotation.z = K499.PIN0;
  const pointerHub = mesh(cylZ(0.05, 0.092, 0.12, 0, 0, 32), paint(0x7c1510));
  pointerHub.name = 'pointerHub';
  spindle.add(spindleRod, pinion, pointer, pointerHub);
  g.add(spindle);
  const bearingGeo = lathe(tubeProfile(0.025, 0.055, -0.225, -0.004), 32);
  bearingGeo.rotateX(Math.PI / 2);
  const spindleBoss = mesh(bearingGeo, darkSteel());
  spindleBoss.name = 'spindleBoss';
  spindleBoss.position.set(NX, NY, 0);
  g.add(spindleBoss);

  // ── 링크 둘 ──
  const makeLink = (name: string, len: number, hA: number, hB: number, color: number): THREE.Group => {
    const lg = new THREE.Group();
    lg.name = name;
    const body = mesh(zExt(linkShape(len, hA, hB), 0.056, 0.076), paint(color));
    body.name = `${name}Body`;
    lg.add(body);
    const a = new THREE.Object3D();
    a.name = `${name}a`;
    a.position.set(0, 0, 0.066);
    const b = new THREE.Object3D();
    b.name = `${name}b`;
    b.position.set(len, 0, 0.066);
    lg.add(a, b);
    return lg;
  };
  const linkL = makeLink('linkL', K499.L1, 0.017, 0.015, 0x1769d2);
  const linkR = makeLink('linkR', K499.L2, 0.017, 0.015, 0x1f8a4c);
  g.add(linkL, linkR);

  // ── 눈금판 · 눈금 ──
  const dialPts: V2[] = [
    ...arc(K499.N, 1.154, 24.118, 155.882, 40),
    ...arc(K499.O, 1.07, 190.145, 168.34, 6),
    ...arc(K499.N, 1.366, 140.098, 39.902, 40),
    ...arc(K499.O, 1.07, 11.66, -10.145, 6)
  ];
  const dial = mesh(zExt(shapeFrom(dialPts), 0.05, 0.07), paint(0xffffff));
  dial.name = 'dial';
  g.add(dial);
  const markGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k <= 20; k++) {
    const r1 = k % 2 === 0 ? 1.28 : 1.23;
    const w = k % 2 === 0 ? 0.014 : 0.009;
    const b = new THREE.BoxGeometry(r1 - 1.165, w, 0.005);
    b.translate((1.165 + r1) / 2, 0, 0.0715);
    b.rotateZ((142 - 5.2 * k) * DEG);
    b.translate(NX, NY, 0);
    markGeos.push(b);
  }
  const dialMarks = mesh(merge(markGeos), paint(0x15181c));
  dialMarks.name = 'dialMarks';
  g.add(dialMarks);

  // ── 유체 점(흰 증기) ──
  const steamDots = new THREE.Group();
  steamDots.name = 'steamDots';
  setMM(steamDots, { kind: 'flow' });
  const dotGeo = new THREE.SphereGeometry(0.016, 12, 10);
  const dotMat = glow(0xffffff, 0.7);
  dotMat.transparent = true; // 반투명 관보다 나중에 그려 점이 관 색에 묻히지 않게(깊이 비교는 그대로)
  const dotL: THREE.Mesh[] = [];
  const dotR: THREE.Mesh[] = [];
  for (let side = 0; side < 2; side++) {
    for (let n = 0; n < NDOT499; n++) {
      const m = mesh(dotGeo, dotMat);
      m.name = 'steamDot';
      m.renderOrder = 3;
      m.castShadow = false;
      setMM(m, { kind: 'flow' });
      steamDots.add(m);
      (side === 0 ? dotL : dotR).push(m);
    }
  }
  g.add(steamDots);

  // ── 벌어짐 화살표 ──
  const spreadL = spreadArrow('spreadL');
  const spreadR = spreadArrow('spreadR');
  spreadL.g.rotation.z = Math.PI;
  g.add(spreadL.g, spreadR.g);

  // ── 이름표 아홉(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('B 굽은 관', v3(1.9, 1.68, 0.3)), 'tubeR'),
    leaderTo(tag('C 고정 토막', v3(1.45, 3.12, 0.3)), 'blockC'),
    leaderTo(tag('부채꼴 기어', v3(-1.45, 0.4, 0.3)), 'sector'),
    leaderTo(tag('작은 기어', v3(-1.85, 1.25, 0.3)), 'pinion'),
    leaderTo(tag('바늘', v3(-1.8, 2.15, 0.3)), 'pointer'),
    leaderTo(tag('눈금판', v3(-1.5, 2.95, 0.3)), 'dial'),
    leaderTo(tag('왼쪽 링크', v3(-1.6, 0.82, 0.3)), 'linkL'),
    leaderTo(tag('오른쪽 링크', v3(1.65, 1.0, 0.3)), 'linkR'),
    leaderTo(tag('압력이 들어오는 관', v3(1.4, 0.42, 0.3)), 'unionNut')
  );

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  let s: State499 = state499(0);
  let lastE1 = NaN;
  let lastE2 = NaN;
  const place = (arr: THREE.Mesh[], ds: { pos: [number, number, number]; visible: boolean }[]): void => {
    for (let i = 0; i < arr.length; i++) {
      const d = ds[i]!;
      const m = arr[i]!;
      m.visible = d.visible;
      if (d.visible) m.position.set(d.pos[0], d.pos[1], d.pos[2]);
    }
  };
  const apply = (): void => {
    s = state499(t);
    if (s.e1 !== lastE1) {
      lastE1 = s.e1;
      rebuild(tubeL, s.e1, -1, 0.06, LH499, -0.1, -0.02);
      rebuild(grooveL, s.e1, -1, 0.034, LH499 - 0.05, -0.024, -0.016);
    }
    if (s.e2 !== lastE2) {
      lastE2 = s.e2;
      rebuild(tubeR, s.e2, 1, 0.06, LH499, -0.1, -0.02);
      rebuild(grooveR, s.e2, 1, 0.034, LH499 - 0.05, -0.024, -0.016);
    }
    // 마개·핀
    capL.position.set(s.E1[0], s.E1[1], 0);
    capL.rotation.z = Math.PI + s.phi1;
    capR.position.set(s.E2[0], s.E2[1], 0);
    capR.rotation.z = -s.phi2;
    // 부채꼴 · 바늘 축
    sector.rotation.z = s.sigma;
    spindle.rotation.z = s.psi;
    // 링크
    linkL.position.set(s.E1[0], s.E1[1], 0);
    linkL.rotation.z = Math.atan2(s.P1[1] - s.E1[1], s.P1[0] - s.E1[0]);
    linkR.position.set(s.E2[0], s.E2[1], 0);
    linkR.rotation.z = Math.atan2(s.P2[1] - s.E2[1], s.P2[0] - s.E2[0]);
    // 유체 점
    place(dotL, dots499(s.Q, s.e1, -1));
    place(dotR, dots499(s.Q, s.e2, 1));
    // 벌어짐 화살표
    const show = s.Q >= 0.02;
    spreadL.g.visible = show;
    spreadR.g.visible = show;
    if (show) {
      const len = 0.05 + 0.15 * s.Q;
      spreadL.set(len);
      spreadR.set(len);
      spreadL.g.position.set(s.E1[0] - 0.06, s.E1[1] - 0.1, 0.12);
      spreadR.g.position.set(s.E2[0] + 0.06, s.E2[1] - 0.1, 0.12);
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [0.0, 1.8, 6.0], target: [0.0, 1.72, 0] },
    notes: () => {
      const turn = s.sigma / DEG - K499.SIG0 / DEG;
      return [
        { label: '넣은 압력', value: (10 * s.Q).toFixed(1) + ' 기압' },
        { label: '바늘이 가리키는 압력', value: ((142 - s.pointerDeg) / 10.4).toFixed(1) + ' 기압' },
        { label: '부채꼴이 돈 각', value: turn.toFixed(1) + '°' },
        { label: '바늘이 돈 각', value: (2.5 * turn).toFixed(1) + '° (부채꼴의 2.5 배)' },
        { label: '메모', value: '압력이 오르면 굽은 관이 펴지며 두 끝이 벌어진다. 왼쪽 끝은 부채꼴 핀의 위를, 오른쪽 끝은 아래를 당겨 같은 쪽으로 함께 돌린다' },
        { label: '메모', value: '관이 펴지는 양은 알아보기 쉽게 크게 그렸다. 눈금 하나는 0.5 기압으로 정했다(원문에는 숫자가 없음)' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
