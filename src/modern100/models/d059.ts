// 059 세 팔 거미 로봇 — 위에 고정한 세 모터가 윗팔 셋을 돌려 아래 판의 자리를 정하고, 방향이 다른 평행사변형 세 쌍(나란한 아랫팔 여섯)이 함께 판의 회전을 막는다.
// 설계표 docs/modern100-sheets/059.md · 식은 kit/k059.ts(역계산은 닫힌 식 ψ − acos). 어떤 제품의 치수도 아닌 설명 모형이다.
// 그룹: 팔 i 그룹 armG{i}(rotation.y = −a) → 모터 틀 motorG{i}(모터 축 (RF, Ys, 0)) → 윗팔 upperArm{i}(rotation.z = −θ).
// 아랫팔 막대는 세계 좌표의 J + s·d·w 에서 시작하는 위치·방향(행렬 기저 v, n×v, n)만으로 놓는다(크기 배율 없음). 아래 판은 회전 0.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, tag } from '../../mm507/kit';
import { paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k059';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

const ARM_COL = [0x2f7fd8, 0xf08c1e, 0x2fae5a];
const ARM_DARK = [0x2266b6, 0xc35f17, 0x258f50];
const ARM_LIGHT = [0x8fc3f5, 0xffc27b, 0x8cd5a5];

/** 공 관절의 공 둘과 가로 막대의 가운데(steel): 중심은 z ±0.12, 막대 r 0.020 은 z ±0.18 */
function crossBarSteel(): THREE.BufferGeometry {
  const b1 = new THREE.SphereGeometry(0.043, 24, 16).translate(0, 0, 0.12);
  const b2 = new THREE.SphereGeometry(0.043, 24, 16).translate(0, 0, -0.12);
  return merge([cylGeo('z', 0.02, -0.18, 0.18, 0, 0, 16), b1, b2]);
}
/** 가로 막대의 바깥 끝 0.03 (자기 팔 색의 짙은 색) */
function crossBarEnds(): THREE.BufferGeometry {
  return merge([cylGeo('z', 0.02, 0.18, 0.21, 0, 0, 16), cylGeo('z', 0.02, -0.21, -0.18, 0, 0, 16)]);
}

/** 아랫팔 막대 하나: 축 r 0.016 (x 0.06~1.54)과 양 끝(x 0, 1.60)의 관절 고리 — 고리의 로컬 z 가 막대와 수직인 n */
function rodGeo(): THREE.BufferGeometry {
  const rIn = (y: number): number => Math.sqrt(0.043 * 0.043 - y * y);
  const prof: V2[] = [
    [rIn(0.02), -0.02],
    [0.062, -0.02],
    [0.062, 0.02],
    [rIn(0.02), 0.02]
  ];
  for (let i = 1; i <= 8; i++) {
    const y = 0.02 - (0.04 * i) / 8;
    prof.push([rIn(y), y]);
  }
  const ring = (): THREE.BufferGeometry => lathe(prof, 40).rotateX(Math.PI / 2); // 축 y → z
  return merge([cylGeo('x', 0.016, 0.06, 1.54, 0, 0, 14), ring(), ring().translate(K.L2, 0, 0)]);
}

/** 속이 빈 흡착 컵(닫힌 단면, 바깥벽에서 y 가 늘어나는 차례) */
function cupGeo(): THREE.BufferGeometry {
  const prof: V2[] = [
    [0.02, -0.1],
    [0.01, -0.1],
    [0.01, -0.12],
    [0.037, -0.145],
    [0.065, -0.18],
    [0.075, -0.18],
    [0.045, -0.13],
    [0.02, -0.1]
  ];
  return lathe(prof, 40);
}

export default function buildD059(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.0, 3.8));

  // ───────────── 재질 ─────────────
  const matPlate = paint(0x6f8798);
  const matFrame = paint(0x536a7b);
  const matMotor = paint(0x284f74);
  const matFaceA = paint(0x3f78a8);
  const matFaceB = paint(0x1d3a56);
  const matArm = ARM_COL.map((c) => paint(c));
  const matDark = ARM_DARK.map((c) => paint(c));
  const matLight = ARM_LIGHT.map((c) => paint(c));
  const matSteel = steel();
  const matMoving = paint(0xf2c230);
  const matCup = paint(0x42525e);
  const matPed = paint(0x8eabc0);
  const matCookie = paint(0xb97842);
  const matDots = paint(0x4a2d16);

  // ═════════════ 고정된 부품 ═════════════
  // 틀은 따로 떼어 만든 부품(상자가 로봇 안쪽까지 덮지 않게)
  const fixedPlate = named(mesh(lathe(tubeProfile(0.6, 0.73, 2.92, 2.98, 0), 96), matPlate), 'fixedPlate');
  g.add(fixedPlate);
  g.add(named(mesh(boxGeo(-1.46, -1.34, 0.18, 2.98, -1.51, -1.39), matFrame), 'framePillarL'));
  g.add(named(mesh(boxGeo(1.34, 1.46, 0.18, 2.98, -1.51, -1.39), matFrame), 'framePillarR'));
  g.add(named(mesh(boxGeo(-1.46, 1.46, 2.98, 3.06, -1.51, -1.39), matFrame), 'frameCross'));
  g.add(named(mesh(boxGeo(-0.68, -0.6, 2.98, 3.06, -1.39, 0.34), matFrame), 'frameBeamL'));
  g.add(named(mesh(boxGeo(0.6, 0.68, 2.98, 3.06, -1.39, 0.34), matFrame), 'frameBeamR'));

  // 팔마다: 그룹(rotation.y = −a) → 모터 틀 → 윗팔
  const armG: THREE.Group[] = [];
  const motorG: THREE.Group[] = [];
  const upperArm: THREE.Group[] = [];
  const upperMesh: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ag = named(new THREE.Group(), `armG${i}`);
    ag.rotation.y = -K.AA[i]!;
    g.add(ag);
    armG.push(ag);
    const mg = named(new THREE.Group(), `motorG${i}`);
    mg.position.set(K.RF, K.YS, 0);
    ag.add(mg);
    motorG.push(mg);
    mg.add(named(mesh(merge([cylGeo('z', 0.12, 0.07, 0.36, 0, 0, 40), boxGeo(-0.06, 0.16, 0.05, 0.2, 0.12, 0.3)]), matMotor), `motor${i}`));
    mg.add(named(mesh(cylGeo('z', 0.085, 0.36, 0.364, 0, 0, 40), matFaceA), `motorFaceA${i}`));
    mg.add(named(mesh(cylGeo('z', 0.05, 0.364, 0.368, 0, 0, 40), matFaceB), `motorFaceB${i}`));
    {
      // 반대쪽 축 받침(r 0.033 구멍)
      const sh = shapeFrom([
        [-0.06, -0.06],
        [0.16, -0.06],
        [0.16, 0.2],
        [-0.06, 0.2]
      ]);
      sh.holes.push(circlePath(0, 0, 0.033));
      const sg = extrude(sh, 0.04, 0, 32);
      sg.translate(0, 0, -0.1); // z −0.12 ~ −0.08
      mg.add(named(mesh(sg, matPlate), `shaftSupport${i}`));
    }
    // 윗팔: 폭 0.045, 길이 L1, z ±0.05. 팔꿈치 구멍 r 0.020, 축 원통 r 0.08(z ±0.06), 모터 축 r 0.030(z −0.12~0.07)
    const ua = named(new THREE.Group(), `upperArm${i}`);
    mg.add(ua);
    upperArm.push(ua);
    {
      const st = stadiumShape(0, 0, K.L1, 0, 0.045);
      st.holes.push(circlePath(K.L1, 0, 0.02));
      const ug = merge([extrude(st, 0.1, 0, 24), cylGeo('z', 0.08, -0.06, 0.06, 0, 0, 32), cylGeo('z', 0.03, -0.12, 0.07, 0, 0, 20)]);
      const um = named(mesh(ug, matArm[i]!), `upperArmMesh${i}`);
      ua.add(um);
      upperMesh.push(um);
    }
    // 팔꿈치의 가로 막대와 공 관절(윗팔 로컬 (L1, 0))
    const eb = named(new THREE.Group(), `elbowG${i}`);
    eb.position.set(K.L1, 0, 0);
    ua.add(eb);
    eb.add(named(mesh(crossBarSteel(), matSteel), `elbowBar${i}`));
    eb.add(named(mesh(crossBarEnds(), matDark[i]!), `elbowEnd${i}`));
  }

  // ═════════════ 움직이는 아래 판과 흡착 컵 ═════════════
  const plate = named(new THREE.Group(), 'movingPlate');
  g.add(plate);
  {
    const parts: THREE.BufferGeometry[] = [cylGeo('y', 0.13, -0.02, 0.02, 0, 0, 48)];
    for (let i = 0; i < 3; i++) {
      // 다리: x 0.10~0.17 의 판(끝의 둥근 마디가 그 뒤를 덮음), x 0.20 의 마디(r 0.036, z ±0.05, 가로 막대가 지나는 구멍 r 0.020)
      const ring = new THREE.Shape();
      ring.absarc(K.RE, 0, 0.036, 0, Math.PI * 2, false);
      ring.holes.push(circlePath(K.RE, 0, 0.02));
      const rg = extrude(ring, 0.1, 0, 32); // 축 z, z ±0.05
      const leg = merge([boxGeo(0.1, 0.17, -0.02, 0.02, -0.04, 0.04), rg]);
      leg.rotateY(-K.AA[i]!);
      parts.push(leg);
    }
    plate.add(named(mesh(merge(parts), matMoving), 'movingPlateBody'));
    for (let i = 0; i < 3; i++) {
      const bs = crossBarSteel();
      bs.translate(K.RE, 0, 0).rotateY(-K.AA[i]!);
      plate.add(named(mesh(bs, matSteel), `plateBar${i}`));
      const be = crossBarEnds();
      be.translate(K.RE, 0, 0).rotateY(-K.AA[i]!);
      plate.add(named(mesh(be, matDark[i]!), `plateEnd${i}`));
    }
    plate.add(named(mesh(merge([cylGeo('y', 0.02, -0.1, -0.02, 0, 0, 20), cupGeo()]), matCup), 'suctionCup'));
  }

  // ═════════════ 아랫팔 여섯 ═════════════
  const rods: THREE.Mesh[] = [];
  const rodGeos = [rodGeo(), rodGeo(), rodGeo()];
  for (let r = 0; r < 6; r++) {
    const i = r >> 1;
    const m = named(mesh(rodGeos[i]!, matLight[i]!), `lowerRod${r}`);
    g.add(m);
    rods.push(m);
  }

  // ═════════════ 0단계의 받침과 과자 ═════════════
  const stage0Parts: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) {
    const pg = merge([cylGeo('y', 0.06, 0.18, 0.68, 0, 0, 24), boxGeo(-0.2, 0.2, 0.68, K.PED_TOP, -0.2, 0.2)]);
    pg.translate(sx * K.X_END, 0, 0);
    const pm = named(mesh(pg, matPed), sx < 0 ? 'pedestalL' : 'pedestalR');
    g.add(pm);
    stage0Parts.push(pm);
  }
  const cookie = named(new THREE.Group(), 'cookie');
  g.add(cookie);
  stage0Parts.push(cookie);
  {
    // 몸통은 윗면 −0.003 까지, 윗면 층(0.003)에 점 구멍 다섯, 구멍 속에 어두운 점(윗면 −0.002 의 높이)
    const top = K.COOKIE_H;
    const body = cylGeo('y', K.COOKIE_R, 0, top - 0.003, 0, 0, 48);
    const sh = new THREE.Shape();
    sh.absarc(0, 0, K.COOKIE_R, 0, Math.PI * 2, false);
    const dotsAt: [number, number][] = [
      [0, 0],
      [0.06, 0.05],
      [-0.06, 0.05],
      [0.055, -0.06],
      [-0.055, -0.06]
    ];
    for (const [dx, dz] of dotsAt) sh.holes.push(circlePath(dx, dz, 0.017));
    const layer = extrude(sh, 0.003, 0, 24);
    layer.rotateX(-Math.PI / 2);
    layer.translate(0, top - 0.0015, 0);
    cookie.add(named(mesh(merge([body, layer]), matCookie), 'cookieBody'));
    const dg: THREE.BufferGeometry[] = [];
    for (const [dx, dz] of dotsAt) dg.push(cylGeo('y', 0.017, top - 0.0035, top - 0.002, dx, dz, 16));
    const dm = named(mesh(merge(dg), matDots), 'cookieDots');
    dm.castShadow = false;
    cookie.add(dm);
  }

  // ───────────── 지시선이 닿는 자리(보이지 않는 작은 삼각형) ─────────────
  tip(fixedPlate, 'tipFixed', 0.15, 2.95, 0.7155);
  tip(motorG[1]!, 'tipMotorFace', 0, 0, 0.368);
  tip(motorG[1]!, 'tipMotorSide', 0.11, -0.05, 0.2);
  tip(upperArm[1]!, 'tipUpper1', 0.5, 0, 0.051);
  tip(upperArm[0]!, 'tipUpper0', 0.66, -0.046, 0);
  tip(upperArm[2]!, 'tipUpper2', 0.5, 0, -0.051);
  tip(rods[3]!, 'tipRod3', 0.95, 0, 0.0165);
  tip(rods[4]!, 'tipRing4', 0.05, 0, -0.0205);
  tip(plate, 'tipPlate0', 0, 0, 0.1305);
  tip(plate, 'tipPlate2', 0, 0.0205, 0);
  tip(plate, 'tipCup', -0.018, -0.14, 0.048);
  tip(cookie, 'tipCookie', 0, 0.035, 0.1305);
  tip(upperArm[0]!, 'tipElbow0', K.L1, 0.0205, -0.19);
  tip(upperArm[1]!, 'tipElbow1', K.L1, 0.0205, -0.19);
  tip(upperArm[2]!, 'tipElbow2', K.L1, 0.0205, 0.19);

  // ═════════════ 상태 ═════════════
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { side: 0, height: 50, depth: 0 };
  const ctl = { side: CTL0.side, height: CTL0.height, depth: CTL0.depth };
  /** 지금 판에 쓰는 조작 값(자동으로 돌아가는 동안에는 마지막 조작 값을 붙들어 두고 섞임만 줄인다) */
  const cur = { side: CTL0.side, height: CTL0.height, depth: CTL0.depth };
  const mv = K.newMove0();
  const pose = K.newPose();
  const pp = { x: 0, y: 1.22, z: 0 };
  const pm = { x: 0, y: 1.22, z: 0 };
  /** 조작과 자동 사이를 0.4초에 걸쳐 잇는 섞임(0 = 자동, 1 = 조작). 벽시계로 세어 정지 중에도 이어진다 */
  const TRANS = 0.4;
  let bl = 0;
  let blLast = 0;
  let everUpdated = false;
  let raf = 0;
  const nowMs = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  /** 섞임을 한 걸음 옮기고, 더 옮길 것이 남았으면 true */
  const stepBlend = (): boolean => {
    const t = nowMs();
    const d = Math.min(Math.max((t - blLast) / 1000, 0), 0.1) / TRANS;
    blLast = t;
    const bt = manual ? 1 : 0;
    bl = bl < bt ? Math.min(bt, bl + d) : Math.max(bt, bl - d);
    if (!manual && bl === 0) {
      cur.side = ctl.side;
      cur.height = ctl.height;
      cur.depth = ctl.depth;
    }
    return bl !== bt;
  };
  const drive = (): void => {
    if (raf !== 0 || typeof requestAnimationFrame !== 'function') return;
    const f = (): void => {
      raf = 0;
      const more = stepBlend();
      apply();
      if (more) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
  };

  const views = [
    { pos: [0.95, 1.95, 4.6] as [number, number, number], target: [0.06, 1.62, -0.15] as [number, number, number] },
    { pos: [0.85, 2.2, 3.95] as [number, number, number], target: [0.04, 1.94, -0.1] as [number, number, number] },
    { pos: [0, 6.3, 0.7] as [number, number, number], target: [0, 2.0, -0.08] as [number, number, number] }
  ];

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string, place: (w: THREE.Group) => void): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target));
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place });
  };
  const vW = new THREE.Vector3();
  /** 부품 obj 의 로컬 점 + 세계 방향의 차이 → g 안의 자리 */
  const near =
    (obj: THREE.Object3D, lx: number, ly: number, lz: number, ox: number, oy: number, oz: number) =>
    (w: THREE.Group): void => {
      vW.set(lx, ly, lz);
      obj.localToWorld(vW);
      g.worldToLocal(vW);
      w.position.set(vW.x + ox, vW.y + oy, vW.z + oz);
    };
  const at =
    (x: number, y: number, z: number) =>
    (w: THREE.Group): void => {
      w.position.set(x, y, z);
    };
  const atPlate =
    (ox: number, oy: number, oz: number) =>
    (w: THREE.Group): void => {
      w.position.set(pose.px + ox, pose.py + oy, pose.pz + oz);
    };

  // 0단계
  addLab(0, '위 고정 판', 0.72, 'tipFixed', at(0.15, 3.1, 0.2));
  addLab(0, '고정된 모터', 0.72, 'tipMotorFace', at(0, 2.25, 0.9));
  addLab(0, '윗팔', 0.72, 'tipUpper1', near(upperArm[1]!, 0.5, 0, 0, 0.4, 0.28, 0));
  addLab(0, '나란한 아랫팔 한 쌍', 0.72, 'tipRod3', near(rods[3]!, 0.95, 0, 0, 0.72, 0, 0));
  addLab(0, '움직이는 아래 판', 0.72, 'tipPlate0', atPlate(0.85, -0.02, 0.1));
  addLab(0, '흡착 컵', 0.72, 'tipCup', atPlate(-0.5, -0.12, 0.2));
  addLab(0, '과자', 0.72, 'tipCookie', (w) => w.position.set(mv.cx + 0.1, mv.cy - 0.22, 0.25));
  // 1단계
  addLab(1, '뒤쪽 윗팔', 0.62, 'tipUpper0', at(-0.3, 3.22, -0.6));
  addLab(1, '오른쪽 윗팔', 0.62, 'tipUpper1', near(upperArm[1]!, 0.5, 0, 0, 0.28, 0.22, 0));
  addLab(1, '왼쪽 윗팔', 0.62, 'tipUpper2', near(upperArm[2]!, 0.5, 0, 0, -0.25, 0.3, 0));
  // 설계표는 (0.42, 2.30, 0.90). 뒤쪽 윗팔의 지시선, 조작 끝에서 오른쪽 윗팔 이름표와 겹치지 않게 고리 위로 옮겼다
  addLab(1, '고정된 모터', 0.62, 'tipMotorSide', at(0.3, 3.0, 0.5));
  addLab(1, '나란한 아랫팔 한 쌍', 0.62, 'tipRod3', near(rods[3]!, 0.95, 0, 0, 0.6, 0, 0));
  addLab(1, '움직이는 아래 판', 0.62, 'tipPlate0', atPlate(0, -0.34, 0.2));
  addLab(1, '공 관절', 0.62, 'tipRing4', near(upperArm[2]!, K.L1, 0, 0, -0.15, -0.34, 0.1));
  // 2단계
  addLab(2, '파란 팔꿈치 막대', 0.6, 'tipElbow0', at(0.75, 2.6, -1.1));
  addLab(2, '주황 팔꿈치 막대', 0.6, 'tipElbow1', at(1.15, 2.5, 1.0));
  addLab(2, '초록 팔꿈치 막대', 0.6, 'tipElbow2', at(-1.15, 2.5, 1.0));
  // 설계표는 P + (0, −0.10, 0.72). 위에서 보면 너무 작아 보여 카메라 쪽(위)으로 올렸다
  addLab(2, '움직이는 아래 판', 0.7, 'tipPlate2', (w) => w.position.set(pose.px, 2.2, pose.pz + 0.85));

  // ───────────── 그리기 ─────────────
  const m4 = new THREE.Matrix4();
  const bV = new THREE.Vector3();
  const bY = new THREE.Vector3();
  const bN = new THREE.Vector3();
  const apply = (): void => {
    if (stage === 0) {
      K.pos0(tm, mv);
      pp.x = mv.x;
      pp.y = mv.y;
      pp.z = 0;
    } else {
      K.pos12(tm, pp);
      if (bl > 0) {
        // 1·2단계: 같은 조작 값이 같은 식으로 판의 자리를 정한다(0단계는 과자를 옮기는 시범이라 쓰지 않는다)
        K.posManual(cur.side, cur.height, pm, cur.depth);
        pp.x += (pm.x - pp.x) * bl;
        pp.y += (pm.y - pp.y) * bl;
        pp.z += (pm.z - pp.z) * bl;
      }
    }
    K.solve(pp.x, pp.y, pp.z, pose);

    for (let i = 0; i < 3; i++) upperArm[i]!.rotation.z = -pose.th[i]!;
    plate.position.set(pose.px, pose.py, pose.pz);
    for (let r = 0; r < 6; r++) {
      const i = r >> 1;
      const s = r & 1 ? 1 : -1;
      const rod = rods[r]!;
      rod.position.set(pose.J[3 * i]! + s * K.D * K.WX[i]!, pose.J[3 * i + 1]!, pose.J[3 * i + 2]! + s * K.D * K.WZ[i]!);
      bV.set(pose.v[3 * i]!, pose.v[3 * i + 1]!, pose.v[3 * i + 2]!);
      bY.set(pose.ya[3 * i]!, pose.ya[3 * i + 1]!, pose.ya[3 * i + 2]!);
      bN.set(pose.n[3 * i]!, pose.n[3 * i + 1]!, pose.n[3 * i + 2]!);
      m4.makeBasis(bV, bY, bN);
      rod.quaternion.setFromRotationMatrix(m4);
    }
    for (const o of stage0Parts) o.visible = stage === 0;
    cookie.position.set(mv.cx, mv.cy, 0);

    g.updateMatrixWorld(true);
    for (const l of labs) {
      const on = l.stage === stage;
      l.w.visible = on;
      if (on) l.place(l.w);
    }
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
  const deg = (x: number): string => `${Math.round(x / DEG) + 0}°`;
  const DOING = ['집으러 내려감', '컵을 과자에 댐', '들어 올림', '옆으로 옮김', '놓으러 내려감', '과자를 놓음', '다시 올라감'];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0) {
      out.push({ label: '지금 하는 일', value: DOING[mv.phase]! });
      out.push({ label: '조작 칸', value: '이 단계는 과자를 옮기는 시범이라 조작 값을 쓰지 않아요. 두 번째·세 번째 단계에서 아래 판을 직접 옮겨 보세요.' });
    } else if (stage === 1) {
      out.push({ label: '뒤쪽 윗팔', value: deg(pose.th[0]!) });
      out.push({ label: '오른쪽 윗팔', value: deg(pose.th[1]!) });
      out.push({ label: '왼쪽 윗팔', value: deg(pose.th[2]!) });
      out.push({ label: '판의 높이(조작 범위)', value: `${Math.round(((pose.py - 1) / 0.44) * 100)}%` });
    } else {
      out.push({ label: '막은 회전의 방향', value: '쌍마다 다른 방향, 세 쌍이 함께 세 방향' });
    }
    if (stage !== 0 && manual) {
      out.push({ label: '조작 중', value: `좌우 ${Math.round(ctl.side)}% · 높이 ${Math.round(ctl.height)}% · 앞뒤 ${Math.round(ctl.depth)}%` });
    }
    out.push({ label: '아래 판의 기울기', value: '0°' });
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '모터를 위에 고정하면 움직이는 부분의 무게를 줄일 수 있어요. 가벼운 부분은 빠르게 움직이고 멈추기 쉬워요. 모터 셋이 함께 판의 자리를 정해요.'
          : stage === 1
            ? '똑바로 위나 아래로 갈 때는 세 윗팔의 각이 같아요. 옆으로 가면 세 각이 달라져요. 로봇은 판이 갈 자리에서 세 각을 계산해요.'
            : '한 쌍은 한 방향의 회전만 막아요. 서로 다른 방향의 세 쌍이 함께 세 방향의 회전을 막아요. 그래서 판은 돌거나 기울지 않고 자리만 바뀌어요.'
    });
    out.push({
      label: '메모',
      value: '실제 로봇은 매우 빠르게 움직일 수 있어서 이 모형보다 빠르게 보여요. 움직이는 로봇 가까이 가면 부딪히거나 낄 수 있어 위험해요. 안전 울타리나 덮개 안에 들어가지 마세요.'
    });
    out.push({ label: '메모', value: '공 관절을 크게 그리고 모터의 속과 안전 장치를 생략했어요. 팔의 재료와 이음은 제품마다 달라요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '컵 속의 공기를 빼면 바깥 공기가 과자를 눌러 붙여요. 컵이 잡아당기는 것은 아니에요. 공기관은 생략하고, 되풀이하려고 옮긴 과자를 다시 처음 자리로 옮겨요.'
          : stage === 1
            ? '윗팔의 각은 수평보다 아래로 내려간 각이에요. −는 수평보다 위로 올라갔다는 뜻이에요. 세 팔은 120°씩 다른 방향에 있어요.'
            : '판의 회전을 막는 것과 판의 자리를 바꾸는 것은 다른 일이에요. 어떤 제품은 물건의 방향을 바꾸려고 네 번째 축을 더 써요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '집어 옮기기', hint: '위의 무거운 모터는 고정돼 있어요. 가벼운 팔과 아래 판만 움직여 과자를 옮겨요.', view: views[0]! },
      { id: 'arms', label: '세 윗팔', hint: '아래 판을 옮겨 보세요. 한쪽으로 갈 때 세 윗팔의 각은 서로 어떻게 달라지나요?', view: views[1]! },
      { id: 'pairs', label: '나란한 세 쌍', hint: '같은 색 가로 막대를 비교해 보세요. 세 쌍이 함께 아래 판의 회전을 막아요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'side', label: '좌우로 옮긴 아래 판(오른쪽 +)', min: -100, max: 100, step: 10, value: CTL0.side, unit: '%' },
      { id: 'height', label: '높이 올린 아래 판(가장 낮은 곳 = 0)', min: 0, max: 100, step: 10, value: CTL0.height, unit: '%' },
      { id: 'depth', label: '앞뒤로 옮긴 아래 판(앞 +)', min: K.DEPTH_RANGE[0], max: K.DEPTH_RANGE[1], step: 10, value: CTL0.depth, unit: '%' }
    ],
    presets: [
      { label: '가운데', values: { side: 0, height: 50, depth: 0 } },
      { label: '오른쪽', values: { side: 100, height: 50, depth: 0 } },
      { label: '왼쪽', values: { side: -100, height: 50, depth: 0 } },
      { label: '아래로', values: { side: 0, height: 0, depth: 0 } },
      { label: '위로', values: { side: 0, height: 100, depth: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'side' && id !== 'height' && id !== 'depth') return;
      if (!Number.isFinite(v)) return;
      if (!manual) {
        // 자동에서 조작으로: 처음 보이는 자세에서 0.4초에 걸쳐 잇는다(아직 한 번도 움직인 적 없으면 바로)
        manual = true;
        blLast = nowMs();
        if (!everUpdated) bl = 1;
        cur.side = ctl.side;
        cur.height = ctl.height;
        cur.depth = ctl.depth;
      }
      const r = id === 'side' ? K.SIDE_RANGE : id === 'height' ? K.HEIGHT_RANGE : K.DEPTH_RANGE;
      ctl[id] = Math.min(r[1], Math.max(r[0], v));
      cur[id] = ctl[id];
      drive();
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      blLast = nowMs();
      ctl.side = CTL0.side;
      ctl.height = CTL0.height;
      ctl.depth = CTL0.depth;
      drive();
      apply();
    },
    // 0단계는 조작 값을 쓰지 않으므로 그 단계에서는 자동으로 본다
    isManual: () => manual && stage !== 0,
    notes,
    update(dt: number, speed: number): void {
      everUpdated = true;
      tm += dt * speed;
      stepBlend();
      apply();
    },
    view: views[0]!,
    dispose(): void {
      if (raf !== 0 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
