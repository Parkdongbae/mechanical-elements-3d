// 046 철길 갈림 장치 — 두 뾰족 레일이 막대로 이어져 함께 움직이고, 바퀴 턱은 레일을 넘지 않고 틈으로 지난다.
// 설계표 docs/modern100-sheets/046.md · 식은 kit/k046.ts. 자동 움직임은 시각만의 닫힌 식(T = 15 초). 조작 칸: 레버(뾰족 레일 둘)·열차(바퀴 쌍), 모든 단계.
// 좌표: 앞 +x, 오른쪽 +z, 위 +y. 철길 전부를 track 그룹(position (0, 0, −0.35)) 안에 넣고, 바닥만 바깥에 둔다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k046';

const PI = Math.PI;
const DEG = PI / 180;
const GREEN = 0x2fae5a;
const RED_LOCK = 0xe03a2e;

/** 지시선이 닿을 보이지 않는 작은 삼각형(d019 drivePostTip 과 같은 방식) */
function makeTip(name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

/** 흐름·설명선 표시: 그림자·AO 없음, kind flow */
function flowify<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    c.userData.noAO = true;
    const m = c as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });
  setMM(o, { kind: 'flow' });
  return o;
}

const basic = (color: number): THREE.MeshBasicMaterial => {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  m.toneMapped = false;
  return m;
};

