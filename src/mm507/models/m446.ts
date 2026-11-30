// 446 데콜의 진동 물기둥(2) — 움직이는 부품은 하나도 없고 물만 움직인다.
// 판 위에서 저절로 자란 물 원뿔이 구멍을 막으면 위 통의 물이 저수 면보다 솟고, 높아진 물이 원뿔을 무너뜨리면 다시 흘러내린다(주기 7.19 초).
// 설계표 docs/mm507-sheets/446.md · 키트 kit/k446.ts. 물 모양·입자는 모두 시간 t 만의 함수.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import {
  JET_Y,
  K446,
  N_DOTS,
  state446,
  surfaceAt446,
  type State446
} from '../kit/k446';
import { brass, castIron, copper, glass, glow, paint, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const { X: CX, Z: CZ } = K446;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** xy 다각형을 z0 ~ z1 로 압출 */
function polyGeo(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shapeFrom(pts), { depth: z1 - z0, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, z0);
  return g;
}

/** (x, z) 직사각에 둥근 구멍을 뚫은 판 — 윗면 높이 yTop, 두께 아래로 */
function holedPlate(x0: number, x1: number, z0: number, z1: number, hr: number, yTop: number, thick: number): THREE.BufferGeometry {
  const shape = shapeFrom([
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1]
  ]);
  shape.holes.push(circlePath(CX, CZ, hr));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 48 });
  g.rotateX(Math.PI / 2); // 도형의 둘째 좌표 → +z, 두께 → 아래(−y)
  g.translate(0, yTop, 0);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 흐름 화살표: 원기둥 r 0.012 + 원뿔 r 0.035 · 길이 0.08, z 0.69 */
function arrow446(x0: number, y0: number, x1: number, y1: number): THREE.Group {
  const g = new THREE.Group();
  const dir = v(x1 - x0, y1 - y0, 0);
  const len = dir.length();
  dir.normalize();
  const mat = glow(0x2f7fd8, 0.9);
  const shaftLen = len - 0.08;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, shaftLen, 12), mat);
  shaft.position.set(0, shaftLen / 2, 0);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 16), mat);
  cone.position.set(0, shaftLen + 0.04, 0);
  const holder = new THREE.Group();
  holder.add(shaft, cone);
  holder.quaternion.setFromUnitVectors(v(0, 1, 0), dir);
  holder.position.set(x0, y0, 0.69);
  g.add(holder);
  g.userData.mm = { kind: 'arrow' };
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  return g;
}

// ── 위 통 물기둥: 위 끝이 곡선인 각기둥. 꼭짓점 y 만 매 프레임 고친다 ──
const NX = 24;
const CX0 = -0.033;
const CX1 = 0.533;
const CY0 = 2.072;
const CZ0 = -0.097;
const CZ1 = 0.647;

