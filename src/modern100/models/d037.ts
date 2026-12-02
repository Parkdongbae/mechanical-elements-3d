// 037 드럼 브레이크 — 바퀴와 함께 도는 통 안에서 반달 마찰 조각 둘이 아래쪽 받침 핀을 축으로 벌어져 통 안쪽 면을 누르고,
// 마찰력이 통의 회전을 막는다. 브레이크액은 주 실린더에서 관을 지나 바퀴 실린더의 두 피스톤을 민다(밀려난 부피가 양쪽에서 같다).
// 설계표 docs/modern100-sheets/037.md · 식은 kit/k037.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초). 조작(페달 0~100%, 2026-12-02): 0~60% 는 조각이 통에 다가오고 60% 에 닿으며, 그 위는 누르는 세기 f 가 커져 통이 ω̇ = −a0·f 로 느려진다. 떼면 엔진이 통을 ω0 로 되돌린다.
// brake 그룹: 위치 (0.42, 1.55, 0), scale 1.2, 원점은 통의 축(z 가 앞). 통은 시계 방향이라 drum.rotation.z = −θ.
// 오른쪽 조각이 앞쪽(주황), 왼쪽이 뒤쪽(파랑). 조각 그룹의 원점은 통의 중심이 아니라 받침 핀이다(오른쪽 +β, 왼쪽 −β 가 푸는 쪽).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, steel } from '../../models/materials';
import { circlePts, extrude, lathe, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, permuteXYZtoZXY } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k037';

const DEG = K.DEG;
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const GREEN = 0x2fae5a;
const SKY = 0x16a9dc;
const RED = 0xe03a2e;
const YELLOW = 0xffc928;
const MARK = 0xf2b619;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** z 축 고리(rIn = 0 이면 원판) z0 ~ z1. 원은 n 개 점(1° 간격이면 360) */
function ringZ(rIn: number, rOut: number, z0: number, z1: number, n = 360, holes: V2[][] = []): THREE.BufferGeometry {
  const s = shapeFrom(circlePts(rOut, n));
  if (rIn > 0) s.holes.push(pathFrom(circlePts(rIn, n)));
  for (const h of holes) s.holes.push(pathFrom(h));
  const g = extrude(s, z1 - z0, 0, 1);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 부채꼴 고리의 윤곽(반시계): 반지름 r0 ~ r1, 각 a0 ~ a1(도), 중심 (cx, cy). step 도마다 점 */
function sectorPts(r0: number, r1: number, a0: number, a1: number, step: number, cx = 0, cy = 0): V2[] {
  const n = Math.max(1, Math.round((a1 - a0) / step));
  const out: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const a = (a0 + ((a1 - a0) * k) / n) * DEG;
    out.push([cx + r1 * Math.cos(a), cy + r1 * Math.sin(a)]);
  }
  for (let k = n; k >= 0; k--) {
    const a = (a0 + ((a1 - a0) * k) / n) * DEG;
    out.push([cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)]);
  }
  return out;
}

/** 윤곽을 압출해 z0 ~ z1 의 판으로 */
function slab(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts), z1 - z0, 0, 1);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 시작점 (ax, ay) 에서 (bx, by) 로 가는 반폭 h 의 막대 윤곽(시작을 off 만큼 안쪽으로 당김) */
function barPts(ax: number, ay: number, bx: number, by: number, h: number, off = 0): V2[] {
  const L = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / L;
  const uy = (by - ay) / L;
  const sx = ax + ux * off;
  const sy = ay + uy * off;
  const nx = -uy * h;
  const ny = ux * h;
  return [
    [sx - nx, sy - ny],
    [bx - nx, by - ny],
    [bx + nx, by + ny],
    [sx + nx, sy + ny]
  ];
}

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

/** 깊이 검사를 끄고 나중에 그리는 화살표. 로컬 +x 로 뻗고 set(길이)로 길이를 바꾼다(막대는 늘이고 머리는 옮김) */
const HEAD = 0.09;
function makeArrow(color: number, name: string): { grp: THREE.Group; set: (len: number) => void } {
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const grp = new THREE.Group();
  grp.name = name;
  const sg = new THREE.CylinderGeometry(0.018, 0.018, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, HEAD, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(HEAD / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    shaft.scale.x = Math.max(0.005, len - HEAD);
    head.position.x = len - HEAD;
  };
  set(0.3);
  return { grp, set };
}

/** 지금 보는 쪽(+z) 을 향한 반쪽 원기둥 단면 윤곽(반원 + 평평한 변). 원 중심 (cu, cv), 반지름 r, 반원은 v ≤ cv 쪽 */
function halfDisc(cu: number, cv: number, r: number, n = 36): V2[] {
  const out: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const a = (Math.PI * k) / n;
    out.push([cu + r * Math.cos(a), cv - r * Math.sin(a)]);
  }
  return out;
}

