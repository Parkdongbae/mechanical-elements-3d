// 067 구슬 나사 — 축이 돌면 레일에 막혀 돌지 못하는 너트가 곧게 가고, 축과 너트의 홈 사이에서 구슬이 구르다 바깥 관을 지나 처음 자리로 돌아온다.
// 설계표 docs/modern100-sheets/067.md · 식과 홈 면은 kit/k067.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 14 초).
// 좌표: 나사 축은 x 방향, 세계 y 1.42·z 0 의 고정 그룹. 각 φ 는 +y 에서 +z 쪽(rotation.x 의 + 방향). 카메라는 +z 쪽.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, sweep, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k067';
import { boxGeo, cylGeo, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const AX = 1.42;
const CUT = 0xf2c79b;
const ORANGE = 0xf08c1e;
const BLUE = 0x2f7fd8;
const HAND = 0x7a4fd0;
const RED = 0xd8362f;
const DQ_MIN = 0.03;

/** (z, y) 모양을 x0~x1 로 압출. 모양의 X = 세계 z, Y = 세계 y */
function prismX(shape: THREE.Shape, x0: number, x1: number): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, 0, 48);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 위가 y ≤ yCut 로 잘린 원(반지름 R)에 구멍 bore */
function flatTopRing(R: number, yCut: number, bore: number): THREE.Shape {
  const b1 = Math.asin(yCut / R);
  const sh = new THREE.Shape();
  sh.moveTo(R * Math.cos(Math.PI - b1), R * Math.sin(Math.PI - b1));
  sh.absarc(0, 0, R, Math.PI - b1, Math.PI * 2 + b1, false);
  sh.closePath();
  sh.holes.push(circlePath(0, 0, bore));
  return sh;
}

