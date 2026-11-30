// 449 현대식 양수 펌프 — 피스톤이 곧게 오르내리며 덮개 밸브 셋(아래·피스톤·출구)이 압력 차로 여닫히고,
// 우물 물이 흡입관 → 통 → 옆 물길 → 세로관 → 출구 밸브 → 올림관 → 주둥이 → 받는 통으로 올라간다.
// 정면 단면(뒤판 + 단면 벽 + 앞 유리). 설계표 docs/mm507-sheets/449.md · 키트 k449
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { zExt, zRod } from '../kit/k336';
import { K449, PIN_F, PIN_O, arrow449, state449 } from '../kit/k449';
import { annularSector, circlePath, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, glass, glow, paint, rubber, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const XC = K449.XC;
const ZC = 0.14;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
/** 다각형(x, y)을 z0 ~ z1 로 압출 */
const poly = (pts: V2[], z0: number, z1: number): THREE.BufferGeometry => zExt(shapeFrom(pts), z0, z1);
const polys = (list: V2[][], z0: number, z1: number): THREE.BufferGeometry => merge(list.map((p) => poly(p, z0, z1)));
const rect = (x0: number, x1: number, y0: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** 눕힌 판: x x0~x1, z z0~z1 직사각에 구멍(hx, hz, hr), 높이 y0 ~ y1 */
function plate(x0: number, x1: number, z0: number, z1: number, hx: number, hz: number, hr: number, y0: number, y1: number): THREE.BufferGeometry {
  const s = shapeFrom([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  s.holes.push(circlePath(hx, hz, hr));
  const g = zExt(s, -(y1 - y0) / 2, (y1 - y0) / 2, 0, 48);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 세로 관(축 (x, ·, z)) */
function vTube(rIn: number, rOut: number, y0: number, y1: number, x: number, z: number, segs = 48): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, y0, y1), segs);
  g.translate(x, 0, z);
  return g;
}

/** 단위 상자(원점 모서리) — 위치·크기를 mesh 의 position·scale 로 준다(물 높이용) */
const unitBox = (): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0.5, 0.5, 0.5);
  return g;
};
function waterBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, name: string): THREE.Mesh {
  const m = mesh(unitBox(), clearGlass(0x2f8fe0, 0.6));
  m.name = name;
  setMM(m, { kind: 'flow' }); // 표시용 물 몸체(움직이는 덮개·막대와 겹쳐 보이는 것이 정상)
  m.position.set(x0, y0, z0);
  m.scale.set(x1 - x0, y1 - y0, z1 - z0);
  m.castShadow = false;
  return m;
}
function setSpanY(m: THREE.Mesh, y0: number, y1: number): void {
  m.position.y = y0;
  m.scale.y = Math.max(0.0001, y1 - y0);
}

/** 덮개 밸브 한 벌: 핀 중심이 원점, 덮개가 +x 로 0.18 */
function flapValve(name: string, flapName: string, knobName: string, color: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const flap = mesh(boxGeo(0, 0.18, -0.009, 0.006, 0.012, 0.268), paint(color));
  flap.name = flapName;
  const knob = mesh(boxGeo(0.065, 0.115, 0.006, 0.036, 0.06, 0.22), brass());
  knob.name = knobName;
  grp.add(flap, knob);
  return grp;
}

const BACK_POLY: V2[] = [
  [-0.76, 0.85], [-0.34, 0.85], [-0.34, 0.9], [-0.37, 0.9], [-0.37, 1.82], [0.13, 1.82], [0.13, 2.36], [0.19, 2.36],
  [0.19, 2.66], [0.13, 2.66], [0.13, 2.89], [0.45, 2.8336], [0.45, 3.0036], [0.13, 3.06], [0.13, 3.09], [-0.09, 3.09],
  [-0.09, 2.66], [-0.15, 2.66], [-0.15, 2.36], [-0.09, 2.36], [-0.09, 2.1], [-0.76, 2.1], [-0.76, 2.05], [-0.73, 2.05],
  [-0.73, 0.9], [-0.76, 0.9]
];

