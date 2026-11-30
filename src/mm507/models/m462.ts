// 462 체인 펌프 — 끝없는 사슬에 원판 열여덟이 같은 간격으로 달려 원통 속을 오르며 두 원판 사이 물을 밀어 올린다.
// 손잡이(위 바퀴) 각 θ = 45°·t(시계) 하나만 입력, 사슬은 길 위 거리 s0 = 0.2475·t 의 닫힌 식 하나.
// 설계표 docs/mm507-sheets/462.md · 키트 kit/k462.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { K462, chainLink462, chainPath462, flowArrow462, spokeWheel462 } from '../kit/k462';
import { zExt, zRod } from '../kit/k336';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/**
 * 물속 부품·물 점을 물보다 나중에 한 번 더 그려 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로.
 * 부품은 본 메시를 불투명으로 남겨 두고(그늘 계산에서 빠지면 뒤쪽 구멍·다리 그늘이 비쳐 보인다) 같은 모양의 겹쳐 그리기만 더한다. 점은 본 메시를 나중에 그린다.
 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Set<THREE.Mesh>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh === true) found.add(c as THREE.Mesh);
    });
  });
  for (const m of found) {
    const mat = m.material as THREE.Material;
    if (/dot|pocket|bucketAir/i.test(m.name)) {
      mat.transparent = true;
      m.renderOrder = 3;
      continue;
    }
    const over = mat.clone();
    over.transparent = true;
    let twin: THREE.Mesh;
    if (m instanceof THREE.InstancedMesh) {
      const im = new THREE.InstancedMesh(m.geometry, over, m.count);
      im.instanceMatrix = m.instanceMatrix; // 본 메시와 같은 자리표
      im.frustumCulled = false;
      twin = im;
    } else twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

const frac = (x: number): number => x - Math.floor(x);
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 물 덩어리: 속이 찬 상자 대신 여섯 면(얇은 판)으로 — 물속을 지나는 원판·물 점이 '박힘' 으로 잡히지 않게. 보이는 모습은 같다 */
function waterBox(name: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const cz = (z0 + z1) / 2;
  const faces: [THREE.BufferGeometry, number, number, number][] = [];
  const front = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  faces.push([front, cx, cy, z1]);
  faces.push([front.clone(), cx, cy, z0]);
  const top = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  top.rotateX(-Math.PI / 2);
  faces.push([top, cx, y1, cz]);
  faces.push([top.clone(), cx, y0, cz]);
  const side = new THREE.PlaneGeometry(z1 - z0, y1 - y0);
  side.rotateY(Math.PI / 2);
  faces.push([side, x1, cy, cz]);
  faces.push([side.clone(), x0, cy, cz]);
  for (const [geo, x, y, z] of faces) {
    const m = mesh(geo, mat);
    m.name = name;
    m.castShadow = false;
    m.position.set(x, y, z);
    grp.add(m);
  }
  return grp;
}

const XT = K462.XL; // 원통·왼쪽 가닥 x 0.134873
const ZC = K462.ZC;
const TUBE_BOT = 1.15;
const TUBE_TOP = 1.9;
const SLUG_LO = 1.112;
const SLUG_HI = 1.928;

