// 011 눌러서 돌리는 물걸레 밀대 — 돌지 않는 너트가 곧게 내려가면 꼬인 막대가 돌고, 한 방향 클러치가 누를 때만 걸레를 밀며, 물방울은 곧게 날아가 바구니 틈을 지나 통 벽에 닿는다.
// 설계표 docs/modern100-sheets/011.md · 식은 kit/k011.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 14 초).
// 모든 회전축은 x 0, z 0 의 세로선. 위에서 보아 반시계가 rotation.y 의 +. 「평면 묶음」(rotation.x = −π/2)의 (px, py, pz) 는 세계 (px, pz, −py).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { coilSpring, floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel, brass } from '../../models/materials';
import {
  circlePts,
  extrude,
  hexPrism,
  lathe,
  loft,
  merge,
  mesh,
  pathFrom,
  rodProfile,
  tubeProfile,
  type LoftLayer,
  type V2
} from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k011';
import { DEG, boxMesh, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const WHITE = 0xf4f6f8;
const wrap2pi = (a: number): number => a - Math.round(a / K.TWO_PI) * K.TWO_PI;

/** 직사각형 둘레 점(반시계, 변마다 n 칸) */
function rectPts(w: number, h: number, n: number): V2[] {
  const hw = w / 2;
  const hh = h / 2;
  const out: V2[] = [];
  const side = (a: V2, b: V2): void => {
    for (let i = 0; i < n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  };
  side([-hw, -hh], [hw, -hh]);
  side([hw, -hh], [hw, hh]);
  side([hw, hh], [-hw, hh]);
  side([-hw, hh], [-hw, -hh]);
  return out;
}

/** y0~y1 사이를 0.01 간격으로 나눈 층(z = y, 비틀림은 기준 높이 2.07 에서 센다) */
function twistLayers(y0: number, y1: number): LoftLayer[] {
  const n = Math.round((y1 - y0) / 0.01);
  const out: LoftLayer[] = [];
  for (let j = 0; j <= n; j++) {
    const y = y0 + 0.01 * j;
    out.push({ z: y, s: 1, rot: (K.TWO_PI * (y - K.Y_REF)) / K.P });
  }
  return out;
}

/** 평면 묶음 안의 세로 원기둥(평면 z 0..1 = 세계 y). 중심이 평면 (0,0) */
function planCylGeo(r: number, y0: number, y1: number, segs = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (y0 + y1) / 2);
  return g;
}

/** 위(+y 방향) 또는 아래를 가리키는 화살표 한 쌍(손잡이 양옆). tipY = 끝점 높이 */
function forceArrowGeo(fromY: number, tipY: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const dir = Math.sign(tipY - fromY);
  const headLen = 0.11;
  const baseY = tipY - dir * headLen;
  for (const sx of [-0.28, 0.28]) {
    const shaft = new THREE.CylinderGeometry(0.022, 0.022, Math.abs(baseY - fromY), 12);
    shaft.translate(sx, (baseY + fromY) / 2, 0.02);
    const head = new THREE.ConeGeometry(0.055, headLen, 16);
    if (dir < 0) head.rotateX(Math.PI);
    head.translate(sx, baseY + (dir * headLen) / 2, 0.02);
    parts.push(shaft, head);
  }
  return merge(parts);
}

export default function buildD011(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  const fixed = new THREE.Group();
  fixed.name = 'fixed';
  const handleG = new THREE.Group(); // position.y = −x (돌지 않음)
  handleG.name = 'handleG';
  const rodG = new THREE.Group(); // rotation.y = ψ
  rodG.name = 'rodG';
  const mopG = new THREE.Group(); // rotation.y = Θ
  mopG.name = 'mopG';
  g.add(fixed, handleG, rodG, mopG);

  const tubMat = paint(0x7f9cae, { roughness: 0.6, metalness: 0 });
  const capMat = paint(CUT, { roughness: 0.6, metalness: 0 });
  const addCap = (parent: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, name: string, depth = 0.004): void => {
    const m = boxMesh(x0, x1, y0, y1, 0, depth, capMat, name);
    m.castShadow = false;
    parent.add(m);
  };

  // ───────────── fixed: 물통 · 받침축 · 물 ─────────────
  const tubFull = new THREE.Group();
  tubFull.name = 'tubFullG';
  const tubHalf = new THREE.Group();
  tubHalf.name = 'tubHalfG';
  fixed.add(tubFull, tubHalf);
  {
    const prof: V2[] = [[0, 0.18], [0.96, 0.18], [0.96, 1.28], [1.0, 1.28], [1.0, 1.33], [0.9, 1.33], [0.9, 0.24], [0, 0.24]];
    tubFull.add(named(mesh(lathe(prof, 64), tubMat), 'tubFull'));
    tubHalf.add(named(mesh(lathe(prof, 64, Math.PI / 2, Math.PI), tubMat), 'tubHalf'));
    // 앞쪽(z > 0)을 잘라 낸 단면(1단계)
    for (const sg of [-1, 1]) {
      const a = sg > 0 ? 0.9 : -0.96;
      const b = sg > 0 ? 0.96 : -0.9;
      addCap(tubHalf, a, b, 0.24, 1.28, 'tubCutWall');
      addCap(tubHalf, sg > 0 ? 0.9 : -1.0, sg > 0 ? 1.0 : -0.9, 1.28, 1.33, 'tubCutRim');
    }
    addCap(tubHalf, -0.96, 0.96, 0.18, 0.24, 'tubCutFloor');
  }
  const post = new THREE.Group();
  post.name = 'post';
  fixed.add(post);
  post.add(
    mesh(
      lathe([[0, 0.23], [0.08, 0.23], [0.08, 0.24], [0.18, 0.24], [0.18, 0.28], [0.08, 0.28], [0.08, 0.66], [0, 0.66]], 48),
      steel()
    )
  );

  // 모인 물: 높이 1 인 모양(아래가 원점)의 scale.y 만 바꾼다
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x4aaee6, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide });
  const waterFull = new THREE.Mesh(new THREE.CylinderGeometry(0.895, 0.895, 1, 64).translate(0, 0.5, 0), waterMat);
  waterFull.name = 'waterFull';
  waterFull.position.y = K.WATER_Y0;
  const waterHalf = new THREE.Group();
  waterHalf.name = 'waterHalfG';
  waterHalf.position.y = K.WATER_Y0;
  const waterHalfBody = new THREE.Mesh(new THREE.CylinderGeometry(0.895, 0.895, 1, 48, 1, false, Math.PI / 2, Math.PI).translate(0, 0.5, 0), waterMat);
  const waterFront = new THREE.Mesh(new THREE.PlaneGeometry(1.79, 1).translate(0, 0.5, 0), waterMat);
  waterFront.position.z = 0.001;
  waterHalf.add(waterHalfBody, waterFront);
  for (const w of [waterFull, waterHalf]) {
    w.renderOrder = 5;
    setMM(w, { kind: 'flow' });
    w.traverse((o) => {
      (o as THREE.Mesh).castShadow = false;
      (o as THREE.Mesh).receiveShadow = false;
    });
    fixed.add(w);
  }
  // 수면의 가장자리(눈에 보이는 선) — 물과 함께 보이고 숨기며 수면과 함께 오르내린다
  const edgeMat = paint(0x1f7fc0, { roughness: 0.4, metalness: 0 });
  const edgeProf: V2[] = [[0.885, -0.006], [0.899, -0.006], [0.899, 0], [0.885, 0]];
  const edgeFull = named(mesh(lathe(edgeProf, 64, 0, K.TWO_PI, 20), edgeMat), 'waterEdgeFull');
  const edgeHalf = named(mesh(lathe(edgeProf, 64, Math.PI / 2, Math.PI, 20), edgeMat), 'waterEdgeHalf');
  edgeFull.castShadow = edgeHalf.castShadow = false;
  fixed.add(edgeFull, edgeHalf);

  // ───────────── handleG: 바깥 자루 · 손잡이 고무 · 너트 · 힘 화살표 ─────────────
  const tubeMat = plastic(0xd5dde3, { grain: false });
  const gripMat = plastic(0x4a5058, { grain: false });
  const tubeFullG = new THREE.Group();
  tubeFullG.name = 'tubeFullG';
  const tubeHalfG = new THREE.Group();
  tubeHalfG.name = 'tubeHalfG';
  handleG.add(tubeFullG, tubeHalfG);
  {
    const tp = tubeProfile(0.14, 0.17, 2.0, 3.1, 0.004);
    const gp = tubeProfile(0.17, 0.195, 2.65, 3.08, 0.004);
    tubeFullG.add(named(mesh(lathe(tp, 64), tubeMat), 'tubeFull'), named(mesh(lathe(gp, 64), gripMat), 'gripFull'));
    tubeHalfG.add(named(mesh(lathe(tp, 64, Math.PI / 2, Math.PI), tubeMat), 'tubeHalf'), named(mesh(lathe(gp, 64, Math.PI / 2, Math.PI), gripMat), 'gripHalf'));
    for (const sg of [-1, 1]) {
      const a = sg > 0 ? 0.14 : -0.17;
      const b = sg > 0 ? 0.17 : -0.14;
      addCap(tubeHalfG, a, b, 2.0, 3.1, 'tubeCut');
      addCap(tubeHalfG, sg > 0 ? 0.17 : -0.195, sg > 0 ? 0.195 : -0.17, 2.65, 3.08, 'gripCut');
    }
    handleG.add(named(mesh(lathe(rodProfile(0.185, 3.1, 3.16, 0.008, 0.008), 64), plastic(0x4a5058, { grain: false })), 'handleTop'));
    // 자루가 돌지 않는 것을 보이는 노란 세로줄(0단계)
    const mk = boxMesh(-0.012, 0.012, 2.15, 2.6, 0.168, 0.176, paint(0xf2b619, { roughness: 0.5, metalness: 0 }), 'noTurnMark');
    mk.castShadow = false;
    tubeFullG.add(mk);
  }
  // 너트(초록): 구멍은 가로 0.212 × 세로 0.082, 막대와 같은 비틀림 식
  const nutMat = plastic(0x2fae5a, { grain: false });
  {
    const geo = loft(circlePts(0.14, 64), [rectPts(0.212, 0.082, 8)], twistLayers(1.97, 2.14));
    geo.rotateX(-Math.PI / 2);
    handleG.add(named(mesh(geo, nutMat), 'nut'));
    handleG.add(named(mesh(lathe(tubeProfile(0.14, 0.17, 1.97, 1.998, 0.002), 64), nutMat), 'nutRim'));
  }
  // 누르는 힘·올리는 힘 화살표(보라)
  const forceMat = glow(0x7a4fd0, 0.9);
  const pressArrow = named(mesh(forceArrowGeo(3.0, 2.58), forceMat), 'pressArrow');
  const liftArrow = named(mesh(forceArrowGeo(2.66, 3.08), forceMat), 'liftArrow');
  for (const a of [pressArrow, liftArrow]) {
    a.castShadow = false;
    setMM(a, { kind: 'arrow' });
    handleG.add(a);
  }

  // ───────────── rodG: 꼬인 막대 · 안쪽 바퀴 · 멈춤쇠 · 용수철 ─────────────
  const rodMat = plastic(BLUE, { grain: false });
  const rodOutline = rectPts(0.2, 0.07, 8);
  {
    const lg = loft(rodOutline, [], twistLayers(1.04, 2.28));
    lg.rotateX(-Math.PI / 2);
    rodG.add(named(mesh(lg, rodMat), 'rodLong'));
    const sg = loft(rodOutline, [], twistLayers(1.04, 1.12));
    sg.rotateX(-Math.PI / 2);
    const rs = named(mesh(sg, rodMat), 'rodShort');
    rodG.add(rs);
    const cut = boxMesh(-0.098, 0.098, -0.0015, 0.0015, -0.033, 0.033, capMat, 'rodCut');
    cut.position.y = 1.1215;
    cut.rotation.y = (K.TWO_PI * (1.12 - K.Y_REF)) / K.P;
    cut.castShadow = false;
    rodG.add(cut);
  }
  const hubMat = plastic(BLUE, { grain: false });
  {
    rodG.add(named(mesh(lathe(rodProfile(0.25, 0.89, 0.915, 0.003, 0.003), 64), hubMat), 'hubDisk'));
    const body = lathe(
      [[0, 0.82], [0.05, 0.82], [0.05, 0.88], [0.08, 0.88], [0.08, 0.89], [0.13, 0.89], [0.13, 0.99], [0.112, 0.99], [0.112, 1.06], [0, 1.06]],
      48
    );
    rodG.add(named(mesh(body, hubMat), 'hubBody'));
  }
  const hubPlan = new THREE.Group();
  hubPlan.name = 'hubPlan';
  hubPlan.rotation.x = -Math.PI / 2;
  rodG.add(hubPlan);
  const whiteMat = paint(WHITE, { roughness: 0.4, metalness: 0 });
  {
    const dot = mesh(planCylGeo(0.012, 0.99, 0.994, 16), whiteMat);
    dot.name = 'hubMark';
    dot.position.set(0.07, 0.085, 0);
    dot.castShadow = false;
    hubPlan.add(dot);
  }
  const pawlMat = paint(0xf2b619, { roughness: 0.5, metalness: 0 });
  const pinMat = steel();
  const pawlSets: THREE.Group[] = [];
  const pawls: THREE.Group[] = [];
  const springs: THREE.Mesh[] = [];
  const pushArrows: THREE.Group[] = [];
  {
    // 윤곽: 원 (0,0) 0.020 과 원 (0.18,0) 0.012 를 바깥 공통 접선으로
    const ph = Math.acos(0.008 / 0.18);
    const s = new THREE.Shape();
    s.moveTo(0.02 * Math.cos(ph), 0.02 * Math.sin(ph));
    s.absarc(0, 0, 0.02, ph, K.TWO_PI - ph, false);
    s.lineTo(0.18 + 0.012 * Math.cos(-ph), 0.012 * Math.sin(-ph));
    s.absarc(0.18, 0, 0.012, -ph, ph, false);
    s.closePath();
    const pawlGeo = extrude(s, 0.068, 0, 16);
    const pinGeo = planCylGeo(0.01, 0.91, 0.992, 16);
    const pushRodGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.065, 8);
    pushRodGeo.rotateZ(-Math.PI / 2);
    pushRodGeo.translate(0.0325, 0, 0);
    const pushConeGeo = new THREE.ConeGeometry(0.02, 0.035, 12);
    pushConeGeo.rotateZ(-Math.PI / 2);
    pushConeGeo.translate(0.0825, 0, 0);
    const pushMat = glow(0xe03a2e, 0.9);
    const p0 = K.pawlPose(0, { sigma: 0, tx: 0, ty: 0, R: 0 });
    for (let k = 0; k < 3; k++) {
      const set = new THREE.Group();
      set.rotation.z = k * 120 * DEG;
      hubPlan.add(set);
      pawlSets.push(set);
      const pivot = new THREE.Group();
      pivot.position.set(K.Q[0], K.Q[1], 0);
      set.add(pivot);
      const pawl = new THREE.Group();
      pawl.name = `pawl${k}`;
      const pm = mesh(pawlGeo, pawlMat);
      pm.position.z = 0.951;
      pm.castShadow = false;
      pawl.add(pm);
      pivot.add(pawl);
      pawls.push(pawl);
      const pin = mesh(pinGeo, pinMat);
      pin.name = `pawlPin${k}`;
      pin.castShadow = false;
      pivot.add(pin);
      const sp = coilSpring(0.0095, 0.0045, 6);
      sp.material = paint(0x2fae5a, { roughness: 0.4, metalness: 0 });
      sp.name = `pawlSpring${k}`;
      sp.position.z = 0.951;
      sp.castShadow = false;
      set.add(sp);
      springs.push(sp);
      const pa = new THREE.Group();
      pa.name = `pushArrow${k}`;
      pa.position.set(K.R_PAWL0, 0, 1.01);
      pa.rotation.z = p0.sigma;
      const pr = mesh(pushRodGeo, pushMat);
      const pc = mesh(pushConeGeo, pushMat);
      pr.castShadow = pc.castShadow = false;
      pa.add(pr, pc);
      setMM(pa, { kind: 'arrow' });
      set.add(pa);
      pushArrows.push(pa);
    }
  }

  // ───────────── mopG: 톱니 고리 · 덮개 · 걸레 판 · 걸레 가닥 · 바구니 ─────────────
  const ringPlan = new THREE.Group();
  ringPlan.name = 'ringPlan';
  ringPlan.rotation.x = -Math.PI / 2;
  mopG.add(ringPlan);
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 0.37, 0, K.TWO_PI, false);
    sh.holes.push(pathFrom(K.ringHolePts()));
    const ring = mesh(extrude(sh, 0.12, 0, 72), paint(ORANGE, { roughness: 0.5, metalness: 0 }));
    ring.name = 'clutchRing';
    ring.position.z = 0.94;
    ringPlan.add(ring);
    const rm = mesh(planCylGeo(0.014, 1.0, 1.004, 16), whiteMat);
    rm.name = 'ringMark';
    rm.position.set(0.345, 0, 0);
    rm.castShadow = false;
    ringPlan.add(rm);
    const cm = mesh(planCylGeo(0.016, 1.03, 1.034, 16), whiteMat);
    cm.name = 'coverMark';
    cm.position.set(0.3, 0, 0);
    cm.castShadow = false;
    // 클러치 덮개(옅은 주황): 2단계에서만 숨긴다
    const cover = new THREE.Group();
    cover.name = 'clutchCoverG';
    cover.add(named(mesh(lathe(tubeProfile(0.118, 0.37, 1.0, 1.03, 0.003), 72), plastic(0xf8a85e, { grain: false })), 'clutchCover'));
    mopG.add(cover);
    ringPlan.add(cm);
    cm.userData.cover = true;
  }
  const coverG = mopG.getObjectByName('clutchCoverG') as THREE.Group;
  const coverMark = ringPlan.getObjectByName('coverMark') as THREE.Mesh;
  const plateMat = plastic(0xf7b267, { grain: false });
  {
    mopG.add(named(mesh(lathe(tubeProfile(0.054, 0.4, 0.8, 0.88, 0.003), 72), plateMat), 'mopPlate'));
    // 판 아래의 육각 홈(원 0.200 에 맞변 거리 0.250 인 육각 구멍) — 바구니의 육각 돌기가 끼운다
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 0.2, 0, K.TWO_PI, false);
    const hexR = 0.25 / Math.sqrt(3);
    const hole: V2[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (90 + 60 * k) * DEG;
      hole.push([hexR * Math.cos(a), hexR * Math.sin(a)]);
    }
    sh.holes.push(pathFrom(hole));
    const so = mesh(extrude(sh, 0.09, 0, 48), plateMat);
    so.name = 'hexSocket';
    so.position.z = 0.755;
    ringPlan.add(so);
  }
  const strandMat = plastic(0x74acd3, { grain: false });
  {
    const parts: THREE.BufferGeometry[] = [];
    const rows: [number, number, number, number, number][] = [
      [0.34, 0.855, 0.56, 0.84, 0],
      [0.34, 0.815, 0.56, 0.77, 3.75]
    ];
    for (const [r0, y0, r1, y1, off] of rows) {
      const dr = r1 - r0;
      const dy = y1 - y0;
      const len = Math.hypot(dr, dy);
      for (let m = 0; m < 48; m++) {
        const c = new THREE.CylinderGeometry(0.016, 0.016, len, 6, 1, false);
        c.rotateZ(Math.atan2(-dr, dy));
        c.translate((r0 + r1) / 2, (y0 + y1) / 2, 0);
        c.rotateY((off + m * 7.5) * DEG);
        parts.push(c);
      }
    }
    const st = mesh(merge(parts), strandMat);
    st.name = 'strands';
    st.castShadow = false;
    mopG.add(st);
  }
  const strandWet = new THREE.Color(0x74acd3);
  const strandDry = new THREE.Color(0xf2f6f8);
  // 탈수 바구니(청록): 바닥, 세로살 24개(하나는 노랑), 윗고리, 육각 돌기
  const basketMat = plastic(0x3fb6a8, { grain: false });
  {
    const parts: THREE.BufferGeometry[] = [lathe(rodProfile(0.66, 0.66, 0.7, 0.004, 0.004), 72)];
    let yellow: THREE.BufferGeometry | null = null;
    for (let n = 0; n < 24; n++) {
      const b = new THREE.BoxGeometry(0.03, 0.41, 0.04);
      b.translate(0.645, 0.895, 0);
      b.rotateY(n * 15 * DEG);
      if (n === 0) yellow = b;
      else parts.push(b);
    }
    mopG.add(named(mesh(merge(parts), basketMat), 'basketBody'));
    if (yellow) mopG.add(named(mesh(yellow, paint(0xf2c230, { roughness: 0.5, metalness: 0 })), 'basketBar0'));
    mopG.add(named(mesh(lathe(tubeProfile(0.625, 0.665, 1.08, 1.14, 0.004), 72), basketMat), 'basketRim'));
    const hb = hexPrism(0.24, 0.1, false, false);
    hb.translate(0, 0.75, 0);
    mopG.add(named(mesh(hb, basketMat), 'hexBoss'));
    mopG.add(named(mesh(lathe(tubeProfile(0.084, 0.14, 0.4, 0.66, 0.003), 48), brass()), 'basketBearing'));
  }

  // ───────────── 회전 화살표(고정) ─────────────
  const fixedArrows = new THREE.Group();
  fixedArrows.name = 'turnArrows';
  g.add(fixedArrows);
  const prepArrow = (a: THREE.Group, y: number, name: string): THREE.Group => {
    a.name = name;
    a.rotation.x = -Math.PI / 2;
    a.position.y = y;
    a.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh === true) {
        const mt = m.material as THREE.MeshStandardMaterial;
        mt.depthTest = false;
        mt.depthWrite = false;
        m.renderOrder = 20;
        m.castShadow = false;
      }
    });
    fixedArrows.add(a);
    return a;
  };
  const rodArrowCcw = prepArrow(rotArrow(0.16, true), 1.13, 'rodArrowCcw');
  const rodArrowCw = prepArrow(rotArrow(0.16, false), 1.13, 'rodArrowCw');
  const mopArrow = prepArrow(rotArrow(0.44, true), 1.02, 'mopArrow');

  // ───────────── 물방울(3단계) ─────────────
  const drops = K.makeDrops();
  const dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(K.DROP_R, 14, 10), glow(0x0a5fe0, 0.7), K.DROPS);
  dropMesh.name = 'dropMesh';
  const trailMat = new THREE.MeshStandardMaterial({ color: 0x0a5fe0, emissive: 0x0a5fe0, emissiveIntensity: 0.7, transparent: true, opacity: 0.9, depthWrite: false });
  const dropTrail = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.012, 0.012), trailMat, K.DROPS);
  dropTrail.name = 'dropTrail';
  for (const m of [dropMesh, dropTrail]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.frustumCulled = false;
    setMM(m, { kind: 'flow' });
    g.add(m);
  }

  // ───────────── 이름표 ─────────────
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    /** 누른 거리를 따라 내려가는가 */
    follow: boolean;
    target: string;
    scale: number;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '누르는 손잡이', pos: [-0.75, 2.9, 0], follow: true, target: 'handleTop', scale: 0.65 },
    { stage: 0, text: '바깥 자루', pos: [0.75, 2.6, 0], follow: true, target: 'tubeFull', scale: 0.65 },
    { stage: 0, text: '물통', pos: [-1.35, 0.75, 0.3], follow: false, target: 'tubFull', scale: 0.65 },
    { stage: 0, text: '걸레', pos: [1.1, 1.75, -1.0], follow: false, target: 'strands', scale: 0.65 },
    { stage: 0, text: '탈수 바구니', pos: [-1.25, 1.6, 0.2], follow: false, target: 'basketRim', scale: 0.65 },
    { stage: 1, text: '바깥 자루', pos: [0.75, 2.75, 0], follow: true, target: 'tubeHalf', scale: 0.6 },
    { stage: 1, text: '너트(자루에 붙음)', pos: [-1.0, 2.07, 0.1], follow: true, target: 'nut', scale: 0.6 },
    { stage: 1, text: '꼬인 막대', pos: [0.75, 1.68, 0.1], follow: false, target: 'rodLong', scale: 0.6 },
    { stage: 1, text: '한 방향 클러치', pos: [1.2, 1.36, 0.2], follow: false, target: 'clutchRing', scale: 0.6 },
    { stage: 1, text: '걸레 판', pos: [-1.35, 0.98, 0.4], follow: false, target: 'mopPlate', scale: 0.6 },
    { stage: 1, text: '탈수 바구니', pos: [1.45, 0.95, 0.4], follow: false, target: 'basketRim', scale: 0.6 },
    { stage: 1, text: '바구니 축받이', pos: [-1.35, 0.6, 0.5], follow: false, target: 'basketBearing', scale: 0.6 },
    { stage: 1, text: '받침축', pos: [1.35, 0.62, 0.5], follow: false, target: 'post', scale: 0.6 },
    { stage: 1, text: '모인 물', pos: [1.35, 0.3, 0.5], follow: false, target: 'waterEdgeHalf', scale: 0.6 },
    { stage: 2, text: '꼬인 막대', pos: [-0.5, 1.1, -0.55], follow: false, target: 'rodShort', scale: 0.46 },
    { stage: 2, text: '안쪽 바퀴', pos: [-0.66, 1.2, 0.12], follow: false, target: 'hubDisk', scale: 0.46 },
    { stage: 2, text: '바깥 톱니 고리', pos: [0.5, 1.1, -0.55], follow: false, target: 'clutchRing', scale: 0.46 },
    { stage: 2, text: '멈춤쇠', pos: [0.66, 1.2, 0.12], follow: false, target: 'pawl0', scale: 0.46 },
    { stage: 2, text: '밀어 주는 용수철', pos: [0, 1.2, 0.72], follow: false, target: 'pawlSpring2', scale: 0.46 },
    { stage: 3, text: '탈수 바구니', pos: [-0.95, 1.4, -0.5], follow: false, target: 'basketRim', scale: 0.5 },
    { stage: 3, text: '걸레 가닥', pos: [1.0, 1.4, -0.5], follow: false, target: 'strands', scale: 0.5 },
    { stage: 3, text: '물통 벽', pos: [-0.85, 1.35, 0.65], follow: false, target: 'tubFull', scale: 0.5 },
    { stage: 3, text: '모인 물', pos: [1.0, 1.35, -0.15], follow: false, target: 'waterEdgeFull', scale: 0.5 }
  ];
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    // 둥근 부품은 도는 동안 선 끝이 통 앞으로 돌아가지 않게 처음 자리에 고정한다
    if (['strands', 'basketRim', 'rodLong', 'rodShort', 'clutchRing', 'mopPlate', 'basketBearing', 'hubDisk'].includes(d.target)) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, d.target));
    w.position.set(...d.pos);
    const sc = d.stage === 1 ? d.scale + 0.1 : d.scale; // 1단계는 작은 글자라 0.1 키운다
    w.scale.set(sc, sc, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let cNow = 0;
  const W: K.Wheel = { theta: 0, omega: 0, engaged: false };
  const pp = { sigma: 0, tx: 0, ty: 0, R: 0 };
  const cur = { x: 0, psi: 0, dpsi: 0, omega: 0, engaged: false };
  const tmpMat = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpP = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const dOut = [0, 0, 0, 0, 0];

  // ───────────── 조작 상태 ─────────────
  // 「자루」 누른 깊이 D(0~100%) = 손이 잡은 자루의 높이. 막대의 각 ψ = 2π·D(= 2π × 누른 거리 ÷ 피치)로 자동 움직임과 같은 부품을 돌린다.
  // 걸레의 각 Θ·빠르기 ω 는 시간에 이어지는 값이라 조작 중에도 걸음마다 이어서 센다(막대가 걸레를 앞지르려 할 때만 톱니가 밀고, 아니면 관성으로 느려짐).
  const VMAX = 5.5; // 손이 막대를 돌리는 가장 빠른 빠르기(rad/초) — 자동 움직임의 누르는 빠르기(4~6)와 비슷하게
  const SUB = 1 / 120;
  const man = { psi: 0, theta: 0, omega: 0, engaged: false, vel: 0, f: 0 };
  const pose = { psi: 0, theta: 0, f: 0 }; // 방금 그린 장면(자동 ↔ 조작을 이을 때 쓴다)
  const blend = { on: false, t0: 0, psi: 0, th: 0, f: 0 };
  const BLEND_D = 0.8;
  let manual = false;
  let rodCtl = 0;
  let lastSpeed = 1;
  // 조작 중의 물방울: 미리 만든 150개를 돌려 쓴다(새 객체 없음)
  const mdrops: K.Drop[] = [];
  for (let i = 0; i < K.DROPS; i++) mdrops.push({ tau: 1e9, omega: 0, a: 0, y: 0.77, sx: 0, sz: 0, dx: 0, dz: 0, speed: 1, dw: 1, wx: 0, wz: 0, yHit: 0 });
  let mdi = 0;
  let mdj = 0;
  let spawnAcc = 0;

  /** 걸레가 관성으로 도는 한 걸음: 일정하게 느려지고, 그만큼 모인 물도 는다 */
  const coastStep = (h: number): void => {
    const om = man.omega;
    if (om <= 0) return;
    const nom = Math.max(0, om - K.ALPHA * h);
    const dth = nom > 0 ? ((om + nom) / 2) * h : (om * om) / (2 * K.ALPHA);
    man.theta += dth;
    man.omega = nom;
    man.f = Math.min(1, man.f + dth / (12 * Math.PI));
  };
  /** 손이 막대를 목표 각 쪽으로 돌린 한 걸음(maxD 이내). 올리는 쪽은 걸레와 이어지지 않는다 */
  const rodStep = (tgt: number, h: number, maxD: number): void => {
    const d = Math.max(-maxD, Math.min(maxD, tgt - man.psi));
    const psiOld = man.psi;
    man.psi = psiOld + d;
    man.vel = d / h;
    man.engaged = false;
    if (d > 1e-12) {
      // 멈춤쇠가 기대고 있는 톱니(Φ = Θ − ψ 가 톱니 간격의 정수배): 막대가 걸레를 앞지르면 그 톱니가 걸레를 밀어 올린다
      const lock = Math.floor((man.theta - psiOld) / K.DELTA + 1e-9) * K.DELTA;
      const need = man.psi + lock;
      if (man.theta < need) {
        man.theta = need;
        man.omega = Math.max(man.omega, d / h);
        man.engaged = true;
      }
    }
  };
  const spawnDrop = (): void => {
    const d = mdrops[mdi]!;
    mdi = (mdi + 1) % K.DROPS;
    const om = man.omega;
    const speed = K.R0 * om;
    const db = K.SB / speed;
    const thB = K.coast(man.theta, om, db); // 바구니 살에 닿을 때의 걸레 각(관성으로 가정)
    const a = thB + 7.5 * DEG + 15 * DEG * ((7 * mdj) % 24) - K.AB;
    const y = mdj % 2 === 0 ? 0.77 : 0.84;
    mdj++;
    const dw = K.SW / speed;
    d.tau = tm;
    d.omega = om;
    d.a = a;
    d.y = y;
    d.sx = K.R0 * Math.cos(a);
    d.sz = -K.R0 * Math.sin(a);
    d.dx = -Math.sin(a);
    d.dz = -Math.cos(a);
    d.speed = speed;
    d.dw = dw;
    d.wx = d.sx + d.dx * K.SW;
    d.wz = d.sz + d.dz * K.SW;
    d.yHit = y - 0.25 * dw * dw;
  };
  const startManual = (): void => {
    manual = true;
    blend.on = false;
    man.psi = pose.psi;
    man.theta = pose.theta;
    man.omega = W.omega;
    man.engaged = false;
    man.vel = 0;
    man.f = pose.f;
    rodCtl = 0;
    spawnAcc = 0;
    for (const d of mdrops) d.tau = 1e9;
  };
  const backToAuto = (): void => {
    if (!manual) return;
    manual = false;
    tm = 0; // 한 주기의 처음(막대·걸레·물이 모두 처음 자세)으로 부드럽게 잇는다
    blend.on = true;
    blend.t0 = 0;
    blend.psi = man.psi;
    // 걸레는 앞(원래 도는 쪽)으로만 가서 처음 자세에 닿는다: 지금 각과 같은 모양에서 e(0 이상, 2π 미만)만큼만 더 돈다
    blend.th = -K.mod(-man.theta, K.TWO_PI);
    blend.f = man.f;
    rodCtl = 0;
  };

  const setStageVis = (): void => {
    const s = stage;
    handleG.visible = s <= 1;
    tubeFullG.visible = s === 0;
    tubeHalfG.visible = s === 1;
    (tubeFullG.getObjectByName('noTurnMark') as THREE.Object3D).visible = s === 0;
    tubFull.visible = s !== 1;
    tubHalf.visible = s === 1;
    waterFull.visible = s !== 1;
    waterHalf.visible = s === 1;
    edgeFull.visible = s !== 1;
    edgeHalf.visible = s === 1;
    (rodG.getObjectByName('rodLong') as THREE.Object3D).visible = s <= 1;
    (rodG.getObjectByName('rodShort') as THREE.Object3D).visible = s >= 2;
    (rodG.getObjectByName('rodCut') as THREE.Object3D).visible = s >= 2;
    coverG.visible = s !== 2;
    coverMark.visible = s !== 2;
    fixedArrows.visible = s >= 2;
    dropMesh.visible = dropTrail.visible = s === 3;
    for (let i = 0; i < TAGS.length; i++) tagWraps[i]!.visible = TAGS[i]!.stage === s;
  };

  const apply = (): void => {
    const c = K.mod(tm, K.T);
    cNow = c;
    let psi: number;
    let u: number;
    let dp: number;
    let f: number;
    if (manual) {
      psi = man.psi;
      W.theta = man.theta;
      W.omega = man.omega;
      W.engaged = man.engaged;
      const xx = (man.theta - psi) / K.DELTA;
      const fr = xx - Math.floor(xx + 1e-9);
      u = man.engaged || fr < 0 ? 0 : fr;
      dp = man.vel;
      f = man.f;
    } else {
      psi = K.psi(c);
      K.wheel(c, W);
      u = K.pawlU(c, W);
      dp = K.dpsi(c);
      f = K.waterF(c);
      if (blend.on) {
        const r = 1 - K.sm(blend.t0, blend.t0 + BLEND_D, tm);
        if (r <= 0) blend.on = false;
        else {
          psi = Math.max(0, Math.min(K.TWO_PI, psi + blend.psi * r));
          W.theta += blend.th * r;
          f += blend.f * r;
        }
      }
    }
    const x = (K.P * psi) / K.TWO_PI;
    pose.psi = psi;
    pose.theta = W.theta;
    pose.f = f;
    cur.x = x;
    cur.psi = psi;
    cur.dpsi = dp;
    cur.omega = W.omega;
    cur.engaged = W.engaged;

    handleG.position.y = -x;
    rodG.rotation.y = wrap2pi(psi);
    mopG.rotation.y = wrap2pi(W.theta);
    pressArrow.visible = dp > 1e-9;
    liftArrow.visible = dp < -1e-9;

    // 멈춤쇠 셋과 용수철
    K.pawlPose(u, pp);
    const A = K.springEnd(pp.sigma);
    const sx = A[0] - K.SPRING_S[0];
    const sy = A[1] - K.SPRING_S[1];
    const slen = Math.hypot(sx, sy);
    const sang = Math.atan2(sy, sx);
    for (let k = 0; k < 3; k++) {
      pawls[k]!.rotation.z = pp.sigma;
      const sp = springs[k]!;
      sp.position.x = K.SPRING_S[0];
      sp.position.y = K.SPRING_S[1];
      sp.rotation.z = sang;
      sp.scale.x = slen;
      pushArrows[k]!.visible = W.engaged && stage === 2;
    }

    // 2·3단계의 회전 화살표
    if (stage >= 2) {
      const rodOn = stage === 2;
      rodArrowCcw.visible = rodOn && dp > 1e-6;
      rodArrowCw.visible = rodOn && dp < -1e-6;
      mopArrow.visible = W.omega > 0.05;
      mopArrow.position.y = stage === 2 ? 1.02 : 1.18;
    }

    // 이름표: 누른 거리를 따라 내려가는 것, 멈춤쇠 이름표는 막대가 멈춰 있을 때만
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      if (d.follow) tagWraps[i]!.position.y = d.pos[1] - x;
    }

    // 물과 수면의 가장자리
    const h = K.waterH(f);
    waterFull.scale.y = h;
    waterHalf.scale.y = h;
    edgeFull.position.y = edgeHalf.position.y = K.WATER_Y0 + h;
    strandMat.color.lerpColors(strandWet, strandDry, f);

    // 물방울(3단계)
    if (stage === 3) {
      const top = K.WATER_Y0 + h;
      const dl = manual ? mdrops : drops;
      const tt = manual ? tm : c;
      for (let i = 0; i < K.DROPS; i++) {
        const d = dl[i]!;
        K.dropAt(d, tt, top, dOut);
        const k = dOut[3]!;
        tmpP.set(dOut[0]!, dOut[1]!, dOut[2]!);
        tmpQ.identity();
        tmpS.set(k, k, k);
        tmpMat.compose(tmpP, tmpQ, tmpS);
        dropMesh.setMatrixAt(i, tmpMat);
        const s = dOut[4]!;
        if (s > 1e-4) {
          tmpP.set(d.sx + (d.dx * s) / 2, d.y, d.sz + (d.dz * s) / 2);
          tmpQ.setFromAxisAngle(Y_AXIS, d.a + Math.PI / 2);
          tmpS.set(s, 1, 1);
        } else {
          tmpP.set(0, 0, 0);
          tmpQ.identity();
          tmpS.set(0, 0, 0);
        }
        tmpMat.compose(tmpP, tmpQ, tmpS);
        dropTrail.setMatrixAt(i, tmpMat);
      }
      dropMesh.instanceMatrix.needsUpdate = true;
      dropTrail.instanceMatrix.needsUpdate = true;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    setStageVis();
    apply();
  };
  // 작은 부품은 그림자를 던지지 않는다
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.06) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '누른 깊이', value: `${((100 * cur.x) / K.P).toFixed(0)}%` });
    out.push({ label: '꼬인 막대가 돈 각', value: `${((cur.psi * 180) / Math.PI).toFixed(0)}°` });
    out.push({ label: '걸레가 도는 빠르기(화면)', value: `${(cur.omega / K.TWO_PI).toFixed(2)}바퀴/초` });
    out.push({ label: '클러치', value: cur.omega < 1e-9 ? '멈췄어요' : cur.engaged ? '물려서 걸레를 밀어요' : '헛돌아요' });
    out.push({ label: '지금', value: cur.dpsi > 1e-9 ? '누르는 중' : cur.dpsi < -1e-9 ? '올리는 중' : '손을 멈췄어요' });
    if (stage <= 1) {
      out.push({ label: '원리', value: '너트는 돌지 않고 곧게 내려가요. 구멍이 비틀린 막대의 옆면을 밀어서 막대가 돌아요. 돈 각은 누른 거리를 피치로 나눈 만큼이에요(피치는 막대가 한 바퀴 꼬인 길이예요)' });
    } else if (stage === 2) {
      out.push({ label: '원리', value: '누를 때는 멈춤쇠가 톱니를 밀어요. 올리거나 막대가 걸레보다 느릴 때는 멈춤쇠가 톱니를 타 넘어요. 그래서 걸레는 계속 같은 쪽으로 돌아요' });
    } else {
      out.push({ label: '원리', value: '물방울은 걸레를 떠나는 순간의 방향으로 곧게 가려고 해요. 그래서 바구니 틈을 지나 통 벽에 닿아요' });
    }
    if (manual) out.push({ label: '조작', value: '자루를 누른 깊이만큼 막대가 돌아요. 누를 때만 클러치가 걸레를 밀고, 올릴 때는 막대만 거꾸로 돌고 멈춤쇠가 톱니를 타 넘어요. 여러 번 누르면 걸레가 같은 쪽으로 쌓여 돌고, 손을 떼면 관성으로 조금 더 돌다 멈춰요' });
    out.push({ label: '메모', value: '두 번째와 세 번째에는 더 빠르게 눌러서 걸레가 점점 빨라져요. 회전은 느리게, 물방울은 크게 그렸어요. 물방울이 날 때 아래로 떨어지는 정도도 줄였어요' });
    out.push({ label: '메모', value: '클러치의 모양과 자리는 제품마다 달라요. 멈춤쇠와 톱니를 쓰고 걸레 판 위에 둔 모양을 골랐고, 톱니와 멈춤쇠의 수를 줄였어요' });
    out.push({ label: '메모', value: '자루는 짧게 그렸어요. 클러치와 물의 길에서는 자루를 잘라 냈고, 되풀이할 때마다 통을 비우고 걸레를 다시 적셔요' });
    return out;
  };

  void cNow;
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '자루를 누를 때와 올릴 때, 걸레가 어느 쪽으로 도는지 비교해 보세요.', view: { pos: [1.6, 3.5, 4.7], target: [0, 1.5, 0] } },
      { id: 'screw', label: '꼬인 막대', hint: '초록 너트는 돌지 않고 내려가요. 너트 구멍을 지나는 파란 막대가 어떻게 도는지 보세요.', view: { pos: [0.6, 2.35, 5.1], target: [0, 1.62, 0] } },
      { id: 'clutch', label: '한 방향 클러치', hint: '빨간 화살표가 보일 때는 노란 멈춤쇠가 주황 고리를 밀어요. 화살표가 사라지면 멈춤쇠가 톱니를 타 넘어요.', view: { pos: [0.12, 2.2, 1.07], target: [0, 0.93, 0.015] } },
      { id: 'water', label: '물의 길', hint: '물방울은 걸레를 떠난 뒤 곧게 가요. 바구니 틈을 지나 통 벽에 닿고, 흘러내려 모이는 길을 따라가 보세요.', view: { pos: [0, 3.45, 1.85], target: [0, 0.8, 0.05] } }
    ],
    setStage,
    controls: [{ id: 'rod', label: '자루 누른 깊이', min: 0, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      { label: '반쯤 누르기', values: { rod: 50 } },
      { label: '끝까지 누르기', values: { rod: 100 } },
      { label: '올리기', values: { rod: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'rod') return;
      if (!manual) startManual();
      rodCtl = Math.max(0, Math.min(100, v));
      // 멈춰 있을 때는 목표까지 바로, 움직이는 중에는 한 번에 0.6 rad 까지만 돌리고 나머지는 update 가 이어서 돌린다
      const gap = Math.abs((K.TWO_PI * rodCtl) / 100 - man.psi);
      const maxD = lastSpeed > 0 ? 0.6 : 1e9;
      const d = Math.min(gap, maxD);
      rodStep((K.TWO_PI * rodCtl) / 100, Math.max(0.02, d / VMAX), maxD);
      apply();
    },
    resetControls(): void {
      backToAuto();
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      const span = dt * speed;
      tm += span;
      if (manual && span > 0) {
        const n = Math.min(60, Math.max(1, Math.ceil(span / SUB)));
        const h = span / n;
        const tgt = (K.TWO_PI * rodCtl) / 100;
        for (let i = 0; i < n; i++) {
          coastStep(h);
          rodStep(tgt, h, VMAX * h);
          if (stage === 3) {
            if (man.omega > 0.5) {
              spawnAcc += man.omega * h;
              for (let k = 0; k < 2 && spawnAcc >= 1 / 3; k++) {
                spawnDrop();
                spawnAcc -= 1 / 3;
              }
              if (spawnAcc > 1 / 3) spawnAcc = 1 / 3;
            } else spawnAcc = 0;
          }
        }
      }
      apply();
    },
    view: { pos: [1.6, 3.5, 4.7], target: [0, 1.5, 0] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
