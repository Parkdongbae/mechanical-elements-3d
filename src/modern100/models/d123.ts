// 123 접히는 옆거울 — 모터가 웜·웜 바퀴·작은 기어를 돌리면 작은 기어가 몸체 쪽 물림 기어 둘레를 굴러 거울 머리가 접힌다.
// 부딪히면 작은 기어는 웜에 잠겨 돌지 못하고, 물림 기어가 머리와 함께 돌며 V 홈을 타고 올라 용수철을 누르며 미끄러진다.
// 설계표 docs/modern100-sheets/123.md · 식은 kit/k123.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 16 초).
// 좌표: 세운 축 P = (−1.25, 1.30, 0). 머리 묶음(headG)은 P 에 원점, rotation.y = α(+ = 뒤(−z)로 접힘), 머리 로컬 높이 h = y − 1.30.
// 기어 외곽은 XY 평면 모양을 rotateX(−90°) 로 눕힌 것이라 모양의 각 a 는 rotation.y +a 와 같은 쪽이다(x = r cos a, z = −r sin a).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { involuteOutline } from '../../models/parts/gears';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k123';
import { MdTone, mdPluck } from '../sound';

const DEG = K.DEG;
const TAU = Math.PI * 2;
const [PX, PY] = [K.P[0], K.P[1]];
const YEL = 0xf2b619;
/** 거울 머리 껍데기가 시작하는 머리 로컬 x(설계표 .45 → 검증에서 .84: 모터를 껍데기 밖으로) */
const SX = 0.84;
/** 안 보이는 화살표를 두는 높이(머리 로컬): 이름표 검사가 머리 상자 속으로 오해하지 않게 모든 부품 위 */
const HIDE_Y = 1.7;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, y = −세계 z)을 y0~y1 높이의 수평 입체로 */
function plateY(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, 24);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 기어 외곽(구멍 선택)을 y0~y1 의 판으로 */
function gearGeo(outline: V2[], y0: number, y1: number, holeR: number): THREE.BufferGeometry {
  const s = shapeFrom(outline);
  if (holeR > 0) s.holes.push(circlePath(0, 0, holeR));
  return plateY(s, y0, y1);
}

/** 극좌표(r, 각 φ: rotation.y 와 같은 쪽) → 세계 (x, z) */
const polar = (r: number, phi: number): [number, number] => [r * Math.cos(phi), -r * Math.sin(phi)];

/** 삼각형을 모아 만드는 도우미 */
class Tris {
  pos: number[] = [];
  col: number[] = [];
  private c = new THREE.Color();
  tri(a: number[], b: number[], c: number[], ca?: number, cb?: number, cc?: number): void {
    this.pos.push(...a, ...b, ...c);
    if (ca !== undefined) {
      for (const hex of [ca, cb ?? ca, cc ?? ca]) {
        this.c.set(hex);
        this.col.push(this.c.r, this.c.g, this.c.b);
      }
    }
  }
  quad(a: number[], b: number[], c: number[], d: number[]): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    if (this.col.length > 0) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }
}

/** V 홈 판의 윗면(고리 r0~r1, y 기준 + 높이식). 홈 바닥은 짙은 색으로 */
function notchSurface(yTop: number, yBottom: number, flat: number, groove: number): THREE.BufferGeometry {
  const t = new Tris();
  const n = 720;
  const R0 = K.NOTCH_R0;
  const R1 = K.NOTCH_R1;
  const colorOf = (h: number): number => {
    const f = Math.min(1, -h / 0.012);
    return new THREE.Color(flat).lerp(new THREE.Color(groove), f).getHex();
  };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const b = ((i + 1) / n) * TAU;
    const ha = K.notchH(a);
    const hb = K.notchH(b);
    const ia = polar(R0, a);
    const oa = polar(R1, a);
    const ib = polar(R0, b);
    const ob = polar(R1, b);
    const A = [ia[0], yTop + ha, ia[1]];
    const B = [oa[0], yTop + ha, oa[1]];
    const C = [ob[0], yTop + hb, ob[1]];
    const D = [ib[0], yTop + hb, ib[1]];
    t.tri(A, B, C, colorOf(ha), colorOf(ha), colorOf(hb));
    t.tri(A, C, D, colorOf(ha), colorOf(hb), colorOf(hb));
    // 아랫면(홈 판이 받침 원판 속에 묻혀 있으므로 보이지 않지만 닫아 둔다)
    const a0 = [ia[0], yBottom, ia[1]];
    const b0 = [oa[0], yBottom, oa[1]];
    const c0 = [ob[0], yBottom, ob[1]];
    const d0 = [ib[0], yBottom, ib[1]];
    t.tri(a0, c0, b0, flat, flat, flat);
    t.tri(a0, d0, c0, flat, flat, flat);
    // 안·바깥 벽(받침 원판의 벽과 맞닿아 보이지 않지만 닫힌 입체로 둔다)
    t.tri(a0, d0, D, flat, flat, flat);
    t.tri(a0, D, A, flat, flat, flat);
    t.tri(b0, B, C, flat, flat, flat);
    t.tri(b0, C, c0, flat, flat, flat);
  }
  return t.geo();
}

