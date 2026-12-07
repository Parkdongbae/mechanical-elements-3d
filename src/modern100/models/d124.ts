// 124 전동 트렁크의 밀대 — 모터가 감속 기어로 긴 나사를 돌리면 문 쪽 관에 붙은 너트가 나사를 따라 올라가 밀대가 늘어나고
// 문을 경첩 둘레로 밀어 올린다. 속의 용수철이 문 무게를 덜어 준다. 설계표 docs/modern100-sheets/124.md · 식은 kit/k124.ts.
// 자동 움직임은 시각 t 만의 닫힌 식(T = 14 초). 조작(문 열림)은 모든 단계에서 되고 정지 중에도 바로 그 자세로 그린다.
// 좌표: 옆에서 본 (x, y), z 는 따로. 문 묶음은 경첩에서 rotation.z = −72° + θ, 밀대 묶음은 차 쪽 공 이음 A 에서 로컬 +x 가 밀대 축.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { lathe, merge, mesh, rodProfile, shapeFrom, threadedRod, tubeProfile, extrude } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k124';
import { MdTone } from '../sound';

const DEG = K.DEG;
const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const YELLOW = 0xe8c25a;
const RED = 0xd94a3a;
const GREEN = 0x2fae5a;
/** 밀대 축 z */
const ZR = 0.3;
/** 속 부품 위치(s = A 에서 축을 따라 잰 거리) */
const S_PLUG1 = 0.55;
/** 용수철 끝(문 쪽): 칸막이 아래 */
const S_SPRING_END = 0.045;

/** 축 x 방향의 관: 로컬 x a0 ~ a1, 안 r rIn ~ 바깥 r rOut (각 범위를 줄 수 있다) */
function tubeX(rIn: number, rOut: number, a0: number, a1: number, phiStart = 0, phiLen = TAU): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, a0, a1), 64, phiStart, phiLen);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 앞쪽(+z) 반을 잘라 낸 축 x 방향의 관 + 잘린 두 면(살구색). 뒤쪽 반(z ≤ 0)만 남는다 */
function cutTube(rIn: number, rOut: number, a0: number, a1: number, mat: THREE.Material, cutMat: THREE.Material, name: string): THREE.Group {
  const grp = named(new THREE.Group(), name);
  // lathe 의 φ = π/2 ~ 3π/2 가 rotateZ(−90°) 뒤 z ≤ 0 쪽
  grp.add(named(mesh(tubeX(rIn, rOut, a0, a1, Math.PI / 2, Math.PI), mat), `${name}Wall`));
  const faces = merge([boxGeo(a0, a1, rIn, rOut, 0, 0.001), boxGeo(a0, a1, -rOut, -rIn, 0, 0.001)]);
  grp.add(named(mesh(faces, cutMat), `${name}Face`));
  grp.visible = false;
  return grp;
}

/** 축 x 방향의 원기둥 */
function rodX(r: number, a0: number, a1: number, segs = 48): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, a0, a1), segs);
  g.rotateZ(-Math.PI / 2);
  return g;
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

/** +x 방향 화살표(길이를 바꿀 수 있다). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

function finishOverlay(o: THREE.Object3D): void {
  o.layers.set(1);
  o.userData.noAO = true;
  const m = o as THREE.Mesh;
  if (m.isMesh === true) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
}

function makeArrow(name: string, color: number): Arrow {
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
  grp.add(bar, head);
  grp.traverse(finishOverlay);
  setMM(grp, { kind: 'arrow' });
  const a = { grp, bar, head };
  setArrowLen(a, 0.45);
  return a;
}

function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

/** 점선(깊이 검사를 끄고 나중에 그림). set(p0, p1) 로 두 점 사이에 긴 칸 12개 */
interface Dashed {
  grp: THREE.Group;
  set(p0: THREE.Vector3, p1: THREE.Vector3): void;
}

