// 001 로봇 청소기 — 운전대 없이 두 바퀴의 빠르기 차이로 방향을 바꾸고, 먼지는 옆 솔 → 가운데 솔 → 먼지통으로, 공기는 필터와 팬을 지나 밖으로 나간다.
// 설계표 docs/modern100-sheets/001.md · 식은 kit/k001.ts, 모양 도우미는 kit/k001b.ts.
// 로봇 로컬: +x 앞, +y 위, +z 오른쪽. 자동 시나리오·솔·팬·먼지·공기는 모두 시각 t 만의 식, 조작 상태(2단계)만 update 에서 쌓아 간다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, rubber, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, pathFrom, roundedRect, shapeFrom, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k001';
import {
  DEG,
  boxGeo,
  boxMesh,
  cylGeo,
  cylMesh,
  heapGeo,
  helixFin,
  named,
  permuteXYZtoZXY,
  plateOf,
  pleatGeo,
  rboxGeo,
  rboxMesh,
  ringGeo,
  splitZ,
  tireGeo
} from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const Y0 = 0.2; // 로봇 y 0 = 방 바닥 윗면(세계 0.20)
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const CUT = 0xf2c79b;
const HUB_L = BLUE;
const HUB_R = ORANGE;

/** 보이는 것을 옅게(유리처럼) */
function setGhost(m: THREE.Material, on: boolean, opacity = 0.14): void {
  if (m.transparent !== on) m.needsUpdate = true; // 불투명 ↔ 투명은 셰이더를 다시 짜야 알파가 먹는다
  m.transparent = on;
  m.opacity = on ? opacity : 1;
  m.depthWrite = !on;
}

function ghostMat(color: number, opacity: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0, transparent: true, opacity, depthWrite: false });
}

function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.9, metalness: 0, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  return m;
}

const mod = (a: number, b: number): number => ((a % b) + b) % b;

