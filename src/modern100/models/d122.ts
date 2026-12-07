// 122 주차 단의 걸쇠 — 손잡이를 P 에 두면 막대 끝의 원뿔이 걸쇠를 눌러 바퀴와 함께 도는 톱니 바퀴의 홈에 넣는다.
// 걸쇠가 이 꼭대기에 얹히면 원뿔 뒤 용수철이 눌린 채 기다리고, 빨리 돌 때는 이의 비탈이 걸쇠를 튕겨 낸다.
// 설계표 docs/modern100-sheets/122.md · 식은 kit/k122.ts. 자동(T = 16 초)은 같은 걸음 규칙으로 미리 계산한 표를 시각으로 읽는다.
// 좌표: 톱니 바퀴 중심 G = (0.45, 1.25) 기준(x 오른쪽, y 위), z 는 세계. 톱니 바퀴·바퀴는 G 둘레 rotation.z = −σ.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { circlePath, extrude, lathe, merge, pathFrom, rodProfile, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import { mdPluck } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k122';

const DEG = K.DEG;
const [GX, GY] = K.G;
const [PVX, PVY] = K.PIV;
const RY = K.ROD_Y;
const PURPLE = 0x7a4fd0;
const YELLOW = 0xe8c25a;
const STEEL_B = 0x647f90;

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 모양(x, y)을 z0 ~ z1 두께로 */
function plateZ(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, 48);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 원기둥(축 z) 중심 (cx, cy), z0 ~ z1 */
function rodZ(r: number, z0: number, z1: number, cx: number, cy: number, segs = 32, c1 = 0): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, z0, z1, 0, c1), segs);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, 0);
  return g;
}