/** 흐림 없는 아주 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 물속 부품·물 점을 물보다 나중에 그려(불투명 그대로) 밸브·피스톤 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true || m.name.endsWith('Over') || m.children.some((k) => k.name === `${m.name}Over`)) return;
      const mat = m.material as THREE.Material;
      if (/dots|arrow/i.test(o.name)) {
        mat.transparent = true;
        m.renderOrder = 3;
        return;
      }
      // 부품: 본 메시는 불투명으로 남기고(그늘 계산에서 빠지면 뒤쪽 그늘이 비쳐 보인다) 같은 모양만 나중에 겹쳐 그린다
      const over = mat.clone();
      over.transparent = true;
      const twin = new THREE.Mesh(m.geometry, over);
      twin.name = `${m.name}Over`;
      twin.receiveShadow = true;
      twin.renderOrder = 3;
      setMM(twin, { kind: 'flow' }); // 검사·지시선에서 뺀다
      m.add(twin);
    });
  });
}

export default function buildM449(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let st = state449(0);
  g.add(displayStand());

  // ── 뒤 기둥 · 뒤판 · 앞 유리 ──
  const post = mesh(boxGeo(-0.6, -0.5, 0.18, 2.4, -0.25, -0.03), wood(0x7a5a3a));
  post.name = 'post';
  const backPlate = mesh(poly(BACK_POLY, -0.03, 0), paint(0xc8ccd2));
  backPlate.name = 'backPlate';
  const frontGlass = mesh(poly(BACK_POLY, 0.282, 0.29), clearGlass(0xcfe8ff, 0.03));
  frontGlass.name = 'frontGlass';
  frontGlass.castShadow = false;
  g.add(post, backPlate, frontGlass);

  // ── 단면 벽(무쇠) ──
  const wall = (name: string, list: V2[][]): void => {
    const m = mesh(polys(list, 0, 0.28), castIron());
    m.name = name;
    g.add(m);
  };
  wall('bodyWallL', [[[-0.73, 0.9], [-0.7, 0.9], [-0.7, 2.05], [-0.73, 2.05]]]);
  wall('bodyWallR', [[[-0.4, 0.9], [-0.37, 0.9], [-0.37, 1.82], [0.13, 1.82], [0.13, 2.36], [0.1, 2.36], [0.1, 1.85], [-0.4, 1.85]]]);
  wall('pipeWallL', [[[-0.09, 2.1], [-0.06, 2.1], [-0.06, 2.36], [-0.09, 2.36]]]);
  wall('chamberWalls', [rect(-0.15, -0.12, 2.4, 2.62), rect(0.16, 0.19, 2.4, 2.62)]);
  wall('chamberTop', [rect(-0.15, -0.06, 2.62, 2.66), rect(0.1, 0.19, 2.62, 2.66)]);
  wall('mainWalls', [
    rect(-0.09, -0.06, 2.66, 3.06),
    rect(0.1, 0.13, 2.66, 2.92),
    rect(0.1, 0.13, 3.03, 3.06),
    rect(-0.09, 0.13, 3.06, 3.09)
  ]);
  wall('spoutPlates', [
    [[0.13, 2.92], [0.45, 2.8636], [0.45, 2.8336], [0.13, 2.89]],
    [[0.13, 3.03], [0.45, 2.9736], [0.45, 3.0036], [0.13, 3.06]]
  ]);

  // ── 자리판 · 덮개판(눕힌 판) ──
  const footSeat = mesh(plate(-0.76, -0.34, 0, 0.28, XC, ZC, 0.07, 0.85, 0.9), castIron());
  footSeat.name = 'footSeat';
  const cover = mesh(plate(-0.76, -0.06, 0, 0.28, XC, ZC, 0.021, 2.05, 2.1), castIron());
  cover.name = 'cover';
  const outletSeat = mesh(plate(-0.15, 0.19, 0, 0.28, 0.02, ZC, 0.06, 2.36, 2.4), castIron());
  outletSeat.name = 'outletSeat';
  g.add(footSeat, cover, outletSeat);

  // ── 패킹 상자 ──
  const stuffingBox = mesh(vTube(0.045, 0.07, 2.1, 2.2, XC, ZC), brass());
  stuffingBox.name = 'stuffingBox';
  const packingRope = mesh(vTube(0.021, 0.0448, 2.1, 2.2, XC, ZC), rubber({ color: 0x3b2a1e }));
  packingRope.name = 'packingRope';
  const gland = mesh(vTube(0.021, 0.085, 2.2, 2.24, XC, ZC), steel());
  gland.name = 'gland';
  g.add(stuffingBox, packingRope, gland);

  // ── 흡입관(0.6 이상이라 지시선 대상 유지) ──
  const suctionPipe = mesh(vTube(0.07, 0.085, 0.3, 0.85, XC, ZC), glass(0xcfe8ff, 0.6));
  suctionPipe.name = 'suctionPipe';
  suctionPipe.castShadow = false;
  g.add(suctionPipe);

  // ── 아래 밸브 · 출구 밸브(핀 중심에서 회전) ──
  const footValve = flapValve('footValve', 'footFlap', 'footKnob', 0xd8432f);
  footValve.position.set(PIN_F[0], PIN_F[1], 0);
  const outletValve = flapValve('outletValve', 'outletFlap', 'outletKnob', 0xe07b1f);
  outletValve.position.set(PIN_O[0], PIN_O[1], 0);
  const pin = (name: string, p: [number, number]): THREE.Mesh => {
    const m = mesh(zRod(0.008, -0.002, 0.286, 0, 0, 16), steel());
    m.name = name;
    m.position.set(p[0], p[1], 0);
    return m;
  };
  g.add(footValve, outletValve, pin('footPin', PIN_F), pin('outletPin', PIN_O));

  // ── 피스톤 묶음(로컬 y 0 = 피스톤 밑면) ──
  const pistonGroup = new THREE.Group();
  pistonGroup.name = 'pistonGroup';
  g.add(pistonGroup);
  const piston = mesh(plate(-0.695, -0.405, 0.004, 0.276, XC, ZC, 0.07, 0, 0.12), brass());
  piston.name = 'piston';
  const packing = mesh(
    merge([boxGeo(-0.6995, -0.695, 0.03, 0.09, 0.004, 0.276), boxGeo(-0.405, -0.4005, 0.03, 0.09, 0.004, 0.276)]),
    rubber({ color: 0x3b2a1e })
  );
  packing.name = 'packing';
  const bucketLugs = mesh(merge([boxGeo(-0.66, -0.63, 0.12, 0.142, 0.004, 0.011), boxGeo(-0.66, -0.63, 0.12, 0.142, 0.269, 0.276)]), brass());
  bucketLugs.name = 'bucketLugs';
  const bucketPin = mesh(zRod(0.008, 0.004, 0.276, 0, 0, 16), steel());
  bucketPin.name = 'bucketPin';
  bucketPin.position.set(-0.645, 0.129, 0);
  const bucketValve = flapValve('bucketValve', 'bucketFlap', 'bucketKnob', 0xd8432f);
  bucketValve.position.set(-0.645, 0.129, 0);

  const arc = zExt(annularSector(0.11, 0.135, 0, Math.PI), 0.12, 0.16);
  arc.translate(XC, 0.22, 0);
  const eye = zRod(0.022, 0.118, 0.162, 0, 0, 24);
  eye.translate(XC, 0.3425, 0);
  const yoke = mesh(merge([boxGeo(-0.685, -0.66, 0.12, 0.22, 0.12, 0.16), boxGeo(-0.44, -0.415, 0.12, 0.22, 0.12, 0.16), arc, eye]), steel());
  yoke.name = 'yoke';

  const rodGeo = lathe(rodProfile(0.02, 0.3425, 1.2985), 24);
  rodGeo.translate(XC, 0, ZC);
  const pumpRod = mesh(rodGeo, steel());
  pumpRod.name = 'pumpRod';
  const rodHandle = mesh(boxGeo(-0.7, -0.4, 1.2925, 1.3325, 0.1, 0.18), wood(0x7a5a3a));
  rodHandle.name = 'rodHandle';
  pistonGroup.add(piston, packing, bucketLugs, bucketPin, bucketValve, yoke, pumpRod, rodHandle);

  // ── 우물 통 · 받는 통 ──
  const tubGeo = (x0: number, x1: number): THREE.BufferGeometry =>
    merge([
      boxGeo(x0, x1, 0.18, 0.21, -0.02, 0.48),
      boxGeo(x0 + 0.03, x1 - 0.03, 0.21, 0.7, -0.02, 0.01),
      boxGeo(x0, x0 + 0.03, 0.21, 0.7, -0.02, 0.48),
      boxGeo(x1 - 0.03, x1, 0.21, 0.7, -0.02, 0.48)
    ]);
  const well = mesh(tubGeo(-0.95, -0.15), wood(0x8a6a48));
  well.name = 'well';
  const wellFront = mesh(boxGeo(-0.92, -0.18, 0.21, 0.7, 0.45, 0.48), clearGlass(0xcfe8ff, 0.06));
  wellFront.name = 'wellFront';
  wellFront.castShadow = false;
  const tank = mesh(tubGeo(0.5, 1.2), wood(0x9a7448));
  tank.name = 'tank';
  const tankFront = mesh(boxGeo(0.53, 1.17, 0.21, 0.7, 0.45, 0.48), clearGlass(0xcfe8ff, 0.06));
  tankFront.name = 'tankFront';
  tankFront.castShadow = false;
  g.add(well, wellFront, tank, tankFront);

  // ── 물 ──
  const wellWater = waterBox(-0.918, -0.182, 0.212, 0.6, 0.012, 0.448, 'wellWater');
  const tankWater = waterBox(0.532, 1.168, 0.212, 0.55, 0.012, 0.448, 'tankWater');
  const pwGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.6, 32);
  const pipeWater = mesh(pwGeo, clearGlass(0x2f8fe0, 0.6));
  pipeWater.name = 'pipeWater';
  pipeWater.renderOrder = 2; // 흡입관 겉보다 나중에 그려 속의 물이 또렷하게
  setMM(pipeWater, { kind: 'flow' });
  pipeWater.position.set(XC, 0.6, ZC);
  pipeWater.castShadow = false;
  const waterBelow = waterBox(-0.698, -0.402, 0.898, 1.082, 0.003, 0.277, 'waterBelow');
  const waterAboveA = waterBox(-0.698, -0.402, 1.2, 2.048, 0.003, 0.277, 'waterAbove');
  const waterAboveB = waterBox(-0.403, 0.098, 1.852, 2.048, 0.003, 0.277, 'waterAboveChannel');
  const waterAboveC = waterBox(-0.058, 0.098, 2.05, 2.358, 0.003, 0.277, 'waterAbovePipe');
  const holeWater = mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.04, 32), clearGlass(0x2f8fe0, 0.6));
  holeWater.name = 'waterAboveHole';
  setMM(holeWater, { kind: 'flow' });
  holeWater.position.set(0.02, 2.38, ZC);
  holeWater.castShadow = false;
  const waterHighChamber = waterBox(-0.118, 0.158, 2.402, 2.618, 0.003, 0.277, 'waterHigh');
  const waterHighPipe = waterBox(-0.058, 0.098, 2.62, 2.97, 0.003, 0.277, 'waterHighPipe');
  const spoutWater = mesh(new THREE.BufferGeometry(), clearGlass(0x2f8fe0, 0.6));
  spoutWater.name = 'spoutWater';
  setMM(spoutWater, { kind: 'flow' });
  spoutWater.castShadow = false;
  g.add(wellWater, tankWater, pipeWater, waterBelow, waterAboveA, waterAboveB, waterAboveC, holeWater, waterHighChamber, waterHighPipe, spoutWater);
  let spoutH = -1;
  const setSpout = (h: number): void => {
    const hh = Math.round(h * 2000) / 2000;
    if (hh === spoutH) return;
    spoutH = hh;
    spoutWater.geometry.dispose();
    spoutWater.geometry = zExt(
      shapeFrom([[0.098, 2.918], [0.13, 2.918], [0.45, 2.8616], [0.45, 2.8636 + hh], [0.13, 2.92 + hh], [0.098, 2.92 + hh]]),
      0.003,
      0.277
    );
  };

  // ── 물 입자 · 떨어지는 물 ──
  const dotGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const dotMat = glow(0xd8f2ff, 0.6);
  const dots: THREE.Mesh[] = [];
  for (let i = 0; i < 28; i++) {
    const m = mesh(dotGeo, dotMat);
    m.name = 'waterDots';
    setMM(m, { kind: 'flow' }); // 흐름 표시용 점
    m.castShadow = false;
    dots.push(m);
    g.add(m);
  }
  const falls: THREE.Mesh[] = [];
  for (let j = 0; j < 10; j++) {
    const m = mesh(dotGeo, dotMat);
    m.name = 'fallDots';
    setMM(m, { kind: 'flow' });
    m.castShadow = false;
    falls.push(m);
    g.add(m);
  }

  // ── 흐름 화살표 셋 ──
  const arrowSuction = arrow449(0.25);
  arrowSuction.name = 'arrowSuction';
  arrowSuction.position.set(-0.4, 0.45, 0.32);
  const arrowOutlet = arrow449(0.25);
  arrowOutlet.name = 'arrowOutlet';
  arrowOutlet.position.set(0.25, 2.3, 0.32);
  const arrowPiston = arrow449(0.16);
  arrowPiston.name = 'arrowPiston';
  arrowPiston.position.set(-0.3, 1.14, 0.32);
  g.add(arrowSuction, arrowOutlet, arrowPiston);

  crispInWater(g, ['footValve', 'outletValve', 'footPin', 'outletPin', 'pistonGroup', 'waterDots', 'fallDots']);

  // ── 이름표 열(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('피스톤 막대', v3(-1.46, 2.85, 0.5)), 'pumpRod'),
    leaderTo(tag('패킹 상자', v3(-1.5, 2.45, 0.5)), 'stuffingBox'),
    leaderTo(tag('피스톤 밸브', v3(-1.46, 1.85, 0.5)), 'bucketFlap'),
    leaderTo(tag('피스톤', v3(-1.5, 1.45, 0.5)), 'piston'),
    leaderTo(tag('아래 밸브', v3(-1.5, 1.05, 0.5)), 'footFlap'),
    leaderTo(tag('흡입관', v3(-1.5, 0.68, 0.5)), 'suctionPipe'),
    leaderTo(tag('우물', v3(-1.5, 0.3, 0.6)), 'well'),
    leaderTo(tag('출구 밸브', v3(1.3, 2.4, 0.5)), 'outletFlap'),
    leaderTo(tag('올림관', v3(1.1, 3.02, 0.5)), 'mainWalls'),
    leaderTo(tag('받는 통', v3(1.5, 0.95, 0.5)), 'tank')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const apply = (): void => {
    st = state449(t);
    const { pb, v, phiF, phiB, phiO, q, L } = st;
    pistonGroup.position.y = pb;
    footValve.rotation.z = phiF * DEG;
    outletValve.rotation.z = phiO * DEG;
    bucketValve.rotation.z = phiB * DEG;

    setSpanY(waterBelow, 0.898, pb + 0.002);
    setSpanY(waterAboveA, pb + 0.118, 2.048);
    setSpanY(waterHighPipe, 2.62, L);
    const h = 0.05 * q;
    if (q < 0.02) spoutWater.visible = false;
    else {
      spoutWater.visible = true;
      setSpout(h);
    }

    st.dots.forEach((d, i) => {
      dots[i]!.position.set(d.pos[0], d.pos[1], d.pos[2]);
      dots[i]!.visible = d.visible;
    });
    st.falls.forEach((d, j) => {
      falls[j]!.position.set(d.pos[0], d.pos[1], d.pos[2]);
      falls[j]!.visible = d.visible;
    });

    arrowSuction.visible = v > 0.02;
    arrowOutlet.visible = v > 0.02;
    arrowPiston.visible = Math.abs(v) >= 0.02;
    if (arrowPiston.visible) {
      // 위로 올라갈 때는 pb + 0.06 에서 위로, 내려갈 때는 같은 점에서 아래로(길이 0.16)
      arrowPiston.position.y = pb + 0.06;
      arrowPiston.rotation.z = v > 0 ? 0 : Math.PI;
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [0.12, 1.85, 5.2], target: [0.12, 1.65, 0.14] },
    notes: () => [
      { label: '피스톤', value: st.v > 0.02 ? '올라감' : st.v < -0.02 ? '내려감' : '멈춤' },
      { label: '아래·출구 밸브', value: st.phiF > 1 ? '열림' : '닫힘' },
      { label: '피스톤 밸브', value: st.phiB > 1 ? '열림' : '닫힘' },
      { label: '올림관 물', value: st.phiO > 1 ? '올라가는 중' : '덮개가 붙듦' },
      {
        label: '메모',
        value:
          '448 과 같이 올라갈 때 대기압이 물을 밀어 올리고 내려갈 때 물이 피스톤 위로 넘어간다. 통 위가 막혀 있고 막대는 패킹 상자로 새지 않게 지나므로, 피스톤 위의 물은 출구 덮개를 밀어 열고 올림관으로 올라간다. 내려갈 때 출구 덮개가 닫혀 관 속 물기둥을 붙들므로 관을 얼마든지 높일 수 있다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
