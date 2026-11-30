// 461 진자 물받이 홈통 — 지그재그로 이은 홈통이 축에서 시계추처럼 ±26° 흔들린다.
// 흔들릴 때마다 한쪽 무리의 홈통이 내리막이 되어 상자의 물이 다음 상자로 흐르고, 덮개(판 밸브)가 되돌아가는 길을 막아
// 한 번에 한 단씩 올라가 열린 끝에서 물받이로 쏟아진다. 아래 국자는 물통 물을 뜬다.
// 설계표 docs/mm507-sheets/461.md · 키트 kit/k461.ts. 흔들림 각 θ = 26°·sin(2πt/6) 하나만 시간표, 나머지는 θ 와 t 의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { zExt } from '../kit/k336';
import {
  DEG461,
  K461,
  box461,
  boxWater461,
  fillPrism461,
  flapGeo461,
  flowArrow461,
  gutter461,
  openRim461,
  prismGeo461,
  state461,
  theta461,
  vm461,
  vp461,
  yk461,
  type State461
} from '../kit/k461';
import { brass, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);
const { PIVOT_Y, TILT, W, LEN, LEN_TOP } = K461;
const PY = PIVOT_Y;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

function cylZ(r: number, z0: number, z1: number, segs = 48): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 2D 회전 */
const rot = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

const N_PIPE_DOTS = 12 * 9;
const N_POUR = 32;

