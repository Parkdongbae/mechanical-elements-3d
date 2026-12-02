// 015 줄자 — 자를 뽑으면 바퀴가 돌아 태엽이 조여지고, 쐐기가 자를 눌러 마찰로 멈추며, 잠금을 풀면 태엽이 자를 되감는다. 끝 고리는 제 두께만큼 움직인다.
// 설계표 docs/modern100-sheets/015.md · 식과 띠(자·태엽) 꼭짓점 계산은 kit/k015.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 11 초).
// 자는 끝 고리에서 롤까지 끊기지 않은 띠 한 장이다. 띠·태엽의 꼭짓점·법선은 미리 만든 버퍼를 고쳐 쓴다(매 프레임 새 지오메트리를 만들지 않는다).
// 확대: 통의 폭 1.59 로 크게, 자·태엽은 두껍게, 감긴 수는 적게, 겹 사이는 벌렸다(notes 에 적음). 음수 scale 은 쓰지 않는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { glow, paint, wood } from '../../models/materials';
import { circlePath, extrude, merge, mesh, pathFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k015';
import { boxGeo, boxMesh, cylGeo, cylMesh, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const PI = Math.PI;

/** 비탈 좌표: O = (−0.461, 0.56), e1 = (−0.5, 0.866025)(위로), n = (0.866025, 0.5)(바깥으로). 점 (a, b) = O + a·e1 + b·n */
const O_X = -0.461;
const O_Y = 0.56;
const E1_X = -0.5;
const E1_Y = 0.866025;
const SLOPE_ANG = Math.atan2(0.5, 0.866025);

type Box6 = readonly [number, number, number, number, number, number];
const geoOf = (boxes: readonly Box6[]): THREE.BufferGeometry => merge(boxes.map((b) => boxGeo(b[0], b[1], b[2], b[3], b[4], b[5])));
const part = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geo, mat), name);

/** z 방향 관(구멍 있는 원통): 반지름 rIn ~ rOut, z0 ~ z1 */
function annulusGeo(rIn: number, rOut: number, z0: number, z1: number, segs = 96): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.absarc(0, 0, rOut, 0, K.TWO_PI, false);
  sh.holes.push(circlePath(0, 0, rIn));
  const g = extrude(sh, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 통 뒤판 윤곽(왼쪽 두 모서리는 반지름 0.18) */
function backShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-1.87, 0.18);
  s.lineTo(-0.461, 0.18);
  s.lineTo(-0.461, 0.56);
  s.lineTo(-1.05, 1.58);
  s.lineTo(-1.87, 1.58);
  s.absarc(-1.87, 1.4, 0.18, PI / 2, PI, false);
  s.lineTo(-2.05, 0.36);
  s.absarc(-1.87, 0.36, 0.18, PI, 1.5 * PI, false);
  s.closePath();
  return s;
}

/** 둘레 벽 띠: 뒤판 윤곽의 왼쪽·위·아래를 안쪽으로 0.06 들인 띠(위 벽은 x −1.05 까지, 아래 벽은 x −0.461 까지) */
function rimShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.461, 0.18);
  s.lineTo(-1.87, 0.18);
  s.absarc(-1.87, 0.36, 0.18, 1.5 * PI, PI, true);
  s.lineTo(-2.05, 1.4);
  s.absarc(-1.87, 1.4, 0.18, PI, PI / 2, true);
  s.lineTo(-1.05, 1.58);
  s.lineTo(-1.05, 1.52);
  s.lineTo(-1.87, 1.52);
  s.absarc(-1.87, 1.4, 0.12, PI / 2, PI, false);
  s.lineTo(-1.99, 0.36);
  s.absarc(-1.87, 0.36, 0.12, PI, 1.5 * PI, false);
  s.lineTo(-0.461, 0.24);
  s.closePath();
  return s;
}

/** +x 방향 화살표(꼬리가 원점). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string, rod = 0.018, headR = 0.05, headL = 0.1): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sl = Math.max(0.01, len - headL);
  const sg = new THREE.CylinderGeometry(rod, rod, sl, 12);
  sg.rotateZ(-PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(headR, headL, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(len - headL / 2, 0, 0);
  for (const gg of [sg, hg]) {
    const m = mesh(gg, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 지시선이 가리킬 자리: 움직이는 띠 위의 점을 따라가는 아주 작은 메시(보이지 않는 재질, 그리지 않는다) */
function anchorMesh(name: string): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1e-4, 0, 0, 0, 1e-4, 0], 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false }));
  m.name = name;
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  return m;
}

