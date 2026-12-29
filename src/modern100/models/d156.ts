// 156 채소 물기 털이 — 손잡이의 큰 기어가 작은 기어를 물아 바구니를 3배 빨리 돌리고, 물방울이 구멍으로 곧게 나간다.
// 설계표 docs/modern100-sheets/156.md · 식은 kit/k156.ts. 자동 T = 6초, 조작 돌리기는 모든 단계에서 빠르기만 정한다.
// 덮개는 테와 축 받이만 남겼고, 1·2단계에서는 시청자 쪽 반을 잘라 속을 보인다(잘린 면 살구색). 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, meshAngle, rotArrow, setMM, spurGear, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, ringGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k156';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 작은 삼각형(d107 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

/** 힘 화살표(몸통·촉을 따로 두고 길이를 scale 로 정한다) */
function makeArrow(name: string, color: number): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${name}Head`);
  for (const me of [shaft, head]) {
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
function setArrow(grp: THREE.Group, len: number): void {
  const h = Math.min(0.07, Math.max(0.02, 0.5 * len));
  const s = Math.max(0.001, len - h);
  const shaft = grp.children[0] as THREE.Mesh;
  const head = grp.children[1] as THREE.Mesh;
  shaft.scale.set(1, s, 1);
  shaft.position.y = s / 2;
  head.scale.set(1, h, 1);
  head.position.y = s + h / 2;
}

const CUT_FACE = 0xf5c9a2;

export default function buildD156(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.0));

  // ───────────── 재질 ─────────────
  const matBowl = paint(0xe8e4da, { roughness: 0.5, metalness: 0 });
  const matCut = paint(CUT_FACE, { roughness: 0.6, metalness: 0 });
  const matDark = paint(0x2a2f36, { roughness: 0.6, metalness: 0 });
  const matAxle = paint(0x6f7a84, { roughness: 0.45, metalness: 0.3 });
  const matBasket = paint(0x4f8f5f, { roughness: 0.55, metalness: 0 });
  const matWater = paint(0x6fa8dc, { roughness: 0.25, metalness: 0 });
  const matVegA = paint(0x5fae4e, { roughness: 0.6, metalness: 0 });
  const matVegB = paint(0x7cc25a, { roughness: 0.6, metalness: 0 });

  // ───────────── 외통(고정 — 온전판과 절단판 둘 다 만들어 단계에 따라 고른다) ─────────────
  const bowlFoot = named(mesh(cylGeo('y', 0.30, 0.18, 0.24, K.O[0], K.O[1]), paint(0x4a4f55, { roughness: 0.6 })), 'bowlFoot');
  const bowlBottom = named(mesh(ringGeo(0, 0.70, 0.24, 0.27, 0, 360), matBowl), 'bowlBottom');
  const bowlBottomCut = named(mesh(ringGeo(0, 0.70, 0.24, 0.27, 180, 360), matBowl), 'bowlBottomCut');
  const bowlWall = named(mesh(ringGeo(0.70, 0.75, 0.24, 0.76, 0, 360), matBowl), 'bowlWall');
  const bowlWallCut = named(mesh(ringGeo(0.70, 0.75, 0.24, 0.76, 180, 360), matBowl), 'bowlWallCut');
  const pool = named(mesh(cylGeo('y', 0.55, 0.27, 0.29, K.O[0], K.O[1]), matWater), 'pool');
  const poolCut = named(mesh(ringGeo(0, 0.55, 0.27, 0.29, 180, 360), matWater), 'poolCut');
  for (const m of [bowlBottom, bowlBottomCut, bowlWall, bowlWallCut, poolCut]) m.position.set(K.O[0], 0, K.O[1]);
  const cutFaceWall1 = named(mesh(boxGeo(K.O[0] + 0.70, K.O[0] + 0.75, 0.24, 0.76, K.O[1] - 0.003, K.O[1] + 0.003), matCut), 'cutFaceWall1');
  const cutFaceWall2 = named(mesh(boxGeo(K.O[0] - 0.75, K.O[0] - 0.70, 0.24, 0.76, K.O[1] - 0.003, K.O[1] + 0.003), matCut), 'cutFaceWall2');
  const cutFaceFloor = named(mesh(boxGeo(K.O[0] - 0.70, K.O[0] + 0.70, 0.24, 0.29, K.O[1] - 0.003, K.O[1] + 0.003), matCut), 'cutFaceFloor');
  cutFaceWall1.visible = false;
  cutFaceWall2.visible = false;
  cutFaceFloor.visible = false;
  g.add(bowlFoot, bowlBottom, bowlBottomCut, bowlWall, bowlWallCut, pool, poolCut, cutFaceWall1, cutFaceWall2, cutFaceFloor);

  // ───────────── 뚜껑 테 · 팔 · 축 받이(고정 — 덮개의 테만 남긴 것) ─────────────
  const lidRing = named(mesh(ringGeo(0.60, 0.75, 0.81, 0.84, 0, 360), matBowl), 'lidRing');
  lidRing.position.set(K.O[0], 0, K.O[1]);
  const lidBridge = named(mesh(boxGeo(-0.90, -0.44, 0.84, 0.87, K.O[1] - 0.05, K.O[1] + 0.05), matBowl), 'lidBridge');
  const lidCollar = named(mesh(ringGeo(0.072, 0.10, 0.818, 0.84, 0, 360), matBowl), 'lidCollar'); // 아랫면 0.818 — 큰 기어 이 윗면 0.815 와 0.003 틈(0.81 이하면 기어 몸통이 통에 박힘)
  lidCollar.position.set(K.O[0], 0, K.O[1]);
  g.add(lidRing, lidBridge, lidCollar);

  // ───────────── 손잡이 묶음(crankG — rotation.y 로 돈다, 중심 C) ─────────────
  const crankG = named(new THREE.Group(), 'crankG');
  crankG.position.set(K.C[0], 0, K.C[1]);
  const gearBig = spurGear(30, 0.01, { width: 0.035, driver: true });
  gearBig.rotation.x = -Math.PI / 2;
  gearBig.position.y = 0.7975;
  const axle = named(mesh(cylGeo('y', 0.015, 0.87, 0.95, 0, 0), matAxle), 'axle');
  const crankArm = named(mesh(boxGeo(0.015, K.HANDLE_R - 0.03, 0.915, 0.945, -0.015, 0.015), matDark), 'crankArm');
  const knob = named(mesh(cylGeo('y', 0.03, 0.90, 0.96, K.HANDLE_R, 0), matDark), 'knob');
  crankG.add(gearBig, axle, crankArm, knob);
  g.add(crankG);

  // ───────────── 바구니 묶음(basketG — rotation.y 로 큰 기어와 반대로 돈다, 중심 O) ─────────────
  const basketG = named(new THREE.Group(), 'basketG');
  basketG.position.set(K.O[0], 0, K.O[1]);
  const pinion = spurGear(10, 0.01, { width: 0.035 });
  // 맞물림 위상: 큰 기어의 로컬 각이 0일 때 작은 기어가 물려야 하는 각. 눕힌 기어의 제자리 회전은 z 축(Euler XYZ 에서
  // y 는 기어를 기울인다 — shots/md/d156/euler_test.mjs 로 확인). 부모 basketG 가 회전을 얹는다.
  pinion.rotation.set(-Math.PI / 2, 0, -meshAngle([K.C[0], K.C[1]], 30, 0, [K.O[0], K.O[1]], 10));
  pinion.position.y = 0.7975;
  const hubTube = named(mesh(cylGeo('y', 0.045, 0.30, 0.755, 0, 0), matAxle), 'hubTube');
  const basketBottom = named(mesh(cylGeo('y', 0.53, 0.30, 0.33, 0, 0), matBasket), 'basketBottom');
  basketG.add(pinion, hubTube, basketBottom);
  const wallArcs: THREE.Mesh[] = [];
  for (let k = 0; k < 6; k++) {
    const centre = k * 60;
    const arc = named(mesh(ringGeo(0.53, 0.56, 0.30, 0.72, centre - 18, centre + 18), matBasket), `basketWall${k}`);
    wallArcs.push(arc);
    basketG.add(arc);
  }
  interface Veg {
    mesh: THREE.Mesh;
  }
  const veggies: Veg[] = [];
  const vegSpec: Array<{ x: number; z: number; y: number; r: number; sy: number; mat: THREE.Material }> = [
    { x: 0.15, z: 0.05, y: 0.42, r: 0.12, sy: 0.75, mat: matVegA },
    { x: -0.20, z: -0.12, y: 0.40, r: 0.10, sy: 0.7, mat: matVegB },
    { x: 0.05, z: -0.18, y: 0.41, r: 0.11, sy: 0.7, mat: matVegA },
    { x: -0.10, z: 0.15, y: 0.39, r: 0.09, sy: 0.7, mat: matVegB },
    { x: 0.28, z: -0.08, y: 0.40, r: 0.10, sy: 0.7, mat: matVegA }
  ];
  for (let i = 0; i < vegSpec.length; i++) {
    const s = vegSpec[i]!;
    const lump = named(mesh(new THREE.SphereGeometry(s.r, 16, 12), s.mat), `veggie${i}`);
    lump.scale.y = s.sy;
    lump.position.set(s.x, s.y, s.z);
    basketG.add(lump);
    veggies.push({ mesh: lump });
  }
  g.add(basketG);

  // ───────────── 물방울 4알(세계 좌표로 그린다) ─────────────
  const drops: THREE.Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    const d = named(mesh(new THREE.SphereGeometry(0.018, 12, 10), matWater), `drop${k}`);
    g.add(d);
    drops.push(d);
  }

  // ───────────── 힘 화살표 ─────────────
  const rotA = rotArrow(0.11, false); // 손잡이가 도는 방향(크랭크 축 = 수직 — 화살표를 눕혀 수평 링으로)
  rotA.position.set(K.C[0], 0.96, K.C[1]);
  rotA.rotation.x = -Math.PI / 2;
  g.add(rotA);
  const flyWrap = named(new THREE.Group(), 'flyWrap'); // 방울0 옆에서 바깥 방향(ψ)
  const flyA = makeArrow('flyArrow', 0x2f7fd8);
  flyA.rotation.z = -Math.PI / 2;
  setArrow(flyA, 0.12);
  flyWrap.add(flyA);
  g.add(flyWrap);

  // ───────────── 지시선 끝 표식 ─────────────
  const tKnob = addTip('t_knob', knob, K.HANDLE_R, 0.975, 0); // 죽삭 위(죽삭 y 0.90~0.96, 묶음 로컬)
  const tGearBig = addTip('t_gearBig', gearBig, 0.1, 0, 0.02);
  const tBridge = addTip('t_bridge', g, -0.67, 0.855, K.O[1]); // 뚜껑 팔 중간(팔 x −0.90~−0.44 · y 0.84~0.87)
  const tPinion = addTip('t_pinion', pinion, 0.04, 0, 0);
  const tBasket = addTip('t_basket', basketG, 0.545 * Math.cos(240 * K.DEG), 0.5, 0.545 * Math.sin(240 * K.DEG)); // 240° = 벽 호 가운데
  const tDrop0 = addTip('t_drop0', drops[0]!, 0, 0.022, 0);
  const tHole = addTip('t_hole', basketG, 0.545 * Math.cos(270 * K.DEG), 0.55, 0.545 * Math.sin(270 * K.DEG)); // 270° = 남는 쪽 홈 가운데
  const tBowl = addTip('t_bowl', g, K.O[0] + 0.725, 0.5, K.O[1] - 0.3);
  const tPool = addTip('t_pool', g, K.O[0] + 0.545 * Math.cos(315 * K.DEG), 0.3, K.O[1] + 0.545 * Math.sin(315 * K.DEG)); // 모인 물이 보이는 틈(홈 0.53~0.56) 안, 남는 쪽 315°

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '손잡이', target: tKnob, k: 0.6, x: -0.85, y: 1.15, z: 0.5 },
    { st: 0, text: '큰 기어', target: tGearBig, k: 0.6, x: -1.0, y: 1.0, z: -0.35 },
    { st: 0, text: '바구니', target: tBasket, k: 0.6, x: 0.55, y: 1.05, z: 0.65 },
    { st: 0, text: '외통', target: tBowl, k: 0.6, x: 0.9, y: 0.85, z: -0.5 },
    { st: 1, text: '손잡이', target: tKnob, k: 0.5, x: -0.85, y: 1.2, z: 0.55 },
    { st: 1, text: '큰 기어', target: tGearBig, k: 0.5, x: -1.05, y: 1.05, z: -0.3 },
    { st: 1, text: '작은 기어', target: tPinion, k: 0.5, x: 0.15, y: 1.05, z: 0.35 },
    { st: 1, text: '뚜껑 팔', target: tBridge, k: 0.5, x: -0.7, y: 1.3, z: -0.45 },
    { st: 2, text: '물방울', target: tDrop0, k: 0.44, x: 0.48, y: 0.86, z: 0.49 }, // (0.75, 0.85, 0.4) 은 2단계 카메라(fov 40) 에서 오른쪽 끝이 잘려 NDC x 0.91 — 틀 안으로 옮김
    { st: 2, text: '바구니 구멍', target: tHole, k: 0.44, x: 0.35, y: 0.95, z: -0.35 },
    { st: 2, text: '모인 물', target: tPool, k: 0.44, x: 0.3, y: 0.6, z: 0.55 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader156');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    const target = d.target ?? noLeader;
    w.add(leaderTo(sp, target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let turn = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  interface Blend {
    u: number;
    t0: number;
  }
  let blend: Blend | null = null;
  let curU = 0;
  let thetaBAcc = 0;
  let thetaHAcc = 0;
  let offB = 0;
  let offH = 0;

  const setCutStage = (): void => {
    const cut = stage >= 1;
    bowlBottom.visible = !cut;
    bowlWall.visible = !cut;
    pool.visible = !cut;
    bowlBottomCut.visible = cut;
    bowlWallCut.visible = cut;
    poolCut.visible = cut;
    cutFaceWall1.visible = cut;
    cutFaceWall2.visible = cut;
    cutFaceFloor.visible = cut;
    // 바구니는 돌아서 절단면을 못 지키므로 바닥은 통째로, 벽·채소는 apply() 에서 매 프레임 세계 z > O.z 쪽을 숨긴다
    basketBottom.visible = true;
  };

  const apply = (): void => {
    let u: number;
    if (manual) {
      u = turn / 100;
    } else if (blend === null) {
      u = K.uAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        offB = thetaBAcc - K.thetaB(tm);
        offH = thetaHAcc - K.thetaH(tm);
        blend = null;
        u = K.uAt(tm);
      } else {
        u = K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
      }
    }
    curU = u;
    let thetaBShow: number;
    let thetaHShow: number;
    if (manual || blend !== null) {
      thetaBShow = thetaBAcc;
      thetaHShow = thetaHAcc;
    } else {
      thetaBShow = K.thetaB(tm) + offB;
      thetaHShow = K.thetaH(tm) + offH;
    }

    crankG.rotation.y = -thetaHShow * K.DEG;
    basketG.rotation.y = thetaBShow * K.DEG;

    // 절단 단계: 바구니 벽·채소의 가림 판정은 세계 좌표로 한다(바구니가 돌아도 절단면 z = O.z 가 고정)
    const cut = stage >= 1;
    for (let k = 0; k < wallArcs.length; k++) {
      const worldCentre = K.mod(k * 60 - thetaBShow, 360);
      // 호 전체(±18°)가 남는 쪽(180~360)에 들 때만 — 0° 나 180° 근처는 호가 절단면을 넘는다
      wallArcs[k]!.visible = !cut || (worldCentre >= 198 && worldCentre <= 342);
    }
    const sinB = Math.sin(thetaBShow * K.DEG);
    const cosB = Math.cos(thetaBShow * K.DEG);
    for (let i = 0; i < veggies.length; i++) {
      const s = vegSpec[i]!;
      const worldZrel = -s.x * sinB + s.z * cosB; // Ry(θb) : z' = −x sinθ + z cosθ
      veggies[i]!.mesh.visible = !cut || worldZrel <= 0;
    }

    const gFly = K.clamp((u - 2 / 3) * 3, 0, 1);
    const s2 = K.clamp((gFly - 0.6) / 0.4, 0, 1);
    let bestK = 0;
    let bestCos = -9;
    const poses = [];
    for (let k = 0; k < drops.length; k++) {
      const p = K.dropPose(k, thetaBShow, gFly, s2);
      drops[k]!.position.set(p.x, p.y, p.z);
      poses.push(p);
      const c = Math.cos(p.psi * K.DEG);
      if (c > bestCos) {
        bestCos = c;
        bestK = k;
      }
    }

    rotA.visible = u > 0.02;
    const p0 = poses[bestK]!;
    flyWrap.visible = gFly > 0.2;
    if (flyWrap.visible) {
      flyWrap.position.set(p0.x, p0.y, p0.z);
      flyWrap.rotation.y = -p0.psi * K.DEG;
    }

    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    setCutStage();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = curU;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '손잡이 각', value: `${(K.mod(thetaHAcc, 360)).toFixed(0)}°` });
    out.push({ label: '바구니 빠르기', value: `${((K.WMAX * u) / 360).toFixed(2)} 회전/초` });
    out.push({ label: '잇수비', value: '1:3' });
    out.push({ label: '물방울', value: `${Math.round(K.clamp((u - 2 / 3) * 3, 0, 1) * 100)}%` });
    const phase = manual ? (u > 0.02 ? '돌리는 중' : '멈춤') : c < 2 ? '돌리는 중' : c < 4 ? '최고 속도' : u > 0.02 ? '감속' : '멈춤';
    out.push({ label: '단계', value: phase });
    const principle = [
      '손잡이의 큰 기어가 작은 기어를 물아 바구니를 손보다 3배 빨리 돌려요.',
      '빨리 돌면 물은 중심에서 밀려나 벽 구멍으로 곧게 나가요.',
      '나간 물은 외통 벽을 타고 내려와 바닥에 모여요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '덮개는 테와 축 받이만 남겼어요 — 기어와 물이 보이게요.' });
    out.push({ label: '메모', value: '바구니 구멍을 세로 홈 여섯으로 줄이고 바닥 구멍은 뺐어요.' });
    out.push({ label: '메모', value: '구멍-외통 틈을 실물보다 넓게 0.14 로 그렸어요. 물방울은 구멍을 따라 나온 뒤 곧게 날아가요. 연한 파랑은 물이에요.' });
    out.push({ label: '메모', value: '돌리는 법은 손잡이·줄·펌프가 있는데 손잡이를 골랐어요. 손을 떼면 실물은 손잡이가 멈추지만 모형은 기어가 맞물린 채 같이 돌아요. 빠르기는 모형 값이에요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 돌리면 바구니가 3배 빨리 돌아요. 물방울이 옆으로 곧게 날아가요.', view: { pos: [0.95, 1.65, 2.45], target: [-0.2, 0.55, 0.05] } },
      { id: 'gear', label: '기어', hint: '큰 기어 30니가 작은 기어 10니를 물면 바구니 축이 손보다 3배 빨라져요.', view: { pos: [-0.1, 1.35, 1.35], target: [-0.42, 0.82, 0.1] } },
      { id: 'water', label: '물', hint: '빨리 돌 때 물은 중심에서 밀려나 구멍으로 나가고, 외통 벽을 타고 아래로 모여요.', view: { pos: [0.7, 1.95, 1.85], target: [-0.25, 0.4, 0.1] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '돌리기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '멈춤', values: { turn: 0 } },
      { label: '반', values: { turn: 50 } },
      { label: '최고', values: { turn: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      if (!manual) {
        thetaBAcc = K.thetaB(tm) + offB;
        thetaHAcc = K.thetaH(tm) + offH;
        blend = null;
      }
      manual = true;
      turn = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        offB = thetaBAcc - K.thetaB(tm);
        offH = thetaHAcc - K.thetaH(tm);
        manual = false;
        blend = null;
      } else {
        blend = { u: turn / 100, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const dts = dt * speed;
      tm += dts;
      let u: number;
      if (manual) {
        u = turn / 100;
      } else if (blend !== null) {
        const k = K.smooth((tm - blend.t0) / 0.6);
        u = k >= 1 ? K.uAt(tm) : K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
      } else {
        u = K.uAt(tm);
      }
      thetaBAcc += K.WMAX * u * dts;
      thetaHAcc += (K.WMAX * u * dts) / K.RATIO;
      apply();
    },
    view: { pos: [0.95, 1.65, 2.45], target: [-0.2, 0.55, 0.05] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
