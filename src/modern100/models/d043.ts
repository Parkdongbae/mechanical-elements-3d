// 043 타이어 공기 밸브 — 꼭지 속의 마개는 타이어 안쪽에서 자리를 막고, 용수철과 타이어 속 공기가 바깥쪽으로 밀어 닫는다.
// 설계표 docs/modern100-sheets/043.md · 식·revHalf·공기의 길은 kit/k043.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 8 초, 조작 없음).
// 0단계는 겉모습(바퀴 아래 조각), 1·2단계는 꼭지 속을 크게 키운 절반 단면(앞쪽 절반을 잘라 냈고 핀·턱받이·용수철·누름 막대는 온 바퀴).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, shapeFrom, threadedRod, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k043';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const PURPLE = 0x7a4fd0;
const CUT = 0xf2c79b;
const mod = K.mod;
const cl01 = (x: number): number => Math.max(0, Math.min(1, x));

/** +방향 화살표(밑변 0, 끝 len). dir 로 방향. 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number, dir: 'y' | '-y' | 'x' | '-x'): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sl = Math.max(0.01, len - 0.1);
  const sg = new THREE.CylinderGeometry(0.018, 0.018, sl, 12);
  sg.translate(0, 0.05 + sl / 2, 0);
  const hg = new THREE.ConeGeometry(0.05, 0.1, 16);
  hg.translate(0, len - 0.05, 0);
  for (const geo of [sg, hg]) {
    const me = mesh(geo, m);
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  if (dir === '-y') grp.rotation.z = Math.PI;
  else if (dir === 'x') grp.rotation.z = -Math.PI / 2;
  else if (dir === '-x') grp.rotation.z = Math.PI / 2;
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 얇은 잘린 면 판(z 0~h). 그림자를 끈다 */
function cutPlate(geo: THREE.BufferGeometry, mat: THREE.Material, name: string, h = 0.004): THREE.Mesh {
  const m = named(mesh(geo, mat), name);
  m.castShadow = false;
  m.receiveShadow = false;
  if (h !== 0.004) m.scale.z = h / 0.004;
  return m;
}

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