/** 구슬: 띠(적도 둘레)만 band 색인 구. 띠의 축은 처음에 y(axis 'x' 이면 x) */
function ballGeo(rad: number, base: number, band: number, halfW: number, axis: 'y' | 'x'): THREE.BufferGeometry {
  const aB = Math.asin(halfW / rad);
  const angs = new Set<number>();
  const n = 20;
  for (let i = 0; i <= n; i++) angs.add(-Math.PI / 2 + (Math.PI * i) / n);
  angs.add(-aB);
  angs.add(aB);
  const list = [...angs].sort((a, b) => a - b);
  const pts = list.map((a) => new THREE.Vector2(Math.max(0, rad * Math.cos(a)), rad * Math.sin(a)));
  const lg = new THREE.LatheGeometry(pts, 40);
  const g = lg.toNonIndexed();
  lg.dispose();
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const cb = new THREE.Color(base);
  const cd = new THREE.Color(band);
  for (let i = 0; i < pos.count; i += 3) {
    const ym = (Math.abs(pos.getY(i)) + Math.abs(pos.getY(i + 1)) + Math.abs(pos.getY(i + 2))) / 3;
    const c = ym < halfW ? cd : cb;
    for (let k = 0; k < 3; k++) {
      col[(i + k) * 3] = c.r;
      col[(i + k) * 3 + 1] = c.g;
      col[(i + k) * 3 + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  return g;
}

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). flat 이면 z 로 납작(카메라에서 세모로 보임) */
function makeArrow(len: number, color: number, name: string, flat = false): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const hl = 0.075;
  const sl = Math.max(0.01, len - hl);
  const geos: THREE.BufferGeometry[] = [];
  if (flat) {
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.02);
    sh.lineTo(sl, -0.02);
    sh.lineTo(sl, -0.055);
    sh.lineTo(len, 0);
    sh.lineTo(sl, 0.055);
    sh.lineTo(sl, 0.02);
    sh.lineTo(0, 0.02);
    sh.closePath();
    const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false });
    eg.translate(0, 0, -0.01);
    geos.push(eg);
  } else {
    const sg = new THREE.CylinderGeometry(0.014, 0.014, sl, 12);
    sg.rotateZ(-Math.PI / 2);
    sg.translate(sl / 2, 0, 0);
    const hg = new THREE.ConeGeometry(0.04, hl, 16);
    hg.rotateZ(-Math.PI / 2);
    hg.translate(len - hl / 2, 0, 0);
    geos.push(sg, hg);
  }
  for (const gg of geos) {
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

export default function buildD067(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 3.0));

  // ───────────── 재질 ─────────────
  const matSteel = steel({ grain: false });
  const matShaft = paint(0xa9c4d8, { roughness: 0.35, metalness: 0.55 });
  const matPost = plastic(0x5d7789, { grain: false });
  const matMotor = plastic(0x285887, { grain: false });
  const matNut = plastic(0xe29a52, { grain: false });
  const matClamp = plastic(0x46677c, { grain: false });
  const matCradle = plastic(0xc87545, { grain: false });
  const matCarriage = plastic(ORANGE, { grain: false });
  const matTube = paint(0x2f8a52, { roughness: 0.45, metalness: 0.1 });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  matCut.side = THREE.DoubleSide;
  const matBall = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.28, metalness: 0.55 });
  const matWeight = plastic(0x657d8d, { grain: false });
  const matBlue = plastic(BLUE, { grain: false });
  const matYellow = paint(0xf2b619, { roughness: 0.45, metalness: 0 });
  const matNavy = paint(0x27446b, { roughness: 0.45, metalness: 0 });
  const shade = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    return m;
  };

  // ───────────── 고정 부분: 레일·받침·모터 ─────────────
  // 부품을 바로 g 에 달고(검사기가 큰 덮개 그룹으로 오해하지 않게), 2단계에서 한꺼번에 숨기려고 목록에 둔다
  const rig: THREE.Object3D[] = [];
  const machine = {
    add(...os: THREE.Object3D[]): void {
      for (const o of os) {
        g.add(o);
        rig.push(o);
      }
    }
  };
  machine.add(
    named(
      mesh(
        merge([boxGeo(-1.35, 1.7, 0.18, 0.34, 0.72, 0.88), boxGeo(-1.35, 1.7, 0.18, 0.34, -0.88, -0.72)]),
        matSteel
      ),
      'baseRails'
    )
  );
  for (const [nm, x0, x1] of [['bearingL', -1.55, -1.4], ['bearingR', 1.75, 1.9]] as [string, number, number][]) {
    const sh = new THREE.Shape();
    sh.moveTo(-0.3, 0.18);
    sh.lineTo(0.3, 0.18);
    sh.lineTo(0.3, 1.86);
    sh.lineTo(-0.3, 1.86);
    sh.closePath();
    sh.holes.push(circlePath(0, AX, 0.255));
    machine.add(named(mesh(prismX(sh, x0, x1), matPost), nm));
  }
  machine.add(named(mesh(boxGeo(-2.15, -1.55, AX - 0.38, AX + 0.38, -0.38, 0.38), matMotor), 'motor'));

  // ───────────── 도는 축(spin: rotation.x = θ) ─────────────
  const spin = named(new THREE.Group(), 'axis');
  spin.position.y = AX;
  machine.add(spin);
  spin.add(shade(named(mesh(K.shaftGeo(), matShaft), 'ballScrew')));
  spin.add(named(mesh(cylGeo('x', 0.25, -1.55, -1.395, 0, 0, 32), matShaft), 'journalL'));
  spin.add(named(mesh(cylGeo('x', 0.25, 1.745, 1.9, 0, 0, 32), matShaft), 'journalR'));
  {
    // 끝의 표시판: 둘레의 90°(φ 0~90°)는 노랑, 나머지는 짙은 남색. 모양의 각 β = 90° − φ
    const pie = (b0: number, b1: number): THREE.Shape => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.lineTo(0.3 * Math.cos(b0), 0.3 * Math.sin(b0));
      s.absarc(0, 0, 0.3, b0, b1, false);
      s.closePath();
      return s;
    };
    const markG = named(new THREE.Group(), 'shaftMark');
    markG.add(shade(named(mesh(prismX(pie(0, Math.PI / 2), 1.9, 1.97), matYellow), 'shaftMarkYellow')));
    markG.add(shade(named(mesh(prismX(pie(-Math.PI * 1.5, 0), 1.9, 1.97), matNavy), 'shaftMarkNavy')));
    spin.add(markG);
  }

  // ───────────── 너트와 함께 가는 것(moveG: x = 너트 자리) ─────────────
  const moveG = named(new THREE.Group(), 'moveG');
  machine.add(moveG);
  // 이동 판과 미끄럼 블록 (세계 y)
  moveG.add(named(mesh(boxGeo(-0.72, 0.72, 0.44, 0.54, -1.05, 1.05), matCarriage), 'carriage'));
  {
    const bl: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      const xa = sx > 0 ? 0.42 : -0.68;
      const xb = sx > 0 ? 0.68 : -0.42;
      for (const sz of [-1, 1]) {
        const za = sz > 0 ? 0.66 : -0.94;
        const zb = sz > 0 ? 0.94 : -0.66;
        bl.push(boxGeo(xa, xb, 0.34, 0.44, za, zb));
        const inner0 = sz > 0 ? 0.66 : -0.72;
        const inner1 = sz > 0 ? 0.72 : -0.66;
        const outer0 = sz > 0 ? 0.88 : -0.94;
        const outer1 = sz > 0 ? 0.94 : -0.88;
        bl.push(boxGeo(xa, xb, 0.24, 0.34, inner0, inner1), boxGeo(xa, xb, 0.24, 0.34, outer0, outer1));
      }
    }
    moveG.add(named(mesh(merge(bl), matCarriage), 'slideBlocks'));
  }

  // 너트 그룹(axis 높이, 너트 좌표)
  const nutG = named(new THREE.Group(), 'nutG');
  nutG.position.y = AX;
  moveG.add(nutG);
  // 받침(이동 판 윗면에 닿음): [z, y]
  {
    const pts: V2[] = [[-0.5, -0.88], [0.5, -0.88], [0.5, -0.5455]];
    for (let i = 0; i <= 20; i++) {
      const z = 0.5 - i / 20;
      pts.push([z, -Math.sqrt(0.74 * 0.74 - z * z)]);
    }
    const sh = new THREE.Shape();
    pts.forEach(([a, b], i) => (i === 0 ? sh.moveTo(a, b) : sh.lineTo(a, b)));
    sh.closePath();
    nutG.add(named(mesh(prismX(sh, -0.55, 0.55), matCradle), 'nutCradle'));
  }
  // 0단계: 온 너트(겉만)
  const nutFull = named(mesh(prismX(flatTopRing(K.NUT_R, 0.6, 0.54), -0.74, 0.74), matNut), 'nutFull');
  nutG.add(nutFull);
  // 1단계: 아래쪽만 남긴 너트 + 양 끝의 고리
  const nutParts = named(new THREE.Group(), 'nutParts');
  nutG.add(nutParts);
  {
    const lw = K.nutLowerGeo();
    nutParts.add(named(mesh(lw.body, matNut), 'nutLower'));
    nutParts.add(shade(named(mesh(lw.cut, matCut), 'nutLowerCut')));
    const ring = flatTopRing(K.NUT_R, 0.6, 0.48);
    nutParts.add(named(mesh(merge([prismX(ring, -0.74, -0.6), prismX(flatTopRing(K.NUT_R, 0.6, 0.48), 0.6, 0.74)]), matNut), 'nutEnds'));
  }
  // 누르는 막대
  nutG.add(named(mesh(boxGeo(-0.74, 0.74, 0.6, 0.665, -0.05, 0.05), matClamp), 'tubeClamp'));

  // 관
  const tubeFull = named(new THREE.Group(), 'tubeFull');
  const tubeHalf = named(new THREE.Group(), 'tubeHalf');
  nutG.add(tubeFull, tubeHalf);
  {
    const f0 = K.tubeFrames(7.7, 8.9611, 64);
    const circ: V2[] = [];
    for (let i = 0; i < 24; i++) circ.push([0.125 * Math.cos((i / 24) * K.TAU), 0.125 * Math.sin((i / 24) * K.TAU)]);
    tubeFull.add(named(mesh(sweep(f0.pts, f0.ns, f0.bs, circ, false, true, 40), matTube), 'returnTubeFull'));
    const f1 = K.tubeFrames(K.LG + 0.3, K.L - 0.3, 96);
    const prof: V2[] = [];
    const na = 14;
    for (let i = 0; i <= na; i++) {
      const a = Math.PI / 2 + (Math.PI * i) / na;
      prof.push([0.125 * Math.cos(a), 0.125 * Math.sin(a)]);
    }
    for (let i = 0; i <= na; i++) {
      const a = (Math.PI * 3) / 2 - (Math.PI * i) / na;
      prof.push([0.095 * Math.cos(a), 0.095 * Math.sin(a)]);
    }
    tubeHalf.add(named(mesh(sweep(f1.pts, f1.ns, f1.bs, prof, false, true, 40), matTube), 'returnTube'));
    const cutProfs: V2[][] = [
      [[0, 0.095], [0.004, 0.095], [0.004, 0.125], [0, 0.125]],
      [[0, -0.125], [0.004, -0.125], [0.004, -0.095], [0, -0.095]]
    ];
    const cuts = cutProfs.map((p) => sweep(f1.pts, f1.ns, f1.bs, p, false, true, 40));
    tubeHalf.add(shade(named(mesh(merge(cuts), matCut), 'returnTubeCut')));
  }

  // 구슬 52개: 한 InstancedMesh(51개) + 빨간 구슬
  const ballInst = new THREE.InstancedMesh(ballGeo(K.RB, 0xd9e4ec, 0x27446b, 0.0175, 'y'), matBall, K.BALLS - 1);
  ballInst.name = 'balls';
  ballInst.frustumCulled = false;
  ballInst.castShadow = true;
  const ballRed = mesh(ballGeo(K.RB, RED, 0xffffff, 0.0175, 'y'), matBall);
  ballRed.name = 'ballRed';
  ballRed.frustumCulled = false;
  ballRed.matrixAutoUpdate = false;
  const ballsG = named(new THREE.Group(), 'ballsG');
  ballsG.add(ballInst, ballRed);
  nutG.add(ballsG);

  const _p = new Float64Array(3);
  const _t = new Float64Array(3);
  const _r = new Float64Array(3);
  const _b = new Float64Array(3);
  const mtx = new THREE.Matrix4();
  const placeBalls = (theta: number): void => {
    for (let k = 0; k < K.BALLS; k++) {
      const s = K.ballS(k, theta);
      K.pathAt(s, _p, _t);
      K.frameAt(_p, _t, _r, _b);
      const a = K.spinAt(s);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x0 = _t[0]! * ca + _r[0]! * sa;
      const x1 = _t[1]! * ca + _r[1]! * sa;
      const x2 = _t[2]! * ca + _r[2]! * sa;
      const y0 = _r[0]! * ca - _t[0]! * sa;
      const y1 = _r[1]! * ca - _t[1]! * sa;
      const y2 = _r[2]! * ca - _t[2]! * sa;
      mtx.set(x0, y0, _b[0]!, _p[0]!, x1, y1, _b[1]!, _p[1]!, x2, y2, _b[2]!, _p[2]!, 0, 0, 0, 1);
      if (k === 0) {
        ballRed.matrix.copy(mtx);
        ballRed.matrixWorldNeedsUpdate = true;
      } else ballInst.setMatrixAt(k - 1, mtx);
    }
    ballInst.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 2단계: 곧게 편 두 길 ─────────────
  const st2 = named(new THREE.Group(), 'flatStage');
  g.add(st2);
  const XL = -1.05;
  const XR = 1.05;
  const moverL = named(new THREE.Group(), 'moverL');
  const moverR = named(new THREE.Group(), 'moverR');
  st2.add(named(mesh(boxGeo(XL - 0.95, XL + 0.95, 0.18, 0.6, -0.28, 0.28), matBlue), 'flatScrewL'));
  st2.add(named(mesh(boxGeo(XR - 0.95, XR + 0.95, 0.18, 0.49, -0.28, 0.28), matBlue), 'flatScrewR'));
  moverL.add(named(mesh(boxGeo(-0.62, 0.62, 0.6, 0.86, -0.28, 0.28), matCarriage), 'flatNutL'));
  moverL.add(named(mesh(boxGeo(-0.42, 0.42, 0.86, 1.42, -0.25, 0.25), matWeight), 'weightL'));
  moverR.add(named(mesh(boxGeo(-0.62, 0.62, 0.71, 0.97, -0.28, 0.28), matCarriage), 'flatNutR'));
  moverR.add(named(mesh(boxGeo(-0.42, 0.42, 0.97, 1.53, -0.25, 0.25), matWeight), 'weightR'));
  st2.add(moverL, moverR);
  const flatBalls: THREE.Mesh[] = [];
  const flatBallHold: THREE.Group[] = [];
  const bgeo2 = ballGeo(0.11, 0xd9e4ec, RED, 0.022, 'x');
  for (let i = 0; i < 3; i++) {
    const hold = new THREE.Group();
    hold.position.y = 0.6;
    const m = named(mesh(bgeo2, matBall), `flatBall${i}`);
    hold.add(m);
    st2.add(hold);
    flatBalls.push(m);
    flatBallHold.push(hold);
  }

  // ───────────── 화살표 ─────────────
  const nutMove = makeArrow(0.4, 0x20a464, 'nutMove');
  nutMove.position.set(0, 2.42 - AX, 0);
  nutG.add(nutMove);
  const frontTurn = makeArrow(0.4, 0xb53884, 'frontTurn', true);
  moveG.add(frontTurn);
  const slidePush = makeArrow(0.5, HAND, 'slidePush');
  const rollPush = makeArrow(0.16, HAND, 'rollPush');
  const slideFriction = makeArrow(0.5, RED, 'slideFriction');
  const rollDrag = makeArrow(0.16, RED, 'rollDrag');
  st2.add(slidePush, rollPush, slideFriction, rollDrag);

  // ───────────── 지시선이 닿는 보이지 않는 작은 삼각형 ─────────────
  const tipGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
  const tipMat = new THREE.MeshBasicMaterial({ visible: false });
  const tip = (name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh => {
    const m = named(new THREE.Mesh(tipGeo, tipMat), name);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  tip('tipMotor', g, -1.85, 1.55, 0.381);
  tip('tipShaft', g, 1.45, 1.62, 0.371);
  tip('tipNut', nutG, 0.35, 0.48, 0.564);
  tip('tipCarriage', moveG, 0.45, 0.49, 1.051);
  tip('tipRail', g, 1.5, 0.28, 0.881);
  tip('tipPost', g, 1.82, 1.78, 0.301);
  tip('tipShaft1', moveG, -0.95, 1.63, 0.364);
  tip('tipNutCut', moveG, 0.35, 1.421, 0.64);
  tip('tipBall', moveG, -0.1375, 1.688, 0.463);
  {
    const sm = (K.LG + K.L) / 2;
    const fr = K.tubeFrames(sm, sm + 0.01, 1);
    const n0 = fr.ns[0]!;
    const b0 = fr.bs[0]!;
    const c0 = fr.pts[0]!;
    const up = c0.clone().addScaledVector(b0, 0.11).addScaledVector(n0, 0.002);
    const dn = c0.clone().addScaledVector(b0, -0.11).addScaledVector(n0, 0.002);
    const pick = up.y >= dn.y ? up : dn;
    tip('tipTube', nutG, pick.x, pick.y, pick.z);
  }
  tip('tipFlatL', st2, -0.35, 0.35, 0.281);
  tip('tipFlatNutR', moverR, 0, 0.84, 0.281);
  const holdTip = tip('tipFlatBall', flatBallHold[0]!, 0, 0, 0.111);
  void holdTip;

  // ───────────── 이름표 ─────────────
  const tags0 = named(new THREE.Group(), 'tags0');
  const tags1 = named(new THREE.Group(), 'tags1');
  const tags2 = named(new THREE.Group(), 'tags2');
  g.add(tags0, tags1, tags2);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const addTag = (parent: THREE.Group, stg: number, text: string, pos: [number, number, number], scale: number, target: string | null): THREE.Group => {
    const w = named(new THREE.Group(), `tagWrap_${stg}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    w.position.set(...pos);
    w.scale.set(scale, scale, 1);
    parent.add(w);
    return w;
  };
  // 0단계
  addTag(tags0, 0, '모터', [-1.85, 2.02, 0], 0.75, 'tipMotor');
  // 설계표의 (1.28, 2.02)는 너트가 오른쪽 끝에 올 때 너트 모서리를 덮어서 위로 올림
  addTag(tags0, 0, '나사 축', [1.45, 2.62, 0], 0.75, 'tipShaft');
  const tagNut0 = addTag(tags0, 0, '너트', [0, 2.48, 0.2], 0.75, 'tipNut');
  const tagCarr0 = addTag(tags0, 0, '이동 판', [0, 0.36, 1.35], 0.75, 'tipCarriage');
  addTag(tags0, 0, '안내 레일', [1.75, 0.5, 1.2], 0.7, 'tipRail');
  addTag(tags0, 0, '받침 기둥', [2.0, 2.25, 0], 0.7, 'tipPost');
  // 1단계(너트 좌표: 그룹이 너트를 따라간다)
  addTag(tags1, 1, '나사 축', [-1.05, 2.07, 0], 0.55, 'tipShaft1');
  addTag(tags1, 1, '구슬 돌아오는 관', [0.78, 2.28, 0], 0.55, 'tipTube');
  addTag(tags1, 1, '아래쪽만 남긴 너트', [0.75, 0.93, 0.75], 0.55, 'tipNutCut');
  addTag(tags1, 1, '쇠구슬', [-0.7, 0.93, 0.75], 0.55, 'tipBall');
  const tagMove1 = addTag(tags1, 1, '너트가 가는 쪽', [0.6, 2.5, 0], 0.5, null);
  const tagTurn1 = addTag(tags1, 1, '축 앞면이 도는 쪽', [1.18, 1.42, 0.52], 0.5, null);
  // 2단계
  addTag(tags2, 2, '미끄러지는 보통 나사', [XL, 1.86, 0], 0.72, null);
  addTag(tags2, 2, '굴러가는 구슬 나사', [XR, 1.86, 0], 0.72, null);
  addTag(tags2, 2, '축 쪽', [0, 0.28, 0.29], 0.65, 'tipFlatL');
  const tagNutR2 = addTag(tags2, 2, '너트 쪽', [XR, 0.84, 0.29], 0.6, 'tipFlatNutR');
  addTag(tags2, 2, '쇠구슬', [0, 0.6, 0.29], 0.65, 'tipFlatBall');
  const tagWL = addTag(tags2, 2, '같은 무게', [XL, 1.16, 0.29], 0.6, null);
  const tagWR = addTag(tags2, 2, '같은 무게', [XR, 1.27, 0.29], 0.6, null);
  const tagPushL = addTag(tags2, 2, '미는 힘', [XL, 1.02, 0.1], 0.55, null);
  const tagPushR = addTag(tags2, 2, '미는 힘', [XR, 1.14, 0.1], 0.55, null);
  const tagFric = addTag(tags2, 2, '마찰력', [XL, 0.4, 0.29], 0.55, null);
  const tagDrag = addTag(tags2, 2, '작은 구름 저항', [XR, 0.36, 0.29], 0.55, null);

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const follow: [number, number, number] = [0, 0, 0];
  const cur = { q: 0, d: -0.3, qdir: 0 };

  // ───────────── 조작: 모터의 방향과 빠르기 ─────────────
  // 모터 빠르기 m(−1~1, + = 너트가 오른쪽(+x)으로 가는 쪽)이 q 를 dq/dt = m·VMAX 로 적분한다(자동 움직임의 최대 dq/dt 는 0.25).
  // 축 각 θ 와 너트 자리 xn 과 구슬의 자리는 모두 q 의 같은 식(thetaOf·nutX·ballS)이라 이어서 세면 튀지 않는다.
  // 너트가 끝(q 0 또는 1: 이동 판이 끝 멈춤쇠에 닿는 자리)에 닿으면 모터가 막혀(m = 0) 더 가지 못하고, 거꾸로 돌리면 돌아온다.
  const VMAX = 0.25;
  const MOT_T = 0.3;
  const RET_T = 0.9;
  let manual = false;
  let mq = 0;
  let mot = 0;
  let tgt = 0;
  let off = 0;
  let lastSpeed = 1;
  let stalled = false;
  const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
  const autoQ = (): number => clamp01(K.qOf(tm) + off);
  const autoV = (): number => K.dqOf(tm) - off / RET_T;
  const curQ = (): number => (manual ? mq : autoQ());
  const curV = (): number => (manual ? mot * VMAX : autoV());
  const advanceManual = (span: number): void => {
    if (!(span > 0)) return;
    const e = Math.exp(-span / MOT_T);
    let q = mq + VMAX * (tgt * span + (mot - tgt) * MOT_T * (1 - e));
    mot = tgt + (mot - tgt) * e;
    if (q >= 1 || q <= 0) {
      q = q >= 1 ? 1 : 0;
      mot = 0;
    }
    mq = q;
  };
  const updateStall = (): void => {
    stalled = manual && ((mq >= 1 && tgt > 0.001) || (mq <= 0 && tgt < -0.001));
  };

  const apply = (): void => {
    updateStall();
    const q = curQ();
    const dq = curV();
    const qdir = Math.abs(dq) > DQ_MIN ? Math.sign(dq) : 0;
    const xn = K.nutX(q);
    const d = K.FLAT_D(q);
    cur.q = q;
    cur.d = d;
    cur.qdir = qdir;
    follow[0] = xn;
    spin.rotation.x = K.thetaOf(q);
    moveG.position.x = xn;
    if (stage === 1) placeBalls(K.thetaOf(q));

    // 0단계 이름표(너트·이동 판을 따라감)
    tagNut0.position.x = xn - 0.15;
    tagCarr0.position.x = xn;
    // 1단계: 그룹이 너트를 따라가고, 화살표 이름표는 움직이는 쪽에 둔다
    tags1.position.x = xn;
    const moving = qdir !== 0;
    nutMove.visible = stage === 1 && moving;
    frontTurn.visible = stage === 1 && moving;
    tagMove1.visible = stage === 1 && moving;
    tagTurn1.visible = stage === 1 && moving;
    if (moving) {
      nutMove.position.x = -0.2 * qdir;
      nutMove.rotation.y = qdir > 0 ? 0 : Math.PI;
      frontTurn.position.set(1.0, AX - 0.2 * qdir, 0.52);
      frontTurn.rotation.z = (qdir * Math.PI) / 2;
      tagMove1.position.x = qdir * 0.6;
      tagTurn1.position.y = AX + 0.37 * qdir;
    }

    // 2단계: 두 길
    moverL.position.x = XL + d;
    moverR.position.x = XR + d;
    for (let i = 0; i < 3; i++) {
      flatBallHold[i]!.position.x = XR + (i - 1) * 0.36 + d / 2;
      flatBalls[i]!.rotation.z = -d / (2 * 0.11);
    }
    const on2 = stage === 2 && moving;
    slidePush.visible = rollPush.visible = slideFriction.visible = rollDrag.visible = on2;
    tagPushL.visible = tagPushR.visible = tagFric.visible = tagDrag.visible = on2;
    if (moving) {
      const faceL = XL + d - 0.62 * qdir;
      const faceR = XR + d - 0.62 * qdir;
      slidePush.position.set(faceL - qdir * 0.5, 0.73, 0.1);
      slidePush.rotation.y = qdir > 0 ? 0 : Math.PI;
      rollPush.position.set(faceR - qdir * 0.16, 0.84, 0.1);
      rollPush.rotation.y = qdir > 0 ? 0 : Math.PI;
      slideFriction.position.set(XL + d, 0.605, 0.31);
      slideFriction.rotation.y = qdir > 0 ? Math.PI : 0;
      rollDrag.position.set(XR + d, 0.715, 0.31);
      rollDrag.rotation.y = qdir > 0 ? Math.PI : 0;
      tagPushL.position.x = XL + d - qdir * 0.87;
      tagPushR.position.x = XR + d - qdir * 0.8;
      tagFric.position.x = XL + d;
      tagDrag.position.x = XR + 0.5 * d;
    }
    tagNutR2.position.x = XR + d;
    tagWL.position.x = XL + d;
    tagWR.position.x = XR + d;
  };

  const setStageVis = (): void => {
    const s = stage;
    for (const o of rig) o.visible = s <= 1;
    nutFull.visible = s === 0;
    tubeFull.visible = s === 0;
    nutParts.visible = s === 1;
    tubeHalf.visible = s === 1;
    ballsG.visible = s === 1;
    st2.visible = s === 2;
    tags0.visible = s === 0;
    tags1.visible = s === 1;
    tags2.visible = s === 2;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    setStageVis();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const q = cur.q;
    if (stage <= 1) {
      out.push({ label: '축이 돈 바퀴 수', value: `${(3 * q).toFixed(2)}바퀴` });
      out.push({ label: '너트가 간 거리', value: `${(3 * q).toFixed(2)}리드` });
    }
    if (stage === 1) out.push({ label: '홈에서 구슬이 돈 바퀴 수', value: `${(1.302 * q).toFixed(2)}바퀴` });
    if (manual) {
      const pct = Math.round(Math.abs(mot) * 100);
      out.push({ label: '모터', value: pct < 1 ? '멈춤' : `${pct}% ${mot > 0 ? '앞으로(너트가 오른쪽으로)' : '뒤로(너트가 왼쪽으로)'}` });
      if (stalled) out.push({ label: '끝', value: '이동 판이 끝 멈춤쇠에 닿아 더 가지 못해요. 모터를 반대로 돌리면 돌아와요.' });
      out.push({ label: '조작', value: '모터가 돌면 축이 제자리에서 돌고, 레일이 너트의 회전을 막아 너트가 곧게 가요. 축이 거꾸로 돌면 너트도 거꾸로 가고 구슬도 반대로 돌아요. 빠르기는 짧게 부드럽게 바뀌어요.' });
    }
    if (stage === 2) {
      out.push({ label: '너트 쪽이 간 거리', value: `${(cur.d + 0.3).toFixed(2)}칸` });
      out.push({ label: '구슬 중심이 간 거리', value: `${((cur.d + 0.3) / 2).toFixed(2)}칸` });
    }
    const principle = [
      '레일이 너트의 회전을 막아요. 축이 한 바퀴 돌면 너트는 리드만큼 곧게 가요.',
      '구슬은 두 홈 사이를 굴러요. 안쪽과 바깥쪽 길의 길이가 달라서, 구슬은 축의 절반보다 조금 느리게 돌아요.',
      '왼쪽은 면끼리 미끄러져요. 오른쪽은 구슬의 위와 아래가 면에 대해 미끄러지지 않고 굴러서 마찰이 작아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '마찰이 작아서 뒤에서 밀면 축이 거꾸로 돌 수 있어요. 세로로 쓸 때는 떨어지지 않도록 브레이크가 필요할 수 있어요.' });
    if (stage <= 1) out.push({ label: '메모', value: '크게 키운 설명용 모형이에요. 축을 받치는 베어링과 기름·먼지 막이는 생략했어요. 실제로는 속 되돌림 부품이나 끝마개로 구슬을 돌려보내기도 해요.' });
    if (stage === 1) out.push({ label: '메모', value: '너트 위쪽과 관의 보는 쪽을 잘랐어요. 구슬은 관 속에서도 굴러요. 축이 같은 쪽으로 계속 돌면 구슬도 계속 같은 길을 돌아요.' });
    if (stage === 2) out.push({ label: '메모', value: '둥근 홈을 곧게 폈기 때문에 이 그림에서만 구슬이 정확히 절반을 가요. 화살표의 길이 비는 실제 값이 아니에요.' });
    return out;
  };

  const views = [
    { pos: [0.6, 2.85, 5.85] as [number, number, number], target: [-0.07, 1.1, 0] as [number, number, number] },
    { pos: [0.34, 3.1, 3.35] as [number, number, number], target: [0, 1.5, 0.02] as [number, number, number] },
    { pos: [0, 1.85, 5.35] as [number, number, number], target: [0, 0.98, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '나사 축은 제자리에서 돌아요. 레일 위의 너트와 이동 판은 어느 쪽으로 가나요?', view: views[0]! },
      { id: 'balls', label: '구슬의 길', hint: '빨간 구슬을 따라가 보세요. 홈 끝에서 관을 지나 처음 자리로 돌아와요.', view: views[1]! },
      { id: 'roll', label: '미끄럼과 구름', hint: '같은 무게를 움직여요. 미끄러지는 면과 구슬이 구르는 면을 비교해 보세요.', view: views[2]! }
    ],
    setStage,
    followPoint(): readonly [number, number, number] | null {
      return stage === 1 ? follow : null;
    },
    controls: [{ id: 'mot', label: '모터', min: -100, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      { label: '앞으로', values: { mot: 100 } },
      { label: '멈춤', values: { mot: 0 } },
      { label: '뒤로', values: { mot: -100 } },
      { label: '천천히', values: { mot: 25 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'mot') return;
      if (!manual) {
        mq = autoQ();
        mot = Math.max(-1, Math.min(1, autoV() / VMAX));
        off = 0;
        manual = true;
      }
      tgt = Math.max(-1, Math.min(1, v / 100));
      if (lastSpeed <= 0) mot = tgt;
      if ((mq >= 1 && mot > 0) || (mq <= 0 && mot < 0)) mot = 0;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      off = mq - K.qOf(tm);
      manual = false;
      tgt = 0;
      mot = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      const span = dt * speed;
      tm += span;
      if (manual) advanceManual(span);
      else if (off !== 0) {
        off *= Math.exp(-span / RET_T);
        if (Math.abs(off) < 1e-4) off = 0;
      }
      apply();
    },
    view: views[0]!,
    dispose(): void {
      for (const grp of [tags0, tags1, tags2]) {
        grp.traverse((o) => {
          const s = o as THREE.Sprite;
          if (s.isSprite === true) s.material.map?.dispose();
        });
      }
    }
  };
}
