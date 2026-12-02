// 007 딸깍 점화기 — 단추를 누르면 때리는 용수철이 눌리고, 걸쇠가 풀리는 순간 망치가 압전 결정을 때려 틈에서 불꽃이 튄다. 가스는 없다.
// 설계표 docs/modern100-sheets/007.md · 식은 kit/k007.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 8초).
// 좌표: 세계. 장치의 세로 중심선 x = −0.70, 앞(카메라 쪽)이 +z. 약 15~20배로 크게 그렸다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k007';
import { boxGeo, boxMesh, cylGeo, cylMesh, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CX = -0.7;

type Spring = ReturnType<typeof coilSpring>;

export default function buildD007(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const mCase = plastic(0xdfe5ea);
  const mBack = plastic(0xc5d0d8);
  const mCover = paint(0x2f8f83);
  const mButton = paint(0xd8432f);
  const mSteel = paint(0x8995a1);
  const mHammer = paint(0x34506e);
  const mLatch = paint(0xf08c1e);
  const mWhite = plastic(0xf7f7f2);
  const mWire = plastic(0xc94b3f);

  const frame = new THREE.Group();
  frame.name = 'frame';
  const coverG = new THREE.Group();
  coverG.name = 'frontCoverG';
  const innards = new THREE.Group();
  innards.name = 'innards';
  g.add(frame, coverG, innards);

  // ───────────── frame ─────────────
  frame.add(boxMesh(-1.15, 0.15, 0.178, 0.302, -0.25, 0.22, mBack, 'foot'));
  frame.add(boxMesh(-1.25, 0.25, 0.3, 2.18, -0.295, -0.22, mBack, 'caseBack'));
  frame.add(boxMesh(-1.17, 0.17, 0.3, 0.38, -0.22, 0.22, mCase, 'caseBottom'));
  frame.add(named(mesh(merge([boxGeo(-1.25, -1.17, 0.3, 2.1, -0.22, 0.22), boxGeo(0.17, 0.25, 0.3, 2.1, -0.22, 0.22)]), mCase), 'caseWalls'));
  frame.add(named(mesh(merge([boxGeo(-1.25, -0.84, 2.1, 2.18, -0.22, 0.22), boxGeo(-0.56, 0.25, 2.1, 2.18, -0.22, 0.22)]), mCase), 'caseTop'));
  {
    const w = named(mesh(lathe(tubeProfile(0.13, 0.25, 2.18, 2.2)), mSteel), 'springWasher');
    w.position.x = CX;
    frame.add(w);
  }
  frame.add(boxMesh(0.7, 0.8, 0.178, 1.27, -0.05, 0.05, mWhite, 'postLeft'));
  frame.add(boxMesh(1.58, 1.68, 0.178, 1.27, -0.05, 0.05, mWhite, 'postRight'));
  frame.add(cylMesh('x', 0.03, 0.62, 1.06, 1.3, 0, mSteel, 'electrodeLeft', 20));
  frame.add(named(mesh(cylGeo('x', 0.03, 1.06, 1.14, 1.3, 0, 20, 0), mSteel), 'gapTip'));
  frame.add(named(mesh(merge([cylGeo('x', 0.03, 1.34, 1.78, 1.3, 0, 20), cylGeo('x', 0, 1.26, 1.34, 1.3, 0, 20, 0.03)]), mSteel), 'electrodeRight'));
  frame.add(named(mesh(merge([cylGeo('x', 0.04, 0.15, 0.27, 0.42, 0, 16), cylGeo('x', 0.04, 0.15, 0.27, 0.905, 0, 16)]), mWhite), 'bushings'));
  frame.add(named(mesh(K.tubeGeo(K.WIRE_A, 0.014), mWire), 'wireA'));
  frame.add(named(mesh(K.tubeGeo(K.WIRE_B, 0.014), mWire), 'wireB'));

  coverG.add(boxMesh(-1.25, 0.25, 0.3, 2.18, 0.22, 0.28, mCover, 'frontCover'));

  // ───────────── innards(1·2단계, 고정) ─────────────
  innards.add(cylMesh('y', 0.2, 0.375, 0.46, CX, 0, mSteel, 'anvil', 40));
  const crystal = named(mesh(cylGeo('y', 0.13, 0, 0.41, 0, 0, 32), plastic(0xa56be0)), 'crystal');
  crystal.position.set(CX, 0.46, 0);
  const strikeCap = named(mesh(cylGeo('y', 0.16, 0, 0.07, 0, 0, 32), plastic(0xc3ccd6)), 'strikeCap');
  strikeCap.position.set(CX, 0.87, 0);
  innards.add(crystal, strikeCap);
  innards.add(boxMesh(-0.46, 0.02, 1.28, 1.36, -0.22, 0.06, mSteel, 'latchGuide'));

  // ───────────── 단추 묶음 ─────────────
  const buttonOuter = new THREE.Group();
  buttonOuter.name = 'buttonOuter';
  buttonOuter.add(cylMesh('y', 0.12, 2.09, 2.71, CX, 0, mButton, 'buttonStem', 32));
  buttonOuter.add(cylMesh('y', 0.26, 2.7, 2.86, CX, 0, mButton, 'buttonCap', 40));
  const buttonInner = new THREE.Group();
  buttonInner.name = 'buttonInner';
  buttonInner.add(boxMesh(-1.1, -0.3, 2.03, 2.1, -0.16, 0.16, mButton, 'springSeat'));
  buttonInner.add(named(mesh(merge([boxGeo(-1.1, -1.02, 1.38, 2.04, -0.08, 0.08), boxGeo(-1.03, -0.84, 1.38, 1.45, -0.08, 0.08)]), paint(0xe8786a)), 'liftLeg'));
  buttonInner.add(boxMesh(-0.38, -0.3, 1.79, 2.04, -0.06, 0.06, paint(0x2fae5a), 'releaseLeg'));
  g.add(buttonOuter, buttonInner);

  // ───────────── 망치 · 걸쇠 ─────────────
  const hammer = new THREE.Group();
  hammer.name = 'hammer';
  hammer.add(named(mesh(merge([cylGeo('y', 0.12, 1.21, 1.46, CX, 0, 32), cylGeo('y', 0.2, 1.45, 1.52, CX, 0, 40)]), mHammer), 'hammerBody'));
  g.add(hammer);

  const latch = new THREE.Group();
  latch.name = 'latch';
  {
    const pts: V2[] = [[-0.56, 1.42], [-0.5, 1.36], [-0.05, 1.36], [-0.05, 1.44], [-0.29, 1.44], [-0.29, 1.56], [-0.41, 1.44], [-0.56, 1.44]];
    latch.add(named(mesh(extrude(shapeFrom(pts), 0.12, 0, 2), mLatch), 'latchBody'));
  }
  g.add(latch);

  // ───────────── 용수철 셋 ─────────────
  const strike: Spring = coilSpring('strikeSpring', 6, 0.13, 0.015, 0xe8c020);
  strike.group.rotation.z = -Math.PI / 2;
  const ret: Spring = coilSpring('returnSpring', 4, 0.19, 0.016, 0x2fae5a);
  ret.group.position.set(CX, 2.2, 0);
  ret.group.rotation.z = Math.PI / 2;
  const lsp: Spring = coilSpring('latchSpring', 5, 0.028, 0.01, 0x18a8d8);
  lsp.group.position.set(0.17, 1.4, 0);
  lsp.group.rotation.z = Math.PI;
  g.add(strike.group, ret.group, lsp.group);

  // ───────────── 불꽃 ─────────────
  const spark = new THREE.Group();
  spark.name = 'spark';
  spark.position.set(1.2, 1.3, 0.04);
  setMM(spark, { kind: 'flow' });
  const boltPts: [number, number][][] = [
    [[-0.06, 0], [-0.025, 0.03], [0.005, -0.02], [0.03, 0.018], [0.06, 0]],
    [[-0.06, 0], [-0.03, -0.025], [0, 0.028], [0.028, -0.012], [0.06, 0]],
    [[-0.06, 0], [-0.02, 0.012], [0.01, 0.034], [0.035, -0.022], [0.06, 0]]
  ];
  const boltMat = glow(0x1f6bff, 1.6);
  const bolts = boltPts.map((pp, i) => {
    const m = named(mesh(K.tubeGeo(pp.map(([x, y]) => [x, y, 0] as K.P3), 0.006, 6), boltMat), `bolt${i}`);
    m.castShadow = false;
    spark.add(m);
    return m;
  });
  const sparkGlow = named(
    new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff3a6, opacity: 0.8, transparent: true, depthWrite: false })),
    'sparkGlow'
  );
  sparkGlow.position.z = -0.12; // 번개보다 뒤에 두어 번개를 가리지 않게
  spark.add(sparkGlow);
  g.add(spark);

  // ───────────── 전류 점 ─────────────
  const path = K.pathLen(K.CHARGE_PATH);
  const NDOT = 18;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 10, 8), glow(0xffd23a, 1.5), NDOT);
  dots.name = 'chargeDots';
  dots.castShadow = false;
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  g.add(dots);

  // ───────────── 화살표 ─────────────
  const arrows: THREE.Group[] = [];
  const makeArrow = (name: string, color: number, len: number, rotZ: number): THREE.Group => {
    const grp = new THREE.Group();
    grp.name = name;
    const mat = glow(color, 0.9);
    mat.depthTest = false;
    mat.depthWrite = false;
    const m = mesh(K.arrowGeo(len), mat);
    m.castShadow = false;
    m.renderOrder = 8;
    grp.add(m);
    grp.rotation.z = rotZ;
    setMM(grp, { kind: 'arrow' });
    g.add(grp);
    arrows.push(grp);
    return grp;
  };
  const pressArrow = makeArrow('pressArrow', 0x7a4fd0, 0.3, Math.PI);
  const pressArrow2 = makeArrow('pressArrow2', 0x7a4fd0, 0.24, Math.PI);
  const returnArrow = makeArrow('returnArrow', 0x2fae5a, 0.3, 0);
  const releaseArrow = makeArrow('releaseArrow', 0x2fae5a, 0.22, -Math.PI / 2);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    x: number;
    y: number;
    z: number;
    cs: number; // y −= cs·s
    cd: number; // y −= cd·d
    target: string;
  }
  const TD = (stage: number, text: string, x: number, y: number, z: number, target: string, cs = 0, cd = 0): TagDef => ({ stage, text, x, y, z, cs, cd, target });
  const TAGS: TagDef[] = [
    TD(0, '누름 단추', 0.12, 2.8, 0.1, 'buttonCap', 1),
    TD(0, '되돌림 용수철', -1.25, 2.36, 0.1, 'returnSpringEnd'),
    TD(0, '불꽃 틈', 1.2, 1.02, 0.1, 'gapTip'),
    TD(0, '전선', 1.1, 1.98, 0.1, 'wireB'),
    TD(0, '절연 받침', 1.2, 0.62, 0.1, 'postRight'),
    TD(1, '누름 단추', 0.15, 2.8, 0.1, 'buttonCap', 1),
    TD(1, '되돌림 용수철', -1.25, 2.36, 0.1, 'returnSpringEnd'),
    TD(1, '때리는 용수철', 0.62, 2.05, 0.1, 'strikeSpringEnd', 0.5),
    TD(1, '망치', -1.5, 1.35, 0.1, 'hammerBody', 0, 1),
    TD(1, '걸쇠', 0.12, 1.62, 0.1, 'latchBody'),
    TD(1, '압전 결정', -1.52, 0.7, 0.1, 'crystal'),
    TD(1, '불꽃 틈', 1.2, 1.02, 0.1, 'gapTip'),
    TD(1, '전선', 1.15, 1.95, 0.1, 'wireB'),
    TD(2, '때리는 용수철', -0.02, 1.88, 0.05, 'strikeSpringEnd', 0.4),
    TD(2, '망치', -0.97, 1.22, 0.2, 'hammerBody', 0, 0.5),
    TD(2, '걸쇠', 0.1, 1.53, 0.1, 'latchBody'),
    TD(2, '걸쇠 용수철', -0.02, 1.19, 0.1, 'latchSpringEnd'),
    TD(2, '들어 올리는 다리', -1.08, 1.6, 0.15, 'liftLeg', 0.7),
    TD(2, '압전 결정', -1.04, 0.66, 0.1, 'crystal'),
    TD(2, '결정 뚜껑', -0.28, 0.74, 0.1, 'strikeCap')
  ];
  const TAG_SCALE = [0.7, 0.6, 0.5];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const tagWraps = TAGS.map((t) => {
    const w = new THREE.Group();
    w.name = `tagWrap_${t.stage}_${t.target}`;
    w.scale.set(TAG_SCALE[t.stage]!, TAG_SCALE[t.stage]!, 1);
    w.add(leaderTo(tag(t.text, v3(0, 0, 0)), t.target));
    w.position.set(t.x, t.y, t.z);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const cur = { p: 0, s: 0, e: 0, d: 0, r: 0 };
  const tmpM = new THREE.Matrix4();
  const tmpP: K.P3 = [0, 0, 0];
  const tmpV = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const tmpSc = new THREE.Vector3();

  // ───────────── 조작: 단추를 누른 깊이(%) ─────────────
  // 같은 부품·같은 식(s·d·r·e)을 쓰되 s 를 학생이 정한다. 망치는 걸쇠가 풀리는 순간(s ≥ 0.30)에 한 번 떨어지고,
  // 다시 걸리려면 손을 완전히 떼어야 한다(s = 0). 불꽃은 망치가 결정을 때린 그 순간부터 0.28초만.
  const CTL0 = { press: 0 };
  const ctl = { press: CTL0.press };
  let manual = false;
  let fired = false; // 걸쇠가 풀려 망치가 내려간 뒤(아직 완전히 떼지 않음)
  let tf = -10; // 걸쇠가 풀린 시각
  let pending = false; // 때리는 순간(tf + 0.1)을 아직 판정하지 않음
  let hitT = -1; // 망치가 결정을 때린 시각(때리지 못했으면 −1). 불꽃·전류 점·결정 눌림의 기준
  let dir = 0; // 마지막으로 누른(+1) 또는 뗀(−1) 방향
  let lifted = false; // 풀린 뒤에 단추를 한 번이라도 올렸는가
  let lastSpeed = 1;

  const stepManual = (s: number): void => {
    if (!fired) {
      if (s >= K.S_FIRE - 1e-9) {
        fired = true;
        // 재생이 멈춰 있으면 시간이 흐르지 않으므로 망치가 이미 결정 위에 닿은 자세로 둔다
        tf = lastSpeed > 0 ? tm : tm - 0.1;
        pending = true;
        hitT = -1;
        lifted = false;
      }
    } else if (s <= 1e-9) fired = false;
    if (fired && pending && tm >= tf + 0.1 - 1e-9) {
      pending = false;
      if (s >= 0.27 - 1e-9) hitT = tf + 0.1;
    }
  };

  const apply = (): void => {
    let p = 0;
    let s: number;
    let d: number;
    let e: number;
    let r: number;
    let sparkU: number; // 때린 뒤 흐른 시간(때리지 않았으면 음수)
    if (manual) {
      s = (ctl.press / 100) * K.S_MAX;
      stepManual(s);
      if (!fired) {
        d = Math.min(s, 0.01);
        e = 0;
      } else {
        const u = Math.max(0, tm - tf);
        e = hitT >= 0 ? K.eOf(tm - hitT + K.TH) : 0; // eOf(p) 는 p − TH 가 0 ~ 0.16 일 때만 눌림
        const dF = u < 0.1 ? 0.01 + 0.26 * (u / 0.1) * (u / 0.1) : 0.27 + e;
        // 용수철이 다 눌린 길이(0.21)보다 더 눌리지 않게(한 번에 끝까지 누를 때): d ≥ s − 0.29
        d = Math.min(Math.max(dF, s - 0.29), s);
      }
      r = Math.max(Math.max(0, s - 0.24), fired ? K.rBackOfD(d) : 0);
      sparkU = hitT >= 0 ? tm - hitT : -1;
    } else {
      p = K.mod(tm, K.T);
      s = K.sOf(p);
      d = K.dOf(p, s);
      e = K.eOf(p);
      r = K.rOf(p, s, d);
      sparkU = p - K.TH;
    }
    cur.p = p;
    cur.s = s;
    cur.e = e;
    cur.d = d;
    cur.r = r;

    buttonOuter.position.y = -s;
    buttonInner.position.y = -s;
    hammer.position.y = -d;
    latch.position.x = r;
    crystal.scale.y = (0.41 - e) / 0.41;
    strikeCap.position.y = 0.87 - e;

    strike.group.position.set(CX, 2.03 - s, 0);
    strike.set(2.03 - s - (1.52 - d));
    ret.set(0.5 - s);
    lsp.set(0.22 - r);

    // 불꽃
    const u = sparkU;
    const sparkOn = u >= 0 && u <= 0.28;
    spark.visible = sparkOn;
    if (sparkOn) {
      const k = Math.floor(u / 0.04) % 3;
      for (let i = 0; i < 3; i++) bolts[i]!.visible = i === k;
      sparkGlow.scale.setScalar(1.2 - 2.5 * u);
    }

    // 전류 점
    const dotsOn = u >= 0 && u <= 0.4;
    dots.visible = dotsOn;
    if (dotsOn) {
      const sz = K.S(u / 0.04) * (1 - K.S((u - 0.3) / 0.1));
      const sc = Math.max(1e-4, sz);
      tmpSc.set(sc, sc, sc);
      for (let i = 0; i < NDOT; i++) {
        K.pathAt(path, K.mod((i * path.L) / NDOT + 2.0 * u, path.L), tmpP);
        tmpV.set(tmpP[0], tmpP[1], tmpP[2] + 0.02);
        tmpM.compose(tmpV, tmpQ.identity(), tmpSc);
        dots.setMatrixAt(i, tmpM);
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    // 화살표
    const pressing = manual ? dir > 0 && s > 0.001 : p >= 0.6 && p < 4.6;
    const returning = manual ? dir < 0 && s > 0.001 : p >= 4.6 && p < 5.6;
    pressArrow.visible = stage <= 1 && pressing;
    pressArrow.position.set(CX, 2.86 - s, 0.27);
    pressArrow2.visible = stage === 2 && pressing;
    pressArrow2.position.set(-0.95, 2.06 - s, 0.18);
    returnArrow.visible = stage <= 1 && returning;
    returnArrow.position.set(CX, 2.7 - s, 0.27);
    releaseArrow.visible = stage === 2 && s - 0.24 > 0 && (manual ? dir > 0 : p < 4.6);
    releaseArrow.position.set(-0.3, 1.79 - s, 0.1);

    // 움직이는 부품을 따라가는 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const t = TAGS[i]!;
      if (t.cs !== 0 || t.cd !== 0) tagWraps[i]!.position.y = t.y - t.cs * s - t.cd * d;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    coverG.visible = stage === 0;
    const inside = stage !== 0;
    innards.visible = inside;
    buttonInner.visible = inside;
    hammer.visible = inside;
    latch.visible = inside;
    strike.group.visible = inside;
    lsp.group.visible = inside;
    for (let k = 0; k < TAGS.length; k++) tagWraps[k]!.visible = TAGS[k]!.stage === stage;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const { p, s, d, r } = cur;
    const out: MovementNote[] = [];
    const hitNow = hitT >= 0 && tm - hitT >= 0 && tm - hitT <= 0.28;
    const nowManual = (): string => {
      if (!fired) return s < 0.001 ? '처음 자세' : '단추를 누르는 중(망치는 걸쇠에 걸림)';
      if (tm - tf < 0.1) return '걸쇠가 풀려 망치가 튀어 나감';
      if (hitNow) return '결정을 때려 불꽃이 튐';
      if (s < 0.001) return '처음 자세';
      if (dir < 0) return '손을 떼어 되돌아가는 중';
      if (lifted) return '다시 누르는 중(걸쇠가 안 걸려 있어 딸깍하지 않음)';
      return '누른 채 머묾(새 불꽃은 없음)';
    };
    const now = manual
      ? nowManual()
      : p < 1
        ? '처음 자세'
        : p < K.TR
          ? '단추를 누르는 중(망치는 걸쇠에 걸림)'
          : p < K.TH
            ? '걸쇠가 풀려 망치가 튀어 나감'
            : p < K.TH + 0.28
              ? '결정을 때려 불꽃이 튐'
              : p < 4.6
                ? '누른 채 머묾(새 불꽃은 없음)'
                : p < 5.6
                  ? '손을 떼어 되돌아가는 중'
                  : '처음 자세';
    out.push({ label: '지금', value: now });
    const holding = manual ? !fired && s >= 0.001 : p >= 1 && p < K.TR;
    out.push({ label: '걸쇠', value: holding ? '망치를 붙잡음' : r >= 0.06 ? '빠짐' : '기다림' });
    const pct = Math.max(0, Math.min(100, Math.round(((s - d) / 0.29) * 100)));
    out.push({ label: '때리는 용수철', value: `${pct}% 눌림` });
    out.push({ label: '높은 전압', value: manual ? (hitNow ? '생김' : '없음') : p >= K.TH && p < K.TH + 0.28 ? '생김' : '없음' });
    if (manual) out.push({ label: '누른 깊이', value: `${Math.round(ctl.press)}%(걸쇠가 풀리는 깊이는 약 94%)` });
    out.push({
      label: '원리',
      value:
        stage === 2
          ? '걸쇠가 망치를 붙잡는 동안 눌린 용수철에 에너지가 저장돼요. 걸쇠가 풀리면 용수철이 빠르게 펴지며 망치를 밀어요'
          : '망치가 압전 결정을 세게 누르면 순간적으로 높은 전압이 생겨요. 이 전기가 좁은 틈을 건너며 불꽃이 돼요'
    });
    out.push({ label: '메모', value: '아주 작은 장치를 크게 그렸어요. 결정이 눌리는 양은 크게 과장했고, 때리는 순간과 불꽃은 훨씬 길게 보여 줘요' });
    out.push({ label: '메모', value: '걸쇠와 다리는 단순하게 바꿨어요. 실제 점화기의 결정은 작은 결정들이 모인 압전 세라믹인 것이 많아요' });
    out.push({ label: '메모', value: '이 모델에는 가스가 없어요. 실제 점화기를 뜯거나 전극을 만지지 마세요. 가스가 새면 점화기와 전기 스위치를 만지지 말고 밖으로 나가 어른에게 알려요' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '단추를 끝까지 누르면 딸깍! 하고 오른쪽 틈에서 불꽃이 한 번 튀어요.', view: { pos: [0.75, 1.95, 4.75], target: [0.34, 1.5, 0] } },
      { id: 'inside', label: '속 보기', hint: '걸쇠가 풀리는 순간을 보세요. 망치가 결정을 때릴 때만 불꽃이 튀어요.', view: { pos: [0.34, 1.75, 4.55], target: [0.34, 1.5, 0] } },
      { id: 'strike', label: '망치와 걸쇠', hint: '단추는 천천히 내려가지만 망치는 순식간에 내려가요. 주황 걸쇠를 무엇이 미는지 보세요.', view: { pos: [-0.5, 1.5, 2.7], target: [-0.5, 1.3, 0] } }
    ],
    setStage,
    controls: [{ id: 'press', label: '누름 깊이', min: 0, max: 100, step: 1, value: CTL0.press, unit: '%' }],
    presets: [
      { label: '뗌', values: { press: 0 } },
      { label: '반쯤', values: { press: 50 } },
      { label: '풀리기 직전', values: { press: 93 } },
      { label: '끝까지(딸깍)', values: { press: 100 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'press') return;
      const v = Math.max(0, Math.min(100, value));
      if (!manual) {
        // 자동 움직임에서 넘어오는 순간: 지금의 망치 자리(걸쇠 아래에 내려가 있나)를 이어받는다
        const p0 = K.mod(tm, K.T);
        const s0 = K.sOf(p0);
        fired = K.dOf(p0, s0) > 0.011;
        tf = tm - 10;
        pending = false;
        hitT = -1;
        lifted = false;
        dir = 0;
        ctl.press = (s0 / K.S_MAX) * 100;
        manual = true;
      }
      if (v > ctl.press) dir = 1;
      else if (v < ctl.press) {
        dir = -1;
        if (fired) lifted = true;
      }
      ctl.press = v;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      // 지금 자세와 같은 자동 움직임의 시각으로 이어 붙인다(튀지 않게)
      const s = (ctl.press / 100) * K.S_MAX;
      let p: number;
      if (!fired) p = s < 1e-9 ? 0 : 1 + 2.2 * K.sInv(s / K.S_MAX);
      else if (s >= K.S_MAX - 1e-9) p = 3.5;
      else p = K.T_UP + K.sInv(1 - s / K.S_MAX);
      if (fired && s >= K.S_FIRE - 1e-9 && tm - tf >= 0 && tm - tf < 0.5) p = K.TR + (tm - tf); // 망치가 떨어지는 중이면 그대로 이어서
      manual = false;
      fired = false;
      ctl.press = CTL0.press;
      tm = Math.floor(tm / K.T) * K.T + p;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.75, 1.95, 4.75], target: [0.34, 1.5, 0] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const sp = o as THREE.Sprite;
        if (sp.isSprite === true) sp.material.map?.dispose();
      });
    }
  };
}
