// 050 헬리콥터의 기울임 판 — 돌지 않는 아래 판(핀과 홈)을 기울이거나 올리면, 같은 중심의 베어링으로 함께 기우는 위 판(가위 연결로 축과 함께 돎)이
// 길이가 일정한 날개 각도 막대로 두 날개(시소)의 각을 한 바퀴마다 바꾼다. 설계표 docs/modern100-sheets/050.md · 식은 kit/k050.ts.
// 좌표: 앞 +x, 왼쪽 −z, 오른쪽 +z, 위 +y. 위에서 보아 시계 반대 방향 위치각 a, dir(a) = (cos a, 0, −sin a). 시각만의 닫힌 식(T = 14초, 다섯 바퀴).
// 크기: 판과 막대를 실제 날개보다 훨씬 크게 그린 설명 모형이다. 0단계는 별도의 작은 설명용 기체 모형.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, permuteXYZtoZXY } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k050';

const PI = Math.PI;
const DEG = K.DEG;
const CUT = 0xf2c79b;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const TEAL = 0x12958f;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 도우미 ─────────────
/** 부품 면 위의 보이지 않는 작은 삼각형(지시선이 닿는 자리, 부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

/** 두 끝이 둥근 막대 윤곽: 왼쪽 눈(반지름 ra, 중심 (0,0)) ~ 오른쪽 눈(반지름 rb, 중심 (len,0)), 몸통 반폭 w */
function rodShape(len: number, w: number, ra: number, rb: number, ha = 0, hb = 0): THREE.Shape {
  const da = Math.asin(w / ra);
  const db = Math.asin(w / rb);
  const xa = Math.sqrt(Math.max(0, ra * ra - w * w));
  const xb = Math.sqrt(Math.max(0, rb * rb - w * w));
  const s = new THREE.Shape();
  s.moveTo(xa, -w);
  s.lineTo(len - xb, -w);
  s.absarc(len, 0, rb, -PI + db, PI - db, false);
  s.lineTo(xa, w);
  s.absarc(0, 0, ra, da, 2 * PI - da, false);
  s.closePath();
  if (ha > 0) s.holes.push(circlePath(0, 0, ha));
  if (hb > 0) s.holes.push(circlePath(len, 0, hb));
  return s;
}

/** 윤곽을 압출해 z0 ~ z1 의 판으로 */
function slab(shape: THREE.Shape, z0: number, z1: number, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 두 점 사이의 원기둥(굽지 않은 모양) */
function barGeo(a: [number, number, number], b: [number, number, number], r: number, segs = 16): THREE.BufferGeometry {
  const d = v3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, segs);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}

/** 로컬 +y 로 0 ~ len 인 막대(그룹의 위치·방향으로 놓는다) */
function rodUnit(r: number, len: number, segs = 16): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, len, segs);
  g.translate(0, len / 2, 0);
  return g;
}

const _qa = new THREE.Quaternion();
const _ua = new THREE.Vector3(0, 1, 0);
const _da = new THREE.Vector3();
/** 그룹을 A 에 두고 로컬 +y 가 A → B 를 향하게 한다 */
function placeBar(grp: THREE.Object3D, A: K.V3, B: K.V3): number {
  _da.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
  const len = _da.length();
  grp.position.set(A[0], A[1], A[2]);
  grp.quaternion.copy(_qa.setFromUnitVectors(_ua, _da.multiplyScalar(1 / len)));
  return len;
}