export default function buildM462(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 물 바닥·둑·못 물 ──
  const pondFloor = mesh(boxGeo(-1.1, 1.25, 0.18, 0.21, -0.25, 0.55), paint(0x7a6448));
  pondFloor.name = 'pondFloor';
  const bankL = mesh(boxGeo(-1.95, -1.1, 0.18, 1.4, -0.25, 0.55), paint(0x7a6448));
  bankL.name = 'bankL';
  const bankR = mesh(boxGeo(1.25, 1.45, 0.18, 1.3, -0.25, 0.55), paint(0x7a6448));
  bankR.name = 'bankR';
  const pondWater = waterBox('pondWater', -1.098, 1.248, 0.212, 1.2, -0.24, 0.54, clearGlass(0x2f8fe0, 0.3));
  // 못 물 뒤를 막는 불투명 물빛 판 — 나무 뒤판이 비쳐 물이 보랏빛으로 보이지 않게
  const pondBack = mesh(boxGeo(-1.1, 1.25, 0.21, 1.199, -0.249, -0.245), paint(0x7cc0f2));
  pondBack.name = 'pondBack';
  pondBack.castShadow = false;
  const waterLine = mesh(boxGeo(-1.097, 1.247, 1.192, 1.2, 0.536, 0.5395), paint(0x1f6fd0));
  waterLine.name = 'waterLine';
  waterLine.castShadow = false;
  setMM(pondBack, { kind: 'flow' });
  setMM(pondWater, { kind: 'flow' });
  g.add(pondFloor, bankL, bankR, pondBack, pondWater, waterLine);

  // ── 뒤 기둥(구멍 둘) ──
  const postShape = shapeFrom([
    [0.37, 0.21],
    [0.53, 0.21],
    [0.53, 2.85],
    [0.37, 2.85]
  ]);
  postShape.holes.push(circlePath(K462.TOP[0], K462.TOP[1], 0.032), circlePath(K462.BOT[0], K462.BOT[1], 0.032));
  const post = mesh(zExt(postShape, -0.23, -0.1), wood(0x5a4028));
  post.name = 'post';
  g.add(post);

  // ── 축 둘(바퀴와 함께 돎) ──
  const shaftTop = mesh(zRod(0.03, -0.245, 0.5, 0, 0, 32), steel());
  shaftTop.name = 'shaftTop';
  shaftTop.position.set(K462.TOP[0], K462.TOP[1], 0);
  const shaftBottom = mesh(zRod(0.03, -0.245, 0.245, 0, 0, 32), steel());
  shaftBottom.name = 'shaftBottom';
  shaftBottom.position.set(K462.BOT[0], K462.BOT[1], 0);
  g.add(shaftTop, shaftBottom);

  // ── 살 바퀴 둘 ──
  const wheelTop = spokeWheel462('Top');
  wheelTop.position.set(K462.TOP[0], K462.TOP[1], ZC);
  const wheelBottom = spokeWheel462('Bottom');
  wheelBottom.position.set(K462.BOT[0], K462.BOT[1], ZC);
  g.add(wheelTop, wheelBottom);

  // ── 손잡이 크랭크 ──
  const crank = new THREE.Group();
  crank.name = 'crank';
  crank.position.set(K462.TOP[0], K462.TOP[1], 0);
  const crankArm = mesh(extrude(stadiumShape(0, 0, 0.26, 0, 0.06), 0.03), darkSteel());
  crankArm.name = 'crankArm';
  crankArm.position.z = 0.475;
  const handleGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.22, 20);
  handleGeo.rotateX(Math.PI / 2);
  const crankHandle = mesh(handleGeo, wood(0xc08a50));
  crankHandle.name = 'crankHandle';
  crankHandle.position.set(0.26, 0, 0.59);
  crank.add(crankArm, crankHandle);
  g.add(crank);

  // ── 사슬(고리 108) ──
  const chainMat = steel({ color: 0xd8dde2 });
  const chain = new THREE.InstancedMesh(chainLink462(), chainMat, K462.NL);
  chain.name = 'chain';
  chain.frustumCulled = false;
  chain.castShadow = true;
  chain.receiveShadow = true;
  g.add(chain);
  const chainMark = mesh(new THREE.SphereGeometry(0.006, 10, 8), steel({ color: 0xd8dde2 }));
  chainMark.name = 'chainMark';
  chainMark.position.set(K462.XR, 2.05, ZC);
  g.add(chainMark);

  // ── 원판 열여덟(17 + 빨강 하나) ──
  const diskGeo = new THREE.CylinderGeometry(0.168, 0.168, 0.025, 40);
  const disks = new THREE.InstancedMesh(diskGeo, wood(0xc98a3c), K462.ND - 1);
  disks.name = 'disks';
  disks.frustumCulled = false;
  disks.castShadow = true;
  disks.receiveShadow = true;
  g.add(disks);
  const diskMark = mesh(diskGeo, paint(0xd8432f));
  diskMark.name = 'diskMark';
  g.add(diskMark);

  // ── 원통(투명)·나팔 끝·윗테 ──
  const tubeGeo = lathe(tubeProfile(0.17, 0.195, TUBE_BOT, TUBE_TOP), 64);
  tubeGeo.translate(XT, 0, ZC);
  const tube = mesh(tubeGeo, clearGlass(0xdfeffc, 0.12));
  tube.name = 'tube';
  tube.castShadow = false;
  const mouthGeo = lathe(
    [
      [0.17, 1.152],
      [0.195, 1.152],
      [0.215, 1.11],
      [0.19, 1.11],
      [0.17, 1.152]
    ] as V2[],
    64
  );
  mouthGeo.translate(XT, 0, ZC);
  const tubeMouth = mesh(mouthGeo, clearGlass(0xdfeffc, 0.12));
  tubeMouth.name = 'tubeMouth';
  tubeMouth.castShadow = false;
  const ringGeo = lathe(tubeProfile(0.194, 0.225, 1.84, 1.9), 64);
  ringGeo.translate(XT, 0, ZC);
  const tubeRing = mesh(ringGeo, brass());
  tubeRing.name = 'tubeRing';
  g.add(tube, tubeMouth, tubeRing);

  // ── 물통(바닥 구멍·턱·오른쪽 벽·뒷벽) + 앞유리 ──
  const floorShape = shapeFrom([
    [-0.8, -0.38],
    [0.53, -0.38],
    [0.53, 0.08],
    [-0.8, 0.08]
  ]);
  floorShape.holes.push(circlePath(XT, -0.15, 0.17));
  const floorGeo = extrude(floorShape, 0.03);
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate(0, 1.915, 0);
  const box = mesh(
    merge([
      floorGeo,
      boxGeo(-0.8, -0.77, 1.93, 2.12, -0.08, 0.38),
      boxGeo(0.5, 0.53, 1.93, 2.28, -0.08, 0.38),
      boxGeo(-0.77, 0.5, 1.93, 2.28, -0.08, -0.05)
    ]),
    wood(0x8a6a48)
  );
  box.name = 'box';
  const boxGlass = mesh(boxGeo(-0.77, 0.5, 1.93, 2.28, 0.35, 0.38), clearGlass(0xcfe8ff, 0.05));
  boxGlass.name = 'boxGlass';
  boxGlass.castShadow = false;
  const boxBracket = mesh(boxGeo(0.38, 0.49, 1.94, 2.2, -0.102, -0.078), castIron());
  boxBracket.name = 'boxBracket';
  const boxLeg = mesh(boxGeo(-0.72, -0.6, 0.21, 1.9, 0.08, 0.22), wood(0x7a5a3a));
  boxLeg.name = 'boxLeg';
  const boxWater = waterBox('boxWater', -0.768, 0.498, 1.932, 2.14, -0.048, 0.348, clearGlass(0x2f8fe0, 0.5));
  setMM(boxWater, { kind: 'flow' });
  g.add(box, boxGlass, boxBracket, boxLeg, boxWater);

  // ── 물길(위·왼쪽이 열린 홈) ──
  const channel = mesh(
    merge([
      boxGeo(-1.95, -0.88, 1.398, 1.43, -0.1, 0.4),
      boxGeo(-1.95, -0.88, 1.43, 1.66, -0.1, -0.07),
      boxGeo(-1.95, -0.88, 1.43, 1.66, 0.37, 0.4),
      boxGeo(-0.91, -0.88, 1.43, 1.66, -0.07, 0.37)
    ]),
    wood(0x9a7448)
  );
  channel.name = 'channel';
  const channelWater = waterBox('channelWater', -1.948, -0.912, 1.432, 1.61, -0.068, 0.368, clearGlass(0x2f8fe0, 0.55));
  setMM(channelWater, { kind: 'flow' });
  g.add(channel, channelWater);

  // ── 물칸 여섯(원통 속 두 원판 사이의 물) ──
  // 속이 찬 기둥 대신 얇은 판(옆면 스물넷 조각 + 두 뚜껑)으로 — 물 점·사슬이 지나가도 '박힘' 으로 잡히지 않는다. 보이는 모습은 같다
  const NS = 24;
  const SR = 0.1685;
  const stripGeo = new THREE.PlaneGeometry(2 * SR * Math.sin(Math.PI / NS), 1);
  const capUp = new THREE.CircleGeometry(SR, 36);
  capUp.rotateX(-Math.PI / 2);
  const capDown = new THREE.CircleGeometry(SR, 36);
  capDown.rotateX(Math.PI / 2);
  const slugDark = clearGlass(0x1560d8, 0.65);
  const slugLight = clearGlass(0x63d2ff, 0.65);
  interface Slug { grp: THREE.Group; body: THREE.Group; mats: THREE.Mesh[]; top: THREE.Mesh; bot: THREE.Mesh }
  const slugs: Slug[] = [];
  for (let i = 0; i < 6; i++) {
    const grp = new THREE.Group();
    grp.name = `slug${i}`;
    grp.position.set(XT, 0, ZC);
    const body = new THREE.Group();
    body.name = `slug${i}`;
    const parts: THREE.Mesh[] = [];
    for (let k = 0; k < NS; k++) {
      const phi = (2 * Math.PI * k) / NS;
      const rr = SR * Math.cos(Math.PI / NS);
      const m = mesh(stripGeo.clone(), slugDark);
      m.rotation.y = phi;
      m.position.set(rr * Math.sin(phi), 0, rr * Math.cos(phi));
      parts.push(m);
      body.add(m);
    }
    const top = mesh(capUp, slugDark);
    const bot = mesh(capDown, slugDark);
    for (const m of [top, bot, ...parts]) {
      m.name = `slug${i}`;
      m.castShadow = false;
    }
    grp.add(body, top, bot);
    slugs.push({ grp, body, mats: [...parts, top, bot], top, bot });
    g.add(grp);
  }

  // ── 물 점 64(표시용) ──
  const dotGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const dotMat = glow(0xd8f2ff, 0.6);
  const mkDots = (n: number): THREE.Mesh[] => {
    const a: THREE.Mesh[] = [];
    for (let j = 0; j < n; j++) {
      const m = mesh(dotGeo, dotMat);
      m.name = 'waterDots';
      setMM(m, { kind: 'flow' });
      m.castShadow = false;
      a.push(m);
      g.add(m);
    }
    return a;
  };
  const dotsIn = mkDots(8);
  const dotsTube = mkDots(16);
  const dotsBox = mkDots(8);
  const dotsFall = mkDots(24);
  const dotsChan = mkDots(8);

  // ── 화살표 ──
  const flowUp = flowArrow462([v(-0.16, 1.35, 0.55), v(-0.16, 1.75, 0.55)], 0x2f7fd8);
  flowUp.name = 'flowUp';
  const flowOut = flowArrow462([v(-1.15, 1.85, 0.55), v(-1.55, 1.78, 0.55)], 0x2f7fd8);
  flowOut.name = 'flowOut';
  const rot = rotArrow(0.42, false);
  rot.name = 'rotArrow';
  rot.position.set(K462.TOP[0], K462.TOP[1], 0.4);
  g.add(flowUp, flowOut, rot);

  // ── 이름표 아홉(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('위 바퀴', v(-0.5, 2.85, 0.6)), 'hubTop'),
    leaderTo(tag('아래 바퀴', v(1.45, 0.45, 0.75)), 'hubBottom'),
    leaderTo(tag('사슬', v(1.35, 2.05, 0.6)), 'chainMark'),
    leaderTo(tag('원판', v(1.45, 1.5, 0.6)), 'diskMark'),
    leaderTo(tag('원통', v(-0.45, 1.62, 0.7)), 'tubeRing'),
    leaderTo(tag('물칸', v(-0.55, 1.15, 0.7)), 'slug2'),
    leaderTo(tag('물통', v(-1.15, 2.45, 0.6)), 'box'),
    leaderTo(tag('물길', v(-1.6, 1.05, 0.75)), 'channel'),
    leaderTo(tag('손잡이', v(1.45, 2.95, 0.6)), 'crankHandle')
  );

  crispInWater(g, ['disks', 'diskMark', 'chain', 'wheelBottom', 'shaftBottom', 'waterDots']);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const dummy = new THREE.Object3D();
  const qz = new THREE.Quaternion();
  const qx = new THREE.Quaternion();
  const AX = v(1, 0, 0);
  const AZ = v(0, 0, 1);
  let s0 = 0;

  const apply = (): void => {
    const theta = (Math.PI / 4) * t;
    s0 = (K462.RC * Math.PI * t) / 4;
    for (const o of [wheelTop, wheelBottom, crank, shaftTop, shaftBottom]) o.rotation.z = -theta;

    // 사슬 고리 108
    qx.setFromAxisAngle(AX, Math.PI / 2);
    for (let i = 0; i < K462.NL; i++) {
      const p = chainPath462(s0 + K462.PITCH * (i + 0.5));
      qz.setFromAxisAngle(AZ, p.gamma);
      if (i % 2 === 1) qz.multiply(qx);
      dummy.position.set(p.x, p.y, ZC);
      dummy.quaternion.copy(qz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      chain.setMatrixAt(i, dummy.matrix);
    }
    chain.instanceMatrix.needsUpdate = true;

    // 원판 열여덟(m = 0 은 빨강)
    for (let m = 0; m < K462.ND; m++) {
      const p = chainPath462(s0 + K462.DISK_GAP * m);
      if (m === 0) {
        diskMark.position.set(p.x, p.y, ZC);
        diskMark.rotation.set(0, 0, p.gamma - Math.PI / 2);
      } else {
        dummy.position.set(p.x, p.y, ZC);
        dummy.rotation.set(0, 0, p.gamma - Math.PI / 2);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        disks.setMatrixAt(m - 1, dummy.matrix);
      }
    }
    disks.instanceMatrix.needsUpdate = true;

    // 물칸 여섯
    const e = mod(s0, K462.DISK_GAP);
    const n = Math.floor(s0 / K462.DISK_GAP);
    const yd = (j: number): number => 0.75 + e + K462.DISK_GAP * j;
    for (let i = 0; i < 6; i++) {
      const lo = Math.max(yd(i) + 0.0145, SLUG_LO);
      const hi = Math.min(yd(i + 1) - 0.0145, SLUG_HI);
      const sl = slugs[i]!;
      if (hi - lo < 0.002) {
        sl.grp.visible = false;
        continue;
      }
      sl.grp.visible = true;
      sl.body.scale.set(1, hi - lo, 1);
      sl.body.position.y = (lo + hi) / 2;
      sl.top.position.y = hi;
      sl.bot.position.y = lo;
      const mat = (((i - n) % 2) + 2) % 2 === 0 ? slugDark : slugLight;
      for (const m of sl.mats) m.material = mat;
    }

    // 원통으로 들어오는 물(8)
    const pA = v(-0.25, 0.98, 0.36);
    const pB = v(0.02, 1.0, 0.36);
    const pC = v(0.13, 1.12, 0.15);
    const lAB = pA.distanceTo(pB);
    const lBC = pB.distanceTo(pC);
    dotsIn.forEach((m, j) => {
      const d = frac(j / 8 + t / 1.6) * (lAB + lBC);
      if (d < lAB) m.position.lerpVectors(pA, pB, d / lAB);
      else m.position.lerpVectors(pB, pC, (d - lAB) / lBC);
    });

    // 원통 속(16, 사슬과 같은 빠르기로 오름)
    dotsTube.forEach((m, j) => {
      const y = 1.12 + mod(0.2475 * t + 0.0505 * j, 0.808);
      m.position.set(XT + (j % 2 === 0 ? -0.09 : 0.09), y, ZC + (0.07 * ((j % 4) - 1.5)) / 1.5);
      let hide = false;
      for (let k = 0; k <= 6; k++) if (Math.abs(y - yd(k)) < 0.03) hide = true;
      m.visible = !hide;
    });

    // 물통 속(8)
    dotsBox.forEach((m, j) => {
      m.position.set(0.05 - 0.8 * frac(j / 8 + t / 2.4), 2.04, 0.08 + 0.14 * (j % 2));
    });

    // 턱을 넘어 떨어지는 물(24)
    dotsFall.forEach((m, idx) => {
      const j = idx % 8;
      const q = Math.floor(idx / 8);
      const tau = 0.34 * frac(j / 8 + q / 24 + t / 0.34);
      const y = 2.13 - 4.9 * tau * tau;
      m.position.set(-0.79 - 0.7 * tau, y, 0.05 + 0.1 * q);
      m.visible = y > 1.61;
    });

    // 물길(8)
    dotsChan.forEach((m, j) => {
      m.position.set(-1.05 - 0.88 * frac(j / 8 + t / 1.8), 1.58, 0.05 + 0.2 * (j % 2));
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.3, 1.9, 6.5], target: [-0.3, 1.7, 0.15] },
    notes: () => [
      { label: '손잡이', value: '여덟 초에 한 바퀴(시계 방향)' },
      { label: '바퀴가 한 번 돌면', value: '원판 여섯이 지나감' },
      { label: '올라간 물칸', value: String(Math.floor(s0 / K462.DISK_GAP)) + '칸째' },
      { label: '사슬', value: '끝없는 고리 하나, 원판 열여덟' },
      {
        label: '메모',
        value: '원판이 원통 안벽에 꼭 맞아 두 원판 사이의 물이 두레박처럼 갇힌 채 올라간다. 칸이 끊이지 않고 이어지므로 물이 계속 나온다'
      },
      {
        label: '메모',
        value: '힘은 위쪽 바퀴에 준다. 살 끝의 갈래가 원판과 원판 사이의 사슬을 받쳐 돌린다. 아래 바퀴는 사슬이 되돌아오게만 한다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
