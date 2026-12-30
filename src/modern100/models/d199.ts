// 199 무게 쌓기 운동 기구 — 앉아서 긴 손잡이를 끌어내리는 케이블 기구(랫 풀다운). 설계표 199.md · 식 kit/k199.ts. 소리 없음.
// 줄 하나가 추 머리판 → 뒤 도르래 → 앞 도르래 → 손잡이로 이어져, 당긴 만큼 핀 위의 추판이 올라간다.
// 좌표: x 왼쪽 = 앉는 쪽, 오른쪽 = 추, y 높이, z 카메라 쪽(핀은 z 앞에서 꽂는다). 줄은 z = 0 평면.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { ropeAround } from '../../mm507/kit/rope';
import { collectWraps } from '../../mm507/kit/mm';
import { chrome, darkSteel, glow, paint, rubber, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k199';

const TAU = Math.PI * 2;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const HU = 0.24; // 추판 반폭(x)
const HV = 0.12; // 추판 반깊이(z)
const ROD_U = 0.17;
const ROD_HOLE = 0.03;
const STEM_R = 0.04;
const BORE = 0.045;
const CH = 0.018; // 핀 구멍 반지름
const CABLE_R = 0.012;
const GUIDE_TOP = 1.86; // 안내 봉 윗 가로판 바닥(다 당긴 머리판 고리 끝 1.69 위, 도르래 아래 끝 2.17 아래)

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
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
}

/** 위에서 본 윤곽(u = x, v = z)을 y0~y1 두께로 세운 판. 윤곽 y = −v */
function slab(shape: THREE.Shape, y0: number, y1: number, c = 0): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 20);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
const uv = (pts: V2[]): THREE.Shape => shapeFrom(pts.map(([u, v]) => [u, -v] as V2));
/** (u, v) 평면에서 원호 점(각은 +u 에서 +v 쪽) */
function arc(cu: number, cv: number, r: number, a0: number, a1: number, n = 16): V2[] {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cu + r * Math.cos(a), cv + r * Math.sin(a)]);
  }
  return out;
}

/**
 * 추판 윤곽. channel = 핀 구멍이 지나는 가운데 켜, cut = 왼쪽 앞 4분의 1(u<0, v>0)을 잘라 낸 모양.
 * 왼 안내 봉 구멍은 잘린 모양에서는 반원 홈이 된다.
 */
function plateShape(channel: boolean, cut: boolean): THREE.Shape {
  const c = 0.014;
  const av = Math.sqrt(BORE * BORE - CH * CH);
  const aCh = Math.atan2(av, CH); // 핀 구멍 오른쪽 벽이 축 구멍과 만나는 각
  const right: V2[] = [
    [HU - c, HV],
    [HU, HV - c],
    [HU, -HV + c],
    [HU - c, -HV],
    [-HU + c, -HV],
    [-HU, -HV + c]
  ];
  let pts: V2[];
  if (cut) {
    pts = [
      ...right,
      [-HU, 0],
      ...arc(-ROD_U, 0, ROD_HOLE, Math.PI, TAU, 14), // 왼 봉 홈(뒤 반원)
      ...(channel
        ? [...arc(0, 0, BORE, Math.PI, TAU + aCh, 30), [CH, HV] as V2]
        : [...arc(0, 0, BORE, Math.PI, TAU + Math.PI / 2, 32), [0, HV] as V2])
    ];
  } else {
    pts = [...right, [-HU, HV - c], [-HU + c, HV]];
    if (channel) pts.push([-CH, HV], ...arc(0, 0, BORE, Math.PI - aCh, TAU + aCh, 40), [CH, HV]);
  }
  const s = uv(pts);
  s.holes.push(circlePath(ROD_U, 0, ROD_HOLE));
  if (!cut) {
    s.holes.push(circlePath(-ROD_U, 0, ROD_HOLE));
    if (!channel) s.holes.push(circlePath(0, 0, BORE));
  }
  return s;
}

/** 잘린 면(살구색 얇은 판) */
function cutFaces(channel: boolean, y0: number, y1: number): THREE.BufferGeometry[] {
  const h = y1 - y0;
  const ym = (y0 + y1) / 2;
  const u = channel ? CH : 0;
  const vIn = channel ? Math.sqrt(BORE * BORE - CH * CH) : BORE;
  const bx = (x0: number, x1: number, z0: number, z1: number): THREE.BufferGeometry =>
    new THREE.BoxGeometry(x1 - x0, h, z1 - z0).translate((x0 + x1) / 2, ym, (z0 + z1) / 2);
  return [
    bx(u - 0.0016, u, vIn, HV - 0.002),
    bx(-HU + 0.002, -ROD_U - ROD_HOLE, 0, 0.0016),
    bx(-ROD_U + ROD_HOLE, -BORE, 0, 0.0016)
  ];
}