export default function buildD001(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(4.6, 4.2);
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matPlate = plastic(0xb9c2cb);
  const matShell = plastic(0xf4f6f8);
  const matCover = plastic(0xf4f6f8, { grain: false });
  const matRim = plastic(0xc9d3db);
  const matVent = plastic(0x37414b);
  const matBumper = plastic(0x3a424b);
  const matGuide = plastic(0x6fb1e6);
  const matCap = paint(CUT, { roughness: 0.6 });

  // ───────────── 월드: 방 바닥 · 줄눈 · 벽 ─────────────
  const world = new THREE.Group();
  world.name = 'world';
  g.add(world);
  const floorMat = paint(0x7f9cae, { roughness: 0.8, metalness: 0 });
  floorMat.clearcoat = 0.2; // 번쩍임이 크게 번지지 않게
  floorMat.clearcoatRoughness = 0.6;
  world.add(rboxMesh(-2.2, 2.2, 0.178, 0.2, -1.9, 1.9, 0.04, floorMat, 'roomFloor', 0.004));

  const lineMat = paint(0xa2bccb, { roughness: 0.8, metalness: 0 });
  lineMat.clearcoat = 0.1;
  lineMat.clearcoatRoughness = 0.7;
  const zLines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.003, 3.76), lineMat, K.LINE_N);
  zLines.name = 'floorLinesZ';
  zLines.castShadow = false;
  zLines.frustumCulled = false;
  world.add(zLines);
  {
    const xs: THREE.BufferGeometry[] = [];
    for (let k = -3; k <= 3; k++) xs.push(boxGeo(-2.18, 2.18, 0.1985, 0.2012, k * 0.5 - 0.006, k * 0.5 + 0.006));
    const m = mesh(merge(xs), lineMat);
    m.name = 'floorLinesX';
    m.castShadow = false;
    world.add(m);
  }
  const wall = new THREE.Group();
  wall.name = 'wall';
  wall.add(boxMesh(2.08, 2.16, 0.258, 0.62, -1.9, 1.9, paint(0xf2ead8, { roughness: 0.8, metalness: 0 }), 'wallBody'));
  wall.add(boxMesh(2.079, 2.165, 0.198, 0.26, -1.9, 1.9, paint(0x9a7448, { roughness: 0.7, metalness: 0 }), 'wallBase'));
  world.add(wall);

  // 지나온 길(옅은 하늘색 띠, 최근 5초) — 미리 만든 버퍼를 고쳐 쓴다
  const TN = 100;
  interface Ribbon {
    mesh: THREE.Mesh;
    geo: THREE.BufferGeometry;
    pos: Float32Array;
    hw: number;
  }
  const makeRibbon = (name: string, rgb: [number, number, number], hw: number, order: number): Ribbon => {
    const pos = new Float32Array(TN * 2 * 3);
    const col = new Float32Array(TN * 2 * 4);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const idx: number[] = [];
    for (let k = 0; k < TN - 1; k++) idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
    geo.setIndex(idx);
    for (let k = 0; k < TN; k++) {
      const a = 0.95 * Math.pow(1 - k / (TN - 1), 1.1);
      for (let s = 0; s < 2; s++) col.set([rgb[0], rgb[1], rgb[2], a], (2 * k + s) * 4);
    }
    const mesh3 = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false })
    );
    mesh3.name = name;
    mesh3.frustumCulled = false;
    mesh3.renderOrder = order;
    setMM(mesh3, { kind: 'flow' });
    world.add(mesh3);
    return { mesh: mesh3, geo, pos, hw };
  };
  // 0 단계: 가운데 띠 하나. 2 단계: 바퀴 두 개의 자국(왼쪽 파랑, 오른쪽 주황)
  const ribC = makeRibbon('trail', [0.8, 0.95, 1.0], 0.055, 1);
  const ribL = makeRibbon('trailWheelL', [0.01, 0.14, 0.75], 0.026, 2);
  const ribR = makeRibbon('trailWheelR', [0.9, 0.22, 0.01], 0.026, 2);
  // 제자리에서 돌 때의 자국은 몸통 밑에 생기므로 바닥판 너머로 비쳐 보이게 한다
  for (const r of [ribL, ribR]) (r.mesh.material as THREE.Material).depthTest = false;
  let trailHist: number[] = []; // 조작 중 최근 자리(최신 먼저) — x, z, θ 셋씩
  let trailAcc = 0;

  // 0 단계 바닥 먼지 70
  const fdust = K.floorDust();
  const fdustLz = fdust.map((d) => K.worldToLocal(K.autoPose(d.tau), d.x, d.z).lz);
  const dustGeoShared = new THREE.DodecahedronGeometry(1, 0);
  const floorDustMesh = new THREE.InstancedMesh(dustGeoShared, plastic(0x4a2a14, { grain: false }), fdust.length);
  floorDustMesh.name = 'floorDust';
  floorDustMesh.castShadow = false;
  floorDustMesh.frustumCulled = false;
  setMM(floorDustMesh, { kind: 'flow' });
  world.add(floorDustMesh);

  // ───────────── 로봇 ─────────────
  const robot = new THREE.Group();
  robot.name = 'robot';
  g.add(robot);
  const near = new THREE.Group();
  near.name = 'nearHalf';
  const far = new THREE.Group();
  far.name = 'farHalf';
  robot.add(near, far);
  const outerN = new THREE.Group();
  const outerF = new THREE.Group();
  const innerN = new THREE.Group();
  const innerF = new THREE.Group();
  near.add(outerN, innerN);
  far.add(outerF, innerF);
  const center = new THREE.Group(); // 한가운데에 걸친 것(받침 바퀴)
  const centerInner = new THREE.Group(); // 한가운데 속 부품(팬·가운데 솔)
  robot.add(center, centerInner);
  const caps = new THREE.Group(); // 잘린 면(3단계)
  caps.name = 'cutCaps';
  far.add(caps);

  /**
   * 한가운데(z = 0)에 걸친 부품: 온전한 메시(…W, 0·1·2단계)와 z = 0 으로 자른 먼 쪽 반(…F, 3단계)을 둘 다 만든다.
   * 3단계는 가까운 쪽(near 묶음)이 통째로 숨으므로 가까운 쪽 반은 만들지 않는다 — 평소 한 부품이 한 번만 그려진다.
   */
  const wholes: THREE.Mesh[] = [];
  const farHalves: THREE.Mesh[] = [];
  const addHalves = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, pn: THREE.Object3D, pf: THREE.Object3D, shadow = true): void => {
    const s = splitZ(geo);
    s.near?.dispose();
    const w = named(mesh(geo, mat), `${name}W`);
    w.castShadow = shadow;
    pn.add(w);
    wholes.push(w);
    if (s.far) {
      const f = named(mesh(s.far, mat), `${name}F`);
      f.castShadow = shadow;
      f.visible = false;
      pf.add(f);
      farHalves.push(f);
    }
  };
  const cap = (x0: number, x1: number, y0: number, y1: number): void => {
    const m = boxMesh(x0, x1, y0, y1, 0, 0.004, matCap, 'cutCap');
    m.castShadow = false;
    caps.add(m);
  };

  // ── 바닥판 ──
  let slotFill: THREE.Mesh | null = null;
  let rimArc: THREE.Mesh | null = null;
  {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.63, 0, Math.PI * 2, false);
    for (const sg of [1, -1]) s.holes.push(pathFrom([[-0.15, sg * 0.4], [0.15, sg * 0.4], [0.15, sg * 0.5], [-0.15, sg * 0.5]]));
    s.holes.push(pathFrom([[0.015, -0.23], [0.08, -0.23], [0.08, -0.31], [0.33, -0.31], [0.33, 0.31], [0.08, 0.31], [0.08, 0.23], [0.015, 0.23]]));
    s.holes.push(circlePath(0.5, 0, 0.115));
    for (const sg of [1, -1]) s.holes.push(circlePath(0.42, sg * 0.4, 0.02));
    const geo = extrude(s, 0.03, 0.003, 72);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0.065, 0);
    addHalves(geo, matPlate, 'plate', outerN, outerF);
    // 2 단계(위에서 본 바퀴 그림)에서 솔 자리 구멍으로 바닥이 비쳐 보이지 않게 메우는 판
    const sf = extrude(shapeFrom([[0.015, -0.23], [0.08, -0.23], [0.08, -0.31], [0.33, -0.31], [0.33, 0.31], [0.08, 0.31], [0.08, 0.23], [0.015, 0.23]]), 0.012, 0, 2);
    sf.rotateX(-Math.PI / 2);
    sf.translate(0, 0.065, 0);
    slotFill = named(mesh(sf, plastic(0x3b434c)), 'slotFill');
    slotFill.castShadow = false;
    outerN.add(slotFill);
    cap(-0.63, 0.015, 0.05, 0.08);
    cap(0.33, 0.385, 0.05, 0.08);
    cap(0.615, 0.63, 0.05, 0.08);
  }

  // ── 옆벽(흰) · 뒤쪽 배기구(짙은 회색 격자) ──
  {
    outerN.add(named(mesh(ringGeo(0.61, 0.65, 0.078, 0.33, 78, 158, 0.003), matShell), 'shellRearN'));
    outerF.add(named(mesh(ringGeo(0.61, 0.65, 0.078, 0.33, 202, 282, 0.003), matShell), 'shellRearF'));
    addHalves(ringGeo(0.595, 0.62, 0.078, 0.33, -80, 80, 0.002), matShell, 'shellFront', outerN, outerF);
    const vg: THREE.BufferGeometry[] = [ringGeo(0.61, 0.65, 0.29, 0.33, 158, 202, 0.002), ringGeo(0.61, 0.65, 0.078, 0.12, 158, 202, 0.002)];
    for (let k = 0; k < 7; k++) {
      const c = 180 + (k - 3) * 6.9;
      vg.push(ringGeo(0.61, 0.65, 0.115, 0.295, c - 1.2, c + 1.2, 0.001));
    }
    addHalves(merge(vg), matVent, 'vent', outerN, outerF);
    cap(-0.65, -0.61, 0.078, 0.33);
    cap(0.595, 0.62, 0.078, 0.33);
  }

  // ── 위 덮개 + 테두리 고리 + 단추 + 앞 표시 ──
  {
    addHalves(ringGeo(0.6, 0.65, 0.33, 0.36, 0, 360, 0.004), matRim, 'coverRim', outerN, outerF);
    // 1단계: 옆벽이 남는 뒤쪽 절반(ψ 150° ~ 290°)에만 테두리 고리를 얹는다(앞쪽은 받침이 없어 숨김)
    rimArc = named(mesh(ringGeo(0.6, 0.65, 0.33, 0.36, 158, 282, 0.004), matRim), 'coverRimArc');
    rimArc.visible = false;
    center.add(rimArc);
    const disc = new THREE.CylinderGeometry(0.625, 0.625, 0.03, 96);
    disc.translate(0, 0.343, 0);
    addHalves(disc, matCover, 'coverDisc', outerN, outerF);
    const btn = new THREE.CylinderGeometry(0.06, 0.06, 0.016, 40);
    btn.translate(0, 0.366, 0);
    addHalves(btn, glow(0x4cc3ff, 0.9), 'powerButton', outerN, outerF, false);
    // 앞을 알리는 작은 화살표 무늬(앞쪽 x 0.2 ~ 0.42)
    const mk = plateOf([[0.2, -0.045], [0.34, -0.045], [0.34, -0.085], [0.45, 0], [0.34, 0.085], [0.34, 0.045], [0.2, 0.045]], 0.004);
    mk.rotateX(-Math.PI / 2);
    mk.translate(0, 0.3585, 0);
    addHalves(mk, paint(0x4cc3ff, { roughness: 0.4, metalness: 0 }), 'frontMark', outerN, outerF, false);
    cap(-0.65, 0.65, 0.329, 0.358);
    cap(-0.06, 0.06, 0.358, 0.374);
  }

  // ── 앞 범퍼(앞쪽 ±75°) — 눌리면 묶음 전체가 −x 로 ──
  const bumpN = new THREE.Group();
  const bumpF = new THREE.Group();
  const bumperCap = boxMesh(0.645, 0.67, 0.09, 0.3, 0, 0.004, matCap, 'bumperCap');
  outerN.add(bumpN);
  outerF.add(bumpF);
  {
    addHalves(ringGeo(0.645, 0.67, 0.09, 0.3, -75, 75, 0.004), matBumper, 'bumper', bumpN, bumpF);
    // 앞쪽 가운데 윗모서리의 손잡이 띠(이름표 지시선이 닿는 실제 부품 위의 자리)
    addHalves(ringGeo(0.655, 0.673, 0.296, 0.303, -8, 8, 0.001), matBumper, 'bumperRidge', bumpN, bumpF);
    // 받침(옆벽에 붙은 작은 받침 둘)과 그 위에 얹힌 범퍼 발
    for (const sg of [1, -1]) {
      const [a, b] = sg > 0 ? [61, 67] : [-67, -61];
      const guide = named(mesh(ringGeo(0.615, 0.6235, 0.12, 0.27, a, b, 0.001), matGuide), `bumperGuide${sg > 0 ? 'N' : 'F'}`);
      (sg > 0 ? outerN : outerF).add(guide);
      const foot = named(mesh(ringGeo(0.626, 0.646, 0.12, 0.27, a, b, 0.001), matBumper), `bumperFoot${sg > 0 ? 'N' : 'F'}`);
      (sg > 0 ? bumpN : bumpF).add(foot);
    }
    bumperCap.castShadow = false;
    bumpF.add(bumperCap);
  }

  // ── 구동 바퀴 둘 ──
  const wheelGroups: THREE.Group[] = [];
  const tireMats: THREE.MeshStandardMaterial[] = [];
  const TIRE_BLACK = 0x1b1d21;
  const buildWheel = (side: 1 | -1, hubColor: number): THREE.Group => {
    const w = new THREE.Group();
    w.name = side > 0 ? 'wheelR' : 'wheelL';
    w.position.set(0, 0.13, side * 0.45);
    const tire = named(mesh(tireGeo(0.07), rubber()), side > 0 ? 'tireR' : 'tireL');
    tireMats[side > 0 ? 1 : 0] = tire.material as THREE.MeshStandardMaterial;
    w.add(tire);
    const rs = new THREE.Shape();
    rs.absarc(0, 0, 0.097, 0, Math.PI * 2, false);
    rs.holes.push(circlePath(0, 0, 0.088));
    const rimG = extrude(rs, 0.058, 0, 48);
    const spokeMat = plastic(0xdfe5ea);
    // 살 여섯(바퀴통 r 0.045 ~ 림 r 0.092) — 림과 한 메시로 합친다
    const spk: THREE.BufferGeometry[] = [rimG];
    for (let k = 0; k < 6; k++) {
      const b = new THREE.BoxGeometry(0.054, 0.014, 0.016);
      b.translate(0.066, 0, 0);
      b.rotateZ(k * 60 * DEG + 10 * DEG);
      spk.push(b);
    }
    w.add(named(mesh(merge(spk), spokeMat), 'wheelSpokes'));
    w.add(named(mesh(cylGeo('z', 0.045, -0.03, 0.03, 0, 0, 32), plastic(hubColor, { grain: false })), 'wheelHub'));
    w.add(named(mesh(cylGeo('z', 0.03, side * 0.03, side * 0.041, 0, 0, 32), plastic(0xf4f6f8, { grain: false })), 'wheelCap'));
    // 노란 줄: 디딤면에서 옆면까지 이어서
    const mk: THREE.BufferGeometry[] = [];
    const a = 4.5 * DEG;
    const tread = new THREE.BoxGeometry(0.004, 0.012, 0.074);
    tread.translate(0.1295, 0, 0);
    tread.rotateZ(a);
    mk.push(tread);
    const sideStripe = new THREE.BoxGeometry(0.0305, 0.012, 0.003);
    sideStripe.translate(0.1153, 0, side * 0.0355);
    sideStripe.rotateZ(a);
    mk.push(sideStripe);
    w.add(named(mesh(merge(mk), paint(0xf6d21f, { roughness: 0.5, metalness: 0 })), 'wheelMark'));
    wheelGroups.push(w);
    return w;
  };
  const wheelL = buildWheel(-1, HUB_L);
  const wheelR = buildWheel(1, HUB_R);
  outerF.add(wheelL);
  outerN.add(wheelR);

  // ── 바퀴 모터 둘 + 허브색 띠 + 짧은 축 ──
  for (const side of [-1, 1] as const) {
    const grp = side > 0 ? outerN : outerF; // 바퀴와 같은 색의 모터는 2 단계에서도 보인다
    const z0 = side > 0 ? 0.31 : -0.405;
    const z1 = side > 0 ? 0.405 : -0.31;
    const mot = named(mesh(rboxGeo(-0.12, 0.07, 0.078, 0.23, z0, z1, 0.012, 0.003), plastic(side > 0 ? HUB_R : HUB_L, { grain: false })), side > 0 ? 'wheelMotorR' : 'wheelMotorL');
    grp.add(mot);
    const bz0 = side > 0 ? 0.392 : -0.407;
    const bz1 = side > 0 ? 0.407 : -0.392;
    // 허브와 같은 색 띠 — 모터에서 바퀴 쪽 끝에 두르고, 2 단계(바퀴만 보이는 평면도)에서도 바퀴 옆에 색이 보이게 바깥 묶음에 둔다
    (side > 0 ? outerN : outerF).add(boxMesh(-0.122, 0.072, 0.076, 0.232, bz0, bz1, plastic(0xf4f6f8), side > 0 ? 'motorBandR' : 'motorBandL'));
    const a0 = side > 0 ? 0.407 : -0.42;
    const a1 = side > 0 ? 0.42 : -0.407;
    grp.add(cylMesh('z', 0.02, a0, a1, 0, 0.13, steel(), side > 0 ? 'wheelAxleR' : 'wheelAxleL', 20));
  }

  // ── 받침 바퀴(캐스터): 피벗 (0.50, 0), 트레일 0.06 ──
  const casterFork = new THREE.Group();
  const casterWheel = new THREE.Group();
  {
    const grp = center;
    grp.add(named(new THREE.Group(), 'casterBase'));
    const barMat = plastic(0x6c7682);
    // 받침 바퀴 위를 건너는 다리: 보 하나(y 0.095 ~ 0.113)가 바퀴 윗면(0.09) 위로 지나고, 양쪽 기둥이 바닥판에 선다
    addHalves(
      merge([boxGeo(0.46, 0.54, 0.095, 0.113, -0.14, 0.14), cylGeo('y', 0.014, 0.078, 0.114, 0.5, 0.13, 16), cylGeo('y', 0.014, 0.078, 0.114, 0.5, -0.13, 16)]),
      barMat,
      'casterBar',
      outerN,
      outerF
    );
    casterFork.name = 'caster';
    casterFork.position.set(K.CASTER_X, 0, 0);
    const forkMat = plastic(0x9aa7b4);
    casterFork.add(named(mesh(cylGeo('y', 0.012, 0.064, 0.1, 0, 0, 16), steel()), 'casterStem'));
    casterFork.add(
      named(
        mesh(merge([rboxGeo(-0.075, 0.015, 0.058, 0.07, -0.034, 0.034, 0.008, 0.002), boxGeo(-0.068, -0.052, 0.03, 0.07, 0.0245, 0.0325), boxGeo(-0.068, -0.052, 0.03, 0.07, -0.0325, -0.0245)]), forkMat),
        'casterCrown'
      )
    );
    casterWheel.position.set(-K.CASTER_E, 0.045, 0);
    casterWheel.add(named(mesh(cylGeo('z', K.CASTER_R, -0.0175, 0.0175, 0, 0, 32), rubber({ grain: false })), 'casterTire'));
    casterWheel.add(named(mesh(cylGeo('z', 0.026, -0.0185, 0.0185, 0, 0, 24), plastic(0xdfe5ea, { grain: false })), 'casterHub'));
    casterWheel.add(named(mesh(cylGeo('z', 0.007, -0.0245, 0.0245, 0, 0, 12), steel()), 'casterAxle'));
    casterFork.add(casterWheel);
    grp.add(casterFork);
  }

  // ── 옆 솔 둘: 허브 + 팔 셋 + 털, 모터는 바닥판 위 ──
  const sideBrushes: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const sb = new THREE.Group();
    sb.name = side > 0 ? 'sideBrushR' : 'sideBrushL';
    sb.position.set(0.42, 0, side * 0.4);
    sb.add(named(mesh(cylGeo('y', 0.012, 0.044, 0.082, 0, 0, 12), steel()), 'sideShaft'));
    sb.add(named(mesh(cylGeo('y', 0.03, 0.028, 0.048, 0, 0, 24), plastic(0xe8edf1, { grain: false })), 'sideHub'));
    const arms: THREE.BufferGeometry[] = [];
    const tufts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const ang = k * 120 * DEG;
      const arm = new THREE.BoxGeometry(0.2, 0.012, 0.018);
      arm.translate(0.12, 0.04, 0);
      arm.rotateY(ang);
      arms.push(arm);
      for (let j = 0; j < 14; j++) {
        const r = 0.06 + (0.155 * j) / 13;
        const tip = 0.014 + (0.004 - 0.014) * (j / 13);
        for (const o of [-0.0065, 0, 0.0065]) {
          const t = new THREE.CylinderGeometry(0.0022, 0.0016, 0.034 - tip, 5);
          t.translate(r, tip + (0.034 - tip) / 2, o);
          t.rotateY(ang);
          tufts.push(t);
        }
      }
    }
    sb.add(named(mesh(merge(arms), paint(0x8fd14a, { roughness: 0.5, metalness: 0 })), 'sideArms'));
    sb.add(named(mesh(merge(tufts), paint(0xb9ea6e, { roughness: 0.7, metalness: 0 })), 'sideTufts'));
    (side > 0 ? outerN : outerF).add(sb);
    sideBrushes.push(sb);
    const mot = named(mesh(cylGeo('y', 0.05, 0.078, 0.17, 0.42, side * 0.4, 28), plastic(0x8fd14a, { grain: false })), side > 0 ? 'sideMotorR' : 'sideMotorL');
    (side > 0 ? innerN : innerF).add(mot);
  }

  // ── 가운데 솔 틀(위와 앞을 감싸는 판) + 양 끝 판 + 솔 + 모터 ──
  const BC = { x: 0.2, y: 0.1 };
  {
    const hoodShape = new THREE.Shape();
    // 윗면을 크게 터서 가운데 솔이 보이게: 앞쪽 −35° ~ 40° 만 감싼다
    hoodShape.absarc(0, 0, 0.114, -35 * DEG, 40 * DEG, false);
    hoodShape.absarc(0, 0, 0.106, 40 * DEG, -35 * DEG, true);
    hoodShape.closePath();
    const hg = extrude(hoodShape, 0.588, 0.001, 40);
    hg.translate(BC.x, BC.y, 0);
    addHalves(hg, ghostMat(0xa9bccd, 0.26), 'hood', innerN, innerF, false);
    // 양 끝 판: 솔 틀 단면(코드 아래가 열림)
    const cap0 = -35;
    const pts: V2[] = [];
    for (let a = cap0; a <= 215; a += 5) pts.push([BC.x + 0.114 * Math.cos(a * DEG), BC.y + 0.114 * Math.sin(a * DEG)]);
    const endMat = plastic(0xcfd6dd);
    const ends: THREE.BufferGeometry[] = [];
    for (const sg of [1, -1]) {
      const e = extrude(shapeFrom(pts), 0.02, 0, 2);
      e.translate(0, 0, sg * 0.302);
      ends.push(e);
    }
    addHalves(merge(ends), endMat, 'brushEnd', innerN, innerF);
    // 가운데 솔 모터(왼쪽)와 그 축
    innerF.add(named(mesh(rboxGeo(0.14, 0.27, 0.078, 0.2, -0.4, -0.34, 0.012, 0.003), plastic(0x9aa6b2)), 'brushMotor'));
    innerF.add(named(mesh(cylGeo('z', 0.015, -0.342, -0.31, BC.x, BC.y, 16), steel()), 'brushMotorShaft'));
  }
  const mainBrush = new THREE.Group();
  mainBrush.name = 'mainBrush';
  mainBrush.position.set(BC.x, BC.y, 0);
  const mainBrushN = new THREE.Group();
  mainBrushN.name = 'mainBrushN';
  const mainBrushF = new THREE.Group();
  mainBrushF.name = 'mainBrushF';
  mainBrush.add(mainBrushN, mainBrushF);
  centerInner.add(mainBrush);
  {
    const core = plastic(0xd8432f, { grain: false });
    const yel = paint(0xf2b619, { roughness: 0.6, metalness: 0 });
    const blk = plastic(0x23262b, { grain: false });
    yel.side = THREE.DoubleSide;
    blk.side = THREE.DoubleSide;
    const make = (z0: number, z1: number, grp: THREE.Group): void => {
      const c0 = z1 > 0 ? 0 : -0.289;
      const c1 = z1 > 0 ? 0.289 : 0;
      grp.add(named(mesh(cylGeo('z', 0.045, c0, c1, 0, 0, 40), core), 'brushCore'));
      const y: THREE.BufferGeometry[] = [];
      const b: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 16; k++) (k % 2 === 0 ? y : b).push(helixFin(0.042, 0.098, 0.0028, z0, z1, k * 22.5 * DEG + 10 * DEG, 2.2, 0.285, 8));
      grp.add(named(mesh(merge(y), yel), 'brushFinsY'), named(mesh(merge(b), blk), 'brushFinsB'));
    };
    make(0, 0.285, mainBrushN);
    make(-0.285, 0, mainBrushF);
    const axle = steel();
    mainBrushN.add(named(mesh(cylGeo('z', 0.015, 0.285, 0.294, 0, 0, 16), axle), 'brushAxleR'));
    mainBrushF.add(named(mesh(cylGeo('z', 0.015, -0.294, -0.285, 0, 0, 16), axle), 'brushAxleL'));
  }

  // ── 비탈과 통로(비탈 바닥판 · 옆판 · 지붕) ──
  {
    const A: V2[] = [[0.08, 0.012], [-0.02, 0.15], [-0.122, 0.16]];
    const floorPoly: V2[] = [...A, [-0.122, 0.15], [-0.02, 0.14], [0.08, 0.002]];
    addHalves(extrude(shapeFrom(floorPoly), 0.443, 0, 2), plastic(0xe0aa55), 'rampFloor', innerN, innerF);
    const wallPoly: V2[] = [[0.082, 0.002], [0.101, 0.157], [-0.122, 0.262], [-0.122, 0.078], [0.025, 0.078]];
    const wm = ghostMat(0xa9d4ee, 0.3);
    const walls: THREE.BufferGeometry[] = [];
    for (const sg of [1, -1]) {
      const e = extrude(shapeFrom(wallPoly), 0.014, 0, 2);
      e.translate(0, 0, sg * 0.227);
      walls.push(e);
    }
    addHalves(merge(walls), wm, 'ductWall', innerN, innerF, false);
    const roofPoly: V2[] = [[0.101, 0.155], [-0.122, 0.26], [-0.122, 0.27], [0.101, 0.165]];
    addHalves(extrude(shapeFrom(roofPoly), 0.464, 0, 2), wm, 'ductRoof', innerN, innerF, false);
  }

  // ── 먼지통(하늘빛 유리 + 파란 테두리) · 쌓인 먼지 · 필터 ──
  const pileMat = plastic(0x7a4a2a, { grain: false });
  pileMat.side = THREE.DoubleSide;
  const pileN = named(mesh(heapGeo('near'), pileMat), 'dustPileN');
  const pileF = named(mesh(heapGeo('far'), pileMat), 'dustPileF');
  pileN.position.y = pileF.position.y = K.BIN.floorTop + 0.0005;
  pileN.castShadow = pileF.castShadow = false;
  innerN.add(pileN);
  innerF.add(pileF);
  {
    const glassMat = clearGlass(0x9fd4f2, 0.2);
    const glassGeos: THREE.BufferGeometry[] = [
      boxGeo(-0.42, -0.12, 0.078, 0.092, -0.24, 0.24),
      boxGeo(-0.42, -0.12, 0.3055, 0.3185, -0.2385, 0.2385),
      boxGeo(-0.42, -0.12, 0.092, 0.3055, -0.2385, -0.228),
      boxGeo(-0.42, -0.12, 0.092, 0.3055, 0.228, 0.2385),
      boxGeo(-0.132, -0.1215, 0.092, 0.152, -0.228, 0.228),
      boxGeo(-0.132, -0.1215, 0.268, 0.3055, -0.228, 0.228)
    ];
    const r1 = addHalves(merge(glassGeos), glassMat, 'binGlass', innerN, innerF, false);
    void r1;
    const fb: THREE.BufferGeometry[] = [];
    const sill: THREE.BufferGeometry[] = []; // 바닥 테두리(이름표 지시선이 닿는, 위에서 또렷이 보이는 면)
    for (const sg of [-1, 1]) {
      const za = sg > 0 ? 0.224 : -0.24;
      const zb = sg > 0 ? 0.24 : -0.224;
      sill.push(boxGeo(-0.42, -0.12, 0.078, 0.094, za, zb));
      fb.push(boxGeo(-0.42, -0.12, 0.304, 0.32, za, zb));
      for (const [xa, xb] of [[-0.42, -0.404], [-0.136, -0.12]] as [number, number][]) fb.push(boxGeo(xa, xb, 0.094, 0.304, za, zb));
    }
    for (const [xa, xb] of [[-0.42, -0.404], [-0.136, -0.12]] as [number, number][]) {
      sill.push(boxGeo(xa, xb, 0.078, 0.094, -0.24, 0.24));
      fb.push(boxGeo(xa, xb, 0.304, 0.32, -0.24, 0.24));
    }
    fb.push(boxGeo(-0.136, -0.12, 0.152, 0.162, -0.224, 0.224), boxGeo(-0.136, -0.12, 0.258, 0.268, -0.224, 0.224));
    const binBlue = plastic(0x2468c9);
    addHalves(merge(fb), binBlue, 'binFrame', innerN, innerF);
    addHalves(merge(sill), binBlue, 'binSill', innerN, innerF);

    // 필터(초록 테 + 흰 주름 판): 먼지통 뒤를 빈틈없이 막는다
    const ff: THREE.BufferGeometry[] = [boxGeo(-0.455, -0.42, 0.3, 0.32, -0.24, 0.24), boxGeo(-0.455, -0.42, 0.1, 0.3, -0.24, -0.222), boxGeo(-0.455, -0.42, 0.1, 0.3, 0.222, 0.24)];
    const filtGreen = plastic(0x2fae5a);
    addHalves(merge(ff), filtGreen, 'filterFrame', innerN, innerF);
    addHalves(boxGeo(-0.455, -0.42, 0.078, 0.1, -0.24, 0.24), filtGreen, 'filterSill', innerN, innerF);
    const pm = plastic(0xf5f5ee);
    addHalves(pleatGeo(-0.4225, -0.4505, 0.098, 0.302, -0.224, 0.028, 16), pm, 'pleat', innerN, innerF);

    // 필터 뒤 작은 방(공기가 모이는 곳)과 팬 통 앞판(흡입구 r 0.045)
    const pg = plastic(0x56606b);
    const pl: THREE.BufferGeometry[] = [boxGeo(-0.472, -0.455, 0.316, 0.326, -0.252, 0.252), boxGeo(-0.472, -0.455, 0.078, 0.09, -0.252, 0.252), boxGeo(-0.472, -0.455, 0.09, 0.316, -0.252, -0.24), boxGeo(-0.472, -0.455, 0.09, 0.316, 0.24, 0.252)];
    addHalves(merge(pl), pg, 'plenum', innerN, innerF);
    const fpShape = roundedRect(0.078, -0.252, 0.326, 0.252, 0.02);
    fpShape.holes.push(circlePath(K.FAN.y, 0, K.FAN.rIn));
    const fpg = extrude(fpShape, 0.012, 0, 32);
    permuteXYZtoZXY(fpg);
    fpg.translate(-0.478, 0, 0);
    addHalves(fpg, plastic(0x7b8896), 'fanPlate', innerN, innerF);
    // 팬 통 벽(옅은 유리색 — 속의 날개와 공기가 보이게)
    const hs = new THREE.Shape();
    hs.absarc(K.FAN.y, 0, 0.118, 0, Math.PI * 2, false);
    hs.holes.push(circlePath(K.FAN.y, 0, 0.108));
    const hg = extrude(hs, 0.076, 0, 48);
    permuteXYZtoZXY(hg);
    hg.translate(-0.522, 0, 0);
    addHalves(hg, ghostMat(0xb4c3d2, 0.34), 'fanHousing', innerN, innerF, false);
    // 모터 받침 셋
    const struts: THREE.BufferGeometry[] = [];
    for (const ph of [90, 210, 330]) {
      const s = new THREE.BoxGeometry(0.012, 0.062, 0.012);
      s.translate(0, 0.079, 0);
      s.rotateX(ph * DEG); // +y 에서 +z 쪽으로 ph 도
      s.translate(-0.558, K.FAN.y, 0);
      struts.push(s);
    }
    addHalves(merge(struts), plastic(0x56606b), 'fanStrut', innerN, innerF);
  }

  // ── 팬(원심, 축 x) · 팬 모터 ──
  const fan = new THREE.Group();
  fan.name = 'fan';
  fan.position.set(K.FAN.x, K.FAN.y, 0);
  centerInner.add(fan);
  {
    const lilac = plastic(0xc9b8f0);
    const back = new THREE.CylinderGeometry(0.098, 0.098, 0.004, 48);
    back.rotateZ(-Math.PI / 2);
    back.translate(-0.0225, 0, 0);
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 0.098, 0, Math.PI * 2, false);
    sh.holes.push(circlePath(0, 0, 0.045));
    const shg = extrude(sh, 0.004, 0, 48);
    permuteXYZtoZXY(shg);
    shg.translate(0.0225, 0, 0);
    fan.add(named(mesh(merge([back, shg]), lilac), 'fanDiscs'));
    fan.add(named(mesh(cylGeo('x', 0.022, -0.0245, 0.0205, 0, 0, 24), plastic(0x5a3aa8, { grain: false })), 'fanHub'));
    const bl: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 9; k++) {
      const a0 = (k / 9) * Math.PI * 2;
      const L: V2[] = [];
      const R: V2[] = [];
      const n = 8;
      for (let i = 0; i <= n; i++) {
        const s = i / n;
        const r = 0.04 + 0.056 * s;
        const a = a0 - 1.1 * s;
        const nx = -Math.sin(a);
        const ny = Math.cos(a);
        L.push([r * Math.cos(a) + nx * 0.003, r * Math.sin(a) + ny * 0.003]);
        R.push([r * Math.cos(a) - nx * 0.003, r * Math.sin(a) - ny * 0.003]);
      }
      const bg = extrude(shapeFrom([...L, ...R.reverse()]), 0.045, 0, 2);
      permuteXYZtoZXY(bg);
      bl.push(bg);
    }
    fan.add(named(mesh(merge(bl), paint(0x7a4fd0, { roughness: 0.5, metalness: 0 })), 'fanBlades'));
    centerInner.add(named(mesh(cylGeo('x', 0.05, -0.585, -0.545, K.FAN.y, 0, 32), plastic(0xb0b8c2, { grain: false })), 'fanMotor'));
    centerInner.add(named(mesh(cylGeo('x', 0.012, -0.545, -0.5395, K.FAN.y, 0, 12), steel()), 'fanShaft'));
  }

  // ── 전지(초록 상자 + 번개 무늬 + 다리 넷) ──
  {
    addHalves(rboxGeo(0.345, 0.55, 0.19, 0.31, -0.19, 0.19, 0.02, 0.004), plastic(0x1f8f4a), 'battery', innerN, innerF);
    const legs: THREE.BufferGeometry[] = [];
    for (const x of [0.375, 0.52]) for (const sg of [1, -1]) legs.push(cylGeo('y', 0.016, 0.078, 0.192, x, sg * 0.17, 16));
    addHalves(merge(legs), plastic(0xaab4bf, { grain: false }), 'batteryLeg', innerN, innerF);
    const bolt = plateOf([[-0.05, -0.012], [0.0, 0.062], [-0.004, 0.012], [0.05, 0.012], [0.0, -0.062], [0.004, -0.012]], 0.004);
    bolt.rotateX(-Math.PI / 2);
    bolt.rotateY(Math.PI / 2);
    bolt.translate(0.4475, 0.3115, 0);
    addHalves(bolt, paint(0xf6d21f, { roughness: 0.5, metalness: 0 }), 'batteryBolt', innerN, innerF, false);
    // 전지는 잘린 면도 자기 색(조금 밝은 초록)으로
    const bc = boxMesh(0.345, 0.55, 0.19, 0.31, 0, 0.004, plastic(0x3cb86a), 'batteryCap');
    bc.castShadow = false;
    caps.add(bc);
  }

  // ── 전선(전지 → 여섯 모터)와 전류 점 ──
  const wireCurves: THREE.CurvePath<THREE.Vector3>[] = [];
  {
    // 전지 아래에서 내려와 바닥판 윗면(y 0.08 + 전선 반지름)에 붙어 부품 사이를 돌아가고, 모터 앞에서만 짧게 올라가 닿는다
    const Yw = 0.0858;
    const W: [number, number, number][][] = [
      // 왼쪽 바퀴 모터(앞면)
      [[0.347, 0.2, -0.14], [0.339, Yw, -0.14], [0.339, Yw, -0.332], [0.285, Yw, -0.332], [0.27, 0.13, -0.332], [0.14, 0.13, -0.332], [0.125, Yw, -0.332], [0.085, Yw, -0.332], [0.072, 0.1, -0.34], [0.066, 0.115, -0.352]],
      // 오른쪽 바퀴 모터(앞면, 위로 먼저 올라 팬 전선 위를 건넘)
      [[0.347, 0.2, 0.14], [0.339, Yw, 0.14], [0.339, Yw, 0.332], [0.105, Yw, 0.332], [0.09, 0.12, 0.335], [0.075, 0.16, 0.34], [0.066, 0.2, 0.35]],
      // 가운데 솔 모터(왼쪽, 동쪽 면)
      [[0.352, 0.2, -0.1], [0.352, Yw, -0.1], [0.352, Yw, -0.37], [0.3, Yw, -0.37], [0.276, 0.095, -0.37], [0.262, 0.11, -0.37]],
      // 옆 솔 모터 둘
      [[0.43, 0.2, -0.15], [0.43, Yw, -0.15], [0.43, Yw, -0.352]],
      [[0.43, 0.2, 0.15], [0.43, Yw, 0.15], [0.43, Yw, 0.352]],
      // 팬 모터: 먼지통 옆 바닥(z 0.29)을 따라 뒤로, 모터 뒤 옆에서 올라간다
      [[0.355, 0.2, 0.1], [0.355, Yw, 0.1], [0.355, Yw, 0.346], [0.1, Yw, 0.346], [0.07, Yw, 0.29], [-0.5, Yw, 0.29], [-0.575, Yw, 0.15], [-0.575, 0.12, 0.09], [-0.575, 0.205, 0.046]]
    ];
    const wm = glow(0xf2b705, 0.55);
    const tubes: THREE.BufferGeometry[] = [];
    for (const pts of W) {
      const curve = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 0; i + 1 < pts.length; i++) curve.add(new THREE.LineCurve3(v3(...pts[i]!), v3(...pts[i + 1]!)));
      wireCurves.push(curve);
      tubes.push(new THREE.TubeGeometry(curve, pts.length * 14, 0.0055, 6, false));
    }
    addHalves(merge(tubes), wm, 'wire', innerN, innerF, false);
  }
  const POWER_PER = 7;
  const flowG = new THREE.Group();
  flowG.name = 'flows';
  robot.add(flowG);
  const powerDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0125, 10, 8), glow(0xffcf1a, 1.5), wireCurves.length * POWER_PER);
  powerDots.name = 'powerDots';
  powerDots.castShadow = false;
  powerDots.frustumCulled = false;
  setMM(powerDots, { kind: 'flow' });
  flowG.add(powerDots);

  // 3 단계 먼지(40)와 공기(70)
  const dust3 = K.makeDust3();
  const air = K.makeAir();
  const dust3Mesh = new THREE.InstancedMesh(dustGeoShared, plastic(0x4a2a14, { grain: false }), dust3.length);
  dust3Mesh.name = 'dustDots';
  dust3Mesh.castShadow = false;
  dust3Mesh.frustumCulled = false;
  setMM(dust3Mesh, { kind: 'flow' });
  flowG.add(dust3Mesh);
  const airMat = glow(0x2f9de0, 0.9);
  airMat.transparent = true;
  airMat.opacity = 0.95;
  const airMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), airMat, air.length);
  airMesh.name = 'airDots';
  airMesh.castShadow = false;
  airMesh.frustumCulled = false;
  setMM(airMesh, { kind: 'flow' });
  flowG.add(airMesh);

  // ───────────── 2 단계 표시: 속도 화살표 · 진행 화살표 · 도는 중심 ─────────────
  const ov = new THREE.Group();
  ov.name = 'turnOverlay';
  g.add(ov);
  const markLayer = (o: THREE.Object3D): void => {
    o.traverse((c) => {
      c.layers.set(1);
      c.userData.noAO = true;
    });
  };
  const makeArrow = (color: number, name: string): { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh } => {
    const grp = new THREE.Group();
    grp.name = name;
    const m = glow(color, 0.9);
    m.depthTest = false; // 옆벽에 가려지지 않게 나중에 그린다
    m.depthWrite = false;
    const sg = new THREE.CylinderGeometry(0.036, 0.036, 1, 12);
    sg.rotateZ(-Math.PI / 2);
    sg.translate(0.5, 0, 0);
    const shaft = mesh(sg, m);
    const hg = new THREE.ConeGeometry(0.075, 0.16, 16);
    hg.rotateZ(-Math.PI / 2);
    hg.translate(0.08, 0, 0);
    const head = mesh(hg, m);
    shaft.castShadow = head.castShadow = false;
    shaft.renderOrder = head.renderOrder = 20;
    grp.add(shaft, head);
    markLayer(grp);
    setMM(grp, { kind: 'arrow' });
    ov.add(grp);
    return { grp, shaft, head };
  };
  const arrL = makeArrow(BLUE, 'arrowL');
  const arrR = makeArrow(ORANGE, 'arrowR');
  const arrC = makeArrow(0x2fae5a, 'arrowC');
  const turnDotMat = glow(0xe5322d, 0.9);
  turnDotMat.depthTest = false;
  turnDotMat.depthWrite = false;
  const turnDot = mesh(new THREE.SphereGeometry(0.045, 20, 14), turnDotMat);
  turnDot.renderOrder = 21;
  turnDot.name = 'turnCenter';
  turnDot.castShadow = false;
  const lineGeo = new THREE.CylinderGeometry(0.006, 0.006, 1, 8);
  lineGeo.rotateZ(Math.PI / 2);
  const turnLineMat = glow(0xe5322d, 0.7);
  turnLineMat.depthTest = false;
  turnLineMat.depthWrite = false;
  const turnLineL = mesh(lineGeo, turnLineMat);
  const turnLineR = mesh(lineGeo, turnLineMat);
  turnLineL.renderOrder = turnLineR.renderOrder = 19;
  turnLineL.castShadow = turnLineR.castShadow = false;
  for (const o of [turnDot, turnLineL, turnLineR]) {
    markLayer(o);
    setMM(o, { kind: 'arrow' });
    ov.add(o);
  }
  const ARROW_Y = Y0 + 0.15; // 바퀴 축 높이 — 깊이 검사를 끄고 나중에 그려 옆벽에 안 가려진다
  const ARROW_HL = 0.16;
  const ARROW_MAX = 0.95; // 가장 빠를 때(약 38 cm/초)도 화면에서 잘리지 않게
  const ARROW_K = 1.1; // 길이 = |v| × 1.1 (조작 범위 ±20 cm/초 → 0.85 라 조작 중에는 길이를 그대로 비교할 수 있다)

  // ───────────── 이름표 열넷(각각 부모 그룹 안 — 단계마다 부모로 켜고 끈다) ─────────────
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot); // 로봇 방향을 따라 돌지 않게 세계 방향 기준(자리만 로봇을 따라간다)
  const tagWrap: Record<string, THREE.Group> = {};
  const tagSprite: Record<string, THREE.Sprite> = {};
  const addTag = (key: string, text: string, _p: THREE.Vector3, target: string): void => {
    const w = new THREE.Group();
    w.name = `tagWrap_${key}`;
    const sp = tag(text, v3(0, 0, 0));
    w.add(leaderTo(sp, target));
    tagRoot.add(w);
    tagWrap[key] = w;
    tagSprite[key] = sp;
  };
  /** 단계마다 그 단계의 카메라에서 이름표가 겹치지 않게 놓은 자리(로봇 로컬, 이름표 지시선은 단계가 바뀔 때 새로 만들어진다) */
  const TAG_POS: Record<number, Record<string, [number, number, number]>> = {
    // 0단계(위쪽 비스듬한 화면): 로봇 화면 위쪽에 일정하게
    // 0·2단계: z 자리는 크기만 적고(로봇이 바닥 가장자리에 있으면 화면 가운데 쪽으로 뒤집힌다 — apply 에서)
    0: { cover: [0.0, 0.95, 0.6], bumper: [-0.95, 0.8, 0.3] },
    1: {
      fan: [-0.8, 0.45, 0.2],
      bin: [-0.45, 0.62, -0.05],
      mainBrush: [0.42, 0.5, -0.5],
      motor: [-0.55, 0.6, -0.85],
      wheelL: [0.02, 0.62, -1.0],
      sideBrush: [0.6, 0.5, -0.8],
      battery: [0.7, 0.55, 0.0],
      caster: [0.85, 0.5, 0.35],
      wheelR: [0.0, 0.5, 0.9]
    },
    // 2단계: 로봇 로컬 — 저마다 제 바퀴의 바깥쪽에 붙어 로봇과 함께 돈다(왼쪽·오른쪽이 엇갈리지 않게, apply 에서)
    2: { wheelL: [0, 0.5, -0.74], wheelR: [0, 0.5, 0.74], caster: [0.86, 0.45, 0] },
    3: {
      vent: [-0.66, 0.5, 0.0],
      fan: [-0.62, 0.6, 0.0],
      filter: [-0.4, 0.72, 0.0],
      bin: [-0.15, 0.6, 0.0],
      ramp: [0.1, 0.72, 0.0],
      mainBrush: [0.38, 0.6, 0.0],
      sideBrush: [0.66, 0.5, 0.0]
    }
  };
  // 이름표 자리: 몸통 둘레 위쪽에 두 줄로 흩어, 단계마다 서로 겹치지 않게(지시선이 부품까지 이어진다)
  addTag('bumper', '앞 범퍼', v3(1.25, 0.45, 0.45), 'bumperW');
  addTag('cover', '위 덮개', v3(0.0, 1.5, 0.6), 'coverRimW');
  addTag('wheelL', '왼쪽 바퀴', v3(-0.15, 0.7, -1.0), 'wheelL');
  addTag('wheelR', '오른쪽 바퀴', v3(0.15, 0.7, 1.0), 'wheelR');
  addTag('motor', '바퀴 모터', v3(0.45, 0.95, -1.05), 'wheelMotorL');
  addTag('caster', '받침 바퀴', v3(1.2, 0.75, -0.15), 'caster');
  addTag('sideBrush', '옆 솔', v3(1.1, 1.05, -0.5), 'sideBrushL');
  addTag('mainBrush', '가운데 솔', v3(0.55, 0.95, -0.25), 'mainBrushF');
  addTag('ramp', '먼지 오르막(비탈)', v3(0.2, 1.25, -0.25), 'rampFloorW');
  addTag('bin', '먼지통', v3(-0.15, 0.95, -0.25), 'binFrameW');
  addTag('filter', '필터', v3(-0.55, 1.3, -0.25), 'filterFrameW');
  addTag('fan', '흡입 팬', v3(-0.9, 0.95, -0.25), 'fan');
  addTag('vent', '배기구', v3(-1.2, 0.55, -0.25), 'ventW');
  addTag('battery', '전지', v3(0.8, 1.45, 0.4), 'batteryW');
  // 지금 단계에 없는 이름표도 처음 자리는 몸통 밖 위쪽(숨겨져 있어도 속 부품 안에 놓이지 않게)
  for (const k of Object.keys(tagWrap)) {
    const p = TAG_POS[1]?.[k] ?? TAG_POS[3]?.[k] ?? TAG_POS[0]?.[k] ?? TAG_POS[2]?.[k] ?? [0, 1, 0];
    tagWrap[k]!.position.set(p[0], Math.max(p[1], 0.5), p[2]);
  }
  const TAG_TARGET: Record<string, string> = {
    bumper: 'bumperRidgeW',
    cover: 'coverRimW',
    wheelL: 'wheelL',
    wheelR: 'wheelR',
    motor: 'wheelMotorL',
    caster: 'caster',
    sideBrush: 'sideBrushL',
    mainBrush: 'mainBrushF',
    ramp: 'rampFloorW',
    bin: 'binSillW',
    filter: 'filterSillW',
    fan: 'fan',
    vent: 'ventW',
    battery: 'batteryW'
  };
  const TAG_TARGET_CUT: Record<string, string> = { ramp: 'rampFloorF', bin: 'binSillF', filter: 'filterSillF', vent: 'ventF', battery: 'batteryF' };
  const TAGS_BY_STAGE: string[][] = [
    ['bumper', 'cover'],
    ['battery', 'motor', 'wheelL', 'wheelR', 'caster', 'sideBrush', 'mainBrush', 'bin', 'fan'],
    ['wheelL', 'wheelR', 'caster'],
    ['sideBrush', 'mainBrush', 'ramp', 'bin', 'filter', 'fan', 'vent']
  ];

  const followPt: [number, number, number] = [0, 0, 0];
  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const ctl = { vl: 12, vr: 12 };
  let ms = K.newManual();
  let edgeNote = 0;
  let followCaster: K.CasterState = (() => {
    const c: K.CasterState = { a: 0.05, sc: 0 };
    for (let i = 0; i < 1200; i++) K.casterStep(c, K.FOLLOW_V, 0, 1 / 240);
    return c;
  })();
  const aStar = followCaster.a;
  followCaster = { a: aStar, sc: 0 };

  interface Cur {
    vL: number;
    vR: number;
    v: number;
    w: number;
    phase: string;
    press: number;
  }
  const cur: Cur = { vL: 0, vR: 0, v: 0, w: 0, phase: '멈춤', press: 0 };

  // 조작 중(모든 단계)에만 쓰는 쌓이는 상태: 조작 시계, 줄눈 자리, 바닥 먼지(0단계)·3단계 먼지·먼지통 높이
  let mclock = 0; // 조작을 시작한 뒤 흐른 시뮬레이션 시간
  let lineT0: number | null = null; // 따라가는 화면에서 조작을 시작했을 때의 시각(줄눈 자리를 그대로 이어 받는다)
  let linesKey: number | null = null;
  const fdSw: boolean[] = fdust.map(() => false); // 0단계 바닥 먼지: 쓸려 담겼는가
  const fdT = fdust.map(() => 0); // 쓸려 담긴 때(mclock)
  const fdLzM = fdust.map(() => 0); // 쓸려 담길 때 몸통 옆 자리
  const FD_WAIT = 4; // 쓸려 담긴 먼지가 제자리에 다시 놓이기까지(초)
  const FD_GROW = 1;
  /** 3단계 먼지: 0 = 바닥에서 로봇 쪽으로 다가오는 중(몸통 로컬 자리 lx, lz), 1 = 로봇 속 길 */
  interface D3 {
    phase: 0 | 1;
    lx: number;
    lz: number;
    age: number;
    tau: number;
    zoff: number;
    cnt: number;
  }
  const d3s: D3[] = dust3.map(() => ({ phase: 0, lx: 1.05, lz: 0, age: 1, tau: 0, zoff: 0, cnt: 0 }));
  const d3Ia = dust3.map((d) => (d.pre.p[2]! < -0.28 ? 1 : 2)); // 바닥 구간이 끝나는 꼭짓점(옆 솔 쪽 1, 가운데 2)
  const d3Entry = dust3.map((d, i) => d.pre.p[d3Ia[i]! * 3]!);
  const d3tA = dust3.map((d, i) => d.pre.t[d3Ia[i]!]!);
  const d3zA = dust3.map((d, i) => d.pre.p[d3Ia[i]! * 3 + 2]!);
  const D3_UNIT = 0.078 / ((K.DUST_BACK / K.DUST3_CYC) * K.DUST3_N); // 먼지 한 알이 쌓일 때 오르는 높이
  let pileM = 0.012;
  let pileEmpty = false;
  let dustFade = 1; // 조작에서 자동으로 돌아온 뒤 먼지가 0 → 1 로 커지는 정도(자동 자리로 튀지 않게)
  let pileFrom = 0.012;
  const pa: number[] = [0, 0, 0];

  const manualOn = (): boolean => manual;
  const followOn = (): boolean => stage === 1 || stage === 3;

  const shellMeshes: THREE.Mesh[] = [];
  const coverMeshes: THREE.Mesh[] = [];
  for (const root of [outerN, outerF]) {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh !== true) return;
      if (m.name.startsWith('shell')) shellMeshes.push(m);
      if (m.name.startsWith('coverDisc')) coverMeshes.push(m);
      if (m.name.startsWith('coverRim') || m.name.startsWith('plate')) coverMeshes.push(m);
    });
  }

  // 1 단계에서 숨기는 메시: 덮개 원판·단추·앞 표시, 카메라 쪽 옆벽, 범퍼 받침
  const hideIn1: THREE.Mesh[] = [];
  for (const root of [outerN, outerF]) {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh !== true) return;
      if (/^(coverDisc|powerButton|frontMark|shellFront|bumperGuide)/.test(m.name) || m.name === 'shellRearN') hideIn1.push(m);
    });
  }
  const coverRimWhole = wholes.filter((m) => m.name === 'coverRimW');
  // 3 단계 앞을 알리는 「가는 쪽」 화살표(앞쪽 +x)
  const frontArrow = makeArrow(0x2fae5a, 'arrowFront').grp;
  ov.remove(frontArrow);
  flowG.add(frontArrow);
  frontArrow.scale.setScalar(0.55);
  frontArrow.position.set(0.28, 0.46, 0);
  (frontArrow.children[0] as THREE.Mesh).scale.x = 0.4;
  (frontArrow.children[1] as THREE.Mesh).position.x = 0.4;

  const setStageVis = (): void => {
    const s = stage;
    near.visible = s !== 3;
    far.visible = true;
    caps.visible = s === 3;
    for (const w of wholes) w.visible = s !== 3;
    for (const f of farHalves) f.visible = s === 3;
    const inner = s === 1 || s === 3;
    innerN.visible = innerF.visible = centerInner.visible = inner;
    flowG.visible = s === 1 || s === 3;
    powerDots.visible = s === 1;
    dust3Mesh.visible = airMesh.visible = s === 3;
    for (const sb of sideBrushes) sb.visible = s !== 2;
    wall.visible = (s === 0 || s === 2) && !manualOn();
    ribC.mesh.visible = s === 0;
    ribL.mesh.visible = ribR.mesh.visible = s === 2;
    floorDustMesh.visible = s === 0;
    ov.visible = s === 2;
    // 덮개·옆벽: 0 단계는 불투명, 1 단계는 둘 다 투명, 2 단계는 덮개만 투명, 3 단계는 불투명한 절반
    // 1 단계: 덮개 원판·단추·앞 표시는 숨기고 테두리 고리만, 옆벽은 카메라 반대쪽(뒤쪽 절반)만 불투명하게, 범퍼는 숨긴다
    setGhost(matShell, false);
    setGhost(matCover, s === 2, 0.12);
    for (const m of hideIn1) {
      const coverPart = /^(coverDisc|powerButton|frontMark)/.test(m.name); // 2 단계도 덮개 원판·단추·앞 표시는 숨긴다
      if (s === 1 || (s === 2 && coverPart)) m.visible = false;
      else if (!wholes.includes(m) && !farHalves.includes(m)) m.visible = true;
    }
    for (const m of coverRimWhole) if (s === 1) m.visible = false;
    if (rimArc) rimArc.visible = s === 1;
    bumpN.visible = bumpF.visible = s !== 1;
    tireMats[0]!.color.set(s === 2 ? HUB_L : TIRE_BLACK);
    tireMats[1]!.color.set(s === 2 ? HUB_R : TIRE_BLACK);
    frontArrow.visible = s === 3;
    for (const m of shellMeshes) m.castShadow = s === 0;
    for (const m of coverMeshes) m.castShadow = s === 0;
    bumperCap.visible = s === 3;
    if (slotFill) slotFill.visible = s === 2;
    for (const k of Object.keys(tagWrap)) tagWrap[k]!.visible = TAGS_BY_STAGE[s]!.includes(k);
    const pos = TAG_POS[s] ?? {};
    const tf = s === 0 ? 0.75 : s === 2 ? 0.6 : 0.45;
    for (const k of Object.keys(pos)) {
      tagWrap[k]!.position.set(...pos[k]!);
      tagWrap[k]!.scale.set(tf, tf, 1);
    }
    // 지시선 대상: 그 단계에서 보이는 불투명한 부품(3단계는 잘린 먼 쪽 반)
    for (const k of TAGS_BY_STAGE[s]!) tagSprite[k]!.userData.leaderTarget = (s === 3 ? TAG_TARGET_CUT[k] : TAG_TARGET[k]) ?? TAG_TARGET[k];
    mainBrushN.visible = s !== 3;
  };

  // ───────────── 한 장면 그리기 ─────────────
  const tmpMat = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpE = new THREE.Euler();
  const tmpP = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  const arr4 = [0, 0, 0, 0];

  const wrapAng = (a: number): number => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

  /** 줄눈: 자동 따라가기는 줄눈이 흐르고, 조작 중에는 줄눈이 바닥에 고정된다(조작을 따라가는 화면에서 시작했으면 그때 자리 그대로) */
  const applyLines = (follow: boolean, man: boolean): void => {
    const key = man ? (lineT0 === null ? 0 : 1 + lineT0) : follow ? -1 : 0;
    if (key !== -1 && key === linesKey) return;
    for (let i = 0; i < K.LINE_N; i++) {
      const lx = man ? (lineT0 === null ? K.lineX(i, false, 0) : K.lineX(i, true, lineT0)) : K.lineX(i, follow, tm);
      tmpMat.makeTranslation(lx, 0.2, 0);
      zLines.setMatrixAt(i, tmpMat);
    }
    zLines.instanceMatrix.needsUpdate = true;
    linesKey = key;
  };

  type Pt = { x: number; z: number; th: number };
  /** 한 번 그릴 때 시각마다 자세를 두 번 구하지 않게 TN 개를 모아 둔다 */
  const poseBuf: Pt[] = Array.from({ length: TN }, () => ({ x: 0, z: 0, th: 0 }));
  const wheelBuf: Pt[] = Array.from({ length: TN }, () => ({ x: 0, z: 0, th: 0 }));
  const writeAllTrails = (man: boolean): void => {
    if (man) {
      for (let k = 0; k < TN; k++) {
        const b = poseBuf[k]!;
        if (k === 0) {
          b.x = ms.x;
          b.z = ms.z;
          b.th = ms.th;
        } else {
          const n = trailHist.length / 3;
          const i = Math.min(k - 1, n - 1);
          if (i < 0) {
            b.x = ms.x;
            b.z = ms.z;
            b.th = ms.th;
          } else {
            b.x = trailHist[i * 3]!;
            b.z = trailHist[i * 3 + 1]!;
            b.th = trailHist[i * 3 + 2]!;
          }
        }
      }
    } else {
      for (let k = 0; k < TN; k++) {
        const p = K.autoPose(tm - k * 0.05);
        const b = poseBuf[k]!;
        b.x = p.x;
        b.z = p.z;
        b.th = p.th;
      }
    }
    const h0x = man ? Math.cos(ms.th) : 1;
    const h0z = man ? -Math.sin(ms.th) : 0;
    if (stage === 0) writeTrail(ribC, (k) => poseBuf[k]!, h0x, h0z);
    else if (stage === 2) {
      for (const [rib, side] of [[ribL, -0.45], [ribR, 0.45]] as [Ribbon, number][]) {
        for (let k = 0; k < TN; k++) {
          const p = poseBuf[k]!;
          const w = K.localToWorld(p, 0, side);
          const b = wheelBuf[k]!;
          b.x = w.x;
          b.z = w.z;
        }
        writeTrail(rib, (k) => wheelBuf[k]!, h0x, h0z);
      }
    }
  };
  const writeTrail = (rib: Ribbon, P: (k: number) => { x: number; z: number }, dx0: number, dz0: number): void => {
    const trailPos = rib.pos;
    const TRAIL_HW = rib.hw;
    const trailGeo = rib.geo;
    let dx = dx0;
    let dz = dz0;
    for (let k = 0; k < TN; k++) {
      const p = P(k);
      const q = P(Math.min(TN - 1, k + 1));
      const o = P(Math.max(0, k - 1));
      let ex = o.x - q.x;
      let ez = o.z - q.z;
      const l = Math.hypot(ex, ez);
      if (l > 1e-6) {
        ex /= l;
        ez /= l;
        dx = ex;
        dz = ez;
      }
      const nx = -dz * TRAIL_HW;
      const nz = dx * TRAIL_HW;
      const i = k * 6;
      trailPos[i] = p.x + nx;
      trailPos[i + 1] = Y0 + 0.0022;
      trailPos[i + 2] = p.z + nz;
      trailPos[i + 3] = p.x - nx;
      trailPos[i + 4] = Y0 + 0.0022;
      trailPos[i + 5] = p.z - nz;
    }
    (trailGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    trailGeo.computeBoundingSphere();
  };

  const apply = (): void => {
    const follow = followOn();
    const man = manualOn();
    let x = 0;
    let z = 0;
    let th = 0;
    let sL = 0;
    let sR = 0;
    let ca = 0;
    let csc = 0;
    let press = 0;
    if (man) {
      // 따라가는 단계(속 보기·먼지의 길)에서는 카메라가 로봇에 붙어 있으니 로봇은 원점에 두고 바닥이 반대로 움직인다
      if (!follow) {
        x = ms.x;
        z = ms.z;
        th = ms.th;
      }
      sL = ms.sL;
      sR = ms.sR;
      ca = ms.caster.a;
      csc = ms.caster.sc;
      cur.vL = ctl.vl / K.SCALE;
      cur.vR = ctl.vr / K.SCALE;
      cur.v = (cur.vL + cur.vR) / 2;
      cur.w = (cur.vR - cur.vL) / K.L;
      const still = Math.abs(cur.vL) < 1e-6 && Math.abs(cur.vR) < 1e-6;
      cur.phase = still ? '멈춤' : Math.abs(cur.v) < 0.004 ? '제자리에서 도는 중' : Math.abs(cur.w) < 1e-4 ? (cur.v > 0 ? '곧게 가는 중' : '뒤로 물러나는 중') : '크게 도는 중';
    } else if (follow) {
      sL = sR = K.FOLLOW_V * tm;
      ca = followCaster.a;
      csc = K.FOLLOW_V * tm;
      cur.vL = cur.vR = K.FOLLOW_V;
      cur.v = K.FOLLOW_V;
      cur.w = 0;
      cur.phase = '곧게 가는 중';
    } else {
      const p = K.autoPose(tm);
      x = p.x;
      z = p.z;
      th = p.th;
      const wr = K.wheelRoll(p.S, p.th);
      sL = wr.sL;
      sR = wr.sR;
      const c = K.autoCaster(tm);
      ca = c.a;
      csc = c.sc;
      const sp = K.wheelSpeeds(p.v, p.w);
      cur.vL = sp.vL;
      cur.vR = sp.vR;
      cur.v = p.v;
      cur.w = p.w;
      press = K.bumperPress(p.x);
      cur.phase = press > 1e-6 ? '벽에 닿음' : Math.abs(p.v) < 0.003 && Math.abs(p.w) < 0.003 && p.phase !== 'wall' ? '멈춤' : p.phase === 'straight' ? '곧게 가는 중' : p.phase === 'arc' ? '크게 도는 중' : p.phase === 'back' ? '뒤로 물러나는 중' : p.phase === 'turn' ? '제자리에서 도는 중' : p.phase === 'wall' ? '벽에 닿음' : '멈춤';
    }
    cur.press = press;
    robot.position.set(x, Y0, z);
    robot.rotation.y = wrapAng(th);
    wheelL.rotation.z = -wrapAng(sL / K.WR);
    wheelR.rotation.z = -wrapAng(sR / K.WR);
    casterFork.rotation.y = ca;
    casterWheel.rotation.z = -wrapAng(csc / K.CASTER_R);
    bumpN.position.x = bumpF.position.x = -press;
    // 솔·팬은 단계가 바뀌어도 끊기지 않는다
    sideBrushes[0]!.rotation.y = -7 * tm; // 왼쪽(−z)
    sideBrushes[1]!.rotation.y = 7 * tm; // 오른쪽(+z)
    mainBrush.rotation.z = -9 * tm;
    fan.rotation.x = 14 * tm;
    applyLines(follow, man);
    wall.visible = (stage === 0 || stage === 2) && !man; // 조작 중에는 벽이 없는 넓은 바닥
    // 따라가는 단계에서 조작 중이면 바닥(방 · 받침)을 로봇 자세의 거꾸로 옮겨 로봇이 가는 것처럼 보인다(식: 로컬 = A·세계 − A·자리, 회전 −θ)
    if (follow && man) {
      const c = Math.cos(ms.th);
      const s = Math.sin(ms.th);
      const bx = -(c * ms.x - s * ms.z);
      const bz = -(s * ms.x + c * ms.z);
      world.rotation.y = stand.rotation.y = -wrapAng(ms.th);
      world.position.set(bx, 0, bz);
      stand.position.set(bx, 0, bz);
    } else {
      world.rotation.y = stand.rotation.y = 0;
      world.position.set(0, 0, 0);
      stand.position.set(0, 0, 0);
    }
    tagRoot.position.set(x, Y0, z);
    if (stage === 0) {
      // 로봇이 바닥 가장자리에 있어도 이름표가 4:3 화면 안에 들어오게, z 자리를 화면 가운데 쪽으로 뒤집는다
      const f = -Math.tanh(z / 0.2);
      const pos = TAG_POS[stage]!;
      for (const k of Object.keys(pos)) {
        const b = pos[k]!;
        tagWrap[k]!.position.set(b[0], b[1], Math.abs(b[2]) * f);
      }
    }
    if (stage === 2) {
      const pos = TAG_POS[2]!;
      for (const k of Object.keys(pos)) {
        const b = pos[k]!;
        const q = K.localToWorld({ x: 0, z: 0, th }, b[0], b[2]);
        // 카메라 쪽(+z)으로 오면 바퀴를 가리지 않게 더 바깥쪽 아래로 옮긴다
        const near = Math.max(0, q.z / Math.hypot(b[0], b[2]));
        tagWrap[k]!.position.set(q.x * (1 + 0.25 * near), b[1] - 0.4 * near, q.z * (1 + 0.25 * near));
      }
    }

    // 지나온 길
    if (stage === 0 || stage === 2) writeAllTrails(man);

    // 0 단계 바닥 먼지
    if (stage === 0) {
      const m = mod(tm, K.T);
      const pose = man ? ms : K.autoPose(m);
      for (let i = 0; i < fdust.length; i++) {
        const d = fdust[i]!;
        let s = 1;
        let px = d.x;
        let pz = d.z;
        let py = Y0 + d.size * d.sy * 0.6;
        if (man) {
          // 조작 중: 몸통이 앞선을 지나간 먼지만 빨려 들어가고, 얼마 뒤 제자리에 다시 놓인다
          if (fdSw[i]) {
            const u = (mclock - fdT[i]!) / K.DUST_PULL;
            if (u < 1) {
              const e = u * u * (3 - 2 * u);
              const pk = K.localToWorld(pose, 0.22, Math.max(-0.2, Math.min(0.2, fdLzM[i]! * 0.5)));
              px = d.x + (pk.x - d.x) * e;
              pz = d.z + (pk.z - d.z) * e;
              py = py + (Y0 + 0.03 - py) * e;
              s = 1 - e;
            } else s = Math.max(0, Math.min(1, (mclock - fdT[i]! - K.DUST_PULL - FD_WAIT) / FD_GROW));
          }
        } else if (m >= d.tau) {
          const u = (m - d.tau) / K.DUST_PULL;
          if (u < 1) {
            const e = u * u * (3 - 2 * u);
            const pk = K.localToWorld(pose, 0.22, Math.max(-0.2, Math.min(0.2, fdustLz[i]! * 0.5)));
            px = d.x + (pk.x - d.x) * e;
            pz = d.z + (pk.z - d.z) * e;
            py = py + (Y0 + 0.03 - py) * e;
            s = 1 - e;
          } else if (m >= K.DUST_BACK) s = Math.min(1, (m - K.DUST_BACK) / (K.T - K.DUST_BACK));
          else s = 0;
        }
        tmpE.set(d.rx, d.ry, d.rz);
        tmpQ.setFromEuler(tmpE);
        tmpP.set(px, py, pz);
        const k = d.size * s * (man ? 1 : dustFade);
        tmpS.set(k * d.sx, k * d.sy, k * d.sz);
        tmpMat.compose(tmpP, tmpQ, tmpS);
        floorDustMesh.setMatrixAt(i, tmpMat);
      }
      floorDustMesh.instanceMatrix.needsUpdate = true;
    }

    // 쌓인 먼지 높이
    {
      const h = man ? pileM : pileFrom + (K.pileHeight(tm) - pileFrom) * dustFade;
      pileN.scale.y = pileF.scale.y = h;
    }

    // 1 단계 전류 점
    if (stage === 1) {
      for (let c = 0; c < wireCurves.length; c++) {
        for (let k = 0; k < POWER_PER; k++) {
          const u = mod((tm * 0.3) / wireCurves[c]!.getLength() + k / POWER_PER + c * 0.13, 1);
          wireCurves[c]!.getPointAt(u, tmpP);
          tmpMat.makeTranslation(tmpP.x, tmpP.y + 0.007, tmpP.z);
          powerDots.setMatrixAt(c * POWER_PER + k, tmpMat);
        }
      }
      powerDots.instanceMatrix.needsUpdate = true;
    }

    // 3 단계 먼지와 공기
    if (stage === 3) {
      for (let i = 0; i < dust3.length; i++) {
        const d = dust3[i]!;
        if (man) {
          // 조작 중: 바닥의 먼지는 몸통이 간 만큼 다가오고(멈추면 오지 않고), 안쪽 길은 시간대로
          const st = d3s[i]!;
          if (st.phase === 0) {
            arr4[0] = st.lx;
            arr4[1] = 0.012;
            arr4[2] = st.lz;
            arr4[3] = Math.min(1, st.age / 0.2);
          } else {
            K.dust3AtS(d, d3tA[i]! + st.tau, pileM, arr4);
            arr4[2] = arr4[2]! + st.zoff * Math.max(0, 1 - st.tau);
          }
        } else K.dust3At(d, tm, arr4);
        tmpP.set(arr4[0]!, arr4[1]!, arr4[2]!);
        const k = d.size * arr4[3]! * (man ? 1 : dustFade);
        tmpQ.setFromEuler(tmpE.set(i, i * 1.7, i * 0.6));
        tmpS.set(k * 1.2, k * 0.8, k);
        tmpMat.compose(tmpP, tmpQ, tmpS);
        dust3Mesh.setMatrixAt(i, tmpMat);
      }
      dust3Mesh.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < air.length; i++) {
        K.airAt(air[i]!, tm, arr4);
        tmpP.set(arr4[0]!, arr4[1]!, arr4[2]!);
        const k = 0.015 * arr4[3]!;
        tmpQ.identity();
        tmpS.set(k, k, k);
        tmpMat.compose(tmpP, tmpQ, tmpS);
        airMesh.setMatrixAt(i, tmpMat);
      }
      airMesh.instanceMatrix.needsUpdate = true;
    }

    // 2 단계 화살표
    if (stage === 2) updateOverlay(x, z, th);

    // 3 단계 「가는 쪽」 화살표: 몸통 빠르기·방향대로(멈추거나 제자리에서 돌면 숨김, 뒤로 가면 뒤쪽을 가리킴). 자동은 곧게 가는 그대로
    if (stage === 3) {
      const v = cur.v;
      const fwd = man ? Math.abs(v) >= 0.004 : true;
      frontArrow.visible = fwd;
      if (fwd) {
        const k = man ? Math.max(0.35, Math.min(1.3, Math.abs(v) / K.FOLLOW_V)) : 1;
        frontArrow.rotation.y = v < 0 ? Math.PI : 0;
        frontArrow.position.x = v < 0 ? -0.28 : 0.28;
        (frontArrow.children[0] as THREE.Mesh).scale.x = 0.4 * k;
        (frontArrow.children[1] as THREE.Mesh).position.x = 0.4 * k;
      }
    }
  };

  const placeArrow = (a: { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh }, px: number, pz: number, th: number, speed: number): void => {
    const len = Math.min(ARROW_MAX, Math.abs(speed) * ARROW_K);
    if (len < 0.012) {
      a.grp.visible = false;
      return;
    }
    a.grp.visible = true;
    a.grp.position.set(px, ARROW_Y, pz);
    a.grp.rotation.y = th + (speed < 0 ? Math.PI : 0);
    const sh = Math.max(0.001, len - ARROW_HL);
    a.shaft.scale.x = sh;
    a.head.position.x = Math.max(len - ARROW_HL, 0);
    a.head.scale.x = len < ARROW_HL ? len / ARROW_HL : 1;
  };

  const updateOverlay = (x: number, z: number, th: number): void => {
    const pL = K.localToWorld({ x, z, th }, 0, -0.45);
    const pR = K.localToWorld({ x, z, th }, 0, 0.45);
    placeArrow(arrL, pL.x, pL.z, th, cur.vL);
    placeArrow(arrR, pR.x, pR.z, th, cur.vR);
    placeArrow(arrC, x, z, th, cur.v);
    arrC.grp.position.y = ARROW_Y;
    // 도는 중심: 몸통 중심에서 왼쪽으로 R(R > 0), 오른쪽으로 |R|(R < 0)
    const R = K.turnRadius(cur.vL, cur.vR);
    const still = Math.abs(cur.vL) < 1e-6 && Math.abs(cur.vR) < 1e-6;
    if (still || R === null || Math.abs(R) >= 1.6) {
      turnDot.visible = turnLineL.visible = turnLineR.visible = false;
      return;
    }
    const Rr = R;
    // 왼쪽 방향 = 로컬 −z
    const c = K.localToWorld({ x, z, th }, 0, -Rr);
    turnDot.visible = true;
    turnDot.position.set(c.x, ARROW_Y, c.z);
    for (const [ln, p] of [[turnLineL, pL], [turnLineR, pR]] as [THREE.Mesh, { x: number; z: number }][]) {
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const l = Math.hypot(dx, dz);
      if (l < 0.01) {
        ln.visible = false;
        continue;
      }
      ln.visible = true;
      ln.position.set((p.x + c.x) / 2, ARROW_Y, (p.z + c.z) / 2);
      ln.rotation.set(0, -Math.atan2(dz, dx), 0);
      ln.scale.set(l, 1, 1);
    }
  };

  // ───────────── 조작 상태 쌓기 ─────────────
  /** 가장자리를 넘어 가운데로 되돌릴 때(원래 규칙): 2단계는 처음과 같이, 따라가는 단계는 앞이 +x 인 자세로 */
  const resetManualPose = (): void => {
    ms = K.newManual();
    if (followOn()) ms.th = 0;
    trailHist = [];
    trailAcc = 0;
  };

  const respawnDust3 = (i: number): void => {
    const st = d3s[i]!;
    st.cnt++;
    st.phase = 0;
    st.lx = 1.05 + 0.5 * K.hash(i, 31 + (st.cnt % 13));
    st.lz = dust3[i]!.pre.p[2]!;
    st.age = 0;
    st.tau = 0;
    st.zoff = 0;
  };

  /** 조작을 시작할 때: 그때 보이던 자동 장면에서 끊김 없이 이어 받는다(2단계만 원래대로 가운데·90° 에서 시작) */
  const startManual = (): void => {
    manual = true;
    ms = K.newManual();
    trailHist = [];
    trailAcc = 0;
    mclock = 0;
    lineT0 = null;
    if (stage === 0) {
      const p = K.autoPose(tm);
      ms.x = p.x;
      ms.z = p.z;
      ms.th = p.th;
      const wr = K.wheelRoll(p.S, p.th);
      ms.sL = wr.sL;
      ms.sR = wr.sR;
      const c = K.autoCaster(tm);
      ms.caster = { a: c.a, sc: c.sc };
      for (let k = 1; k < TN; k++) {
        const q = K.autoPose(tm - k * 0.05);
        trailHist.push(q.x, q.z, q.th);
      }
    } else if (stage === 1 || stage === 3) {
      ms.th = 0;
      ms.sL = ms.sR = K.FOLLOW_V * tm;
      ms.caster = { a: followCaster.a, sc: K.FOLLOW_V * tm };
      lineT0 = tm;
    }
    // 0단계 바닥 먼지: 자동에서 이미 쓸려 담긴 것은 겹치지 않게 시차를 두고 다시 놓인다
    const m = mod(tm, K.T);
    for (let i = 0; i < fdust.length; i++) {
      const d = fdust[i]!;
      const gone = m >= d.tau && m < K.DUST_BACK;
      fdSw[i] = gone;
      const el = m - d.tau;
      fdT[i] = !gone ? 0 : el < K.DUST_PULL ? -el : -K.DUST_PULL - Math.min(el - K.DUST_PULL, (FD_WAIT - 0.1) * K.hash(i, 41));
      fdLzM[i] = fdustLz[i]!;
    }
    // 3단계 먼지: 자동 장면의 자리에서 시작한다
    for (let i = 0; i < dust3.length; i++) {
      const d = dust3[i]!;
      const st = d3s[i]!;
      const s = mod(tm + d.off, K.DUST3_CYC);
      st.zoff = 0;
      st.cnt = 0;
      if (s < d3tA[i]!) {
        K.polyAt(d.pre, s, pa);
        st.phase = 0;
        st.lx = pa[0]!;
        st.lz = pa[2]!;
        st.age = s;
        st.tau = 0;
      } else {
        st.phase = 1;
        st.tau = s - d3tA[i]!;
      }
    }
    pileM = K.pileHeight(tm);
    pileEmpty = m >= K.DUST_BACK;
  };

  const pPrev = { x: 0, z: 0, th: 0 };
  const stepManual = (dtSim: number, dtReal: number): void => {
    if (edgeNote > 0) edgeNote = Math.max(0, edgeNote - dtReal);
    if (!manualOn()) return;
    const vL = ctl.vl / K.SCALE;
    const vR = ctl.vr / K.SCALE;
    const v = (vL + vR) / 2;
    const w = (vR - vL) / K.L;
    const n = Math.max(1, Math.ceil(dtSim / (1 / 120)));
    const h = dtSim / n;
    for (let i = 0; i < n; i++) {
      pPrev.x = ms.x;
      pPrev.z = ms.z;
      pPrev.th = ms.th;
      K.manualStep(ms, vL, vR, h);
      mclock += h;
      trailAcc += h;
      if (trailAcc >= 0.05) {
        trailAcc -= 0.05;
        trailHist.unshift(ms.x, ms.z, ms.th);
        if (trailHist.length > (TN - 1) * 3) trailHist.length = (TN - 1) * 3;
      }
      // 0단계 바닥 먼지: 몸통이 앞선(로컬 x = 0.3)을 옆 폭 안에서 지나가면 쓸려 담긴다
      {
        const c0 = Math.cos(pPrev.th);
        const s0 = Math.sin(pPrev.th);
        const c1 = Math.cos(ms.th);
        const s1 = Math.sin(ms.th);
        for (let k = 0; k < fdust.length; k++) {
          if (fdSw[k]) {
            if (mclock - fdT[k]! > K.DUST_PULL + FD_WAIT + FD_GROW) fdSw[k] = false;
            continue;
          }
          const d = fdust[k]!;
          const lx0 = c0 * (d.x - pPrev.x) - s0 * (d.z - pPrev.z);
          const lx1 = c1 * (d.x - ms.x) - s1 * (d.z - ms.z);
          if (lx0 > K.SWEEP_X && lx1 <= K.SWEEP_X) {
            const lz1 = s1 * (d.x - ms.x) + c1 * (d.z - ms.z);
            if (Math.abs(lz1) < K.SWEEP_HALF) {
              fdSw[k] = true;
              fdT[k] = mclock;
              fdLzM[k] = lz1;
            }
          }
        }
      }
      // 3단계 먼지: 바닥의 먼지는 몸통 좌표에서 (−v − ω·lz, ω·lx) 로 움직인다(바닥이 로봇 반대로 흐름)
      for (let k = 0; k < dust3.length; k++) {
        const st = d3s[k]!;
        const d = dust3[k]!;
        if (st.phase === 0) {
          const lx0 = st.lx;
          st.lx += (-v - w * st.lz) * h;
          st.lz += w * lx0 * h;
          st.age += h;
          if (lx0 > d3Entry[k]! && st.lx <= d3Entry[k]! && Math.abs(st.lz) < K.SWEEP_HALF) {
            st.phase = 1;
            st.tau = 0;
            st.zoff = st.lz - d3zA[k]!;
          } else if (st.lx < -1.2 || st.lx > 1.9 || Math.abs(st.lz) > 1.5) respawnDust3(k);
        } else {
          const s0 = d3tA[k]! + st.tau;
          st.tau += h;
          const land = d.tl + d.tf;
          if (s0 < land && s0 + h >= land && !pileEmpty) {
            pileM += D3_UNIT;
            if (pileM >= 0.09) {
              pileM = 0.09;
              pileEmpty = true;
            }
          }
          if (d3tA[k]! + st.tau >= land + K.DUST3_REST) respawnDust3(k);
        }
      }
      if (pileEmpty) {
        pileM -= 0.78 * h;
        if (pileM <= 0.012) {
          pileM = 0.012;
          pileEmpty = false;
        }
      }
      if (K.manualOut(ms)) {
        resetManualPose();
        edgeNote = 2;
      }
    }
  };

  const setStage = (i: number): void => {
    const next = Math.max(0, Math.min(3, Math.round(i)));
    stage = next; // 조작 값과 자세는 단계를 바꿔도 이어진다
    linesKey = null;
    setStageVis();
    apply();
  };
  // 작은 부품은 그림자를 던지지 않는다(한 번 그릴 때 부르는 횟수를 줄인다)
  robot.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const cm = (v: number): string => (v * K.SCALE).toFixed(1);
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0 || stage === 2) {
      const wdeg = (cur.w * 180) / Math.PI;
      const R = K.turnRadius(cur.vL, cur.vR);
      const still = Math.abs(cur.vL) < 1e-6 && Math.abs(cur.vR) < 1e-6;
      out.push({ label: '왼쪽 바퀴', value: `${cm(cur.vL)} cm/초` });
      out.push({ label: '오른쪽 바퀴', value: `${cm(cur.vR)} cm/초` });
      out.push({ label: '몸통 빠르기', value: `${cm(cur.v)} cm/초` });
      out.push({ label: '도는 빠르기', value: Math.abs(wdeg) < 0.5 ? '돌지 않음' : `${Math.abs(wdeg).toFixed(0)}°/초 ${wdeg > 0 ? '왼쪽' : '오른쪽'}` });
      out.push({
        label: '도는 반지름',
        value: still || R === null ? (still ? '멈춰 있음' : '곧게 감') : Math.abs(cur.v) < 0.004 ? '제자리에서 돎' : `약 ${Math.round(Math.abs(R) * K.SCALE)} cm`
      });
      out.push({ label: '지금', value: edgeNote > 0 ? '가장자리에 닿아 가운데로 옮겼어요' : cur.phase });
      out.push({ label: '원리', value: '두 바퀴의 빠르기가 같으면 곧게 가고, 다르면 느린 쪽으로 휘고, 서로 반대면 제자리에서 돌아요' });
    } else {
      if (manual) {
        // 조작 중: 두 바퀴의 빠르기와 그에 따른 움직임(카메라는 로봇에 붙어 있고 바닥이 로봇의 반대로 움직여요)
        out.push({ label: '왼쪽 바퀴', value: `${cm(cur.vL)} cm/초` });
        out.push({ label: '오른쪽 바퀴', value: `${cm(cur.vR)} cm/초` });
        out.push({ label: '몸통 빠르기', value: `${cm(cur.v)} cm/초` });
        out.push({ label: '지금', value: edgeNote > 0 ? '가장자리에 닿아 가운데로 옮겼어요' : `${cur.phase}(카메라가 로봇을 따라가요)` });
      } else out.push({ label: '지금', value: '카메라가 로봇을 따라가는 중(바닥이 뒤로 흘러요)' });
      if (stage === 1) out.push({ label: '원리', value: '전지가 모터 여섯 개에 전기를 보내요. 왼쪽·오른쪽 바퀴의 모터가 따로 있어서 두 바퀴를 서로 다른 빠르기로 돌릴 수 있어요' });
      if (stage === 3) {
        const pct = Math.round((((manual ? pileM : K.pileHeight(tm)) - 0.012) / 0.078) * 100);
        out.push({ label: '먼지통', value: `${Math.max(0, Math.min(100, pct))}% 참` });
        if (manual) out.push({ label: '바닥 먼지', value: '로봇이 가는 만큼 바닥의 먼지가 다가와요. 멈추면 새 먼지가 오지 않고, 뒤로 가면 멀어져요' });
        out.push({ label: '원리', value: '팬이 안쪽 공기를 밖으로 밀어내면 안쪽 압력이 낮아져요. 그러면 바깥 공기가 흡입구로 밀려 들어오면서 먼지를 싣고 가요' });
      }
    }
    out.push({ label: '메모', value: '거리 센서, 낭떠러지 센서, 지도를 만드는 장치, 회로는 그리지 않았어요. 실제 로봇은 이것으로 방을 빠짐없이 다니지만, 여기서는 방향을 바꾸는 원리만 보여 줘요' });
    out.push({ label: '메모', value: '먼지와 공기 점은 보기 쉽게 실제보다 훨씬 크게 그렸어요(공기는 원래 보이지 않아요). 솔과 팬은 눈으로 볼 수 있게 실제보다 느리게 돌아요' });
    out.push({ label: '메모', value: '되풀이할 때마다 바닥의 먼지를 다시 놓고 먼지통을 비워요. 속 보기와 먼지의 길에서는 카메라가 로봇을 따라가서 바닥이 뒤로 흐르는 것처럼 보여요' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '로봇이 벽을 만나면 무엇을 하는지 살펴보세요. 뒤로 물러난 다음 제자리에서 돌아요.', view: { pos: [0.1, 3.5, 3.7], target: [0, 0.2, 0.1] } },
      { id: 'inside', label: '속 보기', hint: '덮개 속을 보세요. 전지가 여섯 모터에 전기를 보내고, 왼쪽·오른쪽 바퀴는 서로 다른 모터가 돌려요.', view: { pos: [1.25, 1.55, 1.5], target: [0, 0.3, 0] } },
      { id: 'turn', label: '방향 바꾸기', hint: '두 바퀴의 화살표 길이를 비교하세요. 빠르기가 다르면 느린 바퀴 쪽으로 휘어요. 막대를 움직여 직접 조종해 보세요.', view: { pos: [0, 2.2, 1.95], target: [0, 0.2, 0] } },
      { id: 'dust', label: '먼지의 길', hint: '밤색 먼지와 하늘색 공기를 따라가 보세요. 필터에서 먼지는 남고 공기만 지나가요.', view: { pos: [-0.02, 0.62, 1.75], target: [-0.02, 0.42, 0] } }
    ],
    setStage,
    controls: [
      { id: 'vl', label: '왼쪽 바퀴 빠르기', min: -20, max: 20, step: 1, value: 12, unit: 'cm/초' },
      { id: 'vr', label: '오른쪽 바퀴 빠르기', min: -20, max: 20, step: 1, value: 12, unit: 'cm/초' }
    ],
    presets: [
      { label: '곧게', values: { vl: 12, vr: 12 } },
      { label: '왼쪽으로 크게', values: { vl: 8, vr: 16 } },
      { label: '오른쪽으로 크게', values: { vl: 16, vr: 8 } },
      { label: '제자리 돌기', values: { vl: -10, vr: 10 } },
      { label: '뒤로', values: { vl: -10, vr: -10 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'vl' && id !== 'vr') return;
      if (!manual) startManual();
      if (id === 'vl') ctl.vl = value;
      else ctl.vr = value;
      apply();
    },
    resetControls(): void {
      if (manual) {
        dustFade = 0;
        pileFrom = pileM;
      }
      manual = false;
      edgeNote = 0;
      ctl.vl = 12;
      ctl.vr = 12;
      resetManualPose();
      apply();
    },
    isManual: () => manual,
    followPoint(): readonly [number, number, number] | null {
      if (stage !== 2) return null;
      followPt[0] = robot.position.x;
      followPt[2] = robot.position.z;
      return followPt;
    },
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      if (dustFade < 1) dustFade = Math.min(1, dustFade + dt / 0.5);
      stepManual(dt * Math.abs(speed), dt);
      apply();
    },
    view: { pos: [0.1, 3.5, 3.7], target: [0, 0.2, 0.1] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) {
          s.material.map?.dispose();
        }
      });
    }
  };
}
