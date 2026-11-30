// 375 가장자리 맷돌(에지 러너) — 손잡이를 돌리면 작은 세로 베벨(16)이 큰 가로 베벨(36)을 돌려 세로 축이 4/9 빠르기로 돌고,
// 축에 이어진 두 맷돌 바퀴가 둥근 통 바닥 위를 미끄러짐 없이 구른다(공전 φ, 자전 = −(0.30/0.28)·φ). 입력은 손잡이 각 하나뿐.
// 설계표 docs/mm507-sheets/375.md (베벨은 kit/k200.ts 의 bevel200 을 읽기만)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { bevel200 } from '../kit/k200';
import { castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, hexPrism, lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

const ZC = 0.275;
const Y_IN = 1.386; // 가로 입력 축 높이 = 베벨 꼭짓점 높이
const Y_ARM = 0.582; // 바퀴 축 높이 = 통 바닥 0.30 + 바퀴 반지름 0.28 + 틈 0.002
const R_W = 0.28;
const R_O = 0.30;
const M = 0.022;
const N_V = 16;
const N_H = 36;
const DELTA_H = Math.atan(N_H / N_V);
const DELTA_V = Math.atan(N_V / N_H);
const RATIO = N_V / N_H;
const SPIN = R_O / R_W;
const WOOD = 0x7a5a3a;

/** 축이 x 인 회전체(프로파일 y 를 +x 로) */
function xLathe(profile: [number, number][], segs = 36): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 상자 [x0,x1]×[y0,y1]×[z0,z1] */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const gm = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  gm.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return gm;
}

/** 틀(바깥 그룹): 로컬 X·Y·Z 가 세계 방향 X·Y·Z 를 보게 */
function frameAt(pos: [number, number, number], X: THREE.Vector3, Y: THREE.Vector3, Z: THREE.Vector3): THREE.Group {
  const w = new THREE.Group();
  w.position.set(...pos);
  w.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  return w;
}