/** 물림 기어 아랫면에서 아래로 튀어나온 V 이 셋(y = 0 이 기어 아랫면) */
function vTeeth(): THREE.BufferGeometry {
  const t = new Tris();
  // 홈의 안·바깥 벽과 맞닿지 않게 반지름으로도 .004 씩 좁게(홈에 들어가는 이)
  const R0 = K.NOTCH_R0 + 0.004;
  const R1 = K.NOTCH_R1 - 0.004;
  const nj = 20;
  for (let k = 0; k < 3; k++) {
    const c = K.NOTCH_PHI0 + k * 120 * DEG;
    for (let j = 0; j < nj; j++) {
      const a = c - K.NOTCH_HALF + (2 * K.NOTCH_HALF * j) / nj;
      const b = c - K.NOTCH_HALF + (2 * K.NOTCH_HALF * (j + 1)) / nj;
      const ha = K.notchH(a);
      const hb = K.notchH(b);
      const ia = polar(R0, a);
      const oa = polar(R1, a);
      const ib = polar(R0, b);
      const ob = polar(R1, b);
      t.quad([ia[0], ha, ia[1]], [oa[0], ha, oa[1]], [ob[0], hb, ob[1]], [ib[0], hb, ib[1]]);
      // 윗면(기어 아랫면과 맞닿아 보이지 않지만 닫힌 입체로 둔다)
      t.quad([ia[0], 0, ia[1]], [ib[0], 0, ib[1]], [ob[0], 0, ob[1]], [oa[0], 0, oa[1]]);
      t.quad([ia[0], 0, ia[1]], [ib[0], 0, ib[1]], [ib[0], hb, ib[1]], [ia[0], ha, ia[1]]);
      t.quad([oa[0], 0, oa[1]], [oa[0], ha, oa[1]], [ob[0], hb, ob[1]], [ob[0], 0, ob[1]]);
    }
  }
  return t.geo();
}

/** 홈 둘레를 노랗게 강조하는 호 띠(받침 원판 윗면 위, 기어 가장자리 바깥) */
function glowArcs(y: number): THREE.BufferGeometry {
  const t = new Tris();
  const r0 = K.NOTCH_R1 + 0.017;
  const r1 = r0 + 0.022;
  for (let k = 0; k < 3; k++) {
    const c = K.NOTCH_PHI0 + k * 120 * DEG;
    for (let j = 0; j < 12; j++) {
      const a = c - 25 * DEG + (50 * DEG * j) / 12;
      const b = c - 25 * DEG + (50 * DEG * (j + 1)) / 12;
      const ia = polar(r0, a);
      const oa = polar(r1, a);
      const ib = polar(r0, b);
      const ob = polar(r1, b);
      t.quad([ia[0], y, ia[1]], [oa[0], y, oa[1]], [ob[0], y, ob[1]], [ib[0], y, ib[1]]);
    }
  }
  return t.geo();
}

/** 웜: 축 +x, 가운데 (y 0, z 0). 심 r .015 · 한 줄 나사선(피치 .0377, 바깥 r .042) · 축 r .012. x0 = 첫 나사선 가운데 */
function wormGeo(x0: number, turns: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(cylGeo('x', 0.015, 0.16, 0.4, 0, 0, 20));
  parts.push(cylGeo('x', 0.012, 0.14, 0.455, 0, 0, 16));
  const t = new Tris();
  const pitch = 0.0377;
  const prof: [number, number][] = [
    [-0.0094, 0.0145],
    [-0.0035, 0.042],
    [0.0035, 0.042],
    [0.0094, 0.0145]
  ];
  const n = Math.ceil(turns * 24);
  // 방위 ψ 는 +y 에서 +z 쪽(rotation.x 가 + 일 때 돌아가는 쪽). 나사선 x = x0 + pitch·ψ/2π (오른나사)
  const at = (s: number, ax: number, rr: number): number[] => {
    const psi = (s / n) * turns * TAU;
    const x = x0 + (pitch * psi) / TAU + ax;
    return [x, rr * Math.cos(psi), rr * Math.sin(psi)];
  };
  for (let s = 0; s < n; s++) {
    for (let e = 0; e < 4; e++) {
      const p = prof[e]!;
      const q = prof[(e + 1) % 4]!;
      t.quad(at(s, p[0], p[1]), at(s, q[0], q[1]), at(s + 1, q[0], q[1]), at(s + 1, p[0], p[1]));
    }
  }
  parts.push(t.geo());
  return merge(parts);
}

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

