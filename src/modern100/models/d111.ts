// 111 돌려 올리는 딱풀 — 밑동과 한 몸인 나사가 돌면, 세로 홈에 걸려 돌지 못하는 풀 받침이 나사산에 밀려 오르내린다.
// 설계표 docs/modern100-sheets/111.md · 식은 kit/k111.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 12 초). 조작: 밑동 돌린 바퀴(모든 단계).
// 좌표: 축 x 0, z 0. 몸통·풀은 1단계부터 z ≥ 0 반을 자른다(잘린 면 살구색, 풀 잘린 면은 풀색, 받침 잘린 면은 파랑). 나사·밑동은 늘 온전하다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { annularSector, extrude, lathe, merge, radialSurface, rodProfile, sweep, tint, tubeProfile } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k111';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const CUT = 0xf2c79b;
const GREEN = 0x8cc63f;
const ORANGE = 0xf08c1e;
const ORANGE_B = 0xf6a54a;
const BLUE = 0x2f7fd8;
const GLUE_C = 0xf4f1e6;
const GRAY = 0x8a9aa6;

/** 지시선이 닿을 보이지 않는 작은 삼각형(d019 drivePostTip 방식). 항상 보이는 부모에 둔다 */
function makeTip(name: string, x: number, y: number, z: number, still = false): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.userData.leaderStill = still;
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

/** 축 방향 화살표(+axis 로 뻗는다, 원점 = 시작점). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number, axis: 'y' | '-y' | 'z' | '-z'): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sh = Math.max(0.01, len - 0.09);
  const sg = new THREE.CylinderGeometry(0.022, 0.022, sh, 12);
  sg.translate(0, sh / 2 + 0.02, 0);
  const hg = new THREE.ConeGeometry(0.055, 0.1, 16);
  hg.translate(0, sh + 0.07, 0);
  if (axis === '-y') grp.rotation.z = Math.PI;
  else if (axis === 'z') grp.rotation.x = Math.PI / 2;
  else if (axis === '-z') grp.rotation.x = -Math.PI / 2;
  for (const geo of [sg, hg]) {
    const me = new THREE.Mesh(geo, mat);
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** y 축 평행 호 부부(r, y, a0~a1 rad). 손 화살표의 몸통 */
function arcTube(r: number, y: number, a0: number, a1: number, tubeR: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const NSEG = 14;
  for (let k = 0; k < NSEG; k++) {
    const b0 = a0 + ((a1 - a0) * k) / NSEG;
    const b1 = a0 + ((a1 - a0) * (k + 1)) / NSEG;
    const p0 = new THREE.Vector3(r * Math.sin(b0), y, r * Math.cos(b0));
    const p1 = new THREE.Vector3(r * Math.sin(b1), y, r * Math.cos(b1));
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const len = p0.distanceTo(p1);
    const cyl = new THREE.CylinderGeometry(tubeR, tubeR, len, 8);
    const dir = p1.clone().sub(p0).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    cyl.applyQuaternion(q);
    cyl.translate(mid.x, mid.y, mid.z);
    parts.push(cyl);
  }
  return merge(parts);
}