export default function buildM375(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 바닥판 · 둥근 통 ──
  const basePlate = mesh(box(-0.8, 0.8, 0.178, 0.24, -0.24, 0.79), wood(WOOD));
  basePlate.name = 'basePlate';
  g.add(basePlate);

  const panGeo = lathe(
    [
      [0, 0.236],
      [0.46, 0.236],
      [0.5, 0.44],
      [0.48, 0.44],
      [0.42, 0.3],
      [0.14, 0.3],
      [0.14, 0.36],
      [0, 0.36]
    ],
    96
  );
  panGeo.translate(0, 0, ZC);
  const panMat = castIron().clone();
  panMat.transparent = true;
  panMat.opacity = 0.62;
  panMat.depthWrite = false;
  const pan = mesh(panGeo, panMat);
  pan.name = 'pan';
  g.add(pan);

  // ── 틀: 기둥 둘 · 가로대 ──
  const postL = mesh(box(-0.738, -0.662, 0.238, 1.078, 0.225, 0.325), wood(WOOD));
  postL.name = 'postL';
  g.add(postL);

  // 오른쪽 기둥: 가로 축 구멍 0.036 (프로파일 (−z, y) 를 x 로 압출)
  const sR = new THREE.Shape();
  sR.moveTo(-0.325, 0.238);
  sR.lineTo(-0.225, 0.238);
  sR.lineTo(-0.225, 1.55);
  sR.lineTo(-0.325, 1.55);
  sR.closePath();
  sR.holes.push(circlePath(-ZC, Y_IN, 0.036));
  const postRGeo = extrude(sR, 0.076, 0, 32);
  postRGeo.rotateY(Math.PI / 2);
  postRGeo.translate(0.7, 0, 0);
  const postR = mesh(postRGeo, wood(WOOD));
  postR.name = 'postR';
  g.add(postR);

  // 가로대: 세로 축 구멍 0.047 (프로파일 (x, −z) 를 y 로 압출)
  const sC = new THREE.Shape();
  sC.moveTo(-0.74, -0.335);
  sC.lineTo(0.74, -0.335);
  sC.lineTo(0.74, -0.215);
  sC.lineTo(-0.74, -0.215);
  sC.closePath();
  sC.holes.push(circlePath(0, -ZC, 0.047));
  const crossGeo = extrude(sC, 0.08, 0, 48);
  crossGeo.rotateX(-Math.PI / 2);
  crossGeo.translate(0, 1.04, 0);
  const crossbar = mesh(crossGeo, wood(WOOD));
  crossbar.name = 'crossbar';
  g.add(crossbar);

  // ── 세로 축(+ 노란 표시) ──
  const vShaft = mesh(lathe(rodProfile(0.045, 0.358, 1.34, 0.002, 0.003), 40), steel());
  vShaft.name = 'vShaft';
  vShaft.position.set(0, 0, ZC);
  const shaftMark = mesh(new THREE.BoxGeometry(0.02, 0.1, 0.012), paint(0xf2b619));
  shaftMark.name = 'vShaftMark';
  shaftMark.position.set(0, 0.9, 0.045);
  vShaft.add(shaftMark);
  g.add(vShaft);

  // ── 베벨 둘 ──
  const frameH = frameAt([0, 1.21, ZC], v(1, 0, 0), v(0, 0, -1), v(0, 1, 0));
  const bevelHG = bevel200(N_H, M, DELTA_H, { face: 0.12, bore: 0.045, marker: 'web' });
  bevelHG.name = 'bevelHG';
  (bevelHG.children[0] as THREE.Mesh).name = 'bevelH';
  frameH.add(bevelHG);
  g.add(frameH);

  const frameV = frameAt([0.396, Y_IN, ZC], v(0, -1, 0), v(0, 0, 1), v(-1, 0, 0));
  const bevelVG = bevel200(N_V, M, DELTA_V, { face: 0.12, bore: 0.035, hubR: 0.07, driver: true, marker: 'rim' });
  bevelVG.name = 'bevelVG';
  (bevelVG.children[0] as THREE.Mesh).name = 'bevelV';
  frameV.add(bevelVG);
  g.add(frameV);

  // ── 가로 입력 축 · 칼라 · 표시 ──
  const inputShaft = mesh(xLathe(rodProfile(0.035, 0.236, 0.95, 0.002, 0.003), 32), steel());
  inputShaft.name = 'inputShaft';
  inputShaft.position.set(0, Y_IN, ZC);
  const inMark = mesh(new THREE.BoxGeometry(0.03, 0.012, 0.012), paint(0xf2b619));
  inMark.name = 'inputMark';
  inMark.position.set(0.57, 0.035, 0);
  inputShaft.add(inMark);
  g.add(inputShaft);
  const collars = mesh(
    merge([xLathe(rodProfile(0.06, 0.622, 0.664, 0.002, 0.002), 32), xLathe(rodProfile(0.06, 0.736, 0.778, 0.002, 0.002), 32)]),
    steel()
  );
  collars.name = 'inputCollars';
  collars.position.set(0, Y_IN, ZC);
  g.add(collars);

  // ── 손잡이 크랭크(축 끝에 고정) ──
  const crankG = new THREE.Group();
  crankG.position.set(0, Y_IN, ZC);
  const armGeo = box(0.86, 0.9, 0, 0.2, -0.02, 0.02); // 반지름 방향 = +y
  const handleGeo = xLathe(rodProfile(0.02, 0.88, 1.02, 0.002, 0.004), 24);
  handleGeo.translate(0, 0.2, 0);
  const crank = mesh(merge([armGeo, handleGeo]), steel());
  crank.name = 'crank';
  crankG.add(crank);
  g.add(crankG);

  // ── 바퀴 묶음(세로 축과 함께 공전) ──
  const armG = new THREE.Group();
  armG.position.set(0, Y_ARM, ZC);
  g.add(armG);

  const sH = new THREE.Shape();
  sH.moveTo(-0.07, -0.07);
  sH.lineTo(0.07, -0.07);
  sH.lineTo(0.07, 0.07);
  sH.lineTo(-0.07, 0.07);
  sH.closePath();
  sH.holes.push(circlePath(0, 0, 0.045));
  const hubGeo = extrude(sH, 0.14, 0.004, 32);
  hubGeo.rotateX(-Math.PI / 2);
  const hubBlock = mesh(hubGeo, castIron());
  hubBlock.name = 'hubBlock';
  armG.add(hubBlock);

  const axleA = mesh(xLathe(rodProfile(0.03, 0.06, 0.4, 0, 0.003), 28), steel());
  axleA.name = 'axleA';
  const axleB = mesh(xLathe(rodProfile(0.03, -0.4, -0.06, 0.003, 0), 28), steel());
  axleB.name = 'axleB';
  armG.add(axleA, axleB);

  const collarGeo = merge([xLathe(rodProfile(0.06, 0.2, 0.23, 0.002, 0.002), 32), xLathe(rodProfile(0.06, -0.23, -0.2, 0.002, 0.002), 32)]);
  const wheelCollars = mesh(collarGeo, steel());
  wheelCollars.name = 'wheelCollars';
  armG.add(wheelCollars);

  const nutGeo = (x0: number): THREE.BufferGeometry => {
    const n = hexPrism(0.05 * Math.sqrt(3), 0.03, true, true, 0);
    n.rotateZ(-Math.PI / 2);
    n.translate(x0 + 0.015, 0, 0);
    return n;
  };
  const nuts = mesh(merge([nutGeo(0.37), nutGeo(-0.4)]), darkSteel());
  nuts.name = 'wheelNuts';
  armG.add(nuts);

  // 맷돌 바퀴: 자기 그룹(가운데 x ±0.30)에 두고 자전
  const stone = paint(0xcfc6b0, { roughness: 0.82 });
  const redMat = paint(0xd8432f);
  const makeRunner = (name: string, side: 1 | -1): { grp: THREE.Group; body: THREE.Mesh } => {
    const grp = new THREE.Group();
    grp.position.set(side * R_O, 0, 0);
    const geo = xLathe(tubeProfile(0.03, R_W, -0.07, 0.07, 0.006), 96);
    const body = mesh(geo, stone);
    body.name = name;
    grp.add(body);
    // 빨간 표시: 바깥 면·안쪽 면 지름 줄(허브·칼라·너트 둘레는 비움)
    const stripes: THREE.BufferGeometry[] = [];
    const face = (xf: number, dir: number, r0: number): void => {
      const xa = xf;
      const xb = xf + dir * 0.006;
      for (const sy of [1, -1]) {
        stripes.push(box(Math.min(xa, xb), Math.max(xa, xb), sy === 1 ? r0 : -0.27, sy === 1 ? 0.27 : -r0, -0.02, 0.02));
      }
    };
    face(side * 0.07, side, 0.06); // 바깥 면
    face(-side * 0.07, -side, 0.07); // 안쪽 면
    const red = mesh(merge(stripes), redMat);
    red.name = name + 'Mark';
    grp.add(red);
    return { grp, body };
  };
  const runA = makeRunner('runnerA', 1);
  const runB = makeRunner('runnerB', -1);
  armG.add(runA.grp, runB.grp);

  // ── 회전 화살표(세로 축 둘레, 위에서 본 반시계) ──
  const arV = rotArrow(0.16, true);
  arV.rotation.x = -Math.PI / 2;
  arV.position.set(0, 0.95, ZC);
  g.add(arV);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('큰 가로 베벨', v(-0.55, 1.85, 0.6)), 'bevelH'),
    leaderTo(tag('작은 세로 베벨', v(1.1, 1.85, 0.6)), 'bevelV'),
    leaderTo(tag('세로 축', v(-1.1, 0.95, 0.6)), 'vShaft'),
    leaderTo(tag('맷돌 바퀴', v(-1.2, 0.55, 0.6)), 'runnerB'),
    leaderTo(tag('바퀴 축', v(1.35, 0.75, 0.6)), 'axleA'),
    leaderTo(tag('둥근 통', v(-1.15, 0.1, 0.6)), 'pan'),
    leaderTo(tag('손잡이', v(1.3, 1.45, 0.6)), 'crank'),
    leaderTo(tag('틀', v(-0.95, 1.35, 0.6)), 'crossbar'),
    leaderTo(tag('바퀴통', v(0.85, 0.1, 0.6)), 'hubBlock')
  );

  // ── 자세: 닫힌 식 ──
  const theta0 = (4 * Math.PI) / 9;
  let th = 0;
  let ph = 0;
  let sp = 0;
  const apply = (): void => {
    th = theta0 * t;
    ph = RATIO * th;
    sp = -SPIN * ph;
    inputShaft.rotation.x = th;
    crankG.rotation.x = th;
    bevelVG.rotation.z = -th;
    bevelHG.rotation.z = ph + Math.PI / 36;
    vShaft.rotation.y = ph;
    armG.rotation.y = ph;
    runA.grp.rotation.x = sp;
    runB.grp.rotation.x = -sp;
  };
  apply();

  const mod360 = (r: number): number => (((r / DEG) % 360) + 360) % 360;
  return {
    group: g,
    view: { pos: [1.15, 1.75, 3.4], target: [0.15, 0.95, 0.275] },
    notes: () => [
      { label: '손잡이', value: mod360(th).toFixed(0) + '°' },
      { label: '세로 축(공전)', value: mod360(ph).toFixed(1) + '°, 손잡이의 16/36' },
      { label: '바퀴 자전', value: mod360(sp).toFixed(1) + '°, 공전의 0.30/0.28 배' },
      { label: '메모', value: '손잡이를 돌리면 작은 베벨이 큰 베벨을 돌려 세로 축이 돌고, 축에 이어진 두 맷돌 바퀴가 둥근 통 안을 빙글빙글 굴러간다' },
      { label: '메모', value: '바퀴가 미끄러지지 않고 구르려면 자전 = 공전 × (공전 반지름 0.30 ÷ 바퀴 반지름 0.28). 바퀴 폭의 안쪽(0.23)과 바깥쪽(0.37)은 이 값과 맞지 않아 바닥에 비벼지는데, 이것이 곡식·광석을 갈아 부수는 힘이다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