function makeColumnGeo(): { geo: THREE.BufferGeometry; update: (h: number) => void } {
  const nv = 6 * (NX + 1) + 12;
  const pos = new Float32Array(nv * 3);
  const idx: number[] = [];
  const F = 0;
  const B = 2 * (NX + 1);
  const T = 4 * (NX + 1);
  const BT = 6 * (NX + 1);
  const LT = BT + 4;
  const RT = BT + 8;
  for (let k = 0; k < NX; k++) {
    const b0 = F + 2 * k;
    const b1 = F + 2 * (k + 1);
    idx.push(b0, b1, b1 + 1, b0, b1 + 1, b0 + 1);
    const c0 = B + 2 * k;
    const c1 = B + 2 * (k + 1);
    idx.push(c0, c1 + 1, c1, c0, c0 + 1, c1 + 1);
    const a0 = T + 2 * k;
    const a1 = T + 2 * (k + 1);
    idx.push(a0, a0 + 1, a1 + 1, a0, a1 + 1, a1);
  }
  idx.push(BT, BT + 1, BT + 2, BT, BT + 2, BT + 3);
  idx.push(LT, LT + 2, LT + 1, LT, LT + 3, LT + 2);
  idx.push(RT, RT + 1, RT + 2, RT, RT + 2, RT + 3);
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', attr);
  geo.setIndex(idx);
  const set = (i: number, x: number, y: number, z: number): void => {
    attr.setXYZ(i, x, y, z);
  };
  const update = (h: number): void => {
    for (let k = 0; k <= NX; k++) {
      const x = CX0 + ((CX1 - CX0) * k) / NX;
      const y = surfaceAt446(x, h);
      set(F + 2 * k, x, CY0, CZ1);
      set(F + 2 * k + 1, x, y, CZ1);
      set(B + 2 * k, x, CY0, CZ0);
      set(B + 2 * k + 1, x, y, CZ0);
      set(T + 2 * k, x, y, CZ0);
      set(T + 2 * k + 1, x, y, CZ1);
    }
    set(BT, CX0, CY0, CZ0);
    set(BT + 1, CX1, CY0, CZ0);
    set(BT + 2, CX1, CY0, CZ1);
    set(BT + 3, CX0, CY0, CZ1);
    const yl = surfaceAt446(CX0, h);
    const yr = surfaceAt446(CX1, h);
    set(LT, CX0, CY0, CZ0);
    set(LT + 1, CX0, yl, CZ0);
    set(LT + 2, CX0, yl, CZ1);
    set(LT + 3, CX0, CY0, CZ1);
    set(RT, CX1, CY0, CZ0);
    set(RT + 1, CX1, yr, CZ0);
    set(RT + 2, CX1, yr, CZ1);
    set(RT + 3, CX1, CY0, CZ1);
    attr.needsUpdate = true;
    geo.computeVertexNormals();
  };
  update(0);
  geo.computeBoundingSphere();
  return { geo, update };
}

// ── 물줄기: 축선 C 둘레 회전체. 점(반지름)만 매 프레임 고친다 ──
const JSEG = 48;

