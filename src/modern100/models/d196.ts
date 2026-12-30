// 196 큰북 발판 — 바닥에 옆으로 뉜 큰북의 테를 발판 틀이 물고, 발판 끝의 사슬이 축의 사슬 바퀴(캠)를 돌려
// 같은 축의 채를 북면으로 넘긴다. 떼면 축 끝 크랭크에 건 스프링이 되돌린다.
// 설계표 docs/modern100-sheets/196.md 「업그레이드 결과」 · 식은 kit/k196.ts.
// rig 안은 cm(x 오른쪽 = 연주자, y 바닥에서 위, z 카메라 쪽), 세계 = (X0 + x·U, 0.18 + y·U, z·U).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, chrome, darkSteel, glow, paint, plastic, rubber, steel, wood } from '../../models/materials';
import {
  circlePath,
  circlePts,
  extrude,
  hexPrism,
  lathe,
  merge,
  mesh,
  rodProfile,
  shapeFrom,
  stadiumShape,
  tubeProfile,
  type V2
} from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k196';

const U = 0.05;
const X0 = 0.23;
const RAD = Math.PI / 180;
const PURPLE = 0x7a4fd0;
const DRUM_Y = 28.5; //  북 가운데 높이
const HX = K.HEAD_X; //  치는 면
const BACK = HX - 30; //  앞(공명) 가죽 자리 — 북통 깊이 30cm
const POST_Z = 5.6;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const world = (x: number, y: number, z: number): [number, number, number] => [X0 + x * U, 0.18 + y * U, z * U];