/** 위에서 본 다각형(pts: (x, z))을 y0~y1 두께로 세운다 */
function extrudePoly(pts: V2[], y0: number, y1: number): THREE.BufferGeometry {
  const geo = extrude(shapeFrom(pts.map(([x, z]) => [x, -z] as V2)), y1 - y0, 0, 1);
  geo.rotateX(-PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

/** 레일 한 줄: x xs~xe 를 f(x) 와 g(x) 사이로. 0.02 이하 간격(설계표) */
function railGeo(xs: number, xe: number, f: (x: number) => number, g: (x: number) => number, y0: number, y1: number): THREE.BufferGeometry {
  const n = Math.max(1, Math.ceil((xe - xs) / 0.02));
  const pts: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const x = xs + ((xe - xs) * i) / n;
    pts.push([x, f(x)]);
  }
  for (let i = n; i >= 0; i--) {
    const x = xs + ((xe - xs) * i) / n;
    pts.push([x, g(x)]);
  }
  return extrudePoly(pts, y0, y1);
}

/** [r, h] 단면을 y축 주위로 돌려 z축 위로 눕힌 속 찬 원판 조각 */
function turned(sec: V2[], segs: number, phi0 = 0, phiLen = 2 * PI): THREE.BufferGeometry {
  const geo = lathe([...sec, sec[0]!], segs, phi0, phiLen);
  geo.rotateX(-PI / 2);
  return geo;
}

/** +x 방향의 납작한 화살표(위에서 화살촉이 세모로 보인다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, shaftW: number, headR: number, headLen: number): { grp: THREE.Group; set: (len: number) => void } {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.BoxGeometry(1, 0.012, shaftW);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(headR, headLen, 24);
  hg.rotateZ(-PI / 2);
  hg.scale(1, 0.06, 1);
  hg.translate(headLen / 2, 0, 0);
  const shaft = named(mesh(sg, m), `${name}Shaft`);
  const head = named(mesh(hg, m), `${name}Head`);
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const ms = o as THREE.Mesh;
    if (ms.isMesh === true) {
      ms.castShadow = false;
      ms.receiveShadow = false;
      ms.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    grp.visible = len > headLen;
    if (len <= headLen) return;
    shaft.scale.x = Math.max(0.001, len - headLen);
    head.position.x = len - headLen;
  };
  set(0);
  return { grp, set };
}

export default function buildD046(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.1));

  // ───────────── 재질 ─────────────
  const matRail = paint(0x536979, { roughness: 0.45, metalness: 0.35 });
  const matFrog = paint(0xd8432f, { roughness: 0.5, metalness: 0.1 });
  const matGuard = paint(0xd46a9f, { roughness: 0.5, metalness: 0.1 });
  const matBlade = paint(GREEN, { roughness: 0.45, metalness: 0.15 });
  const matRod = paint(0xf2b619, { roughness: 0.5, metalness: 0.15 });
  const matPinHead = paint(0xd8dee4, { roughness: 0.35, metalness: 0.5 });
  const matGray = paint(0x758794, { roughness: 0.5, metalness: 0.2 });
  const matBox = paint(0x27446b, { roughness: 0.55, metalness: 0.1 });
  const matSleeper = wood(0x966a43);
  const matWheel = paint(0xaebdc8, { roughness: 0.45, metalness: 0.25 });
  const matFlange = paint(0x12958f, { roughness: 0.45, metalness: 0.2 });
  const matMark = paint(0xf7f7f7, { roughness: 0.5, metalness: 0.1 });
  const matAxle = darkSteel();
  const matLock = paint(GREEN, { roughness: 0.4, metalness: 0.15 });

  const track = named(new THREE.Group(), 'track');
  track.position.set(0, 0, -0.35);
  g.add(track);

  // 단계 묶음(이름표·화살표)
  const stG = [named(new THREE.Group(), 'stage0'), named(new THREE.Group(), 'stage1'), named(new THREE.Group(), 'stage2')];
  track.add(...stG);
  const noLeader = named(new THREE.Group(), 'noLeader');
  track.add(noLeader);

  // ═════════════ 고정 레일(모두 y 0.30~0.44) ═════════════
  const rails: THREE.BufferGeometry[] = [];
  rails.push(railGeo(-2.15, 2.05, () => -K.G, () => -K.G - K.HW, 0.3, 0.44)); // stockL
  rails.push(
    railGeo(
      -2.15,
      2.05,
      (x) => (x <= K.XT ? K.G : K.zA(K.R - K.G, x)),
      (x) => (x <= K.XT ? K.G + K.HW : K.zA(K.R - K.G - K.HW, x)),
      0.3,
      0.44
    )
  ); // stockR
  rails.push(railGeo(-0.246, K.XK, (x) => K.zA(K.R + K.G, x), (x) => K.zA(K.R + K.G + K.HW, x), 0.3, 0.44)); // closeL
  rails.push(railGeo(-0.246, K.XK2, () => K.G, () => K.G + K.HW, 0.3, 0.44)); // closeR
  rails.push(railGeo(K.XK, K.WE, (x) => 0.205 - K.wingE(x), (x) => 0.17 - K.wingE(x), 0.3, 0.44)); // wingL
  rails.push(railGeo(K.XK2, K.WE, (x) => K.zA(5.705, x) + K.wingE(x), (x) => K.zA(5.67, x) + K.wingE(x), 0.3, 0.44)); // wingR
  rails.push(railGeo(K.XS, 2.05, () => K.G, () => K.G + K.HW, 0.3, 0.44)); // outR
  rails.push(railGeo(K.XS, 2.05, (x) => K.zA(K.R + K.G, x), (x) => K.zA(K.R + K.G + K.HW, x), 0.3, 0.44)); // outL
  track.add(named(mesh(merge(rails), matRail), 'stockRails'));

  // 갈림 모서리(빨강)
  track.add(named(mesh(railGeo(K.XN, K.XS, () => K.G, (x) => K.zA(K.R + K.G, x), 0.3, 0.44), matFrog), 'frogNose'));

  // 곧은 길의 안전 레일(분홍): 양 끝 0.10 에서 w 만큼 +z 로 벌어진다
  track.add(
    named(
      mesh(
        railGeo(
          K.GUARD0,
          K.GUARD1,
          (x) => -0.216 + K.guardW(Math.min(x - K.GUARD0, K.GUARD1 - x)),
          (x) => -0.186 + K.guardW(Math.min(x - K.GUARD0, K.GUARD1 - x)),
          0.3,
          0.44
        ),
        matGuard
      ),
      'guardStraight'
    )
  );

  // 갈림길의 안전 레일(분홍): 반지름 5.284~5.314 의 띠, 양 끝에서 반지름에 w 를 더한다
  {
    const rM = (K.GUARD_R0 + K.GUARD_R1) / 2;
    const nA = Math.ceil(((K.GUARD_A1 - K.GUARD_A0) * rM) / 0.02);
    const pts: V2[] = [];
    for (let i = 0; i <= nA; i++) {
      const a = K.GUARD_A0 + ((K.GUARD_A1 - K.GUARD_A0) * i) / nA;
      const w = K.guardW(Math.min((a - K.GUARD_A0) * rM, (K.GUARD_A1 - a) * rM));
      pts.push([K.XT + (K.GUARD_R0 + w) * Math.sin(a), K.R - (K.GUARD_R0 + w) * Math.cos(a)]);
    }
    for (let i = nA; i >= 0; i--) {
      const a = K.GUARD_A0 + ((K.GUARD_A1 - K.GUARD_A0) * i) / nA;
      const w = K.guardW(Math.min((a - K.GUARD_A0) * rM, (K.GUARD_A1 - a) * rM));
      pts.push([K.XT + (K.GUARD_R1 + w) * Math.sin(a), K.R - (K.GUARD_R1 + w) * Math.cos(a)]);
    }
    track.add(named(mesh(extrudePoly(pts, 0.3, 0.44), matGuard), 'guardCurve'));
  }

  // 침목 14개: x −1.33~−1.17(이음 막대 통로)은 자연히 비어 있다
  {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 14; i++) {
      const x = -2.0 + 0.3 * i;
      const z1 = x <= K.XT ? 0.42 : K.zA(K.R, x) + 0.42;
      parts.push(boxGeo(x - 0.07, x + 0.07, 0.18, 0.3, -0.42, z1));
    }
    track.add(named(mesh(merge(parts), matSleeper), 'sleepers'));
  }

  // ═════════════ 뾰족 레일 둘(붙은 자세로 만든 뒤 돌림 중심만큼 옮긴다) ═════════════
  const bladeL = named(new THREE.Group(), 'bladeL');
  bladeL.position.set(K.XH, 0, K.HLZ);
  const bladeR = named(new THREE.Group(), 'bladeR');
  bladeR.position.set(K.XH, 0, K.HRZ);
  track.add(bladeL, bladeR);
  {
    const headL = railGeo(K.X_TIP, K.XH, (x) => K.zA(K.R + K.G, x), (x) => Math.max(-K.G, K.zA(K.R + K.G + K.HW, x)), 0.3, 0.44);
    const footL = railGeo(K.X_TIP, -0.31, (x) => K.zA(K.R + K.G, x) + 0.04, (x) => K.zA(K.R + K.G, x), 0.3, 0.345);
    const geoL = merge([headL, footL]);
    geoL.translate(-K.XH, 0, -K.HLZ);
    bladeL.add(named(mesh(geoL, matBlade), 'bladeLMesh'));
    const headR = railGeo(K.X_TIP, K.XH, () => K.G, (x) => Math.min(K.G + K.HW, K.zA(K.R - K.G, x)), 0.3, 0.44);
    const footR = railGeo(K.X_TIP, -0.31, () => K.G - 0.04, () => K.G, 0.3, 0.345);
    const geoR = merge([headR, footR]);
    geoR.translate(-K.XH, 0, -K.HRZ);
    bladeR.add(named(mesh(geoR, matBlade), 'bladeRMesh'));
    // 이음 막대의 핀이 뾰족 레일의 앞 끝에 걸쳐 있어, 핀을 감싸는 귀를 발에서 앞으로 잇고 위에 핀 머리를 둔다(로컬 좌표, 턱의 가장 낮은 곳 y 0.405보다 낮음)
    const lug = (g: THREE.Group, name: string, px: number, pz: number): void => {
      g.add(named(mesh(boxGeo(px - 0.024, px + 0.05, 0.3, 0.345, pz - 0.0185, pz + 0.0185), matBlade), `${name}Lug`));
      g.add(named(mesh(cylGeo('y', 0.016, 0.345, 0.357, 0, 0, 16).translate(px, 0, pz), matPinHead), `${name}PinHead`));
    };
    lug(bladeL, 'bladeL', -1, -0.1068);
    lug(bladeR, 'bladeR', -(Math.cos(K.BETA) + 0.1068 * Math.sin(K.BETA)), -0.1195 + Math.sin(K.BETA) - 0.1068 * Math.cos(K.BETA) + 0.3653 - K.HRZ);
  }

  // ═════════════ 이음 막대·잠금 쐐기·전환기 ═════════════
  const tieRod = named(new THREE.Group(), 'tieRod');
  track.add(tieRod);
  {
    const g1a = 0.7345 - 0.018;
    const g1b = 0.7345 + 0.018;
    const g2a = 0.8263 - 0.018;
    const g2b = 0.8263 + 0.018;
    const pts: V2[] = [
      [-0.025, -0.03], [0.025, -0.03], [0.025, 0.62], [0.045, 0.62],
      [0.045, g1a], [0.005, g1a], [0.005, g1b], [0.045, g1b],
      [0.045, g2a], [0.005, g2a], [0.005, g2b], [0.045, g2b],
      [0.045, 1.02], [-0.045, 1.02], [-0.045, 0.62], [-0.025, 0.62]
    ];
    tieRod.add(named(mesh(extrudePoly(pts, 0.235, 0.265), matRod), 'tieRodBar'));
    const p0 = cylGeo('y', 0.012, 0.265, 0.3, 0, 0, 12);
    const p1 = cylGeo('y', 0.012, 0.265, 0.3, 0, 0, 12);
    p1.translate(0, 0, 0.3653);
    tieRod.add(named(mesh(merge([p0, p1]), matRod), 'tieRodPins'));
  }
  track.add(named(mesh(boxGeo(-1.3, -1.2, 0.18, 0.235, 0.48, 0.56), matGray), 'barRest'));
  track.add(named(mesh(boxGeo(-1.12, -0.98, 0.18, 0.235, 0.56, 0.64), matGray), 'lockBase'));
  const lockPin = named(new THREE.Group(), 'lockPin');
  lockPin.add(named(mesh(boxGeo(0, 0.2, 0.235, 0.262, 0.588, 0.612), matLock), 'lockPinBar'));
  track.add(lockPin);
  {
    const parts = [
      boxGeo(-1.5, -1.0, 0.28, 0.4, 0.76, 1.06),
      boxGeo(-1.5, -1.33, 0.18, 0.28, 0.76, 1.06),
      boxGeo(-1.17, -1.0, 0.18, 0.28, 0.76, 1.06),
      boxGeo(-1.33, -1.17, 0.18, 0.28, 0.95, 1.06)
    ];
    track.add(named(mesh(merge(parts), matBox), 'switchBox'));
  }

  // ═════════════ 바퀴 쌍 ═════════════
  const wheelYaw = named(new THREE.Group(), 'wheelYaw');
  const wheelSpin = named(new THREE.Group(), 'wheelSpin');
  track.add(wheelYaw);
  wheelYaw.add(wheelSpin);
  wheelSpin.add(named(mesh(cylGeo('z', 0.035, -0.22, 0.22, 0, 0, 24), matAxle), 'wheelAxle'));
  {
    const discSec: V2[] = [
      [0.035, 0.242],
      [0.16, 0.242],
      [0.16, 0.33],
      [0.035, 0.33]
    ];
    const flangeSec: V2[] = [
      [0.035, 0.22],
      [0.195, 0.22],
      [0.195, 0.242],
      [0.035, 0.242]
    ];
    const discGray = turned(discSec, 87, 6 * DEG, 348 * DEG);
    const discWhite = turned(discSec, 4, -6 * DEG, 12 * DEG);
    const flangeGeo = turned(flangeSec, 96);
    const mirror = (geo: THREE.BufferGeometry): THREE.BufferGeometry => {
      const c = geo.clone();
      c.rotateX(PI);
      return c;
    };
    wheelSpin.add(named(mesh(discGray, matWheel), 'wheelDiscR'));
    wheelSpin.add(named(mesh(discWhite, matMark), 'wheelMarkR'));
    wheelSpin.add(named(mesh(mirror(discGray), matWheel), 'wheelDiscL'));
    wheelSpin.add(named(mesh(mirror(discWhite), matMark), 'wheelMarkL'));
    wheelSpin.add(named(mesh(flangeGeo, matFlange), 'wheelFlangeR'));
    wheelSpin.add(named(mesh(mirror(flangeGeo), matFlange), 'wheelFlangeL'));
    const marks = merge([boxGeo(0.07, 0.145, -0.009, 0.009, 0.33, 0.334), boxGeo(0.07, 0.145, -0.009, 0.009, -0.334, -0.33)]);
    wheelSpin.add(named(mesh(marks, matMark), 'wheelMarks'));
  }

  // 턱이 지나는 띠(잠겼을 때만 지금 길을 보인다)
  function stripGeo(route: number, di: number, do_: number, y: number): THREE.BufferGeometry {
    const n = 94;
    const pos = new Float32Array((n + 1) * 6);
    const idx: number[] = [];
    for (let k = 0; k < n; k++) idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
    const p = { x: 0, z: 0, a: 0 };
    for (let k = 0; k <= n; k++) {
      K.at(route, (K.S_MAX * k) / n, p);
      const sn = Math.sin(p.a);
      const cs = Math.cos(p.a);
      pos[k * 6] = p.x - di * sn;
      pos[k * 6 + 1] = y;
      pos[k * 6 + 2] = p.z + di * cs;
      pos[k * 6 + 3] = p.x - do_ * sn;
      pos[k * 6 + 4] = y;
      pos[k * 6 + 5] = p.z + do_ * cs;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, y, 0.3), 3.5);
    return geo;
  }
  const pathStraight = flowify(named(new THREE.Group(), 'flangePathStraight'));
  const pathCurve = flowify(named(new THREE.Group(), 'flangePathCurve'));
  for (const d of [-1, 1]) {
    pathStraight.add(named(mesh(stripGeo(0, d * 0.22, d * 0.242, 0.402), basic(0x2f7fd8)), `pathStraight${d > 0 ? 'R' : 'L'}`));
    pathCurve.add(named(mesh(stripGeo(1, d * 0.22, d * 0.242, 0.402), basic(0xf08c1e)), `pathCurve${d > 0 ? 'R' : 'L'}`));
  }
  track.add(pathStraight, pathCurve);

  // ═════════════ 화살표 ═════════════
  const trainArrow = makeArrow('trainPushArrow', GREEN, 0.032, 0.045, 0.09);
  wheelYaw.add(trainArrow.grp);
  const switchArrow = makeArrow('switchPushArrow', 0xf08c1e, 0.024, 0.035, 0.07);
  stG[1]!.add(switchArrow.grp);

  // ═════════════ 이름표(대상마다 보이지 않는 팁) ═════════════
  const tipStockL = makeTip('tipStockL', -0.15, 0.4415, -0.2675);
  const tipStockR = makeTip('tipStockR', 0.1, 0.4415, 0.502);
  const tipBladeL = makeTip('tipBladeL', -0.35, 0.4415, -0.085);
  const tipBladeR = makeTip('tipBladeR', -0.35, 0.4415, 0.0217);
  const tipBox = makeTip('tipBox', -1.1, 0.4015, 0.92);
  const tipFrog = makeTip('tipFrog', 1.0, 0.4415, 0.274);
  const tipGuard = makeTip('tipGuard', 0.85, 0.4415, -0.201);
  const tipWing = makeTip('tipWing', 1.02, 0.4415, 0.1875);
  const tipGuardCurve = makeTip('tipGuardCurve', 0.902, 0.4415, 0.752);
  const tipRod = makeTip('tipRod', 0, 0.2655, 0.12);
  const tipPin = makeTip('tipPin', 0.12, 0.2625, 0.6);
  const tipWheel = makeTip('tipWheel', 0, 0.1605, 0.285);
  track.add(tipStockL, tipStockR, tipBox, tipFrog, tipGuard, tipWing, tipGuardCurve);
  bladeL.add(tipBladeL);
  bladeR.add(tipBladeR);
  tieRod.add(tipRod);
  lockPin.add(tipPin);
  wheelYaw.add(tipWheel);
  const tipGap1 = makeTip('tipGap1', -1.1, 0.44, -0.231);
  track.add(tipGap1);
  const tipGap2 = makeTip('tipGap2', 0.86, 0.44, 0.231);
  track.add(tipGap2);

  const addLab = (parent: THREE.Group, text: string, k: number, pos: [number, number, number], target: THREE.Object3D): THREE.Group => {
    const lg = named(new THREE.Group(), `label_${text}`);
    lg.scale.setScalar(k);
    lg.position.set(...pos);
    const sp = tag(text, new THREE.Vector3(0, 0, 0));
    lg.add(leaderTo(sp, target));
    parent.add(lg);
    return lg;
  };
  // 0단계
  addLab(stG[0]!, '왼쪽 바깥 레일', 0.72, [-0.15, 1.02, -0.95], tipStockL);
  addLab(stG[0]!, '오른쪽 바깥 레일', 0.72, [0.1, 0.35, 1.35], tipStockR);
  addLab(stG[0]!, '뾰족 레일 둘', 0.72, [-1.2, 1.02, -0.95], tipBladeL);
  addLab(stG[0]!, '전환기', 0.72, [-0.6, 0.35, 1.15], tipBox);
  addLab(stG[0]!, '갈림 모서리', 0.72, [1.8, 1.02, -0.5], tipFrog);
  addLab(stG[0]!, '안전 레일', 0.72, [0.85, 1.02, -0.95], tipGuard);
  const lbWheel = addLab(stG[0]!, '바퀴 쌍', 0.72, [0, 0.9, 0], tipWheel);
  // 1단계
  addLab(stG[1]!, '왼쪽 뾰족 레일', 0.42, [-0.62, 0.6, -0.44], tipBladeL);
  addLab(stG[1]!, '오른쪽 뾰족 레일', 0.42, [-0.36, 0.36, 0.48], tipBladeR);
  addLab(stG[1]!, '이음 막대', 0.42, [-1.55, 0.32, 0.2], tipRod);
  addLab(stG[1]!, '전환기', 0.42, [-0.7, 0.36, 0.93], tipBox);
  addLab(stG[1]!, '잠금 쐐기', 0.42, [-0.72, 0.34, 0.68], tipPin);
  const lbGap1 = addLab(stG[1]!, '바퀴 턱이 지나는 틈', 0.42, [-1.3, 0.6, -0.44], tipGap1);
  const lbPush1 = addLab(stG[1]!, '전환기가 미는 힘', 0.4, [-1.64, 0.36, 0.56], noLeader);
  // 2단계
  addLab(stG[2]!, '갈림 모서리', 0.36, [1.36, 0.5, 0.26], tipFrog);
  addLab(stG[2]!, '날개 레일', 0.36, [1.36, 0.5, 0.1], tipWing);
  const lbGap2 = addLab(stG[2]!, '바퀴 턱이 지나는 틈', 0.36, [0.52, 0.5, 0.36], tipGap2);
  addLab(stG[2]!, '곧은 길의 안전 레일', 0.36, [0.8, 0.5, -0.4], tipGuard);
  addLab(stG[2]!, '갈림길의 안전 레일', 0.34, [1.25, 0.4, 0.72], tipGuardCurve);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const st = K.newState();
  const po = { x: 0, z: 0, a: 0 };
  const rp = { phi: 0, x: 0, z: 0 };

  // 조작: 레버(뾰족 레일 둘을 함께 옮김)와 열차(바퀴 쌍의 간 거리). 모두 자동 움직임과 같은 식(rodPose·at·lockX)을 쓴다.
  // 레버 L(0~100 %) → q = (L − 2)/96(양 끝 2 % 는 끝까지 붙은 자리). 끝에서만 잠금 쐐기가 들어가고(k = 1), 잠겨야 열차가 갈림 장치로 들어간다.
  // 열차가 갈림 장치(s > S_FREE) 위에 있는 동안은 레버가 움직이지 않고(잠김), 잠기지 않았으면 열차는 S_FREE 앞에서 멈춘다.
  const S_FREE = 0.45; // x = XT = −1.45: 바퀴 턱의 앞 끝(+0.195)이 뾰족 레일 앞 끝(−1.2355)에 닿기 전
  const RATE_Q = 1.6; // 레버가 움직이는 빠르기(1/초)
  const RATE_S = 2.2; // 열차 빠르기(m/초, 자동 움직임의 최대 1.56 보다 조금 빠름)
  const leverToQ = (L: number): number => Math.max(0, Math.min(1, (L - 2) / 96));
  const kOfQ = (q: number): number => 1 - K.S(Math.min(q, 1 - q) / 0.05);
  const approach = (v: number, t: number, step: number): number => (Math.abs(t - v) <= step ? t : v + Math.sign(t - v) * step);
  let manual = false;
  let ret = false; // 자동으로 돌아가는 중(열차를 출발선으로, 레버를 가까운 끝으로 옮긴 뒤 자동 시각으로 이어 붙임)
  let qA = 0;
  let kA = 1;
  let sA = 0;
  let leverReq = 0;
  let trainReq = 0;
  let trainDir = 0;
  let trainT = 0;
  let leverDir = 0;
  let leverT = 0;
  let blockedLever = false;
  let blockedTrain = false;
  // 지금 그리는 값(자동이든 조작이든) — notes 가 읽는다
  const cv = { q: 0, k: 1, s: 0, h: 0, trainMv: 0 };

  /** 조작 한 걸음. drag 는 막대를 끄는 한 칸만큼은 바로 따라가게 하는 여유 */
  const stepManual = (dt: number, drag: boolean, snapK: boolean): void => {
    const qOld = qA;
    const sOld = sA;
    const lockedNow = kA >= K.LOCK_MIN && (qA <= 0 || qA >= 1);
    const allowed = lockedNow ? K.S_MAX : S_FREE;
    const sTgt = Math.min((trainReq / 100) * K.S_MAX, allowed);
    blockedTrain = (trainReq / 100) * K.S_MAX > allowed + 1e-9;
    sA = approach(sA, sTgt, RATE_S * dt + (drag ? 0.06 * K.S_MAX : 0));
    const qT = leverToQ(leverReq);
    if (sA <= S_FREE + 1e-9) {
      qA = approach(qA, qT, RATE_Q * dt + (drag ? 8 / 96 : 0));
      blockedLever = false;
    } else {
      blockedLever = Math.abs(qT - qA) > 1e-9;
    }
    const kT = kOfQ(qA);
    kA = snapK ? kT : approach(kA, kT, 6 * dt);
    if (Math.abs(sA - sOld) > 1e-9) {
      trainDir = sA > sOld ? 1 : -1;
      trainT = 0.5;
    } else trainT = Math.max(0, trainT - dt);
    if (Math.abs(qA - qOld) > 1e-9) {
      leverDir = qA > qOld ? 1 : -1;
      leverT = 0.5;
    } else leverT = Math.max(0, leverT - dt);
  };

  const apply = (): void => {
    const auto = !manual && !ret;
    let q: number;
    let k: number;
    let s: number;
    let h: number;
    let trainMv: number;
    let swOn: boolean;
    let swUp: boolean;
    if (auto) {
      K.timeAt(tm, st);
      q = st.q;
      k = st.k;
      s = st.s;
      h = st.h;
      const u = st.u;
      trainMv = u > 0.2 && u < 3.0 ? 1 : u > 3.2 && u < 6.0 ? -1 : 0;
      swOn = u >= 6.35 && u <= 7;
      swUp = st.h === 0;
    } else {
      q = qA;
      k = kA;
      s = sA;
      h = qA >= 0.5 ? 1 : 0;
      trainMv = trainT > 0 ? trainDir : 0;
      swOn = leverT > 0;
      swUp = leverDir > 0;
    }
    cv.q = q;
    cv.k = k;
    cv.s = s;
    cv.h = h;
    cv.trainMv = trainMv;
    K.at(h, s, po);
    wheelYaw.position.set(po.x, 0.6, po.z);
    wheelYaw.rotation.y = -po.a;
    wheelSpin.rotation.z = -s / 0.16;
    K.rodPose(q, rp);
    tieRod.position.set(rp.x, 0, rp.z);
    bladeL.rotation.y = K.BETA * (1 - q);
    bladeR.rotation.y = -K.BETA * q;
    lockPin.position.x = K.lockX(k);
    matLock.color.set(k >= K.LOCK_MIN ? GREEN : RED_LOCK);
    const locked = k >= K.LOCK_MIN;
    pathStraight.visible = locked && q < 0.5;
    pathCurve.visible = locked && q >= 0.5;
    // 화살표: 열차가 미는 힘(0단계), 전환기가 미는 힘(1단계)
    trainArrow.set(0.38);
    trainArrow.grp.visible = stage === 0 && trainMv !== 0;
    trainArrow.grp.rotation.y = trainMv >= 0 ? 0 : PI;
    switchArrow.set(0.28);
    if (swUp) {
      switchArrow.grp.position.set(-1.25, 0.31, 0.74);
      switchArrow.grp.rotation.y = PI / 2;
    } else {
      switchArrow.grp.position.set(-1.25, 0.31, 0.46);
      switchArrow.grp.rotation.y = -PI / 2;
    }
    switchArrow.grp.visible = swOn;
    // 이름표: 틈은 잠겼을 때만, 자리는 q·h 를 따른다
    const qStraight = q < 0.5;
    tipGap1.position.set(-1.1, 0.44, qStraight ? -0.231 : 0.242);
    lbGap1.position.set(qStraight ? -1.3 : -1.6, 0.6, qStraight ? -0.44 : 0.02);
    tipGap2.position.set(0.86, 0.44, h < 0.5 ? 0.231 : 0.255);
    lbGap1.visible = locked;
    lbGap2.visible = locked;
    lbPush1.visible = swOn;
    lbWheel.position.set(po.x, 0.9, po.z);
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    stG.forEach((s, i) => (s.visible = i === stage));
    apply();
  };

  const views = [
    { pos: [0, 4.2, 4.05] as [number, number, number], target: [0, 0.3, 0.02] as [number, number, number] },
    { pos: [-0.95, 1.92, 1.64] as [number, number, number], target: [-0.86, 0.3, -0.08] as [number, number, number] },
    { pos: [0.8, 1.5, 1.22] as [number, number, number], target: [0.9, 0.4, -0.06] as [number, number, number] }
  ];

  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const locked = cv.k >= K.LOCK_MIN;
    out.push({
      label: '갈림 장치',
      value: !locked ? '바꾸는 중 — 지나가면 안 돼요' : cv.q < 0.5 ? '곧은 길로 잠김' : '갈림길로 잠김'
    });
    out.push({
      label: '바깥 레일에 붙은 쪽',
      value: cv.q < 0.001 ? '오른쪽 뾰족 레일' : cv.q > 0.999 ? '왼쪽 뾰족 레일' : '둘 다 떨어져 있음'
    });
    out.push({
      label: '바퀴 쌍',
      value:
        cv.trainMv > 0
          ? '갈림 장치를 지나는 중'
          : cv.trainMv < 0
            ? '같은 길로 돌아오는 중'
            : manual || ret
              ? cv.s > S_FREE
                ? '갈림 장치 위에서 멈춤'
                : '갈림 장치 앞에서 멈춤'
              : '멈춤'
    });
    if (manual) {
      if (blockedLever)
        out.push({ label: '레버 잠김', value: '바퀴 쌍이 갈림 장치 위에 있어 레버를 옮길 수 없어요. 바퀴 쌍이 돌아오면 옮겨져요.' });
      if (blockedTrain)
        out.push({ label: '바퀴 쌍 멈춤', value: '레버가 끝까지 가지 않아 잠기지 않았어요. 바퀴 쌍은 갈림 장치 앞에서 멈춰서 기다려요.' });
    }
    out.push({
      label: '원리',
      value:
        stage === 2
          ? '바퀴 턱은 모서리 옆의 틈으로 지나가요. 안전 레일은 반대쪽 바퀴를 안에서 붙잡아, 턱이 모서리에 부딪히거나 틀린 길로 가지 않게 해요.'
          : '붙은 뾰족 레일의 안쪽 면이 바퀴 턱을 이끌어요. 벌어진 쪽에서는 바퀴 턱이 바깥 레일과 뾰족 레일 사이로 지나가요.'
    });
    out.push({
      label: '메모',
      value: '굽은 길과 뾰족 레일이 벌어지는 거리를 아주 크게 그렸어요. 실제 갈림길은 훨씬 길고 완만해요. 왼쪽으로 갈리거나 모서리가 움직이는 것도 있어요.'
    });
    out.push({
      label: '메모',
      value: '실제로는 레일의 자리와 잠김을 확인해요. 움직이거나 잠기지 않은 장치 위로는 지나가면 안 돼요. 여기의 잠금 쐐기는 단순한 모형이에요.'
    });
    out.push({
      label: '메모',
      value: '열차와 바퀴 틀을 뺐어요. 초록 화살표는 열차가 바퀴 쌍을 미는 방향이에요. 바퀴의 원뿔 모양은 45번에서 볼 수 있어요. 되풀이하려고 같은 길로 돌아와요.'
    });
    out.push({
      label: '메모',
      value: '철길에는 들어가지 마세요. 갈림 장치는 멀리서 조종해 갑자기 움직일 수 있어 아주 위험해요.'
    });
    return out;
  };

  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true && m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
  });
  setStage(0);

  return {
    group: g,
    stages: [
      { id: 'overview', label: '두 갈래 길', hint: '두 뾰족 레일이 함께 움직인 뒤, 바퀴 쌍이 어느 길로 가는지 보세요.', view: views[0]! },
      { id: 'points', label: '뾰족 레일', hint: '한쪽이 붙으면 다른 쪽이 벌어져요. 청록색 바퀴 턱이 어느 틈으로 지나는지 보세요.', view: views[1]! },
      { id: 'crossing', label: '갈림 모서리', hint: '바퀴 턱은 레일을 넘지 않고 틈으로 지나가요. 맞은편의 분홍색 안전 레일도 보세요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'lever', label: '레버 위치', min: 0, max: 100, step: 1, value: 0, unit: '%' },
      { id: 'train', label: '열차 위치', min: 0, max: 100, step: 1, value: 0, unit: '%' }
    ],
    presets: [
      { label: '곧은 길', values: { lever: 0 } },
      { label: '갈림 길', values: { lever: 100 } },
      { label: '열차 보내기', values: { train: 100 } },
      { label: '열차 돌리기', values: { train: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'lever' && id !== 'train') return;
      const wasManual = manual || ret;
      if (!wasManual) {
        // 자동 움직임의 지금 자세에서 이어 받는다(막대 값은 처음 값 0 에서 시작: 열차는 출발선으로, 레버는 곧은 길로 천천히 옮겨 간다)
        K.timeAt(tm, st);
        qA = st.q;
        kA = st.k;
        sA = st.s;
        leverReq = 0;
        trainReq = 0;
        trainDir = 0;
        trainT = 0;
        leverDir = 0;
        leverT = 0;
      }
      manual = true;
      ret = false;
      const val = Math.max(0, Math.min(100, v));
      if (id === 'lever') leverReq = val;
      else trainReq = val;
      stepManual(0, true, wasManual);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      ret = true;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const d = dt * speed;
      tm += d;
      if (ret) {
        // 자동으로 돌아가기: 열차를 출발선으로 보내고, 레버를 가까운 끝으로 옮겨 잠근 뒤 그 자세에서 이어지는 시각으로 간다
        trainReq = 0;
        leverReq = qA < 0.5 ? 0 : 100;
        stepManual(d, false, false);
        if (sA <= 1e-9 && (qA <= 0 || qA >= 1) && kA >= K.LOCK_MIN) {
          ret = false;
          tm = qA <= 0 ? 0 : 7.5;
        }
      } else if (manual) stepManual(d, false, false);
      apply();
    },
    view: views[0]!,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