export default function buildM461(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let st: State461 = state461(0);
  g.add(displayStand());

  // ── 물통(앞만 유리) ──
  const tank = named(
    mesh(
      merge([
        boxGeo(-1.33, 1.33, 0.18, 0.21, -0.25, 0.45),
        boxGeo(-1.33, -1.3, 0.21, 0.7, -0.25, 0.45),
        boxGeo(1.3, 1.33, 0.21, 0.7, -0.25, 0.45),
        boxGeo(-1.3, 1.3, 0.21, 0.7, -0.25, -0.22)
      ]),
      wood(0x7a5a3a)
    ),
    'tank'
  );
  const tankGlass = named(mesh(boxGeo(-1.3, 1.3, 0.21, 0.7, 0.42, 0.45), clearGlass(0xcfe8ff, 0.05)), 'tankGlass');
  tankGlass.castShadow = false;
  const tankWater = named(mesh(boxGeo(-1.298, 1.298, 0.212, 0.6, -0.218, 0.418), clearGlass(0x2f8fe0, 0.5)), 'tankWater');
  tankWater.castShadow = false;
  setMM(tankWater, { kind: 'flow' }); // 표시용 물 몸체(잠기는 국자·기둥과 겹쳐 보이는 것이 정상)
  const waterLine = named(mesh(boxGeo(-1.297, 1.297, 0.592, 0.6, 0.414, 0.4175), paint(0x1f6fd0)), 'waterLine');
  g.add(tank, tankGlass, tankWater, waterLine);

  // ── 뒤 기둥 · 축 핀 · 앞 마개 ──
  const postPts: V2[] = [
    [-0.1, 0.21],
    [-0.1, PY]
  ];
  for (let k = 1; k <= 18; k++) {
    const a = Math.PI * (1 - k / 18);
    postPts.push([0.1 * Math.cos(a), PY + 0.1 * Math.sin(a)]);
  }
  postPts.push([0.1, 0.21]);
  const postShape = shapeFrom(postPts);
  postShape.holes.push(circlePath(0, PY, 0.034));
  g.add(named(mesh(zExt(postShape, -0.2, -0.1), wood(0x5a4028)), 'post'));
  const pin = named(mesh(cylZ(0.032, -0.215, 0.105), steel()), 'pivotPin');
  pin.position.set(0, PY, 0);
  const pinCap = named(mesh(cylZ(0.055, 0.075, 0.099), steel()), 'pinCap');
  pinCap.position.set(0, PY, 0);
  g.add(pin, pinCap);

  // ── 흔들리는 묶음(원점 = 축) ──
  const swing = named(new THREE.Group(), 'swing');
  swing.position.set(0, PY, 0);
  g.add(swing);

  const spineShape = shapeFrom([
    [-0.04, -0.92],
    [0.04, -0.92],
    [0.04, 0.96],
    [-0.04, 0.96]
  ]);
  spineShape.holes.push(circlePath(0, 0, 0.034));
  swing.add(named(mesh(zExt(spineShape, -0.09, -0.038), darkSteel()), 'spine'));
  const hubShape = new THREE.Shape();
  hubShape.absarc(0, 0, 0.08, 0, Math.PI * 2, false);
  hubShape.holes.push(circlePath(0, 0, 0.034));
  swing.add(named(mesh(zExt(hubShape, -0.092, 0.07, 0, 48), brass()), 'hub'));
  const clampGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const yc = yk461(k) + 0.2009;
    clampGeos.push(boxGeo(-0.05, 0.05, yc - 0.03, yc + 0.03, 0.058, 0.092));
  }
  swing.add(named(mesh(merge(clampGeos), darkSteel()), 'clamps'));

  // ── 홈통 열둘 ──
  const green = 0x2f9e6e;
  const blue = 0x2f6db5;
  for (let k = 0; k <= 5; k++) {
    const top = k === 5;
    const h = gutter461(true, top ? LEN_TOP : LEN, top ? 'none' : 'L', `gutterH${k}`, green);
    if (top) h.position.set(-0.5779, 1.0771, 0);
    else h.position.set(-K461.IN_X, yk461(k) + K461.IN_DY, 0);
    h.rotation.z = -TILT;
    const d = gutter461(false, top ? LEN_TOP : LEN, top ? 'none' : 'R', `gutterD${k}`, blue);
    d.position.set(-K461.OUT_X, yk461(k) + K461.OUT_DY, 0);
    d.rotation.z = TILT;
    if (top) {
      h.add(openRim461(true, 0, 0.03, 'openEndRimL'));
      d.add(openRim461(false, LEN_TOP - 0.03, LEN_TOP, 'openEndRimR'));
    }
    swing.add(h, d);
  }

  // ── 상자 열 · 국자 · 덮개 · 상자 속 물 ──
  const orange = paint(0xd98a2b);
  const purple = paint(0x8a3fa0);
  const red = paint(0xd8432f);
  const pinMat = steel();
  const boxGlassMat = clearGlass(0xcfe8ff, 0.06);
  const waterMat = clearGlass(0x2f8fe8, 0.8);
  const boxCache = {
    boxR: box461(1, false),
    boxL: box461(-1, false),
    scoopR: box461(1, true),
    scoopL: box461(-1, true)
  };
  const flapG = { R: flapGeo461(1), L: flapGeo461(-1) };
  const prism = { R: prismGeo461(), L: prismGeo461() };
  const waters: { m: THREE.Mesh; side: 'R' | 'L' }[] = [];
  const flaps: { grp: THREE.Group; side: 'R' | 'L' }[] = [];
  for (let k = 0; k <= 5; k++) {
    for (const side of [1, -1] as const) {
      const S = side > 0 ? 'R' : 'L';
      const scoop = k === 0;
      const grp = new THREE.Group();
      grp.name = scoop ? `scoop${S}` : `box${S}${k}`;
      grp.position.set(side * W, yk461(k), 0);
      grp.rotation.z = -side * TILT;
      const geos = scoop ? (side > 0 ? boxCache.scoopR : boxCache.scoopL) : side > 0 ? boxCache.boxR : boxCache.boxL;
      const shell = mesh(geos.shell, scoop ? purple : orange);
      shell.name = scoop ? `scoopShell${S}` : `boxShell${S}${k}`;
      const front = mesh(geos.glass, boxGlassMat);
      front.castShadow = false;
      const water = new THREE.Mesh(prism[S], waterMat);
      water.name = `boxWater${S}${k}`;
      water.frustumCulled = false;
      water.visible = false;
      setMM(water, { kind: 'flow' });
      grp.add(shell, front, water);
      waters.push({ m: water, side: S });
      if (!scoop) {
        const fl = new THREE.Group();
        fl.name = `flap${S}${k}`;
        fl.position.set(side * -0.083, 0.094, 0);
        const plate = mesh(flapG[S].plate, red);
        plate.name = `flapPlate${S}${k}`;
        const fpin = mesh(flapG[S].pin, pinMat);
        fl.add(plate, fpin);
        grp.add(fl);
        flaps.push({ grp: fl, side: S });
      }
      swing.add(grp);
    }
  }

  // ── 물받이 둘 + 다리 ──
  const troughGeo = (s: 1 | -1): THREE.BufferGeometry => {
    const bx = (a: number, b: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
      s > 0 ? boxGeo(a, b, y0, y1, z0, z1) : boxGeo(-b, -a, y0, y1, z0, z1);
    return merge([
      bx(1.44, 1.98, 1.72, 1.75, -0.12, 0.32),
      bx(1.44, 1.47, 1.75, 2.02, -0.12, 0.32),
      bx(1.95, 1.98, 1.75, 2.02, -0.12, 0.32),
      bx(1.47, 1.95, 1.75, 2.02, -0.12, -0.09),
      bx(1.47, 1.95, 1.75, 2.02, 0.29, 0.32)
    ]);
  };
  const troughL = named(mesh(troughGeo(-1), wood(0x9a7448)), 'troughL');
  const troughR = named(mesh(troughGeo(1), wood(0x9a7448)), 'troughR');
  const troughWaterL = named(mesh(boxGeo(-1.948, -1.472, 1.752, 1.92, -0.088, 0.288), clearGlass(0x2f8fe0, 0.7)), 'troughWaterL');
  const troughWaterR = named(mesh(boxGeo(1.472, 1.948, 1.752, 1.92, -0.088, 0.288), clearGlass(0x2f8fe0, 0.7)), 'troughWaterR');
  troughWaterL.castShadow = false;
  troughWaterR.castShadow = false;
  setMM(troughWaterL, { kind: 'flow' });
  setMM(troughWaterR, { kind: 'flow' });
  const legs = named(mesh(merge([boxGeo(-1.92, -1.78, 0.18, 1.72, 0.02, 0.18), boxGeo(1.78, 1.92, 0.18, 1.72, 0.02, 0.18)]), wood(0x7a5a3a)), 'troughLegs');
  g.add(troughL, troughR, troughWaterL, troughWaterR, legs);

  // ── 물 점(한 InstancedMesh, 세계 좌표) ──
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 12, 8), glow(0x8fd6ff, 0.55), N_PIPE_DOTS + N_POUR);
  dots.name = 'waterDots';
  dots.frustumCulled = false;
  dots.castShadow = false;
  setMM(dots, { kind: 'flow' });
  g.add(dots);
  const mtx = new THREE.Matrix4();
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);

  // ── 흐름 화살표 ──
  const arrowL = named(flowArrow461([v(-1.15, 2.72, 0.35), v(-1.3, 2.62, 0.35), v(-1.5, 2.45, 0.35)], 0x2f7fd8), 'flowOutL');
  const arrowR = named(flowArrow461([v(1.15, 2.72, 0.35), v(1.3, 2.62, 0.35), v(1.5, 2.45, 0.35)], 0x2f7fd8), 'flowOutR');
  g.add(arrowL, arrowR);

  // ── 이름표 아홉(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('앞 홈통', v(1.25, 3.1, 0.5)), 'gutterH5'),
    leaderTo(tag('뒤 홈통', v(0.1, 3.2, 0.5)), 'gutterD5'),
    leaderTo(tag('상자', v(1.7, 1.45, 0.6)), 'boxShellR3'),
    leaderTo(tag('판 밸브', v(1.75, 2.62, 0.6)), 'flapR4'),
    leaderTo(tag('국자', v(-1.62, 0.95, 0.6)), 'scoopShellL'),
    leaderTo(tag('열린 관 끝', v(-1.8, 2.75, 0.5)), 'openEndRimL'),
    leaderTo(tag('흔들림 축', v(-1.62, 1.42, 0.6)), 'pinCap'),
    leaderTo(tag('물', v(1.0, 0.36, 0.75)), 'waterLine'),
    leaderTo(tag('물받이 통', v(1.78, 2.25, 0.6)), 'troughR')
  );

  // ── 관 좌표 → 세계 ──
  const toWorld = (ox: number, oy: number, ang: number, x: number, vv: number, th: number): [number, number] => {
    const [px, py] = rot(x, vv, ang);
    const [wx, wy] = rot(ox + px, oy + py, th);
    return [wx, PY + wy];
  };

  // 쏟는 물 한 점(왼쪽 식). th = 나온 때 각. 위치와 보임을 돌려줌
  const pourPos = (te: number, tau: number, q: number, left: boolean): { p: THREE.Vector3; on: boolean } => {
    const the = theta461(te);
    const flow = left ? vp461(te) : vm461(te);
    const thUse = left ? the : -the;
    const [ex, ey] = rot(-0.5779, 1.0571, thUse);
    const x0 = ex;
    const y0 = PY + ey;
    const ux = -Math.cos(thUse - TILT);
    const uy = -Math.sin(thUse - TILT);
    const x = x0 + 1.9 * tau * ux;
    const y = y0 + 1.9 * tau * uy - 4.9 * tau * tau;
    const on = flow >= 0.34 && flow <= 0.94 && y > 1.92;
    return left ? { p: v(x, y, 0.12 + 0.04 * q), on } : { p: v(-x, y, -0.01 + 0.04 * q), on };
  };

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const apply = (): void => {
    st = state461(t);
    swing.rotation.z = st.theta;
    for (const f of flaps) f.grp.rotation.z = f.side === 'R' ? st.phiR : -st.phiL;

    // 상자 속 물: 한쪽 여섯이 같은 모양
    const polyR = boxWater461(1, st.theta - TILT, 0.012 * st.fR);
    const polyL = boxWater461(-1, st.theta + TILT, 0.012 * st.fL);
    if (polyR) fillPrism461(prism.R, polyR, -0.028, 0.178);
    if (polyL) fillPrism461(prism.L, polyL, -0.028, 0.178);
    for (const w of waters) w.m.visible = w.side === 'R' ? polyR !== null : polyL !== null;

    arrowL.visible = st.vp >= 0.34 && st.vp <= 1;
    arrowR.visible = st.vm >= 0.34 && st.vm <= 1;

    let idx = 0;
    const put = (x: number, y: number, z: number, on: boolean): void => {
      if (on) {
        mtx.makeTranslation(x, y, z);
        dots.setMatrixAt(idx, mtx);
      } else dots.setMatrixAt(idx, hide);
      idx++;
    };
    // 관 속 물 점: 관마다 9 점
    for (let k = 0; k <= 5; k++) {
      const top = k === 5;
      const smax = top ? 0.85 : 1;
      const hOrg: [number, number] = top ? [-0.5779, 1.0771] : [-K461.IN_X, yk461(k) + K461.IN_DY];
      const dOrg: [number, number] = [-K461.OUT_X, yk461(k) + K461.OUT_DY];
      for (let j = 0; j < 9; j++) {
        const sH = (st.vp - 0.075 * j) / 0.4;
        const onH = st.vp >= 0 && st.vp <= 1 && sH > 0 && sH < smax;
        const xH = top ? LEN * (0.85 - sH) : LEN * (1 - sH);
        const [hx, hy] = toWorld(hOrg[0], hOrg[1], -TILT, xH, -0.012, st.theta);
        put(hx, hy, 0.14, onH);
      }
      for (let j = 0; j < 9; j++) {
        const sD = (st.vm - 0.075 * j) / 0.4;
        const onD = st.vm >= 0 && st.vm <= 1 && sD > 0 && sD < smax;
        const [dx, dy] = toWorld(dOrg[0], dOrg[1], TILT, LEN * sD, -0.012, st.theta);
        put(dx, dy, 0.01, onD);
      }
    }
    // 쏟는 물: 왼쪽 16 · 오른쪽 16
    for (const left of [true, false]) {
      for (let q = 0; q < 2; q++) {
        for (let j = 0; j < 8; j++) {
          const tau = 0.38 * frac(j / 8 + q / 16 + t / 0.38);
          const r = pourPos(t - tau, tau, q, left);
          put(r.p.x, r.p.y, r.p.z, r.on);
        }
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  const deg = (r: number): number => r / DEG461;
  return {
    group: g,
    view: { pos: [0, 1.9, 6.3], target: [0, 1.68, 0.1] },
    notes: () => [
      { label: '흔들림 각', value: deg(st.theta).toFixed(1) + '°' },
      {
        label: '지금 흐름',
        value:
          st.vp >= 0 && st.vp <= 1
            ? '앞 홈통: 오른쪽 → 왼쪽'
            : st.vm >= 0 && st.vm <= 1
              ? '뒤 홈통: 왼쪽 → 오른쪽'
              : '내리막이 아님 — 물이 상자에 머묾'
      },
      { label: '판 밸브', value: st.phiR > 0 ? '오른쪽 상자 열림' : st.phiL > 0 ? '왼쪽 상자 열림' : '모두 닫힘' },
      { label: '퍼 올리는 길', value: '여섯 번 흔들려 여섯 단(물통 → 위 끝)' },
      {
        label: '메모',
        value: '물은 늘 내리막으로만 흐른다. 흔들림이 홈통의 기울기를 뒤집으면 상자에 모인 물이 다음 홈통으로 흘러 한 단 위 상자로 간다. 판 밸브가 왔던 길로 되돌아가는 것을 막는다'
      },
      { label: '메모', value: '똑같은 물길이 좌우로 하나씩 있어서 한 번 오갈 때 왼쪽과 오른쪽에서 번갈아 쏟는다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