export default function buildD111(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 2.6));

  // ───────────── 재질 ─────────────
  const matGreen = paint(GREEN, { roughness: 0.45 });
  const matOrange = paint(ORANGE, { roughness: 0.5 });
  const matScrew = paint(ORANGE_B, { roughness: 0.4 });
  const matBlue = paint(BLUE, { roughness: 0.45 });
  const matGlue = paint(GLUE_C, { roughness: 0.6 });
  const matGray = paint(GRAY, { roughness: 0.5 });
  const matCut = paint(CUT, { roughness: 0.6 });
  const matWhite = paint(0xffffff, { roughness: 0.5 });
  const matDark = paint(0x27313a, { roughness: 0.6 });
  // 받침 통의 나사산은 조금 짙은 파랑: 2단계 잘린 면에서 통의 단면과 나사산(암나사)이 구별되게
  const matBlueThread = paint(0x1d5ba8, { roughness: 0.45 });
  matBlueThread.side = THREE.DoubleSide;
  matGreen.vertexColors = true; // 몸통: 홈 속 면만 정점색으로 짙게
  // 반쪽 관·한 겹 면(lathe 의 안쪽 벽, 나사산 띠)은 안쪽에서 보이므로 양면으로 그린다
  for (const m of [matGreen, matOrange, matScrew, matBlue, matGlue, matGray, matCut, matWhite, matDark]) m.side = THREE.DoubleSide;

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(new THREE.Mesh(geo, mat), name);

  // ───────────── 받침 고리·세 다리(고정) ─────────────
  {
    const parts: THREE.BufferGeometry[] = [lathe(tubeProfile(0.45, 0.6, 0.64, 0.72), 48)];
    for (const a of [90, 210, 330]) {
      const leg = new THREE.CylinderGeometry(0.035, 0.035, 0.472, 16);
      leg.translate(0, 0.412, 0);
      leg.translate(0.53 * Math.sin(a * DEG), 0, 0.53 * Math.cos(a * DEG));
      parts.push(leg);
    }
    g.add(mk(merge(parts), matGray, 'holder'));
  }

  // ───────────── 밑동 + 나사(한 몸, 늘 온전, knobG 가 돈다) ─────────────
  const knobG = named(new THREE.Group(), 'knobG');
  g.add(knobG);
  {
    // 손잡이 r .44, y .24~.54, 세로 골 16개(깊이 .015)
    const flute = (th: number): number => {
      const u = K.mod(th, TAU / 16) / (TAU / 16) - 0.5;
      return 0.44 - 0.015 * Math.pow(Math.cos(u * Math.PI) / 2 + 0.5, 1.5);
    };
    const handle = radialSurface(flute, [0.24, 0.54], 128, 0, 0);
    // 목 r .395, y .535~.64(손잡이 속 0.005 박힘). 몸통 안쪽(r .40)과 틈 .005
    const parts: THREE.BufferGeometry[] = [handle, lathe(rodProfile(0.395, 0.535, 0.64), 48)];
    knobG.add(mk(merge(parts), matOrange, 'knob'));
    // 앞쪽 흰 띠(겉면 .002 밖, +z 가운데 폭 .05)
    knobG.add(mk(lathe([[0.442, 0.26], [0.442, 0.52]], 8, -0.0568, 0.1136), matWhite, 'knobStripe'));
    // 나사 심 r .085, y .635~2.06(끝 평면)
    const coreParts: THREE.BufferGeometry[] = [lathe(rodProfile(0.085, 0.635, 2.06), 32)];
    // 나사산: 사다리꼴 (.085,±.05)(.12,±.02) 를 오른나사 나선(피치 .20)으로 쓸어 만든 띠, y .70~2.04
    const R0 = 0.1;
    const h = K.PITCH / TAU;
    const prof: [number, number][] = [
      [0.085 - R0, 0.05],
      [0.12 - R0, 0.02],
      [0.12 - R0, -0.02],
      [0.085 - R0, -0.05]
    ];
    const pts: THREE.Vector3[] = [];
    const ns: THREE.Vector3[] = [];
    const bs: THREE.Vector3[] = [];
    const NSEG = 200;
    const thEnd = 1.24 / h;
    for (let k = 0; k <= NSEG; k++) {
      const th = (thEnd * k) / NSEG;
      const c = Math.cos(th);
      const s = Math.sin(th);
      pts.push(new THREE.Vector3(R0 * c, 0.75 + h * th, -R0 * s));
      ns.push(new THREE.Vector3(c, 0, -s));
      bs.push(new THREE.Vector3(0, 1, 0));
    }
    coreParts.push(sweep(pts, ns, bs, prof, false, true, 40));
    knobG.add(mk(merge(coreParts), matScrew, 'screw'));
  }

  // ───────────── 몸통(1단계부터 z ≥ 0 반을 자름) ─────────────
  // 세로 홈 둘(±x): 안쪽 벽 r .40~.425, 옆 z ±.04, y .64~2.32(입구 테 아래에서 끝남)
  const GA = Math.asin(0.1); // z ±.04 면이 r .40 안면에서 이루는 각(5.739°)
  const GS = Math.asin(0.04 / 0.425); // 같은 면이 r .425 홈 바닥에서 이루는 각(5.407°)
  /** z ≤ 0 반쪽(잘린 단면 조각 제외). 180° 돌려 반대쪽 반과 이으면 홈 있는 완전한 관이 된다 */
  /** 홈 속 면(바닥·옆벽): 짙은 연두로 칠해 잘린 면에서 움푹한 홈으로 보이게 한다 */
  // (몸통과 한 메시로 합치고 정점색으로만 어둡게 한다: 따로 메시로 두면 박힘 검사가 홈을 몸통 벽 속으로 잘못 본다)
  const grooveHalf = (): THREE.BufferGeometry[] =>
    [
      lathe([[0.425, 0.64], [0.425, 2.32]], 12, Math.PI / 2, GS), // +x 홈 바닥
      lathe([[0.425, 0.64], [0.425, 2.32]], 12, 1.5 * Math.PI - GS, GS), // −x 홈 바닥
      boxGeo(0.398, 0.4231, 0.64, 2.32, -0.0445, -0.04), // +x 홈 옆벽
      boxGeo(-0.4231, -0.398, 0.64, 2.32, -0.0445, -0.04) // −x 홈 옆벽
    ].map((gg) => tint(gg, 0x9aae8c));
  const barrelHalf = (): THREE.BufferGeometry[] => [
    lathe([[0.45, 0.56], [0.45, 2.33]], 64, Math.PI / 2, Math.PI), // 바깥면
    lathe(tubeProfile(0.4, 0.45, 0.559, 0.56), 64, Math.PI / 2, Math.PI), // 아래 막판
    lathe([[0.4, 0.56], [0.4, 0.64]], 64, Math.PI / 2, Math.PI), // 홈 아래 안면
    lathe([[0.4, 0.64], [0.4, 2.32]], 64, Math.PI / 2 + GA, Math.PI - 2 * GA), // 홈 사이 안면
    lathe([[0.47, 2.32], [0.47, 2.36]], 64, Math.PI / 2, Math.PI), // 입구 테 바깥면
    lathe([[0.4, 2.32], [0.4, 2.36]], 64, Math.PI / 2, Math.PI), // 입구 테 안면
    lathe([[0.47, 2.36], [0.4, 2.36]], 64, Math.PI / 2, Math.PI), // 입구 테 윗면
    lathe([[0.45, 2.32], [0.4, 2.32]], 64, Math.PI / 2, Math.PI), // 몸통 윗면(아래향)
    lathe([[0.45, 2.32], [0.47, 2.32]], 64, Math.PI / 2, Math.PI) // 테 오버행 아래면
  ];

  const barrelFull = named(new THREE.Group(), 'barrelFull');
  g.add(barrelFull);
  {
    const front = barrelHalf().map((h) => {
      h.rotateY(Math.PI);
      return h;
    });
    const gFront = grooveHalf().map((h) => {
      h.rotateY(Math.PI);
      return h;
    });
    barrelFull.add(mk(merge([...barrelHalf(), ...front, ...grooveHalf(), ...gFront]), matGreen, 'barrelF'));
  }

  const barrelCut = named(new THREE.Group(), 'barrelCut');
  g.add(barrelCut);
  {
    barrelCut.add(mk(merge([...barrelHalf(), ...grooveHalf()]), matGreen, 'barrelC'));
    // 잘린 면(살구색, z 0~.002): 홈 구멍(x .40~.425)은 열어 둔다
    const caps: THREE.BufferGeometry[] = [];
    for (const sg of [1, -1]) {
      caps.push(
        boxGeo(sg > 0 ? 0.4 : -0.45, sg > 0 ? 0.45 : -0.4, 0.559, 0.64, 0, 0.002),
        boxGeo(sg > 0 ? 0.425 : -0.45, sg > 0 ? 0.45 : -0.425, 0.64, 2.32, 0, 0.002),
        boxGeo(sg > 0 ? 0.4 : -0.47, sg > 0 ? 0.47 : -0.4, 2.32, 2.36, 0, 0.002)
      );
    }
    const capMesh = mk(merge(caps), matCut, 'barrelCutCap');
    capMesh.castShadow = false;
    barrelCut.add(capMesh);
  }

  // ───────────── 풀 받침(로컬 원점 = 원판 밑면 가운데, liftG 가 오르내린다) ─────────────
  const liftG = named(new THREE.Group(), 'liftG');
  g.add(liftG);
  // 가운데 통 윗끝(설계표 .20 → .22): 받침 나사산을 θ = π(−x 잘린 면)까지 이어도 통 안에 들도록
  const TUBE_TOP = 0.22;
  const PLAT_PROF: [number, number][] = [[0.125, 0.07], [0.09, 0.04], [0.09, -0.04], [0.125, -0.07]];
  /** 나사산 띠: (r, dy) 사다리꼴을 오른나사 나선(피치 .20)으로 쓸어 만든다. 시각 th0~th1(받침은 로컬 좌표) */
  const threadStrip = (R0: number, y0: number, th0: number, th1: number, corners: readonly (readonly [number, number])[]): THREE.BufferGeometry => {
    const h = K.PITCH / TAU;
    const pts: THREE.Vector3[] = [];
    const ns: THREE.Vector3[] = [];
    const bs: THREE.Vector3[] = [];
    const NSEG = 120;
    for (let k = 0; k <= NSEG; k++) {
      const th = th0 + ((th1 - th0) * k) / NSEG;
      const c = Math.cos(th);
      const s = Math.sin(th);
      pts.push(new THREE.Vector3(R0 * c, y0 + h * th, -R0 * s));
      ns.push(new THREE.Vector3(c, 0, -s));
      bs.push(new THREE.Vector3(0, 1, 0));
    }
    const prof = corners.map(([r, dy]) => [r - R0, dy] as [number, number]);
    return sweep(pts, ns, bs, prof, false, true, 40);
  };
  /** 돌기: (x, z) 평면 부채꼴(r .393~.42, ±4.78°)을 y −.003~.20 로 압출. xSign 으로 좌우 */
  const makeLug = (xSign: 1 | -1): THREE.BufferGeometry => {
    const a = Math.asin(0.035 / 0.42);
    const geo = extrude(annularSector(0.393, 0.42, -a, a), 0.203, 0, 12);
    geo.rotateX(Math.PI / 2); // 압출 방향(shape z)을 세로(y)로, 단면의 y 를 폭(z)으로
    geo.translate(0, 0.0985, 0);
    if (xSign < 0) geo.rotateY(Math.PI);
    return geo;
  };

  const platformFull = named(new THREE.Group(), 'platformFull');
  liftG.add(platformFull);
  platformFull.add(
    mk(
      merge([
        lathe(tubeProfile(0.172, 0.395, 0, 0.06), 48), // 원판 r .172~.395(통 구멍은 통과시킴)
        lathe(tubeProfile(0.125, 0.17, -0.12, TUBE_TOP), 48), // 가운데 통 r .125~.17
        lathe(tubeProfile(0.355, 0.395, 0.055, 0.2), 48), // 컵 벽 r .355~.395
        makeLug(1),
        makeLug(-1)
      ]),
      matBlue,
      'platform'
    )
  );
  platformFull.add(mk(threadStrip(0.1075, 0.05, -2.1991, Math.PI, PLAT_PROF), matBlueThread, 'platThread'));

  const platformCut = named(new THREE.Group(), 'platformCut');
  liftG.add(platformCut);
  {
    const parts: THREE.BufferGeometry[] = [
      lathe(tubeProfile(0.172, 0.395, 0, 0.06), 48, Math.PI / 2, Math.PI),
      lathe(tubeProfile(0.125, 0.17, -0.12, TUBE_TOP), 48, Math.PI / 2, Math.PI),
      lathe(tubeProfile(0.355, 0.395, 0.055, 0.2), 48, Math.PI / 2, Math.PI),
      makeLug(1),
      makeLug(-1)
    ];
    platformCut.add(mk(merge(parts), matBlue, 'platformC'));
    platformCut.add(mk(threadStrip(0.1075, 0.05, 0, Math.PI, PLAT_PROF), matBlueThread, 'platThreadC'));
    const caps: THREE.BufferGeometry[] = [
      boxGeo(-0.395, -0.172, 0, 0.06, 0, 0.002),
      boxGeo(0.172, 0.395, 0, 0.06, 0, 0.002),
      boxGeo(-0.17, -0.125, -0.12, TUBE_TOP, 0, 0.002),
      boxGeo(0.125, 0.17, -0.12, TUBE_TOP, 0, 0.002),
      boxGeo(-0.395, -0.355, 0.055, 0.2, 0, 0.002),
      boxGeo(0.355, 0.395, 0.055, 0.2, 0, 0.002),
      boxGeo(0.393, 0.42, -0.003, 0.2, 0, 0.002),
      boxGeo(-0.42, -0.393, -0.003, 0.2, 0, 0.002)
    ];
    const capMesh = mk(merge(caps), matBlue, 'platformCutCap');
    capMesh.castShadow = false;
    platformCut.add(capMesh);
  }

  // ───────────── 풀 기둥(받침의 자식) ─────────────
  const glueFull = named(new THREE.Group(), 'glueFull');
  liftG.add(glueFull);
  glueFull.add(
    mk(
      merge([
        lathe(tubeProfile(0.175, 0.35, 0.055, TUBE_TOP), 48), // 아래: 받침 통 자리 구멍 r .175
        lathe(tubeProfile(0.13, 0.35, TUBE_TOP, 1.28), 48), // 나사 자리 구멍 r .13
        lathe(rodProfile(0.35, 1.275, 1.36), 48) // 막힌 머리
      ]),
      matGlue,
      'glue'
    )
  );

  const glueCut = named(new THREE.Group(), 'glueCut');
  liftG.add(glueCut);
  {
    const parts: THREE.BufferGeometry[] = [
      lathe(tubeProfile(0.175, 0.35, 0.055, TUBE_TOP), 48, Math.PI / 2, Math.PI),
      lathe(tubeProfile(0.13, 0.35, TUBE_TOP, 1.28), 48, Math.PI / 2, Math.PI),
      lathe(rodProfile(0.35, 1.275, 1.36), 48, Math.PI / 2, Math.PI)
    ];
    glueCut.add(mk(merge(parts), matGlue, 'glueC'));
    const caps: THREE.BufferGeometry[] = [
      boxGeo(-0.35, -0.175, 0.055, TUBE_TOP, 0, 0.002),
      boxGeo(0.175, 0.35, 0.055, TUBE_TOP, 0, 0.002),
      boxGeo(-0.35, -0.13, TUBE_TOP, 1.275, 0, 0.002),
      boxGeo(0.13, 0.35, TUBE_TOP, 1.275, 0, 0.002),
      boxGeo(-0.35, 0.35, 1.275, 1.36, 0, 0.002)
    ];
    const capMesh = mk(merge(caps), matGlue, 'glueCutCap');
    capMesh.castShadow = false;
    glueCut.add(capMesh);
  }

  // ───────────── 눈금(2단계): 몸통 왼쪽 잘린 면의 짙은 선 6개, y = .80 + .20k ─────────────
  const ticksG = named(new THREE.Group(), 'ticks');
  g.add(ticksG);
  {
    const t: THREE.BufferGeometry[] = [];
    for (let k = 0; k <= 5; k++) {
      const y = 0.8 + 0.2 * k;
      t.push(boxGeo(-0.45, -0.425, y - 0.004, y + 0.004, 0.0025, 0.0035));
    }
    const m = mk(merge(t), matDark, 'ticksLine');
    m.castShadow = false;
    ticksG.add(m);
  }

  // ───────────── 힘 화살표(glow, 깊이 검사 끔, layer 1) ─────────────
  const layerArrow = (o: THREE.Object3D): void => {
    o.traverse((c) => {
      c.layers.set(1);
      c.userData.noAO = true;
      const ms = c as THREE.Mesh;
      if (ms.isMesh === true) {
        ms.castShadow = false;
        ms.receiveShadow = false;
        ms.renderOrder = 8;
      }
    });
  };
  // 손이 돌리는 힘: 밑동 겉 r .50, y .39 의 호(70°, 앞쪽 가운데) + 양쪽 끝 원뿔(올림/내림)
  const handTurn = named(new THREE.Group(), 'handTurn');
  const cwCone = named(new THREE.Group(), 'handTurnCW'); // 위에서 시계 방향(올림)
  const ccwCone = named(new THREE.Group(), 'handTurnCCW'); // 반대로 돌릴 때(내림)
  {
    const a0 = -35 * DEG;
    const a1 = 35 * DEG;
    const body = mk(arcTube(0.5, 0.39, a0, a1, 0.022), glow(0x7a4fd0, 0.9), 'handTurnArc');
    const mat = body.material as THREE.MeshStandardMaterial;
    mat.depthTest = false;
    mat.depthWrite = false;
    handTurn.add(body);
    const cone = (ang: number, ccw: boolean): THREE.Mesh => {
      const cg = new THREE.ConeGeometry(0.055, 0.1, 16);
      const dir = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang));
      if (!ccw) dir.negate();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      cg.applyQuaternion(q);
      const m = new THREE.Mesh(cg, mat);
      m.position.set(0.5 * Math.sin(ang), 0.39, 0.5 * Math.cos(ang));
      return m;
    };
    cwCone.add(cone(a0, false));
    ccwCone.add(cone(a1, true));
    handTurn.add(cwCone, ccwCone);
    layerArrow(handTurn);
    setMM(handTurn, { kind: 'arrow' });
    g.add(handTurn);
  }
  // 나사산이 받침을 미는 힘(2단계, 빨강): 받침 통 잘린 면 앞, 올림 위로 .25 / 내림 아래로 .25
  const pushUp = makeArrow('screwPushUp', 0xe03a2e, 0.25, 'y');
  const pushDown = makeArrow('screwPushDown', 0xe03a2e, 0.25, '-y');
  liftG.add(pushUp, pushDown);
  // 홈 벽이 돌기를 막는 힘(2단계, 초록): 왼쪽 돌기, 올림 +z / 내림 −z .16
  // 길이 .16 → .26: 2단계 카메라에서 z 쪽 화살표가 짧게 줄어 보여 늘렸다
  const stopF = makeArrow('grooveStopF', 0x2fae5a, 0.26, 'z');
  const stopB = makeArrow('grooveStopB', 0x2fae5a, 0.26, '-z');
  liftG.add(stopF, stopB);

  // ───────────── 지시선 끝 점(보이지 않는 작은 삼각형) ─────────────
  g.add(makeTip('tipKnob', -0.3, 0.4, 0.32, true)); // 밑동(돌지 않는 부모, leaderStill)
  g.add(makeTip('tipBarrel', 0.32, 1.3, 0.32));
  // 나사(leaderStill). y 는 apply 에서 받침에 가리지 않는 곳(받침 아래 .45 또는 위 .55)
  const tipScrew = makeTip('tipScrew', 0.12, 1.75, 0, true);
  g.add(tipScrew);
  g.add(makeTip('tipGroove1', -0.41, 2.2, 0.001));
  const tipGroove2 = makeTip('tipGroove2', -0.41, 0.7, 0.001); // y 는 apply 에서 min(받침 y + .40, 2.25)
  g.add(tipGroove2);
  const tipGlue = makeTip('tipGlue', 0.25, 1.2, 0.25);
  g.add(makeTip('tipTicks', -0.4375, 0.8, 0.004)); // 눈금 맨 아래 선(받침 밑면이 0바퀴일 때의 높이)
  liftG.add(
    tipGlue, // 풀 겉(받침 로컬). y 는 apply 에서 입구 밖으로 나온 부분의 가운데
    makeTip('tipCup', 0.3, 0.1, 0), // 컵 벽(받침 로컬)
    makeTip('tipLug1', -0.41, 0.1, 0.001),
    makeTip('tipLug2', -0.41, 0.15, 0.001),
    // +x 잘린 면(θ = 0)에서 나사산 끝은 받침 로컬 y −.05·.15, 받침 통의 나사산은 .05 에 있다(반 칸 어긋남)
    makeTip('tipThread2', 0.12, 0.15, 0), // 나사산 끝(받침 y + .15, n 에 관계없이 그 자리에 산이 있다)
    makeTip('tipPlatThread', 0.107, 0.05, 0.002) // 받침 통의 나사산 잘린 면(받침 로컬)
  );

  // ───────────── 이름표(단계마다 4·5·7 개) ─────────────
  interface TagDef {
    stage: number;
    text: string;
    x: number;
    y: number;
    z: number;
    target: string | null;
    lift: boolean;
    k: number;
    force?: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '돌림 밑동', x: -1.05, y: 0.45, z: 0.4, target: 'tipKnob', lift: false, k: 0.66 },
    { stage: 0, text: '몸통', x: 1.05, y: 1.3, z: 0.3, target: 'tipBarrel', lift: false, k: 0.66 },
    { stage: 0, text: '풀 기둥', x: 1.0, y: 1.5, z: 0.2, target: 'tipGlue', lift: true, k: 0.66 },
    { stage: 0, text: '손이 돌리는 힘', x: 0.8, y: 0.42, z: 0.5, target: 'handTurn', lift: false, k: 0.55, force: true },
    { stage: 1, text: '가운데 나사', x: 1.0, y: 1.75, z: 0.2, target: 'tipScrew', lift: false, k: 0.58 },
    { stage: 1, text: '풀 받침', x: 1.0, y: 0.02, z: 0.2, target: 'tipCup', lift: true, k: 0.58 },
    { stage: 1, text: '받침의 돌기', x: -1.05, y: -0.18, z: 0.2, target: 'tipLug1', lift: true, k: 0.55 },
    { stage: 1, text: '세로 홈', x: -1.05, y: 2.2, z: 0.2, target: 'tipGroove1', lift: false, k: 0.55 },
    { stage: 1, text: '돌림 밑동', x: -1.0, y: 0.4, z: 0.4, target: 'tipKnob', lift: false, k: 0.58 },
    { stage: 2, text: '나사산', x: 0.72, y: 0.4, z: 0.2, target: 'tipThread2', lift: true, k: 0.46 },
    { stage: 2, text: '받침 통의 나사산', x: 0.72, y: -0.2, z: 0.2, target: 'tipPlatThread', lift: true, k: 0.46 },
    { stage: 2, text: '돌기', x: -0.85, y: 0.15, z: 0.2, target: 'tipLug2', lift: true, k: 0.46 },
    { stage: 2, text: '세로 홈', x: -0.85, y: 0.5, z: 0.2, target: 'tipGroove2', lift: true, k: 0.46 },
    { stage: 2, text: '한 바퀴에 한 칸', x: -0.85, y: 0.5, z: 0.2, target: 'tipTicks', lift: false, k: 0.44 },
    { stage: 2, text: '나사산이 미는 힘', x: -0.21, y: 0.29, z: 0.02, target: 'screwPushUp', lift: true, k: 0.42, force: true },
    { stage: 2, text: '홈 벽이 막는 힘', x: -0.47, y: 0.1, z: 0.16, target: 'grooveStopF', lift: true, k: 0.42, force: true }
  ];
  const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    const sp = tag(d.text, v3(0, 0, 0));
    if (d.target !== null) leaderTo(sp, d.target);
    w.add(sp);
    (d.lift ? liftG : g).add(w);
    tagWraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let nMan = 0;
  let dnDir = 0;
  let dnT0 = -1e9;
  let blendOn = false;
  let blendFrom = 0;
  let blendT0 = 0;
  const cur = { n: 0, dn: 0 };

  /** 지금 보일 n·dn 을 cur 에 채운다(정지 중에도 바로 값이 바뀌게) */
  const solve = (): void => {
    if (manual) {
      cur.n = nMan;
      cur.dn = tm - dnT0 < 0.8 ? dnDir : 0;
      return;
    }
    cur.n = K.nOf(tm);
    cur.dn = K.dnOf(tm);
    if (blendOn) {
      const u = K.clamp01((tm - blendT0) / 0.6);
      if (u >= 1) blendOn = false;
      else cur.n = K.nOf(tm) + (blendFrom - K.nOf(tm)) * (1 - K.S(u));
      cur.dn = 0;
    }
  };

  const apply = (): void => {
    solve();
    const n = cur.n;
    const dn = cur.dn;
    const py = K.LIFT0 + K.LIFT_STEP * n;
    const up = dn > 0.05;
    const down = dn < -0.05;
    knobG.rotation.y = -TAU * n;
    liftG.position.y = py;
    barrelFull.visible = stage === 0;
    barrelCut.visible = stage >= 1;
    glueFull.visible = stage === 0;
    glueCut.visible = stage >= 1;
    platformFull.visible = stage <= 1;
    platformCut.visible = stage === 2;
    ticksG.visible = stage === 2;
    handTurn.visible = up || down;
    cwCone.visible = up;
    ccwCone.visible = down;
    pushUp.visible = stage === 2 && up;
    pushDown.visible = stage === 2 && down;
    pushUp.position.set(-0.15, 0.04, 0.02);
    pushDown.position.set(-0.15, 0.04, 0.02);
    stopF.visible = stage === 2 && up;
    stopB.visible = stage === 2 && down;
    stopF.position.set(-0.41, 0.1, 0);
    stopB.position.set(-0.41, 0.1, 0);
    // 2단계 「세로 홈」은 받침 위 비어 있는 홈(받침 y + .40, 홈 위끝 2.32 아래)을 가리킨다
    tipGroove2.position.y = Math.min(py + 0.4, 2.25);
    // 0단계 「풀 기둥」: 풀이 입구(y 2.36) 밖으로 .06 넘게 나왔을 때만, 나온 부분의 가운데를 가리킨다(속에 있으면 몸통에 가려 보이지 않는다)
    const glueOut = py + 1.36 - 2.36;
    tipGlue.position.y = 1.36 - Math.max(glueOut, 0) / 2;
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      let vis = d.stage === stage;
      if (vis && d.force === true && !(up || down)) vis = false;
      if (vis && d.target === 'tipGlue' && glueOut < 0.06) vis = false;
      tagWraps[i]!.visible = vis;
    }
    const wPush = tagWraps[TAGS.findIndex((d) => d.text === '나사산이 미는 힘')]!;
    wPush.position.set(-0.21, up ? 0.29 : -0.21, 0.02);
    const screwY = py > 1.4 ? py - 0.45 : py + 0.55;
    tipScrew.position.y = screwY;
    tagWraps[TAGS.findIndex((d) => d.text === '가운데 나사')]!.position.y = screwY;
    const wStop = tagWraps[TAGS.findIndex((d) => d.text === '홈 벽이 막는 힘')]!;
    wStop.position.set(-0.5, -0.07, up ? 0.3 : -0.3);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  const notes = (): MovementNote[] => {
    const dn = cur.dn;
    const out: MovementNote[] = [];
    out.push({ label: '밑동 돌린 바퀴', value: `${cur.n.toFixed(2)}바퀴` });
    out.push({ label: '받침이 오른 높이', value: `${(K.LIFT_STEP * cur.n).toFixed(2)}(나사 한 칸 0.20 × 바퀴 수)` });
    out.push({ label: '풀 받침', value: '돌지 않음' });
    out.push({ label: '지금', value: dn > 0.05 ? '올림' : dn < -0.05 ? '내림' : '멈춤' });
    out.push({
      label: '원리',
      value:
        stage <= 1
          ? '밑동과 나사는 한 몸이라 함께 돌아요. 받침은 돌기가 세로 홈에 끼어 돌지 못해서, 나사를 따라 돌지 않고 위아래로만 움직여요.'
          : '나사산은 감긴 비탈이에요. 나사가 돌면 비탈이 받침 통의 나사산을 밀어 올려요. 한 바퀴 돌면 한 칸만큼 올라가요.'
    });
    out.push({ label: '메모', value: '나사 칸을 실제보다 굵게, 틈을 크게 그렸어요. 딱풀은 실제의 약 30배 크기예요.' });
    out.push({ label: '메모', value: '뚜껑을 뺐고, 전시하려고 몸통을 받침 고리로 잡았어요. 실제로는 손으로 몸통을 잡고 밑동을 돌려요.' });
    out.push({ label: '메모', value: '돌리는 방향은 제품마다 다를 수 있어요. 이 모형은 위에서 보아 시계 방향으로 돌리면 올라와요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '돌려 올리기', hint: '밑동을 돌리면 풀이 올라와요. 풀은 돌까요, 돌지 않을까요?', view: { pos: [2.2, 2.75, 4.75], target: [0, 1.72, 0] } },
      { id: 'inside', label: '속 보기', hint: '주황 나사는 밑동과 함께 돌고, 파란 받침은 돌지 않고 올라가요. 받침 양옆의 돌기를 보세요.', view: { pos: [0.6, 2.15, 4.55], target: [0, 1.68, 0] } },
      { id: 'why', label: '곧게 오르는 까닭', hint: '돌기가 세로 홈에 끼어 받침이 돌지 못해요. 그래서 나사산에 밀려 한 바퀴에 한 칸씩 올라가요.', view: { pos: [-1.15, 2.3, 2.95], target: [-0.1, 1.4, 0] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '밑동 돌린 바퀴', min: 0, max: 5, step: 0.25, value: 0, unit: '바퀴' }],
    presets: [
      { label: '다 내림', values: { turn: 0 } },
      { label: '두 바퀴 반', values: { turn: 2.5 } },
      { label: '다 올림', values: { turn: 5 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      const nv = Math.max(0, Math.min(5, v));
      if (!manual) {
        manual = true;
        blendOn = false;
      }
      if (Math.abs(nv - nMan) > 1e-9) {
        dnDir = nv > nMan ? 1 : -1;
        dnT0 = tm;
      }
      nMan = nv;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      blendOn = true;
      blendFrom = nMan;
      blendT0 = tm;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [2.2, 2.75, 4.75], target: [0, 1.72, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}