/** 눈금 무늬: 1024×128. u 0.1 마다 검은 선, 0 과 0.5 는 더 길게. 양쪽 가장자리에서 시작 */
function rulerTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffd23a';
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = '#161616';
    for (let k = 0; k <= 10; k++) {
      const x = k * 102.4;
      const len = (k % 5 === 0 ? 0.6 : 0.35) * 128;
      ctx.fillRect(x - 3.5, 128 - len, 7, len); // v 0 쪽(뒤쪽 가장자리)
      ctx.fillRect(x - 3.5, 0, 7, len); // v 1 쪽(앞쪽 가장자리)
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function buildD015(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.2));
  const mainG = new THREE.Group();
  mainG.name = 'mainG';
  const demoG = new THREE.Group();
  demoG.name = 'demoG';
  g.add(mainG, demoG);

  // ───────────── 재질 ─────────────
  const caseMat = paint(0x3f86a8, { roughness: 0.5, metalness: 0.1 });
  const shelfMat = paint(0x9fb4c0, { roughness: 0.5, metalness: 0.1 });
  const cutMat = paint(CUT, { roughness: 0.6, metalness: 0 });
  const darkMat = paint(0x47535e, { roughness: 0.45, metalness: 0.3 });
  const hookMat = paint(0x77838f, { roughness: 0.4, metalness: 0.3 });
  const orangeMat = paint(0xf08c1e, { roughness: 0.45, metalness: 0.1 });

  // ═════════════ 통 ═════════════
  const caseG = new THREE.Group();
  caseG.name = 'caseG';
  mainG.add(caseG);
  const backGeo = extrude(backShape(), 0.06, 0, 32);
  backGeo.translate(0, 0, -0.33);
  caseG.add(part(backGeo, caseMat, 'caseBack'));
  const frontGeo = extrude(backShape(), 0.06, 0, 32);
  frontGeo.translate(0, 0, 0.33);
  const caseFront = part(frontGeo, caseMat, 'caseFront');
  caseG.add(caseFront);
  caseG.add(part(extrude(rimShape(), 0.6, 0, 32), caseMat, 'rim'));
  caseG.add(
    boxMesh(-0.521, -0.461, 0.24, 0.39, -0.3, 0.3, caseMat, 'frontLow'),
    boxMesh(-0.98, -0.461, 0.39, 0.45, -0.3, 0.3, shelfMat, 'tapeShelf')
  );

  // 비탈 좌표 틀: 로컬 x = b, y = a
  const slopeFrame = new THREE.Group();
  slopeFrame.name = 'slopeFrame';
  slopeFrame.position.set(O_X, O_Y, 0);
  slopeFrame.rotation.z = SLOPE_ANG;
  caseG.add(slopeFrame);
  slopeFrame.add(
    part(
      geoOf([
        [-0.05, 0, 0, 0.43, -0.3, 0.3],
        [-0.05, 0, 0.72, 1.178, -0.3, 0.3],
        [-0.05, 0, 0.43, 0.72, -0.3, -0.08],
        [-0.05, 0, 0.43, 0.72, 0.08, 0.3]
      ]),
      caseMat,
      'slopeWall'
    )
  );

  // 잘린 면(1·2단계): 앞덮개를 벗기면 보이는 벽의 앞면
  const cutG = new THREE.Group();
  cutG.name = 'rimCutG';
  mainG.add(cutG);
  {
    const band = extrude(rimShape(), 0.004, 0, 32);
    band.translate(0, 0, 0.302);
    const cutMesh = part(merge([band, boxGeo(-0.521, -0.461, 0.24, 0.39, 0.3, 0.304), boxGeo(-0.98, -0.461, 0.39, 0.45, 0.3, 0.304)]), cutMat, 'rimCut');
    cutMesh.castShadow = false;
    cutG.add(cutMesh);
    const sf = new THREE.Group();
    sf.position.set(O_X, O_Y, 0);
    sf.rotation.z = SLOPE_ANG;
    const sc = boxMesh(-0.05, 0, 0, 1.178, 0.3, 0.304, cutMat, 'slopeCut');
    sc.castShadow = false;
    sf.add(sc);
    cutG.add(sf);
  }

  // 고정 축(돌지 않음)
  caseG.add(cylMesh('z', 0.064, -0.3, 0.28, K.CX, K.CY, darkMat, 'fixedPost', 48));
  caseG.add(boxMesh(K.CX - 0.006, K.CX + 0.006, K.CY - 0.05, K.CY + 0.05, 0.28, 0.283, paint(0xf4f6f8, { roughness: 0.4, metalness: 0 }), 'postMark'));

  // ═════════════ 감는 바퀴 ═════════════
  const reelG = new THREE.Group();
  reelG.name = 'reelG';
  reelG.position.set(K.CX, K.CY, 0);
  mainG.add(reelG);
  reelG.add(part(annulusGeo(0.07, 0.52, -0.28, -0.24), paint(0xd9dee2, { roughness: 0.5, metalness: 0.1 }), 'reelFlange'));
  reelG.add(part(annulusGeo(0.339, 0.352, -0.245, 0.24, 96), paint(0xaab8c2, { roughness: 0.5, metalness: 0.2 }), 'drumWall'));
  reelG.add(cylMesh('z', 0.018, 0.24, 0.244, 0.3455, 0, paint(0xd8432f, { roughness: 0.4, metalness: 0 }), 'drumDot', 24));
  reelG.add(boxMesh(0.49, 0.515, -0.006, 0.006, -0.239, -0.236, paint(0xf4f6f8, { roughness: 0.4, metalness: 0 }), 'flangeMark'));
  {
    const clip = new THREE.Group();
    clip.name = 'tapeClipG';
    clip.rotation.z = -K.ALPHA0;
    clip.add(boxMesh(0.349, 0.356, -0.03, 0.03, -0.17, 0.17, paint(0x77838f, { roughness: 0.4, metalness: 0.3 }), 'tapeClip'));
    reelG.add(clip);
    const riv = new THREE.Group();
    riv.name = 'springRivetG';
    riv.rotation.z = PI / 2;
    riv.add(boxMesh(0.327, 0.342, -0.0225, 0.0225, 0.03, 0.23, orangeMat, 'springRivet'));
    reelG.add(riv);
  }

  // ═════════════ 태엽(돌지 않는 묶음, 원점 C) ═════════════
  const springG = new THREE.Group();
  springG.name = 'springG';
  springG.position.set(K.CX, K.CY, 0);
  mainG.add(springG);
  const springBuf = K.makeSpringBuf();
  const springShape = K.newSpring();
  const spGeo = new THREE.BufferGeometry();
  const spPos = new THREE.BufferAttribute(springBuf.pos, 3);
  const spNor = new THREE.BufferAttribute(springBuf.nor, 3);
  spPos.setUsage(THREE.DynamicDrawUsage);
  spNor.setUsage(THREE.DynamicDrawUsage);
  spGeo.setAttribute('position', spPos);
  spGeo.setAttribute('normal', spNor);
  spGeo.setAttribute('uv', new THREE.BufferAttribute(springBuf.uv, 2));
  spGeo.setIndex(new THREE.BufferAttribute(springBuf.index, 1));
  K.springShape(0, springShape);
  springBuf.fill(springShape);
  spGeo.computeBoundingSphere();
  const spiral = part(spGeo, paint(0x5f7f93, { roughness: 0.4, metalness: 0.5 }), 'spiralSpring');
  spiral.frustumCulled = false;
  springG.add(spiral);
  {
    const ic = new THREE.Group();
    ic.name = 'springInnerClipG';
    ic.rotation.z = PI / 2;
    ic.add(boxMesh(0.06, 0.078, -0.02, 0.02, 0.04, 0.23, darkMat, 'springInnerClip'));
    springG.add(ic);
  }
  const springMark = anchorMesh('springMark');
  springG.add(springMark);

  // ═════════════ 자(한 장의 띠) ═════════════
  const tapeBuf = K.makeTapeBuf();
  const tapeState = K.newTape();
  const tGeo = new THREE.BufferGeometry();
  const tPos = new THREE.BufferAttribute(tapeBuf.pos, 3);
  const tNor = new THREE.BufferAttribute(tapeBuf.nor, 3);
  tPos.setUsage(THREE.DynamicDrawUsage);
  tNor.setUsage(THREE.DynamicDrawUsage);
  tGeo.setAttribute('position', tPos);
  tGeo.setAttribute('normal', tNor);
  tGeo.setAttribute('uv', new THREE.BufferAttribute(tapeBuf.uv, 2));
  tGeo.setIndex(new THREE.BufferAttribute(tapeBuf.index, 1));
  K.solveTape(K.X0, tapeState);
  tapeBuf.fill(tapeState);
  tGeo.computeBoundingSphere();
  const rulerTex = rulerTexture();
  const tapeMat = new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.45, metalness: 0.15 });
  const tape = part(tGeo, tapeMat, 'tapeRibbon');
  tape.frustumCulled = false;
  mainG.add(tape);
  const tapeMark = anchorMesh('tapeMark');
  const rollMark = anchorMesh('rollMark');
  mainG.add(tapeMark, rollMark);

  // ═════════════ 잠금 묶음(아래 자세의 세계 좌표로 만들고 묶음의 위치를 옮긴다) ═════════════
  const lockG = new THREE.Group();
  lockG.name = 'lockG';
  mainG.add(lockG);
  {
    const sh = new THREE.Shape();
    const pts: V2[] = [
      [-0.4656, 0.462],
      [-0.9319, 1.2696],
      [-0.9726, 1.2461],
      [-0.5776, 0.562],
      [-0.66, 0.5],
      [-0.66, 0.462]
    ];
    pts.forEach(([x, y], i) => (i === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y)));
    sh.closePath();
    lockG.add(part(extrude(sh, 0.2, 0, 1), orangeMat, 'lockWedge'));
    const lf = new THREE.Group();
    lf.name = 'lockFrame';
    lf.position.set(O_X, O_Y, 0);
    lf.rotation.z = SLOPE_ANG;
    lf.add(boxMesh(-0.06, 0.006, 0.45, 0.6, -0.07, 0.07, darkMat, 'lockStem'));
    lf.add(boxMesh(0.003, 0.1, 0.4, 0.65, -0.14, 0.14, paint(0xd8432f, { roughness: 0.45, metalness: 0.1 }), 'lockButton'));
    lockG.add(lf);
  }

  // ═════════════ 끝 고리 ═════════════
  const hookG = new THREE.Group();
  hookG.name = 'hookG';
  mainG.add(hookG);
  hookG.add(boxMesh(0, 0.03, 0.27, 0.487, -0.15, 0.15, hookMat, 'hookPlate'));
  hookG.add(boxMesh(-0.16, 0.03, 0.465, 0.487, -0.05, 0.05, hookMat, 'hookTab'));
  hookG.add(cylMesh('y', 0.014, 0.46, 0.495, -0.05, 0, hookMat, 'hookRivet0', 16), cylMesh('y', 0.014, 0.46, 0.495, -0.12, 0, hookMat, 'hookRivet1', 16));

  // ═════════════ 화살표 ═════════════
  const pullArrow = makeArrow(0.3, PURPLE, 'pullArrow');
  const lockArrow = makeArrow(0.24, PURPLE, 'lockArrow');
  const coilPull = makeArrow(0.17, 0xe03a2e, 'coilPull');
  const gripForce = makeArrow(0.17, 0x2fae5a, 'gripForce');
  const wedgePress = makeArrow(0.12, 0xf08c1e, 'wedgePress');
  mainG.add(pullArrow, coilPull, gripForce, wedgePress);
  coilPull.position.set(-0.8, 0.456, 0.21);
  coilPull.rotation.z = PI;
  coilPull.scale.set(1, 0.6, 0.6);
  gripForce.position.set(-0.64, 0.456, 0.21);
  gripForce.scale.set(1, 0.6, 0.6);
  wedgePress.position.set(-0.56, 0.47, 0.14);
  wedgePress.rotation.z = -PI / 2;
  wedgePress.scale.set(1, 0.6, 0.6);
  {
    const lf = lockG.getObjectByName('lockFrame') as THREE.Group;
    lf.add(lockArrow);
    lockArrow.position.set(0.05, 0.65, 0.16);
  }
  const springTurn = rotArrow(0.54, false);
  springTurn.name = 'springTurn';
  springTurn.position.set(K.CX, K.CY, 0.3);
  springTurn.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      const mt = m.material as THREE.MeshStandardMaterial;
      mt.depthTest = false;
      mt.depthWrite = false;
      m.renderOrder = 20;
      m.castShadow = false;
    }
  });
  mainG.add(springTurn);

  // ═════════════ 3단계: 끝 고리 시범 ═════════════
  const X0D = 0.95;
  const TH = K.TH;
  const matBack = paint(0xcbd8e0, { roughness: 0.6, metalness: 0 });
  demoG.add(boxMesh(-1.75, 1.65, 0.18, 2.75, -0.56, -0.5, matBack, 'demoBack'));
  demoG.add(boxMesh(0.944, 0.956, 0.3, 2.62, -0.5, -0.494, paint(0xd8432f, { roughness: 0.5, metalness: 0 }), 'zeroLine'));
  demoG.add(boxMesh(-1.056, -1.044, 0.3, 2.62, -0.5, -0.494, paint(0x2f7fd8, { roughness: 0.5, metalness: 0 }), 'tenLine'));
  demoG.add(boxMesh(-1.05, 0.95, 1.55, 2.0, -0.5, 0.3, wood(0xc99a5b), 'demoBoard'));
  demoG.add(boxMesh(-1.5, 0.5, 0.18, 0.72, -0.5, 0.3, shelfMat, 'demoShelf'));
  demoG.add(boxMesh(0.95, 1.4, 0.18, 1.25, -0.5, 0.3, paint(0x8b98a3, { roughness: 0.5, metalness: 0.1 }), 'demoWall'));

  const demoTapeMat = paint(0xffd23a, { roughness: 0.45, metalness: 0.1 });
  const demoTickMat = paint(0x161616, { roughness: 0.6, metalness: 0 });
  const rivetMat = paint(0xb98a3a, { roughness: 0.4, metalness: 0.4 });
  const wingGeo = (): THREE.BufferGeometry => {
    const outer = new THREE.Shape();
    outer.moveTo(-0.62, -0.16);
    outer.lineTo(0.12, -0.16);
    outer.lineTo(0.12, 0.16);
    outer.lineTo(-0.62, 0.16);
    outer.closePath();
    for (const zc of [0.08, -0.08]) {
      const slot = stadiumShape(-0.45, zc, -0.33, zc, 0.036).getPoints(8);
      outer.holes.push(pathFrom(slot.map((p) => [p.x, p.y] as V2)));
    }
    const wg = extrude(outer, 0.048, 0, 8);
    wg.rotateX(-PI / 2);
    wg.translate(0, 0.076, 0);
    return merge([wg, boxGeo(0, 0.12, -0.36, 0.1, -0.16, 0.16)]);
  };
  const makeDemoTape = (name: string): { grp: THREE.Group; rivets: THREE.Mesh[]; arrow: THREE.Group } => {
    const grp = new THREE.Group();
    grp.name = name;
    grp.add(boxMesh(-2.4, -0.14, 0, 0.05, -0.25, 0.25, demoTapeMat, `${name}Body`));
    const ticks: THREE.BufferGeometry[] = [];
    for (let j = 1; j <= 11; j++) {
      const x0 = -0.2 * j - 0.006;
      const x1 = -0.2 * j + 0.006;
      const z0 = j % 5 === 0 ? 0 : j <= 3 ? 0.17 : 0.1;
      ticks.push(boxGeo(x0, x1, 0.05, 0.054, z0, 0.25), boxGeo(x0, x1, 0, 0.05, 0.25, 0.254));
    }
    grp.add(part(merge(ticks), demoTickMat, `${name}Ticks`));
    const rivets: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const zc = i === 0 ? 0.08 : -0.08;
      const rv = part(merge([cylGeo('y', 0.035, 0.045, 0.105, -0.45, zc, 20), cylGeo('y', 0.052, 0.102, 0.122, -0.45, zc, 24)]), rivetMat, `${name.replace('demoTape', 'demoRivet')}${i}`);
      grp.add(rv);
      rivets.push(rv);
    }
    const arrow = makeArrow(0.42, PURPLE, `${name}Arrow`, 0.025, 0.07, 0.14);
    arrow.position.set(-1.5, 0.025, 0.28);
    grp.add(arrow);
    demoG.add(grp);
    return { grp, rivets, arrow };
  };
  const dA = makeDemoTape('demoTapeA');
  const dB = makeDemoTape('demoTapeB');
  const demoHookA = named(mesh(wingGeo(), hookMat), 'demoHookA');
  const demoHookB = named(mesh(wingGeo(), hookMat), 'demoHookB');
  demoHookA.position.set(X0D, 2.0, 0);
  demoHookB.position.set(X0D - TH, 0.72, 0);
  demoG.add(demoHookA, demoHookB);

  // ═════════════ 이름표 ═════════════
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    target: string;
    scale: number;
    still?: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '줄자 통', pos: [-1.6, 1.95, 0], target: 'caseFront', scale: 0.65 },
    { stage: 0, text: '잠금 버튼', pos: [-0.15, 1.45, 0.1], target: 'lockButton', scale: 0.65 },
    { stage: 0, text: '철 자', pos: [0.45, 0.98, 0], target: 'tapeMark', scale: 0.65 },
    { stage: 0, text: '끝 고리', pos: [0, 0.02, 0.3], target: 'hookPlate', scale: 0.65 },
    { stage: 1, text: '감는 바퀴', pos: [-1.95, 1.74, 0.1], target: 'reelFlange', scale: 0.34, still: true },
    { stage: 1, text: '태엽', pos: [-1.44, 1.74, 0.1], target: 'springMark', scale: 0.34 },
    { stage: 1, text: '고정 축', pos: [-0.85, 1.74, 0.1], target: 'fixedPost', scale: 0.34, still: true },
    { stage: 1, text: '철 자', pos: [-0.24, 0.66, 0.2], target: 'tapeMark', scale: 0.34 },
    { stage: 1, text: '태엽 바깥쪽 끝', pos: [-1.83, 0.08, 0.4], target: 'springRivet', scale: 0.34 },
    { stage: 1, text: '감긴 자', pos: [-1.0, 0.08, 0.4], target: 'rollMark', scale: 0.34 },
    { stage: 2, text: '잠금 버튼', pos: [-0.28, 1.13, 0.1], target: 'lockButton', scale: 0.26 },
    { stage: 2, text: '잠금 쐐기', pos: [-1.0, 0.8, 0.15], target: 'lockWedge', scale: 0.26 },
    { stage: 2, text: '받침면', pos: [-0.8, 0.24, 0.2], target: 'tapeShelf', scale: 0.26 },
    { stage: 2, text: '휜 철 자', pos: [0.02, 0.72, 0.1], target: 'tapeMark', scale: 0.26 },
    { stage: 3, text: '바깥 재기', pos: [-1.3, 2.72, 0.2], target: 'demoTapeA', scale: 0.6 },
    { stage: 3, text: '안쪽 재기', pos: [-1.3, 1.28, 0.2], target: 'demoTapeB', scale: 0.6 },
    { stage: 3, text: '판', pos: [-0.5, 1.6, 0.5], target: 'demoBoard', scale: 0.6 },
    { stage: 3, text: '벽', pos: [1.6, 0.75, 0.3], target: 'demoWall', scale: 0.6 },
    { stage: 3, text: '0의 자리', pos: [0.95, 2.85, 0], target: 'zeroLine', scale: 0.6 },
    { stage: 3, text: '끝 고리', pos: [1.5, 2.15, 0.3], target: 'demoHookA', scale: 0.55 },
    { stage: 3, text: '대갈못', pos: [0.45, 1.28, 0.3], target: 'demoRivetB0', scale: 0.55 }
  ];
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    if (d.still === true) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, d.target));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }
  const tagOf = (stage: number, text: string): THREE.Group => tagWraps[TAGS.findIndex((t) => t.stage === stage && t.text === text)]!;
  const tgLookTape = tagOf(0, '철 자');
  const tgLookHook = tagOf(0, '끝 고리');
  const tgBentTape = tagOf(2, '휜 철 자');

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const cur = { c: 0, xh: K.X0, k: 0, alpha: 0, phi: 6 * PI, w: TH, capped: false };
  let tapeDirty = true;
  let springDirty = true;
  let lastXh = Number.NaN;
  let lastAlpha = Number.NaN;
  const tmpPt = new Float64Array(2);

  // ───────────── 조작 상태 ─────────────
  // 「당김」= 손으로 잡고 있는 자의 길이, 「잠금」= 버튼을 누른 정도. 조작 중에도 바뀌는 것은 자의 길이 xh 와 잠금 값 k 뿐이고,
  // 바퀴·태엽·자는 자동 움직임과 같은 식(solveTape)으로 그린다. 값 사이 시간은 시각 tm 만으로 정한다.
  const LOCK_MIN_XH = -0.3; // 이보다 짧게 나오면 끝 고리의 날개가 쐐기 자리에 있어 쐐기가 자를 누르지 못한다
  const CAP_K = 0.55; // 날개 위에서 쐐기가 내려올 수 있는 한계(쐐기 바닥 0.5 > 날개 윗면 0.487·대갈못 머리 0.495)
  const ctl = { pull: 0, lock: 0 };
  let manual = false;
  let hTgt = K.X0; // 손이 잡은 길이(자 끝의 x)
  let frozen = false; // 잠금이 자를 붙잡는 중
  let xFrozen = K.X0;
  let xOff = 0; // 길이가 목표로 가는 중의 남은 차이
  let xT0 = 0;
  let xD = 1;
  let kOff = 0; // 자동 ↔ 조작을 이을 때 잠금 값의 남은 차이
  let kT0 = 0;
  let kD = 0.4;
  let lastKDir = 1;
  const rem = (t: number, t0: number, d: number): number => (d <= 1e-9 ? (t >= t0 ? 0 : 1) : 1 - K.S((t - t0) / d));
  const xhFree = (t: number): number => (manual ? hTgt : K.xhAt(K.mod(t, K.T))) + xOff * rem(t, xT0, xD);
  const xhNow = (t: number): number => (frozen ? xFrozen : xhFree(t));
  /** 끝 고리 날개가 쐐기 밑을 지나는 동안(xh −0.32 ~ −0.30)은 날개가 쐐기를 받쳐 올린다 */
  const kCap = (x: number): number => CAP_K + (1 - CAP_K) * K.S((x + 0.32) / 0.02);
  const kNow = (t: number): number => {
    const base = manual ? Math.min(ctl.lock / 100, kCap(xhNow(t))) : K.lockK(K.mod(t, K.T));
    return Math.max(0, Math.min(1, base + kOff * rem(t, kT0, kD)));
  };
  const moveDur = (mv: number, perFull: number): number => Math.max(0.15, Math.min(2.3, (perFull * Math.abs(mv)) / K.DX));
  /** 버튼을 끝까지 눌렀고 자가 쐐기 밑에 있으면 그 자리에서 자를 붙잡는다 */
  const settle = (): void => {
    if (frozen || ctl.lock < 100) return;
    const x = xhFree(tm);
    if (x >= LOCK_MIN_XH) {
      frozen = true;
      xFrozen = x;
    }
  };
  const startManual = (): void => {
    const x = xhNow(tm);
    const kc = kNow(tm);
    manual = true;
    frozen = false;
    ctl.pull = 0;
    ctl.lock = 0;
    hTgt = K.X0;
    xOff = x - K.X0;
    xT0 = tm;
    xD = moveDur(xOff, 2.3);
    kOff = kc;
    kT0 = tm;
    kD = 0.4;
  };
  const pullTo = (v: number): void => {
    ctl.pull = v;
    const nt = K.X0 + (K.DX * v) / 100;
    if (frozen) {
      hTgt = nt;
      return;
    }
    const x = xhFree(tm);
    const mv = nt - x;
    hTgt = nt;
    if (mv >= -0.1 * K.DX) xOff = 0; // 손이 따라가는 작은 움직임과 뽑는 쪽은 바로
    else {
      // 손을 많이 놓으면 태엽이 자를 감아 들인다(자동 되감기와 같은 빠르기)
      xOff = x - nt;
      xT0 = tm;
      xD = moveDur(mv, 2.3);
    }
    settle();
  };
  const lockTo = (v: number): void => {
    const prev = ctl.lock;
    ctl.lock = v;
    if (v !== prev) lastKDir = v > prev ? 1 : -1;
    if (v >= 100) settle();
    else if (frozen) {
      frozen = false;
      const mv = hTgt - xFrozen;
      if (Math.abs(mv) < 1e-9) xOff = 0;
      else {
        xOff = xFrozen - hTgt;
        xT0 = tm;
        xD = moveDur(mv, mv < 0 ? 2.3 : 1.0);
      }
    }
  };
  const backToAuto = (): void => {
    if (!manual) return;
    const x = xhNow(tm);
    const kc = kNow(tm);
    const c = K.mod(tm, K.T);
    manual = false;
    frozen = false;
    ctl.pull = 0;
    ctl.lock = 0;
    hTgt = K.X0;
    xOff = x - K.xhAt(c);
    xT0 = tm;
    xD = Math.max(0.3, Math.min(1.5, (1.2 * Math.abs(xOff)) / K.DX));
    kOff = kc - K.lockK(c);
    kT0 = tm;
    kD = 0.4;
  };

  const setStageVis = (): void => {
    const s = stage;
    mainG.visible = s < 3;
    demoG.visible = s === 3;
    caseFront.visible = s === 0;
    cutG.visible = s === 1 || s === 2;
    springG.visible = s === 1 || s === 2;
    for (let i = 0; i < TAGS.length; i++) tagWraps[i]!.visible = TAGS[i]!.stage === s;
    lockArrow.scale.set(1, s === 2 ? 0.6 : 1, s === 2 ? 0.6 : 1);
    tapeDirty = true;
    springDirty = true;
  };

  const apply = (): void => {
    const c = K.mod(tm, K.T);
    cur.c = c;
    if (stage === 3) {
      const w = K.demoW(c);
      cur.w = w;
      dA.grp.position.set(X0D + w, 2.0, 0);
      dB.grp.position.set(X0D - w, 0.72, 0);
      const pull = c > 1.0 && c < 8.0;
      const back = c >= 8.0 && c < 9.5;
      for (const [ar, sign] of [
        [dA.arrow, -1],
        [dB.arrow, 1]
      ] as const) {
        ar.visible = pull || back;
        ar.rotation.z = (pull ? sign : -sign) < 0 ? PI : 0;
      }
      return;
    }
    const xh = xhNow(tm);
    const k = kNow(tm);
    cur.xh = xh;
    cur.k = k;
    cur.capped = manual && !frozen && ctl.lock / 100 > k + 0.03;
    K.solveTape(xh, tapeState);
    const alpha = tapeState.alpha;
    cur.alpha = alpha;
    cur.phi = 6 * PI + alpha;
    reelG.rotation.z = alpha;
    hookG.position.x = xh;
    const lift = 0.1 * (1 - k);
    lockG.position.set(lift * E1_X, lift * E1_Y, 0);

    if (tapeDirty || xh !== lastXh) {
      tapeBuf.fill(tapeState);
      tPos.needsUpdate = true;
      tNor.needsUpdate = true;
      tGeo.computeBoundingSphere();
      tGeo.computeBoundingBox();
      lastXh = xh;
      tapeDirty = false;
    }
    if (stage >= 1 && (springDirty || alpha !== lastAlpha)) {
      K.springShape(alpha, springShape);
      springBuf.fill(springShape);
      spPos.needsUpdate = true;
      spNor.needsUpdate = true;
      spGeo.computeBoundingSphere();
      spGeo.computeBoundingBox();
      lastAlpha = alpha;
      springDirty = false;
    }

    // 지시선 자리: 띠 위의 점
    if (stage === 0) {
      const mx = xh < 0.3 ? xh - 0.02 : (xh - 0.46) / 2;
      tapeMark.position.set(mx, K.tapeTopY(mx, 0), 0);
      tgLookTape.position.set(Math.max(0.45, (xh - 0.98) / 2 + 0.2), 0.98, 0);
      tgLookTape.visible = xh > -0.35;
      tgLookHook.position.set(Math.min(xh, 1.85), 0.02, 0.3);
    } else if (stage === 1) {
      tapeMark.position.set(-0.7, K.tapeTopY(-0.7, 0.18), 0.18);
      K.springPoint(0.7, springShape, tmpPt);
      springMark.position.set(tmpPt[0]!, tmpPt[1]!, 0.22);
      // 롤의 바깥 겹: 위치 −45° 의 반지름(바깥 겹에서 시계 방향으로 잰 각만큼 안쪽)
      const delta = K.mod(tapeState.psi + PI / 4, K.TWO_PI);
      const r = K.rOf(tapeState.theta - delta) + K.HALF;
      rollMark.position.set(K.CX + r * Math.cos(-PI / 4), K.CY + r * Math.sin(-PI / 4), 0.18);
    } else if (stage === 2) {
      tapeMark.position.set(-0.02, K.tapeTopY(-0.02, 0.17), 0.17);
      tgBentTape.visible = xh >= 0.1;
    }

    // 화살표
    // 조작 중에는 손이 잡고 있는 동안(잠금이 붙잡지 않을 때)만 당기는 화살표, 버튼이 움직이는 동안만 미는 화살표
    const pullOn = manual ? stage <= 1 && !frozen && hTgt > K.X0 + 0.012 : stage <= 1 && c > 0.4 && c < 4.9;
    pullArrow.visible = pullOn;
    pullArrow.position.set(xh, 0.36, 0.17);
    const lockOn = manual ? k > 0.02 && k < 0.98 : (c > 4.0 && c < 4.7) || (c > 6.9 && c < 7.5);
    lockArrow.visible = lockOn;
    if (lockOn) {
      // 잠글 때(−e1): 버튼 위쪽 끝에서 아래로, 풀 때(+e1): 아래쪽 끝에서 위로
      const down = manual ? lastKDir > 0 : c < 5.5;
      lockArrow.position.set(0.05, down ? 0.65 : 0.4, 0.16);
      lockArrow.rotation.z = down ? -PI / 2 : PI / 2;
    }
    const holding = stage === 2 && (manual ? frozen : c > 4.9 && c < 7.0);
    coilPull.visible = holding;
    gripForce.visible = holding;
    wedgePress.visible = stage === 2 && k > 0.98;
    springTurn.visible = stage === 1 && alpha > 0.02;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    setStageVis();
    apply();
  };
  // 작은 부품은 그림자를 던지지 않는다
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.06) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = cur.c;
    if (stage < 3) {
      out.push({ label: '나온 길이', value: `${((cur.xh - K.X0) / 0.1).toFixed(1)}칸` });
      out.push({ label: '바퀴가 돈 각', value: `${((cur.alpha * 180) / PI).toFixed(0)}°` });
      out.push({ label: '태엽이 감긴 수', value: `${(cur.phi / K.TWO_PI).toFixed(2)}바퀴` });
      out.push({ label: '잠금', value: cur.capped ? '끝 고리가 쐐기를 받쳐 눌리지 않음(자를 조금 더 뽑으세요)' : cur.k < 0.02 ? '풀림' : cur.k > 0.98 ? '잠김' : '버튼을 움직이는 중' });
      let now: string;
      if (manual) {
        now = frozen
          ? '잠겨서 멈춤'
          : cur.k > 0.02 && cur.k < 0.98
            ? '버튼을 움직이는 중'
            : cur.xh > hTgt + 0.002
              ? '태엽이 감는 중'
              : cur.xh <= K.X0 + 0.002
                ? '다 감김'
                : '손으로 잡고 있음';
        out.push({ label: '손으로 잡은 곳', value: frozen ? `${Math.round(ctl.pull)}% (잠금이 자를 붙잡고 있어요)` : `${Math.round(ctl.pull)}%` });
      } else {
        now = c < 0.6 ? '다 감김' : c < 3.8 ? '자를 뽑는 중' : c < 4.9 ? '손으로 잡고 잠그는 중' : c < 7.1 ? '잠겨서 멈춤' : c < 9.4 ? '태엽이 감는 중' : '다 감김';
      }
      out.push({ label: '지금', value: now });
    } else {
      const pct = `고리 두께의 ${((100 * cur.w) / K.TH).toFixed(0)}%`;
      out.push({ label: '위: 고리와 눈금 0의 어긋남', value: pct });
      out.push({ label: '아래: 고리와 눈금 0의 어긋남', value: pct });
      const now = c < 1 ? '헐거운 자세' : c < 2.5 ? '당기고 미는 중' : c < 8 ? '0이 맞음' : c < 9.5 ? '되돌리는 중' : '헐거운 자세';
      out.push({ label: '지금', value: now });
      out.push({ label: '조작', value: '이 단계의 시범은 조작 칸과 따로 움직여요. 당김과 잠금은 겉모습·태엽·잠금 단계에서 써 보세요.' });
    }
    const principle = [
      '자를 뽑으면 바퀴가 돌아 태엽이 조여지고 에너지를 저장해요. 잠금을 풀면 태엽이 바퀴를 반대로 돌려 자를 감아요.',
      '태엽의 안쪽 끝은 통에, 바깥쪽 끝은 바퀴에 붙어 있어요. 바퀴만 돌기 때문에 태엽이 조여져요.',
      '쐐기가 자를 받침면에 누르면, 마찰력이 태엽이 당기는 힘과 같은 크기로 맞서서 자가 멈춰요. 나온 자는 활처럼 휘어 있어서 꼿꼿하고, 감길 때는 납작해져서 바퀴에 감겨요.',
      '끝 고리는 제 두께만큼 움직여요. 걸고 당기면 고리의 안쪽 면이, 밀어 대면 고리의 바깥 면이 눈금 0에 맞아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '줄자를 크게 확대하고, 태엽과 자를 두껍게 하고, 감긴 수를 줄여 그렸어요. 겹 사이도 벌렸어요. 움직임은 실제보다 느려요.' });
    out.push({ label: '메모', value: '자가 휘는 구간은 입구 바로 밖에 모아 그렸고, 버튼을 붙잡는 작은 턱은 생략했어요. 쐐기 대신 캠으로 누르거나 태엽이 옆에 있는 줄자도 있어요.' });
    out.push({ label: '메모', value: '끝 고리 단계는 고리를 더 크게 그렸고, 되풀이하려고 헐거운 자세로 되돌려요. 줄자를 감을 때는 자에 손이 다치지 않게 천천히 감아요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '자를 뽑았다가 잠가요. 손을 떼도 그대로 있다가, 잠금을 풀면 저절로 감겨요.', view: { pos: [0.6, 2.1, 5.6], target: [0.08, 0.9, 0] } },
      { id: 'spring', label: '태엽', hint: '자를 뽑으면 바퀴가 돌아요. 그동안 청회색 태엽이 안쪽으로 조여지는 것을 보세요.', view: { pos: [-1.18, 1.3, 2.8], target: [-1.24, 0.88, 0] } },
      { id: 'lock', label: '잠금과 휜 자', hint: '주황 쐐기가 내려와 자를 눌러요. 입구 밖에서 자가 활처럼 휘는 것도 보세요.', view: { pos: [-0.4, 0.98, 1.9], target: [-0.55, 0.7, 0] } },
      { id: 'hook', label: '끝 고리', hint: '위는 판에 걸고 당길 때, 아래는 벽에 밀어 댈 때예요. 눈금 0의 자리를 비교해 보세요.', view: { pos: [0.5, 2.7, 4.6], target: [-0.05, 1.45, 0] } }
    ],
    setStage,
    controls: [
      { id: 'pull', label: '당김 (손으로 잡은 길이)', min: 0, max: 100, step: 1, value: 0, unit: '%' },
      { id: 'lock', label: '잠금 (끝까지 눌러야 잠겨요)', min: 0, max: 100, step: 5, value: 0, unit: '%' }
    ],
    presets: [
      { label: '반쯤 뽑기', values: { pull: 50 } },
      { label: '끝까지 뽑기', values: { pull: 100 } },
      { label: '뽑고 잠그기', values: { pull: 100, lock: 100 } },
      { label: '손 놓기', values: { pull: 0 } },
      { label: '잠금 풀기', values: { lock: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pull' && id !== 'lock') return;
      if (!manual) startManual();
      if (id === 'pull') pullTo(v);
      else lockTo(v);
      apply();
    },
    resetControls(): void {
      backToAuto();
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.6, 2.1, 5.6], target: [0.08, 0.9, 0] },
    dispose(): void {
      rulerTex.dispose();
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
