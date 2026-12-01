// 065 두 바퀴로 서는 로봇 — 기우는 쪽으로 바퀴를 굴려 몸을 세우고, 출발할 때는 바퀴가 먼저 반대로 구른다.
// 설계표 docs/modern100-sheets/065.md · 식과 표는 kit/k065.ts. 모든 움직임은 시각 t 만의 식(T = 15 초, 앞쪽 7.5 초 + 뒤쪽 7.5 초).
// 좌표: 앞 +x, 위 +y, 카메라 쪽 +z. θ 는 위쪽이 +x 로 가면 +, 몸통 rotation.z = −θ, 바퀴 rotation.z = −x/R(몸과 분리).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k065';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const HAND = 0x7a4fd0;
const GREEN = 0x2fae5a;
const RED = 0xe03a2e;
const MAGENTA = 0xc2387e;
const AXLE_Y = 0.56;

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 의 drivePostTip 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): void {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
}

/** 위에 얹어 그리는 표식 공통 설정(깊이 검사 끔, 나중에 그림, 흐름 표식) */
function overlay<T extends THREE.Mesh>(m: T): T {
  const mat = m.material as THREE.MeshStandardMaterial;
  mat.depthTest = false;
  mat.depthWrite = false;
  m.renderOrder = 8;
  m.castShadow = false;
  m.receiveShadow = false;
  m.userData.noAO = true;
  setMM(m, { kind: 'flow' });
  return m;
}

/** 높이 1 의 세로 점선(미리 만들고 scale.y 만 바꾼다) */
function dashedLine(name: string, color: number): THREE.Mesh {
  const N = 24;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < N; i++) parts.push(boxGeo(-0.008, 0.008, i / N, i / N + 0.6 / N, -0.008, 0.008));
  return named(overlay(mesh(merge(parts), glow(color, 0.9))), name);
}