export default function buildD043(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 2.4));

  // ───────────── 재질 ─────────────
  const matTire = rubber({ color: 0x37414b });
  const matAir = plastic(0xb9dcf2, { grain: false, roughness: 0.9 });
  const matRim = paint(0x9aa8b3);
  const matBase = rubber({ color: 0x4a5560 });
  const matGray = paint(0x8d93c9);
  const matSeal = rubber({ color: 0xd8432f });
  const matPin = steel({ color: 0xd5dde2 });
  const matBlue = paint(0x2f7fd8);
  const matPump = paint(0x5d7fa3);
  const matDark = paint(0x32475c);
  const matStand = paint(0x4f6678);
  const matCut = paint(CUT, { roughness: 0.6 });

  const lookG = named(new THREE.Group(), 'look');
  const valve = named(new THREE.Group(), 'valve');
  const mover = named(new THREE.Group(), 'mover');
  const pumpG = named(new THREE.Group(), 'pump');
  const toolG = named(new THREE.Group(), 'tool');
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(lookG, valve, mover, pumpG, toolG, noLeader);

  // ═════════════ 1·2단계: valve(고정) ═════════════
  // 타이어(상자, U 단면) + 앞 잘린 면 판
  const U_PTS: V2[] = [
    [-1.75, 0.18],
    [1.75, 0.18],
    [1.75, 0.8],
    [1.58, 0.8],
    [1.58, 0.34],
    [-1.58, 0.34],
    [-1.58, 0.8],
    [-1.75, 0.8]
  ];
  const tireGeo = extrude(shapeFrom(U_PTS), 0.6);
  tireGeo.translate(0, 0, -0.3); // z −0.60~0
  valve.add(named(mesh(tireGeo, matTire), 'tireBox'));
  const tireCutGeo = extrude(shapeFrom(U_PTS), 0.004);
  tireCutGeo.translate(0, 0, 0.002);
  const tireCut = cutPlate(tireCutGeo, matCut, 'tireCut');
  valve.add(tireCut);
  valve.add(named(mesh(boxGeo(-1.58, 1.58, 0.34, 0.8, -0.6, -0.54), matAir), 'tireBack'));

  // 바퀴 테(반지름 0.62 반원 홈이 난 판) + 앞 잘린 면 판 둘
  {
    const s = new THREE.Shape();
    s.moveTo(-1.75, 0);
    s.lineTo(-0.62, 0);
    s.absarc(0, 0, 0.62, Math.PI, 0, true); // 반원 홈(뒤쪽 z ≤ 0 로 판다)
    s.lineTo(1.75, 0);
    s.lineTo(1.75, 0.6);
    s.lineTo(-1.75, 0.6);
    s.closePath();
    const geo = extrude(s, 0.14, 0, 32);
    geo.rotateX(-Math.PI / 2); // (u, v, w) → (x, y, −v)
    geo.translate(0, 0.87, 0); // y 0.80~0.94
    valve.add(named(mesh(geo, matRim), 'rimPlate'));
  }
  valve.add(cutPlate(boxGeo(0.62, 1.75, 0.8, 0.94, 0, 0.004), matCut, 'rimCutA'), cutPlate(boxGeo(-1.75, -0.62, 0.8, 0.94, 0, 0.004), matCut, 'rimCutB'));

  // 고무 밑동 · 꼭지 몸통(잘린 면은 살구색)
  valve.add(K.revHalf([[0.5, 0.66], [0.86, 0.66], [0.86, 0.8], [0.62, 0.8], [0.62, 0.94], [0.8, 0.94], [0.72, 1.15], [0.62, 1.55], [0.5, 1.55]], 0x4a5560, CUT, 'rubberBase', 'rubber'));
  valve.add(K.revHalf([[0.36, 0.66], [0.5, 0.66], [0.5, 2.52], [0.4, 2.52], [0.4, 1.68], [0.36, 1.6]], 0xd7a53c, CUT, 'stemTube', 'paint'));
  const stemTube = valve.getObjectByName('stemTube')!;

  // 코어 통 · 둘레 고무 · 나사 고리 · 핀 안내(속 부품 — 잘린 면은 자기 색)
  const coreBarrel = K.revHalf([[0.12, 1.24], [0.31, 1.24], [0.31, 2.16], [0.25, 2.16], [0.25, 1.34], [0.12, 1.34]], 0x8d93c9, 0x8d93c9, 'coreBarrel');
  const coreSeal = K.revHalf([[0.31, 1.64], [0.38, 1.64], [0.4, 1.68], [0.4, 1.84], [0.31, 1.84]], 0xd8432f, 0xd8432f, 'coreSeal', 'rubber');
  valve.add(coreBarrel, coreSeal);
  valve.add(K.revHalf([[0.31, 2.02], [0.4, 2.02], [0.4, 2.16], [0.31, 2.16]], 0x8d93c9, 0x8d93c9, 'coreScrew'));
  valve.add(K.revHalf([[0.05, 2.04], [0.08, 2.04], [0.08, 2.12], [0.05, 2.12]], 0x8d93c9, 0x8d93c9, 'pinGuide'));
  valve.add(named(mesh(boxGeo(-0.02, 0.02, 2.04, 2.12, -0.25, -0.08), matGray), 'pinGuideArm'));

  // 용수철(온 바퀴): 아래 끝은 통의 턱(y 1.34), 위 끝은 턱받이 밑면
  const spring = coilSpring('valveSpring', 6, 0.155, 0.02, 0x2fae5a);
  spring.group.name = 'valveSpringG';
  spring.group.position.set(0, 1.34, 0);
  spring.group.rotation.z = Math.PI / 2;
  valve.add(spring.group);

  // ═════════════ 1·2단계: mover(position.y = −d, 좌표는 닫혔을 때) ═════════════
  mover.add(named(mesh(cylGeo('y', 0.045, 1.16, 2.46, 0, 0, 24), matPin), 'valvePin'));
  mover.add(named(mesh(lathe([[0.045, 1.9], [0.18, 1.9], [0.18, 1.96], [0.045, 1.96], [0.045, 1.9]], 48), matBlue), 'pinCollar'));
  mover.add(K.revHalf([[0, 1.06], [0.25, 1.06], [0.25, 1.2], [0.22, 1.2], [0.22, 1.16], [0, 1.16]], 0x2f7fd8, 0x2f7fd8, 'plugCup'));
  mover.add(K.revHalf([[0.045, 1.16], [0.22, 1.16], [0.22, 1.24], [0.045, 1.24]], 0xf08c1e, 0xf08c1e, 'plugRubber'));

  // ═════════════ 1단계: 펌프 머리(position.y = yh) ═════════════
  pumpG.add(K.revHalf([[0.52, 0], [0.68, 0], [0.68, 0.74], [0.26, 0.74], [0.26, 0.94], [0.16, 0.94], [0.16, 0.62], [0.52, 0.62], [0.52, 0.16], [0.58, 0.16], [0.58, 0.04], [0.52, 0.04]], 0x5d7fa3, CUT, 'pumpHead'));
  pumpG.add(K.revHalf([[0.5, 0.04], [0.58, 0.04], [0.58, 0.16], [0.5, 0.16]], 0xd8432f, 0xd8432f, 'pumpSeal', 'rubber'));
  pumpG.add(named(mesh(merge([cylGeo('y', 0.06, 0.36, 0.84, 0, 0, 24), boxGeo(-0.02, 0.02, 0.66, 0.8, -0.16, -0.055)]), matDark), 'pressPin'));
  const hand1A = makeArrow('handFillA', PURPLE, 0.26, '-y');
  const hand1B = makeArrow('handFillB', PURPLE, 0.26, '-y');
  const lift1A = makeArrow('handLiftA', PURPLE, 0.26, 'y');
  const lift1B = makeArrow('handLiftB', PURPLE, 0.26, 'y');
  pumpG.add(hand1A, hand1B, lift1A, lift1B);

  // ═════════════ 2단계: 누름 막대(position.y = yh) ═════════════
  toolG.add(named(mesh(merge([cylGeo('y', 0.06, 0.36, 0.8, 0, 0, 24), cylGeo('y', 0.2, 0.8, 0.92, 0, 0, 32)]), matPump), 'pressTool'));
  const hand2 = makeArrow('handRelease', PURPLE, 0.24, '-y');
  const lift2 = makeArrow('handLiftTool', PURPLE, 0.24, 'y');
  toolG.add(hand2, lift2);

  // 1·2단계 공용: 용수철이 미는 힘 · 공기가 미는 힘
  const springPush = makeArrow('springPush', 0x2fae5a, 0.24, 'y');
  const airPushA = makeArrow('airPushA', 0x27a5e8, 0.24, 'y');
  const airPushB = makeArrow('airPushB', 0x27a5e8, 0.24, 'y');
  valve.add(springPush, airPushA, airPushB);
  airPushA.position.set(-0.15, 0.82, 0.05);
  airPushB.position.set(0.15, 0.82, 0.05);

  // ───────────── 지시선 끝(tip) — 늘 보이는 면 위의 보이지 않는 삼각형 ─────────────
  addTip('tipPump', pumpG, 0.6, 0.4, 0.003);
  addTip('tipPin', mover, 0, 2.4, 0.046);
  addTip('tipRubber', mover, 0.19, 1.2, 0.003);
  addTip('tipStem', stemTube, 0.45, 1.9, 0.003);
  addTip('tipSpring', valve, -0.124, 1.36, 0.124);
  addTip('tipTireBody', tireCut, 1.66, 0.6, 0.006);
  addTip('tipSeal', coreSeal, -0.36, 1.75, 0.003);
  addTip('tipSeat', coreBarrel, 0.22, 1.29, 0.003);
  addTip('tipRod', toolG, 0.12, 0.86, 0.161);

  // ═════════════ 0단계: 겉모습(바퀴 아래 조각, 중심 (0, 2.78)) ═════════════
  const CY = 2.78;
  const sector = (r0: number, r1: number, a0: number, a1: number): THREE.BufferGeometry => extrude(annularSector(r0, r1, a0 * DEG, a1 * DEG), 0.6, 0, 24);
  {
    // 타이어: 두 끝 0.1° 는 살구색 판, 가운데는 고무(잘린 자리가 겹치지 않게 세 조각)
    const lookTire = merge([sector(2.1, 2.6, 230.1, 309.9)]);
    lookTire.translate(0, CY, 0);
    lookG.add(named(mesh(lookTire, matTire), 'lookTire'));
    for (const [a0, a1, nm] of [[230, 230.1, 'A'], [309.9, 310, 'B']] as const) {
      const p = sector(2.1, 2.6, a0, a1);
      p.translate(0, CY, 0);
      lookG.add(cutPlate(p, matCut, `lookTireCut${nm}`));
    }
    // 바퀴 테(z ±0.24) — 두께만 다른 같은 부채꼴
    const rimSector = (r0: number, r1: number, a0: number, a1: number): THREE.BufferGeometry => {
      const geo = extrude(annularSector(r0, r1, a0 * DEG, a1 * DEG), 0.48, 0, 24);
      geo.translate(0, CY, 0);
      return geo;
    };
    lookG.add(named(mesh(rimSector(1.98, 2.1, 230.1, 309.9), matRim), 'lookRim'));
    for (const [a0, a1, nm] of [[230, 230.1, 'A'], [309.9, 310, 'B']] as const) {
      lookG.add(cutPlate(rimSector(1.98, 2.1, a0, a1), matCut, `lookRimCut${nm}`));
    }
    // 받침 둘(타이어 겉에 안쪽 위 모서리가 닿는다)
    lookG.add(named(mesh(merge([boxGeo(1.1, 1.4, 0.18, 0.424, -0.35, 0.35), boxGeo(-1.4, -1.1, 0.18, 0.424, -0.35, 0.35)]), matStand), 'lookStands'));
  }
  // 꼭지(온 바퀴): 고무 밑동 · 몸통 · 나사산 · 관 · 핀
  lookG.add(named(mesh(lathe([[0.13, 0.815], [0.24, 0.815], [0.16, 1.08], [0.13, 1.08], [0.13, 0.815]], 48), matBase), 'lookRubber'));
  lookG.add(
    named(
      mesh(
        merge([
          cylGeo('y', 0.13, 0.805, 1.42, 0, 0, 48),
          threadedRod({ rMajor: 0.145, depth: 0.015, pitch: 0.06, y0: 1.42, y1: 1.66, capBottom: true, capTop: true, segs: 48 }),
          lathe(tubeProfile(0.07, 0.13, 1.66, 1.7), 48)
        ]),
        brass()
      ),
      'lookStem'
    )
  );
  lookG.add(named(mesh(cylGeo('y', 0.02, 1.66, 1.69, 0, 0, 12), matPin), 'lookPin'));

  // 뚜껑: cap(position.y = c) > capSpin(rotation.y) — 선 끝(tip)은 도는 갈래 밖에 둔다
  const capG = named(new THREE.Group(), 'cap');
  const capSpin = named(new THREE.Group(), 'capSpin');
  capG.add(capSpin);
  lookG.add(capG);
  capSpin.add(named(mesh(lathe([[0.146, 1.38], [0.17, 1.38], [0.17, 1.76], [0, 1.76], [0, 1.72], [0.146, 1.72], [0.146, 1.38]], 48), paint(0x27446b)), 'dustCap'));
  capSpin.add(named(mesh(boxGeo(-0.015, 0.015, 1.42, 1.72, 0.168, 0.176), paint(0xffffff)), 'capStripe'));
  capSpin.add(named(mesh(cylGeo('y', 0.14, 1.7, 1.72, 0, 0, 32), matSeal), 'capSeal'));

  // 0단계 화살표(뚜껑을 돌리고 드는 힘)
  const capTurn1 = makeArrow('capTurnIn', PURPLE, 0.4, 'x');
  const capTurn2 = makeArrow('capTurnOut', PURPLE, 0.4, '-x');
  const capLift1 = makeArrow('capLift', PURPLE, 0.28, 'y');
  const capLift2 = makeArrow('capDown', PURPLE, 0.28, '-y');
  lookG.add(capTurn1, capTurn2, capLift1, capLift2);

  addTip('tipCap', capG, 0.12, 1.58, 0.121);
  addTip('tipStem0', lookG, -0.09, 1.2, 0.094);
  addTip('tipTire', lookG, -0.9, 0.609, 0.301);
  addTip('tipRim', lookG, 0.9, 0.949, 0.241);

  // ───────────── 공기의 점(x 와 −x 두 줄, k = −19~14) ─────────────
  const DOT_N = 34;
  const dotMat = glow(0x1f6fe0, 1);
  dotMat.depthTest = false;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), dotMat, DOT_N * 2);
  dots.name = 'airDots';
  dots.castShadow = false;
  dots.frustumCulled = false;
  dots.renderOrder = 5;
  setMM(dots, { kind: 'flow' });
  dots.userData.noAO = true;
  g.add(dots);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: 0 | 1 | 2;
    text: string;
    target: string | null; // null = 지시선 없음
    k: number;
    px: number;
    py: number;
    pz: number;
    /** py 를 매 프레임 다시 계산 */
    follow?: 'yh' | 'c' | 'd';
    /** 보이는 조건 */
    vis?: 'open' | 'shut' | 'hand';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '먼지 막는 뚜껑', target: 'tipCap', k: 0.65, px: 0.8, py: 1.66, pz: 0, follow: 'c' },
    { stage: 0, text: '꼭지 몸통', target: 'tipStem0', k: 0.65, px: -0.75, py: 1.45, pz: 0.1 },
    { stage: 0, text: '타이어', target: 'tipTire', k: 0.65, px: -1.4, py: 1.28, pz: 0.1 },
    { stage: 0, text: '바퀴 테', target: 'tipRim', k: 0.65, px: 1.15, py: 1.5, pz: 0.1 },
    { stage: 1, text: '펌프 머리', target: 'tipPump', k: 0.6, px: 1.15, py: 0.55, pz: 0, follow: 'yh' },
    { stage: 1, text: '가운데 핀', target: 'tipPin', k: 0.6, px: -1.05, py: 2.3, pz: 0 },
    { stage: 1, text: '꼭지 몸통', target: 'tipStem', k: 0.6, px: 1.15, py: 1.95, pz: 0 },
    { stage: 1, text: '용수철', target: 'tipSpring', k: 0.6, px: -1.12, py: 1.72, pz: 0 },
    { stage: 1, text: '마개 고무', target: 'tipRubber', k: 0.6, px: 1.15, py: 1.38, pz: 0 },
    { stage: 1, text: '타이어', target: 'tipTireBody', k: 0.6, px: 1.35, py: 1.08, pz: 0 },
    { stage: 1, text: '펌프 공기(압력 높음)', target: null, k: 0.55, px: -1.12, py: 0.74, pz: 0, follow: 'yh', vis: 'open' },
    { stage: 1, text: '타이어 공기(압력 낮음)', target: null, k: 0.55, px: -1.1, py: 0.41, pz: 0.05, vis: 'open' },
    { stage: 1, text: '손으로 누르는 힘', target: null, k: 0.55, px: 0.76, py: 0.93, pz: 0.1, follow: 'yh', vis: 'hand' },
    { stage: 2, text: '누름 막대', target: 'tipRod', k: 0.6, px: 0.8, py: 0.92, pz: 0, follow: 'yh' },
    { stage: 2, text: '둘레 고무', target: 'tipSeal', k: 0.6, px: -1.12, py: 1.95, pz: 0 },
    { stage: 2, text: '마개 자리', target: 'tipSeat', k: 0.6, px: 1.15, py: 1.42, pz: 0 },
    { stage: 2, text: '마개 고무', target: 'tipRubber', k: 0.6, px: 1.15, py: 1.12, pz: 0 },
    { stage: 2, text: '용수철이 미는 힘', target: null, k: 0.55, px: 0.54, py: 1.88, pz: 0.2, follow: 'd' },
    { stage: 2, text: '공기가 미는 힘', target: null, k: 0.55, px: -0.6, py: 0.92, pz: 0.05, vis: 'shut' },
    { stage: 2, text: '바깥 공기(압력 낮음)', target: null, k: 0.55, px: -1.3, py: 2.48, pz: 0 },
    { stage: 2, text: '타이어 공기(압력 높음)', target: null, k: 0.55, px: -1.1, py: 0.41, pz: 0.05 },
    { stage: 2, text: '손으로 누르는 힘', target: null, k: 0.55, px: -0.32, py: 1.04, pz: 0.1, follow: 'yh', vis: 'hand' }
  ];
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}`);
    const sp = tag(td.text, v3(0, 0, 0));
    w.add(leaderTo(sp, td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.px, td.py, td.pz);
    (td.stage === 0 ? lookG : valve).add(w); // 가림 검사가 부모 그룹 상자를 보므로 단계 그룹에 넣는다
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const drv = K.newDrive();
  const tmpM = new THREE.Matrix4();
  const pt: [number, number] = [0, 0];

  // ───────────── 조작(2026-12-02): 펌프의 공기 압력 · 핀을 누르는 깊이 ─────────────
  // 압력은 비교용 눈금(바깥 공기 = 0). 마개 밑에서 열리는 힘: 바깥(펌프) 압력 + 손의 핀 누름, 닫는 힘: 타이어 압력 + 용수철.
  const TIRE0 = 40; // 처음 타이어 압력(눈금)
  const SPRING_P = 8; // 용수철이 닫는 힘을 압력으로 바꾼 값
  const FULL_P = 20; // 이만큼 더 이기면 마개가 다 열림
  const G_FLOW = 0.35; // 다 열렸을 때 타이어 압력이 따라가는 빠르기(1/초)
  const ctl = { pump: 0, pin: 0 };
  let manual = false;
  let pT = TIRE0; // 타이어 압력(조작 이력으로 이어지는 값)
  let qIn = 0; // 타이어로 들어간 공기의 누적 길이(점의 자리)
  let qShift = 0; // 자동 ↔ 수동 사이에 점의 자리가 튀지 않게 하는 이음(자리만 바꾼다)
  let tB = -1;
  let blendDur = 0.25;
  let offD = 0;
  let offY = 0;
  let offS = 0;
  const drvA = K.newDrive();
  const P = { d: 0, yh: 2.22, q: 0, sc: 1 };
  const handU = (): number => (0.26 * ctl.pin) / 100; // 손이 내려간 거리(처음 0.12 는 핀에 닿기까지, 나머지 0.14 가 핀)
  const extP = (): number => (stage === 1 ? ctl.pump : 0);
  const dPress = (): number => 0.14 * cl01((extP() - pT - SPRING_P) / FULL_P);
  const dPin = (): number => Math.max(0, handU() - 0.12);
  const dMan = (): number => Math.max(dPin(), dPress());
  const scM = (): number => Math.max(0.4, Math.min(1.5, pT / TIRE0));
  const wBlend = (): number => (tm - tB < blendDur ? 1 - K.S((tm - tB) / blendDur) : 0);
  /** 지금 보이는 자세 P(자동이거나 수동 + 바꾸는 순간의 이음) */
  const pose = (): void => {
    K.drive(tm, drvA);
    const w = wBlend();
    let d: number;
    let y: number;
    let q: number;
    let s: number;
    if (manual) {
      d = dMan();
      y = 2.22 - handU();
      q = stage === 1 ? qIn : -qIn;
      s = scM();
    } else {
      d = drvA.d;
      y = drvA.yh;
      q = drvA.q;
      s = 1;
    }
    // 바꾼 순간의 자세(offD·offY·offS = 그때 보이던 값)에서 지금 식의 값으로 w 가 1 → 0 으로 가며 이어진다
    P.d = d + (offD - d) * w;
    P.yh = y + (offY - y) * w;
    P.q = q + qShift;
    P.sc = s + (offS - s) * w;
  };
  /** 한 걸음: 열린 정도와 두 압력의 차이로 타이어 압력과 점의 자리를 이어 간다(조작 값이 그대로면 정확한 지수식) */
  const stepPhys = (dt: number): void => {
    const n = Math.min(900, Math.max(1, Math.ceil(dt / (1 / 30))));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const open = dMan() / 0.14;
      const pe = extP();
      const dP = pe - pT;
      qIn += 0.4 * open * cl01(Math.abs(dP) / FULL_P) * Math.sign(dP) * h;
      pT = pe + (pT - pe) * Math.exp(-G_FLOW * open * h);
    }
  };

  /** 공기 점(두 줄). 닫히면 틈 사이의 점만 작아지고 나머지는 그 자리에 멈춘다 */
  const placeDots = (): void => {
    const { d, yh, q } = drv;
    const st = stage as 1 | 2;
    const fr = mod(st === 1 ? q : -q, 0.12);
    const upper = K.upperLen(yh, st);
    const g1 = 0.12 + d / 2;
    const g2 = 0.34 + d / 2;
    let i = 0;
    for (let k = -19; k <= 14; k++) {
      const b = 0.12 * k + fr;
      let s = Math.min(cl01((upper + b) / 0.1), cl01((K.LOWER_LEN - b) / 0.1)); // 양 끝 0.10 에서 0 으로
      if (b > g1 && b < g2) s *= Math.min(1, d / 0.06); // 마개 틈 사이의 점만 틈과 함께
      const vis = s > 0.002 && upper + b >= 0 && b <= K.LOWER_LEN;
      for (const sg of [1, -1] as const) {
        if (vis) {
          if (b >= 0) K.lowerAt(b, d, pt);
          else K.upperAt(-b, yh, st, pt);
          tmpM.makeScale(s, s, s);
          tmpM.setPosition(sg * pt[0], pt[1], 0.03);
        } else {
          tmpM.makeScale(0, 0, 0);
        }
        dots.setMatrixAt(i++, tmpM);
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  };

  const apply = (): void => {
    pose();
    K.drive(tm, drv);
    drv.d = P.d;
    drv.yh = P.yh;
    drv.q = P.q;
    const { p, d, yh, c, spin } = drv;
    // 0단계 뚜껑(0단계 외에도 값만 계산해 둔다 — notes 용)
    capG.position.y = c;
    capSpin.rotation.y = (2 * Math.PI * spin) / 0.06;
    capTurn1.visible = p > 1 && p < 3.4;
    capTurn1.position.set(-0.2, 1.6 + c, 0.24);
    capTurn2.visible = p > 5.6 && p < 8;
    capTurn2.position.set(0.2, 1.6 + c, 0.24);
    capLift1.visible = p > 3.4 && p < 4;
    capLift1.position.set(0, 1.78 + c, 0);
    capLift2.visible = p > 5 && p < 5.6;
    capLift2.position.set(0, 2.06 + c, 0);

    if (stage !== 0) {
      mover.position.y = -d;
      spring.set(0.56 - d);
      springPush.position.set(0.155, 1.66 - d, 0.2);
      const shut = d < 0.0005;
      airPushA.visible = shut;
      airPushB.visible = shut;
      airPushA.scale.y = P.sc;
      airPushB.scale.y = P.sc;
      airPushA.position.set(-0.15, 1.06 - 0.24 * P.sc, 0.05);
      airPushB.position.set(0.15, 1.06 - 0.24 * P.sc, 0.05);
      const hand = manual ? ctl.pin > 3 : p > 1 && p < 5.95;
      const lifting = manual ? false : p > 6 && p < 6.8;
      if (stage === 1) {
        pumpG.position.y = yh;
        hand1A.visible = hand;
        hand1A.position.set(-0.46, 1.0, 0.1);
        hand1B.visible = hand;
        hand1B.position.set(0.46, 1.0, 0.1);
        lift1A.visible = lifting;
        lift1A.position.set(-0.46, 0.74, 0.1);
        lift1B.visible = lifting;
        lift1B.position.set(0.46, 0.74, 0.1);
      } else {
        toolG.position.y = yh;
        hand2.visible = hand;
        hand2.position.set(0, 1.16, 0.1);
        lift2.visible = lifting;
        lift2.position.set(0, 0.92, 0.1);
      }
      placeDots();
    }

    // 이름표(단계 · 조건 · yh/c/d 를 따라감)
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const w = wraps[i]!;
      let v = td.stage === stage;
      if (v && td.vis === 'open') v = d > 0.0005 && (!manual || extP() - pT > 0.5); // 수동: 펌프가 더 높을 때만 「펌프 높음·타이어 낮음」
      else if (v && td.vis === 'shut') v = d < 0.0005;
      else if (v && td.vis === 'hand') v = manual ? ctl.pin > 3 : p > 1 && p < 5.95;
      w.visible = v;
      const dy = td.follow === 'yh' ? yh : td.follow === 'c' ? c : td.follow === 'd' ? -d : 0;
      w.position.set(td.px, td.py + dy, td.pz);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    lookG.visible = stage === 0;
    valve.visible = stage >= 1;
    mover.visible = stage >= 1;
    pumpG.visible = stage === 1;
    toolG.visible = stage === 2;
    dots.visible = stage >= 1;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const 원리 = [
    '꼭지 속의 마개가 공기가 새는 것을 막아요. 뚜껑은 먼지를 막고, 속에 고무가 있으면 한 번 더 막아 줘요.',
    '핀을 누르면 마개가 타이어 안쪽으로 움직여 자리에서 떨어져요. 펌프의 압력이 더 높아서 공기가 타이어로 들어가요.',
    '타이어의 압력이 바깥보다 높아서 공기가 나와요. 손을 떼면 용수철이 마개를 닫고, 타이어 속 공기가 마개를 자리에 더 꼭 붙여요.'
  ];
  const notes = (): MovementNote[] => {
    const { p, d, c } = drv;
    const out: MovementNote[] = [];
    if (stage === 0) {
      const first = 0.18 * (K.S((p - 1) / 2.4) - K.S((p - 5.6) / 2.4));
      let capState: string;
      if (c < 0.001) capState = '닫힘';
      else if (first < 0.18) capState = '돌리는 중';
      else capState = c > 0.57 ? '꼭지에서 떨어짐' : '꼭지에서 떨어지는 중';
      out.push({ label: '뚜껑', value: capState });
      out.push({ label: '원리', value: 원리[0]! });
      out.push({ label: '메모', value: '꼭지 속을 아주 크게 그리고, 핀이 움직이는 거리도 키웠어요. “겉모습”과 다른 단계는 크기가 달라요.' });
      out.push({ label: '메모', value: '나사 피치와 꼭지를 크게 그렸어요. 꼭지와 뚜껑의 모양은 제품마다 달라요.' });
    } else if (manual) {
      const dd = P.d;
      const open = dd > 0.0005;
      const pe = extP();
      out.push({ label: '마개', value: !open ? '닫힘(자리와 맞닿음)' : dd > 0.1395 ? '다 열림' : '열림' });
      out.push({ label: '핀이 내려간 거리(가장 많이 내려갔을 때 = 100%)', value: `${Math.round((100 * dd) / 0.14)}%` });
      if (stage === 1) out.push({ label: '펌프 압력', value: `${Math.round(ctl.pump)} 눈금` });
      out.push({ label: '타이어 압력', value: `${Math.round(pT)} 눈금` });
      let flow: string;
      if (!open) flow = '멈춤';
      else if (Math.abs(pe - pT) < 0.5) flow = '멈춤(양쪽 압력이 같음)';
      else if (stage === 1) flow = pe > pT ? '펌프 → 타이어' : '타이어 → 펌프 쪽 바깥';
      else flow = '타이어 → 바깥';
      out.push({ label: '공기', value: flow });
      out.push({ label: '여는 힘', value: dPin() > dPress() + 1e-9 ? '손으로 누른 핀' : dPress() > 0 ? '펌프의 압력이 타이어의 압력과 용수철의 힘을 이김' : '없음 — 용수철과 타이어 속 공기가 닫고 있어요' });
      out.push({ label: '원리', value: 원리[stage]! });
      if (stage === 2 && ctl.pump > 0) out.push({ label: '메모', value: '“공기 빼기”에는 펌프가 없어서 펌프 압력은 쓰지 않아요. “공기 넣기”에서 써 보세요.' });
      out.push({ label: '메모', value: '눈금은 압력을 견주려고 쓴 상대 값이에요. 실제 타이어에는 표시된 적정 압력까지만 넣어요.' });
      out.push({ label: '메모', value: '꼭지 속을 아주 크게 그리고, 핀이 움직이는 거리도 키웠어요. “겉모습”과 다른 단계는 크기가 달라요.' });
    } else {
      out.push({ label: '마개', value: d < 0.0005 ? '닫힘(자리와 맞닿음)' : d > 0.1395 ? '다 열림' : p < 3.5 ? '열리는 중' : '닫히는 중' });
      out.push({ label: '핀이 내려간 거리(가장 많이 내려갔을 때 = 100%)', value: `${Math.round((100 * d) / 0.14)}%` });
      out.push({ label: '공기', value: d < 0.0005 ? '멈춤' : stage === 1 ? '펌프 → 타이어' : '타이어 → 바깥' });
      out.push({ label: '원리', value: 원리[stage]! });
      out.push({ label: '메모', value: '핀을 누르지 않아도, 펌프의 압력이 타이어의 압력과 용수철의 힘을 이길 만큼 높으면 마개가 열릴 수 있어요. 펌프마다 달라요.' });
      out.push({ label: '메모', value: '꼭지 속을 아주 크게 그리고, 핀이 움직이는 거리도 키웠어요. “겉모습”과 다른 단계는 크기가 달라요.' });
      out.push({ label: '메모', value: '앞쪽 절반을 잘랐고, 바깥 나사산과 펌프를 뺐어요. 타이어는 상자처럼 줄였어요. 마개가 열린 다음 펌프를 켠 것으로 보여 줘요.' });
    }
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '뚜껑을 돌려서 열면 꼭지 가운데에 핀이 보여요. 뚜껑은 먼지를 막고, 새는 것을 한 번 더 막아요.', view: { pos: [0.85, 2.35, 4.15], target: [0.02, 1.16, 0] } },
      { id: 'fill', label: '공기 넣기', hint: '펌프 머리가 핀을 누를 때만 마개와 자리 사이가 벌어져요. 파란 점이 어디로 가는지 보세요.', view: { pos: [0.25, 2.0, 4.75], target: [0, 1.7, 0] } },
      { id: 'release', label: '공기 빼기', hint: '이번에는 핀만 눌러요. 초록 용수철과 하늘색 공기의 힘이 마개를 어느 쪽으로 미는지 보세요.', view: { pos: [0.25, 2.0, 4.75], target: [0, 1.7, 0] } }
    ],
    setStage,
    controls: [
      { id: 'pump', label: '펌프 압력', min: 0, max: 100, step: 1, value: 0, unit: '눈금' },
      { id: 'pin', label: '핀 누름', min: 0, max: 100, step: 1, value: 0, unit: '%' }
    ],
    presets: [
      { label: '놓음', values: { pump: 0, pin: 0 } },
      { label: '핀만', values: { pump: 0, pin: 100 } },
      { label: '펌프만', values: { pump: 80, pin: 0 } },
      { label: '둘 다', values: { pump: 80, pin: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pump' && id !== 'pin') return;
      const val = Math.max(0, Math.min(100, v));
      if (!manual) {
        // 자동에서 넘어오는 순간: 지금 보이는 자세에서 시작해 짧게 새 값으로 잇는다
        pose();
        const cd = P.d;
        const cy = P.yh;
        const cq = P.q;
        const cs = P.sc;
        ctl[id] = val;
        manual = true;
        offD = cd;
        offY = cy;
        offS = cs;
        qShift = cq - (stage === 1 ? qIn : -qIn);
        tB = tm;
        blendDur = 0.25;
      } else {
        ctl[id] = val;
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      pose();
      const cd = P.d;
      const cy = P.yh;
      const cq = P.q;
      const cs = P.sc;
      manual = false;
      ctl.pump = 0;
      ctl.pin = 0;
      pT = TIRE0;
      qIn = 0;
      offD = cd;
      offY = cy;
      offS = cs;
      qShift = cq - drvA.q;
      tB = tm;
      blendDur = 0.4;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const h = dt * speed;
      tm += h;
      if (manual && stage !== 0 && h > 0) stepPhys(h);
      apply();
    },
    view: { pos: [0.85, 2.35, 4.15], target: [0.02, 1.16, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