/** 깊이 검사를 끄고 나중에 그리는 화살표(막대 r 0.015, 원뿔 r 0.045·길이 0.085). 로컬 +x 로 뻗는다 */
const HEAD = 0.085;
interface Arrow {
  grp: THREE.Group;
  set: (len: number) => void;
}
function arrowLayers(grp: THREE.Object3D): void {
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 8;
      const mat = m.material as THREE.Material;
      mat.depthTest = false;
      mat.depthWrite = false;
    }
  });
  setMM(grp, { kind: 'arrow' });
}
function makeArrow(color: number, name: string, len: number): Arrow {
  const mat = glow(color, 0.9);
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(0.015, 0.015, 1, 12);
  sg.rotateZ(-PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, HEAD, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(HEAD / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  grp.add(shaft, head);
  arrowLayers(grp);
  const set = (l: number): void => {
    shaft.scale.x = Math.max(0.001, l - HEAD);
    head.position.x = l - HEAD;
  };
  set(len);
  return { grp, set };
}

/** 납작한 호 화살표(수평면): 각 a0 ~ a1(라디안, dir(a) 방향), 반지름 r, 몸통 반폭 hw, 촉 반폭 hh·길이 hl */
function flatArcGeo(r: number, a0: number, a1: number, hw: number, hh: number, hl: number, thick: number): THREE.BufferGeometry {
  const ah = a1 - hl / r;
  const pts: V2[] = [];
  const n = Math.max(6, Math.ceil(((ah - a0) * 180) / PI / 4));
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((ah - a0) * i) / n;
    pts.push([(r + hw) * Math.cos(a), (r + hw) * Math.sin(a)]);
  }
  pts.push([(r + hh) * Math.cos(ah), (r + hh) * Math.sin(ah)]);
  pts.push([r * Math.cos(a1), r * Math.sin(a1)]);
  pts.push([(r - hh) * Math.cos(ah), (r - hh) * Math.sin(ah)]);
  for (let i = n; i >= 0; i--) {
    const a = a0 + ((ah - a0) * i) / n;
    pts.push([(r - hw) * Math.cos(a), (r - hw) * Math.sin(a)]);
  }
  const g = extrude(shapeFrom(pts), thick, 0, 4);
  g.rotateX(-PI / 2);
  return g;
}

/** 날개 단면(두께 y, 현 z): 앞쪽 z −0.10 은 둥글고 뒤쪽 z +0.22 는 얇다. 두께 0.038 */
const SEC: V2[] = (() => {
  const up: V2[] = [];
  const dn: V2[] = [];
  const N = 20;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const h = 0.019 * 2.796 * Math.sqrt(s) * Math.pow(1 - s, 1.2) + 0.004 * s;
    const z = -0.1 + 0.32 * s;
    up.push([h, z]);
    dn.unshift([-h, z]);
  }
  return [...up, ...dn.slice(0, dn.length - 1)].filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1]![0], p[1] - a[i - 1]![1]) > 1e-6);
})();
function bladeGeo(x0: number, x1: number, sc = 1): THREE.BufferGeometry {
  const g = extrude(shapeFrom(SEC.map(([y, z]) => [y * sc, z * sc] as V2)), x1 - x0, 0, 4);
  permuteXYZtoZXY(g);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

export default function buildD050(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.2));

  // ───────────── 재질 ─────────────
  const matDeck = paint(0x8a949c);
  const matTube = paint(0x778d9c);
  const matUni = paint(0xb8c5ce);
  const matLower = paint(0x5f7f95);
  const matTeal = paint(TEAL);
  const matActu = paint(0x6f8797);
  const matSlot = paint(0x8b99a3);
  const matPurple = paint(0x8f78b9);
  const matUpper = paint(0xf2b619);
  const matBall = paint(0xb5c0c8);
  const matTop = paint(0x9aa8b3);
  const matSleeve = paint(0xa9b7c2);
  const matYellow = paint(0xf2d348);
  const noShadow = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  };

  // ═════════════ 1·2단계의 실제 연결 ═════════════
  const mainG = named(new THREE.Group(), 'mainG');
  g.add(mainG);

  // 바닥 원판과 고정 관, 작동 장치, 돌림 막이 홈
  mainG.add(named(mesh(cylGeo('y', 1.04, 0.18, 0.3, 0, 0, 64), matDeck), 'deck'));
  mainG.add(named(mesh(lathe(tubeProfile(0.11, 0.14, 0.3, 1.62, 0), 64), matTube), 'guideTube'));
  const rodMat = steel();
  const actuG: THREE.Group[] = [];
  const pistons: THREE.Group[] = [];
  const ctrlRods: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const al = K.CTRL_ANG[i]!;
    const x = K.R_CTRL * Math.cos(al);
    const z = -K.R_CTRL * Math.sin(al);
    mainG.add(named(mesh(cylGeo('y', 0.07, 0.3, 0.5, x, z, 32), matActu), `actuator${i}`));
    const pg = named(new THREE.Group(), `actuatorPiston${i}`);
    pg.position.set(x, 0.5, z);
    pg.add(mesh(rodUnit(0.03, 1, 20), matTeal));
    mainG.add(pg);
    pistons.push(pg);
    actuG.push(pg);
    // 조종 막대: 아래 끝(공 r 0.04)이 그룹 원점, 로컬 +y 로 LR
    const rg = named(new THREE.Group(), `controlRod${i}`);
    rg.add(mesh(rodUnit(0.025, K.LR, 16), rodMat));
    rg.add(mesh(new THREE.SphereGeometry(0.04, 20, 14), rodMat));
    mainG.add(rg);
    ctrlRods.push(rg);
  }
  {
    const geoSlot = merge([boxGeo(0.9, 1.0, 0.3, 1.42, 0.032, 0.07), boxGeo(0.9, 1.0, 0.3, 1.42, -0.07, -0.032)]);
    geoSlot.rotateY(K.PIN_ANG);
    mainG.add(named(mesh(geoSlot, matSlot), 'rotationSlot'));
  }

  // 공(구멍 뚫린 구): C 와 함께 위아래로만 움직인다
  const uniBall = named(mesh(
    (() => {
      const yb = Math.sqrt(0.26 * 0.26 - 0.14 * 0.14);
      const pts: V2[] = [];
      const N = 24;
      for (let i = 0; i <= N; i++) {
        const y = -yb + (2 * yb * i) / N;
        pts.push([Math.sqrt(Math.max(0.14 * 0.14, 0.26 * 0.26 - y * y)), y]);
      }
      pts.push(pts[0]!);
      return lathe(pts, 64);
    })(),
    matUni
  ), 'uniBall');
  mainG.add(uniBall);

  // 아래 판(돌지 않음): 행렬 (ex, m, ez), 위치 C
  const lowerPlate = named(new THREE.Group(), 'lowerPlateG');
  lowerPlate.matrixAutoUpdate = false;
  mainG.add(lowerPlate);
  {
    const rIn = (y: number): number => Math.sqrt(0.262 * 0.262 - y * y);
    const out: V2[] = [
      [rIn(-0.16), -0.16],
      [0.62, -0.16],
      [0.62, -0.08],
      [0.34, -0.08],
      [0.34, 0.08],
      [0.42, 0.08],
      [0.42, 0.11],
      [0.34, 0.11],
      [0.34, 0.1],
      [rIn(0.1), 0.1]
    ];
    for (let i = 1; i <= 16; i++) {
      const y = 0.1 - (0.26 * i) / 16;
      out.push([rIn(y), y]);
    }
    const parts: THREE.BufferGeometry[] = [lathe(out, 96)];
    for (let i = 0; i < 3; i++) parts.push(boxGeo(0.6, 0.735, -0.16, -0.08, -0.03, 0.03).rotateY(K.CTRL_ANG[i]!));
    parts.push(boxGeo(0.6, 0.8, -0.16, -0.08, -0.04, 0.04).rotateY(K.PIN_ANG));
    parts.push(boxGeo(0.8, 0.86, -0.16, 0.03, -0.04, 0.04).rotateY(K.PIN_ANG));
    lowerPlate.add(named(mesh(merge(parts), matLower), 'lowerPlate'));
    lowerPlate.add(named(mesh(lathe(tubeProfile(0.34, 0.36, -0.03, 0.05, 0), 64), steel()), 'plateBearing'));
    for (let i = 0; i < 3; i++) {
      const al = K.CTRL_ANG[i]!;
      const b = named(mesh(new THREE.SphereGeometry(0.045, 20, 14), matTeal), `controlBall${i}`);
      b.position.set(K.R_CTRL * Math.cos(al), K.Y_CTRL, -K.R_CTRL * Math.sin(al));
      lowerPlate.add(b);
    }
    const pin = cylGeo('x', 0.03, 0.86, 1.02, 0, 0, 20);
    pin.rotateY(K.PIN_ANG);
    lowerPlate.add(named(mesh(pin, matLower), 'rotationPin'));
  }

  // 위 판이 아니라 C 와 m 만 따르는 보이지 않는 틀(이름표용)
  const plateStill = named(new THREE.Group(), 'plateStill');
  mainG.add(plateStill);

  // 위 판(함께 돎): 행렬 (s, m, −q), 위치 C
  const upperPlate = named(new THREE.Group(), 'upperPlateG');
  upperPlate.matrixAutoUpdate = false;
  mainG.add(upperPlate);
  {
    const parts: THREE.BufferGeometry[] = [lathe(tubeProfile(0.36, 0.6, -0.04, 0.06, 0), 96)];
    parts.push(boxGeo(0.59, 0.675, -0.02, 0.02, -0.025, 0.025).rotateY(PI / 2));
    parts.push(boxGeo(0.59, 0.675, -0.02, 0.02, -0.025, 0.025).rotateY((3 * PI) / 2));
    parts.push(boxGeo(0.59, 0.63, -0.02, 0.02, -0.0125, 0.0125)); // 설계표는 폭 0.05. 아래 가위 막대의 눈과 겹치지 않게 0.025 로 좁혔다
    upperPlate.add(named(mesh(merge(parts), matUpper), 'upperPlate'));
    for (let j = 0; j < 2; j++) {
      const b = named(mesh(new THREE.SphereGeometry(0.045, 20, 14), matBall), `upperBall${j}`);
      b.position.set(0, 0, j === 0 ? -K.E : K.E);
      upperPlate.add(b);
    }
    const sb = named(mesh(new THREE.SphereGeometry(0.03, 20, 14), matBall), 'scissorBall');
    sb.position.set(K.R_SCI, 0, 0);
    upperPlate.add(sb);
  }

  // ───────────── 함께 도는 틀: y = HH, rotation.y = a ─────────────
  const hubSpin = named(new THREE.Group(), 'hubSpin');
  hubSpin.position.y = K.HH;
  mainG.add(hubSpin);
  hubSpin.add(named(mesh(cylGeo('y', 0.09, -2.15, -0.3, 0, 0, 40), steel()), 'mastShaft'));
  {
    const rect = (x0: number, x1: number, y0: number, y1: number): THREE.Shape => {
      const s = shapeFrom([
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1]
      ]);
      s.holes.push(circlePath(0, 0, 0.0405));
      return s;
    };
    const plates = [slab(rect(-0.08, 0.08, -0.22, 0.08), 0.19, 0.25, 24), slab(rect(-0.08, 0.08, -0.22, 0.08), -0.25, -0.19, 24), cylGeo('y', 0.27, -0.3, -0.22, 0, 0, 48)];
    hubSpin.add(named(mesh(merge(plates), matTop), 'mastTop'));
    // 시소: 가운데 막대(구멍), 핀, 두 가는 축
    const seesaw = named(new THREE.Group(), 'seesaw');
    hubSpin.add(seesaw);
    seesaw.add(named(mesh(slab(rect(-0.28, 0.28, -0.11, 0.11), -0.17, 0.17, 24), matBall), 'seesawBar'));
    seesaw.add(named(mesh(cylGeo('z', 0.04, -0.27, 0.27, 0, 0, 20), steel()), 'seesawPin'));
    seesaw.add(named(mesh(merge([cylGeo('x', 0.06, 0.28, 0.58, 0, 0, 24), cylGeo('x', 0.06, -0.58, -0.28, 0, 0, 24)]), steel()), 'seesawAxle'));
    (hubSpin.userData as Record<string, unknown>).seesaw = seesaw;
  }
  const seesaw = hubSpin.userData.seesaw as THREE.Group;

  // 날개 둘: 바깥 그룹(2번은 rotation.y = π) → 안쪽 그룹(rotation.x = θ) → 소매·뿔, 기본 10° 를 준 날개
  interface Arm {
    inner: THREE.Group;
    bladeB: THREE.Mesh;
    bladeTip: THREE.Mesh;
    cap: THREE.Mesh;
    horn: THREE.Mesh;
  }
  const arms: Arm[] = [];
  const sleeveGeo = (): THREE.BufferGeometry => {
    const sl = lathe(tubeProfile(0.065, 0.11, 0.3, 0.62, 0), 40);
    sl.rotateZ(-PI / 2);
    return merge([sl, barGeo([0.4, 0, -0.11], [0, 0, -0.72], 0.028, 14), new THREE.SphereGeometry(0.045, 20, 14).translate(0, 0, -0.72)]);
  };
  for (let j = 0; j < 2; j++) {
    const col = j === 0 ? BLUE : ORANGE;
    const outer = named(new THREE.Group(), `bladeArm${j + 1}`);
    if (j === 1) outer.rotation.y = PI;
    seesaw.add(outer);
    const inner = named(new THREE.Group(), `bladeInner${j + 1}`);
    outer.add(inner);
    const horn = named(mesh(sleeveGeo(), matSleeve), `bladeSleeve${j + 1}`);
    inner.add(horn);
    const base = new THREE.Group();
    base.rotation.x = K.PITCH0;
    inner.add(base);
    const m1 = paint(col);
    base.add(named(mesh(bladeGeo(0.62, 1.15), m1), `rotorBlade${j + 1}`));
    const bladeB = named(mesh(bladeGeo(1.15, 1.8), m1), `rotorBladeLong${j + 1}`);
    const bladeTip = named(mesh(bladeGeo(1.8, 1.85), matYellow), `rotorBladeTip${j + 1}`);
    const cap = noShadow(named(mesh(bladeGeo(1.15, 1.153), paint(CUT, { roughness: 0.6 })), `rotorBladeCut${j + 1}`));
    base.add(bladeB, bladeTip, cap);
    arms.push({ inner, bladeB, bladeTip, cap, horn });
  }

  // 축의 고리(보라)와 귀, 가위 두 막대와 핀
  hubSpin.add(
    named(
      mesh(
        merge([
          lathe(tubeProfile(0.09, 0.17, -0.5, -0.4, 0), 48),
          slab(rodShape(0.03, 0.045, 0.045, 0.045, 0, 0.0305), -0.055, -0.005, 24).translate(0.17, -0.45, 0)
        ]),
        matPurple
      ),
      'mastCollar'
    )
  );
  const upperRodG = named(new THREE.Group(), 'upperScissorG');
  const lowerRodG = named(new THREE.Group(), 'lowerScissorG');
  upperRodG.add(named(mesh(slab(rodShape(K.SCI_LEN, 0.025, 0.045, 0.045, 0.0305, 0.0305), 0.005, 0.045, 24), matPurple), 'upperScissor'));
  lowerRodG.add(named(mesh(slab(rodShape(K.SCI_LEN, 0.025, 0.045, 0.045, 0.0305, 0.0305), -0.045, -0.0135, 24), matPurple), 'lowerScissor'));
  hubSpin.add(upperRodG, lowerRodG);
  const topPin = named(mesh(cylGeo('z', 0.03, -0.06, 0.05, 0, 0, 20), steel()), 'scissorPinTop');
  const elbowPin = named(mesh(cylGeo('z', 0.03, -0.05, 0.05, 0, 0, 20), steel()), 'scissorPinElbow');
  hubSpin.add(topPin, elbowPin);
  topPin.position.set(K.SCI_TOP[0], K.SCI_TOP[1] - K.HH, 0);

  // 날개 각도 막대(길이 1.20): 로컬 +y 로 L
  const pitchLinks: THREE.Group[] = [];
  for (let j = 0; j < 2; j++) {
    const lg = named(new THREE.Group(), `pitchLink${j + 1}`);
    lg.add(mesh(rodUnit(0.027, K.L, 16), paint(j === 0 ? BLUE : ORANGE)));
    mainG.add(lg);
    pitchLinks.push(lg);
  }

  // ───────────── 2단계의 설명 표시(날개 끝 원판, 높이·각도 자리) ─────────────
  const tiltG = named(new THREE.Group(), 'tiltG');
  tiltG.position.set(0, K.HH, 0);
  mainG.add(tiltG);
  const GREEN = 0x2fae5a;
  const tipRing = noShadow(named(mesh(new THREE.TorusGeometry(1.85, 0.01, 8, 160).rotateX(PI / 2), glow(GREEN, 0.7)), 'tipRing'));
  tipRing.userData.noAO = true;
  setMM(tipRing, { kind: 'arrow' });
  tiltG.add(tipRing);
  const levelRing = named(new THREE.Group(), 'levelRing');
  levelRing.position.set(0, K.HH, 0);
  {
    const parts: THREE.BufferGeometry[] = [];
    const n = 36;
    for (let i = 0; i < n; i++) {
      const t = new THREE.TorusGeometry(1.85, 0.008, 6, 4, ((2 * PI) / n) * 0.55).rotateX(PI / 2);
      t.rotateY(((2 * PI) / n) * i);
      parts.push(t);
    }
    const lm = noShadow(named(mesh(merge(parts), glow(0x9aa8b3, 0.6)), 'levelRingMesh'));
    lm.userData.noAO = true;
    levelRing.add(lm);
    setMM(levelRing, { kind: 'arrow' });
  }
  mainG.add(levelRing);
  const markGeo = new THREE.SphereGeometry(0.065, 20, 14);
  const markers = {
    big: noShadow(named(mesh(markGeo, glow(ORANGE, 0.8)), 'markBig')),
    high: noShadow(named(mesh(markGeo, glow(GREEN, 0.8)), 'markHigh')),
    low: noShadow(named(mesh(markGeo, glow(0x9aa8b3, 0.8)), 'markLow'))
  };
  markers.big.position.set(0, 0, -1.85);
  markers.high.position.set(-1.85, 0, 0);
  markers.low.position.set(1.85, 0, 0);
  for (const m of Object.values(markers)) {
    m.userData.noAO = true;
    tiltG.add(m);
  }
  const quarterArc = noShadow(named(mesh(flatArcGeo(1.42, 90 * DEG, 180 * DEG, 0.018, 0.075, 0.15, 0.012), glow(0xf2d348, 0.9)), 'quarterArc'));
  arrowLayers(quarterArc);
  setMM(quarterArc, { kind: 'arrow' });
  tiltG.add(quarterArc);

  // 날개가 오르내리는 빠르기 화살표(2단계)
  const speedA = [makeArrow(0x5fb0ff, 'speedBlue', 0.3), makeArrow(0xffa733, 'speedOrange', 0.3)];
  mainG.add(speedA[0]!.grp, speedA[1]!.grp);
  // 조종 막대가 움직이는 방향(1단계)
  const moveA = [0, 1, 2].map((i) => makeArrow(0x7ed321, `controlMove${i}`, 0.2));
  for (const a of moveA) mainG.add(a.grp);
  // 축을 돌리는 방향(모든 단계): 납작한 노란 호 화살표
  const spinArrow = noShadow(named(mesh(flatArcGeo(0.3, 20 * DEG, 320 * DEG, 0.03, 0.09, 0.15, 0.012), glow(0xf2d348, 0.9)), 'motorSpin'));
  arrowLayers(spinArrow);
  setMM(spinArrow, { kind: 'arrow' });
  g.add(spinArrow);

  // ═════════════ 0단계: 작은 설명용 헬리콥터 ═════════════
  const heli = named(new THREE.Group(), 'helicopter');
  g.add(heli);
  const matBody = paint(0x4f8bb1);
  const matDark = paint(0x34414c);
  {
    const body = named(mesh(new THREE.SphereGeometry(1, 48, 32), matBody), 'heliBody');
    body.scale.set(0.73, 0.48, 0.4);
    body.position.set(0.18, 1.38, 0);
    heli.add(body);
    const ws = noShadow(named(mesh(new THREE.SphereGeometry(1, 24, 10, 0.6 * PI, 0.3 * PI, 0.3 * PI, 0.2 * PI), paint(0x1e3446)), 'heliWindshield'));
    ws.scale.set(0.73 * 1.004, 0.48 * 1.004, 0.4 * 1.004);
    ws.position.set(0.18, 1.38, 0);
    heli.add(ws);
    const tail = new THREE.CylinderGeometry(0.06, 0.14, Math.hypot(1.49, 0.29), 28);
    tail.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(-1.49, 0.29, 0).normalize()));
    tail.translate((-0.42 - 1.91) / 2, (1.42 + 1.71) / 2, 0);
    heli.add(named(mesh(tail, matBody), 'heliTail'));
    const fin = shapeFrom([
      [-1.8, 1.7],
      [-1.99, 1.7],
      [-2.0, 2.08],
      [-1.93, 2.1]
    ]);
    heli.add(named(mesh(slab(fin, -0.015, 0.015, 8), matDark), 'tailFin'));
    // 미끄럼 다리와 버팀대
    const sk: THREE.BufferGeometry[] = [];
    for (const sz of [1, -1]) {
      sk.push(boxGeo(-0.58, 0.75, 0.61, 0.65, sz * 0.3 - 0.02, sz * 0.3 + 0.02));
      for (const sx of [0.45, -0.25]) {
        const dx = (sx - 0.18) / 0.73;
        const yb = 1.38 - 0.48 * Math.sqrt(Math.max(0, 1 - dx * dx - (0.15 / 0.4) ** 2));
        sk.push(barGeo([sx, 0.65, sz * 0.3], [sx, yb + 0.03, sz * 0.15], 0.016, 12));
      }
    }
    heli.add(named(mesh(merge(sk), matDark), 'heliSkids'));
    heli.add(named(mesh(cylGeo('y', 0.07, 0.18, 0.9, 0.18, 0, 24), matDeck), 'heliPost'));
    heli.add(named(mesh(cylGeo('y', 0.38, 0.18, 0.22, 0.18, 0, 48), matDeck), 'heliBase'));
    // 주 회전축과 공
    heli.add(named(mesh(merge([cylGeo('y', 0.04, 1.8, 2.3, 0, 0, 20), new THREE.SphereGeometry(0.09, 24, 16).translate(0, 2.3, 0)]), steel()), 'lookHub'));
  }
  // 작은 두 판(아래: 돌지 않음, 위: 함께 돎)
  const smallLower = named(new THREE.Group(), 'smallLower');
  const smallUpper = named(new THREE.Group(), 'smallUpper');
  smallLower.add(named(mesh(lathe(tubeProfile(0.048, 0.18, -0.025, -0.003, 0), 48), matLower), 'smallLowerPlate'));
  smallUpper.add(
    named(mesh(merge([lathe(tubeProfile(0.048, 0.15, -0.003, 0.019, 0), 48), boxGeo(0.145, 0.17, -0.003, 0.019, -0.015, 0.015), boxGeo(-0.17, -0.145, -0.003, 0.019, -0.015, 0.015)]), matUpper), 'smallUpperPlate')
  );
  smallLower.add(smallUpper);
  heli.add(smallLower);
  const heliRods = [0, 1].map((k) => {
    const rg = named(new THREE.Group(), `heliRod${k}`);
    rg.add(mesh(rodUnit(0.012, 1, 10), rodMat));
    heli.add(rg);
    return rg;
  });
  // 날개(실제 식의 a·β·θ)
  const lookSpin = named(new THREE.Group(), 'lookSpin');
  lookSpin.position.set(0, 2.3, 0);
  heli.add(lookSpin);
  const lookSee = new THREE.Group();
  lookSpin.add(lookSee);
  const lookInner: THREE.Group[] = [];
  for (let j = 0; j < 2; j++) {
    const outer = new THREE.Group();
    if (j === 1) outer.rotation.y = PI;
    lookSee.add(outer);
    const inner = new THREE.Group();
    outer.add(inner);
    const m1 = paint(j === 0 ? BLUE : ORANGE);
    inner.add(named(mesh(bladeGeo(0.08, 1.8, 0.6), m1), `lookBlade${j + 1}`));
    inner.add(named(mesh(bladeGeo(1.8, 1.85, 0.6), matYellow), `lookBladeTip${j + 1}`));
    lookInner.push(inner);
  }
  // 꼬리 날개: 고정 축과 도는 날개
  heli.add(named(mesh(cylGeo('z', 0.02, 0.05, 0.105, -1.91, 1.72, 16), steel()), 'tailAxle'));
  const tailRotor = named(new THREE.Group(), 'tailRotor');
  tailRotor.position.set(-1.91, 1.72, 0);
  {
    const bl = (s: number): THREE.BufferGeometry => (s > 0 ? boxGeo(0.03, 0.28, -0.025, 0.025, 0.115, 0.135) : boxGeo(-0.28, -0.03, -0.025, 0.025, 0.115, 0.135));
    tailRotor.add(named(mesh(merge([cylGeo('z', 0.04, 0.105, 0.145, 0, 0, 24), bl(1), bl(-1)]), matTeal), 'tailRotorMesh'));
  }
  heli.add(tailRotor);
  // 공기가 날개를 미는 힘(0단계)
  const airForce = makeArrow(0x1ec8e6, 'airForce', 0.5);
  airForce.grp.position.set(0, 2.42, 0);
  heli.add(airForce.grp);

  // ───────────── 지시선이 닿는 자리(보이지 않는 작은 삼각형) ─────────────
  const HORN_O = [-0.33, 0.195, -0.924] as const; // 지시점 방향(뿔 끝 공의 로컬). 광선 시험으로 가장 자주 보이는 방향을 골랐다
  const HORN_TIP = [0.045 * HORN_O[0], 0.045 * HORN_O[1], -0.72 + 0.045 * HORN_O[2]] as const;
  const _hp = new THREE.Vector3();
  const _hn = new THREE.Vector3();
  tip(heli, 'tipHub0', 0.05, 2.345, 0.06);
  tip(smallLower, 'tipPlate0', -0.06, -0.014, 0.17);
  tip(heli, 'tipTail0', -1.91, 1.72, 0.145);
  tip(plateStill, 'tipUpperPlate', -0.155, 0.06, 0.5); // 설계표는 바깥 옆면(−0.155, 0.01, 0.58). 귀가 지날 때 가려져 윗면으로 옮겼다
  tip(lowerPlate, 'tipLowerPlate', 0.62 * Math.cos(275 * DEG), -0.12, -0.62 * Math.sin(275 * DEG));
  tip(ctrlRods[2]!, 'tipCtrlRod', 0, 0.55 * K.LR, 0.025);
  tip(mainG, 'tipSlot', 0.5 + 0.051 * 0.866, 0.82, 0.866 - 0.051 * 0.5);
  for (let j = 0; j < 2; j++) {
    tip(pitchLinks[j]!, `tipLink${j + 1}`, 0, 0.5 * K.L, 0.027);
    // 뿔 끝 공의 표면(두 날개 중 카메라 쪽을 더 향한 것의 이름표만 보인다)
    tip(arms[j]!.inner, `tipHorn${j + 1}`, HORN_TIP[0], HORN_TIP[1], HORN_TIP[2]);
  }
  tip(mainG, 'tipCollar', 0.12, 2.0, 0.12);
  tip(mainG, 'tipShaft', -0.03, 1.8, 0.085);
  tip(markers.big, 'tipBig', 0, 0.012, 0.0639);
  tip(markers.high, 'tipHigh', 0, 0.012, 0.0639);
  tip(markers.low, 'tipLow', 0, 0.012, 0.0639);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { tilt: 8, height: 0 };
  const ctl = { tilt: CTL0.tilt, height: CTL0.height };
  const ps = K.newPose();
  const pa = K.newPose();
  const pb = K.newPose();
  let flash = 0;
  const flashSign = [0, 0, 0];
  const mv = { show: [false, false, false], sign: [1, 1, 1] };

  const curG = (t: number): number => (manual ? ctl.tilt * DEG : K.gAuto(t));
  const curD = (t: number): number => (manual ? (K.D_MAX * ctl.height) / 100 : K.dAuto(t));

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
    show?: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, place: (w: THREE.Group) => void, show?: () => boolean, still = false): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    const sp = leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target);
    if (still) sp.userData.leaderStill = true;
    w.add(sp);
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place, show });
  };
  const at = (x: number, y: number, z: number) => (w: THREE.Group): void => {
    w.position.set(x, y, z);
  };
  const gOn = (): boolean => ps.g > 0.5 * DEG;
  // 0단계
  addLab(0, '회전 날개', 0.85, 'tipHub0', at(1.45, 2.78, 0.2), undefined, true);
  addLab(0, '기울임 판', 0.85, 'tipPlate0', at(-0.75, 2.02, 0.5));
  addLab(0, '꼬리 날개', 0.85, 'tipTail0', at(-1.45, 1.22, 0.3));
  addLab(0, '공기가 날개를 미는 힘', 0.8, null, (w) => w.position.set(0.3 + 0.62 * Math.sin(ps.g), 3.06, 0));
  // 1단계
  addLab(1, '위 판(함께 돎)', 0.62, 'tipUpperPlate', (w) => w.position.set(-1.02, 1.62, 0.6));
  addLab(1, '아래 판(돌지 않음)', 0.62, 'tipLowerPlate', at(-0.98, 1.02, 0.7));
  addLab(1, '조종 막대', 0.62, 'tipCtrlRod', at(-1.02, 0.5, 0.8));
  addLab(1, '돌림 막이 홈', 0.62, 'tipSlot', at(0.98, 0.55, 0.9));
  const linkFront = (): boolean => ps.Q[0][2] >= ps.Q[1][2];
  addLab(1, '날개 각도 막대', 0.62, 'tipLink1', at(1.12, 1.5, 0.6), () => linkFront());
  addLab(1, '날개 각도 막대', 0.62, 'tipLink2', at(1.12, 1.5, 0.6), () => !linkFront());
  // 뿔은 끝 공의 바깥쪽 면이 1단계 카메라 쪽을 더 향한 날개의 것만 보인다
  let hornPick = true;
  const hornFront = (): boolean => hornPick;
  addLab(1, '날개 각도 뿔', 0.62, 'tipHorn1', at(1.02, 2.92, 0), () => hornFront());
  addLab(1, '날개 각도 뿔', 0.62, 'tipHorn2', at(1.02, 2.92, 0), () => !hornFront());
  addLab(1, '가위 연결', 0.62, 'tipCollar', at(1.2, 2.02, 0.3), undefined, true);
  addLab(1, '회전축', 0.62, 'tipShaft', at(-1.12, 2.1, 0.3), undefined, true);
  // 2단계
  addLab(2, '위 판(함께 돎)', 0.85, 'tipUpperPlate', at(0.95, 1.25, 1.0));
  addLab(2, '각이 가장 큰 자리', 0.85, 'tipBig', at(0.35, 2.75, -1.97), gOn);
  addLab(2, '가장 높이 올라간 자리', 0.85, 'tipHigh', (w) => w.position.set(-1.45, 2.8 + 1.9 * Math.sin(ps.g), 0.2), gOn);
  addLab(2, '1/4바퀴 더 돌기', 0.8, null, at(-0.45, 2.45, -0.55), gOn);
  addLab(2, '가장 낮은 자리', 0.85, 'tipLow', at(1.5, 2.05, 0.45), gOn);

  // ───────────── 그리기 ─────────────
  const m4 = new THREE.Matrix4();
  const speedPos = [v3(0, 0, 0), v3(0, 0, 0)];
  const apply = (): void => {
    const t = tm;
    const a = K.aOf(t);
    const gg = curG(t);
    const dd = curD(t);
    K.solve(gg, dd, a, ps);
    const s = stage;
    const first = s === 0;
    mainG.visible = !first;
    heli.visible = first;
    levelRing.visible = s === 2;
    const C = ps.C;

    // ── 막대 움직임 화살표의 부호 ──
    if (s === 1) {
      if (manual) {
        for (let i = 0; i < 3; i++) {
          mv.show[i] = flash > 0;
          mv.sign[i] = flashSign[i]!;
        }
      } else {
        const h = 0.02;
        K.solve(K.gAuto(t - h), K.dAuto(t - h), a, pa);
        K.solve(K.gAuto(t + h), K.dAuto(t + h), a, pb);
        const rate = Math.max(Math.abs(K.gAuto(t + h) - K.gAuto(t - h)), Math.abs(K.dAuto(t + h) - K.dAuto(t - h)) / 0.35) / (2 * h);
        for (let i = 0; i < 3; i++) {
          const dy = pb.cW[i]![1]! - pa.cW[i]![1]!;
          mv.show[i] = rate > 0.0005 && Math.abs(dy) > 1e-7;
          mv.sign[i] = dy >= 0 ? 1 : -1;
        }
      }
    } else {
      mv.show[0] = mv.show[1] = mv.show[2] = false;
    }

    if (!first) {
      // 공, 아래 판, 위 판, 이름표용 틀
      uniBall.position.y = C[1]!;
      m4.set(ps.ex[0], ps.m[0], ps.ez[0], C[0], ps.ex[1], ps.m[1], ps.ez[1], C[1], ps.ex[2], ps.m[2], ps.ez[2], C[2], 0, 0, 0, 1);
      lowerPlate.matrix.copy(m4);
      lowerPlate.matrixWorldNeedsUpdate = true;
      m4.set(ps.s[0], ps.m[0], -ps.q[0], C[0], ps.s[1], ps.m[1], -ps.q[1], C[1], ps.s[2], ps.m[2], -ps.q[2], C[2], 0, 0, 0, 1);
      upperPlate.matrix.copy(m4);
      upperPlate.matrixWorldNeedsUpdate = true;
      plateStill.position.set(C[0], C[1], C[2]);
      plateStill.rotation.z = -gg;
      // 조종 막대와 피스톤
      for (let i = 0; i < 3; i++) {
        placeBar(ctrlRods[i]!, ps.cW[i]!, ps.cT[i]!);
        pistons[i]!.scale.y = Math.max(0.001, ps.cW[i]![1]! - 0.5);
        const mvA = moveA[i]!;
        mvA.grp.visible = s === 1 && mv.show[i]!;
        if (mvA.grp.visible) {
          const al = K.CTRL_ANG[i]!;
          const up = mv.sign[i]! > 0;
          mvA.grp.position.set(ps.cT[i]![0]! + 0.1 * Math.cos(al), ps.cT[i]![1]!, ps.cT[i]![2]! - 0.1 * Math.sin(al));
          mvA.grp.rotation.z = up ? PI / 2 : -PI / 2;
        }
      }
      // 날개와 틀
      hubSpin.rotation.y = a;
      seesaw.rotation.z = ps.beta;
      arms[0]!.inner.rotation.x = ps.th[0];
      arms[1]!.inner.rotation.x = ps.th[1];
      for (const ar of arms) {
        ar.bladeB.visible = s === 2;
        ar.bladeTip.visible = s === 2;
        ar.cap.visible = s === 1;
      }
      // 가위
      const top = ps.sciTop;
      const el = ps.sciElbow;
      const pl = ps.sciPlate;
      upperRodG.position.set(top[0], top[1] - K.HH, 0);
      upperRodG.rotation.z = Math.atan2(el[1] - top[1], el[0] - top[0]);
      lowerRodG.position.set(el[0], el[1] - K.HH, 0);
      lowerRodG.rotation.z = Math.atan2(pl[1] - el[1], pl[0] - el[0]);
      elbowPin.position.set(el[0], el[1] - K.HH, 0);
      // 날개 각도 막대
      placeBar(pitchLinks[0]!, ps.Q[0], ps.P[0]);
      placeBar(pitchLinks[1]!, ps.Q[1], ps.P[1]);
      // 2단계 표시
      tiltG.visible = s === 2;
      tiltG.rotation.z = -gg;
      const on = gOn();
      markers.big.visible = on;
      markers.high.visible = on;
      markers.low.visible = on;
      quarterArc.visible = on;
      // 오르내리는 빠르기 화살표
      const rate = K.betaRate(gg, a);
      const len = 0.45 * (gg / K.G_MAX) * Math.abs(Math.sin(a));
      const cb = Math.cos(ps.beta);
      const sb = Math.sin(ps.beta);
      for (let j = 0; j < 2; j++) {
        const sg = j === 0 ? 1 : -1;
        const A = speedA[j]!;
        const sgn = (j === 0 ? 1 : -1) * (rate >= 0 ? 1 : -1);
        A.grp.visible = s === 2 && len >= 0.06;
        if (A.grp.visible) {
          speedPos[j]!.set(1.72 * sg * cb * ps.er[0], K.HH + 1.72 * sg * sb + sgn * 0.03, 1.72 * sg * cb * ps.er[2]);
          A.grp.position.copy(speedPos[j]!);
          A.grp.rotation.z = sgn > 0 ? PI / 2 : -PI / 2;
          A.set(len);
        }
      }
    }

    // 축을 돌리는 방향
    spinArrow.position.set(0, first ? 2.68 : 2.76, 0);
    spinArrow.scale.setScalar(first ? 0.9 : 1);

    // 0단계의 작은 기체
    if (first) {
      const cy = 2.02 + 0.4 * dd;
      smallLower.position.set(0, cy, 0);
      smallLower.rotation.z = -gg;
      smallUpper.rotation.y = a;
      const cg = Math.cos(gg);
      const sg = Math.sin(gg);
      for (let k = 0; k < 2; k++) {
        const sx = k === 0 ? 1 : -1;
        const topX = sx * 0.13 * cg - 0.025 * sg;
        const topY = cy - sx * 0.13 * sg - 0.025 * cg;
        const bodyY = 1.38 + 0.48 * Math.sqrt(Math.max(0, 1 - ((sx * 0.13 - 0.18) / 0.73) ** 2)) - 0.012;
        const rg = heliRods[k]!;
        const dx = topX - sx * 0.13;
        const dy = topY - bodyY;
        const ln = Math.hypot(dx, dy);
        rg.position.set(sx * 0.13, bodyY, 0);
        rg.rotation.z = -Math.atan2(dx, dy);
        rg.scale.y = ln;
      }
      lookSpin.rotation.y = a;
      lookSee.rotation.z = ps.beta;
      lookInner[0]!.rotation.x = K.PITCH0 + ps.th[0];
      lookInner[1]!.rotation.x = K.PITCH0 + ps.th[1];
      tailRotor.rotation.z = (K.TAU * 10 * K.mod(t, K.PERIOD)) / K.PERIOD;
      airForce.grp.rotation.z = PI / 2 - gg;
    }

    if (s === 1) {
      // 날개 각도 뿔 이름표: 1단계 카메라 쪽으로 끝 공의 지시점이 더 향한 날개
      let bestScore = -9;
      for (let j = 0; j < 2; j++) {
        const inn = arms[j]!.inner;
        inn.updateWorldMatrix(true, false);
        _hp.set(HORN_TIP[0], HORN_TIP[1], HORN_TIP[2]).applyMatrix4(inn.matrixWorld);
        _hn.set(HORN_O[0], HORN_O[1], HORN_O[2]).transformDirection(inn.matrixWorld);
        _hp.set(0.95 - _hp.x, 3.2 - _hp.y, 4.5 - _hp.z).normalize();
        const sc = _hn.dot(_hp);
        if (sc > bestScore) {
          bestScore = sc;
          hornPick = j === 0;
        }
      }
    }
    for (const l of labs) {
      l.w.visible = l.stage === s && (l.show === undefined || l.show());
      if (l.w.visible) l.place(l.w);
    }
    // 축이 도는 방향 이름표는 화살표 가까이
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const gDeg = ps.g / DEG;
    out.push({ label: '판의 기울기', value: `${gDeg.toFixed(0)}°` });
    out.push({ label: '판 높이', value: `${Math.round((100 * ps.d) / K.D_MAX)}%` });
    out.push({ label: '파란 날개의 각', value: `${K.bladeDeg(ps.th[0]).toFixed(0)}°` });
    out.push({ label: '주황 날개의 각', value: `${K.bladeDeg(ps.th[1]).toFixed(0)}°` });
    if (stage !== 1) {
      const r = K.betaRate(ps.g, ps.a) / DEG;
      out.push({ label: '파란 날개의 위아래 움직임', value: Math.abs(r) < 0.1 ? '거의 멈춤' : r > 0 ? '올라가는 중' : '내려가는 중' });
    }
    if (stage === 2) out.push({ label: '가장 높은 자리', value: gDeg > 0.5 ? '각이 가장 큰 자리보다 90° 뒤' : '날개 높이가 모두 같음' });
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '원판을 앞으로 기울이면 공기가 회전 날개를 미는 힘도 앞으로 기울어요. 그 힘으로 헬리콥터를 앞으로 움직일 수 있어요. 여기서는 원판만 기울였어요.'
          : stage === 1
            ? '아래 판은 돌지 않고, 위 판은 축과 함께 돌아요. 길이가 같은 막대가 판의 높이를 날개 각으로 바꿔요. 판을 기울이면 위치마다 각이 바뀌고, 판 전체를 올리면 두 날개의 각이 함께 커져요.'
            : '날개 각이 가장 큰 왼쪽에서 날개가 가장 빠르게 올라가요. 시소처럼 움직이는 이 모형에서는 1/4바퀴 뒤 뒤쪽에서 가장 높아요. 그래서 원판은 앞이 낮게 기울어요.'
    });
    out.push({
      label: '메모',
      value: '판의 기울기와 날개 각을 크게 했어요. 실제로는 훨씬 빨리 돌며, 날개가 휘고 함께 올라가는 움직임도 있어요. 날개 수와 연결 모양은 헬리콥터마다 달라요. 자동으로 판을 기울이는 짧은 순간에도 원판은 새로 자리 잡은 모양으로 보여요.'
    });
    out.push({
      label: '메모',
      value: '앞을 +x, 위에서 보아 시계 반대 방향으로 돈다고 정했어요. 시소처럼 움직이는 이 모형은 90°이지만, 다른 헬리콥터는 이보다 작은 것도 있어요. 자이로 세차만으로 모두 설명할 수는 없어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '기체는 받침에 고정했어요. 실제로는 원판이 먼저 기운 뒤 기체도 움직이거나 기울 수 있어요. 주축을 엔진으로 돌리면 몸통은 반대쪽으로 돌려는 힘을 받고, 꼬리 날개가 이를 막아요. 작은 판은 막대 둘로 줄여 그렸어요. 노란 둥근 화살표는 엔진이 축을 돌리는 방향이에요.'
          : stage === 1
            ? '위 판은 가위 연결로 돌고, 아래 판은 홈에 끼운 핀 때문에 돌지 않아요. 베어링과 작동 장치의 속은 단순하게 바꿨어요. 노란 둥근 화살표는 축이 도는 방향, 연두 화살표는 조종 막대가 움직이는 방향이에요(힘의 크기가 아니에요).'
            : '노란 호는 1/4바퀴를 나타내고, 날개의 실제 길은 초록 원판이에요. 파랑·주황 세로 화살표는 뜨는 힘이 아니라 날개가 오르내리는 빠르기예요. 위쪽 노란 둥근 화살표는 축이 도는 방향이에요.'
    });
    return out;
  };

  const views = [
    // 설계표는 y 2.75·2.55. 노란 둥근 화살표가 옆에서 보이는 선처럼 보여 카메라를 조금 높였다
    { pos: [1.35, 3.4, 5.4] as [number, number, number], target: [-0.1, 1.5, 0] as [number, number, number] },
    { pos: [0.95, 3.2, 4.5] as [number, number, number], target: [0, 1.45, 0] as [number, number, number] },
    { pos: [1.35, 4.75, 4.75] as [number, number, number], target: [-0.05, 1.82, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '원판과 힘', hint: '판을 앞으로 기울이면 날개가 지나는 원판도 앞으로 기울어요. 기체는 설명용 받침에 고정했어요.', view: views[0]! },
      { id: 'linkage', label: '판과 막대', hint: '돌지 않는 판과 함께 도는 판을 비교하세요. 막대가 두 날개의 각을 차례로 바꿔요.', view: views[1]! },
      { id: 'phase', label: '1/4바퀴 차이', hint: '왼쪽에서 각이 가장 크지만, 1/4바퀴 뒤 뒤쪽에서 가장 높아요. 초록 원판을 보세요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'tilt', label: '앞으로 기울인 판의 각', min: 0, max: 8, step: 1, value: CTL0.tilt, unit: '°' },
      { id: 'height', label: '위로 올린 판의 높이', min: 0, max: 100, step: 10, value: CTL0.height, unit: '%' }
    ],
    presets: [
      { label: '수평', values: { tilt: 0, height: 0 } },
      { label: '앞으로 기울이기', values: { tilt: 8, height: 0 } },
      { label: '모두 올리기', values: { tilt: 0, height: 100 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'tilt' && id !== 'height') return;
      const g0 = curG(tm);
      const d0 = curD(tm);
      const a0 = K.aOf(tm);
      if (!manual) {
        ctl.tilt = CTL0.tilt;
        ctl.height = CTL0.height;
      }
      K.solve(g0, d0, a0, pa);
      manual = true;
      if (id === 'tilt') ctl.tilt = K.clamp(value, 0, 8);
      else ctl.height = K.clamp(value, 0, 100);
      K.solve(curG(tm), curD(tm), a0, pb);
      for (let i = 0; i < 3; i++) flashSign[i] = pb.cW[i]![1]! - pa.cW[i]![1]! >= 0 ? 1 : -1;
      flash = 0.4;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ctl.tilt = CTL0.tilt;
      ctl.height = CTL0.height;
      flash = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      if (flash > 0) flash = Math.max(0, flash - dt);
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