/** 가로(x) 화살표: 꼬리가 원점, 길이 len 은 setArrowX 로 바꾼다 */
function makeArrowX(name: string, color: number): { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh } {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.02, 0.02, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  const shaft = mesh(sg, m);
  const hg = new THREE.ConeGeometry(0.055, 0.1, 16);
  hg.rotateZ(-Math.PI / 2);
  const head = mesh(hg, m);
  shaft.castShadow = head.castShadow = false;
  shaft.renderOrder = head.renderOrder = 8;
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head };
}
function setArrowX(a: { shaft: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const sl = Math.max(0.01, len - 0.1);
  a.shaft.scale.x = sl;
  a.shaft.position.x = sl / 2;
  a.head.position.x = len - 0.05;
}

/** 옆면의 납작한 둥근 화살표(xy 평면, 법선 +z). 띠와 화살촉의 정점만 고쳐 쓴다 */
function makeArc(name: string, color: number): { grp: THREE.Group; set(cx: number, cy: number, z: number, r: number, ac: number, span: number, dir: number): void } {
  const N = 24;
  const hb = (N + 1) * 2;
  const pos = new Float32Array((hb + 3) * 3);
  const nor = new Float32Array(pos.length);
  for (let i = 0; i < nor.length / 3; i++) nor[i * 3 + 2] = 1;
  const idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  idx.push(hb, hb + 1, hb + 2);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', pa);
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  m.side = THREE.DoubleSide;
  const me = mesh(geo, m);
  me.castShadow = false;
  me.receiveShadow = false;
  me.renderOrder = 8;
  me.frustumCulled = false;
  const grp = named(new THREE.Group(), name);
  grp.add(me);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const HL = 0.13;
  const set = (cx: number, cy: number, z: number, r: number, ac: number, span: number, dir: number): void => {
    const a0 = ac - (dir * span) / 2;
    const tip = ac + (dir * span) / 2;
    const a1 = tip - (dir * HL) / r;
    for (let i = 0; i <= N; i++) {
      const a = a0 + ((a1 - a0) * i) / N;
      const c = Math.cos(a);
      const s = Math.sin(a);
      pos.set([cx + (r - 0.015) * c, cy + (r - 0.015) * s, z, cx + (r + 0.015) * c, cy + (r + 0.015) * s, z], i * 6);
    }
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    pos.set([cx + (r - 0.06) * c1, cy + (r - 0.06) * s1, z, cx + (r + 0.06) * c1, cy + (r + 0.06) * s1, z, cx + r * Math.cos(tip), cy + r * Math.sin(tip), z], hb * 3);
    pa.needsUpdate = true;
  };
  return { grp, set };
}

export default function buildD065(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.8));

  // ───────────── 재질 ─────────────
  const matGround = paint(0x7f9cae, { roughness: 0.92, metalness: 0, grain: false });
  const matLine = paint(0xe9f2f8, { roughness: 0.6, metalness: 0, grain: false });
  const matChassis = paint(0xd9e0e5);
  const matMotor = paint(0x3f4a54);
  const matPost = paint(0x8b9aa5);
  const matBack = paint(0x9aabb6);
  const matCargo = paint(0xf2b619);
  const matBattery = paint(0x4ba36f);
  const matBoard = paint(0x2f8f6b);
  const matChip = paint(0x2f3b45);
  const matSensor = paint(BLUE);
  const matWhite = paint(0xf4f6f8, { roughness: 0.4, metalness: 0 });
  const matSenseWire = paint(GREEN, { grain: false });
  const matMotorWire = paint(0xf08c1e, { grain: false });
  const matShell = paint(0x66899f);
  const matTire = paint(0x1d2024, { roughness: 0.85, metalness: 0 });
  const matRim = paint(0xc9d1d8, { roughness: 0.4, metalness: 0.3 });
  const matAxle = paint(0xb9c6cf, { roughness: 0.35, metalness: 0.6 });
  const matMark = paint(0xf2b619, { roughness: 0.5, metalness: 0 });

  // ───────────── 바닥(세계에 고정) ─────────────
  g.add(named(mesh(boxGeo(-2, 2, 0.175, 0.2, -1.15, 1.15), matGround), 'ground'));
  for (const z of [-0.85, 0.85]) {
    const ln = named(mesh(boxGeo(-1.9, 1.9, 0.199, 0.203, z - 0.009, z + 0.009), matLine), `groundLine${z > 0 ? 'F' : 'B'}`);
    ln.castShadow = false;
    ln.receiveShadow = false;
    ln.userData.noAO = true;
    setMM(ln, { kind: 'flow' });
    g.add(ln);
  }

  // 출발선(2 단계): 두 절반의 실제 출발 자리
  const startG = named(new THREE.Group(), 'startLines');
  g.add(startG);
  const SX = K.D / 2;
  for (const [i, sx] of [[0, -SX], [1, SX]] as [number, number][]) {
    const grp = named(new THREE.Group(), `startG${i}`);
    const ln = named(mesh(boxGeo(sx - 0.0175, sx + 0.0175, 0.2, 0.205, -0.68, 0.68), matWhite), `startLine${i}`);
    ln.castShadow = false;
    grp.add(ln);
    addTip(`tipStart${i}`, grp, sx, 0.206, 0.6);
    startG.add(grp);
  }

  // ───────────── 로봇: 위치만 움직이는 robot, 그 안에서 기우는 body, 구르는 바퀴 ─────────────
  const robot = named(new THREE.Group(), 'robot');
  robot.position.y = AXLE_Y;
  g.add(robot);
  const body = named(new THREE.Group(), 'bodyGroup');
  robot.add(body);

  // 아래 틀과 모터(바퀴 축이 중심)
  body.add(named(mesh(boxGeo(-0.2, 0.2, -0.2, 0.22, -0.36, 0.36), matChassis), 'chassis'));
  body.add(named(mesh(cylGeo('z', 0.16, 0.35, 0.46, 0, 0, 40), matMotor), 'motorR'));
  body.add(named(mesh(cylGeo('z', 0.16, -0.46, -0.35, 0, 0, 40), matMotor), 'motorL'));
  addTip('tipMotor', body, -0.09, 0.09, 0.461);

  // 속 부품(1·2 단계에서 보이고 0 단계에서는 덮개에 가려진다)
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const px of [-0.24, 0.24]) for (const pz of [-0.3, 0.3]) parts.push(cylGeo('y', 0.02, 0.21, 1.52, px, pz, 12));
    // 틀 윗면에 0.02 물린 얇은 고리(y 0.20~0.24): 앞뒤 막대는 길게, 옆 막대는 그 사이
    parts.push(boxGeo(-0.27, 0.27, 0.2, 0.24, 0.27, 0.33), boxGeo(-0.27, 0.27, 0.2, 0.24, -0.33, -0.27));
    parts.push(boxGeo(0.21, 0.27, 0.2, 0.24, -0.27, 0.27), boxGeo(-0.27, -0.21, 0.2, 0.24, -0.27, 0.27));
    body.add(named(mesh(merge(parts), matPost), 'postFrame'));
  }
  body.add(named(mesh(boxGeo(-0.2, 0.2, 0.21, 1.51, -0.27, -0.23), matBack), 'backPlate'));
  body.add(named(mesh(boxGeo(-0.3, 0.3, 1.5, 1.55, -0.36, 0.36), matPost), 'topPlate'));
  body.add(named(mesh(boxGeo(-0.28, 0.28, 1.54, 1.78, -0.34, 0.34), matCargo), 'cargo'));
  body.add(named(mesh(boxGeo(-0.14, 0.14, 0.21, 0.5, -0.24, 0.1), matBattery), 'battery'));
  body.add(named(mesh(boxGeo(-0.16, 0.16, 0.62, 0.98, -0.24, -0.2), matBoard), 'controlBoard'));
  body.add(named(mesh(boxGeo(-0.07, 0.07, 0.73, 0.87, -0.21, -0.16), matChip), 'chip'));
  body.add(named(mesh(boxGeo(-0.08, 0.08, 1.1, 1.26, -0.24, -0.13), matSensor), 'tiltSensor'));
  {
    const ln = named(mesh(boxGeo(-0.06, 0.06, 1.176, 1.184, -0.131, -0.128), matWhite), 'sensorLine');
    ln.castShadow = false;
    body.add(ln);
  }
  // 전선(칩과 센서·틀에 모두 닿게 z −0.16 에 놓음: 설계표의 −0.15 에서는 칩 앞면 −0.16 과 거의 안 닿는다)
  body.add(named(mesh(cylGeo('y', 0.012, 0.86, 1.11, 0.04, -0.16, 12), matSenseWire), 'senseWire'));
  body.add(
    named(
      mesh(
        merge([
          cylGeo('x', 0.014, -0.18, -0.06, 0.8, -0.16, 12),
          cylGeo('y', 0.014, 0.21, 0.8, -0.18, -0.16, 12),
          new THREE.SphereGeometry(0.014, 12, 8).translate(-0.18, 0.8, -0.16)
        ]),
        matMotorWire
      ),
      'motorWire'
    )
  );
  addTip('tipSensor', body, -0.04, 1.15, -0.129);
  addTip('tipChip', body, 0.04, 0.83, -0.159);
  addTip('tipCargo', body, 0.1, 1.67, 0.341);
  addTip('tipTop', body, 0, 1.781, 0.2);

  // 0 단계의 덮개: 네 기둥을 둘러싼 네 벽(바깥 x ±0.288, z ±0.358, 벽 두께 0.025)
  const shell = named(
    mesh(
      merge([
        boxGeo(-0.288, 0.288, 0.21, 1.51, 0.333, 0.358),
        boxGeo(-0.288, 0.288, 0.21, 1.51, -0.358, -0.333),
        boxGeo(0.263, 0.288, 0.21, 1.51, -0.333, 0.333),
        boxGeo(-0.288, -0.263, 0.21, 1.51, -0.333, 0.333)
      ]),
      matShell
    ),
    'bodyShell'
  );
  const shellG = named(new THREE.Group(), 'shellG');
  shellG.add(shell);
  addTip('tipShell', shellG, -0.1, 1.1, 0.359);
  body.add(shellG);

  // 무게 중심 표시(몸통 로컬 (0, 0.85, 0.02), 1·2 단계)
  const massMark = named(new THREE.Group(), 'massMark');
  massMark.position.set(0, K.LC, 0);
  {
    const disc = overlay(mesh(cylGeo('z', 0.065, 0.015, 0.025, 0, 0, 32), glow(MAGENTA, 0.5)));
    disc.name = 'massDisc';
    const cross = overlay(mesh(merge([boxGeo(-0.05, 0.05, -0.006, 0.006, 0.025, 0.027), boxGeo(-0.006, 0.006, -0.05, 0.05, 0.025, 0.027)]), paint(0x15181c, { grain: false })));
    cross.name = 'massCross';
    cross.renderOrder = 9;
    massMark.add(disc, cross);
  }
  body.add(massMark);
  addTip('tipMass', body, 0, K.LC, 0.0255);

  // ───────────── 바퀴(몸통과 분리: robot 의 자식, rotation.z = −x/R) ─────────────
  const mkWheel = (sz: 1 | -1): THREE.Group => {
    const w = named(new THREE.Group(), sz > 0 ? 'wheelF' : 'wheelB');
    const z0 = sz > 0 ? 0.48 : -0.58;
    const z1 = sz > 0 ? 0.58 : -0.48;
    const zc = (z0 + z1) / 2;
    const tireGeo = lathe(tubeProfile(0.31, 0.36, z0, z1, 0.006), 56);
    tireGeo.rotateX(Math.PI / 2);
    w.add(named(mesh(tireGeo, matTire), 'tire'));
    const rimGeo = lathe(tubeProfile(0.265, 0.31, z0, z1, 0.003), 56);
    rimGeo.rotateX(Math.PI / 2);
    const rimParts: THREE.BufferGeometry[] = [rimGeo, cylGeo('z', 0.07, z0, z1, 0, 0, 24)];
    for (let k = 0; k < 4; k++) rimParts.push(boxGeo(0.05, 0.28, -0.0225, 0.0225, zc - 0.0225, zc + 0.0225).rotateZ((k * Math.PI) / 2));
    w.add(named(mesh(merge(rimParts), matRim), 'rim'));
    w.add(named(mesh(cylGeo('z', 0.035, sz > 0 ? 0.45 : -0.575, sz > 0 ? 0.575 : -0.45, 0, 0, 16), matAxle), 'axle'));
    // 타이어 옆면 45° 의 노란 표시
    const zm0 = sz > 0 ? 0.5795 : -0.583;
    const zm1 = sz > 0 ? 0.583 : -0.5795;
    const mk = mesh(boxGeo(0.318, 0.352, -0.025, 0.025, zm0, zm1).rotateZ(Math.PI / 4), matMark);
    mk.castShadow = false;
    w.add(named(mk, 'tireMark'));
    robot.add(w);
    return w;
  };
  const wheelF = mkWheel(1);
  const wheelB = mkWheel(-1);
  // 돌지 않는 지시선 자리: 앞바퀴 옆면, 바닥에 닿는 타이어(r 0.335)의 바깥 면
  const wheelStill = named(new THREE.Group(), 'wheelStill');
  addTip('tipWheelStill', wheelStill, 0, -0.335, 0.581);
  robot.add(wheelStill);

  // ───────────── 받침점과 두 세로선(세계, z = 0) ─────────────
  const supportRoot = named(new THREE.Group(), 'supportRoot');
  g.add(supportRoot);
  {
    const dot = overlay(mesh(cylGeo('y', 0.05, 0.2, 0.212, 0, 0, 28), glow(BLUE, 0.6)));
    dot.name = 'supportDot';
    supportRoot.add(dot);
    const ln = dashedLine('supportLine', BLUE);
    ln.position.y = 0.21;
    ln.scale.y = 2.14;
    supportRoot.add(ln);
    addTip('tipSupport', supportRoot, 0, 0.2125, 0);
  }
  const massLine = dashedLine('massLine', MAGENTA);
  massLine.position.y = 0.21;
  g.add(massLine);

  // ───────────── 흐름의 점(몸통을 따라 기운다, 1 단계) ─────────────
  const SENSE: [number, number][] = [[0.04, 1.1], [0.04, 0.87]];
  const MOTOR: [number, number][] = [[-0.06, 0.8], [-0.18, 0.8], [-0.18, 0.22]];
  const pathLen = (pts: [number, number][]): number => {
    let L = 0;
    for (let i = 0; i < pts.length - 1; i++) L += Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
    return L;
  };
  const pathAt = (pts: [number, number][], d: number, out: [number, number]): void => {
    let rest = d;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[i + 1]!;
      const L = Math.hypot(bx - ax, by - ay);
      if (rest <= L || i === pts.length - 2) {
        const u = Math.max(0, Math.min(1, rest / L));
        out[0] = ax + (bx - ax) * u;
        out[1] = ay + (by - ay) * u;
        return;
      }
      rest -= L;
    }
  };
  const SENSE_LEN = pathLen(SENSE);
  const MOTOR_LEN = pathLen(MOTOR);
  const mkDots = (name: string, color: number, n: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 12, 8), paint(color, { grain: false, roughness: 0.4, metalness: 0 }), n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    setMM(im, { kind: 'flow' });
    im.userData.noAO = true;
    body.add(im);
    return im;
  };
  const SENSE_GAP = 0.06;
  const MOTOR_GAP = 0.08;
  const dotsSense = mkDots('dotsSense', 0x6dff3a, Math.floor(SENSE_LEN / SENSE_GAP) + 1);
  const dotsMotor = mkDots('dotsMotor', 0xff6a10, Math.floor(MOTOR_LEN / MOTOR_GAP) + 1);
  const tmpM = new THREE.Matrix4();
  const pp: [number, number] = [0, 0];
  const placeDots = (d: THREE.InstancedMesh, pts: [number, number][], len: number, gap: number, speed: number, t: number): void => {
    const off = (speed * t) % gap;
    for (let i = 0; i < d.count; i++) {
      const s = off + gap * i;
      let sc = Math.max(0, Math.min(1, s / 0.03, (len - s) / 0.03));
      if (sc < 0.02) sc = 0;
      pathAt(pts, Math.min(s, len), pp);
      tmpM.makeScale(sc, sc, sc);
      tmpM.setPosition(pp[0], pp[1], -0.15);
      d.setMatrixAt(i, tmpM);
    }
    d.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 화살표 ─────────────
  const hand = makeArrowX('handSupport', HAND);
  g.add(hand.grp);
  const arcTorque = makeArc('wheelTorque', GREEN);
  const arcReact = makeArc('bodyReaction', RED);
  g.add(arcTorque.grp, arcReact.grp);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    id: string;
    stage: number;
    text: string;
    tip: string | null;
    k: number;
  }
  const TAGS: TagDef[] = [
    { id: 'shell', stage: 0, text: '몸통', tip: 'tipShell', k: 0.85 },
    { id: 'wheels0', stage: 0, text: '두 바퀴', tip: 'tipWheelStill', k: 0.85 },
    { id: 'cargo', stage: 0, text: '무거운 짐', tip: 'tipCargo', k: 0.85 },
    { id: 'sensor', stage: 1, text: '① 기울기 센서', tip: 'tipSensor', k: 0.66 },
    { id: 'chip', stage: 1, text: '② 계산하기', tip: 'tipChip', k: 0.66 },
    { id: 'motor', stage: 1, text: '③ 모터', tip: 'tipMotor', k: 0.66 },
    { id: 'wheels1', stage: 1, text: '④ 두 바퀴', tip: 'tipWheelStill', k: 0.66 },
    { id: 'tilt', stage: 1, text: '⑤ 몸의 기울기', tip: 'tipTop', k: 0.66 },
    { id: 'hand', stage: 1, text: '손으로 받치는 힘', tip: null, k: 0.6 },
    { id: 'com', stage: 2, text: '무게 중심', tip: 'tipMass', k: 0.7 },
    { id: 'support', stage: 2, text: '받침점', tip: 'tipSupport', k: 0.7 },
    { id: 'torque', stage: 2, text: '바퀴를 돌리는 힘', tip: null, k: 0.6 },
    { id: 'react', stage: 2, text: '몸이 받는 반작용', tip: null, k: 0.6 },
    { id: 'start0', stage: 2, text: '출발선', tip: 'tipStart0', k: 0.7 },
    { id: 'start1', stage: 2, text: '출발선', tip: 'tipStart1', k: 0.7 }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const tw: Record<string, THREE.Group> = {};
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.id}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.tip === null ? noLeader : td.tip));
    w.scale.set(td.k, td.k, 1);
    g.add(w);
    tw[td.id] = w;
  }

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const P = K.newPose();
  const wp: [number, number, number] = [0, 0, 0];
  /** 몸통 로컬 점 → 세계 */
  const B = (lx: number, ly: number, lz: number, ct: number, st: number): [number, number, number] => {
    wp[0] = P.x + lx * ct + ly * st;
    wp[1] = AXLE_Y - lx * st + ly * ct;
    wp[2] = lz;
    return wp;
  };

  const apply = (): void => {
    const c = K.mod15(tm);
    if (stage === 1) K.balPose(c, P);
    else K.runPose(c, P);
    const th = P.th;
    const x = P.x;
    const ct = Math.cos(th);
    const st = Math.sin(th);
    robot.position.x = x;
    body.rotation.z = -th;
    wheelF.rotation.z = -x / K.R;
    wheelB.rotation.z = -x / K.R;

    // 단계별 보이기
    shellG.visible = stage === 0;
    // 표식과 두 세로선은 2 단계에만(1 단계에서는 이름표 없는 표식이 ② 칩을 가려 원인 모를 그림이 된다)
    massMark.visible = stage === 2;
    massLine.visible = stage === 2;
    supportRoot.visible = stage === 2;
    startG.visible = stage === 2;
    dotsSense.visible = stage === 1;
    dotsMotor.visible = stage === 1;

    // 무게 중심(세계)과 두 세로선
    const comX = x + K.LC * st;
    const comY = AXLE_Y + K.LC * ct;
    massLine.position.x = comX;
    massLine.scale.y = comY - 0.21;
    supportRoot.position.x = x;

    // 신호의 점(1 단계만)
    if (stage === 1) {
      placeDots(dotsSense, SENSE, SENSE_LEN, SENSE_GAP, 0.18, tm);
      placeDots(dotsMotor, MOTOR, MOTOR_LEN, MOTOR_GAP, 0.16, tm);
    }

    // 손으로 받치는 힘: 몸통 로컬 (sign(θ)·0.26, 1.35, 0.30) 이 끝, 방향은 기운 쪽의 반대
    const handOn = stage === 1 && P.hand;
    hand.grp.visible = handOn;
    let hx = 0;
    let hy = 0;
    if (handOn) {
      const sd = th >= 0 ? 1 : -1;
      const tipW = B(sd * 0.26, 1.35, 0.3, ct, st);
      const dir = P.F >= 0 ? 1 : -1;
      const len = 2 * Math.abs(P.F);
      setArrowX(hand, len);
      hand.grp.position.set(tipW[0] - dir * len, tipW[1], tipW[2]);
      hand.grp.rotation.y = dir > 0 ? 0 : Math.PI;
      hx = tipW[0];
      hy = tipW[1];
    }

    // 모터가 바퀴를 돌리는 힘(초록)과 몸이 받는 반작용(빨강): 세계에 두고 몸통의 기울기를 넣지 않는다
    const tauOn = stage === 2 && Math.abs(P.tau) > 0.06;
    arcTorque.grp.visible = tauOn;
    arcReact.grp.visible = tauOn;
    const k = x < 0 ? 1 : -1;
    if (tauOn) {
      const span = (40 + 80 * Math.min(1, Math.abs(P.tau))) * K.DEG;
      const sgn = P.tau > 0 ? 1 : -1;
      arcTorque.set(x, AXLE_Y, 0.62, 0.46, k > 0 ? -0.25 : Math.PI + 0.25, span, -sgn);
      arcReact.set(x, AXLE_Y, 0.62, 0.62, k > 0 ? 0.75 : Math.PI - 0.75, span, sgn);
    }

    // 이름표(모든 이름표의 자리를 매번 정한다)
    const put = (id: string, px: number, py: number, pz: number, vis: boolean): void => {
      const w = tw[id]!;
      w.position.set(px, py, pz);
      w.visible = vis && TAGS.find((t) => t.id === id)!.stage === stage;
    };
    let q = B(-0.72, 1.35, 0.1, ct, st);
    put('shell', q[0], q[1], q[2], true);
    put('wheels0', x - 0.15, 0.06, 0.95, true);
    q = B(0.82, 1.62, 0.1, ct, st);
    put('cargo', q[0], q[1], q[2], true);
    put('sensor', x - 1.05, 1.3, 0.3, true);
    put('chip', x + 1.0, 0.95, 0.3, true);
    put('motor', x - 0.85, 0.42, 0.6, true);
    put('wheels1', x + 0.88, 0.3, 0.6, true);
    q = B(0, 1.78, 0, ct, st);
    put('tilt', q[0], 2.6, 0, true);
    put('hand', hx + 0.2 * (th >= 0 ? 1 : -1), hy + 0.22, 0, handOn);
    put('com', comX + 0.6 * k, comY + 0.3, 0.1, true);
    put('support', x + 0.3 * k, 0.04, 0.7, true);
    put('torque', x + 0.8 * k, 0.4, 0.62, tauOn);
    put('react', x + 0.9 * k, 0.98, 0.62, tauOn);
    put('start0', -SX - 0.55, 0.1, 1.0, P.half === 0);
    put('start1', SX + 0.55, 0.1, 1.0, P.half === 1);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const principle = [
    '앞으로 출발하려면 바퀴가 먼저 조금 뒤로 굴러 몸을 앞으로 기울여요. 빨라진 다음에는 다시 곧게 서서 갈 수 있어요. 멈출 때는 몸을 반대로 기울여요.',
    '앞으로 기울면 센서가 재고, 회로가 계산해 모터가 바퀴를 앞으로 돌려요. 몸을 다시 세운 결과를 센서가 또 재요. 이런 조절을 되먹임이라고 해요.',
    '모터가 바퀴를 앞으로 돌리면 몸통은 뒤로 도는 반작용을 받아요. 기운 동안 빨라질 때는 무게가 만드는 앞쪽 돌림힘과 맞설 수 있어요. 일정한 빠르기에서 저항이 없으면 두 힘이 모두 사라지고 곧게 서요.'
  ];

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const deg = (P.th * 180) / Math.PI;
    out.push({ label: '몸의 기울기', value: Math.abs(deg) < 0.5 ? '거의 곧음' : `${P.th > 0 ? '앞쪽 ' : '뒤쪽 '}${Math.abs(deg).toFixed(0)}°` });
    const s = P.s;
    if (stage === 1) {
      out.push({
        label: '지금',
        value: s < 0.5 ? '서 있음' : s < 1.5 ? '손으로 천천히 기울임' : s < 2.0 ? '손으로 받침' : s < 6.3 ? '바퀴를 움직여 다시 세움' : '서 있음'
      });
      out.push({ label: '기울인 쪽', value: P.half === 0 ? '앞쪽' : '뒤쪽' });
    } else {
      out.push({
        label: '지금',
        value:
          s < 0.6 ? '서 있음' : s < 1.5 ? '바퀴로 몸을 가는 쪽으로 기울임' : s < 1.9 ? '기운 채 빨라짐' : s < 2.8 ? '바퀴가 나아가 몸을 세움' : s < 3.8 ? '곧게 서서 일정하게 감' : s < 4.7 ? '바퀴로 몸을 반대로 기울임' : s < 5.1 ? '반대로 기울어 느려짐' : s < 6.0 ? '몸을 세우며 멈춤' : '서 있음'
      });
      out.push({ label: '바퀴의 움직임', value: Math.abs(P.v) < 0.01 ? '멈춤' : P.v > 0 ? '앞으로' : '뒤로' });
    }
    if (stage === 2) {
      out.push({ label: '모터가 바퀴를 돌리려는 쪽', value: Math.abs(P.tau) < 0.06 ? '거의 없음' : P.tau > 0 ? '앞쪽' : '뒤쪽' });
      out.push({ label: '몸이 받는 반작용', value: Math.abs(P.tau) < 0.06 ? '거의 없음' : P.tau > 0 ? '반시계 방향(몸을 뒤로)' : '시계 방향(몸을 앞으로)' });
    }
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '저항을 빼고 약 3배 느리게 했어요. 실제로 달릴 때는 공기와 바퀴의 저항 때문에 조금 기울 수 있어요. 기울기와 조절 값은 설명용이에요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '실제 로봇은 앞뒤뿐 아니라 좌우 바퀴의 빠르기를 다르게 해 돌 수도 있어요. 여기서는 앞뒤로만 움직여요.'
          : stage === 1
            ? '손으로 천천히 기울여 잠시 받치고, 손을 놓은 뒤부터 조절하는 모형이에요. 모터가 바퀴를 세워 두는 힘과 몸통 속의 전선은 그리지 않았어요. 실제 센서는 일정한 간격으로 재며, 한 실험 로봇은 1초에 200번이에요. 이 로봇을 손으로 억지로 기울이는 실험을 실제 제품에서 따라 하지 마세요.'
            : '파란 선은 두 바퀴 사이 받침점의 세로선이고, 자주색 선은 무게 중심의 세로선이에요. 움직이는 중에는 두 선이 다를 수 있어요. 둥근 화살표의 길이는 실제 힘의 크기가 아니에요.'
    });
    out.push({ label: '메모', value: '위쪽이 무거우므로 전원이나 모터가 꺼지면 균형을 잡지 못하고 넘어질 수 있어요. 타는 것은 헬멧 등 설명서에 적힌 보호 장비를 쓰고, 사람이 많은 곳과 거친 길에서 무리하게 타지 마세요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '달리기', hint: '바퀴가 먼저 반대쪽으로 구르는 것을 보세요. 일정하게 갈 때 몸이 얼마나 기우는지도 보세요.', view: { pos: [1.15, 1.95, 5.2], target: [0, 1.22, 0] } },
      { id: 'balance', label: '다시 세우기', hint: '손을 놓은 다음 바퀴와 몸이 어느 쪽으로 가나요? ①~⑤를 보고 다시 ①로 돌아가 보세요.', view: { pos: [0.75, 1.75, 4.75], target: [0, 1.17, 0] } },
      { id: 'move', label: '출발과 멈춤', hint: '출발할 때 두 힘의 방향을 비교하세요. 무게 중심은 움직이는 동안 받침점의 앞이나 뒤에 있을 수 있어요.', view: { pos: [0.35, 1.6, 4.95], target: [0, 1.13, 0] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [1.15, 1.95, 5.2], target: [0, 1.22, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