/** 관(축 z) 바깥 rOut·안쪽 rIn, z0 ~ z1 */
function tubeZ(rIn: number, rOut: number, z0: number, z1: number, segs = 64): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1, 0), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: { add(o: THREE.Object3D): unknown }, x: number, y: number, z: number): THREE.Mesh {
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

/** 글자 판 무늬 */
function letterTexture(ch: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#f4f6f8';
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = '#2b3138';
  c.font = 'bold 100px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(ch, 64, 70);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function buildD122(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());
  // G 기준 좌표로 놓은 부품을 G 만큼 옮겨 g 에 바로 붙인다(큰 묶음 상자가 이름표를 가린다고 잘못 잡히지 않게)
  const fx = {
    add(o: THREE.Object3D): void {
      o.position.x += GX;
      o.position.y += GY;
      g.add(o);
    }
  };

  // ───────────── 재질 ─────────────
  const matGear = paint(0x2f7fd8, { roughness: 0.45 });
  const matAxle = paint(0x9aa3ad, { roughness: 0.35, metalness: 0.6 });
  const matRubber = paint(0x2b2f33, { roughness: 0.85 });
  const matSpoke = paint(0x8fa2af, { roughness: 0.4, metalness: 0.4 });
  const matPawl = paint(0xf08c1e, { roughness: 0.45 });
  const matFix = paint(STEEL_B, { roughness: 0.4, metalness: 0.5 });
  const matRod = paint(PURPLE, { roughness: 0.45 });
  const matConeBody = paint(PURPLE, { roughness: 0.45 });
  const matConeSlope = paint(0x9a78e0, { roughness: 0.4 });
  const matBall = paint(0x4d3a86, { roughness: 0.5 });
  const matGate = paint(0xdfe5ea, { roughness: 0.5 });
  const matLock = glow(0x2fae5a, 1.0);
  matLock.side = THREE.DoubleSide;
  const matFlash = glow(0xe03a2e, 1.0);
  matFlash.side = THREE.DoubleSide;

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(new THREE.Mesh(geo, mat), name);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // ───────────── 고정: 축 ─────────────
  // 축 반지름 .078: 톱니 바퀴 구멍(r .08)과 틈 .002 를 두어 돌 수 있게 했다
  fx.add(mk(merge([rodZ(0.078, -0.3, 0.16, 0, 0, 32), rodZ(0.1, 0.16, 0.18, 0, 0, 32, 0.008)]), matAxle, 'axle'));

  // ───────────── 톱니 바퀴·바퀴(wheelG, rotation.z = −σ) ─────────────
  const wheelG = named(new THREE.Group(), 'wheelG');
  fx.add(wheelG);
  {
    // 이 12개: 가운데 15° + 30°k, 극좌표 (r, 각) (.62,−9.5) (.76,−7) (.80,−4) (.80,4) (.76,7) (.62,9.5), 이 사이는 r .62 호
    const pts: V2[] = [];
    const P = (r: number, deg: number): V2 => [r * Math.cos(deg * DEG), r * Math.sin(deg * DEG)];
    for (let k = 0; k < 12; k++) {
      const c = 15 + 30 * k;
      for (let j = 1; j < 4; j++) pts.push(P(0.62, c - 30 + 9.5 + (11 * j) / 4)); // 앞 이 뒤쪽 끝(c−20.5)~이 앞쪽 끝(c−9.5) 사이 호
      for (const [r, a] of [[0.62, -9.5], [0.76, -7], [0.8, -4], [0.8, 4], [0.76, 7], [0.62, 9.5]] as const) pts.push(P(r, c + a));
    }
    const shape = shapeFrom(pts);
    shape.holes.push(circlePath(0, 0, 0.08));
    wheelG.add(mk(plateZ(shape, -0.04, 0.12), matGear, 'gearWheel'));
  }
  // 톱니 바퀴와 바퀴를 한 몸으로 잇는 짧은 통(같은 축에 붙어 함께 돈다)
  wheelG.add(mk(tubeZ(0.082, 0.1, -0.09, -0.04, 32), matSpoke, 'spacer'));
  {
    const rubber = mk(tubeZ(0.85, 1.0, -0.27, -0.09, 96), matRubber, 'tireRubber');
    wheelG.add(rubber);
    const spokes: THREE.BufferGeometry[] = [tubeZ(0.082, 0.12, -0.27, -0.09, 32)];
    for (let k = 0; k < 6; k++) {
      const b = boxGeo(0.11, 0.86, -0.04, 0.04, -0.25, -0.11);
      b.rotateZ(k * 60 * DEG);
      spokes.push(b);
    }
    const spokeMesh = mk(merge(spokes), matSpoke, 'tireSpokes');
    wheelG.add(spokeMesh);
  }

  // ───────────── 걸쇠(pawlG: 걸쇠 축 둘레 rotation.z = a(d)) ─────────────
  const pawlG = named(new THREE.Group(), 'pawlG');
  pawlG.position.set(PVX, PVY, 0);
  fx.add(pawlG);
  {
    const arc: V2[] = [];
    for (let k = 0; k <= 12; k++) {
      const a = (k * 15) * DEG;
      arc.push([0.12 + 0.06 * Math.cos(a), 1.05 + 0.06 * Math.sin(a)]);
    }
    // 팔 윤곽(G 기준). 왼쪽 끝은 허브 고리 속(x −1.49)에서 시작한다
    const outline: V2[] = [[-1.49, 0.86], [-0.06, 0.86], [-0.055, 0.69], [-0.025, 0.64], [0.025, 0.64], [0.055, 0.69], [0.06, 0.86], [0.22, 0.86], [0.22, 0.95], [0.18, 0.95], ...arc, [0.06, 0.95], [-1.49, 0.95]];
    const local = outline.map(([x, y]): V2 => [x - PVX, y - PVY]);
    const hub = tubeZ(0.048, 0.09, -0.02, 0.1, 40);
    pawlG.add(mk(merge([plateZ(shapeFrom(local), -0.02, 0.1), hub]), matPawl, 'pawl'));
  }
  fx.add(mk(rodZ(0.045, -0.3, 0.14, PVX, PVY, 24), matFix, 'pawlPin'));
  fx.add(mk(rodZ(0.03, -0.3, 0.12, -0.7, 1.079, 20), matFix, 'stopPin'));
  fx.add(mk(boxGeo(-1.32, -1.08, 0.64, 0.7, -0.3, 0.1), matFix, 'shelf'));
  const retSpring = coilSpring('returnSpring', 6, 0.045, 0.012, YELLOW);
  retSpring.group.rotation.z = Math.PI / 2;
  retSpring.group.position.set(-1.2, 0.7, 0.04);
  fx.add(retSpring.group);

  // ───────────── 안내 받침·막대·원뿔·용수철 ─────────────
  {
    const guide = (x0: number, x1: number): THREE.BufferGeometry => {
      const s = shapeFrom([[-0.04, RY - 0.08], [0.12, RY - 0.08], [0.12, RY + 0.08], [-0.04, RY + 0.08]]);
      s.holes.push(circlePath(0.04, RY, 0.035));
      const geo = extrude(s, x1 - x0, 0, 32);
      geo.rotateY(-Math.PI / 2);
      geo.translate((x0 + x1) / 2, 0, 0);
      return geo;
    };
    fx.add(mk(merge([guide(0.66, 0.74), boxGeo(0.66, 0.74, RY - 0.04, RY + 0.04, -0.3, -0.04)]), matFix, 'guideF'));
    fx.add(mk(merge([guide(-1.2, -1.12), boxGeo(-1.2, -1.12, RY - 0.04, RY + 0.04, -0.3, -0.04)]), matFix, 'guideR'));
  }
  // 막대(원점 = 앞 와셔 자리 x_cmd). 뒤 끝의 핀이 손잡이의 홈에 들어간다
  const rodG = named(new THREE.Group(), 'rodG');
  rodG.position.set(0, RY, 0.04);
  fx.add(rodG);
  rodG.add(
    mk(
      merge([
        cylGeo('x', 0.03, -1.9, 0.7, 0, 0, 24),
        cylGeo('x', 0.045, 0, 0.02, 0, 0, 24),
        cylGeo('x', 0.07, -1.17, -1.14, 0, 0, 32),
        cylGeo('z', 0.02, 0, 0.175, -1.9, 0, 16)
      ]),
      matRod,
      'rod'
    )
  );
  // 원뿔(원점 = 앞 끝 x_f, 축 +x, 뒤쪽이 −x)
  const coneG = named(new THREE.Group(), 'coneG');
  coneG.position.set(0, RY, 0.04);
  fx.add(coneG);
  {
    // 바깥 벽에서 축 방향 좌표가 늘어나는 차례(앞면이 바깥으로 향하게)
    const slope = lathe([[0.032, -0.4], [0.24, -0.4], [0.04, 0], [0.032, 0], [0.032, -0.4]], 48);
    slope.rotateZ(-Math.PI / 2);
    const body = lathe([[0.032, -0.54], [0.24, -0.54], [0.24, -0.4], [0.032, -0.4], [0.032, -0.54]], 48);
    body.rotateZ(-Math.PI / 2);
    coneG.add(mk(slope, matConeSlope, 'coneSlope'));
    coneG.add(mk(body, matConeBody, 'coneBody'));
  }
  const coneSpring = coilSpring('coneSpring', 8, 0.06, 0.008, YELLOW);
  coneSpring.group.position.set(0, RY, 0.04);
  fx.add(coneSpring.group);

  // ───────────── 변속 손잡이·받침·표시판 ─────────────
  const LX = -1.1;
  const LYW = 0.4;
  const leverG = named(new THREE.Group(), 'leverG');
  leverG.position.set(LX, LYW, 0);
  g.add(leverG);
  {
    const shape = stadiumShape(0, 0, 0, 2.4, 0.04);
    shape.holes.push(circlePath(0, 0, 0.028));
    shape.holes.push(stadiumShape(0, 2.2135 - 0.015, 0, 2.2135 + 0.015, 0.025));
    leverG.add(mk(plateZ(shape, 0.16, 0.22), matRod, 'lever'));
    const ball = new THREE.SphereGeometry(0.09, 24, 16);
    ball.translate(0, 2.4, 0.19);
    leverG.add(mk(ball, matBall, 'leverKnob'));
  }
  // 받침: 아래판과 두 볼 사이에 손잡이가 끼이고 짧은 축이 꿴다
  g.add(mk(merge([boxGeo(LX - 0.07, LX + 0.07, 0.18, 0.3, 0.12, 0.26), boxGeo(LX - 0.05, LX + 0.05, 0.3, 0.44, 0.12, 0.15), boxGeo(LX - 0.05, LX + 0.05, 0.3, 0.44, 0.23, 0.26), rodZ(0.022, 0.12, 0.26, LX, LYW, 16)]), matFix, 'leverStand'));
  // P·D 표시판(뒤판에서 나온 가로 다리 둘이 받친다)
  const gateY = 3.055;
  g.add(mk(merge([boxGeo(-1.75, -0.45, 2.98, 3.13, 0.1, 0.12), rodZ(0.02, -0.3, 0.1, -1.7, gateY, 12), rodZ(0.02, -0.3, 0.1, -0.5, gateY, 12)]), matGate, 'gateP'));
  const letters: THREE.Texture[] = [];
  const dx0 = LX + 2.4 * Math.sin(K.leverTilt(K.X_D));
  const dx1 = LX + 2.4 * Math.sin(K.leverTilt(K.X_P));
  for (const [ch, x] of [['D', dx0], ['P', dx1]] as const) {
    const tex = letterTexture(ch);
    letters.push(tex);
    const pl = named(new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })), `gateLetter${ch}`);
    pl.position.set(x, 3.055, 0.1205);
    g.add(pl);
  }

  // ───────────── 잠김 표시·튕김 깜빡임 ─────────────
  const lockGlow = named(
    mk(plateZ((() => {
      const s = shapeFrom([[-0.1, 0.58], [0.1, 0.58], [0.1, 0.84], [-0.1, 0.84]]);
      s.holes.push(pathFrom([[-0.09, 0.59], [-0.09, 0.83], [0.09, 0.83], [0.09, 0.59]]));
      return s;
    })(), 0.12, 0.13), matLock, 'lockGlow'),
    'lockGlow'
  );
  lockGlow.castShadow = false;
  lockGlow.userData.noAO = true;
  fx.add(lockGlow);
  const flash = named(new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), matFlash), 'bounceFlash');
  // 튕길 때 다음 이의 비탈은 걸쇠 이의 왼쪽 옆면을 민다(바퀴가 시계 방향이라 이가 왼쪽에서 온다)
  flash.position.set(-0.11, 0.76, 0.131);
  flash.castShadow = false;
  flash.userData.noAO = true;
  fx.add(flash);

  // 바퀴가 구르는 쪽(앞에서 보아 시계 방향) 화살표: 타이어 바깥 r 1.12, 각 −8° → −62°
  const spinArrow = ((): THREE.Group => {
    const grp = named(new THREE.Group(), 'spinArrow');
    const mat = glow(0x16805c, 0.9);
    mat.depthTest = false;
    mat.depthWrite = false;
    const pts: THREE.Vector3[] = [];
    for (let a = -8; a >= -52; a -= 6) pts.push(v3(1.12 * Math.cos(a * DEG), 1.12 * Math.sin(a * DEG), -0.18));
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1]!;
      const p1 = pts[i]!;
      const cyl = new THREE.CylinderGeometry(0.014, 0.014, p0.distanceTo(p1), 8);
      cyl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), p1.clone().sub(p0).normalize()));
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      cyl.translate(mid.x, mid.y, mid.z);
      parts.push(cyl);
    }
    const last = pts[pts.length - 1]!;
    const dir = last.clone().sub(pts[pts.length - 2]!).normalize();
    const cone = new THREE.ConeGeometry(0.045, 0.1, 16);
    cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir));
    cone.translate(last.x + dir.x * 0.05, last.y + dir.y * 0.05, last.z + dir.z * 0.05);
    parts.push(cone);
    const m = new THREE.Mesh(merge(parts), mat);
    m.name = 'spinArrowMesh';
    grp.add(m);
    grp.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
      const mm = o as THREE.Mesh;
      if (mm.isMesh === true) {
        mm.castShadow = false;
        mm.receiveShadow = false;
        mm.renderOrder = 8;
      }
    });
    setMM(grp, { kind: 'arrow' });
    return grp;
  })();
  fx.add(spinArrow);

  // ───────────── 지시선 자리 ─────────────
  tipMesh('tipLever', leverG, 0, 0.85, 0.22);
  tipMesh('tipCone', coneG, -0.47, 0.24, 0);
  tipMesh('tipPawl', pawlG, 1.7, 0, 0.1);
  // 도는 둥근 부품의 지시선 끝은 돌지 않는 자리에 둔다(톱니 바퀴 몸통 r .5·타이어 r .93 은 어느 자세에서도 그 자리가 부품 위)
  tipMesh('tipGear', fx, 0.5 * Math.cos(15 * DEG), 0.5 * Math.sin(15 * DEG), 0.12);
  tipMesh('tipTire', fx, 0.93 * Math.cos(-45 * DEG), 0.93 * Math.sin(-45 * DEG), -0.09);
  tipMesh('tipHump', pawlG, 0.12 - PVX, 1.05 - PVY, 0.1);
  const tipCSpring = tipMesh('tipConeSpring', coneSpring.group, 0.3, 0.07, 0);
  const tipRSpring = tipMesh('tipReturnSpring', retSpring.group, 0.1, 0, 0.058);
  // 「홈」 지시선 끝: 걸쇠 밑으로 오는(또는 걸쇠가 들어가 있는) 홈을 따라간다. 돌지 않는 자리에 두면
  // 걸쇠가 이 꼭대기에서 기다릴 때 이를 「홈」이라고 가리켰다(검증에서 고침). 빠르게 돌 때는 이름표를 숨긴다
  const tipGroove = tipMesh('tipGroove', fx, 0, 0.68, 0.12);
  tipMesh('tipPin', fx, PVX, PVY, 0.14);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '변속 손잡이(P·D)', k: 0.6, pos: [-1.72, 1.15, 0.4], target: 'tipLever' },
    { stage: 0, text: '원뿔', k: 0.6, pos: [1.45, 2.95, 0.3], target: 'tipCone' },
    { stage: 0, text: '걸쇠', k: 0.6, pos: [1.2, 2.3, 0.3], target: 'tipPawl' },
    { stage: 0, text: '주차 톱니 바퀴', k: 0.6, pos: [1.55, 1.95, 0.3], target: 'tipGear' },
    { stage: 0, text: '바퀴', k: 0.6, pos: [1.65, 0.55, 0.2], target: 'tipTire' },
    { stage: 1, text: '받침 혹', k: 0.5, pos: [0.95, 2.25, 0.3], target: 'tipHump' },
    { stage: 1, text: '원뿔 용수철', k: 0.5, pos: [-0.45, 3.05, 0.3], target: 'tipConeSpring' },
    { stage: 1, text: '되돌림 용수철', k: 0.5, pos: [-0.45, 1.75, 0.3], target: 'tipReturnSpring' },
    { stage: 1, text: '홈', k: 0.5, pos: [0.05, 1.7, 0.3], target: 'tipGroove' },
    { stage: 2, text: '튕겨 나요', k: 0.5, pos: [-0.2, 1.98, 0.3], target: null },
    { stage: 2, text: '걸쇠 축', k: 0.5, pos: [-1.55, 2.55, 0.3], target: 'tipPin' },
    { stage: 2, text: '바퀴 빠르기', k: 0.5, pos: [1.8, 0.8, 0.3], target: null }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    tagRoot.add(w);
    wraps.push({ w, def });
  }
  const leverWrap = wraps.find((x) => x.def.target === 'tipLever')?.w ?? null;

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  // 조작 상태
  let manual = false;
  const man = { sim: K.newSim(K.SIG0), park: 0, speed: 2, xcur: K.X_D, xfrom: K.X_D, xto: K.X_D, te: K.PARK_T, acc: 0 };
  // 「자동으로 보기」로 돌아갈 때 0.5 초에 걸쳐 지금 자세에서 자동 자세로 잇는다
  const BLEND_T = 0.5;
  const blend = { k: 0, sig: 0, d: 0, x: 0 };

  const manualPose = (): K.Pose => {
    const s = man.sim;
    return {
      sigU: s.sigU,
      d: s.d,
      xf: s.xf,
      xcmd: man.xcur,
      locked: s.locked,
      pushing: s.pushing,
      waiting: s.waiting,
      bounces: s.bounces,
      omega: K.omegaOfSpeed(man.speed),
      sinceBounce: s.sinceBounce * K.DT
    };
  };

  const blendedPose = (): K.Pose => {
    const p = K.autoAt(tm);
    const w = K.S(blend.k);
    p.sigU += (K.mod(blend.sig - p.sigU + 30, 60) - 30) * w;
    p.xcmd += (blend.x - p.xcmd) * w;
    p.d = Math.min(p.d + (blend.d - p.d) * w, K.H(p.sigU));
    p.xf = Math.min(p.xcmd, K.XF(p.d));
    p.locked = p.d >= 0.999 && p.xcmd >= K.X_LOCK;
    return p;
  };

  let cur: K.Pose = K.autoAt(0);

  const apply = (): void => {
    const p = manual ? manualPose() : blend.k > 0 ? blendedPose() : K.autoAt(tm);
    cur = p;
    wheelG.rotation.z = -p.sigU * DEG;
    const a = K.pawlAngle(p.d);
    pawlG.rotation.z = a;
    rodG.position.x = GX + p.xcmd;
    coneG.position.x = GX + p.xf;
    const csLen = Math.max(0.13, 0.6 - (p.xcmd - p.xf));
    coneSpring.group.position.x = GX + p.xcmd - 1.14;
    coneSpring.set(csLen);
    tipCSpring.position.x = csLen / 2;
    // 되돌림 용수철: 선반 윗면(y .70)에서 걸쇠 팔 아랫면까지
    const rLen = K.PIV[1] + (-1.2 - K.PIV[0]) * Math.sin(a) - 0.045 * Math.cos(a) - 0.7;
    retSpring.set(rLen);
    tipRSpring.position.x = rLen / 2;
    const gam = K.leverTilt(p.xcmd);
    leverG.rotation.z = -gam;
    // 「변속 손잡이」 이름표는 손잡이 몸통(지시 점 높이 .85)을 따라 옆으로 움직인다
    if (leverWrap) leverWrap.position.set(LX + 0.85 * Math.sin(gam) - 0.51, LYW + 0.85 * Math.cos(gam) - 0.09, 0.4);
    lockGlow.visible = p.locked;
    flash.visible = stage === 2 && p.sinceBounce < 0.15;
    // 바퀴가 실제로 구르는 동안만(잠겨 멈추면 숨김) 구르는 쪽 화살표
    spinArrow.visible = stage === 2 && !(p.locked && K.wrapSig(p.sigU) >= 1.999) && p.omega > 0.5;
    // 「홈」: u ≤ 2 이면 걸쇠 바로 밑 홈(잠김 σ −2~2 포함), 그 뒤로는 다음에 올 홈(왼쪽에서 다가옴)
    const u = K.mod(p.sigU + 3, 30) - 3;
    const ga = (u <= 2 ? 90 - u : 120 - u) * DEG;
    tipGroove.position.set(GX + 0.68 * Math.cos(ga), GY + 0.68 * Math.sin(ga), 0.12);
    const spinning = p.omega > 40 && !(p.locked && K.wrapSig(p.sigU) >= 1.999);
    for (const { w, def } of wraps) w.visible = def.stage === stage && !(def.text === '홈' && spinning);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const startManual = (): void => {
    const p = K.autoAt(tm);
    const s = K.newSim(p.sigU);
    s.d = p.d;
    s.xf = p.xf;
    s.locked = p.locked;
    s.waiting = p.waiting;
    man.sim = s;
    man.xcur = p.xcmd;
    man.xfrom = p.xcmd;
    man.xto = p.xcmd;
    man.te = K.PARK_T;
    man.acc = 0;
    manual = true;
    blend.k = 0;
    applyPark();
  };

  /** 손잡이 목표(P/D)를 걸쇠 규칙에 반영한다. 멈춘 화면이면 바로 그 값으로 두고 한 번 정리한다 */
  const applyPark = (): void => {
    const to = man.park >= 0.5 ? K.X_P : K.X_D;
    man.xto = to;
    if (stopped()) {
      man.xcur = to;
      man.xfrom = to;
      man.te = K.PARK_T;
      K.settle(man.sim, to);
    } else if (Math.abs(to - man.xcur) > 1e-6) {
      man.xfrom = man.xcur;
      man.te = 0;
    }
  };

  const setControl = (id: string, v: number): void => {
    if (id !== 'park' && id !== 'speed') return;
    if (id === 'park') man.park = K.clamp(v, 0, 1);
    else man.speed = K.clamp(v, 0, 100);
    if (!manual) startManual();
    else if (id === 'park') applyPark();
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = cur;
    const out: MovementNote[] = [];
    const atCap = p.locked && K.wrapSig(p.sigU) >= 1.999;
    const om = atCap ? 0 : p.omega;
    out.push({ label: '손잡이', value: p.xcmd >= 0.5 ? 'P(주차)' : p.xcmd <= 0.15 ? 'D(풀림)' : '움직이는 중' });
    out.push({ label: '걸쇠 깊이', value: `${Math.round(p.d * 100)}%` });
    out.push({ label: '원뿔 용수철 눌림', value: Math.max(0, p.xcmd - p.xf).toFixed(2) });
    out.push({ label: '바퀴 빠르기', value: `${(om / 360).toFixed(2)} 바퀴/초` });
    const state = p.locked ? '잠김' : p.sinceBounce < 0.25 ? '튕김' : p.waiting ? '이 꼭대기에서 기다림' : '풀림';
    out.push({ label: '상태', value: state });
    out.push({ label: '튕긴 횟수', value: `${p.bounces}` });
    const principle = [
      'P 에 두면 원뿔이 걸쇠를 눌러 톱니 홈에 넣어요. 톱니 바퀴가 바퀴와 함께 돌므로 걸쇠가 걸리면 바퀴도 멈춰요.',
      '걸쇠가 이 꼭대기에 얹히면 원뿔이 더 못 가고 용수철만 눌려요. 바퀴가 조금 굴러 홈이 오면 용수철이 원뿔을 밀어 걸쇠를 넣어요.',
      '걸쇠가 끝까지 들어가는 데는 시간이 조금 걸려요. 바퀴가 빠르면 그 사이에 다음 이의 비탈이 와서 걸쇠를 밀어 올려요. 그래서 빨리 가는 중에는 잠기지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '실물의 주차 톱니 바퀴는 변속기 통 속 출력 축에 있어요. 모형은 통을 떼어 내고 바퀴와 같은 축에 크게 그렸어요. 손잡이와 막대 사이의 줄·링크는 막대 하나로 줄였어요.' });
    out.push({ label: '메모', value: '튕기는 문턱(약 29%)은 이 모형의 이 모양과 들어가는 시간으로 정한 값이에요. 실제 차의 값은 아니에요. 바퀴도 실제보다 아주 느리게 굴려요.' });
    out.push({ label: '메모', value: '색: 보라는 손이 움직이는 부품(손잡이·막대·원뿔), 주황은 걸쇠, 파랑은 바퀴와 함께 도는 톱니, 노랑은 용수철, 초록 테는 잠김, 초록 화살표는 바퀴가 구르는 쪽, 빨간 점은 걸쇠가 튕기는 순간이에요.' });
    return out;
  };

  // ───────────── 소리 ─────────────
  // 튕김은 빠를 때 1초에 12번까지 일어난다. 딸깍 소리의 울림(약 1.5초)이 겹쳐 웅웅거리지 않게
  // 작게(0.15) 내고, 앞 딸깍에서 0.12초(화면 시간)가 지나지 않았으면 건너뛴다(검증에서 고침)
  let sndB = 0;
  let sndLock = false;
  let sndManual = false;
  let sndLastB = -1e9;
  const sound = (dt: number, speed: number): void => {
    const p = cur;
    if (manual !== sndManual) {
      sndManual = manual;
      sndB = p.bounces;
      sndLock = p.locked;
      return;
    }
    if (speed > 0 && dt * speed < 0.5) {
      const now = performance.now();
      if (p.bounces > sndB) {
        if (now - sndLastB >= 120) {
          mdPluck(900, 0.15);
          sndLastB = now;
        }
      }
      else if (p.locked && !sndLock) mdPluck(180, 0.9);
      else if (!p.locked && sndLock) mdPluck(300, 0.4);
    }
    sndB = p.bounces;
    sndLock = p.locked;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '걸쇠와 톱니', hint: '보라 손잡이를 P 로 밀면 막대 끝의 원뿔이 주황 걸쇠를 눌러 파랑 톱니의 홈에 넣어요. 그러면 바퀴가 돌지 못해요.', view: { pos: [0.2, 1.9, 4.65], target: [0.0, 1.63, 0.0] } },
      { id: 'push', label: '원뿔이 밀어 넣음', hint: '걸쇠가 이 꼭대기에 얹히면 노란 용수철이 눌린 채 기다려요. 바퀴가 조금 굴러 홈이 오면 철컥 들어가요.', view: { pos: [0.75, 2.45, 2.6], target: [0.4, 2.3, 0.04] } },
      { id: 'fast', label: '빨리 구를 때', hint: '빨리 구를 때 P 에 넣으면 걸쇠가 들어가기 전에 다음 이의 비탈이 걸쇠를 튕겨 내요. 느려진 뒤에야 잠겨요.', view: { pos: [1.4, 2.0, 4.4], target: [0.3, 1.85, 0.0] } }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'park', label: '주차 단', min: 0, max: 1, step: 1, value: 0 },
      { id: 'speed', label: '바퀴 빠르기', min: 0, max: 100, step: 1, value: 2, unit: '%' }
    ],
    presets: [
      { label: '주차(P)', values: { park: 1 } },
      { label: '풀기(D)', values: { park: 0 } },
      { label: '멈춤', values: { speed: 0 } },
      { label: '천천히', values: { speed: 2 } },
      { label: '빠르게', values: { speed: 100 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend.k = 0;
      } else {
        const p = manualPose();
        blend.sig = p.sigU;
        blend.d = p.d;
        blend.x = p.xcmd;
        blend.k = 1;
        manual = false;
      }
      man.park = 0;
      man.speed = 2;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const dts = dt * speed;
      tm += dts;
      if (blend.k > 0) blend.k = Math.max(0, blend.k - Math.abs(dts) / BLEND_T);
      if (manual && dts > 0) {
        man.acc += dts;
        let n = Math.floor(man.acc / K.DT);
        if (n > 400) {
          n = 400;
          man.acc = 0;
        } else man.acc -= n * K.DT;
        const om = K.omegaOfSpeed(man.speed);
        for (let i = 0; i < n; i++) {
          if (man.te < K.PARK_T) {
            man.te += K.DT;
            man.xcur = man.xfrom + (man.xto - man.xfrom) * K.S(man.te / K.PARK_T);
          } else man.xcur = man.xto;
          K.step(man.sim, man.xcur, om, K.DT);
        }
      }
      apply();
      sound(dt, speed);
    },
    view: { pos: [0.2, 1.9, 4.65], target: [0.0, 1.63, 0.0] },
    dispose(): void {
      for (const t of letters) t.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
