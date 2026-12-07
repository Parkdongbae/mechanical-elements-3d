// 112 날개 달린 병마개 따개 — 손잡이를 돌리면 나선 송곳이 코르크를 너트처럼 파고들며 내려가고, 송곳과 한 몸인 고리 톱니 막대가
// 두 날개 끝의 부채꼴 기어를 돌려 날개를 들어 올린다. 날개를 누르면 같은 기어가 막대를 끌어 올려 코르크를 뽑는다.
// 설계표 docs/modern100-sheets/112.md · 식은 kit/k112.ts. 상태는 n(송곳 돌린 바퀴)·q(날개 내린 정도) 둘뿐이다(자동은 시각 t 만의 닫힌 식, T = 14 초).
// 0단계는 온전한 모습, 1단계는 병 목·코르크·종·윗다리를 z ≥ 0 반 잘라 낸 모습(잘린 면 살구색), 2단계는 앞 옆판만 뺀 모습. 음수 scale 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glass, glow, paint, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, sweep, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k112';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const CUT = 0xf2c79b;
const SILVER = 0xaeb8c0;
const CORK = 0xc89a62;
const PURPLE = 0x7a4fd0;
const RED = 0xe03a2e;
const GREEN = 0x2fae5a;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 모양 만들기 ─────────────

/** 회전체(Y축). half = true 면 z ≤ 0 쪽 반만(잘린 면은 따로 덮는다) */
function revolve(profile: V2[], half: boolean): THREE.BufferGeometry {
  return half ? lathe(profile, 40, Math.PI / 2, Math.PI) : lathe(profile, 72);
}

/** z = 0 평면에 붙은 얇은 판(앞면이 z = 0, 뒤로 .006) — 잘린 면 */
function cutSlab(pts: V2[]): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts), 0.006, 0, 4);
  g.translate(0, 0, -0.003);
  return g;
}

const NECK_PROFILE: V2[] = [[0.19, 0.18], [0.28, 0.18], [0.28, 0.97], [0.31, 0.97], [0.31, 1.05], [0.19, 1.05], [0.19, 0.18]];
const BELL_PROFILE: V2[] = [[0.22, 1.05], [0.3, 1.05], [0.3, 1.75], [0.145, 1.75], [0.145, 1.7], [0.22, 1.7], [0.22, 1.05]];
/** 코르크 바깥 통: 송곳 철사가 지나는 고리 모양 길(r .05~.10, 위에서 깊이 .60까지)만 비우고, 나선 안쪽의 코르크 심(r .05)은 그대로 남긴다.
 *  송곳 철사는 r .053~.097 이라 안팎으로 .003 틈이 난다. 실제로는 철사 굵기만 한 나선 홈이 파이지만, 고리 길로 줄였다 */
const CORE_R = 0.05;
const CORK_PROFILE: V2[] = [[0, 0.34], [0.19, 0.34], [0.19, 1.04], [0.1, 1.04], [0.1, 0.44], [CORE_R, 0.44], [CORE_R, 1.04], [0, 1.04]];
/** 길 바닥 y, 길 깊이, 길 바깥 반지름 */
const BORE_Y = 0.44;
const BORE_H = 0.6;
const BORE_R = 0.1;
/** 길을 메운 코르크 속살(고리, 아래쪽)의 프로파일 — 높이 BORE_H, 바닥이 원점. 송곳이 파고든 깊이만큼만 비도록 y 로 줄인다 */
const PLUG_PROFILE: V2[] = [[CORE_R, 0], [BORE_R, 0], [BORE_R, BORE_H], [CORE_R, BORE_H], [CORE_R, 0]];

/** 부채꼴 기어(이 12개 중 가운데 7개, 로컬 90°~270°) + 반대쪽은 이뿌리 원판. 핀 구멍 r .03 */
function wingGearShape(): THREE.Shape {
  const full = involuteOutline(K.TEETH, K.RP + K.MODULE, K.RP - 1.25 * K.MODULE, 0);
  const per = Math.round(full.length / K.TEETH);
  const seg = full.slice(3 * per, 10 * per); // 이 3~9 번(가운데 각 90°, 120°, …, 270°)
  const ang = (p: V2): number => {
    const a = Math.atan2(p[1], p[0]);
    return a < 0 ? a + TAU : a;
  };
  const a1 = ang(seg[seg.length - 1]!);
  const a0 = ang(seg[0]!) + TAU;
  const rf = K.RP - 1.25 * K.MODULE;
  const pts = [...seg];
  const n = 24;
  for (let i = 1; i < n; i++) {
    const a = a1 + ((a0 - a1) * i) / n;
    pts.push([rf * Math.cos(a), rf * Math.sin(a)]);
  }
  const sh = shapeFrom(pts);
  sh.holes.push(circlePath(0, 0, 0.03));
  return sh;
}