function makeJetGeo(): { geo: THREE.BufferGeometry; update: (radii: number[]) => void } {
  // 아래(1.252)에서 위(2.07)로: 축 점, 반지름 8 곳, 축 점
  const ys: number[] = [JET_Y[7]!, ...[...JET_Y].reverse(), JET_Y[0]!];
  const P = ys.length;
  const pos = new Float32Array((JSEG + 1) * P * 3);
  const nor = new Float32Array((JSEG + 1) * P * 3);
  const idx: number[] = [];
  for (let i = 0; i < JSEG; i++) {
    for (let j = 0; j < P - 1; j++) {
      const a = i * P + j;
      const b = (i + 1) * P + j;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3);
  const na = new THREE.BufferAttribute(nor, 3);
  geo.setAttribute('position', pa);
  geo.setAttribute('normal', na);
  geo.setIndex(idx);
  const update = (radii: number[]): void => {
    const rs: number[] = [0, ...[...radii].reverse(), 0];
    for (let i = 0; i <= JSEG; i++) {
      const phi = (i / JSEG) * Math.PI * 2;
      const sn = Math.sin(phi);
      const cs = Math.cos(phi);
      for (let j = 0; j < P; j++) {
        const r = rs[j]!;
        const o = i * P + j;
        pa.setXYZ(o, r * sn, ys[j]!, r * cs);
        const j0 = Math.max(0, j - 1);
        const j1 = Math.min(P - 1, j + 1);
        const tr = rs[j1]! - rs[j0]!;
        const ty = ys[j1]! - ys[j0]!;
        const len = Math.hypot(tr, ty) || 1;
        const nr = ty / len;
        const ny = -tr / len;
        na.setXYZ(o, nr * sn, ny, nr * cs);
      }
    }
    pa.needsUpdate = true;
    na.needsUpdate = true;
  };
  update(new Array<number>(8).fill(0.1));
  geo.boundingSphere = new THREE.Sphere(v(0, 1.66, 0), 0.9);
  return { geo, update };
}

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
      // 부품: 본 메시는 불투명으로 남기고(그늘 계산에서 빠지면 뒤쪽 그늘이 비쳐 보인다) 같은 모양만 나중에 겹쳐 그린다
      const over = (m.material as THREE.Material).clone();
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

export default function buildM446(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let st: State446 = state446(0);
  g.add(displayStand());

  const iron = (): THREE.Material => castIron();
  const woodPost = (): THREE.Material => wood(0x7a5a3a);

  // ── 기둥·발 ──
  g.add(named(mesh(boxGeo(0.15, 0.35, 0.18, 3.0, -0.25, -0.13), woodPost()), 'rearPost'));
  g.add(named(mesh(boxGeo(-1.4, -1.3, 0.18, 2.49, 0.17, 0.37), woodPost()), 'troughPost'));
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-0.2, -0.1, 0.18, 0.32, 0.0, 0.55),
          boxGeo(0.5, 0.6, 0.18, 0.32, 0.0, 0.55),
          boxGeo(1.5, 1.6, 0.18, 0.32, 0.0, 0.55)
        ]),
        wood(0x7a5a3a)
      ),
      'feet'
    )
  );

  // ── 뒤판 둘 · 앞 유리 둘 ──
  const upperPoly: V2[] = [
    [-1.59, 2.49],
    [-0.075, 2.49],
    [-0.075, 2.03],
    [0.575, 2.03],
    [0.575, 3.075],
    [-1.59, 3.075]
  ];
  const lowerPoly: V2[] = [
    [-0.28, 0.32],
    [1.7, 0.32],
    [1.7, 0.66],
    [0.85, 0.66],
    [0.85, 1.54],
    [-0.28, 1.54]
  ];
  g.add(named(mesh(polyGeo(upperPoly, -0.13, -0.1), paint(0xc8ccd2)), 'upperBack'));
  g.add(named(mesh(polyGeo(lowerPoly, -0.13, -0.1), paint(0xc8ccd2)), 'lowerBack'));
  // 유리는 벽 앞면(0.65)에 0.002 묻어 같은 면 겹침을 피한다
  g.add(named(mesh(polyGeo(upperPoly, 0.648, 0.66), clearGlass(0xcfe8ff, 0.04)), 'upperGlass'));
  g.add(named(mesh(polyGeo(lowerPoly, 0.648, 0.66), clearGlass(0xcfe8ff, 0.03)), 'lowerGlass'));

  // ── 단면 벽(무쇠) ──
  const Z0 = -0.1;
  const Z1 = 0.65;
  g.add(
    named(mesh(merge([boxGeo(-1.59, -0.035, 2.49, 2.53, Z0, Z1), boxGeo(-1.59, -1.55, 2.53, 3.075, Z0, Z1)]), iron()), 'trough')
  );
  g.add(
    named(mesh(merge([boxGeo(-0.075, -0.035, 2.03, 2.49, Z0, Z1), boxGeo(0.535, 0.575, 2.03, 3.075, Z0, Z1)]), iron()), 'upperTube')
  );
  g.add(named(mesh(holedPlate(-0.035, 0.535, Z0, Z1, 0.115, 2.07, 0.04), iron()), 'upperFloor'));
  g.add(
    named(
      mesh(
        merge([boxGeo(-0.28, -0.24, 0.36, 1.5, Z0, Z1), boxGeo(0.81, 0.85, 0.66, 1.5, Z0, Z1), boxGeo(0.81, 1.7, 0.62, 0.66, Z0, Z1)]),
        iron()
      ),
      'lowerTube'
    )
  );
  g.add(named(mesh(boxGeo(-0.28, 1.7, 0.32, 0.36, Z0, Z1), iron()), 'lowerFloor'));
  g.add(named(mesh(holedPlate(-0.28, 0.85, Z0, Z1, 0.235, 1.54, 0.04), iron()), 'lowerLid'));

  // ── 둥근 판 · 잘록한 기둥 ──
  const plateGeo = new THREE.CylinderGeometry(0.255, 0.255, 0.04, 64);
  const conePlate = named(mesh(plateGeo, paint(0xf2b619)), 'conePlate');
  conePlate.position.set(CX, 1.23, CZ);
  g.add(conePlate);
  const stem = named(
    mesh(
      lathe(
        [
          [0, 0.358],
          [0.08, 0.358],
          [0.05, 0.55],
          [0.045, 0.8],
          [0.05, 1.05],
          [0.075, 1.215],
          [0, 1.215]
        ],
        48
      ),
      brass()
    ),
    'plateStem'
  );
  stem.position.set(CX, 0, CZ);
  g.add(stem);

  // ── 물 공급관 · 붙임 팔 ──
  const pipe = named(mesh(lathe(tubeProfile(0.035, 0.05, 2.93, 3.25), 40), copper()), 'supplyPipe');
  pipe.position.set(-1.45, 0, CZ);
  g.add(pipe);
  g.add(named(mesh(boxGeo(-1.48, -1.42, 3.0, 3.06, -0.105, 0.23), iron()), 'supplyArm'));

  // ── 저수 면 눈금 ──
  g.add(
    named(
      mesh(merge([boxGeo(0.59, 0.74, 2.745, 2.755, 0.6, 0.64), boxGeo(0.57, 0.6, 2.72, 2.78, 0.6, 0.64)]), paint(0xd8432f)),
      'headMark'
    )
  );

  // ── 물 ──
  g.add(named(mesh(boxGeo(-1.548, -0.037, 2.532, 2.75, -0.097, 0.647), clearGlass(0x2f8fe0, 0.65)), 'troughWater'));
  // 이름표 지시선 대상(반투명 0.6 미만은 빠짐)이라 기둥 물·아랫물길 물은 0.6
  const col = makeColumnGeo();
  const columnWater = named(mesh(col.geo, clearGlass(0x2f8fe0, 0.65)), 'columnWater');
  columnWater.frustumCulled = false;
  columnWater.castShadow = false;
  g.add(columnWater);
  const jet = makeJetGeo();
  const jetWater = named(mesh(jet.geo, glass(0x7fd4ff, 0.8)), 'jetWater');
  jetWater.position.set(CX, 0, CZ);
  jetWater.frustumCulled = false;
  jetWater.castShadow = false;
  g.add(jetWater);
  // 물기둥 꼭대기의 흰 물거품 — 물 면과 함께 오르내려 높이가 잘 보이고 '솟은 물기둥' 지시선이 따라감
  const crestGeo = merge(
    [-0.06, 0, 0.06].map((x, i) => {
      const s = new THREE.SphereGeometry(0.026 + 0.008 * (i % 2), 14, 10);
      s.scale(1, 0.5, 1);
      s.translate(x, 0, 0);
      return s;
    })
  );
  const crest = named(mesh(crestGeo, glow(0xf2fbff, 0.7)), 'columnCrest');
  crest.castShadow = false;
  crest.position.set(CX, 2.75, 0.6);
  g.add(crest);
  // 원뿔 꼭대기: 밑면(y 2.07)을 지렛점으로 s 배 — 밑면은 물줄기 윗 끝(2.07)과 겹치지 않게 0.002 묻음
  const coneBase = new THREE.Group();
  coneBase.position.set(CX, 2.068, CZ);
  const coneTip = named(mesh(new THREE.ConeGeometry(0.112, 0.63, 32), glass(0xe8f8ff, 0.85)), 'coneTip');
  coneTip.renderOrder = 2; // 위 통 물속에서도 원뿔 꼭대기가 또렷이 보이게
  coneTip.position.y = 0.315;
  coneTip.castShadow = false;
  coneBase.add(coneTip);
  g.add(coneBase);
  const curtain = named(mesh(lathe(tubeProfile(0.262, 0.27, 0.548, 1.25), 64), clearGlass(0x3a9fe8, 0.18)), 'curtainWater');
  curtain.position.set(CX, 0, CZ);
  curtain.castShadow = false;
  g.add(curtain);
  const poolPoly: V2[] = [
    [-0.238, 0.362],
    [1.7, 0.362],
    [1.7, 0.55],
    [-0.238, 0.55]
  ];
  const poolWater = named(mesh(polyGeo(poolPoly, -0.097, 0.647), clearGlass(0x2f8fe0, 0.62)), 'poolWater');
  poolWater.castShadow = false;
  g.add(poolWater);

  // ── 물 입자(표시용) ──
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 10, 8), glow(0xd8f2ff, 0.7), N_DOTS);
  dots.name = 'waterDots';
  dots.frustumCulled = false;
  dots.castShadow = false;
  g.add(dots);
  const mtx = new THREE.Matrix4();
  const hide = new THREE.Matrix4();

  // ── 흐름 화살표 ──
  const arrowIn = named(arrow446(-0.95, 2.62, -0.65, 2.62), 'arrowIn');
  const arrowUp = named(arrow446(0.42, 2.25, 0.42, 2.55), 'arrowUp');
  const arrowDown = named(arrow446(0.42, 1.95, 0.42, 1.68), 'arrowDown');
  const arrowOut = named(arrow446(1.05, 0.46, 1.4, 0.46), 'arrowOut');
  g.add(arrowIn, arrowUp, arrowDown, arrowOut);

  crispInWater(g, ['conePlate', 'plateStem']);

  // ── 이름표 8 ──
  g.add(
    leaderTo(tag('저수 물길', v(-0.95, 2.25, 0.72)), 'trough'),
    leaderTo(tag('위 통', v(1.05, 2.35, 0.7)), 'upperTube'),
    leaderTo(tag('솟은 물기둥', v(1.25, 2.95, 0.7)), 'columnCrest'),
    leaderTo(tag('물 원뿔', v(0.95, 1.86, 0.7)), 'jetWater'),
    leaderTo(tag('둥근 판', v(-0.95, 1.3, 0.7)), 'conePlate'),
    leaderTo(tag('아래 통', v(-0.95, 0.85, 0.7)), 'lowerTube'),
    leaderTo(tag('내보내는 물길', v(1.52, 1.05, 0.72)), 'poolWater'),
    leaderTo(tag('물 공급관', v(-0.75, 3.1, 0.5)), 'supplyPipe')
  );

  // ── 자세: 시간 t 만의 함수 ──
  const apply = (): void => {
    st = state446(t);
    col.update(st.h);
    crest.position.y = surfaceAt446(CX, st.h);
    jet.update(st.jetRadii);
    const sTip = st.s;
    coneBase.visible = sTip >= 0.03;
    coneBase.scale.setScalar(Math.max(sTip, 1e-4));
    curtain.visible = st.q > 0.05;
    arrowUp.visible = st.dhdt > 0.01;
    arrowDown.visible = st.q > 0.5;
    for (let i = 0; i < N_DOTS; i++) {
      const p = st.dots[i]!;
      if (p.vis) {
        mtx.makeTranslation(p.x, p.y, p.z);
        dots.setMatrixAt(i, mtx);
      } else {
        hide.compose(v(p.x, p.y, p.z), new THREE.Quaternion(), v(0, 0, 0));
        dots.setMatrixAt(i, hide);
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.05, 2.0, 5.4], target: [0.05, 1.65, 0.27] },
    notes: () => {
      const { s, h, building } = st;
      return [
        {
          label: '상태',
          value: s > 0.99 ? '원뿔이 막음(446)' : building ? '원뿔이 자람' : s > 0.01 ? '원뿔이 무너짐' : '흘러내림(445)'
        },
        { label: '위 통 물', value: h > 0.01 ? '저수 면보다 높음' : h < -0.01 ? '저수 면보다 낮음' : '저수 면과 같음' },
        { label: '움직이는 부품', value: '없음(물만)' },
        { label: '물 원뿔', value: '원뿔을 만드는 부품은 없다. 원문에는 물이 판 위에서 저절로 점점 원뿔이 된다고 나온다. 물은 모래처럼 가만히 쌓이지 않으므로, 위에서 물이 계속 떨어져야 원뿔이 유지된다' },
        {
          label: '메모',
          value:
            '물은 늘 같은 빠르기로 들어온다. 판 위의 물 원뿔이 구멍을 막으면 나갈 길을 잃은 물이 위 통에서 저수 면보다 높이 솟고, 높아진 물이 원뿔을 무너뜨리면 다시 흘러내린다. 보는 방법을 위해 빠르기는 골라 정한 값이다'
        }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