export default function buildD037(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matDrum = paint(0x9aa8b3);
  const matHub = paint(0x7f8d99);
  const matPlate = paint(0x4f6678);
  const matCyl = paint(0x5b7486);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matMark = paint(MARK);
  const matShoe = paint(0xa7b4bf);
  const matLinR = paint(0xf08c1e);
  const matLinL = paint(0x2f7fd8);
  for (const m of [matLinR, matLinL]) m.emissive.setHex(0xff4a1c);
  // 뜨거워지는 색: 파랑에 붉은빛을 더하면 보라로 보이므로 바탕색도 달아오른 색으로 바꾼다
  const linHot = new THREE.Color(0xff5a1f);
  const linMid = new THREE.Color(0xd8cfc2); // 파랑 → 주황 사이에서 분홍을 거치지 않게 하는 중간색
  const linR0 = matLinR.color.clone();
  const linL0 = matLinL.color.clone();
  const matPipe = paint(0x6b7c8a);
  const matMaster = paint(0x6f8799);
  const matFluid = glow(0xf2c94c, 0.3);
  const matSteel = steel();
  const matDark = darkSteel();

  const brake = named(new THREE.Group(), 'brake');
  brake.position.set(0.42, 1.55, 0);
  brake.scale.setScalar(1.2);
  g.add(brake);

  // ───────────── 고정된 것: 축 · 고정 판 · 볼트 · 받침 핀 · 작은 받침 ─────────────
  brake.add(named(mesh(cylGeo('z', 0.09, -0.25, 0.58, 0, 0, 32), matDark), 'axle'));
  const backPlate = named(mesh(ringZ(0.09, 1.0, -0.1, -0.06, 360, [circlePts(0.06, 32, 0, 0.66)]), matPlate), 'backPlate');
  brake.add(backPlate);
  brake.add(
    named(
      mesh(
        merge([
          cylGeo('z', 0.05, -0.25, -0.1, 0.5, 0.5, 16),
          cylGeo('z', 0.05, -0.25, -0.1, -0.5, 0.5, 16),
          cylGeo('z', 0.05, -0.25, -0.1, 0.5, -0.5, 16),
          cylGeo('z', 0.05, -0.25, -0.1, -0.5, -0.5, 16)
        ]),
        matDark
      ),
      'plateBolts'
    )
  );
  const pinOf = (sx: number): THREE.Mesh =>
    named(mesh(merge([cylGeo('z', 0.03, -0.06, 0.28, sx * 0.13, -0.66, 20), cylGeo('z', 0.05, 0.232, 0.27, sx * 0.13, -0.66, 24)]), matSteel), sx > 0 ? 'pinR' : 'pinL');
  const pinR = pinOf(1);
  const pinL = pinOf(-1);
  brake.add(pinR, pinL);
  brake.add(
    named(
      mesh(
        merge(
          [30, -30, 150, 210].map((a) => {
            const b = boxGeo(0.8, 0.9, -0.03, 0.03, -0.06, 0.06);
            b.rotateZ(a * DEG);
            return b;
          })
        ),
        matPlate
      ),
      'shoePads'
    )
  );

  // ───────────── 바퀴 실린더(뒤쪽 절반) · 피스톤 · 브레이크액 ─────────────
  // 단면 (y, z): 사각형 y 0.52~0.80 · z 0.06~0.20 에서 중심 (0.66, 0.20) 반지름 0.10 의 반원을 뺀 것을 x ±0.155 로 압출
  const cylSection: V2[] = [[0.52, 0.06], [0.8, 0.06], [0.8, 0.2], [0.76, 0.2]];
  for (let k = 0; k <= 36; k++) {
    const a = (Math.PI * k) / 36;
    cylSection.push([0.66 + 0.1 * Math.cos(a), 0.2 - 0.1 * Math.sin(a)]);
  }
  cylSection.push([0.52, 0.2]);
  const cylBody = named(mesh(permuteXYZtoZXY(extrude(shapeFrom(cylSection), 0.31, 0, 1)), matCyl), 'cylBody');
  brake.add(cylBody);
  brake.add(named(mesh(merge([boxGeo(-0.1548, 0.1548, 0.52, 0.56, 0.197, 0.203), boxGeo(-0.1548, 0.1548, 0.76, 0.8, 0.197, 0.203)]), matCut), 'cylCut'));
  {
    const s = shapeFrom([[-0.12, 0.54], [0.12, 0.54], [0.12, 0.78], [-0.12, 0.78]]);
    s.holes.push(pathFrom(circlePts(0.0505, 32, 0, 0.66)));
    const mg = extrude(s, 0.12, 0, 1);
    brake.add(named(mesh(mg, matCyl), 'cylMount'));
  }
  const pistonGeo = cylGeo('x', 0.098, -0.075, 0.075, 0, 0, 32);
  const pistonR = named(mesh(pistonGeo, matSteel), 'pistonR');
  const pistonL = named(mesh(pistonGeo, matSteel), 'pistonL');
  pistonR.position.set(0, 0.66, 0.2);
  pistonL.position.set(0, 0.66, 0.2);
  brake.add(pistonR, pistonL);
  // 두 피스톤의 안쪽 면 사이의 브레이크액(반쪽 원기둥). 길이 1 짜리를 만들고 scale.x 로 늘인다
  const fluidW = (() => {
    const gg = extrude(shapeFrom(halfDisc(0.66, 0.2, 0.098)), 1, 0, 1);
    permuteXYZtoZXY(gg);
    const m = named(mesh(gg, matFluid), 'fluidW');
    m.castShadow = false;
    m.position.set(0, 0, 0);
    m.userData.noAO = true;
    setMM(m, { kind: 'flow' });
    brake.add(m);
    return m;
  })();

  // ───────────── 도는 통(drum 그룹: rotation.z = −θ) ─────────────
  const drum = named(new THREE.Group(), 'drum');
  brake.add(drum);
  drum.add(named(mesh(ringZ(0.95, 1.08, 0.02, 0.46, 360), matDrum), 'drumRim'));
  drum.add(named(mesh(ringZ(0.09, 0.2, 0.02, 0.56, 96), matHub), 'hub'));
  // 0단계: 닫힌 앞판 + 볼트 다섯 + 노란 표시
  const frontDisc = named(new THREE.Group(), 'frontDisc');
  drum.add(frontDisc);
  frontDisc.add(named(mesh(ringZ(0.2, 1.08, 0.46, 0.52, 360), matDrum), 'frontDiscPlate'));
  {
    const bolts: THREE.BufferGeometry[] = [];
    for (let k = 1; k < 5; k++) {
      const a = (90 + 72 * k) * DEG;
      bolts.push(cylGeo('z', 0.06, 0.52, 0.6, 0.42 * Math.cos(a), 0.42 * Math.sin(a), 20));
    }
    frontDisc.add(named(mesh(merge(bolts), matDark), 'frontBolts'));
    frontDisc.add(named(mesh(cylGeo('z', 0.06, 0.52, 0.6, 0, 0.42, 20), matMark), 'frontBoltYellow'));
    frontDisc.add(named(mesh(boxGeo(-0.05, 0.05, 0.75, 0.95, 0.52, 0.528), matMark), 'frontMark'));
  }
  // 1·2단계: 앞판에서 남은 살 셋(120° 간격, 끝이 둥글지 않은 막대) + 통 테 앞면의 잘린 면
  const cutSpokes = named(new THREE.Group(), 'cutSpokes');
  drum.add(cutSpokes);
  {
    const bodies: THREE.BufferGeometry[] = [];
    const sides: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const rot = (120 * k) * DEG; // 첫 살은 +y(90°) 쪽, 나머지는 120° 씩
      const b = boxGeo(-0.055, 0.055, 0.19, 1.06, 0.46, 0.52);
      b.rotateZ(rot);
      bodies.push(b);
      const s1 = boxGeo(0.055, 0.057, 0.19, 1.06, 0.46, 0.52);
      const s2 = boxGeo(-0.057, -0.055, 0.19, 1.06, 0.46, 0.52);
      s1.rotateZ(rot);
      s2.rotateZ(rot);
      sides.push(s1, s2);
    }
    cutSpokes.add(named(mesh(merge(bodies), matDrum), 'spokeBars'));
    cutSpokes.add(named(mesh(merge(sides), matCut), 'spokeSides'));
    cutSpokes.add(named(mesh(boxGeo(-0.05, 0.05, 0.97, 1.05, 0.52, 0.528), matMark), 'spokeMark'));
  }
  const drumCut = named(mesh(ringZ(0.955, 1.075, 0.458, 0.464, 360), matCut), 'drumCut');
  drumCut.castShadow = false;
  drum.add(drumCut);

  // ───────────── 두 마찰 조각(원점 = 받침 핀) ─────────────
  // 좌표는 닿은 자세의 오른쪽 조각에서 PR 을 뺀 값. 왼쪽은 x 를 −x 로 바꾸어 새로 만든다(음수 scale 을 쓰지 않음)
  const PRX = K.PR_X;
  const PRY = K.PR_Y;
  const CX = -PRX; // 통 중심(조각 로컬)
  const CY = -PRY;
  const mir = (pts: V2[], sx: number): V2[] => (sx > 0 ? pts : pts.map(([x, y]): V2 => [-x, y]).reverse());
  interface Shoe {
    grp: THREE.Group;
    lining: THREE.Mesh;
  }
  const buildShoe = (sx: number): Shoe => {
    const grp = named(new THREE.Group(), sx > 0 ? 'shoeR' : 'shoeL');
    grp.position.set(sx * PRX, PRY, 0);
    const side = sx > 0 ? 'R' : 'L';
    const lining = named(mesh(slab(mir(sectorPts(0.9, 0.95, -50, 50, 1, CX, CY), sx), 0.06, 0.34), sx > 0 ? matLinR : matLinL), `lining${side}`);
    const rim = named(mesh(slab(mir(sectorPts(0.86, 0.9, -50, 50, 1, CX, CY), sx), 0.06, 0.34), matShoe), `shoeRim${side}`);
    // 조각의 판: 안쪽 호 + 아래 받침 막대 + 위 이음 막대 + 받침 고리 + 위 끝의 둥근 부분 (모두 z 0.17~0.23)
    const rel = (pts: V2[]): V2[] => pts.map(([x, y]): V2 => [x - PRX, y - PRY]);
    const parts: THREE.BufferGeometry[] = [];
    parts.push(slab(mir(sectorPts(0.62, 0.865, -50, 50, 2.5, CX, CY), sx), 0.17, 0.23));
    parts.push(slab(mir(rel(barPts(0.13, -0.66, 0.5, -0.55, 0.055, 0.07)), sx), 0.17, 0.23));
    parts.push(slab(mir(rel(barPts(0.34, 0.66, 0.5, 0.55, 0.055, 0)), sx), 0.17, 0.23));
    {
      const s = shapeFrom(circlePts(0.075, 48));
      s.holes.push(pathFrom(circlePts(0.032, 32)));
      const rg = extrude(s, 0.06, 0, 1);
      rg.translate(0, 0, 0.2);
      parts.push(rg);
    }
    parts.push(slab(mir(circlePts(K.TOP_R, 48, K.TOP_X - PRX, K.TOP_Y - PRY), sx), 0.17, 0.23));
    const web = named(mesh(merge(parts), matShoe), `shoeWeb${side}`);
    const pin = named(mesh(cylGeo('z', 0.025, 0.23, 0.39, sx * 0.43, 1.04, 16), matSteel), `springPin${side}`);
    grp.add(lining, rim, web, pin);
    brake.add(grp);
    return { grp, lining };
  };
  const shoeR = buildShoe(1);
  const shoeL = buildShoe(-1);

  // ───────────── 되돌림 용수철: 두 조각의 핀(z 0.32)에 걸린 늘어난 용수철 ─────────────
  // 공용 coilSpring 의 끝 고리는 고리 면이 용수철 축에 수직이라 z 방향 핀이 고리의 살을 뚫으므로, 고리는 지우고 핀을 감싸는 고리를 단다
  const spring = coilSpring('returnSpring', 12, 0.06, 0.012, GREEN);
  {
    const end = spring.group.getObjectByName('returnSpringEnd');
    if (end) {
      spring.group.remove(end);
      (end as THREE.Mesh).geometry.dispose();
    }
  }
  brake.add(spring.group);
  const hookGeo = new THREE.TorusGeometry(0.04, 0.012, 8, 28);
  const hookMat = (spring.group.getObjectByName('returnSpring') as THREE.Mesh).material as THREE.Material;
  const hookR = named(mesh(hookGeo, hookMat), 'returnSpringEnd');
  const hookL = named(mesh(hookGeo, hookMat), 'returnSpringHookL');
  brake.add(hookR, hookL);

  // ───────────── 주 실린더·관·브레이크액 (세계 좌표) ─────────────
  const MX = -1.62;
  const MZ = -0.08;
  const masterG = named(new THREE.Group(), 'masterSet');
  g.add(masterG);
  const wallProfile: V2[] = [[0.05, 2.46], [0.19, 2.46], [0.19, 3.0], [0.15, 3.0], [0.15, 2.5], [0.05, 2.5], [0.05, 2.46]];
  const wallGeo = lathe(wallProfile, 48, Math.PI / 2, Math.PI);
  wallGeo.translate(MX, 0, MZ);
  const masterWall = named(mesh(wallGeo, matMaster), 'master');
  masterG.add(masterWall);
  {
    const cutL: V2[] = [[-0.1905, 2.46], [-0.05, 2.46], [-0.05, 2.5], [-0.149, 2.5], [-0.149, 3.0], [-0.1905, 3.0]];
    const cutR: V2[] = cutL.map(([x, y]): V2 => [-x, y]).reverse();
    const cg = merge([slab(cutL, -0.0825, -0.0765), slab(cutR, -0.0825, -0.0765)]);
    cg.translate(MX, 0, 0);
    const masterCut = named(mesh(cg, matCut), 'masterCut');
    masterCut.castShadow = false;
    masterG.add(masterCut);
  }
  masterG.add(named(mesh(boxGeo(-1.72, -1.52, 2.58, 2.9, -0.3, -0.26), matMaster), 'masterBoss'));
  // 주 피스톤 + 막대 + 발판(그룹의 y = 아랫면 높이 ym)
  const masterPush = named(new THREE.Group(), 'masterPush');
  masterG.add(masterPush);
  masterPush.add(named(mesh(merge([cylGeo('y', 0.148, 0, 0.12, MX, MZ, 40), cylGeo('y', 0.035, 0.12, 0.36, MX, MZ, 16)]), matSteel), 'masterPiston'));
  masterPush.add(named(mesh(boxGeo(-1.84, -1.4, 0.36, 0.4, -0.2, 0.06), matCyl), 'pedal'));
  // 주 실린더 안의 브레이크액(반쪽 원기둥, y 2.50 ~ ym). 높이 1 짜리를 scale.y 로
  const fluidM = (() => {
    const half: V2[] = [];
    for (let k = 0; k <= 36; k++) {
      const a = (Math.PI * k) / 36;
      half.push([0.148 * Math.cos(a), 0.148 * Math.sin(a)]);
    }
    const gg = extrude(shapeFrom(half), 1, 0, 1);
    gg.translate(0, 0, 0.5);
    gg.rotateX(-Math.PI / 2); // 세계 y = 압출 방향, 세계 z = −(단면 y)
    const m = named(mesh(gg, matFluid), 'fluidM');
    m.castShadow = false;
    m.position.set(MX, 2.5, MZ);
    m.userData.noAO = true;
    setMM(m, { kind: 'flow' });
    masterG.add(m);
    return m;
  })();
  // 관: (−1.62, 2.46, −0.08) → (−1.62, 2.342, −0.08) → (−1.62, 2.342, −0.21) → (0.42, 2.342, −0.21) → (0.42, 2.342, 0.072)
  const pipe = named(new THREE.Group(), 'pipe');
  masterG.add(pipe);
  {
    const P: [number, number, number][] = [[MX, 2.46, MZ], [MX, 2.342, MZ], [MX, 2.342, -0.21], [0.42, 2.342, -0.21], [0.42, 2.342, 0.072]];
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i]!;
      const b = P[i + 1]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const cg = new THREE.CylinderGeometry(0.06, 0.06, len, 20);
      // y 축 원기둥을 a → b 방향으로 눕힌다
      const dir = v3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir);
      const m = named(mesh(cg, matPipe), `pipeSeg${i}`);
      m.quaternion.copy(q);
      m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      pipe.add(m);
    }
    for (const i of [1, 2, 3]) {
      const p = P[i]!;
      const s = named(mesh(new THREE.SphereGeometry(0.06, 20, 12), matPipe), `pipeJoint${i}`);
      s.position.set(p[0], p[1], p[2]);
      pipe.add(s);
    }
  }
  // 브레이크액 점(관 안을 흐름): 길이 2.663 의 길을 따라 k = −11..16 번째 점
  const NDOT = K.DOT_K1 - K.DOT_K0 + 1;
  const dots = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.026, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xd98a00, depthTest: false, depthWrite: false }),
    NDOT
  );
  dots.name = 'fluidDots';
  dots.frustumCulled = false;
  dots.castShadow = false;
  dots.renderOrder = 7;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  masterG.add(dots);
  const dotM = new THREE.Matrix4();
  const dotQ = new THREE.Quaternion();
  const dotP = v3(0, 0, 0);
  const dotS = v3(1, 1, 1);
  const dotPos: [number, number, number] = [0, 0, 0];

  // ───────────── 화살표 ─────────────
  const mkArrow = (parent: THREE.Object3D, color: number, name: string): { grp: THREE.Group; set: (len: number) => void } => {
    const a = makeArrow(color, name);
    parent.add(a.grp);
    return a;
  };
  const footArrow = mkArrow(g, PURPLE, 'footArrow');
  footArrow.grp.rotation.z = -Math.PI / 2; // −y
  footArrow.set(0.34);
  const turnArrow = mkArrow(brake, GREEN, 'turnArrow');
  turnArrow.grp.position.set(-0.25, 1.02, 0.6);
  turnArrow.set(0.5);
  const engineArrow = mkArrow(brake, SKY, 'engineArrow');
  engineArrow.grp.position.set(0, 0.19, 0.6);
  engineArrow.set(0.42);
  const dragDrumR = mkArrow(brake, RED, 'dragOnDrumR');
  dragDrumR.grp.position.set(1.0, -0.25, 0.6);
  dragDrumR.grp.rotation.z = Math.PI / 2; // +y
  const dragDrumL = mkArrow(brake, RED, 'dragOnDrumL');
  dragDrumL.grp.position.set(-1.0, 0.1, 0.6);
  dragDrumL.grp.rotation.z = -Math.PI / 2; // −y
  const dragShoeR = mkArrow(brake, RED, 'dragOnShoeR');
  dragShoeR.grp.position.set(0.92, 0.2, 0.6);
  dragShoeR.grp.rotation.z = -Math.PI / 2; // −y
  const dragShoeL = mkArrow(brake, RED, 'dragOnShoeL');
  dragShoeL.grp.position.set(-0.92, -0.1, 0.6);
  dragShoeL.grp.rotation.z = Math.PI / 2; // +y
  const pushR = mkArrow(brake, YELLOW, 'pistonPushR');
  pushR.set(0.24);
  const pushL = mkArrow(brake, YELLOW, 'pistonPushL');
  pushL.grp.rotation.z = Math.PI; // −x
  pushL.set(0.24);

  // ───────────── 지시선이 닿는 자리(눈에 보이는 그 부품의 면 위의 보이지 않는 작은 삼각형) ─────────────
  // 통은 제자리에서 돌고 앞판·살이 바뀌므로, 어느 때나 같은 모양인 앞판 앞면(0단계)·통 테 앞면의 잘린 면(1단계, 살이 닿지 않는 r 1.068) 위의 한 점을 정지한 자리에 둔다
  tip(brake, 'tipDrum0', 0, -1.05, 0.5205);
  tip(brake, 'tipDrum1', 1.068 * Math.cos(225 * DEG), 1.068 * Math.sin(225 * DEG), 0.4645);
  // 고정 판 앞면: 멈춘 자리의 살(세계 각 69°·189°·309°)과 용수철·허브·조각의 판에 가려지지 않는 점(반지름이 클수록 살이 덮는 몫이 적다)
  // 위쪽의 「뒤쪽 마찰 조각」 지시선과 가로지르지 않게, 이름표(아래쪽)와 같은 쪽인 215° 에 둔다
  tip(backPlate, 'tipPlate', 0.52 * Math.cos(215 * DEG), 0.52 * Math.sin(215 * DEG), -0.0598);
  // 관(가로 부분)의 앞면: 앞판에 가려지지 않는 왼쪽 부분
  tip(pipe, 'tipPipe', MX + 0.44, 2.342, -0.21 + 0.0601);
  // 용수철 오른쪽 고리 앞쪽(위·오른쪽 가장자리의 꼭대기)
  tip(hookR, 'tipSpringEnd', 0.02, 0.0346, 0.0121);
  tip(cylBody, 'tipCyl', 0, 0.78, 0.2035);
  // 주 실린더 왼쪽 벽의 잘린 면(살구색, 세계 x = MX − 0.17)
  tip(masterG.getObjectByName('masterCut')!, 'tipMaster', MX - 0.17, 2.62, -0.0763);
  // 앞면(z 0.34) 위 마찰재 점: 오른쪽은 조각 로컬(오른쪽꼴), 왼쪽은 x 부호를 바꾼다. 각 a 는 오른쪽꼴의 각
  const liningTip = (sh: Shoe, sx: number, name: string, aDeg: number): void => {
    const a = aDeg * DEG;
    tip(sh.lining, name, sx * (0.925 * Math.cos(a) + CX), 0.925 * Math.sin(a) + CY, 0.3402);
  };
  // 1단계: 멈춘 자리의 살(세계 각 189°·309°)이 덮지 않는 자리(왼쪽 165° = 오른쪽꼴 +15°, 오른쪽 −38°)
  liningTip(shoeL, -1, 'tipLiningL1', 15);
  liningTip(shoeR, 1, 'tipLiningR1', -38);
  liningTip(shoeL, -1, 'tipLiningL2', 33);
  liningTip(shoeR, 1, 'tipLiningR2', 34);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const D = K.newDrive();
  // ── 조작(페달): 자동 움직임은 시각만의 식 그대로, 조작 중에는 페달 값과 흐른 시간으로 통의 ω·θ 를 이어 간다 ──
  let manual = false;
  const M: K.Manual = { ped: 0, omega: K.OMEGA0, theta: 0 };
  // 화면에 지금 쓰이는 값(자동이든 조작이든) — 화살표 길이 배율·엔진 화살표
  let footK = 1;
  let engineOn = false;
  // 조작 → 자동으로 돌아갈 때 0.4 초 동안 조작 때의 값에서 자동 값으로 부드럽게 잇는다
  const BLEND_T = 0.4;
  let blend = 1;
  const SNAP = { beta: 0, omega: 0, f: 0, heat: 0, footK: 1, pressing: false, engine: false, thetaOff: 0 };
  const wrapPi = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    show: () => boolean;
    place?: (w: THREE.Group) => void;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, x: number, y: number, z: number, show: () => boolean = () => true, place?: (w: THREE.Group) => void): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.setScalar(k);
    w.position.set(x, y, z);
    tagRoot.add(w);
    labs.push({ w, stage: st, show, place });
  };
  const pressing = (): boolean => D.pressing;
  const turning = (): boolean => D.omega > 0.05;
  // 마찰력 이름표는 앞쪽 화살표(길이 0.54f)가 보일 때(0.10 이상)만
  const dragging = (): boolean => 0.54 * D.f >= 0.1;
  const strong = (): boolean => D.f > 0.3;

  // 0단계
  addLab(0, '도는 통', 0.65, 'tipDrum0', 0.42, 0.28, 0.75);
  addLab(0, '주 실린더', 0.65, 'tipMaster', -1.62, 1.98, 0.1);
  addLab(0, '브레이크액 관', 0.6, 'tipPipe', -0.62, 2.72, 0);
  addLab(0, '발로 누르는 힘', 0.65, null, -1.0, 3.15, 0.1, pressing, (w) => {
    w.position.y = K.masterY(D.beta) + 0.33;
  });
  addLab(0, '바퀴가 도는 방향', 0.6, null, 0.42, 3.13, 0.5, turning);
  // 1단계
  addLab(1, '고정 판', 0.55, 'tipPlate', -1.35, 0.88, 0.4);
  addLab(1, '발로 누르는 힘', 0.55, null, -1.0, 3.12, 0.1, pressing, (w) => {
    w.position.y = K.masterY(D.beta) + 0.3;
  });
  addLab(1, '도는 통', 0.55, 'tipDrum1', -0.85, 0.42, 0.6);
  addLab(1, '주 실린더', 0.55, 'tipMaster', -1.62, 1.98, 0.1);
  addLab(1, '뒤쪽 마찰 조각', 0.55, 'tipLiningL1', -1.35, 1.35, 0.5);
  addLab(1, '앞쪽 마찰 조각', 0.55, 'tipLiningR1', 1.55, 0.32, 0.6);
  addLab(1, '바퀴 실린더', 0.55, 'tipCyl', 0.42, 3.06, 0.4);
  addLab(1, '되돌림 용수철', 0.55, 'tipSpringEnd', 1.55, 2.8, 0.5);
  addLab(1, '통이 받는 마찰력', 0.55, null, 1.62, 2.02, 0.8, dragging);
  // 2단계
  addLab(2, '뒤쪽 마찰 조각', 0.5, 'tipLiningL2', -0.98, 2.5, 0.5);
  addLab(2, '앞쪽 마찰 조각', 0.5, 'tipLiningR2', 1.82, 2.5, 0.5);
  addLab(2, '덜 세게 눌림', 0.5, null, -1.0, 1.1, 0.6, strong);
  addLab(2, '더 세게 눌림', 0.5, null, 1.9, 1.12, 0.6, strong);
  addLab(2, '피스톤이 미는 힘', 0.48, null, 0.42, 2.68, 0.6, pressing);
  addLab(2, '조각의 받침', 0.5, 'pinR', 0.42, 0.4, 0.65);
  addLab(2, '바퀴가 도는 방향', 0.48, null, 0.42, 2.96, 0.6, turning);
  addLab(2, '조각이 받는 마찰력', 0.5, null, 2.0, 1.55, 0.8, dragging);

  // ───────────── 그리기 ─────────────
  const place = (a: { grp: THREE.Group }, on: boolean): void => {
    a.grp.visible = on;
  };

  const apply = (): void => {
    K.drive(tm, D);
    if (manual) {
      // 조작: 조각의 벌어진 정도·누르는 세기는 페달에서, 통의 빠르기·각은 M 에서(자동 움직임과 같은 식의 부품이 움직인다)
      D.g = K.pedalG(M.ped);
      D.beta = 5 * DEG * D.g;
      D.f = K.pedalF(M.ped);
      D.omega = M.omega;
      D.theta = M.theta;
      D.heat = (D.f * M.omega) / K.OMEGA0;
      D.pressing = M.ped >= 2;
      footK = K.pedalArrowK(M.ped);
      engineOn = D.f === 0 && M.omega < K.OMEGA0 - 1e-6;
    } else {
      footK = 1;
      engineOn = D.c >= 8.6 && D.c < 11.4;
      // 통의 각은 조작을 끝낸 자리에서 그대로 이어 가고(빠르기는 자동 식 그대로), 한 바퀴 안의 위치만 처음과 다를 수 있다
      D.theta += SNAP.thetaOff;
      if (blend < 1) {
        const s = K.S(blend);
        const mix = (a: number, b: number): number => a + (b - a) * s;
        D.beta = mix(SNAP.beta, D.beta);
        D.g = D.beta / (5 * DEG);
        D.omega = mix(SNAP.omega, D.omega);
        D.f = mix(SNAP.f, D.f);
        D.heat = mix(SNAP.heat, D.heat);
        footK = mix(SNAP.footK, 1);
        if (s < 0.5) {
          D.pressing = SNAP.pressing;
          engineOn = SNAP.engine;
        }
      }
    }
    const beta = D.beta;
    const s0 = stage === 0;
    const sIn = stage !== 0;
    const s1 = stage === 1;
    const s2 = stage === 2;

    drum.rotation.z = -D.theta;
    shoeR.grp.rotation.z = beta;
    shoeL.grp.rotation.z = -beta;
    matLinR.color.copy(linR0).lerp(linHot, 0.9 * D.heat);
    if (D.heat < 0.35) matLinL.color.copy(linL0).lerp(linMid, D.heat / 0.35);
    else matLinL.color.copy(linMid).lerp(linHot, (D.heat - 0.35) / 0.65);
    matLinR.emissiveIntensity = 0.5 * D.heat;
    matLinL.emissiveIntensity = 0.5 * Math.max(0, (D.heat - 0.35) / 0.65);

    // 피스톤·브레이크액·용수철은 β 의 식으로(풀린 정도 g 에 바로 비례시키지 않는다)
    const xf = K.pistonFace(beta);
    pistonR.position.x = xf - K.PISTON_LEN / 2;
    pistonL.position.x = -(xf - K.PISTON_LEN / 2);
    fluidW.scale.x = 2 * (xf - K.PISTON_LEN);
    const sp = K.springPinAt(beta);
    spring.group.position.set(-sp.xa, sp.ya, 0.32);
    spring.set(2 * sp.xa);
    hookR.position.set(sp.xa, sp.ya, 0.32);
    hookL.position.set(-sp.xa, sp.ya, 0.32);

    const ym = K.masterY(beta);
    masterPush.position.y = ym;
    fluidM.scale.y = ym - 2.5;
    const shift = K.dotShift(beta);
    for (let i = 0; i < NDOT; i++) {
      const d = K.DOT_GAP * (K.DOT_K0 + i) + shift;
      const sc = K.dotScale(d);
      if (sc <= 0) {
        dotS.set(0, 0, 0);
        dotP.set(0, 0, 0);
      } else {
        K.pathAt(d, dotPos);
        dotP.set(dotPos[0], dotPos[1], dotPos[2]);
        // 겉모습에서는 통 앞면에 가려질 점을 숨긴다(점은 깊이 검사 없이 그린다)
        const behind = s0 && Math.hypot(dotPos[0] - 0.42, dotPos[1] - 1.55) < 1.64;
        dotS.setScalar(behind ? 0 : sc);
      }
      dotM.compose(dotP, dotQ, dotS);
      dots.setMatrixAt(i, dotM);
    }
    dots.instanceMatrix.needsUpdate = true;

    // 단계별 보이기
    frontDisc.visible = s0;
    cutSpokes.visible = sIn;
    drumCut.visible = sIn;
    masterG.visible = !s2;

    // 화살표
    place(footArrow, !s2 && D.pressing);
    footArrow.grp.position.set(-1.72, ym + 0.38, 0.1);
    place(turnArrow, D.omega > 0.05);
    place(engineArrow, engineOn);
    footArrow.set(0.34 * footK);
    // 1단계: 통이 받는 마찰력(앞쪽은 +y, 뒤쪽은 −y). 길이 0.54f / 0.18f, 0.10 보다 짧으면 숨김
    const lenFront = 0.54 * D.f;
    const lenRear = 0.18 * D.f;
    const dragOn = D.f > 0.05;
    place(dragDrumR, s1 && dragOn && lenFront >= 0.1);
    place(dragDrumL, s1 && dragOn && lenRear >= 0.1);
    dragDrumR.set(lenFront);
    dragDrumL.set(lenRear);
    // 2단계: 조각이 받는 마찰력(앞쪽은 −y, 뒤쪽은 +y)
    place(dragShoeR, s2 && dragOn && lenFront >= 0.1);
    place(dragShoeL, s2 && dragOn && lenRear >= 0.1);
    dragShoeR.set(lenFront);
    dragShoeL.set(lenRear);
    // 2단계: 피스톤이 미는 힘
    place(pushR, s2 && D.pressing);
    place(pushL, s2 && D.pressing);
    pushR.set(0.24 * footK);
    pushL.set(0.24 * footK);
    pushR.grp.position.set(xf, 0.66, 0.4);
    pushL.grp.position.set(-xf, 0.66, 0.4);

    for (const l of labs) {
      l.w.visible = l.stage === stage && l.show();
      if (l.w.visible && l.place) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const r = D.omega / K.OMEGA0;
    if (manual) {
      out.push({ label: '페달을 밟은 정도', value: `${Math.round(M.ped)}%` });
      out.push({ label: '하는 일', value: K.doingManual(M) });
      out.push({
        label: '조각',
        value: D.f > 0 ? `통에 닿아 누르는 세기 ${Math.round(100 * D.f)}%` : D.beta > 1e-9 ? `통에서 떨어져 있음(${(D.beta / DEG).toFixed(1)}도 풀림)` : '통에 막 닿음'
      });
    } else out.push({ label: '하는 일', value: K.doing(D.c) });
    out.push({ label: '통의 빠르기', value: `${Math.round(100 * r)}%` });
    out.push({ label: '움직임의 에너지', value: `${Math.round(100 * r * r)}%` });
    if (!manual && D.c >= 2.5 && D.c < 8.6) out.push({ label: '열로 바뀐 에너지', value: `${Math.round(100 - 100 * r * r)}%` });
    out.push({
      label: '원리',
      value:
        stage === 2
          ? '통은 앞쪽 조각을 아래로 끌어요. 이 힘은 아래 받침을 축으로 앞쪽 조각을 더 벌려요. 뒤쪽 조각에서는 오므리는 쪽으로 작용해요. 차가 뒤로 가면 두 쪽이 바뀌어요.'
          : '브레이크액의 압력이 두 피스톤을 밀어 조각을 벌려요. 마찰력은 통이 도는 방향의 반대쪽이고, 움직임의 에너지를 열로 바꿔요. 발을 떼면 용수철이 조각을 되돌려요.'
    });
    out.push({ label: '메모', value: '조각과 통 사이의 틈을 크게 그렸어요. 통의 앞판과 두 실린더의 앞쪽을 잘라 보여 줘요. 통 뒤의 브레이크액 점은 비쳐 보이게 했어요.' });
    out.push({ label: '메모', value: '화살표는 어느 쪽이 더 큰지만 보여 줘요. 실제 힘의 차이는 제품마다 달라요. 조각의 빛은 지금 열로 바뀌는 빠르기예요.' });
    out.push({ label: '메모', value: '평평한 길의 그림이에요. 멈춘 뒤에는 엔진이 다시 돌려 다음 장면을 시작해요. 틈 조절 장치와 손 브레이크는 뺐어요. 두 조각이 모두 끌려 들어가는 제품도 있어요.' });
    if (manual) {
      out.push({
        label: '조작',
        value: '페달을 60%쯤 밟으면 조각이 통에 닿아요. 닿은 뒤에는 더 세게 밟을수록 더 세게 눌러 통이 빨리 느려져요. 발을 떼면 용수철이 조각을 되돌리고, 엔진이 바퀴를 다시 돌려 처음 빠르기로 돌아가요(평평한 길의 그림이에요).'
      });
    }
    return out;
  };

  const views = [
    { pos: [1.3, 2.1, 5.4] as [number, number, number], target: [-0.12, 1.66, 0] as [number, number, number] },
    { pos: [0, 1.8, 5.3] as [number, number, number], target: [-0.12, 1.64, 0] as [number, number, number] },
    { pos: [0.42, 1.65, 4.85] as [number, number, number], target: [0.42, 1.6, 0.2] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '발로 누르면 통이 점점 느려져 멈춰요. 노란 표시로 통이 도는 빠르기를 비교하세요.', view: views[0]! },
      { id: 'inside', label: '속 보기', hint: '브레이크액이 두 피스톤을 밀어 조각을 벌려요. 통이 받는 빨간 마찰력은 회전을 막아요.', view: views[1]! },
      { id: 'drag', label: '더 세게 눌리는 쪽', hint: '통은 두 조각을 빨간 화살표 쪽으로 끌어요. 앞쪽 조각만 통에 더 세게 눌려요.', view: views[2]! }
    ],
    setStage,
    notes,
    controls: [{ id: 'pedal', label: '페달 밟은 정도', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '떼기', values: { pedal: 0 } },
      { label: '살짝', values: { pedal: 70 } },
      { label: '보통', values: { pedal: 85 } },
      { label: '끝까지', values: { pedal: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pedal' || !Number.isFinite(v)) return;
      if (!manual) {
        // 지금 화면의 통(자동 움직임 또는 잇는 중의 값)에서 이어 간다
        M.omega = D.omega;
        M.theta = D.theta % (2 * Math.PI);
        manual = true;
        blend = 1;
      }
      M.ped = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      SNAP.beta = D.beta;
      SNAP.omega = D.omega;
      SNAP.f = D.f;
      SNAP.heat = D.heat;
      SNAP.footK = footK;
      SNAP.pressing = D.pressing;
      SNAP.engine = engineOn;
      manual = false;
      blend = 0;
      K.drive(tm, D);
      SNAP.thetaOff = wrapPi(M.theta - D.theta);
      apply();
    },
    isManual: () => manual,
    update(dt: number, speed: number): void {
      const d = dt * speed;
      tm += d;
      if (manual) K.stepManual(M, d);
      else if (blend < 1 && d > 0) {
        // 잇는 동안 통의 빠르기가 조작 때의 값에서 자동 값으로 부드럽게 바뀌도록 각의 어긋남을 그만큼 더한다
        const cc = ((tm % K.PERIOD) + K.PERIOD) % K.PERIOD;
        SNAP.thetaOff = wrapPi(SNAP.thetaOff + (1 - K.S(blend)) * (SNAP.omega - K.omegaOf(cc)) * d);
        blend = Math.min(1, blend + d / BLEND_T);
      }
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