function makeDashed(name: string, color: number): Dashed {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const geo = new THREE.BoxGeometry(1, 0.008, 0.008);
  geo.translate(0.5, 0, 0);
  const N = 12;
  const dashes: THREE.Mesh[] = [];
  for (let i = 0; i < N; i++) {
    const d = named(mesh(geo, m), `dash${i}`);
    dashes.push(d);
    grp.add(d);
  }
  grp.traverse(finishOverlay);
  setMM(grp, { kind: 'arrow' });
  const dir = new THREE.Vector3();
  return {
    grp,
    set(p0, p1): void {
      dir.copy(p1).sub(p0);
      const len = dir.length();
      const ang = Math.atan2(dir.y, dir.x);
      const few = len < 0.12;
      dashes.forEach((d, i) => {
        const on = few ? i === 0 : true;
        d.visible = on;
        if (!on) return;
        const f0 = few ? 0 : i / N;
        const f1 = few ? 1 : i / N + 0.55 / N;
        d.position.set(p0.x + dir.x * f0, p0.y + dir.y * f0, p0.z);
        d.rotation.z = ang;
        d.scale.x = Math.max(0.004, len * (f1 - f0));
      });
    }
  };
}

export default function buildD124(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 1.8));

  // ───────────── 재질 ─────────────
  const two = <T extends THREE.Material>(m: T): T => {
    m.side = THREE.DoubleSide;
    return m;
  };
  const matBody = two(paint(0x6f8796, { roughness: 0.5 }));
  const matBodyFar = two(paint(0x5d7381, { roughness: 0.5 }));
  const matPillar = paint(0x7d94a2, { roughness: 0.5 });
  const matCut = two(paint(0xf2c79b, { roughness: 0.6 }));
  const matPost = paint(0x647f90, { roughness: 0.45 });
  const matFloor = paint(0x4d5a64, { roughness: 0.6 });
  const matBumper = paint(0x2b2f33, { roughness: 0.55 });
  const matHinge = paint(0x9aa3ad, { roughness: 0.3, metalness: 0.6 });
  const matGlass = paint(0x3b4a55, { roughness: 0.2, metalness: 0.3 });
  const matBracket = paint(0x647f90, { roughness: 0.45 });
  const matBlue = two(paint(BLUE, { roughness: 0.4 }));
  const matBlueTube = two(paint(BLUE, { roughness: 0.4 }));
  const matOrange = two(paint(ORANGE, { roughness: 0.4 }));
  const matYellow = two(paint(YELLOW, { roughness: 0.4 }));
  const matSteel = paint(0x9aa3ad, { roughness: 0.3, metalness: 0.7 });
  const matMotor = paint(0x4a5058, { roughness: 0.5 });
  // 감속 기어 상자는 모터(짙은 회색)와 구별되게 밝은 쇠색
  const matGearBox = paint(0xa9b3bc, { roughness: 0.4, metalness: 0.4 });
  const matPlug = paint(0x7d8a96, { roughness: 0.45, metalness: 0.4 });
  const matRotor = paint(0xcfd6dc, { roughness: 0.35, metalness: 0.5 });
  const matMark = paint(0xd94a3a, { roughness: 0.5 });

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geo, mat), name);

  // ───────────── 차 몸(고정) ─────────────
  g.add(mk(merge([cylGeo('y', 0.08, 0.18, 0.85, -1.6, 0, 32), cylGeo('y', 0.08, 0.18, 0.85, -0.2, 0, 32)]), matPost, 'posts'));
  g.add(mk(boxGeo(-2.0, 0.55, 0.85, 1.1, -0.45, 0.45), matBody, 'lowerBody'));
  // 짐칸 바닥: 먼 쪽 옆판과 겹치지 않게 z −0.40 부터
  g.add(mk(boxGeo(-2.0, 0.55, 1.1, 1.2, -0.4, 0.45), matFloor, 'floor'));
  g.add(mk(rboxGeo(0.55, 1.22, 0.85, 1.22, -0.45, 0.45, 0.05, 0.01), matBumper, 'bumper'));
  g.add(mk(boxGeo(-2.0, 0.7, 2.65, 2.75, -0.45, 0.45), matBody, 'roof'));
  {
    // 먼 쪽 옆판: 범퍼와 겹치지 않게 범퍼 윗면(1.22) 위에서 비스듬한 가장자리와 만난다
    const xs = 1.125 - ((1.22 - 1.1) / (2.65 - 1.1)) * (1.125 - 0.66);
    const far = extrude(
      shapeFrom([
        [-2.0, 1.1],
        [0.55, 1.1],
        [0.55, 1.22],
        [xs, 1.22],
        [0.66, 2.65],
        [-2.0, 2.65]
      ]),
      0.05,
      0,
      2
    );
    far.translate(0, 0, -0.425);
    g.add(mk(far, matBodyFar, 'farSide'));
  }
  g.add(mk(cylGeo('z', 0.03, -0.45, 0.45, 0.7, 2.65, 24), matHinge, 'hinge'));

  // D 기둥 안쪽 판: 가까운 쪽 옆판(바깥 껍데기)을 떼어 내면 밀대 뒤(차 안쪽, z .15~.20)에 보이는 판.
  // 닫힌 문 안쪽 면에서 0.07~0.29 안쪽, 범퍼 윗면(y 1.22)에서 지붕 아래(y 2.65)까지. 밀대(z ≥ .215)보다 뒤라 가리지 않는다.
  // (검증에서 고침: 만든 사람은 바깥 z .40~.45 의 띠가 밀대를 가려 띠를 빼고 공 이음을 범퍼 위 기둥에 세웠는데,
  //  실물은 차체 옆 기둥에 붙으므로 기둥을 밀대 뒤 z 로 옮기고 공 이음을 그 판에 핀으로 붙였다)
  {
    const pil = extrude(
      shapeFrom([
        [0.6264, 2.65],
        [1.091, 1.22],
        [0.8597, 1.22],
        [0.3951, 2.65]
      ]),
      0.05,
      0,
      2
    );
    pil.translate(0, 0, 0.175);
    g.add(mk(pil, matPillar, 'dPillar'));
  }
  // 차 쪽 받침: D 기둥 안쪽 판에 박힌 핀 끝의 공 이음 A
  g.add(mk(cylGeo('z', 0.02, 0.195, ZR - 0.04 + 0.005, K.A[0], K.A[1], 16), matBracket, 'bodyBracket'));
  g.add(mk(new THREE.SphereGeometry(0.04, 24, 16).translate(K.A[0], K.A[1], ZR), matHinge, 'bodyBall'));

  // ───────────── 문(문 묶음, 경첩에서 rotation.z) ─────────────
  const doorG = named(new THREE.Group(), 'doorG');
  doorG.position.set(K.HG[0], K.HG[1], 0);
  g.add(doorG);
  // 문 판은 경첩 축에서 0.025 떨어져 시작한다(0 에서 시작하면 다 열렸을 때 안쪽 모서리가 지붕 끝에 0.018 박힌다 — 검증에서 고침)
  doorG.add(mk(boxGeo(0.025, 1.4, 0, 0.08, -0.45, 0.2), matBody, 'gatePanel'));
  doorG.add(mk(boxGeo(0.08, 0.62, 0.08, 0.084, -0.4, 0.15), matGlass, 'gateGlass'));
  doorG.add(mk(merge([boxGeo(0.025, 0.18, 0, 0.08, 0.2, 0.45), boxGeo(0.75, 1.4, 0, 0.08, 0.2, 0.45)]), matBody, 'gateFrame'));
  doorG.add(mk(boxGeo(0.28, 0.36, -0.06, 0, 0.12, 0.2), matBracket, 'gateBracket'));
  doorG.add(mk(cylGeo('z', 0.02, 0.19, ZR - 0.04 + 0.004, K.B_LOC[0], K.B_LOC[1], 16), matBracket, 'gatePin'));
  doorG.add(mk(new THREE.SphereGeometry(0.04, 24, 16).translate(K.B_LOC[0], K.B_LOC[1], ZR), matHinge, 'gateBall'));
  // 문 무게 중심 표시(힘의 팔 단계만): 검정 원판 + 흰 두 부채꼴
  const cgG = named(new THREE.Group(), 'cgMark');
  cgG.position.set(K.CG_LOC[0], K.CG_LOC[1], 0.46);
  {
    // 무게 중심은 문 아래 빈 자리라 부품이 아니라 표시(화살표처럼 깊이 검사를 끄고 나중에 그린다)
    const mb = (c: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, depthTest: false, depthWrite: false });
    const black = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), mb(0x15191d));
    black.name = 'cgBlack';
    const w1 = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16, 0, Math.PI / 2), mb(0xf4f4f4));
    const w2 = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16, Math.PI, Math.PI / 2), mb(0xf4f4f4));
    w1.position.z = 0.002;
    w2.position.z = 0.002;
    w1.name = 'cgWhiteA';
    w2.name = 'cgWhiteB';
    // 밝은 배경에서도 흰 부채꼴이 보이게 검정 테
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.06, 32), mb(0x15191d));
    ring.name = 'cgRing';
    black.renderOrder = 8;
    ring.renderOrder = 8;
    w1.renderOrder = 9;
    w2.renderOrder = 9;
    cgG.add(black, ring, w1, w2);
    cgG.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(cgG, { kind: 'arrow' });
  }
  doorG.add(cgG);

  // ───────────── 밀대(밀대 묶음, A 에 두고 로컬 +x 가 축) ─────────────
  const rodG = named(new THREE.Group(), 'rodG');
  rodG.position.set(K.A[0], K.A[1], ZR);
  g.add(rodG);
  // 아래 마개: 공 이음이 들어앉도록 가운데가 뚫린 고리. 차 쪽 핀이 D 기둥 안쪽 판(−z)에서 오므로 −z 쪽에 홈(위 마개와 같은 ±34°)
  rodG.add(mk(tubeX(0.045, 0.06, 0, 0.05, Math.PI + 34 * DEG, TAU - 68 * DEG), matBlue, 'endCap'));
  const motorTube = mk(tubeX(0.055, 0.06, 0.05, 0.55), matBlueTube, 'motorTube');
  rodG.add(motorTube);
  // 속 보기 단계: 앞쪽(+z) 반을 잘라 낸 관과 살구색 잘린 면(반투명 대신)
  const motorTubeCut = cutTube(0.055, 0.06, 0.05, 0.55, matBlueTube, matCut, 'motorTubeCut');
  rodG.add(motorTubeCut);
  // 속: 모터(앞 끝에 도는 부분), 감속 기어 상자, 받침(나사가 닿는 면)
  rodG.add(mk(rodX(0.045, 0.1, 0.3), matMotor, 'motor'));
  const rotorG = named(new THREE.Group(), 'rotorG');
  rotorG.add(mk(rodX(0.04, 0.07, 0.1), matRotor, 'rotor'));
  rotorG.add(mk(boxGeo(0.07, 0.1, 0.025, 0.041, -0.008, 0.008), matMark, 'rotorMark'));
  rodG.add(rotorG);
  rodG.add(mk(rodX(0.055, 0.3, 0.47), matGearBox, 'gearBox'));
  rodG.add(mk(rodX(0.055, 0.47, S_PLUG1), matPlug, 'bearing'));
  // 나사(오른나사, 피치 .06): s .55 ~ .995
  const screwG = named(new THREE.Group(), 'screwG');
  screwG.position.set(S_PLUG1, 0, 0);
  {
    const sg = threadedRod({ rMajor: 0.022, depth: 0.006, pitch: K.PITCH, y0: 0, y1: 0.445, segs: 36, capBottom: true, capTop: true });
    sg.rotateZ(-Math.PI / 2);
    screwG.add(mk(sg, matSteel, 'screw'));
  }
  rodG.add(screwG);
  // 용수철: 받침 위(s .55)에서 문 쪽 칸막이 아래까지
  const spring = coilSpring('spring', 10, 0.06, 0.01, YELLOW);
  spring.group.name = 'springG';
  spring.group.position.set(S_PLUG1, 0, 0);
  rodG.add(spring.group);
  // 문 쪽에 붙어 L 과 함께 움직이는 것(slideG 원점 = s L = 문 쪽 공 이음 자리)
  const slideG = named(new THREE.Group(), 'slideG');
  rodG.add(slideG);
  const nutTube = mk(tubeX(0.035, 0.045, -0.48, -0.045), matOrange, 'nutTube');
  slideG.add(nutTube);
  const nutTubeCut = cutTube(0.035, 0.045, -0.48, -0.045, matOrange, matCut, 'nutTubeCut');
  slideG.add(nutTubeCut);
  slideG.add(mk(tubeX(0.022, 0.035, -0.48, -0.42), matYellow, 'nut'));
  slideG.add(mk(tubeX(0.035, 0.075, -0.045, -0.04), matOrange, 'bulkhead'));
  const cover = mk(tubeX(0.075, 0.085, -0.97, -0.04), matOrange, 'cover');
  slideG.add(cover);
  const coverCut = cutTube(0.075, 0.085, -0.97, -0.04, matOrange, matCut, 'coverCut');
  slideG.add(coverCut);
  {
    // 위 마개: 공 이음이 들어가는 구멍이 뚫린 고리. 문 쪽(−z)에 핀이 지나가는 홈
    const w = 34 * DEG;
    slideG.add(mk(tubeX(0.045, 0.085, -0.04, 0, Math.PI + w, TAU - 2 * w), matOrange, 'topCap'));
  }

  // ───────────── 화살표·점선(힘의 팔 단계) ─────────────
  const gravityArrow = makeArrow('gravityArrow', RED);
  const pushArrow = makeArrow('pushArrow', GREEN);
  const gravLine = makeDashed('gravLine', RED);
  const armRed = makeDashed('armRed', RED);
  const armGreen = makeDashed('armGreen', GREEN);
  // 열린 자세에서 초록 팔은 빨강 가로 점선과 거의 같은 높이라 그 위에 그린다
  armGreen.grp.traverse((o) => {
    o.renderOrder = 10;
  });
  g.add(gravityArrow.grp, pushArrow.grp, gravLine.grp, armRed.grp, armGreen.grp);

  // ───────────── 지시선 끝 ─────────────
  // 끝점은 카메라 쪽(+z) 면 — 속 보기 단계에서는 앞쪽 반이 잘려 속 부품의 앞면이 드러난다
  const tipRod = tipMesh('tipRodMid', rodG, 0.5, 0, 0.086);
  tipMesh('tipMotor', rodG, 0.18, 0, 0.046);
  tipMesh('tipGear', rodG, 0.38, 0, 0.056);
  // 나사 지시선 끝: 너트 바로 아래의 드러난 나사 면(너트와 같은 자리를 가리키지 않게 L 을 따라 움직인다)
  const tipScrew = tipMesh('tipScrew', rodG, 0.6, 0, 0.0225);
  tipMesh('tipNut', slideG, -0.45, 0, 0.036);
  const tipSpring = tipMesh('tipSpring', rodG, 0.8, 0, 0.07);
  tipMesh('tipHinge', g, K.HG[0], K.HG[1], 0.451);
  tipMesh('tipDoor', doorG, 0.9, 0.082, -0.1);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    still?: boolean;
    dyn?: 'door' | 'gravity' | 'push' | 'arm';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '트렁크 문', k: 0.62, pos: [0, 0, 0.3], target: 'tipDoor', dyn: 'door' },
    { stage: 0, text: '밀대', k: 0.62, pos: [-0.1, 1.65, 0.6], target: 'tipRodMid' },
    { stage: 0, text: '경첩', k: 0.58, pos: [0.3, 3.05, 0.4], target: 'tipHinge' },
    { stage: 0, text: '짐칸', k: 0.55, pos: [-1.2, 1.45, 0.5], target: null },
    { stage: 1, text: '모터', k: 0.5, pos: [0.35, 1.45, 0.5], target: 'tipMotor' },
    { stage: 1, text: '감속 기어', k: 0.5, pos: [0.3, 1.75, 0.5], target: 'tipGear' },
    { stage: 1, text: '나사', k: 0.5, pos: [1.45, 1.7, 0.5], target: 'tipScrew' },
    { stage: 1, text: '너트', k: 0.5, pos: [1.45, 2.05, 0.5], target: 'tipNut' },
    { stage: 1, text: '용수철', k: 0.5, pos: [0.35, 2.15, 0.5], target: 'tipSpring' },
    { stage: 2, text: '문 무게', k: 0.5, pos: [0, 0, 0.47], target: null, dyn: 'gravity' },
    { stage: 2, text: '밀대가 미는 힘', k: 0.5, pos: [0, 0, 0.47], target: null, dyn: 'push' },
    { stage: 2, text: '밀대의 팔', k: 0.45, pos: [0, 0, 0.47], target: null, dyn: 'arm' }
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
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  // 조작은 update 를 기다리지 않고 setControl 안에서 바로 그리므로(정지 중에도) 멈춤 판정이 필요 없다
  let manual = false;
  let um = 0; // 조작한 열림 비율
  let cur: K.Pose = K.poseOf(K.uAuto(0));
  // 속 보기 단계: 모터 통·너트 관·덮개 관을 앞쪽 반이 잘린 것으로 바꾼다(반투명은 뿌옇게 보여 쓰지 않는다)
  const setSeeThrough = (on: boolean): void => {
    motorTube.visible = !on;
    nutTube.visible = !on;
    cover.visible = !on;
    motorTubeCut.visible = on;
    nutTubeCut.visible = on;
    coverCut.visible = on;
  };

  const tmpA = v3(0, 0, 0);
  const tmpB = v3(0, 0, 0);

  const apply = (): void => {
    const p = K.poseOf(manual ? um : K.uAuto(tm));
    cur = p;
    doorG.rotation.z = p.doorRot;
    rodG.rotation.z = p.ang;
    slideG.position.x = p.L;
    spring.set(p.L - S_SPRING_END - S_PLUG1);
    screwG.rotation.x = p.psi;
    rotorG.rotation.x = p.motor;
    tipRod.position.x = p.L / 2;
    // 용수철 지시선 끝은 위쪽 3/4 자리(가운데는 다 열렸을 때 너트와 같은 높이라 너트를 가리키는 것처럼 보인다)
    tipSpring.position.x = S_PLUG1 + 0.75 * (p.L - S_SPRING_END - S_PLUG1);
    // 닫혔을 때는 너트 위(s .83), 다 열렸을 때는 너트 아래(s .68)의 드러난 나사 — 끝점이 튀지 않게 L 에 따라 곧게 옮긴다
    // (가운데 행정의 12% 동안만 너트 뒤를 지난다)
    tipScrew.position.x = 0.83 - (0.15 * (p.L - K.LCLOSED)) / 0.3569;
    setSeeThrough(stage === 1);

    // 힘의 팔 단계
    const f = stage === 2;
    cgG.visible = f;
    gravityArrow.grp.visible = f;
    pushArrow.grp.visible = f;
    gravLine.grp.visible = f;
    armRed.grp.visible = f;
    armGreen.grp.visible = f;
    const ZO = 0.47;
    let gEnd: K.V2 = [0, 0];
    let pEnd: K.V2 = [0, 0];
    let aMid: K.V2 = [0, 0];
    if (f) {
      gravityArrow.grp.position.set(p.cg[0], p.cg[1], ZO);
      gravityArrow.grp.rotation.z = -Math.PI / 2;
      gEnd = [p.cg[0], p.cg[1] - 0.45];
      pushArrow.grp.position.set(p.B[0], p.B[1], ZR);
      pushArrow.grp.rotation.z = p.ang;
      pEnd = [p.B[0] + p.e[0] * 0.45, p.B[1] + p.e[1] * 0.45];
      // 문 무게의 팔: 경첩에서 무게 선(무게 중심을 지나는 수직선)까지 수평, 무게 선은 무게 중심에서 경첩 높이까지
      armRed.set(tmpA.set(K.HG[0], K.HG[1], ZO), tmpB.set(p.cg[0], K.HG[1], ZO));
      gravLine.set(tmpA.set(p.cg[0], p.cg[1], ZO), tmpB.set(p.cg[0], K.HG[1], ZO));
      // 밀대의 팔: 경첩에서 밀대 선까지 수직
      armGreen.set(tmpA.set(K.HG[0], K.HG[1], ZR), tmpB.set(p.foot[0], p.foot[1], ZR));
      aMid = [(K.HG[0] + p.foot[0]) / 2, (K.HG[1] + p.foot[1]) / 2];
    }

    for (const { w, def } of wraps) {
      w.visible = def.stage === stage;
      if (def.dyn === 'door') {
        // 문을 따라가는 이름표: 문 로컬 (1.05, 0.3) 자리(문 바깥쪽 위 — 다 열렸을 때 y 3.17 로 전시 높이 안)
        const c = Math.cos(p.doorRot);
        const s = Math.sin(p.doorRot);
        w.position.set(K.HG[0] + 1.05 * c - 0.3 * s, K.HG[1] + 1.05 * s + 0.3 * c, 0.3);
      } else if (def.dyn === 'gravity') w.position.set(gEnd[0] + 0.22, gEnd[1] - 0.1, 0.47);
      else if (def.dyn === 'push') w.position.set(pEnd[0] + 0.05, pEnd[1] + 0.14, 0.47);
      else if (def.dyn === 'arm') w.position.set(aMid[0] - 0.42, aMid[1] + 0.1, 0.47);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  const setControl = (id: string, v: number): void => {
    if (id !== 'open') return;
    um = K.clamp(v, 0, 100) / 100;
    manual = true;
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = cur;
    const out: MovementNote[] = [];
    out.push({ label: '문 각', value: `${(p.theta / DEG).toFixed(0)}°` });
    out.push({ label: '밀대 길이', value: `${p.L.toFixed(3)}(늘어난 길이 ${(p.L - K.LCLOSED).toFixed(3)})` });
    out.push({ label: '나사가 돈 바퀴', value: ((p.L - K.LCLOSED) / K.PITCH).toFixed(2) });
    out.push({ label: '모터가 돈 바퀴', value: ((K.GEAR * (p.L - K.LCLOSED)) / K.PITCH).toFixed(1) });
    if (stage === 2) {
      out.push({ label: '밀대의 팔', value: p.arm.toFixed(3) });
      out.push({ label: '문 무게의 팔', value: p.cgArm.toFixed(3) });
    }
    const principle = [
      '밀대가 늘어나면 문이 경첩 둘레로 돌아 올라가요. 줄어들면 내려와 닫혀요.',
      '나사가 한 바퀴 돌 때 너트는 나사 간격만큼만 올라가요. 모터가 빨리 돌아도 밀대는 천천히, 세게 늘어나요.',
      '문을 돌리는 힘은 밀대가 미는 힘에 경첩에서 밀대 선까지의 거리(팔)를 곱한 만큼이에요. 닫혀 있을 때 팔이 가장 짧아서 처음 여는 힘이 가장 커요. 용수철이 그 힘을 덜어 줘요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '가까운 쪽 옆판(바깥 껍데기)을 떼어 밀대를 보였어요. 밀대 뒤의 판은 차 몸 옆 기둥의 안쪽 판이고, 밀대 아래 끝이 여기에 붙어요. 반대쪽 밀대·전선·잠금 장치는 그리지 않았어요. 밀대는 보이게 조금 굵게 그렸어요.' });
    out.push({ label: '메모', value: '감속 기어는 상자 하나로 줄였어요(모형 4 : 1). 열린 채 멈추게 하는 장치와 용수철 세기는 제품마다 달라 그리지 않았어요.' });
    out.push({ label: '메모', value: '색: 파랑은 차에 붙은 모터 통, 주황은 문과 함께 움직이는 관, 노랑은 너트·용수철, 빨강은 문 무게, 초록은 밀대가 미는 힘이에요.' });
    if (stage === 1) out.push({ label: '메모', value: '속이 보이게 파랑 통과 주황 관의 앞쪽 반을 잘라 냈어요(잘린 면은 살구색). 작은 빨간 줄이 붙은 은색 원판은 모터가 도는 것을 보이는 부분이에요. 나사산에 맞는 너트의 홈은 그리지 않았어요.' });
    if (stage === 2) out.push({ label: '메모', value: '검정·흰 원판은 부품이 아니라 문 무게 중심을 나타낸 표시예요. 빨강 세로 점선은 문 무게가 작용하는 선이고, 가로 빨강 점선과 초록 점선은 경첩에서 각 힘의 선까지의 거리(팔)예요.' });
    out.push({ label: '메모', value: '문이 다 열린 뒤에는 모터가 거꾸로 돌아 문이 닫히고, 같은 동작을 되풀이해요.' });
    return out;
  };

  const tone = new MdTone('sine');

  return {
    group: g,
    stages: [
      { id: 'look', label: '트렁크 문 열기', hint: '단추를 누르면 옆의 밀대가 늘어나며 문을 경첩 둘레로 밀어 올려요.', view: { pos: [1.58, 2.37, 4.5], target: [0.36, 2.0, 0.0] } },
      { id: 'inside', label: '밀대 속', hint: '파랑 통 속 모터가 나사를 돌리면 노란 너트가 나사를 따라 올라가요. 너트는 주황 관에 붙어 있어 밀대가 길어져요.', view: { pos: [2.1, 2.25, 3.0], target: [0.9, 2.0, 0.3] } },
      { id: 'arm', label: '힘의 팔', hint: '닫혀 있을 때는 밀대가 경첩 가까이를 지나 초록 팔이 아주 짧아요. 그래서 처음 열 때 가장 큰 힘이 들어요.', view: { pos: [1.6, 2.4, 3.65], target: [1.18, 2.22, 0.0] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'open', label: '열림 정도(문)', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '열기', values: { open: 100 } },
      { label: '닫기', values: { open: 0 } },
      { label: '반쯤', values: { open: 50 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      // 지금 열림 비율을 지나는 「열리는 쪽」 자동 시각으로 이어 붙인다(튀지 않게)
      tm = tm - (((tm % K.T) + K.T) % K.T) + K.autoTimeFor(um);
      manual = false;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const m0 = cur.motor;
      tm += dt * speed;
      apply();
      const step = Math.abs(dt * speed);
      const rate = step > 1e-5 ? Math.abs(cur.motor - m0) / TAU / step : 0;
      tone.set(90 + 6 * rate, !manual && speed > 0 && rate > 0.05 ? 0.1 : 0);
    },
    view: { pos: [1.58, 2.37, 4.5], target: [0.36, 2.0, 0.0] },
    dispose(): void {
      tone.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