/** 날개 하나(기어 부분 z ±.05, 팔과 끝 원판 z ±.04~.045). 팔은 로컬 +x 로 뻗는다. 왼쪽·오른쪽 모두 이 모양을 쓴다(오른쪽은 rotation.z = π − 각) */
function wingGeo(): THREE.BufferGeometry {
  const arm = shapeFrom([
    [0.16, -0.07],
    [0.93, -0.05],
    [0.93, 0.05],
    [0.16, 0.07]
  ]);
  const disk = new THREE.Shape();
  disk.absarc(1.0, 0, 0.07, 0, TAU, false);
  return merge([extrude(wingGearShape(), 0.1, 0.004, 16), extrude(arm, 0.08, 0.003, 6), extrude(disk, 0.09, 0.004, 24)]);
}

/** 막대(고리 톱니 + 아래 막대 + 위 막대): 회전체. 이끝 r .14, 이뿌리 r .05, 이는 사다리꼴(이끝 폭 .025, 이뿌리 폭 .07) */
function rackProfile(): V2[] {
  const p: V2[] = [[0, 1.68], [0.06, 1.68], [0.06, 1.89], [0.05, 1.89]];
  for (let k = -1; k <= 4; k++) {
    const y = K.rackToothY(k);
    p.push([0.05, y - 0.035], [0.14, y - 0.0125], [0.14, y + 0.0125], [0.05, y + 0.035]);
  }
  p.push([0.05, 2.75], [0.1, 2.75], [0.1, 2.97], [0, 2.97]);
  return p;
}

/** 나선 송곳: 오른나사 철사. 중심선 반지름 .075, 철사 r .022, 피치 PW. 끝은 뾰족, 위 끝은 막대 r .06 속으로 모인다 */
function wormGeo(): THREE.BufferGeometry {
  const Y0 = 1.043;
  const Y1 = 1.69;
  const RW = 0.075;
  const WR = 0.022;
  const turns = (Y1 - Y0) / K.PW;
  const nPts = Math.ceil(turns * 30);
  const raw: THREE.Vector3[] = [];
  const th: number[] = [];
  const smooth = (x: number): number => K.smooth(x);
  for (let i = 0; i <= nPts; i++) {
    const u = i / nPts;
    const a = u * turns * TAU;
    const r = RW + (0.04 - RW) * smooth((u - 0.93) / 0.07);
    raw.push(v3(r * Math.cos(a), Y0 + u * (Y1 - Y0), -r * Math.sin(a)));
    th.push(a);
  }
  const pts: THREE.Vector3[] = [];
  const ns: THREE.Vector3[] = [];
  const bs: THREE.Vector3[] = [];
  for (let i = 0; i <= nPts; i++) {
    const a = raw[Math.max(0, i - 1)]!;
    const b = raw[Math.min(nPts, i + 1)]!;
    const T = b.clone().sub(a).normalize();
    const radial = v3(Math.cos(th[i]!), 0, -Math.sin(th[i]!));
    const N = radial.sub(T.clone().multiplyScalar(radial.dot(T))).normalize();
    const B = new THREE.Vector3().crossVectors(T, N);
    const f = WR * (0.12 + 0.88 * smooth(th[i]! / (0.3 * TAU)));
    pts.push(raw[i]!);
    ns.push(N.multiplyScalar(f));
    bs.push(B.multiplyScalar(f));
  }
  const prof: V2[] = [];
  for (let m = 0; m < 10; m++) prof.push([Math.cos((m / 10) * TAU), Math.sin((m / 10) * TAU)]);
  return sweep(pts, ns, bs, prof, false, true);
}