/** 축이 x 인 회전체: 단면 (r, x) */
function latheX(profile: V2[], segs = 48): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}
/** 축이 z 인 회전체: 단면 (r, z) */
function latheZ(profile: V2[], segs = 32): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateX(Math.PI / 2);
  return g;
}
function rodZ(r: number, z0: number, z1: number, x = 0, y = 0, c = 0.08): THREE.BufferGeometry {
  return latheZ(rodProfile(r, z0, z1, c, c), 24).translate(x, y, 0);
}
/** 옆모습(x, y)을 z0~z1 두께로 */
function side(shape: THREE.Shape, z0: number, z1: number, c = 0.15): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, 24, 1); // 모따기 한 단: 넓은 면에 얼룩진 빛이 번지지 않는다
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
/** 위에서 본 모양(X = x, Y = z)을 y0~y1 두께로 */
function flat(shape: THREE.Shape, y0: number, y1: number, c = 0.15): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 24, 1);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
/** 둥근 사각형(겹친 점 없이) */
function rrect(x0: number, y0: number, x1: number, y1: number, r: number): THREE.Shape {
  const pts: V2[] = [];
  for (const [cx, cy, a0] of [
    [x1 - r, y0 + r, -90],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180]
  ] as [number, number, number][]) {
    for (let k = 0; k <= 6; k++) {
      const a = (a0 + 15 * k) * RAD;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return shapeFrom(pts);
}
/** 두 점을 잇는 둥근 막대 */
function between(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material): THREE.Mesh {
  const len = a.distanceTo(b);
  const m = mesh(lathe(rodProfile(r, -len / 2, len / 2, r * 0.3, r * 0.3), 24), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}
/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tip(name: string, parent: { add(o: THREE.Object3D): void }, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.02, 0, 0, 0, 0.02, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** 큰북: 통 · 양쪽 가죽 · 나무 테 · 조임쇠 · 버팀다리 */
function buildDrum(matSkin: THREE.Material): THREE.Group {
  const g = named(new THREE.Group(), 'drumG');
  const matShell = paint(0xa92f2b, { roughness: 0.25, metalness: 0.15 });
  const matHoop = wood(0x7a4a26, { roughness: 0.45 });
  const matMetal = chrome({ roughness: 0.18 });
  const center = (geo: THREE.BufferGeometry): THREE.BufferGeometry => geo.translate(0, DRUM_Y, 0);

  g.add(named(mesh(center(latheX(tubeProfile(24.4, 25, BACK, HX - 0.3, 0.15), 72)), matShell), 'shell'));
  const hoop = (x0: number, x1: number, name: string): void => {
    g.add(named(mesh(center(latheX(tubeProfile(25.2, 26.8, x0, x1, 0.35), 96)), matHoop), name));
  };
  hoop(HX - 2.3, HX + 1.2, 'hoopBatter');
  hoop(BACK - 1.2, BACK + 2.3, 'hoopFront');
  g.add(named(mesh(center(latheX([[0, BACK - 0.3], [25.2, BACK - 0.3], [25.2, BACK], [0, BACK]], 72)), matSkin), 'headFront'));

  // 조임쇠 8곳 × 양쪽: 통에 붙은 쇠 뭉치 → 조임 막대 → 테를 당기는 갈고리
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++) {
    const th = (22.5 + 45 * k) * RAD;
    for (const s of [1, -1]) {
      const edge = s > 0 ? HX + 1.2 : BACK - 1.2; // 테 바깥 면
      const at = (d: number): number => edge - s * d;
      const lug = latheX([[0, -2.4], [0.8, -2.4], [1.25, -1.7], [1.25, 1.7], [0.8, 2.4], [0, 2.4]], 24).translate(at(9), 25.9, 0);
      const rod = latheX(rodProfile(0.34, Math.min(at(8), at(-0.3)), Math.max(at(8), at(-0.3)), 0.05, 0.05), 12).translate(0, 27.35, 0);
      const claw = side(
        shapeFrom(
          s > 0
            ? [[at(1.4), 26.9], [at(0), 26.9], [at(0), 26], [at(-0.6), 26], [at(-0.6), 27.9], [at(1.4), 27.9]]
            : [[at(1.4), 26.9], [at(1.4), 27.9], [at(-0.6), 27.9], [at(-0.6), 26], [at(0), 26], [at(0), 26.9]]
        ),
        -0.8,
        0.8,
        0.1
      );
      for (const p of [lug, rod, claw]) parts.push(center(p.rotateX(th)));
    }
  }
  g.add(named(mesh(merge(parts), matMetal), 'lugs'));

  // 버팀다리 둘(북이 구르지 않게 앞쪽을 받친다)
  const matFoot = rubber();
  for (const s of [1, -1]) {
    const a = v3(HX - 21, DRUM_Y - 25 * 0.42, s * 25 * 0.9);
    const b = v3(HX - 16, 0.9, s * 29);
    g.add(between(a, b, 0.7, matMetal));
    const boss = mesh(lathe(rodProfile(1.3, -1.2, 1.2, 0.3, 0.3), 24), matMetal);
    boss.position.copy(a);
    boss.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(boss);
    const foot = mesh(lathe([[0, 0], [1.4, 0], [1.4, 0.7], [0.8, 1.6], [0, 1.6]], 24), matFoot);
    foot.position.set(b.x, 0, b.z);
    g.add(foot);
  }
  setMM(g, { kind: 'block' });
  return g;
}

/** 사슬 바퀴의 옆모습: 사슬 롤러가 앉는 골이 ANCHOR0 부터 한 마디마다 */
function sprocketShape(teeth: number): THREE.Shape {
  const pts: V2[] = [];
  const p = 360 / teeth;
  for (let k = 0; k < teeth; k++) {
    for (const [f, r] of [
      [-0.12, 3.85],
      [0.12, 3.85],
      [0.3, 4.15],
      [0.42, 4.55],
      [0.58, 4.55],
      [0.7, 4.15]
    ] as V2[]) {
      const a = (K.ANCHOR0 + (k + f) * p) * RAD;
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
  }
  return shapeFrom(pts);
}

/** 발판 틀의 기둥 옆모습(y0 = 바닥) */
function postShape(): THREE.Shape {
  const pts: V2[] = [[-1.5, 0], [1.5, 0]];
  for (let i = 0; i <= 12; i++) {
    const a = i * 15 * RAD;
    pts.push([1.25 * Math.cos(a), K.AXLE.y + 1.25 * Math.sin(a)]);
  }
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, K.AXLE.y, 0.55));
  return s;
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: [number, number, number];
}

export default function buildD196(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.55, 3.15));

  /** cm 로 만든 부품을 세계에 놓는다 — 부품마다 따로 감싸야 검사가 부품별 상자를 본다 */
  const rig = {
    add(...objs: THREE.Object3D[]): void {
      for (const o of objs) {
        const w = named(new THREE.Group(), `rig_${o.name}`);
        w.position.set(X0, 0.18, 0);
        w.scale.setScalar(U);
        w.add(o);
        g.add(w);
      }
    }
  };

  const matSkin = paint(0xf1ece0, { roughness: 0.75, metalness: 0 });
  const matFrame = aluminum({ color: 0xc3ccd5, roughness: 0.36 });
  const matDark = darkSteel();
  const matSteel = steel();
  const matBoard = paint(0x2f7fd8, { roughness: 0.3, metalness: 0.35 });
  const matGrip = plastic(0x23262b, { roughness: 0.6 });
  const matCam = paint(0xf08c1e, { roughness: 0.32, metalness: 0.25 });
  const matCut = paint(0xf2c79b, { roughness: 0.7, metalness: 0 });

  rig.add(buildDrum(matSkin));

  // ───────────── 치는 면(떨림): 반지름 25.2 막 — scale.x 가 들어간 깊이 ─────────────
  const headGeo = ((): THREE.BufferGeometry => {
    const p: V2[] = [];
    // 바깥 → 가운데 순서라야 앞면이 연주자 쪽을 본다(반대면 뒤쪽 부품의 그늘이 가죽 위에 비친다)
    for (let i = 24; i >= 0; i--) {
      const r = (25.2 * i) / 24;
      p.push([r, -(1 - (i / 24) ** 2)]);
    }
    return latheX(p, 72);
  })();
  const headSkin = paint(0xf6efdc, { roughness: 0.75, metalness: 0 });
  headSkin.side = THREE.DoubleSide;
  headSkin.emissive.set(0x3a3527);
  const head = named(mesh(headGeo, headSkin), 'headBatter');
  head.position.set(HX, DRUM_Y, 0);
  head.scale.x = 1e-3;
  setMM(head, { kind: 'block' });
  rig.add(head);

  // ───────────── 소리: 친 자리에서 퍼지는 고리 ─────────────
  const hitY = K.AXLE.y + K.BEATER_L * Math.cos(K.STRIKE * RAD);
  const rings: THREE.Mesh[] = [];
  {
    const geo = new THREE.TorusGeometry(1, 0.022, 8, 64).rotateY(Math.PI / 2);
    const m = glow(0xf08c1e, 1.1);
    for (let i = 0; i < 3; i++) {
      const r = named(mesh(geo, m), `ring${i}`);
      r.position.set(HX + 0.55, hitY, 1.8);
      r.visible = false;
      r.castShadow = false;
      r.receiveShadow = false;
      r.userData.noAO = true;
      setMM(r, { kind: 'flow' });
      rig.add(r);
      rings.push(r);
    }
  }

  // ───────────── 발판 틀(고정): 바닥판 · 잇는 막대 · 뒤꿈치판 · 기둥 둘 · 북 테를 누르는 턱 ─────────────
  const frameG = named(new THREE.Group(), 'frameG');
  const nearG = named(new THREE.Group(), 'nearPost'); //  속 보기에서 잘라 내는 앞쪽 기둥
  const stubG = named(new THREE.Group(), 'nearStub');
  {
    const base = [flat(rrect(-9.5, -7, 3.2, 7, 1.2), 0, 1.75, 0.25)];
    for (const s of [1, -1]) base.push(flat(stadiumShape(1.5, s * 2.4, 20.2, s * 2.4, 0.9), 0, 0.75, 0.1));
    base.push(flat(rrect(18.6, -5.4, 28.5, 5.4, 1.4), 0, 1.05, 0.2));
    // 뒤꿈치 경첩: 귀 둘 + 핀
    for (const s of [1, -1]) {
      const ear: V2[] = [[18.7, 0.8], [21.1, 0.8]];
      for (let i = 0; i <= 8; i++) {
        const a = i * 22.5 * RAD;
        ear.push([K.HINGE.x + 0.85 * Math.cos(a), K.HINGE.y + 0.85 * Math.sin(a)]);
      }
      base.push(side(shapeFrom(ear), s > 0 ? 3.7 : -4.5, s > 0 ? 4.5 : -3.7, 0.12));
    }
    frameG.add(named(mesh(merge(base), matFrame), 'basePlate'));
    frameG.add(named(mesh(rodZ(0.38, -4.95, 4.95, K.HINGE.x, K.HINGE.y), matDark), 'hingePin'));
    frameG.add(named(mesh(side(postShape(), -POST_Z - 0.8, -POST_Z + 0.8), matFrame), 'farPost'));
    // 북 테 안쪽에 걸쳐 누르는 턱(양쪽)
    for (const s of [1, -1]) {
      const jaw = side(rrect(-5.7, 3.95, -0.6, 5.1, 0.35), s > 0 ? 5 : -6.2, s > 0 ? 6.2 : -5, 0.12);
      frameG.add(named(mesh(jaw, matDark), `jaw${s > 0 ? 'Near' : 'Far'}`));
    }
    // 축 끝 너트
    const nut = hexPrism(1.5, 0.7, true, true).rotateX(Math.PI / 2).translate(K.AXLE.x, K.AXLE.y, -POST_Z - 1.15);
    frameG.add(named(mesh(nut, matDark), 'axleNut'));

    nearG.add(named(mesh(side(postShape(), POST_Z - 0.8, POST_Z + 0.8), matFrame), 'nearPostBody'));
    // 테 조임 손나사
    const wing = merge([
      rodZ(0.4, POST_Z + 0.5, 7.6, -2.6, 4.5),
      side(stadiumShape(-3.6, 4.5, -1.6, 4.5, 0.65), 7.4, 8, 0.2)
    ]);
    nearG.add(named(mesh(wing, matDark), 'wingScrew'));
    nearG.add(named(mesh(rodZ(0.4, POST_Z + 0.6, 9, K.SPRING_FIX.x, K.SPRING_FIX.y), matSteel), 'springStud'));

    const stub = side(rrect(-1.45, 0, 1.45, 7.4, 0.2), POST_Z - 0.8, POST_Z + 0.8);
    stubG.add(named(mesh(stub, matFrame), 'stubBody'));
    stubG.add(named(mesh(side(rrect(-1.3, 7.36, 1.3, 7.48, 0.05), POST_Z - 0.65, POST_Z + 0.65, 0), matCut), 'stubCut'));
  }
  setMM(frameG, { kind: 'block' });
  setMM(nearG, { kind: 'block' });
  setMM(stubG, { kind: 'block' });
  rig.add(frameG, nearG, stubG);

  // ───────────── 축 + 사슬 바퀴(캠) ─────────────
  const camG = named(new THREE.Group(), 'camG');
  camG.position.set(K.AXLE.x, K.AXLE.y, 0);
  const TEETH = Math.round((2 * Math.PI * K.CAM_R) / (K.CHAIN_LEN / Math.round(K.CHAIN_LEN)));
  {
    const sh = sprocketShape(TEETH);
    for (let i = 0; i < 3; i++) {
      const a = (90 + 120 * i) * RAD;
      sh.holes.push(circlePath(2.3 * Math.cos(a), 2.3 * Math.sin(a), 0.8));
    }
    sh.holes.push(circlePath(0, 0, 0.5));
    const wheel = side(sh, -0.3, 0.3, 0.06);
    const boss = latheZ(tubeProfile(0.5, 1.25, -0.85, 0.85, 0.12), 32);
    const sp = named(mesh(merge([wheel, boss]), matCam), 'sprocket');
    camG.add(sp);
    // 사슬 끝을 건 나사
    const a0 = K.ANCHOR0 * RAD;
    camG.add(named(mesh(rodZ(0.36, -0.62, 0.62, K.CAM_R * Math.cos(a0), K.CAM_R * Math.sin(a0)), matSteel), 'anchorScrew'));
    camG.add(named(mesh(rodZ(0.5, -POST_Z - 0.9, 3.3), matSteel), 'axleIn'));
  }
  setMM(camG, { kind: 'gear', axis: 'z', noncircular: true });
  rig.add(camG);
  const axleCut = named(mesh(rodZ(0.47, 3.29, 3.36, 0, 0, 0), matCut), 'axleCut');
  axleCut.position.set(K.AXLE.x, K.AXLE.y, 0);
  setMM(axleCut, { kind: 'block' });
  rig.add(axleCut);

  // 앞쪽 축 끝 + 스프링 크랭크(속 보기에서는 함께 잘라 낸다)
  const crankG = named(new THREE.Group(), 'crankG');
  crankG.position.set(K.AXLE.x, K.AXLE.y, 0);
  {
    crankG.add(named(mesh(rodZ(0.5, 3.28, 7.5), matSteel), 'axleOut'));
    const a = K.CRANK0 * RAD;
    const px = K.CRANK_R * Math.cos(a);
    const py = K.CRANK_R * Math.sin(a);
    const arm = merge([side(stadiumShape(0, 0, px, py, 0.9), 6.55, 7.2, 0.12), latheZ(tubeProfile(0.5, 1.05, 6.5, 7.35, 0.1), 24)]);
    crankG.add(named(mesh(arm, matDark), 'crankArm'));
    crankG.add(named(mesh(rodZ(0.45, 6.9, 9, px, py), matSteel), 'crankPin'));
  }
  setMM(crankG, { kind: 'block' });
  rig.add(crankG);

  // ───────────── 채: 축에 물린 통 · 쇠 막대 · 펠트 머리 ─────────────
  const beaterG = named(new THREE.Group(), 'beaterG');
  beaterG.position.set(K.AXLE.x, K.AXLE.y, 0);
  const felt = named(new THREE.Group(), 'felt');
  {
    const hub = merge([latheZ(tubeProfile(0.5, 1.45, 0.95, 2.75, 0.2), 32), lathe(rodProfile(0.75, -2.3, -1.1, 0.15, 0.15), 16).translate(0, 0, 1.8)]);
    beaterG.add(named(mesh(hub, matDark), 'beaterHub'));
    beaterG.add(named(mesh(lathe(rodProfile(0.34, 1.2, K.BEATER_L, 0.05, 0.05), 20).translate(0, 0, 1.8), chrome({ roughness: 0.2 })), 'beaterRod'));
    felt.position.set(0, K.BEATER_L, 1.8);
    felt.rotation.z = K.STRIKE * RAD;
    const d = K.FELT_D;
    const body = latheX([[0, -d], [2.2, -d], [2.55, -d + 0.15], [2.75, -d + 0.6], [2.75, d - 0.9], [2.4, d - 0.3], [1.4, d], [0, d]], 40);
    felt.add(named(mesh(body, paint(0xe6d9ba, { roughness: 0.95, metalness: 0 })), 'feltBody'));
    felt.add(named(mesh(latheX([[0, d - 0.02], [1.15, d - 0.02], [1.15, d + 0.25], [0.9, d + 0.4], [0, d + 0.4]], 24), matSteel), 'feltCap'));
    beaterG.add(felt);
  }
  setMM(beaterG, { kind: 'block' });
  rig.add(beaterG);

  // ───────────── 발판(뒤꿈치 경첩) + 사슬 거는 고리 ─────────────
  const boardG = named(new THREE.Group(), 'boardG');
  boardG.position.set(K.HINGE.x, K.HINGE.y, 0);
  {
    const outline = shapeFrom([[-23.9, -3.3], [-23, -4.3], [-17, -4.3], [-1.2, -3.4], [-0.3, -2.6], [-0.3, 2.6], [-1.2, 3.4], [-17, 4.3], [-23, 4.3], [-23.9, 3.3]]);
    for (const [x, l] of [[-19.6, 3.6], [-12.4, 3.6]] as V2[]) outline.holes.push(shapeFrom(circlePts(1, 8).map(([px, py]) => [x + px * (l / 2), py * 1.5] as V2)));
    boardG.add(named(mesh(flat(outline, -0.4, 0.4, 0.14), matBoard), 'board'));
    boardG.add(named(mesh(latheZ(tubeProfile(0.38, 0.75, -3.6, 3.6, 0.1), 24), matBoard), 'barrel'));
    const grips: THREE.BufferGeometry[] = [];
    for (const x of [-22.5, -16.6, -9, -7, -5, -3]) grips.push(flat(stadiumShape(x, -2.6, x, 2.6, 0.7), 0.35, 0.68, 0.08));
    for (const s of [1, -1]) grips.push(flat(stadiumShape(-22, s * 3.55, -3, s * 3.05, 0.45), 0.35, 0.62, 0.06));
    boardG.add(named(mesh(merge(grips), matGrip), 'grips'));
    const fork: THREE.BufferGeometry[] = [rodZ(0.36, -1.55, 1.55, -K.BOARD_L, 0)];
    for (const s of [1, -1]) fork.push(side(stadiumShape(-K.BOARD_L, 0, -23.4, 0, 0.65),s > 0 ? 0.75 : -1.25, s > 0 ? 1.25 : -0.75, 0.1));
    boardG.add(named(mesh(merge(fork), matDark), 'toeClevis'));
  }
  setMM(boardG, { kind: 'block' });
  rig.add(boardG);

  // ───────────── 사슬: 마디 길이는 늘 같고, 바퀴에 감기거나 풀린다 ─────────────
  const chainG = named(new THREE.Group(), 'chainG');
  const N = Math.round(K.CHAIN_LEN);
  const PITCH = K.CHAIN_LEN / N;
  // 롤러 + 핀 머리(마디마다), 바깥 판(밝은 쇠)과 안쪽 판(검은 쇠)이 번갈아 — 마디가 하나하나 보인다
  const rollers = new THREE.InstancedMesh(merge([rodZ(0.34, -0.32, 0.32), rodZ(0.17, -0.7, 0.7, 0, 0, 0.04)]), chrome({ roughness: 0.22 }), N + 1);
  /** 가운데가 잘록한 8자 판 */
  const linkShape = (r: number): THREE.Shape => {
    const pts: V2[] = [];
    const h = PITCH / 2;
    for (let i = 0; i <= 10; i++) pts.push([h + r * Math.cos((-130 + 26 * i) * RAD), r * Math.sin((-130 + 26 * i) * RAD)]);
    pts.push([0, r * 0.45]);
    for (let i = 0; i <= 10; i++) pts.push([-h + r * Math.cos((50 + 26 * i) * RAD), r * Math.sin((50 + 26 * i) * RAD)]);
    pts.push([0, -r * 0.45]);
    return shapeFrom(pts);
  };
  const pair = (shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry => merge([side(shape, z0, z1, 0.03), side(shape, -z1, -z0, 0.03)]);
  const outer = new THREE.InstancedMesh(pair(linkShape(0.47), 0.48, 0.64), matSteel, Math.ceil(N / 2));
  const inner = new THREE.InstancedMesh(pair(linkShape(0.41), 0.33, 0.47), matDark, Math.floor(N / 2));
  rollers.name = 'rollers';
  outer.name = 'linksOuter';
  inner.name = 'linksInner';
  for (const m of [rollers, outer, inner]) {
    m.castShadow = true;
    m.frustumCulled = false;
  }
  chainG.add(rollers, outer, inner);
  const path = [v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0)];
  setMM(chainG, { kind: 'rope', path, radius: 0.3 * U });
  rig.add(chainG);

  // ───────────── 되돌림 스프링(기둥의 핀 ↔ 크랭크 핀) ─────────────
  const springG = named(new THREE.Group(), 'springG');
  const spring = coilSpring('spring', 10, 0.75, 0.2, 0x2f9e6b);
  const eyeGeo = new THREE.TorusGeometry(0.6, 0.2, 10, 24);
  const matSpring = paint(0x2f9e6b);
  const eyeFix = named(mesh(eyeGeo, matSpring), 'springEyeFix');
  const eyeMove = named(mesh(eyeGeo, matSpring), 'springEyeMove');
  eyeFix.position.set(K.SPRING_FIX.x, K.SPRING_FIX.y, 8.3);
  springG.add(spring.group, eyeFix, eyeMove);
  setMM(springG, { kind: 'block' });
  rig.add(springG);

  // ───────────── 발로 누르는 힘(보라) — 발판과 함께 ─────────────
  const pushG = named(new THREE.Group(), 'footForce');
  {
    const m = glow(PURPLE, 0.9);
    const shaft = new THREE.CylinderGeometry(0.55, 0.55, 4.6, 16).translate(0, 4.4, 0);
    const cone = new THREE.ConeGeometry(1.45, 2.4, 24).rotateX(Math.PI).translate(0, 1.2, 0);
    pushG.add(mesh(shaft, m), mesh(cone, m));
    pushG.position.set(-11, 0.9, 0);
    pushG.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.userData.noAO = true;
    });
    setMM(pushG, { kind: 'arrow' });
    boardG.add(pushG);
  }

  // ───────────── 지시선 끝 ─────────────
  const tDrum = tip('tipDrum', rig, HX - 16, DRUM_Y + 17.7, 17.7);
  const tFelt = tip('tipFelt', felt, 0, 0.6, 2.75);
  const tCam = tip('tipCam', camG, 3.2, -1.7, 0.35);
  const tChain = tip('tipChain', rig, 0, 0, 0.55);
  const tBoard = tip('tipBoard', boardG, -6, 0.7, 3);
  const tSpring = tip('tipSpring', rig, 0, 0, 0);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '큰북', target: tDrum, k: 1.1, p: world(-18, 58, 18) },
    { st: 0, text: '채', target: tFelt, k: 1.1, p: world(12, 38, 8) },
    { st: 0, text: '발판', target: tBoard, k: 1.1, p: world(22, 18, 9) },
    { st: 1, text: '채', target: tFelt, k: 0.5, p: world(8, 33, 6) },
    { st: 1, text: '캠', target: tCam, k: 0.5, p: world(13, 17.5, 8) },
    { st: 1, text: '사슬', target: tChain, k: 0.5, p: world(-15, 17, 8) },
    { st: 2, text: '발판', target: tBoard, k: 0.55, p: world(22, 14, 8) },
    { st: 2, text: '사슬', target: tChain, k: 0.55, p: world(-11, 19, 8) },
    { st: 2, text: '채', target: tFelt, k: 0.55, p: world(17, 29, 4) },
    { st: 2, text: '스프링', target: tSpring, k: 0.55, p: world(10, 21, 12) }
  ];
  const wraps: THREE.Group[] = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.p);
    g.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  let qCur = 0; //   조작 중의 밟음
  let qTgt = 0; //   막대가 정한 밟음
  let hitAge = 99; // 조작 중 마지막으로 친 뒤 시간
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const qNow = (): number => (mode === 'auto' ? K.qOf(tm) : qCur);

  const dummy = new THREE.Object3D();
  const pa = { x: 0, y: 0 };
  const pb = { x: 0, y: 0 };

  const apply = (): void => {
    const q = qNow();
    const cam = K.camDeg(q) * RAD;
    camG.rotation.z = cam;
    crankG.rotation.z = cam;
    beaterG.rotation.z = -K.beaterDeg(q) * RAD;
    boardG.rotation.z = -K.boardDeg(q) * RAD;

    for (let i = 0; i <= N; i++) {
      K.chainPoint(q, i * PITCH, pa);
      dummy.position.set(pa.x, pa.y, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      rollers.setMatrixAt(i, dummy.matrix);
      if (i === N) break;
      K.chainPoint(q, (i + 1) * PITCH, pb);
      dummy.position.set((pa.x + pb.x) / 2, (pa.y + pb.y) / 2, 0);
      dummy.rotation.set(0, 0, Math.atan2(pb.y - pa.y, pb.x - pa.x));
      dummy.updateMatrix();
      (i % 2 === 0 ? outer : inner).setMatrixAt(i >> 1, dummy.matrix);
    }
    rollers.instanceMatrix.needsUpdate = true;
    outer.instanceMatrix.needsUpdate = true;
    inner.instanceMatrix.needsUpdate = true;
    // 검사용 경로: 바퀴에 건 끝 → 접점 → 발판 핀
    const t = K.tangent(q);
    const al = K.ANCHOR0 + K.camDeg(q);
    for (let i = 0; i < 5; i++) {
      const a = (al + ((t.beta - al) * i) / 4) * RAD;
      path[i]!.set(K.AXLE.x + K.CAM_R * Math.cos(a), K.AXLE.y + K.CAM_R * Math.sin(a), 0);
    }
    const [px, py] = K.toePin(q);
    path[5]!.set(px, py, 0);
    tChain.position.set((path[4]!.x + px) / 2, (path[4]!.y + py) / 2, 0.55);

    // 스프링
    const [cx, cy] = K.crankPin(q);
    const dx = cx - K.SPRING_FIX.x;
    const dy = cy - K.SPRING_FIX.y;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    spring.set(len - 1);
    spring.group.position.set(K.SPRING_FIX.x + Math.cos(ang) * 0.5, K.SPRING_FIX.y + Math.sin(ang) * 0.5, 8.3);
    spring.group.rotation.z = ang;
    eyeMove.position.set(cx, cy, 8.3);
    tSpring.position.set(K.SPRING_FIX.x + dx * 0.55 + 0.75, K.SPRING_FIX.y + dy * 0.55, 8.6);

    // 북면 떨림과 소리 고리
    const age = mode === 'auto' ? K.sinceHit(tm) : hitAge;
    head.scale.x = Math.max(1e-3, K.headDent(age));
    for (let i = 0; i < 3; i++) {
      const u = (age - 0.03 - i * 0.2) / 0.9;
      const on = u >= 0 && u < 1;
      rings[i]!.visible = on;
      if (on) rings[i]!.scale.setScalar(3.6 + 15.5 * u);
    }

    const cut = stage === 1;
    nearG.visible = !cut;
    crankG.visible = !cut;
    springG.visible = !cut;
    stubG.visible = cut;
    axleCut.visible = cut;
    pushG.visible = mode === 'auto' ? q > 0.005 && K.phaseOf(tm) === '밟는 중' : qTgt > 0 && qCur > 0.005 && qCur <= qTgt;
    // 「채」 이름표는 채 머리를 따라간다
    const g0 = K.beaterDeg(q) * RAD;
    const headX = K.BEATER_L * Math.sin(g0);
    const headY = K.AXLE.y + K.BEATER_L * Math.cos(g0);
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      wraps[i]!.visible = td.st === stage;
      if (td.text !== '채') continue;
      const off = td.st === 1 ? [7, 3] : td.st === 2 ? [8, 3] : [10, 8];
      wraps[i]!.position.set(...world(headX + off[0]!, headY + off[1]!, 7));
    }
  };

  /** 정지 중에는 update 가 오지 않으므로, 멈춘 것을 알아채면 목표 자세로 바로 간다 */
  const settle = (): void => {
    if (mode === 'auto' || !stopped()) return;
    if (mode === 'return') mode = 'auto';
    else if (qCur === qTgt) return;
    snap();
    apply();
  };
  const snap = (): void => {
    if (qTgt === 1 && qCur < 1) hitAge = 0.1; //  정지 화면에서도 친 순간이 보이게
    else if (qTgt < 1) hitAge = 99;
    qCur = qTgt;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const q = qNow();
    const out: MovementNote[] = [];
    out.push({ label: '발판 각', value: `${Math.round(K.A_TRAVEL * q)}°` });
    out.push({ label: '채 각', value: `${Math.round(K.beaterDeg(q))}°` });
    out.push({ label: '당긴 사슬', value: `${K.chainPull(q).toFixed(1)}cm` });
    out.push({ label: '단계', value: mode === 'auto' ? K.phaseOf(tm) : q > 0.005 ? '밟는 중' : '기다림' });
    const principle = [
      '발판을 밟으면 채가 휙 휘둘려 북을 쳐요.',
      '발판이 기울면 사슬이 캠을 당겨 채가 앞으로 쏠려요.',
      '발판을 떼면 스프링이 채를 제자리로 되돌려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '보라색 화살표 = 발로 누르는 힘, 주황 고리 = 북면이 떨려 퍼지는 소리예요.' });
    if (stage === 1) out.push({ label: '메모', value: '속을 보이려고 앞쪽 기둥과 스프링을 잘라 냈어요.' });
    out.push({ label: '메모', value: '실제보다 느리게, 북면의 떨림은 크게 그렸어요.' });
    out.push({ label: '메모', value: '북통의 장식 몇 개를 뺐어요.' });
    out.push({ label: '메모', value: '사슬을 한 줄로 줄였어요.' });
    return out;
  };

  const view = (tx: number, ty: number, tz: number, d: number, az: number, el: number): { pos: [number, number, number]; target: [number, number, number] } => ({
    pos: [
      tx + d * Math.sin(az * RAD) * Math.cos(el * RAD),
      ty + d * Math.sin(el * RAD),
      tz + d * Math.cos(az * RAD) * Math.cos(el * RAD)
    ],
    target: [tx, ty, tz]
  });
  const VIEW0 = view(0.12, 1.4, 0, 5.4, 24, 17);

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '발판을 밟으면 채가 휙 휘둘려 북을 쳐요.', view: VIEW0 },
      { id: 'beater', label: '채와 캠', hint: '발판이 기울면 사슬이 캠을 당겨 채가 앞으로 쏠려요.', view: view(0.34, 1.12, 0, 2.5, 16, 10) },
      { id: 'pedal', label: '발판', hint: '발판을 떼면 스프링이 채를 제자리로 되돌려요.', view: view(0.6, 0.92, 0, 2.85, 3, 14) }
    ],
    setStage,
    controls: [{ id: 'pedal', label: '밟음', min: 0, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '뗌', values: { pedal: 0 } },
      { label: '밟음', values: { pedal: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pedal') return;
      if (mode === 'auto') {
        qCur = K.qOf(tm);
        hitAge = K.sinceHit(tm);
      }
      qTgt = K.clamp(v, 0, 100) / 100;
      mode = 'manual';
      if (stopped()) snap();
      apply();
    },
    resetControls(): void {
      if (mode === 'auto') return;
      mode = stopped() ? 'auto' : 'return';
      apply();
    },
    isManual: () => {
      settle();
      return mode === 'manual';
    },
    followPoint: () => {
      settle();
      return null;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (mode !== 'auto') {
        hitAge += Math.abs(dt * speed);
        const goal = mode === 'return' ? K.qOf(tm) : qTgt;
        const d = goal - qCur;
        const step = Math.abs(dt * speed) * 1.4;
        const was = qCur;
        qCur = Math.abs(d) <= step ? goal : qCur + Math.sign(d) * step;
        if (was < 1 && qCur === 1) hitAge = 0;
        if (mode === 'return' && qCur === goal) mode = 'auto';
      }
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