/** 추판 하나(윗면 모따기 대신 켜 셋): [보통 모양, 잘린 모양] */
function plateGeos(h: number): { full: THREE.BufferGeometry; cut: THREE.BufferGeometry; cap: THREE.BufferGeometry } {
  const mid = h / 2;
  const layers: [number, number, boolean][] = [
    [0, mid - CH, false],
    [mid - CH, mid + CH, true],
    [mid + CH, h, false]
  ];
  return {
    full: merge(layers.map(([a, b, ch]) => slab(plateShape(ch, false), a, b))),
    cut: merge(layers.map(([a, b, ch]) => slab(plateShape(ch, true), a, b))),
    cap: merge(layers.flatMap(([a, b, ch]) => cutFaces(ch, a, b)))
  };
}

function numberMat(n: number): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#eef1f4';
  x.beginPath();
  x.arc(32, 32, 30, 0, TAU);
  x.fill();
  x.fillStyle = '#20252b';
  x.font = 'bold 40px sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(String(n), 32, 35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, alphaTest: 0.5 });
}

/** 네모 관(둥근 모서리) — 두 점 사이 */
function tube(a: THREE.Vector3, b: THREE.Vector3, w: number, d: number): THREE.BufferGeometry {
  const dir = b.clone().sub(a);
  const len = dir.length();
  const g = extrude(roundedRect(-w / 2, -d / 2, w / 2, d / 2, Math.min(w, d) * 0.28), len, 0.006, 6);
  g.rotateX(-Math.PI / 2); // 길이 → y
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** y 축 회전체를 z 축으로 */
function latheZ(profile: V2[], segs = 40): THREE.BufferGeometry {
  return lathe(profile, segs).rotateX(Math.PI / 2);
}

/** 화살표: 원점에서 +y 로 len(길이를 바꿀 수 있음). 방향은 그룹 회전으로 */
interface Arrow {
  grp: THREE.Group;
  set(len: number): void;
}
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.85);
  const bar = mesh(new THREE.CylinderGeometry(0.024, 0.024, 1, 14).translate(0, 0.5, 0), m);
  const head = mesh(new THREE.ConeGeometry(0.062, 0.11, 20).translate(0, 0.055, 0), m);
  grp.add(bar, head);
  grp.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return {
    grp,
    set(len: number): void {
      const l = Math.max(0.02, len - 0.1);
      bar.scale.y = l;
      head.position.y = l;
    }
  };
}

