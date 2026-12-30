// 183 관절 각도 읽는 구멍 원판 — 로봇 팔의 밑동 관절(세운 축). 설계표 183.md · 식 kit/k183.ts. 소리 없음.
// 받침 속 모터 → 세운 축 → 구멍 원판 · 회전대 · 팔이 한 몸으로 돈다. 원판 가장자리를 두 갈래 센서 머리가 물고 있다
// (위 갈래 = 전구, 아래 갈래 = 센서). 덮개의 앞쪽은 잘라 냈다. 좌표: 각 α 의 점 = (r·cos α, y, −r·sin α) — rotation.y = α 와 같다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, rubber, steel, copper, chrome } from '../../models/materials';
import { annularSector, circlePath, circlePts, extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k183';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const COL_A = 0xff7a1a;
const COL_B = 0x2f9bff;

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** 모양을 눕혀 y0~y1 두께의 판으로 (모양의 x = 세계 x, y = 세계 −z) */
function flat(shape: THREE.Shape, y0: number, y1: number, c = 0.006, segs = 48): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, segs);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
/** 고리 부채꼴(각은 도) */
const sector = (r0: number, r1: number, a0: number, a1: number, y0: number, y1: number, c = 0.006, segs = 48): THREE.BufferGeometry =>
  flat(annularSector(r0, r1, a0 * DEG, a1 * DEG), y0, y1, c, segs);
/** 작은 여섯 모 볼트 머리(축 y, 가운데 정렬) */
const bolt = (af: number, h: number): THREE.BufferGeometry => lathe(rodProfile(af / Math.sqrt(3), -h / 2, h / 2, 0, af * 0.08), 6);
/** 고리(구멍 뚫린 원판) */
function ring(r0: number, r1: number, y0: number, y1: number): THREE.BufferGeometry {
  return lathe(tubeProfile(r0, r1, y0, y1, 0.006), 64);
}
/** x-y 평면 모양을 z0~z1 두께의 판으로 */
function slab(shape: THREE.Shape, z0: number, z1: number, c = 0.012): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, 24);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
/** 축이 z 인 모따기 원판 */
function discZ(cx: number, cy: number, r: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, z0, z1, 0.008, 0.008), 32);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, 0);
  return g;
}

interface TagDef {
  st: number;
  text: string;
  k: number;
  pos: [number, number, number];
  tip: THREE.Object3D;
  still?: boolean;
}