function makeArrow(name: string, color: number, len: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.013, 0.013, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.04, 0.09, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.045, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  // 촉이 +x 끝에 오도록: 막대는 0 ~ len−.09, 촉은 len−.09 ~ len
  const l = Math.max(0.01, len - 0.09);
  bar.scale.x = l;
  head.position.x = l;
  return { grp, bar, head };
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

export default function buildD123(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.4));

  // ───────────── 재질 ─────────────
  const matDoor = paint(0x6f8796);
  const matFrameBar = paint(0x4d5a64);
  const matWindow = new THREE.MeshPhysicalMaterial({ color: 0xbfd9ea, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
  const matBase = paint(0x8fa2af);
  const matNotch = paint(0xffffff);
  matNotch.vertexColors = true;
  matNotch.side = THREE.DoubleSide;
  const matSteel = steel();
  const matBlue = paint(0x2f7fd8);
  matBlue.side = THREE.DoubleSide;
  const matOrange = paint(0xf08c1e);
  const matYellow = paint(0xe8c25a);
  const matFrame = paint(0x647f90);
  const matMotor = paint(0x4d5a64);
  const matShell = paint(0x2b2f33);
  matShell.side = THREE.DoubleSide; // 속이 빈 통이라 안쪽 면도 보인다
  const matGlass = paint(0xd6e8f4, { metalness: 0.3, roughness: 0.15 });
  const matPole = paint(0x8fa2af);
  const matBand = paint(YEL);
  const matGlow = glow(YEL, 0.8);
  matGlow.side = THREE.DoubleSide;

  // ───────────── 고정 부품 ─────────────
  g.add(named(mesh(boxGeo(-1.95, -1.65, 0.18, 1.25, -1.45, 1.15), matDoor), 'door'));
  g.add(named(mesh(boxGeo(-1.82, -1.78, 1.25, 2.25, -1.35, 0.3), matWindow), 'window'));
  g.add(
    named(
      mesh(merge([boxGeo(-1.84, -1.76, 2.25, 2.3, -1.4, 0.35), boxGeo(-1.84, -1.76, 1.25, 2.25, 0.3, 0.35), boxGeo(-1.84, -1.76, 1.25, 2.25, -1.4, -1.35)]), matFrameBar),
      'windowFrame'
    )
  );
  // 받침: 문 옆면에 붙은 상자 + 원판(홈 판이 든 고리는 따로 윗면을 그린다)
  {
    const cyl = (rIn: number, rOut: number): THREE.BufferGeometry => {
      const geo = lathe(rIn <= 0 ? rodProfile(rOut, 1.22, PY) : tubeProfile(rIn, rOut, 1.22, PY), 72);
      geo.translate(PX, 0, 0);
      return geo;
    };
    g.add(named(mesh(merge([boxGeo(-1.65, -0.85, 1.05, 1.22, -0.4, 0.4), cyl(0, K.NOTCH_R0), cyl(K.NOTCH_R1, 0.3)]), matBase), 'base'));
    const ns = notchSurface(PY, 1.22, 0x8fa2af, 0x647f90);
    ns.translate(PX, 0, 0);
    g.add(named(mesh(ns, matNotch), 'notches'));
  }
  // 세운 축(r .04, 위 둥근 뚜껑 r .05) · 와셔 · 육각 너트
  {
    const cap = new THREE.SphereGeometry(0.05, 24, 10, 0, TAU, 0, Math.PI / 2);
    cap.translate(PX, PY + 0.509, 0);
    g.add(named(mesh(merge([cylGeo('y', 0.04, PY - 0.08, PY + 0.53, PX, 0, 24), cap]), matSteel), 'shaft'));
    g.add(named(mesh(cylGeo('y', 0.1, PY + 0.4, PY + 0.42, PX, 0, 32), matSteel), 'washer'));
    g.add(named(mesh(cylGeo('y', 0.07, PY + 0.42, PY + 0.47, PX, 0, 6), matSteel), 'nut'));
  }

  // ───────────── 물림 기어(받침 틀: rotation.y = λ, 높이 + lift) ─────────────
  const clutchG = named(new THREE.Group(), 'clutchG');
  clutchG.position.set(PX, PY, 0);
  g.add(clutchG);
  clutchG.add(named(mesh(gearGeo(involuteOutline(24, 0.21667, 0.17917, Math.PI / 24), 0, 0.08, 0.045), matBlue), 'clutchGear'));
  clutchG.add(named(mesh(vTeeth(), matBlue), 'clutchTeeth'));

  // 누름 용수철: 물림 기어 윗면과 와셔 사이(축 둘레, 위로 뻗는다)
  const spring = coilSpring('spring', 6, 0.07, 0.012, 0xe8c25a);
  const springG = named(new THREE.Group(), 'springG');
  springG.position.set(PX, PY + 0.08, 0);
  springG.rotation.z = Math.PI / 2; // +x → +y
  springG.add(spring.group);
  g.add(springG);

  // 2단계: 들렸을 때 홈 둘레의 노랑 강조
  const notchGlow = named(mesh(glowArcs(PY + 0.0015), matGlow), 'notchGlow');
  notchGlow.translateX(PX);
  notchGlow.castShadow = false;
  notchGlow.receiveShadow = false;
  notchGlow.userData.noAO = true;
  g.add(notchGlow);

  // ───────────── 머리(P 에 원점, rotation.y = α) ─────────────
  const headG = named(new THREE.Group(), 'headG');
  headG.position.set(PX, PY, 0);
  g.add(headG);
  // 틀 판(축 둘레 구멍 r .045, 너트 위에 얹혀 돈다). 머리 로컬 x −.10~.845(껍데기 끝벽에 .005 묻힘), z −.12~.19(웜 받침까지)
  {
    const s = shapeFrom([
      [-0.1, -0.19],
      [SX + 0.005, -0.19],
      [SX + 0.005, 0.12],
      [-0.1, 0.12]
    ]);
    s.holes.push(circlePath(0, 0, 0.045));
    headG.add(named(mesh(plateY(s, 0.47, 0.51), matFrame), 'frame'));
  }
  // 작은 기어 10 + 웜 바퀴 20 + 사이 허브: 한 몸으로 틀에 매달린 축 둘레를 돈다
  const pinionG = named(new THREE.Group(), 'pinionG');
  pinionG.position.set(K.CENTER, 0, 0);
  headG.add(pinionG);
  pinionG.add(named(mesh(gearGeo(involuteOutline(10, 0.1, 0.0625, 0), 0.01, 0.15, 0.0215), matOrange), 'pinion'));
  {
    // 웜 바퀴 20 개(m = .012, 피치 반지름 .12). 이 하나가 웜 쪽(+z, 모양의 각 −90° = 90° + 10 피치)을 향해 웜의 홈에 앉도록 위상 90°
    pinionG.add(named(mesh(gearGeo(involuteOutline(20, 0.132, 0.105, Math.PI / 2), 0.2, 0.26, 0.0215), matYellow), 'wormWheel'));
    pinionG.add(named(mesh(lathe(tubeProfile(0.0215, 0.035, 0.15, 0.2), 32), matSteel), 'pinionHub'));
  }
  // 축 아래 끝은 작은 기어 아랫면(.01)보다 .005 내민다(끝면 겹침 방지)
  headG.add(named(mesh(cylGeo('y', 0.02, 0.005, 0.47, K.CENTER, 0, 20), matSteel), 'pinionShaft'));
  // 웜(자기 축 x, 자리 z +.15·h .23) — 모터 축과 한 몸. 검증에서 웜을 바퀴 앞(+z)으로 옮겼다: 뒤(−z)에 있으면
  // 앞에서 보는 카메라에서 웜 바퀴에 가려 보이지 않았다(설계표 「검증」).
  const wormG = named(new THREE.Group(), 'wormG');
  wormG.position.set(0, 0.23, 0.15);
  headG.add(wormG);
  // 웜 바퀴가 +z 쪽(웜의 방위 −z, ψ = 270°)에서 웜을 만나는 자리에 홈(나사산 사이)이 오도록 첫 나사선 가운데를 정한다
  wormG.add(named(mesh(wormGeo(K.CENTER - 0.0377 / 4 - 3 * 0.0377, 5.6), matSteel), 'worm'));
  headG.add(named(mesh(merge([boxGeo(0.12, 0.15, 0.2, 0.47, 0.125, 0.175), boxGeo(0.41, 0.44, 0.2, 0.47, 0.125, 0.175)]), matFrame), 'wormBearings'));
  headG.add(named(mesh(cylGeo('x', 0.07, 0.45, 0.8, 0.23, 0.15, 32), matMotor), 'motor'));
  // 모터 받침: 틀 판에서 내려와 모터 윗면을 붙든다
  headG.add(named(mesh(boxGeo(0.56, 0.66, 0.295, 0.47, 0.105, 0.185), matFrame), 'motorMount'));
  // 거울 머리 껍데기: 속이 빈 둥근 모서리 통(바닥·벽·윗판), 머리 로컬 x SX(.84)~1.75.
  // 검증에서 껍데기를 x .45 → .84 부터로 줄였다: 모터(x .45~.80)가 껍데기 밖 덮개를 뗀 기어 자리에 오게 해 반투명 없이 모든 단계에서 보인다.
  {
    const outer = roundedRect(SX, -0.18, 1.75, 0.32, 0.09);
    const wall = roundedRect(SX, -0.18, 1.75, 0.32, 0.09);
    wall.holes.push(roundedRect(SX + 0.02, -0.16, 1.73, 0.3, 0.07));
    headG.add(named(mesh(merge([plateY(outer, 0, 0.02), plateY(wall, 0.02, 0.68), plateY(roundedRect(SX, -0.18, 1.75, 0.32, 0.09), 0.68, 0.7)]), matShell), 'shell'));
  }
  headG.add(named(mesh(boxGeo(SX + 0.08, 1.65, 0.08, 0.62, -0.335, -0.318), matGlass), 'glass'));

  // ───────────── 기둥(세계 x .07, z = Z(t)) ─────────────
  const poleG = named(new THREE.Group(), 'poleG');
  poleG.position.set(K.POLE_X, 0, 1.3);
  g.add(poleG);
  poleG.add(named(mesh(lathe(rodProfile(K.POLE_R, 0.18, 2.4), 48), matPole), 'pole'));
  poleG.add(
    named(
      mesh(
        merge([0.45, 0.85, 2.15].map((y) => lathe(tubeProfile(K.POLE_R, K.POLE_R + 0.003, y, y + 0.12), 48))),
        matBand
      ),
      'poleBands'
    )
  );

  // ───────────── 화살표 ─────────────
  // 기둥이 머리를 미는 힘(빨강)·손으로 되돌리는 힘(보라 0x7a4fd0): 머리 묶음의 자식이라 머리를 따라간다
  const hit = makeArrow('hitArrow', 0xd94a3a, 0.45);
  const hand = makeArrow('handArrow', 0x7a4fd0, 0.45);
  headG.add(hit.grp, hand.grp);
  // 안 보일 때의 자리(이름표 검사가 축 상자 속으로 오해하지 않게 머리 바깥 빈 곳)
  hit.grp.position.set(1.4, HIDE_Y, K.FACE_FRONT + 0.45);
  hand.grp.position.set(1.45, HIDE_Y, K.FACE_FRONT + 0.45);

  // ───────────── 지시선 자리 ─────────────
  tipMesh('tipHead', headG, 1.1, 0.7, -0.07);
  tipMesh('tipDoor', g, -1.65 - 0.15, 0.75, 1.15);
  tipMesh('tipShaft', g, PX, PY + 0.557, 0);
  tipMesh('tipPole', poleG, 0, 2.4, 0);
  // 모터·웜은 앞(+z) 면에(위는 틀 판이 덮는다)
  tipMesh('tipMotor', headG, 0.72, 0.23, 0.15 + 0.071);
  tipMesh('tipWorm', headG, 0.3, 0.23, 0.15 + 0.043);
  tipMesh('tipWheel', headG, K.CENTER + 0.126, 0.26, 0.03);
  tipMesh('tipPinion', headG, K.CENTER + 0.05, 0.08, 0.087);
  tipMesh('tipClutch', g, PX, PY + 0.083, 0.2);
  // V 홈 강조 호(앞쪽 카메라에 마주 보는 홈: 방위 300°) 위의 점
  tipMesh('tipNotch', g, PX + (K.NOTCH_R1 + 0.023) * Math.cos(300 * DEG), PY + 0.0015, -(K.NOTCH_R1 + 0.023) * Math.sin(300 * DEG));
  const tipSpring = tipMesh('tipSpring', g, PX + 0.01, PY + 0.24, 0.083);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  type Parent = 'world' | 'head' | 'pole' | 'hit' | 'hand';
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    parent: Parent;
    still?: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '거울 머리', k: 0.62, pos: [1.35, 1.05, 0.2], target: 'tipHead', parent: 'head' },
    { stage: 0, text: '문', k: 0.6, pos: [-1.5, 0.8, 1.35], target: 'tipDoor', parent: 'world' },
    { stage: 0, text: '세운 축', k: 0.58, pos: [-1.6, 2.25, 0.45], target: 'tipShaft', parent: 'world' },
    { stage: 0, text: '기둥', k: 0.58, pos: [0.38, 2.6, 0.0], target: 'tipPole', parent: 'pole' },
    { stage: 1, text: '모터', k: 0.5, pos: [0.85, -0.3, 0.45], target: 'tipMotor', parent: 'head' },
    { stage: 1, text: '웜', k: 0.5, pos: [0.12, 0.85, 0.5], target: 'tipWorm', parent: 'head', still: true },
    { stage: 1, text: '웜 바퀴', k: 0.5, pos: [0.6, 0.8, 0.1], target: 'tipWheel', parent: 'head', still: true },
    { stage: 1, text: '작은 기어', k: 0.5, pos: [0.5, -0.2, 0.5], target: 'tipPinion', parent: 'head', still: true },
    { stage: 1, text: '물림 기어', k: 0.5, pos: [-1.3, 1.1, 0.75], target: 'tipClutch', parent: 'world', still: true },
    { stage: 2, text: 'V 홈', k: 0.5, pos: [-0.7, 1.2, 0.65], target: 'tipNotch', parent: 'world' },
    { stage: 2, text: '누름 용수철', k: 0.5, pos: [-1.7, 1.95, 0.5], target: 'tipSpring', parent: 'world' },
    { stage: 2, text: '미는 힘', k: 0.5, pos: [0.15, 0.2, 0], target: null, parent: 'hit' },
    { stage: 2, text: '손으로 되돌림', k: 0.5, pos: [0.15, 0.2, 0], target: null, parent: 'hand' }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    // 지시선 없음: 대상을 빈 자기 자식 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    const parent = def.parent === 'head' ? headG : def.parent === 'pole' ? poleG : def.parent === 'hit' ? hit.grp : def.parent === 'hand' ? hand.grp : tagRoot;
    parent.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1; // update 를 아직 못 받았거나 멈춘 상태면 조작이 바로 목표 자세로 간다
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  // 조작 상태: α_m·λ 를 각각 지금 값에서 목표로 S 곡선으로 옮긴다
  interface Anim {
    a: number;
    b: number;
    t0: number;
    d: number;
  }
  let manual = false;
  let mt = 0; // 조작 시계(정지 중에는 가지 않는다)
  const ctl = { fold: 0, bump: 0 };
  const anAm: Anim = { a: 0, b: 0, t0: 0, d: 0 };
  const anLam: Anim = { a: 0, b: 0, t0: 0, d: 0 };
  let handMode = false; // 손으로 되돌리는 중(보라 화살표)
  const val = (an: Anim): number => (an.d <= 0 ? an.b : an.a + (an.b - an.a) * K.S((mt - an.t0) / an.d));
  const setAnim = (an: Anim, to: number, d: number): void => {
    an.a = val(an);
    an.b = to;
    an.t0 = mt;
    an.d = stopped() ? 0 : d;
  };
  // 「자동으로 보기」로 돌아갈 때 0.5 초에 걸쳐 자동 자세로 잇는다
  let blendK = 0;
  let blendFrom: K.Pose | null = null;
  const BLEND_T = 0.5;

  const pose = (): K.Pose => {
    if (manual) return { am: val(anAm), lam: val(anLam) };
    const p = K.autoAt(tm);
    if (blendK > 0 && blendFrom !== null) {
      const w = K.S(blendK);
      p.am += (blendFrom.am - p.am) * w;
      p.lam += (blendFrom.lam - p.lam) * w;
    }
    return p;
  };

  interface View {
    am: number;
    lam: number;
    poleOn: boolean;
    poleZ: number;
    hitOn: boolean;
    handOn: boolean;
  }
  let cur: K.Pose = { am: 0, lam: 0 };
  let curView: View = { am: 0, lam: 0, poleOn: false, poleZ: 1.3, hitOn: false, handOn: false };

  const apply = (): void => {
    const p = pose();
    cur = p;
    const alpha = p.am + p.lam;
    headG.rotation.y = alpha;
    clutchG.rotation.y = p.lam;
    const lift = K.liftOf(p.lam);
    clutchG.position.y = PY + lift;
    springG.position.y = PY + 0.08 + lift;
    const sLen = 0.4 - 0.08 - lift;
    spring.set(sLen);
    tipSpring.position.y = PY + 0.08 + lift + sLen * 0.5;
    pinionG.rotation.y = K.pinionAngle(alpha, p.lam);
    // 웜이 바퀴 앞(+z)에 있어, 오른나사 웜의 접점 나사산이 바퀴 이와 같은 쪽(+x)으로 가려면 −x 축 둘레로 돈다
    wormG.rotation.x = -K.wormAngle(alpha, p.lam);

    // 기둥·화살표
    let poleOn = false;
    let pz = 1.3;
    let hitOn = false;
    let handOn = false;
    let front = true;
    if (manual) {
      if (anLam.b !== 0) {
        poleOn = true;
        front = anLam.b > 0;
        pz = front ? K.poleZFront(p.lam) : K.poleZBack(p.lam);
        hitOn = true;
      }
      handOn = handMode && Math.abs(p.lam) > 0.5 * DEG;
      if (handOn) front = p.lam < 0;
    } else {
      poleOn = K.poleVisibleAuto(tm);
      if (poleOn) pz = K.poleZ(K.mod(tm, K.T));
      hitOn = K.pushingAuto(tm);
      handOn = K.handAuto(tm);
    }
    poleG.visible = poleOn;
    poleG.position.z = pz;
    hit.grp.visible = hitOn;
    hand.grp.visible = handOn;
    if (hitOn) {
      // 닿는 점: 기둥 중심을 머리 로컬로 옮긴 x. 앞면(z .18)이나 뒷면(z −.335)에 수직으로 길이 .45
      const xl = Math.min(1.68, K.POLE_DX * Math.cos(p.lam) - pz * Math.sin(p.lam));
      hit.grp.position.set(xl, 0.35, front ? K.FACE_FRONT + 0.45 : K.FACE_BACK - 0.45);
      hit.grp.rotation.y = front ? Math.PI / 2 : -Math.PI / 2;
    } else {
      hit.grp.position.set(1.4, HIDE_Y, K.FACE_FRONT + 0.45);
      hit.grp.rotation.y = 0;
    }
    if (handOn) {
      // 머리를 되돌리는 쪽(앞으로 젖혔으면 뒷면에서, 뒤로 젖혔으면 앞면에서)에서 면에 수직으로
      const back = p.lam >= 0;
      hand.grp.position.set(1.45, 0.35, back ? K.FACE_BACK - 0.45 : K.FACE_FRONT + 0.45);
      hand.grp.rotation.y = back ? -Math.PI / 2 : Math.PI / 2;
    } else {
      hand.grp.position.set(1.45, HIDE_Y, K.FACE_FRONT + 0.45);
      hand.grp.rotation.y = 0;
    }

    notchGlow.visible = stage === 2 && lift > 0.02;

    // 이름표
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (def.parent === 'pole') vis = vis && poleOn;
      else if (def.parent === 'hit') vis = vis && hitOn;
      else if (def.parent === 'hand') vis = vis && handOn;
      // 「모터로 접기」 단계에서 뒤에서 밀려 머리가 카메라 쪽으로 오면(λ < −10°) 머리를 따라가는 이름표가 한데 몰려 겹치므로 잠시 숨긴다
      if (def.stage === 1 && def.parent === 'head' && p.lam < -10 * DEG) vis = false;
      w.visible = vis;
    }
    // 힘 이름표는 화살표 끝(꼬리 쪽) 위에 둔다: 화살표 로컬 x 끝
    curView = { am: p.am, lam: p.lam, poleOn, poleZ: pz, hitOn, handOn };
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const AM_EPS = 1e-6;
  /** 부딪힘 λ 목표를 정한다: 접혀 있는 동안은 받지 않고, 접으려 하면 물림 기어가 먼저 제자리로 돌아온다 */
  const syncLam = (): void => {
    const folded = anAm.b > AM_EPS || val(anAm) > AM_EPS;
    const want = folded ? 0 : ctl.bump * 45 * DEG;
    if (Math.abs(want - anLam.b) > 1e-9) {
      setAnim(anLam, want, want === 0 ? 1.0 : 0.6);
      handMode = want === 0 && ctl.bump === 0 && !folded;
      if (want !== 0 && !stopped()) pendingPole = true;
    }
  };
  let pendingPole = false;

  const enterManual = (): void => {
    if (manual) return;
    const p = K.autoAt(tm);
    manual = true;
    blendK = 0;
    blendFrom = null;
    anAm.a = anAm.b = p.am;
    anAm.d = 0;
    anLam.a = anLam.b = p.lam;
    anLam.d = 0;
    ctl.fold = 0;
    ctl.bump = 0;
    handMode = false;
  };

  const setControl = (id: string, v: number): void => {
    if (id !== 'fold' && id !== 'bump') return;
    enterManual();
    if (id === 'fold') {
      ctl.fold = v >= 0.5 ? 1 : 0;
      setAnim(anAm, ctl.fold * K.AM_MAX, 3);
    } else {
      ctl.bump = Math.round(K.clamp(v, -1, 1));
    }
    syncLam();
    apply();
  };

  const resetControls = (): void => {
    if (!manual) return;
    const from = pose();
    // 지금 자세와 가장 비슷한 자동 시각으로 이어 붙인다
    let c = 0.3;
    if (from.am > 1e-4) {
      if (anAm.b >= from.am - 1e-6 && anAm.b > 0) c = 1 + 3 * K.invS(from.am / K.AM_MAX);
      else c = 5 + 3 * K.invS(1 - from.am / K.AM_MAX);
      if (from.am >= K.AM_MAX - 1e-4) c = 4.5;
    } else if (from.lam > 1e-4) {
      c = 11.5 + 2 * K.invS(1 - Math.min(1, from.lam / K.LAM_MAX));
    }
    tm = tm - K.mod(tm, K.T) + c;
    manual = false;
    pendingPole = false;
    blendFrom = stopped() ? null : from;
    blendK = blendFrom === null ? 0 : 1;
    apply();
  };

  // ───────────── 소리 ─────────────
  const tone = new MdTone('sine');
  let lastAm = 0;
  let lastLamAbs = 0;
  let lastPush = false;

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const am = curView.am;
    const lam = curView.lam;
    const alpha = am + lam;
    out.push({ label: '거울 각', value: `${(alpha / DEG).toFixed(0)}°` });
    out.push({ label: '모터가 돌린 각', value: `${(am / DEG).toFixed(0)}°` });
    let slip = `${(lam / DEG).toFixed(0)}°`;
    if (manual && ctl.bump !== 0 && anAm.b > AM_EPS) slip += '(접힌 동안은 부딪힘을 받지 않아요)';
    out.push({ label: '물림 기어 미끄러짐', value: slip });
    out.push({ label: '물림 기어 들림', value: `${(K.liftOf(lam) * 100).toFixed(1)}(모형 단위 ×100)` });
    out.push({ label: '웜이 돈 횟수', value: `${(K.wormAngle(alpha, lam) / TAU).toFixed(2)}바퀴` });
    const principle = [
      '단추를 누르면 모터가 거울을 접어요. 무엇에 부딪혀도 거울이 젖혀져 부서지지 않아요.',
      '물림 기어는 몸체에 붙어 있어 돌지 않아요. 모터가 돌리는 작은 기어가 그 둘레를 구르면 작은 기어를 품은 거울 머리가 돌아요.',
      '웜은 바퀴 쪽에서 돌릴 수 없어요. 그래서 밀면 작은 기어와 물림 기어가 한 덩이로 돌고, 물림 기어가 V 홈을 타고 올라 용수철을 누르며 미끄러져요. 되돌리면 V 홈에 딸깍 들어가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '기어 덮개를 떼고 목 부분(기어 자리)을 실제보다 크게 그렸어요. 실물은 모터와 기어가 거울 머리 껍데기 속에 들어 있고 기어가 여러 단이에요.' });
    out.push({ label: '메모', value: '기둥은 차가 지나가며 스치는 것을 보인 것이에요(차 대신 기둥이 움직여요). 기둥은 머리를 밀고 지나간 뒤 전시대 끝에서 멈췄다 사라지고, 손으로 되돌린 뒤 처음 모습으로 돌아가 되풀이해요.' });
    out.push({ label: '메모', value: '색: 파랑은 몸체 쪽 물림 기어, 주황은 머리 쪽 작은 기어, 노랑은 웜 바퀴·용수철, 빨강은 부딪히는 힘, 보라는 손이 미는 힘이에요.' });
    if (manual) out.push({ label: '메모', value: '젖혀진 채 접기를 누르면, 모형은 물림 기어를 V 홈에 다시 앉히면서 접어요.' });
    if (stage === 2) out.push({ label: '메모', value: '노랗게 빛나는 호는 물림 기어가 들렸을 때 홈이 있는 자리를 알려 줘요. 작은 기어가 머리와 함께 돌아도 웜에 잠겨 제 몫으로는 돌지 못해요.' });
    return out;
  };

  const snd = (dt: number, speed: number): void => {
    const adv = Math.abs(dt * speed);
    const rate = adv > 1e-5 ? Math.abs(cur.am - lastAm) / adv : 0;
    if (adv > 1e-5 && adv < 0.5 && rate > 1e-3 && rate < 5) {
      const turnsPerSec = (K.WORM_TURNS * K.RATIO * rate) / TAU;
      tone.set(120 + 25 * turnsPerSec, 0.12);
    } else tone.set(120, 0);
    lastAm = cur.am;
    if (adv < 0.5) {
      const push = curView.hitOn;
      if ((push && !lastPush) || pendingPole) mdPluck(260, 0.6);
      pendingPole = false;
      lastPush = push;
      const la = Math.abs(cur.lam);
      if (lastLamAbs > DEG && la <= DEG) mdPluck(1300, 0.45);
      lastLamAbs = la;
    } else {
      lastPush = curView.hitOn;
      lastLamAbs = Math.abs(cur.lam);
    }
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '접히는 거울', hint: '단추를 누르면 거울이 뒤로 접혀요. 기둥에 부딪히면 모터가 돌지 않아도 거울이 젖혀져요.', view: { pos: [1.8, 2.8, 3.3], target: [-0.6, 1.5, -0.3] } },
      { id: 'gears', label: '모터로 접기', hint: '모터가 웜을 돌리고, 주황 작은 기어가 파랑 물림 기어 둘레를 굴러요. 그래서 거울 머리 전체가 돌아요.', view: { pos: [-0.1, 2.7, 1.9], target: [-0.95, 1.5, -0.1] } },
      { id: 'slip', label: '부딪히면 미끄러짐', hint: '부딪히면 작은 기어는 웜에 잠겨 돌지 못해요. 대신 파랑 물림 기어가 V 홈을 타고 올라 노란 용수철을 누르며 미끄러져요.', view: { pos: [-1.35, 3.75, 2.6], target: [-0.7, 1.4, -0.35] } }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'fold', label: '접기(거울)', min: 0, max: 1, step: 1, value: 0 },
      { id: 'bump', label: '부딪힘', min: -1, max: 1, step: 1, value: 0 }
    ],
    presets: [
      { label: '접기', values: { fold: 1 } },
      { label: '펴기', values: { fold: 0 } },
      { label: '앞에서 부딪힘', values: { bump: 1 } },
      { label: '뒤에서 밀림', values: { bump: -1 } },
      { label: '손으로 되돌림', values: { bump: 0 } }
    ],
    setControl,
    resetControls,
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      mt += dt * speed;
      if (blendK > 0) blendK = Math.max(0, blendK - Math.abs(dt * speed) / BLEND_T);
      if (manual) syncLam();
      apply();
      snd(dt, speed);
    },
    view: { pos: [1.8, 2.8, 3.3], target: [-0.6, 1.5, -0.3] },
    dispose(): void {
      tone.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