export default function buildD199(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(2.2, 1.3));

  // ───────────── 재질 ─────────────
  const mFrame = paint(0x8ea4b8, { roughness: 0.4, metalness: 0.35 });
  const mIron = paint(0x3f4650, { roughness: 0.45, metalness: 0.55 });
  const mLift = paint(0xe8861c, { roughness: 0.42, metalness: 0.25 });
  const mCut = paint(0xf2c79b, { roughness: 0.7, metalness: 0 });
  const mRod = chrome();
  const mStem = steel();
  const mPad = rubber({ color: 0x25282d, roughness: 0.75 });
  const mCable = paint(0x17191c, { roughness: 0.5, metalness: 0.3 });
  const mPul = paint(0x9aa6b2, { roughness: 0.45, metalness: 0.35 });
  const mRed = paint(0xd8352a, { roughness: 0.35, metalness: 0.15 });
  const mDark = darkSteel();

  // ───────────── 틀 ─────────────
  const frame = new THREE.Group();
  g.add(frame);
  const UX = [K.SX - 0.34, K.SX + 0.34];
  const UZ = -0.15;
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const x of UX) {
      parts.push(tube(v3(x, 0.18, UZ), v3(x, 2.53, UZ), 0.075, 0.075));
      parts.push(tube(v3(x, 0.215, -0.42), v3(x, 0.215, 0.3), 0.07, 0.07));
    }
    // 위 가로대(안내 봉을 잡는 판)와 앞으로 뻗은 팔
    parts.push(tube(v3(UX[0]! - 0.04, 2.515, UZ), v3(UX[1]! + 0.04, 2.515, UZ), 0.085, 0.085));
    parts.push(tube(v3(K.F_X - 0.1, 2.515, 0), v3(K.T_X + 0.11, 2.515, 0), 0.085, 0.09));
    parts.push(tube(v3(K.T_X - 0.04, 2.515, UZ), v3(K.T_X - 0.04, 2.515, 0.02), 0.08, 0.085));
    // 안내 봉 윗끝을 잡는 가로판(추가 끝까지 올라가도 닿지 않는 높이, 가운데는 줄 구멍). 도르래 아래에서 끝난다
    const top = roundedRect(K.SX - 0.34, -0.06, K.SX + 0.34, 0.19, 0.03);
    top.holes.push(circlePath(K.SX, 0, 0.045));
    parts.push(slab(top, GUIDE_TOP, GUIDE_TOP + 0.055, 0.006));
    // 바닥 뼈대: 추 받침에서 의자까지
    parts.push(tube(v3(-1.0, 0.215, -0.03), v3(UX[0]!, 0.215, -0.03), 0.09, 0.07));
    parts.push(tube(v3(-0.98, 0.215, -0.33), v3(-0.98, 0.215, 0.27), 0.07, 0.07));
    frame.add(named(mesh(merge(parts), mFrame), 'frameTubes'));
    // 고무 발
    const feet: THREE.BufferGeometry[] = [];
    for (const [x, z] of [[UX[0]!, -0.42], [UX[0]!, 0.3], [UX[1]!, -0.42], [UX[1]!, 0.3], [-0.98, -0.34], [-0.98, 0.28]] as V2[]) {
      feet.push(lathe(rodProfile(0.052, 0.18, 0.262, 0.008, 0.02), 24).translate(x, 0, z));
    }
    frame.add(named(mesh(merge(feet), mPad), 'feet'));
  }
  // 추 받침판 + 고무 완충
  frame.add(named(mesh(slab(roundedRect(K.SX - 0.3, -0.14, K.SX + 0.3, 0.14, 0.03), 0.18, 0.25, 0.008), mFrame), 'stackBase'));
  for (const s of [-1, 1]) {
    const x = K.SX + s * ROD_U;
    frame.add(named(mesh(lathe(tubeProfile(0.025, 0.06, 0.25, K.BASE_Y, 0.008), 32).translate(x, 0, 0), mPad), `bumper${s > 0 ? 1 : 0}`));
    frame.add(named(mesh(lathe(rodProfile(0.024, 0.19, GUIDE_TOP + 0.07), 24).translate(x, 0, 0), mRod), `guideRod${s > 0 ? 1 : 0}`));
    frame.add(named(mesh(lathe(tubeProfile(0.024, 0.042, GUIDE_TOP - 0.035, GUIDE_TOP + 0.002, 0.005), 24).translate(x, 0, 0), mDark), `rodCollar${s > 0 ? 1 : 0}`));
  }

  // ───────────── 의자 + 허벅지 누름 ─────────────
  const seat = named(new THREE.Group(), 'seat');
  g.add(seat);
  {
    seat.add(mesh(tube(v3(-0.82, 0.25, -0.03), v3(-0.82, 0.662, -0.03), 0.08, 0.08), mFrame));
    // 둥근 모서리 윤곽을 점이 겹치지 않게 직접 만든다
    const pad: V2[] = [
      ...arc(-0.72, 0.11, 0.06, 0, Math.PI / 2, 8),
      ...arc(-0.92, 0.11, 0.06, Math.PI / 2, Math.PI, 8),
      ...arc(-0.92, -0.11, 0.06, Math.PI, 1.5 * Math.PI, 8),
      ...arc(-0.72, -0.11, 0.06, 1.5 * Math.PI, TAU, 8)
    ];
    seat.add(named(mesh(slab(uv(pad), 0.66, 0.75, 0.02), mPad), 'seatPad'));
    // 허벅지 누름: 앞 기둥 + 가로축 + 발포 고무 두 개
    seat.add(mesh(tube(v3(-0.425, 0.255, -0.03), v3(-0.5, 0.99, -0.03), 0.065, 0.065), mFrame));
    seat.add(mesh(latheZ(rodProfile(0.022, -0.3, 0.3, 0.005, 0.005)).translate(-0.5, 0.975, 0), mRod));
    for (const s of [-1, 1]) {
      const roll = lathe(
        [[0.022, -0.11], [0.06, -0.11], [0.075, -0.095], [0.078, 0], [0.075, 0.095], [0.06, 0.11], [0.022, 0.11], [0.022, -0.11]],
        32
      ).rotateX(Math.PI / 2);
      seat.add(mesh(roll.translate(-0.5, 0.975, s * 0.18), mPad));
    }
  }

  // ───────────── 도르래 둘 ─────────────
  const pulleys: THREE.Group[] = [];
  for (const [name, cx] of [['pulleyTop', K.T_X], ['pulleyFront', K.F_X]] as [string, number][]) {
    const p = named(new THREE.Group(), name);
    p.position.set(cx, K.PUL_Y, 0);
    const rim = latheZ(
      [[0.08, -0.035], [0.131, -0.035], [0.135, -0.028], [0.135, -0.022], [0.115, -0.014], [0.0985, -0.008], [0.097, 0], [0.0985, 0.008], [0.115, 0.014], [0.135, 0.022], [0.135, 0.028], [0.131, 0.035], [0.08, 0.035], [0.08, -0.035]],
      56
    );
    p.add(mesh(rim, mPul));
    const web = shapeFrom(Array.from({ length: 48 }, (_, i) => [0.082 * Math.cos((i / 48) * TAU), 0.082 * Math.sin((i / 48) * TAU)] as V2));
    for (let i = 0; i < 5; i++) web.holes.push(circlePath(0.053 * Math.cos((i / 5) * TAU), 0.053 * Math.sin((i / 5) * TAU), 0.022));
    web.holes.push(circlePath(0, 0, 0.022));
    p.add(mesh(extrude(web, 0.028, 0.003, 16), mPul));
    p.add(mesh(latheZ(tubeProfile(0.018, 0.028, -0.052, 0.052, 0.004), 32), mDark));
    setMM(p, { kind: 'wheel', axis: 'z', r: 0.11, width: 0.07, span: [-0.035, 0.035], rim: 'groove', groove: 'round', bottom: 0.097, outer: 0.135, ropeR: 0.12 });
    g.add(p);
    pulleys.push(p);
    // 도르래 걸이(양쪽 판)와 볼트 축
    const parts: THREE.BufferGeometry[] = [];
    const ear = shapeFrom([
      [-0.07, 0.19],
      [-0.038, -0.006],
      ...Array.from({ length: 11 }, (_, i) => {
        const a = Math.PI + 0.15 + (i / 10) * (Math.PI - 0.3);
        return [0.038 * Math.cos(a), 0.038 * Math.sin(a)] as V2;
      }),
      [0.038, -0.006],
      [0.07, 0.19]
    ]);
    for (const s of [-1, 1]) parts.push(extrude(ear, 0.016, 0.003, 4).translate(cx, K.PUL_Y, s * 0.062));
    frame.add(named(mesh(merge(parts), mFrame), `${name}Ears`));
    const bolt: THREE.BufferGeometry[] = [latheZ(rodProfile(0.018, -0.078, 0.078), 24)];
    for (const s of [-1, 1]) bolt.push(latheZ(rodProfile(0.028, -0.008, 0.008, 0.004, 0.004), 6).translate(0, 0, s * 0.078));
    frame.add(named(mesh(merge(bolt).translate(cx, K.PUL_Y, 0), mDark), `${name}Bolt`));
  }

  // ───────────── 추판 10장 ─────────────
  const pg = plateGeos(K.PLATE_H);
  const grommet = latheZ(tubeProfile(CH + 0.001, 0.03, HV, HV + 0.005, 0.0015), 32).translate(0, K.PLATE_H / 2, 0);
  const sticker = new THREE.PlaneGeometry(0.058, 0.058).translate(0.115, K.PLATE_H / 2, HV + 0.0015);
  interface Plate { grp: THREE.Group; full: THREE.Mesh; cut: THREE.Mesh; cap: THREE.Mesh; ring: THREE.Mesh }
  const plates: Plate[] = [];
  for (let i = 0; i < K.N_PLATE; i++) {
    const grp = named(new THREE.Group(), `plate${i}`);
    grp.position.set(K.SX, K.BASE_Y + i * K.PITCH, 0);
    const full = named(mesh(pg.full, mIron), 'body');
    const cut = named(mesh(pg.cut, mIron), 'bodyCut');
    const cap = named(mesh(pg.cap, mCut), 'cutFace');
    const ring = mesh(grommet, mRod);
    grp.add(full, cut, cap, ring, mesh(sticker, numberMat(K.N_PLATE - i)));
    g.add(grp);
    plates.push({ grp, full, cut, cap, ring });
  }

  // ───────────── 머리판 + 심봉(늘 함께 올라감) ─────────────
  const headG = named(new THREE.Group(), 'headG');
  headG.position.x = K.SX;
  g.add(headG);
  const headShape = (cut: boolean): THREE.Shape => plateShape(false, cut);
  const headFull = named(mesh(slab(headShape(false), K.HEAD_Y0, K.HEAD_Y0 + 0.065), mLift), 'head');
  const headCut = named(mesh(slab(headShape(true), K.HEAD_Y0, K.HEAD_Y0 + 0.065), mLift), 'headCut');
  const headCap = named(mesh(merge(cutFaces(false, K.HEAD_Y0, K.HEAD_Y0 + 0.065)), mCut), 'headCutFace');
  headG.add(headFull, headCut, headCap);
  for (const s of [-1, 1]) {
    headG.add(mesh(lathe(tubeProfile(0.026, 0.045, K.HEAD_Y0 + 0.065, K.HEAD_Y0 + 0.095, 0.004), 24).translate(s * ROD_U, 0, 0), mRod));
  }
  // 줄 고리(머리판 가운데 볼트 + 눈)
  headG.add(mesh(lathe(rodProfile(0.047, K.HEAD_Y0 + 0.05, K.HEAD_Y0 + 0.09, 0, 0.012), 6), mDark));
  headG.add(named(mesh(lathe(rodProfile(0.022, K.HEAD_Y0 + 0.085, K.EYE_Y + 0.012, 0, 0.006), 20), mRod), 'eye'));
  {
    // 심봉: 추판 자리마다 앞뒤로 뚫린 핀 구멍
    const parts: THREE.BufferGeometry[] = [];
    const circle = (r: number): V2[] => arc(0, 0, r, 0, TAU, 48).slice(0, -1);
    let y = K.BASE_Y;
    for (let i = 0; i < K.N_PLATE; i++) {
      const yc = K.BASE_Y + i * K.PITCH + K.PLATE_H / 2;
      parts.push(slab(uv(circle(STEM_R)), y, yc - CH));
      const a = Math.asin(CH / STEM_R);
      parts.push(slab(uv(arc(0, 0, STEM_R, -Math.PI / 2 + a, Math.PI / 2 - a, 20)), yc - CH, yc + CH));
      parts.push(slab(uv(arc(0, 0, STEM_R, Math.PI / 2 + a, (3 * Math.PI) / 2 - a, 20)), yc - CH, yc + CH));
      y = yc + CH;
    }
    parts.push(slab(uv(circle(STEM_R)), y, K.HEAD_Y0 + 0.004));
    headG.add(named(mesh(merge(parts), mStem), 'stem'));
  }

  // ───────────── 핀(빨간 손잡이) ─────────────
  const pinG = named(new THREE.Group(), 'pinG');
  g.add(pinG);
  pinG.add(named(mesh(latheZ(rodProfile(CH - 0.003, -0.042, 0.13, 0.006, 0), 24), mRod), 'pinRod'));
  pinG.add(named(mesh(latheZ(rodProfile(0.027, HV + 0.005, HV + 0.02, 0.003, 0.003), 24), mDark), 'pinCollar'));
  pinG.add(
    named(
      mesh(
        latheZ([[0, 0.138], [0.02, 0.14], [0.022, 0.158], [0.044, 0.168], [0.05, 0.182], [0.049, 0.198], [0.04, 0.21], [0, 0.214]], 32),
        mRed
      ),
      'pinKnob'
    )
  );

  // ───────────── 줄(하나): 머리판 고리 → 뒤 도르래 → 앞 도르래 → 손잡이 ─────────────
  const ropeG = named(new THREE.Group(), 'cable');
  g.add(ropeG);
  const path = ropeAround(
    { p: [K.SX, K.EYE_Y] },
    [
      { c: [K.T_X, K.PUL_Y], r: K.PUL_R, ccw: true },
      { c: [K.F_X, K.PUL_Y], r: K.PUL_R, ccw: true }
    ],
    { p: [K.HX, K.END_Y0] },
    { seg: 20 }
  );
  {
    const mid = path.slice(1, -1);
    const cp = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < mid.length; i++) cp.add(new THREE.LineCurve3(mid[i - 1]!, mid[i]!));
    ropeG.add(mesh(new THREE.TubeGeometry(cp, 320, CABLE_R, 8, false), mCable));
  }
  const unit = new THREE.CylinderGeometry(CABLE_R, CABLE_R, 1, 10).translate(0, 0.5, 0);
  const strandS = mesh(unit, mCable);
  const strandH = mesh(unit, mCable);
  ropeG.add(strandS, strandH);
  setMM(ropeG, { kind: 'rope', radius: CABLE_R, closed: false, path, wraps: collectWraps(path, false), ends: [] });

  // ───────────── 손잡이 봉 ─────────────
  const barG = named(new THREE.Group(), 'barG');
  barG.position.x = K.HX;
  g.add(barG);
  {
    const pts = [
      v3(0, -0.11, -0.66), v3(0, -0.085, -0.61), v3(0, -0.02, -0.47), v3(0, 0, -0.37), v3(0, 0, 0), v3(0, 0, 0.37), v3(0, -0.02, 0.47), v3(0, -0.085, 0.61), v3(0, -0.11, 0.66)
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    barG.add(named(mesh(new THREE.TubeGeometry(curve, 90, 0.022, 14, false), mRod), 'bar'));
    for (const s of [-1, 1]) {
      const gp = [v3(0, -0.012, s * 0.44), v3(0, -0.047, s * 0.52), v3(0, -0.085, s * 0.61), v3(0, -0.112, s * 0.665)];
      barG.add(named(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gp, false, 'centripetal'), 24, 0.034, 16, false), mPad), `grip${s > 0 ? 1 : 0}`));
      // 고무 손잡이 양 끝 마개
      for (const p of [gp[0]!, gp[3]!]) barG.add(mesh(new THREE.SphereGeometry(0.035, 16, 12).translate(p.x, p.y, p.z), mPad));
    }
    // 가운데 회전 고리: 봉을 감싼 띠 + 눈 + 줄 끝 멈춤쇠
    barG.add(mesh(latheZ(tubeProfile(0.02, 0.036, -0.035, 0.035, 0.005), 28), mDark));
    barG.add(mesh(new THREE.TorusGeometry(0.03, 0.01, 10, 28).translate(0, 0.062, 0), mRod));
    barG.add(mesh(new THREE.TorusGeometry(0.022, 0.008, 10, 24).rotateY(Math.PI / 2).translate(0, 0.102, 0), mDark));
    barG.add(named(mesh(lathe(rodProfile(0.022, 0.118, 0.158, 0.006, 0.008), 20), mDark), 'stopper'));
  }

  // ───────────── 화살표 ─────────────
  const hand = [makeArrow('handForce0', PURPLE), makeArrow('handForce1', PURPLE)];
  hand.forEach((a, i) => {
    a.grp.rotation.x = Math.PI;
    a.grp.position.set(0, -0.08, (i === 0 ? -1 : 1) * 0.52);
    barG.add(a.grp);
  });
  const weight = makeArrow('weightForce', 0x1f5fbf);
  weight.grp.rotation.x = Math.PI;
  weight.grp.position.set(HU + 0.05, K.HEAD_Y0 + 0.08, HV + 0.02);
  headG.add(weight.grp);
  const pinArrow = makeArrow('pinHand', PURPLE);
  g.add(pinArrow.grp);

  // ───────────── 지시선 자리 ─────────────
  const tStack = tipMesh('tipStack', headG, HU - 0.02, K.HEAD_Y0 + 0.066, 0.06);
  const tBar = tipMesh('tipBar', barG, 0, 0.022, 0.3);
  const tPul = tipMesh('tipPulley', g, K.F_X - 0.095, K.PUL_Y + 0.095, 0.035);
  const tPulT = tipMesh('tipPulleyTop', g, K.T_X + 0.095, K.PUL_Y + 0.095, 0.035);
  const tPin = tipMesh('tipPin', pinG, 0, 0.045, 0.185);
  const tStem = tipMesh('tipStem', headG, -0.012, K.BASE_Y + 0.035, STEM_R);
  const tPost = tipMesh('tipPost', g, UX[0]!, 1.4, UZ + 0.04);
  const tRope = tipMesh('tipCable', g, -0.1, K.PUL_Y + K.PUL_R + CABLE_R, 0);

  // ───────────── 이름표 ─────────────
  interface TagDef { st: number; text: string; k: number; p: [number, number, number]; tip: THREE.Object3D }
  const TAGS: TagDef[] = [
    { st: 0, text: '추', k: 0.75, p: [1.14, 1.2, 0.2], tip: tStack },
    { st: 0, text: '손잡이', k: 0.75, p: [-1.15, 2.2, 0.2], tip: tBar },
    { st: 0, text: '도르래', k: 0.75, p: [-0.12, 2.72, 0], tip: tPul },
    { st: 0, text: '핀', k: 0.75, p: [1.1, 0.62, 0.45], tip: tPin },
    { st: 1, text: '추', k: 0.45, p: [0.98, 1.22, 0.1], tip: tStack },
    { st: 1, text: '핀', k: 0.45, p: [1.02, 0.7, 0.35], tip: tPin },
    { st: 1, text: '심봉', k: 0.45, p: [-0.05, 0.66, 0.3], tip: tStem },
    { st: 1, text: '기둥', k: 0.45, p: [-0.22, 1.4, -0.1], tip: tPost },
    { st: 2, text: '손잡이', k: 0.65, p: [-1.15, 1.3, 0.3], tip: tBar },
    { st: 2, text: '줄', k: 0.65, p: [-0.12, 2.72, 0], tip: tRope },
    { st: 2, text: '도르래', k: 0.65, p: [0.9, 2.6, 0], tip: tPulT },
    { st: 2, text: '추', k: 0.65, p: [1.08, 1.2, 0.2], tip: tStack }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.st}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(...def.p);
    g.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  let sT = 0; // 조작: 당김(0~1)
  let nT = K.N_LIGHT; // 조작: 핀 자리
  const cur: K.Pose199 = K.state199(0);

  const apply = (): void => {
    if (mode === 'auto') Object.assign(cur, K.state199(tm));
    const L = K.LIFT * cur.s;
    const n = Math.round(cur.n);
    const first = K.plateOfN(n); // 이 번호부터 위의 추판이 함께 올라간다
    const cutView = stage === 1;
    plates.forEach((p, i) => {
      const up = i >= first && cur.out < 0.5;
      p.grp.position.y = K.BASE_Y + i * K.PITCH + (i >= first ? L : 0);
      const m = up ? mLift : mIron;
      p.full.material = m;
      p.cut.material = m;
      p.full.visible = !cutView;
      p.cut.visible = cutView;
      p.cap.visible = cutView;
      p.ring.visible = !cutView;
    });
    headG.position.y = L;
    headFull.visible = !cutView;
    headCut.visible = cutView;
    headCap.visible = cutView;
    pinG.position.set(K.SX, K.pinY(cur.n) + L, 0.175 * cur.out);
    barG.position.y = K.BAR_Y0 - L;
    for (const p of pulleys) p.rotation.z = L / K.PUL_R;
    // 줄의 두 세로 가닥
    const ys = K.EYE_Y + L;
    const yh = K.END_Y0 - L;
    strandS.position.set(K.SX, ys, 0);
    strandS.scale.y = K.PUL_Y - ys;
    strandH.position.set(K.HX, yh, 0);
    strandH.scale.y = K.PUL_Y - yh;
    path[0]!.y = ys;
    path[path.length - 1]!.y = yh;
    ropeG.userData.mm.ends = [[K.SX, ys, 0], [K.HX, yh, 0]];

    // 힘 화살표: 손(보라)은 당기거나 버티는 동안, 추 무게(파랑)는 들려 있는 동안. 무게 화살표 길이는 추판 수를 따른다
    const pulling = cur.s > 0.001;
    const load = 0.14 + 0.028 * n;
    const effort = cur.phase === '놓는 중' ? 0.65 : 1;
    for (const a of hand) {
      a.grp.visible = pulling && !cutView;
      a.set(load * effort);
    }
    weight.grp.visible = pulling;
    weight.set(load);
    // 핀을 옮기는 손: 뽑기(앞으로) → 옮기기(위·아래) → 꽂기(뒤로)
    const moving = cur.out > 0.02 && cur.out < 0.98;
    const autoP = ((tm % K.T) + K.T) % K.T;
    const sliding = cur.out >= 0.98 && (mode === 'auto' ? (autoP > 7 && autoP < 8) || (autoP > 16.2 && autoP < 17.2) : Math.abs(cur.n - nT) > 1e-3);
    pinArrow.grp.visible = moving || sliding;
    if (pinArrow.grp.visible) {
      const py = pinG.position.y;
      const pz = pinG.position.z;
      const down = mode === 'auto' ? autoP < K.T * 0.6 : nT > cur.n;
      const inward = mode === 'auto' ? (autoP > 7.9 && autoP < 8.7) || autoP > 17.1 : Math.abs(cur.n - nT) < 1e-3;
      if (sliding) {
        pinArrow.grp.rotation.x = down ? Math.PI : 0;
        pinArrow.grp.position.set(K.SX, py + (down ? -0.06 : 0.06), pz + 0.19);
      } else {
        pinArrow.grp.rotation.x = inward ? -Math.PI / 2 : Math.PI / 2;
        pinArrow.grp.position.set(K.SX, py, pz + (inward ? 0.4 : 0.23));
      }
      pinArrow.set(0.17);
    }

    seat.visible = !cutView; // 추 속을 볼 때는 앞을 가리지 않게 의자를 숨긴다
    for (const { w, def } of wraps) {
      w.visible = def.st === stage;
      // 움직이는 부품의 이름표는 그 부품을 따라간다
      if (def.text === '핀') w.position.y = Math.max(0.5, pinG.position.y - 0.24);
      else if (def.text === '추' || def.text === '심봉') w.position.y = def.p[1] + L;
      else if (def.text === '손잡이') w.position.y = def.p[1] - L;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  /** 정지 중에는 목표 자세(추가 내려앉은 채 핀을 옮긴 뒤의 모습)로 바로 간다 */
  const snap = (): void => {
    if (mode === 'manual') {
      cur.s = sT;
      cur.n = nT;
      cur.out = 0;
      cur.phase = sT > 0 ? '유지' : '기다림';
    } else if (mode === 'return') mode = 'auto';
    apply();
  };
  const enterManual = (): void => {
    if (mode === 'auto') {
      const a = K.state199(tm);
      Object.assign(cur, a);
      nT = Math.round(a.n);
    }
    mode = 'manual';
  };

  const notes = (): MovementNote[] => {
    const cm = Math.round(K.LIFT_CM * cur.s);
    const principle = [
      '손잡이를 당기면 고른 추가 쏙 올라가요.',
      '핀이 있는 자리 위의 추판만 같이 올라가요.',
      '손의 힘을 빼면 추 무게가 손잡이를 다시 올려요.'
    ];
    return [
      { label: '고른 추', value: `${Math.round(cur.n)} / ${K.N_PLATE}` },
      { label: '손잡이', value: `${cm}cm 내려감` },
      { label: '들어올림', value: `${cm}cm` },
      { label: '단계', value: cur.phase },
      { label: '원리', value: principle[stage]! },
      {
        label: '메모',
        value:
          stage === 1
            ? '속을 보이려고 추판의 왼쪽 앞을 잘라 내고 의자를 숨겼어요. 살구색이 잘린 면이에요.'
            : '주황 추판 = 핀 위에 있어 함께 올라가요. 보라 화살표 = 손의 힘, 파랑 화살표 = 추의 무게.'
      },
      { label: '메모', value: '추가 들려 있으면 핀을 뽑을 수 없어요. 먼저 내려놓고 옮겨 꽂아요.' },
      { label: '메모', value: '추판은 10장만 그리고 실제보다 두껍게 그렸어요.' }
    ];
  };

  const VIEW0 = { pos: [-2.62, 2.05, 3.25] as [number, number, number], target: [-0.04, 1.42, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 당기면 고른 추가 쏙 올라가요.', view: VIEW0 },
      { id: 'stack', label: '추', hint: '핀이 있는 자리 위의 추판만 같이 올라가요.', view: { pos: [-0.9, 1.5, 1.95], target: [0.45, 0.94, 0] } },
      { id: 'handle', label: '손잡이', hint: '손의 힘을 빼면 추 무게가 손잡이를 다시 올려요.', view: { pos: [-2.4, 2.05, 3.2], target: [-0.06, 1.52, 0] } }
    ],
    setStage,
    controls: [
      { id: 'pull', label: '당김', min: 0, max: 100, step: 25, value: 0, unit: '%' },
      { id: 'pin', label: '핀 자리', min: 1, max: K.N_PLATE, step: 1, value: K.N_LIGHT, unit: '' }
    ],
    presets: [
      { label: '놓음', values: { pull: 0 } },
      { label: '완전히', values: { pull: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pull' && id !== 'pin') return;
      enterManual();
      if (id === 'pull') sT = K.clamp(v, 0, 100) / 100;
      else nT = Math.round(K.clamp(v, 1, K.N_PLATE));
      if (stopped()) snap();
      else apply();
    },
    resetControls(): void {
      sT = 0;
      nT = K.N_LIGHT;
      if (mode !== 'auto') mode = stopped() ? 'auto' : 'return';
      apply();
    },
    isManual: () => mode === 'manual',
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      const d = Math.abs(dt * speed);
      if (mode === 'manual') K.step199(cur, sT, nT, d);
      else if (mode === 'return') {
        // 자동 시연 자세로 같은 순서(내려놓기 → 핀 옮기기)를 지켜 돌아간다
        const a = K.state199(tm);
        K.step199(cur, a.s, Math.round(a.n), d * 2);
        if (Math.abs(cur.s - a.s) < 0.02 && Math.abs(cur.n - a.n) < 0.01 && Math.abs(cur.out - a.out) < 0.02) mode = 'auto';
      }
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && !Array.isArray(m) && m.map instanceof THREE.CanvasTexture) m.map.dispose();
      });
    }
  };
}