/** 옆판 기둥 하나(슬롯 쪽 x .145, 바깥 x .5, y 1.75~2.33, 핀 구멍 r .03). 막대의 이 고리(r .14)가 지나도록 가운데는 비운다 */
function columnGeo(sg: 1 | -1, z0: number, z1: number): THREE.BufferGeometry {
  const xa = sg > 0 ? 0.145 : -0.5;
  const xb = sg > 0 ? 0.5 : -0.145;
  const sh = shapeFrom([
    [xa, 1.75],
    [xb, 1.75],
    [xb, 2.33],
    [xa, 2.33]
  ]);
  sh.holes.push(circlePath(sg * K.PIN_X, K.PIN_Y, 0.03));
  const g = extrude(sh, z1 - z0, 0.003, 16);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 윗다리 한쪽(x ±.22, y 2.33~2.41, z ±.13, 가운데 r .145 를 도려냄). half = true 면 z ≤ 0 만 */
function bridgePiece(sg: 1 | -1, half: boolean): THREE.BufferGeometry {
  const R = 0.145;
  const W = 0.13;
  const xo = 0.22;
  const xc = Math.sqrt(R * R - W * W);
  const s = new THREE.Shape(); // 모양 좌표 (x, w), w = −z
  if (!half) {
    s.moveTo(sg * xo, -W);
    s.lineTo(sg * xc, -W);
    s.absarc(0, 0, R, Math.atan2(-W, sg * xc), Math.atan2(W, sg * xc), sg < 0);
  } else {
    s.moveTo(sg * xo, 0);
    s.lineTo(sg * R, 0);
    s.absarc(0, 0, R, sg < 0 ? Math.PI : 0, Math.atan2(W, sg * xc), sg < 0);
  }
  s.lineTo(sg * xo, W);
  s.closePath();
  const g = extrude(s, 0.08, 0.003, 12);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 2.37, 0);
  return g;
}

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const headL = 0.07;
  const sl = Math.max(0.01, len - headL);
  const sg = new THREE.CylinderGeometry(0.012, 0.012, sl, 10);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.038, headL, 14);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - headL / 2, 0, 0);
  for (const g of [sg, hg]) {
    const o = mesh(g, m);
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    grp.add(o);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 손잡이 둘레(r .26)를 위에서 보아 시계 방향으로 도는 호 화살표. 그룹 원점 = 손잡이 가운데 높이의 축 */
function makeTurnArrow(): THREE.Group {
  const grp = named(new THREE.Group(), 'turnForce');
  const m = glow(PURPLE, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const R = 0.3;
  const a0 = 50 * DEG;
  const a1 = 130 * DEG; // 각은 +x 에서 +z(앞) 쪽으로 잰다. 커지는 쪽 = 위에서 본 시계 방향
  const headL = 0.09;
  const aEnd = a1 - headL / R;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = a0 + ((aEnd - a0) * i) / 14;
    pts.push(v3(R * Math.cos(a), 0, R * Math.sin(a)));
  }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.012, 8, false);
  const t = v3(-Math.sin(a1), 0, Math.cos(a1));
  const cone = new THREE.ConeGeometry(0.04, headL, 14);
  cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), t));
  cone.translate(R * Math.cos(a1) - (t.x * headL) / 2, 0, R * Math.sin(a1) - (t.z * headL) / 2);
  for (const g of [tube, cone]) {
    const o = mesh(g, m);
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    grp.add(o);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

interface TagDef {
  stages: number[];
  text: string;
  /** 지금 자리(세계 좌표). null 이면 숨김 */
  pos: () => [number, number, number] | null;
  k: number;
  tip: THREE.Object3D | null;
  still?: boolean;
}

export default function buildD112(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.6, 2.4));

  // ───────────── 재질 ─────────────
  const matNeck = paint(0x9cc9a8, { roughness: 0.3, metalness: 0 });
  const matNeckGlass = glass(0x9cc9a8, 0.42);
  const matCork = paint(CORK, { roughness: 0.85, metalness: 0 });
  const matCut = paint(CUT, { roughness: 0.6 });
  const matCorkCut = paint(0xb98550, { roughness: 0.85 });
  const matSilver = paint(SILVER, { metalness: 0.5, roughness: 0.35 });
  const matRack = paint(0x56606a, { metalness: 0.5, roughness: 0.4 });
  const matKnob = paint(0xf08c1e);
  const matWhite = paint(0xf4f6f8);
  const matWorm = paint(0xc9d0d6, { metalness: 0.6, roughness: 0.3 });
  const matWing = paint(0x2f7fd8);
  const matPin = steel();

  // ───────────── 묶음 ─────────────
  const fullG = named(new THREE.Group(), 'fullBody'); // 0·2단계: 온전한 병 목·종·윗다리
  const cutG = named(new THREE.Group(), 'cutBody'); // 1단계: 반 잘라 낸 병 목·종·윗다리
  const corkG = named(new THREE.Group(), 'corkUnit'); // 코르크(position.y = c)
  const stemY = named(new THREE.Group(), 'stemLift'); // 막대·송곳·손잡이가 내려간 양(position.y = −s), 돌지 않는 부모
  const stemSpin = named(new THREE.Group(), 'stemSpin'); // rotation.y = −2π n
  const frontPlateG = named(new THREE.Group(), 'frontPlate'); // 0단계만
  const wingL = named(new THREE.Group(), 'wingLeftUnit');
  const wingR = named(new THREE.Group(), 'wingRightUnit');
  const pinGroupL = named(new THREE.Group(), 'pinSpotL'); // 날개 부모 아닌 핀 위치(돌지 않음) — 지시선 끝 고정용
  const pinGroupR = named(new THREE.Group(), 'pinSpotR');
  const arrowG = named(new THREE.Group(), 'arrows');
  const tagRoot = named(new THREE.Group(), 'tags');
  wingL.position.set(-K.PIN_X, K.PIN_Y, 0);
  wingR.position.set(K.PIN_X, K.PIN_Y, 0);
  pinGroupL.position.set(-K.PIN_X, K.PIN_Y, 0);
  pinGroupR.position.set(K.PIN_X, K.PIN_Y, 0);
  stemY.add(stemSpin);
  g.add(fullG, cutG, corkG, stemY, frontPlateG, wingL, wingR, pinGroupL, pinGroupR, arrowG, tagRoot);

  const tipMesh = (name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh => {
    const m = named(
      new THREE.Mesh(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
        new THREE.MeshBasicMaterial({ visible: false })
      ),
      name
    );
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = false;
    parent.add(m);
    return m;
  };

  // ═════════ 병 목 · 몸통의 종 · 윗다리 ═════════
  // 0·2단계(온전): 병 목은 속의 코르크가 비치게 옅은 반투명 유리
  fullG.add(named(mesh(revolve(NECK_PROFILE, false), matNeckGlass), 'neckGlass'));
  fullG.add(named(mesh(revolve(BELL_PROFILE, false), matSilver), 'bell'));
  fullG.add(named(mesh(merge([bridgePiece(-1, false), bridgePiece(1, false)]), matSilver), 'topBridge'));
  // 1단계(z ≥ 0 반 잘라 냄): 잘린 면은 살구색
  cutG.add(named(mesh(revolve(NECK_PROFILE, true), matNeck), 'neckHalf'));
  cutG.add(named(mesh(revolve(BELL_PROFILE, true), matSilver), 'bellHalf'));
  cutG.add(named(mesh(merge([bridgePiece(-1, true), bridgePiece(1, true)]), matSilver), 'topBridgeHalf'));
  {
    const neckCut: V2[][] = [
      [[-0.28, 0.18], [-0.19, 0.18], [-0.19, 1.05], [-0.31, 1.05], [-0.31, 0.97], [-0.28, 0.97]],
      [[0.19, 0.18], [0.28, 0.18], [0.28, 0.97], [0.31, 0.97], [0.31, 1.05], [0.19, 1.05]]
    ];
    const bellCut: V2[][] = [
      [[-0.3, 1.05], [-0.22, 1.05], [-0.22, 1.7], [-0.145, 1.7], [-0.145, 1.75], [-0.3, 1.75]],
      [[0.22, 1.05], [0.3, 1.05], [0.3, 1.75], [0.145, 1.75], [0.145, 1.7], [0.22, 1.7]]
    ];
    const addCut = (name: string, parts: V2[][], mat: THREE.Material): void => {
      const o = named(mesh(merge(parts.map(cutSlab)), mat), name);
      o.castShadow = false;
      cutG.add(o);
    };
    addCut('neckCutFace', neckCut, matCut);
    addCut('bellCutFace', bellCut, matCut);
    const bridgeFaces = [boxGeo(-0.22, -0.145, 2.33, 2.41, -0.006, 0), boxGeo(0.145, 0.22, 2.33, 2.41, -0.006, 0)];
    const bf = named(mesh(merge(bridgeFaces), matCut), 'bridgeCutFace');
    bf.castShadow = false;
    cutG.add(bf);
  }

  // ═════════ 코르크 마개(r .19, y .34~1.04, corkG.position.y = c) ═════════
  // 코르크는 송곳을 붙잡는 너트다: 바깥 통(송곳 철사가 지나는 고리 길 + 나선 안쪽의 심) + 길 아래를 메운 고리 속살(plug).
  // 송곳이 파고든 깊이 p 만큼만 길이 비어 보이고, 나선 안쪽 심과 바깥은 꽉 차 있다(미리 뚫은 구멍처럼 보이지 않게).
  // 길 바닥에서 속살 윗면까지 = .599 − p(코르크 위 기준), 송곳 끝은 코르크 윗면에서 p − .003 아래라 속살과 닿지 않는다.
  const corkFull = named(mesh(revolve(CORK_PROFILE, false), matCork), 'cork');
  const plugG = named(new THREE.Group(), 'corkPlug'); // position.y = BORE_Y, scale.y = (.599 − p)/BORE_H
  plugG.position.y = BORE_Y;
  const plugFull = named(mesh(revolve(PLUG_PROFILE, false), matCork), 'corkPlugFull');
  const corkCutG = named(new THREE.Group(), 'corkCut');
  corkCutG.add(named(mesh(revolve(CORK_PROFILE, true), matCork), 'corkHalf'));
  const plugCutG = named(new THREE.Group(), 'corkPlugCut');
  plugCutG.add(named(mesh(revolve(PLUG_PROFILE, true), matCork), 'corkPlugHalf'));
  {
    const face = named(
      mesh(
        merge([
          boxGeo(-0.19, 0.19, 0.34, BORE_Y, -0.006, 0),
          boxGeo(-0.19, -BORE_R, BORE_Y, 1.04, -0.006, 0),
          boxGeo(BORE_R, 0.19, BORE_Y, 1.04, -0.006, 0),
          boxGeo(-CORE_R, CORE_R, BORE_Y, 1.04, -0.006, 0) // 나선 안쪽의 코르크 심
        ]),
        matCorkCut
      ),
      'corkCutFace'
    );
    face.castShadow = false;
    corkCutG.add(face);
    const pf = named(mesh(merge([boxGeo(-BORE_R, -CORE_R, 0, BORE_H, -0.006, 0), boxGeo(CORE_R, BORE_R, 0, BORE_H, -0.006, 0)]), matCorkCut), 'corkPlugCutFace');
    pf.castShadow = false;
    plugCutG.add(pf);
  }
  plugG.add(plugFull, plugCutG);
  corkG.add(corkFull, corkCutG, plugG);

  // ═════════ 옆판 · 윗다리 이음 · 핀 ═════════
  g.add(named(mesh(merge([columnGeo(-1, -0.13, -0.09), columnGeo(1, -0.13, -0.09)]), matSilver), 'backPlate'));
  frontPlateG.add(named(mesh(merge([columnGeo(-1, 0.09, 0.13), columnGeo(1, 0.09, 0.13)]), matSilver), 'frontPlateBody'));
  g.add(named(mesh(merge([cylGeo('z', 0.03, -0.135, 0.135, -K.PIN_X, K.PIN_Y, 20), cylGeo('z', 0.03, -0.135, 0.135, K.PIN_X, K.PIN_Y, 20)]), matPin), 'pins'));

  // ═════════ 막대 · 손잡이 · 송곳(stemSpin: 돌 때 함께 돈다) ═════════
  stemSpin.add(named(mesh(lathe(rackProfile(), 72), matRack), 'rack'));
  stemSpin.add(named(mesh(cylGeo('y', 0.2, 2.97, 3.11, 0, 0, 48), matKnob), 'knob'));
  {
    // 손잡이 흰 띠(앞 한 줄 + 윗면 한 줄): 돌아가는 것이 보이게
    const band = merge([boxGeo(-0.02, 0.02, 2.99, 3.095, 0.195, 0.203), boxGeo(-0.02, 0.02, 3.11, 3.116, 0.0, 0.2)]);
    const o = named(mesh(band, matWhite), 'knobBand');
    o.castShadow = false;
    stemSpin.add(o);
  }
  stemSpin.add(named(mesh(wormGeo(), matWorm), 'worm'));

  // ═════════ 날개(왼쪽·오른쪽을 따로 만든 메시) ═════════
  const gearMM = { kind: 'gear', fn: 'spurGear', teeth: K.TEETH, module: K.MODULE, internal: false, rp: K.RP, ra: K.RP + K.MODULE, rf: K.RP - 1.25 * K.MODULE, width: 0.1, axis: 'z' };
  const wingMeshL = setMM(named(mesh(wingGeo(), matWing), 'wingLeft'), gearMM);
  const wingMeshR = setMM(named(mesh(wingGeo(), matWing), 'wingRight'), gearMM);
  wingL.add(wingMeshL);
  wingR.add(wingMeshR);

  // ═════════ 화살표 ═════════
  const turnForce = makeTurnArrow();
  const pushL = makeArrow('pushL', PURPLE, 0.3);
  const pushR = makeArrow('pushR', PURPLE, 0.3);
  const rackPull = makeArrow('rackPull', RED, 0.3);
  const rimPushL = makeArrow('rimPushL', GREEN, 0.22);
  const rimPushR = makeArrow('rimPushR', GREEN, 0.22);
  const DOWN = v3(0, -1, 0);
  const UP = v3(0, 1, 0);
  pushL.quaternion.setFromUnitVectors(v3(1, 0, 0), DOWN);
  pushR.quaternion.setFromUnitVectors(v3(1, 0, 0), DOWN);
  rackPull.quaternion.setFromUnitVectors(v3(1, 0, 0), UP);
  rimPushL.quaternion.setFromUnitVectors(v3(1, 0, 0), UP);
  rimPushR.quaternion.setFromUnitVectors(v3(1, 0, 0), UP);
  rimPushL.position.set(-0.25, 1.05, 0.185);
  rimPushR.position.set(0.25, 1.05, 0.185);
  arrowG.add(turnForce, pushL, pushR, rackPull, rimPushL, rimPushR);

  // ───────────── 이름표 ─────────────
  const tips = {
    knob0: tipMesh('tipKnob0', stemY, 0.19, 3.04, 0.06), // 손잡이 겉
    wing0: tipMesh('tipWing0', wingL, 0.7, 0, 0.041), // 왼쪽 날개 팔 앞면
    bell0: tipMesh('tipBell0', g, 0.12, 1.2, 0.275), // 종 겉(앞쪽 아래 — 날개가 지나는 자리와 떨어짐)
    neck0: tipMesh('tipNeck0', g, 0.27, 0.55, 0.08), // 병 목 겉
    cork0: tipMesh('tipCork0', corkG, -0.1, 0.6, 0.1616), // 코르크 겉(유리 너머)
    worm1: tipMesh('tipWorm1', stemY, 0.075, 1.36, 0.022), // 송곳 철사 앞
    cork1: tipMesh('tipCork1', corkG, -0.145, 0.7, 0.001), // 코르크 잘린 면(송곳 길 바깥의 꽉 찬 곳)
    rack1: tipMesh('tipRack1', stemY, 0.14, K.rackToothY(3), 0), // 막대 이끝(옆) — 윗다리 위로 나온 이
    gear1: tipMesh('tipGear1', pinGroupL, 0.25 * Math.cos(30 * DEG), 0.25 * Math.sin(30 * DEG), 0.051), // 왼쪽 기어 r .25·세계 30°
    bell1: tipMesh('tipBell1', g, -0.26, 1.25, 0.001), // 종 잘린 면(왼쪽 벽 아래쪽)
    // 막대 이끝(앞쪽) — 아래에서 다섯째 이(k = 3): s 0~S 내내 종 뚜껑(1.75) 위에 있다(1.84~2.36). 가장 아래 이는 s 가 크면 종 속으로 들어가 선 끝이 종을 가리켰다.
    // x .05 는 윗다리 두 조각 사이의 앞쪽 틈(|x| < .064) 안이라 s = 0 에서도 가리지 않는다
    rack2: tipMesh('tipRack2', stemY, 0.05, K.rackToothY(3), 0.13),
    gearL2: tipMesh('tipGearL2', pinGroupL, 0.25 * Math.cos(35 * DEG), 0.25 * Math.sin(35 * DEG), 0.051),
    gearR2: tipMesh('tipGearR2', pinGroupR, 0.25 * Math.cos(145 * DEG), 0.25 * Math.sin(145 * DEG), 0.051),
    pin2: tipMesh('tipPin2', g, -K.PIN_X, K.PIN_Y, 0.135) // 왼쪽 핀 앞 끝
  };

  // ───────────── 상태 ─────────────
  let tm = 0; // 자동 움직임의 시각
  let clk = 0; // 손 화살표를 0.8초 보이게 하는 시계(조작 중에도 흐른다)
  let stage = 0;
  let manual = false;
  let turnM = 0;
  let pushM = 0;
  let turnUntil = -1;
  let pushUntil = -1;
  // 정지 단추를 누르면 update 가 오지 않아 clk 가 멈춘다 → 실제 시각으로도 0.8초를 재서, 정지 중에도 손 화살표가 사라지게 한다(notes 가 0.25초마다 불린다)
  const realS = (): number => performance.now() / 1000;
  let turnUntilReal = -1;
  let pushUntilReal = -1;
  const handOn = (): [boolean, boolean] => [clk < turnUntil && realS() < turnUntilReal, clk < pushUntil && realS() < pushUntilReal];
  let n = 0;
  let q = 0;
  let sNow = 0;
  let cNow = 0;
  let pNow = 0;
  let turnOn = false;
  let pushOn = false;
  let rewinding = false;
  let tipRX = 0;
  let tipY = 0;

  const TAGS: TagDef[] = [
    { stages: [0], text: '손잡이', pos: () => [0.85, 3.05 - sNow, 0.3], k: 0.66, tip: tips.knob0 },
    { stages: [0], text: '날개', pos: () => [-1.55, 2.95, 0.2], k: 0.66, tip: tips.wing0 },
    { stages: [0], text: '몸통', pos: () => [1.35, 0.98, 0.3], k: 0.66, tip: tips.bell0 },
    { stages: [0], text: '병 목', pos: () => [1.1, 0.5, 0.3], k: 0.62, tip: tips.neck0 },
    // 코르크가 병 목 안에 보이는 동안만(종 속으로 올라가면 가려진다)
    { stages: [0], text: '코르크 마개', pos: () => (cNow <= 0.3 ? [-0.95, 0.75 + cNow, 0.3] : null), k: 0.62, tip: tips.cork0 },
    // 오른쪽 날개 끝이 쓸고 지나가는 원(핀에서 1.07) 밖에 둔다
    { stages: [1], text: '나선 송곳', pos: () => [1.36, 1.24 - sNow, 0.2], k: 0.58, tip: tips.worm1 },
    // 날개 끝(내린 자세 −.84, 1.18)과 겹치지 않게 아래·바깥에 고정하고, 지시선만 코르크를 따라간다
    { stages: [1], text: '코르크 마개', pos: () => [-1.25, 0.62, 0.2], k: 0.58, tip: tips.cork1 },
    { stages: [1], text: '고리 톱니 막대', pos: () => [0.95, 2.35, 0.2], k: 0.58, tip: tips.rack1 },
    { stages: [1], text: '날개 끝 기어', pos: () => [-0.95, 2.45, 0.2], k: 0.58, tip: tips.gear1, still: true },
    // 왼쪽 날개 끝이 내린 자세(−.84, 1.18)에서 들린 자세까지 쓸고 지나가는 원(핀에서 1.07) 밖, 내린 날개 끝보다 아래에 둔다(되돌리는 장면에서 날개 끝이 지나가며 겹쳤다)
    { stages: [1], text: '몸통의 종', pos: () => [-0.95, 0.98, 0.2], k: 0.55, tip: tips.bell1 },
    // 종 위(오른쪽 반). 내린 날개 팔(y 1.5 에서 x ±.66)과 빨간 화살표(x 0) 사이
    { stages: [2], text: '고리 톱니 막대', pos: () => [0.32, 1.6, 0.35], k: 0.44, tip: tips.rack2 },
    { stages: [2], text: '날개 끝 기어', pos: () => [-0.62, 2.4, 0.2], k: 0.46, tip: tips.gearL2, still: true },
    { stages: [2], text: '날개 끝 기어', pos: () => [0.62, 2.4, 0.2], k: 0.46, tip: tips.gearR2, still: true },
    { stages: [2], text: '핀', pos: () => [-0.62, 1.8, 0.2], k: 0.44, tip: tips.pin2 },
    // 힘 이름표: 화살표가 보이는 동안만, 화살표 끝 옆
    { stages: [0, 1], text: '돌리는 힘', pos: () => (turnOn ? [-0.4, 3.24 - sNow, 0.3] : null), k: 0.54, tip: null },
    // 2단계는 날개 끝이 화면 밖이라 「누르는 힘」 이름표를 두지 않는다(화살표는 보이는 만큼 보인다)
    { stages: [0, 1], text: '누르는 힘', pos: () => (pushOn ? [tipRX + 0.02, tipY + 0.58, 0.2] : null), k: 0.54, tip: null },
    { stages: [1], text: '막대를 끌어 올리는 힘', pos: () => (pushOn ? [0.85, 1.9 - sNow, 0.3] : null), k: 0.46, tip: null },
    { stages: [2], text: '막대를 끌어 올리는 힘', pos: () => (pushOn ? [-0.34, 1.47, 0.35] : null), k: 0.38, tip: null }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    // 지시선 없음(힘 이름표): 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  const apply = (): void => {
    if (manual) {
      n = turnM;
      q = pushM / 100;
      [turnOn, pushOn] = handOn();
      rewinding = false;
    } else {
      const a = K.autoNQ(tm);
      const b = K.autoNQ(tm + 0.02);
      n = a.n;
      q = a.q;
      turnOn = (b.n - a.n) / 0.02 > 0.05;
      pushOn = (b.q - a.q) / 0.02 > 0.05;
      rewinding = K.isRewinding(tm);
    }
    const { p, s, c } = K.slide(n, q);
    pNow = p;
    sNow = s;
    cNow = c;
    stemY.position.y = -s;
    stemSpin.rotation.y = -TAU * n;
    corkG.position.y = c;
    plugG.scale.y = Math.max(0.0005, (BORE_Y + BORE_H - 0.001 - p - BORE_Y) / BORE_H);
    const phi = K.wingAngle(s);
    wingL.rotation.z = phi;
    wingR.rotation.z = Math.PI - phi;

    // 화살표
    turnForce.visible = turnOn;
    turnForce.position.set(0, 3.04 - s, 0);
    const [lx, ly] = K.wingTip(s, -1);
    const [rx, ry] = K.wingTip(s, 1);
    tipRX = rx;
    tipY = ry;
    pushL.visible = pushOn;
    pushR.visible = pushOn;
    pushL.position.set(lx, ly + 0.07 + 0.08 + 0.3, 0);
    pushR.position.set(rx, ry + 0.07 + 0.08 + 0.3, 0);
    rackPull.visible = pushOn && stage >= 1;
    rackPull.position.set(0, K.PIN_Y - s - 0.3, 0.16);
    rimPushL.visible = pushOn && stage <= 1;
    rimPushR.visible = pushOn && stage <= 1;

    for (const { w, def } of wraps) {
      let vis = def.stages.includes(stage);
      if (vis) {
        const pp = def.pos();
        if (pp === null) vis = false;
        else w.position.set(pp[0], pp[1], pp[2]);
      }
      w.visible = vis;
    }
  };

  const setStage = (s: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(s)));
    fullG.visible = stage !== 1;
    cutG.visible = stage === 1;
    corkFull.visible = stage !== 1;
    corkCutG.visible = stage === 1;
    plugFull.visible = stage !== 1;
    plugCutG.visible = stage === 1;
    frontPlateG.visible = stage === 0;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    if (manual) {
      const [a, b] = handOn();
      if (a !== turnOn || b !== pushOn) apply(); // 정지 중 손 화살표 끄기
    }
    const out: MovementNote[] = [];
    out.push({ label: '송곳이 들어간 깊이', value: `${((pNow / K.CORK_LEN) * 100).toFixed(0)}%(코르크 길이에 대해)` });
    out.push({ label: '코르크가 나온 길이', value: `${((cNow / K.CORK_LEN) * 100).toFixed(0)}%` });
    out.push({ label: '날개 들린 각', value: `${Math.round(K.wingLiftDeg(sNow))}°` });
    const now = rewinding ? '처음으로 되돌리는 중' : turnOn ? '송곳을 넣는 중' : pushOn ? '날개를 누르는 중' : '멈춤';
    out.push({ label: '지금', value: now });
    out.push({ label: '화살표 색', value: '보라 = 손의 힘, 빨강 = 기어가 막대를 끌어 올리는 힘, 초록 = 병 입구가 몸통을 받치는 힘' });
    const principle = [
      '송곳이 코르크로 들어가면 막대가 내려가며 날개를 들어 올려요. 날개를 누르면 막대가 올라오며 코르크를 끌어내요.',
      '코르크가 송곳의 나사 홈을 붙잡아 너트처럼 돼요. 그래서 돌리면 송곳이 한 바퀴에 한 칸씩 내려가요.',
      '날개 끝까지의 길이가 기어 반지름의 약 4배라서, 날개 끝을 누르는 힘의 약 4배로 막대를 당겨요(마찰 뺌). 몸통은 병 입구를 눌러 받쳐요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    const memo1 = [
      '병은 입구 쪽 목만 그렸어요. 병 목은 유리라서 속의 코르크가 비쳐 보여요(옅은 초록 = 유리). 송곳과 기어는 크게 그렸어요(모델 1칸 약 6cm).',
      '병은 입구 쪽 목만 그렸어요. 속을 보이려고 병 목·코르크·몸통·윗다리 앞쪽 반을 잘랐어요(잘린 면은 살구색, 코르크는 코르크색). 앞쪽 옆판도 뺐어요. 송곳이 파고든 자리는 곧은 홈으로 줄였어요(실제는 철사 굵기만 한 나선 홈이고, 나선 안쪽 코르크는 그대로예요).',
      '송곳과 기어는 크게 그렸어요(모델 1칸 약 6cm). 기어가 보이게 앞쪽 옆판을 뺐어요. 막대의 톱니는 둘레를 따라 이어진 고리 모양이에요.'
    ];
    out.push({ label: '메모', value: memo1[stage]! });
    out.push({ label: '메모', value: '이 모형에서는 코르크가 약 75% 나와요. 실제 제품은 날개와 송곳의 크기에 따라 달라요.' });
    out.push({ label: '메모', value: '송곳 끝은 뾰족해요. 사용은 어른과 함께 해요. 끝에 처음으로 되돌리는 장면은 거꾸로 돌린 것이에요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      {
        id: 'look',
        label: '돌리고 누르기',
        hint: '손잡이를 돌리면 날개가 저절로 올라가요. 날개를 누르면 무엇이 올라오나요?',
        view: { pos: [1.0, 2.11, 4.7], target: [0, 1.72, 0] }
      },
      {
        id: 'inside',
        label: '속 보기',
        hint: '송곳은 코르크를 너트처럼 파고들어요. 날개를 누르면 막대가 송곳과 코르크를 끌어 올려요.',
        view: { pos: [0.3, 1.95, 4.6], target: [0, 1.62, 0] }
      },
      {
        id: 'gear',
        label: '날개 끝 기어',
        hint: '막대의 톱니는 둘레를 따라 이어진 고리예요. 그래서 막대가 돌아도 두 기어와 계속 맞물려요.',
        view: { pos: [0, 2.2, 2.3], target: [0, 2.08, 0] }
      }
    ],
    setStage,
    controls: [
      { id: 'turn', label: '송곳 돌린 바퀴', min: 0, max: 4, step: 0.25, value: 0, unit: '바퀴' },
      { id: 'push', label: '날개 내린 정도', min: 0, max: 100, step: 5, value: 0, unit: '%' }
    ],
    presets: [
      { label: '처음', values: { turn: 0, push: 0 } },
      { label: '송곳 다 넣음', values: { turn: 4, push: 0 } },
      { label: '반쯤 뽑음', values: { turn: 4, push: 50 } },
      { label: '다 누름', values: { turn: 4, push: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id === 'turn') {
        const nv = Math.max(0, Math.min(4, v));
        if (nv > turnM + 1e-9) (turnUntil = clk + 0.8), (turnUntilReal = realS() + 0.8);
        turnM = nv;
      } else if (id === 'push') {
        const nv = Math.max(0, Math.min(100, v));
        if (nv > pushM + 1e-9) (pushUntil = clk + 0.8), (pushUntilReal = realS() + 0.8);
        pushM = nv;
      } else return;
      manual = true;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      // 손으로 둔 자세와 가장 비슷한 시각에서 이어서 움직인다
      let best = 0;
      let bestD = Infinity;
      for (let t = 0; t < K.T; t += 0.05) {
        const a = K.autoNQ(t);
        const d = Math.abs(a.n - turnM) / 4 + Math.abs(a.q - pushM / 100);
        if (d < bestD - 1e-9) {
          bestD = d;
          best = t;
        }
      }
      tm = best;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      clk += dt;
      if (!manual) tm += dt * Math.max(0, speed);
      apply();
    },
    view: { pos: [1.0, 2.11, 4.7], target: [0, 1.72, 0] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