export default function buildD183(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(2.76, 2.2);
  stand.position.set(0.3, 0, 0.08);
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matShell = paint(0xd3dae2, { roughness: 0.38, metalness: 0.15 });
  const matCut = paint(0xf2c79b, { roughness: 0.6, metalness: 0 });
  const matArm = paint(0xf2b824, { roughness: 0.35, metalness: 0.15 });
  const matJoint = paint(0x39424e, { roughness: 0.4, metalness: 0.45 });
  const matDisc = paint(0x2b3442, { roughness: 0.34, metalness: 0.55 });
  const matHead = paint(0x2f3640, { roughness: 0.5, metalness: 0.1 });
  const matShaft = steel();
  const matBolt = chrome();
  const matIron = darkSteel();
  const matCoil = copper();
  const matCable = rubber();

  // ───────────── 받침 기둥: 바닥 테 · 앞이 트인 통 · 윗판 ─────────────
  const flange = named(mesh(lathe([[0, 0.18], [0.9, 0.18], [0.92, 0.2], [0.92, 0.235], [0.89, 0.262], [0.0, 0.262]], 64), matShell), 'flange');
  const shellWall = named(mesh(sector(0.72, 0.8, -15, 225, 0.26, 0.662), matShell), 'shellWall');
  const shellCut = named(mesh(merge([sector(0.721, 0.799, 225, 226.4, 0.262, 0.66, 0), sector(0.721, 0.799, 343.6, 345, 0.262, 0.66, 0)]), matCut), 'shellCut');
  // 윗판: 베어링 자리(가운데 고리)는 온전히, 바깥은 앞쪽(245°~330°)을 잘라 모터가 보인다
  const deck = named(mesh(merge([ring(0.1, 0.24, 0.66, 0.72), sector(0.238, 0.8, -30, 245, 0.661, 0.719)]), matShell), 'deck');
  const deckCut = named(mesh(merge([sector(0.241, 0.799, 245, 245.8, 0.662, 0.718, 0), sector(0.241, 0.799, 329.2, 330, 0.662, 0.718, 0)]), matCut), 'deckCut');
  g.add(flange, shellWall, shellCut, deck, deckCut);
  {
    const bolts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * 45 + 20) * DEG;
      const h = bolt(0.058, 0.035);
      h.translate(0.856 * Math.cos(a), 0.278, -0.856 * Math.sin(a));
      bolts.push(h);
    }
    g.add(named(mesh(merge(bolts), matBolt), 'baseBolts'));
  }

  // ───────────── 모터(받침 속): 고정자 고리 · 쇠 이 9개 · 구리 감김 / 회전자 ─────────────
  // 고정자: 쇠 이를 받치는 낮은 고리(온전함) + 뒤쪽만 높은 벽 — 앞쪽에서 감긴 구리가 보인다
  const stator = named(mesh(merge([ring(0.37, 0.45, 0.261, 0.406), sector(0.39, 0.449, -5, 215, 0.4, 0.6)]), matIron), 'statorRing');
  g.add(stator);
  {
    const teeth: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const t = flat(roundedRect(0.238, -0.028, 0.41, 0.028, 0.006), 0.4, 0.52, 0.004, 4);
      t.rotateY((i * 40 + 10) * DEG);
      teeth.push(t);
    }
    g.add(named(mesh(merge(teeth), matIron), 'statorTeeth'));
    const coilGeo = new THREE.TorusGeometry(0.066, 0.0105, 6, 24);
    coilGeo.rotateY(Math.PI / 2); // 감김의 축 = +x(반지름 방향)
    const rings: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i * 40 + 10) * DEG;
      for (let j = 0; j < 5; j++) rings.push(coilGeo.clone().translate(0.268 + j * 0.021, 0.46, 0).rotateY(a));
    }
    coilGeo.dispose();
    g.add(named(mesh(merge(rings), matCoil), 'coils'));
  }

  // ───────────── 축 · 회전자 · 베어링 ─────────────
  const spinG = named(new THREE.Group(), 'spinG'); // 축과 한 몸인 것 모두(rotation.y = θ)
  setMM(spinG, { kind: 'wheel', axis: 'y' });
  g.add(spinG);
  spinG.add(named(mesh(lathe(rodProfile(0.085, 0.262, 1.16, 0.01, 0.01), 40), matShaft), 'shaft'));
  spinG.add(named(mesh(lathe(rodProfile(0.19, 0.36, 0.56, 0.012, 0.012), 48), matJoint), 'rotor'));
  {
    const n: THREE.BufferGeometry[] = [];
    const s: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 12; i++) (i % 2 === 0 ? n : s).push(sector(0.188, 0.218, i * 30 + 2, i * 30 + 28, 0.385, 0.535, 0.004, 8));
    spinG.add(named(mesh(merge(n), paint(0xc23b32)), 'magnetN'), named(mesh(merge(s), paint(0x2a62b8)), 'magnetS'));
  }
  // 위 베어링: 안 고리(축과 함께) · 구슬 · 바깥 고리
  g.add(named(mesh(ring(0.174, 0.215, 0.718, 0.782), matIron), 'bearingOuter'));
  spinG.add(named(mesh(ring(0.084, 0.118, 0.719, 0.782), matShaft), 'bearingInner'));
  const balls = named(
    mesh(merge(Array.from({ length: 9 }, (_, i) => new THREE.SphereGeometry(0.029, 16, 12).translate(0.146 * Math.cos(i * 40 * DEG), 0.75, -0.146 * Math.sin(i * 40 * DEG)))), matBolt),
    'balls'
  );
  g.add(balls);

  // ───────────── 구멍 원판(구멍 24개) · 허브 · 나사 ─────────────
  {
    const s = shapeFrom(circlePts(0.645, 144));
    s.holes.push(circlePath(0, 0, 0.086));
    for (let i = 0; i < K.SLOTS; i++) {
      const a = i * K.PITCH * DEG;
      const h = K.HALF_SLOT * DEG;
      const p = new THREE.Path();
      p.absarc(0, 0, 0.592, a - h, a + h, false);
      p.absarc(0, 0, 0.488, a + h, a - h, true);
      p.closePath();
      s.holes.push(p);
    }
    spinG.add(named(mesh(flat(s, 0.96, 0.986, 0, 8), matDisc), 'codeDisc'));
  }
  spinG.add(named(mesh(merge([ring(0.084, 0.15, 0.925, 0.961), ring(0.084, 0.165, 0.985, 1.022)]), matShaft), 'discHub'));
  {
    const sc: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * 90 + 45) * DEG;
      const h = bolt(0.036, 0.022);
      h.translate(0.128 * Math.cos(a), 1.032, -0.128 * Math.sin(a));
      sc.push(h);
    }
    spinG.add(named(mesh(merge(sc), matIron), 'hubScrews'));
  }

  // ───────────── 회전대 · 팔(집게) ─────────────
  spinG.add(named(mesh(lathe([[0, 1.155], [0.19, 1.155], [0.2, 1.17], [0.2, 1.215], [0.265, 1.23], [0.275, 1.305], [0.255, 1.33], [0, 1.33]], 48), matJoint), 'turret'));
  {
    const cheek = shapeFrom([[-0.17, 1.32], [0.17, 1.32], [0.11, 1.5], [0.06, 1.58], [-0.06, 1.58], [-0.11, 1.5]]);
    spinG.add(named(mesh(merge([slab(cheek, 0.092, 0.145), slab(cheek, -0.145, -0.092)]), matArm), 'cheeks'));
  }
  const P1: V2 = [0, 1.49];
  const P2: V2 = [0.54, 2.04];
  const P3: V2 = [1.2, 1.86];
  const upperArm = named(mesh(slab(stadiumShape(P1[0], P1[1], P2[0], P2[1], 0.115), -0.09, 0.09, 0.03), matArm), 'upperArm');
  const foreArm = named(mesh(merge([slab(stadiumShape(P2[0], P2[1], P3[0], P3[1], 0.082), 0.092, 0.17, 0.022), slab(stadiumShape(P2[0], P2[1], P3[0], P3[1], 0.082), -0.17, -0.092, 0.022)]), matArm), 'foreArm');
  spinG.add(upperArm, foreArm);
  spinG.add(
    named(
      mesh(
        merge([
          discZ(P1[0], P1[1], 0.075, -0.17, 0.17),
          discZ(P2[0], P2[1], 0.1, -0.19, 0.19),
          discZ(P3[0], P3[1], 0.075, -0.19, 0.19)
        ]),
        matJoint
      ),
      'armJoints'
    )
  );
  {
    const caps: THREE.BufferGeometry[] = [];
    for (const [p, z] of [[P1, 0.17], [P2, 0.19], [P3, 0.19]] as [V2, number][]) {
      caps.push(discZ(p[0], p[1], 0.032, z - 0.004, z + 0.022), discZ(p[0], p[1], 0.032, -z - 0.022, -z + 0.004));
    }
    spinG.add(named(mesh(merge(caps), matBolt), 'armPins'));
  }
  {
    // 손목 · 집게: 팔뚝 끝 핀에서 비스듬히 아래로
    const hand = new THREE.Group();
    hand.name = 'gripper';
    hand.position.set(P3[0], P3[1], 0);
    hand.rotation.z = -35 * DEG;
    const wrist = lathe(rodProfile(0.072, 0.04, 0.17, 0.012, 0.012), 32);
    wrist.rotateZ(-Math.PI / 2);
    const palm = slab(roundedRect(0.165, -0.105, 0.225, 0.105, 0.018), -0.06, 0.06, 0.01);
    mesh(merge([wrist, palm]), matJoint, hand).name = 'wrist';
    const finger = (s: number): THREE.BufferGeometry =>
      slab(shapeFrom([[0.22, s * 0.098], [0.36, s * 0.088], [0.38, s * 0.04], [0.345, s * 0.038], [0.33, s * 0.058], [0.22, s * 0.06]]), -0.035, 0.035, 0.006);
    mesh(merge([finger(1), finger(-1)]), matShaft, hand).name = 'fingers';
    spinG.add(hand);
  }

  // ───────────── 덮개 테(뒤쪽 반만 남김) ─────────────
  g.add(named(mesh(sector(0.73, 0.8, -12, 166, 0.718, 1.2), matShell), 'coverWall'));
  g.add(named(mesh(sector(0.665, 0.8, -12, 166, 1.198, 1.245), matShell), 'coverRim'));
  g.add(named(mesh(merge([sector(0.731, 0.799, -13.4, -12, 0.721, 1.197, 0), sector(0.731, 0.799, 166, 167.4, 0.721, 1.197, 0)]), matCut), 'coverCut'));

  // ───────────── 센서 머리: 원판 가장자리를 무는 두 갈래(A·B) ─────────────
  const AL = [K.ALPHA_A, K.ALPHA_B];
  const COL = [COL_A, COL_B];
  // 갈래마다 등받이를 따로 두어 두 빛이 서로 가리지 않는다. 밑동만 하나로 잇는다
  g.add(named(mesh(sector(0.705, 0.797, 192, 236, 0.718, 0.795), matHead), 'headBase'));
  const beamsG = named(new THREE.Group(), 'beams');
  g.add(beamsG);
  const beamBot: THREE.Mesh[] = [];
  const diodeMat: THREE.MeshStandardMaterial[] = [];
  const RS = 0.54;
  AL.forEach((al, k) => {
    const c = Math.cos(al * DEG);
    const s = Math.sin(al * DEG);
    const finger = (y0: number, y1: number): THREE.BufferGeometry => {
      const f = flat(roundedRect(0.462, -0.036, 0.74, 0.036, 0.014), y0, y1, 0.008, 8);
      f.rotateY(al * DEG);
      return f;
    };
    const back = flat(roundedRect(0.715, -0.034, 0.778, 0.034, 0.012), 0.79, 1.18, 0.008, 8);
    back.rotateY(al * DEG);
    g.add(named(mesh(merge([finger(1.112, 1.172), finger(0.8, 0.86), back]), matHead), `fork${k}`));
    // 전구: 위 갈래 밑에 박힌 둥근 알 — 늘 켜져 있다
    const bulb = named(mesh(lathe([[0, 1.066], [0.014, 1.069], [0.026, 1.082], [0.029, 1.098], [0.029, 1.116], [0, 1.116]], 24), glow(COL[k]!, 1.1)), `bulb${k}`);
    bulb.position.set(RS * c, 0, -RS * s);
    g.add(bulb);
    // 센서: 아래 갈래 위의 알 — 빛이 닿으면 켜진다
    const dm = glow(COL[k]!, 0);
    diodeMat.push(dm);
    const diode = named(mesh(lathe([[0, 0.856], [0.033, 0.856], [0.033, 0.868], [0.024, 0.878], [0, 0.878]], 24), dm), `diode${k}`);
    diode.position.set(RS * c, 0, -RS * s);
    g.add(diode);
    const beamMat = glow(COL[k]!, 1.3);
    const up = named(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.079, 12), beamMat), `beamTop${k}`);
    up.position.set(RS * c, 1.0265, -RS * s);
    const dn = named(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.083, 12), beamMat), `beamBot${k}`);
    dn.position.set(RS * c, 0.919, -RS * s);
    for (const b of [up, dn]) {
      b.castShadow = false;
      b.receiveShadow = false;
      setMM(b, { kind: 'flow' });
    }
    beamsG.add(up, dn);
    beamBot.push(dn);
  });

  // ───────────── 센 수를 보이는 상자 + 전선 ─────────────
  const BX = 1.25;
  const BZ = 0.62;
  g.add(named(mesh(slab(roundedRect(BX - 0.32, 0.18, BX + 0.32, 0.56, 0.06), BZ - 0.11, BZ + 0.11, 0.02), matJoint), 'counterBox'));
  g.add(named(mesh(slab(roundedRect(BX - 0.27, 0.23, BX + 0.27, 0.49, 0.025), BZ + 0.108, BZ + 0.118, 0.002), paint(0x0d1612, { roughness: 0.25 })), 'counterScreen'));
  const segOn = glow(0x7dffb0, 1.0);
  const SEG: [number, number, boolean][] = [
    [0, 0.084, true], [0.042, 0.042, false], [0.042, -0.042, false], [0, -0.084, true], [-0.042, -0.042, false], [-0.042, 0.042, false], [0, 0, true]
  ];
  const DIGITS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const segGeoH = extrude(roundedRect(-0.033, -0.008, 0.033, 0.008, 0.007), 0.008, 0, 6);
  const segGeoV = extrude(roundedRect(-0.008, -0.033, 0.008, 0.033, 0.007), 0.008, 0, 6);
  const digitsG = named(new THREE.Group(), 'digits');
  g.add(digitsG);
  const digitAt = (x: number): THREE.Mesh[] =>
    SEG.map(([dx, dy, hor]) => {
      const m = new THREE.Mesh(hor ? segGeoH : segGeoV, segOn);
      m.position.set(x + dx, 0.36 + dy, BZ + 0.121);
      digitsG.add(m);
      return m;
    });
  const tens = digitAt(BX + 0.04);
  const ones = digitAt(BX + 0.17);
  const minus = new THREE.Mesh(segGeoH, segOn);
  minus.position.set(BX - 0.11, 0.36, BZ + 0.121);
  digitsG.add(minus);
  const setDigit = (segs: THREE.Mesh[], d: number | null): void => {
    const on = d === null ? '' : DIGITS[d]!;
    segs.forEach((m, i) => (m.visible = on.includes('abcdefg'[i]!)));
  };
  const lampMats = [glow(COL_A, 0.05), glow(COL_B, 0.05)];
  [BX - 0.16, BX + 0.16].forEach((x, k) => {
    g.add(named(mesh(ring(0.038, 0.056, 0.556, 0.575).translate(x, 0, BZ), matBolt), `lampRing${k}`));
    g.add(named(mesh(lathe([[0, 0.556], [0.039, 0.556], [0.037, 0.585], [0.022, 0.604], [0, 0.61]], 24).translate(x, 0, BZ), lampMats[k]!), `lamp${k}`));
  });
  {
    const path = new THREE.CatmullRomCurve3([v3(-0.69, 0.77, 0.32), v3(-0.86, 0.73, 0.42), v3(-0.99, 0.36, 0.55), v3(-0.92, 0.205, 0.76), v3(-0.45, 0.2, 1.04), v3(0.15, 0.2, 1.08), v3(0.58, 0.22, 0.94), v3(0.8, 0.29, 0.69), v3(0.95, 0.3, 0.63)]);
    g.add(named(mesh(new THREE.TubeGeometry(path, 96, 0.018, 10, false), matCable), 'cable'));
  }

  // ───────────── 도는 방향 화살표(원판 앞 바깥) ─────────────
  const dirG = named(new THREE.Group(), 'dirArrow');
  const heads: THREE.Mesh[] = [];
  {
    const m = glow(0x12935c, 0.8);
    const R = 0.4;
    const a0 = 252;
    const a1 = 338;
    const AY = 1.2; // 원판 위, 회전대 둘레
    const arc = new THREE.TorusGeometry(R, 0.014, 10, 48, (a1 - a0) * DEG);
    arc.rotateZ(a0 * DEG);
    arc.rotateX(-Math.PI / 2);
    arc.translate(0, AY, 0);
    dirG.add(mesh(arc, m));
    for (const [a, sgn] of [[a1, 1], [a0, -1]] as const) {
      const cone = new THREE.ConeGeometry(0.042, 0.1, 20);
      const t = v3(-Math.sin(a * DEG) * sgn, 0, -Math.cos(a * DEG) * sgn);
      cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), t));
      cone.translate(R * Math.cos(a * DEG) + t.x * 0.045, AY, -R * Math.sin(a * DEG) + t.z * 0.045);
      const h = mesh(cone, m);
      dirG.add(h);
      heads.push(h);
    }
    dirG.traverse((o) => {
      o.castShadow = false;
      o.userData.noAO = true;
    });
    setMM(dirG, { kind: 'arrow' });
  }
  const dirHolder = named(new THREE.Group(), 'dirHolder'); // 보였다 숨었다 해도 맨 위 부품 차례가 같게
  dirHolder.add(dirG);
  g.add(dirHolder);

  // ───────────── 지시선 끝 ─────────────
  const onDisc = (al: number, r: number, y: number, name: string): THREE.Mesh => tip(name, g, r * Math.cos(al * DEG), y, -r * Math.sin(al * DEG));
  const tArm = tip('tipArm', spinG, 0.3, 1.8, 0.095);
  const tDisc = onDisc(285, 0.4, 0.987, 'tipDisc');
  const tBulb = onDisc(K.ALPHA_A, 0.62, 1.174, 'tipBulb');
  const tSensor = onDisc(K.ALPHA_B, 0.63, 0.83, 'tipSensor');
  const tBeam = onDisc(K.ALPHA_B, RS + 0.012, 1.03, 'tipBeam');
  const tCount = tip('tipCount', g, BX + 0.24, 0.45, BZ + 0.12);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '관절 팔', k: 0.62, pos: [-0.75, 2.15, 0.1], tip: tArm },
    { st: 0, text: '구멍 원판', k: 0.6, pos: [1.3, 1.2, 0.95], tip: tDisc, still: true },
    { st: 0, text: '빛', k: 0.6, pos: [-1.15, 1.5, 0.45], tip: tBeam },
    { st: 0, text: '센 수', k: 0.56, pos: [1.55, 0.85, 0.7], tip: tCount },
    { st: 1, text: '구멍 원판', k: 0.52, pos: [0.55, 1.0, 1.05], tip: tDisc, still: true },
    { st: 1, text: '빛', k: 0.56, pos: [-1.0, 1.4, 0.4], tip: tBeam },
    { st: 1, text: '관절 팔', k: 0.56, pos: [-0.8, 1.8, -0.1], tip: tArm },
    { st: 1, text: '센 수', k: 0.56, pos: [1.5, 0.82, 0.7], tip: tCount },
    { st: 2, text: '전구', k: 0.34, pos: [-0.75, 1.45, 0.1], tip: tBulb },
    { st: 2, text: '센서', k: 0.34, pos: [-1.0, 0.9, 0.62], tip: tSensor },
    { st: 2, text: '구멍 원판', k: 0.34, pos: [0.02, 1.22, 0.82], tip: tDisc, still: true }
  ];
  const wraps = TAGS.map((def) => {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.st}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    if (def.still === true) t.userData.leaderStill = true;
    w.add(leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(...def.pos);
    g.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let target = 0; // 조작 목표 각
  let th = 0; // 지금 각
  let rate = 0; // 도/초
  let blend = 1; // 「자동」으로 돌아갈 때 0→1
  let blendFrom = 0;
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  const apply = (): void => {
    const p = K.state183(th, rate);
    spinG.rotation.y = th * DEG;
    // 구슬은 축의 절반보다 느리게 함께 돈다
    balls.rotation.y = th * 0.4 * DEG;
    [p.onA, p.onB].forEach((on, k) => {
      beamBot[k]!.visible = on;
      diodeMat[k]!.emissiveIntensity = on ? 1.4 : 0.02;
      diodeMat[k]!.color.set(on ? COL[k]! : 0x555b66);
      lampMats[k]!.emissiveIntensity = on ? 1.4 : 0.03;
      lampMats[k]!.color.set(on ? COL[k]! : 0x6a7078);
    });
    const n = Math.abs(p.count);
    setDigit(tens, n >= 10 ? Math.floor(n / 10) : null);
    setDigit(ones, n % 10);
    minus.visible = p.count < 0;
    minus.position.x = n >= 10 ? BX - 0.07 : BX + 0.06;
    dirG.visible = p.dir !== '멈춤';
    heads[0]!.visible = p.dir === '반시계';
    heads[1]!.visible = p.dir === '시계';
    wraps.forEach((w, i) => (w.visible = TAGS[i]!.st === stage));
  };

  /** 정지 중에는 update 가 오지 않으므로 조작 목표로 바로 간다 */
  const settle = (): void => {
    if (!stopped()) return;
    if (manual && (th !== target || rate !== 0)) {
      th = target;
      rate = 0;
      apply();
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const p = K.state183(th, rate);
    const principle = [
      '팔이 돌면 구멍이 빛 아래를 지나가요.',
      '구멍을 지날 때마다 빛이 켜져 각도를 세어요.',
      '두 빛 중 먼저 켜지는 쪽으로 방향을 알아요.'
    ];
    return [
      { label: '관절 각', value: `${(Math.abs(p.th) < 0.05 ? 0 : p.th).toFixed(1)}°` },
      { label: '센 수', value: `${p.count}` },
      { label: '빛 A', value: p.onA ? '켬' : '꺼짐' },
      { label: '빛 B', value: p.onB ? '켬' : '꺼짐' },
      { label: '방향', value: p.dir },
      { label: '원리', value: principle[stage]! },
      { label: '메모', value: '주황 빛이 A, 파란 빛이 B예요. 두 빛이 켜지고 꺼질 때마다 하나씩 세고, 하나는 3.75°예요. 되돌아가면 거꾸로 빼요.' },
      { label: '메모', value: '구멍을 24개로 줄여 그렸어요(실제는 수백 개 슬릿이에요).' },
      { label: '메모', value: '빛을 전구와 선 하나로 줄여 그렸어요.' },
      { label: '메모', value: '속이 보이게 덮개 앞쪽을 잘라 냈어요(살구색이 잘린 면). 받침 속 모터가 축을 돌려요. 실제 로봇은 사이에 감속기를 둬요.' }
    ];
  };

  const VIEW0 = { pos: [0.96, 2.4, 3.6] as [number, number, number], target: [0.28, 1.0, 0.18] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '팔이 돌면 구멍이 빛 아래를 지나가요.', view: VIEW0 },
      { id: 'disc', label: '구멍 원판', hint: '구멍을 지날 때마다 빛이 켜져 각도를 세어요.', view: { pos: [0.48, 3.27, 2.55], target: [0.22, 0.92, 0.2] } },
      { id: 'dir', label: '방향', hint: '두 빛 중 먼저 켜지는 쪽으로 방향을 알아요.', view: { pos: [-0.62, 1.74, 2.08], target: [-0.42, 0.99, 0.3] } }
    ],
    setStage,
    controls: [{ id: 'joint', label: '관절', min: -100, max: 100, step: 1, value: 0, unit: '%' }],
    presets: [
      { label: '반시계', values: { joint: 100 } },
      { label: '가운데', values: { joint: 0 } },
      { label: '시계', values: { joint: -100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'joint') return;
      manual = true;
      blend = 1;
      target = (K.TH_MAX * K.clamp(v, -100, 100)) / 100;
      if (stopped()) {
        th = target;
        rate = 0;
      }
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      if (stopped()) {
        th = K.thetaAuto(tm);
        rate = 0;
        blend = 1;
      } else {
        blend = 0;
        blendFrom = th;
      }
      apply();
    },
    isManual: () => manual,
    followPoint: () => {
      settle();
      return null;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      const ad = Math.abs(d);
      const before = th;
      if (manual) {
        // 모터처럼 일정한 빠르기(30°/초)를 넘지 않게 따라간다 — 칸을 빠짐없이 센다
        const e = target - th;
        const max = 30 * ad;
        th += K.clamp(e, -max, max);
      } else {
        tm += d;
        if (blend < 1) {
          blend = Math.min(1, blend + ad / 1.5);
          const s = K.smooth(blend);
          th = blendFrom * (1 - s) + K.thetaAuto(tm) * s;
        } else th = K.thetaAuto(tm);
      }
      // 시각을 건너뛸 때(검사 그림)는 식의 빠르기를, 조금씩 갈 때는 실제 바뀐 양을 쓴다
      if (ad > 0.25 && !manual) rate = (K.thetaAuto(tm + 0.01) - K.thetaAuto(tm - 0.01)) / 0.02;
      else if (ad > 1e-5) rate = (th - before) / d;
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
