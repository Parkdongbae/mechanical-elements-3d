// 181 줄 넷에 매달린 카메라 — 작은 경기장 네 귀퉁이 기둥 밑의 감개가 줄을 감고 풀면,
// 기둥 꼭대기 도르래를 지난 줄 넷의 길이가 바뀌어 카메라가 하늘을 난다.
// 설계표 docs/modern100-sheets/181.md 「업그레이드 결과」 · 식은 kit/k181.ts. 소리 없음.
// 좌표: x 오른쪽, y 위, z 앞(보는 쪽·조종대 쪽).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, chrome, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import {
  circlePath,
  extrude,
  lathe,
  merge,
  mesh,
  rodProfile,
  shapeFrom,
  stadiumShape,
  tubeProfile,
  type V2
} from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k181';

const PI = Math.PI;
const PURPLE = 0x7a4fd0;
const FLOOR = 0.18;
const GRASS = 0.2;
const DX = K.VX + K.RD; // 감개 축의 x(오른쪽 기둥)
const TX = 1.59; //     기둥 가운데 x
const TW = 0.055; //       기둥 뼈대의 반폭
const TOP = 2.03; //       기둥 뼈대 꼭대기
const DESK_Z = 0.96; //    조종대 자리
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const UP = v3(0, 1, 0);

/** 둥근 사각형(겹친 점 없이) */
function rrect(w: number, h: number, r: number, cx = 0, cy = 0): THREE.Shape {
  const pts: V2[] = [];
  for (const [sx, sy, a0] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]] as [number, number, number][]) {
    for (let k = 0; k <= 6; k++) {
      const a = ((a0 + 15 * k) * PI) / 180;
      pts.push([cx + sx * (w / 2 - r) + r * Math.cos(a), cy + sy * (h / 2 - r) + r * Math.sin(a)]);
    }
  }
  return shapeFrom(pts);
}

/** 바닥에 눕힌 둥근 판: x·z 크기, y0~y1 */
function slab(w: number, d: number, r: number, x: number, y0: number, y1: number, z: number, c = 0.004): THREE.BufferGeometry {
  return extrude(rrect(w, d, r), y1 - y0, c, 8).rotateX(-PI / 2).translate(x, (y0 + y1) / 2, z);
}

/** 두 점을 잇는 둥근 막대 */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, segs = 8): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), segs);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** 작은 여섯 모 볼트 머리(축 y, 가운데 정렬). 네 귀퉁이에 되풀이되므로 면 수를 아낀다 */
const bolt = (af: number, h: number, c0 = 0): THREE.BufferGeometry => lathe(rodProfile(af / Math.sqrt(3), -h / 2, h / 2, c0, af * 0.08), 6);

/** 축이 z 인 회전체: 단면 (r, z) */
const latheZ = (p: V2[], segs = 40): THREE.BufferGeometry => lathe(p, segs).rotateX(PI / 2);

/** 매개변수 t 가 곧 길이 비율인 곡선(나선·호) — 앞에서부터 잘라 그리려고 */
class EvenCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly f: (t: number) => THREE.Vector3) {
    super();
  }
  override getPoint(t: number): THREE.Vector3 {
    return this.f(t);
  }
  override getPointAt(t: number): THREE.Vector3 {
    return this.f(t);
  }
  override getTangentAt(t: number): THREE.Vector3 {
    return this.getTangent(t);
  }
}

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

const quiet = (o: THREE.Object3D): void =>
  o.traverse((m) => {
    m.castShadow = false;
    m.receiveShadow = false;
    m.layers.set(1);
    m.userData.noAO = true;
  });

/** 경기장: 잔디·줄·골대·공·뒤쪽 관중석 */
function buildField(): THREE.Group {
  const g = named(new THREE.Group(), 'field');
  g.add(named(mesh(slab(2.06, 1.4, 0.03, 0, FLOOR - 0.002, GRASS, 0, 0.003), plastic(0x4f9a55, { roughness: 0.95 })), 'grass'));
  const L = 0.012;
  const line = (x0: number, x1: number, z0: number, z1: number): THREE.BufferGeometry =>
    new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2).translate((x0 + x1) / 2, GRASS + 0.0015, (z0 + z1) / 2);
  const X = 0.92;
  const Z = 0.6;
  const ls = [
    line(-X, X, -Z, -Z + L), line(-X, X, Z - L, Z), line(-X, -X + L, -Z, Z), line(X - L, X, -Z, Z), line(-L / 2, L / 2, -Z, Z),
    new THREE.RingGeometry(0.19, 0.19 + L, 48).rotateX(-PI / 2).translate(0, GRASS + 0.0015, 0),
    new THREE.CircleGeometry(0.018, 20).rotateX(-PI / 2).translate(0, GRASS + 0.0015, 0)
  ];
  for (const s of [-1, 1]) {
    const a = s * X;
    const b = s * (X - 0.24);
    ls.push(line(Math.min(a, b), Math.max(a, b), -0.33, -0.33 + L), line(Math.min(a, b), Math.max(a, b), 0.33 - L, 0.33), line(b - L / 2, b + L / 2, -0.33, 0.33));
  }
  const lm = named(mesh(merge(ls), plastic(0xffffff, { roughness: 0.8 })), 'fieldLines');
  lm.castShadow = false;
  g.add(lm);
  // 골대
  const goal: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const x = s * X;
    const xb = s * (X + 0.09);
    for (const z of [-0.15, 0.15]) {
      goal.push(rod(v3(x, GRASS - 0.004, z), v3(x, 0.37, z), 0.009), rod(v3(x, 0.37, z), v3(xb, GRASS, z), 0.005), rod(v3(x, GRASS + 0.004, z), v3(xb, GRASS + 0.004, z), 0.005));
    }
    goal.push(rod(v3(x, 0.37, -0.159), v3(x, 0.37, 0.159), 0.009), rod(v3(xb, GRASS + 0.004, -0.15), v3(xb, GRASS + 0.004, 0.15), 0.005));
  }
  g.add(named(mesh(merge(goal), paint(0xf4f6f8)), 'goals'));
  // 공
  const ball = named(mesh(new THREE.IcosahedronGeometry(0.03, 3), paint(0xf4f6f8)), 'ball');
  ball.position.set(K.BALL[0], GRASS + 0.029, K.BALL[2]);
  g.add(ball);
  // 관중석(뒤)
  const steps: V2[] = [[0, FLOOR - 0.002]];
  for (let i = 0; i < 4; i++) steps.push([i * 0.11, FLOOR + 0.06 + 0.065 * i], [(i + 1) * 0.11, FLOOR + 0.06 + 0.065 * i]);
  steps.push([0.44, FLOOR - 0.002]);
  const st = extrude(shapeFrom(steps), 2.06, 0.003).rotateY(PI / 2).translate(0, 0, -1.14);
  g.add(named(mesh(st, paint(0xd5dbe1, { roughness: 0.8 })), 'stand'));
  // 좌석 하나(84개가 되풀이됨): 모서리를 한 번씩만 깎은 판 둘
  const chip = (w: number, h: number, r: number, cy: number): THREE.Shape => {
    const [a, b] = [w / 2, h / 2];
    return shapeFrom([[-a + r, cy - b], [a - r, cy - b], [a, cy - b + r], [a, cy + b - r], [a - r, cy + b], [-a + r, cy + b], [-a, cy + b - r], [-a, cy - b + r]]);
  };
  const seat = merge([
    extrude(chip(0.07, 0.05, 0.01, 0), 0.018, 0.003).rotateX(-PI / 2).translate(0, 0.009, 0.01),
    extrude(chip(0.07, 0.06, 0.014, 0.034), 0.012, 0.003).translate(0, 0, -0.02)
  ]);
  const N = 21;
  const seats = named(new THREE.InstancedMesh(seat, plastic(0x8fb4d6), N * 4), 'seats');
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < N; j++) seats.setMatrixAt(i * N + j, m4.makeTranslation(-0.96 + (1.92 * j) / (N - 1), FLOOR + 0.058 + 0.065 * i, -1.14 - 0.11 * i - 0.055));
  seats.castShadow = true;
  seats.receiveShadow = true;
  g.add(seats);
  setMM(g, { kind: 'block' });
  return g;
}

/** 앞 오른쪽 귀퉁이의 고정 부품(기둥 + 팔 + 감개 받침 + 모터). 다른 귀퉁이는 좌우·앞뒤로 뒤집어 쓴다 */
function buildCorner(): THREE.Group {
  const g = named(new THREE.Group(), 'corner');
  const Z = K.VZ;
  // ── 트러스 기둥 ──
  const y0 = FLOOR + 0.05;
  const tw: THREE.BufferGeometry[] = [];
  const c = [v3(TX - TW, 0, Z - TW), v3(TX + TW, 0, Z - TW), v3(TX + TW, 0, Z + TW), v3(TX - TW, 0, Z + TW)];
  for (const p of c) tw.push(rod(v3(p.x, y0 - 0.02, p.z), v3(p.x, TOP, p.z), 0.0095, 10));
  const BAYS = 14;
  const h = (TOP - 0.02 - y0) / BAYS;
  for (let i = 0; i <= BAYS; i++)
    for (let f = 0; f < 4; f++) {
      const a = c[f]!;
      const b = c[(f + 1) % 4]!;
      const y = y0 + h * i;
      tw.push(rod(v3(a.x, y, a.z), v3(b.x, y, b.z), 0.0055, 6));
      if (i < BAYS) {
        const up = (i + f) % 2 === 0;
        tw.push(rod(v3(a.x, up ? y : y + h, a.z), v3(b.x, up ? y + h : y, b.z), 0.0055, 6));
      }
    }
  tw.push(slab(0.15, 0.15, 0.015, TX, TOP - 0.004, TOP + 0.014, Z));
  // 꼭대기에서 안쪽으로 내민 팔: 가벼운 구멍을 낸 판 둘 + 아래 판 + 도르래 회전 통
  const L0 = K.VX - 0.045;
  const L1 = TX + 0.065;
  const arm = shapeFrom([[L0, TOP + 0.012], [L1, TOP + 0.012], [L1, TOP + 0.125], [TX - 0.06, TOP + 0.135], [L0, TOP + 0.062]]);
  for (const [x, r] of [[K.VX + 0.09, 0.021], [K.VX + 0.165, 0.026], [K.VX + 0.25, 0.032], [TX, 0.034]] as V2[]) arm.holes.push(circlePath(x, TOP + 0.02 + r + 0.008, r));
  for (const s of [-1, 1]) tw.push(extrude(arm, 0.01, 0.002, 20).translate(0, 0, Z + s * 0.036));
  tw.push(slab(L1 - L0, 0.082, 0.008, (L0 + L1) / 2, TOP + 0.002, TOP + 0.014, Z, 0.002));
  g.add(named(mesh(merge(tw), paint(0xaebac6, { roughness: 0.45, metalness: 0.25 })), 'tower'));
  // ── 바닥 판·누름돌·볼트 ──
  const dark: THREE.BufferGeometry[] = [slab(0.18, 0.2, 0.014, TX, FLOOR - 0.002, FLOOR + 0.034, Z)];
  const bolts: THREE.BufferGeometry[] = [];
  for (const dx of [-0.075, 0.075]) for (const dz of [-0.085, 0.085]) bolts.push(bolt(0.022, 0.014).translate(TX + dx, FLOOR + 0.04, Z + dz));
  bolts.push(lathe(tubeProfile(0.0125, 0.032, TOP - 0.012, TOP + 0.004, 0.003), 32).translate(K.VX, 0, Z));
  bolts.push(bolt(0.036, 0.016).translate(K.VX, TOP + 0.022, Z));
  // ── 감개 받침: 바닥 틀 + 베어링 기둥 둘 ──
  dark.push(slab(0.25, 0.57, 0.02, DX, FLOOR - 0.002, FLOOR + 0.022, Z - 0.155));
  const yb = FLOOR + 0.018;
  for (const s of [-1, 1]) {
    const p: V2[] = [[-0.075, yb], [0.075, yb], [0.07, yb + 0.022], [0.042, K.DRUM_Y - 0.02]];
    for (let i = 0; i <= 12; i++) p.push([0.045 * Math.cos((PI * i) / 12), K.DRUM_Y + 0.045 * Math.sin((PI * i) / 12)]);
    p.push([-0.042, K.DRUM_Y - 0.02], [-0.07, yb + 0.022]);
    const sh = shapeFrom(p);
    sh.holes.push(circlePath(0, K.DRUM_Y, 0.021));
    dark.push(extrude(sh, 0.022, 0.003, 24).translate(DX, 0, Z + s * 0.116));
    for (const dx of [-0.056, 0.056]) bolts.push(bolt(0.02, 0.012).translate(DX + dx, yb + 0.026, Z + s * 0.116));
  }
  // 바깥 베어링 뚜껑
  bolts.push(latheZ([[0.0, 0.126], [0.036, 0.126], [0.036, 0.134], [0.03, 0.14], [0, 0.14]]).translate(DX, K.DRUM_Y, Z));
  // ── 감속 기어 통 + 모터 ──
  const mo: THREE.BufferGeometry[] = [extrude(rrect(0.17, 0.2, 0.035), 0.07, 0.008, 12).translate(DX, K.DRUM_Y - 0.03, Z - 0.166)];
  const fins: V2[] = [[0, -0.418], [0.05, -0.418], [0.066, -0.41], [0.07, -0.4], [0.07, -0.372], [0.06, -0.37]];
  for (let z = -0.366; z < -0.222; z += 0.016) fins.push([0.06, z], [0.074, z + 0.002], [0.074, z + 0.008], [0.06, z + 0.01]);
  fins.push([0.06, -0.216], [0.08, -0.214], [0.08, -0.198], [0, -0.198]);
  mo.push(latheZ(fins, 48).translate(DX, K.DRUM_Y, Z));
  mo.push(extrude(rrect(0.075, 0.09, 0.012), 0.05, 0.005, 8).rotateY(PI / 2).translate(DX - 0.085, K.DRUM_Y, Z - 0.3)); // 전선 상자(안쪽 옆)
  mo.push(slab(0.13, 0.13, 0.012, DX, yb, K.DRUM_Y - 0.055, Z - 0.3)); // 모터 발
  g.add(named(mesh(merge(mo), paint(0x2f8f83, { roughness: 0.4, metalness: 0.2 })), 'motor'));
  g.add(named(mesh(merge(dark), paint(0x56616d, { roughness: 0.5, metalness: 0.3 })), 'winchFrame'));
  // 모터 끝 바람개비 덮개의 살
  for (const r of [0.016, 0.03, 0.044]) bolts.push(latheZ(tubeProfile(r - 0.003, r + 0.003, -0.4215, -0.414, 0.001), 32).translate(DX, K.DRUM_Y, Z));
  g.add(named(mesh(merge(bolts), steel()), 'fixings'));
  return g;
}

/** 감개(축 z, 원점이 감개 가운데): 몸통 + 양 볼 + 축 + 도는 것이 보이는 빨간 표시 */
function drumParts(): { body: THREE.BufferGeometry; mark: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [latheZ([[0.03, -0.084], [K.RD - K.CR, -0.084], [K.RD - K.CR, 0.084], [0.03, 0.084], [0.03, -0.084]], 56), latheZ(rodProfile(0.0195, -0.132, 0.123, 0.002, 0.002), 28)];
  // 바깥 둘레는 64각형으로 직접 그리고, 작은 구멍은 20각으로 — 넷이 되풀이되어 면 수를 아낀다
  const fl = shapeFrom(Array.from({ length: 64 }, (_, i): V2 => [0.14 * Math.cos((i * K.TAU) / 64), 0.14 * Math.sin((i * K.TAU) / 64)]));
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * PI) / 3;
    fl.holes.push(circlePath(0.062 * Math.cos(a), 0.062 * Math.sin(a), 0.0205));
  }
  const marks: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(extrude(fl, 0.015, 0.004, 20, 1).translate(0, 0, s * 0.0905));
    marks.push(extrude(stadiumShape(0.1, 0, 0.127, 0, 0.012), 0.004, 0.001, 12).translate(0, 0, s * 0.0985));
    marks.push(extrude(stadiumShape(-0.1, 0, -0.127, 0, 0.012), 0.004, 0.001, 12).translate(0, 0, s * 0.0985));
  }
  return { body: merge(parts), mark: merge(marks) };
}

/** 도르래(축 z): 홈 파인 테 + 구멍 난 판 + 가운데 통 */
function sheaveGeo(): THREE.BufferGeometry {
  const g = K.RS - K.CR; // 홈 바닥
  const rim = latheZ([[0.058, -0.012], [0.09, -0.018], [0.094, -0.016], [0.094, -0.013], [g, -0.007], [g, 0.007], [0.094, 0.013], [0.094, 0.016], [0.09, 0.018], [0.058, 0.012], [0.058, -0.012]], 56);
  const web = new THREE.Shape();
  web.absarc(0, 0, 0.061, 0, K.TAU, false);
  web.holes.push(circlePath(0, 0, 0.0095));
  for (let i = 0; i < 5; i++) web.holes.push(circlePath(0.04 * Math.cos((i * K.TAU) / 5), 0.04 * Math.sin((i * K.TAU) / 5), 0.0125));
  return merge([rim, extrude(web, 0.012, 0.001, 18), latheZ(tubeProfile(0.0095, 0.019, -0.021, 0.021, 0.002), 28)]);
}

/** 도르래를 매단 틀(줄이 올라오는 세로선이 원점, X 가 카메라 쪽) */
function blockGeo(): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) out.push(extrude(stadiumShape(0, 0.112, K.RS, 0, 0.02), 0.007, 0.0015, 16).translate(0, 0, s * 0.0315));
  out.push(slab(0.044, 0.07, 0.006, 0, 0.1, 0.124, 0, 0.002)); // 두 볼을 잇는 위 토막
  out.push(lathe(rodProfile(0.012, 0.12, 0.145, 0, 0.001), 24)); // 회전 핀
  out.push(latheZ(rodProfile(0.009, -0.042, 0.042, 0.001, 0.001), 20).translate(K.RS, 0, 0));
  for (const s of [-1, 1]) out.push(bolt(0.03, 0.009, 0.0024).rotateX(PI / 2).translate(K.RS, 0, s * 0.0395));
  return merge(out);
}

/** 조종대: 비스듬한 판 + 기둥 다리 + 막대 둘 */
function buildDesk(): { group: THREE.Group; sticks: THREE.Group[] } {
  const g = named(new THREE.Group(), 'desk');
  g.position.set(0, 0, DESK_Z);
  const legs: THREE.BufferGeometry[] = [slab(0.44, 0.2, 0.03, 0, FLOOR - 0.002, FLOOR + 0.018, 0)];
  for (const s of [-1, 1]) legs.push(slab(0.04, 0.09, 0.012, s * 0.15, FLOOR + 0.014, 0.37, 0));
  g.add(named(mesh(merge(legs), paint(0x56616d, { roughness: 0.5, metalness: 0.3 })), 'deskLegs'));
  const side = shapeFrom([[-0.115, 0.36], [0.115, 0.36], [0.115, 0.385], [-0.115, 0.43]]); // (−z, y)
  const top = extrude(side, 0.52, 0.006).rotateY(PI / 2);
  g.add(named(mesh(top, paint(0xe4e8ec, { roughness: 0.5 })), 'deskTop'));
  const TILT = Math.atan2(0.045, 0.23);
  const face = named(new THREE.Group(), 'deskFace');
  face.position.set(0, 0.4075, 0);
  face.rotation.x = TILT;
  g.add(face);
  const btn: THREE.BufferGeometry[] = [];
  for (const x of [-0.04, 0, 0.04]) btn.push(lathe([[0, -0.004], [0.012, -0.004], [0.012, 0.007], [0.009, 0.01], [0, 0.01]], 20).translate(x, 0, 0.05));
  face.add(named(mesh(merge(btn), plastic(0x2f7fd8)), 'deskButtons'));
  face.add(named(mesh(slab(0.12, 0.07, 0.008, 0, -0.003, 0.004, -0.035, 0.002), plastic(0x23303c, { roughness: 0.25 })), 'deskScreen'));
  const sticks: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const boot: V2[] = [[0, -0.004], [0.042, -0.004], [0.042, 0.004], [0.034, 0.01], [0.036, 0.015], [0.026, 0.021], [0.027, 0.026], [0.016, 0.032], [0, 0.033]];
    face.add(named(mesh(lathe(boot, 32).translate(s * 0.17, 0, 0), rubber()), `boot${s}`));
    const st = named(new THREE.Group(), `stick${s}`);
    st.position.set(s * 0.17, 0.018, 0);
    st.add(named(mesh(lathe([[0, 0], [0.0075, 0], [0.0065, 0.075], [0, 0.075]], 16), chrome()), `stickRod${s}`));
    st.add(named(mesh(lathe([[0, 0.066], [0.012, 0.068], [0.021, 0.08], [0.023, 0.093], [0.017, 0.107], [0, 0.112]], 28), plastic(0xd8362f, { roughness: 0.35 })), `stickKnob${s}`));
    setMM(st, { kind: 'lever' });
    face.add(st);
    sticks.push(st);
  }
  setMM(g, { kind: 'block' });
  return { group: g, sticks };
}

/** 매달린 카메라. 원점 = 줄 넷이 걸리는 귀의 높이 한가운데 */
function buildRig(): { group: THREE.Group; pan: THREE.Group; tilt: THREE.Group } {
  const root = named(new THREE.Group(), 'rig');
  const g = named(new THREE.Group(), 'rigBody'); // 1배 치수로 만들어 통째로 키운다
  g.scale.setScalar(K.RIG);
  root.add(g);
  const matCarbon = paint(0x39424c, { roughness: 0.35, metalness: 0.3 });
  const arms: THREE.BufferGeometry[] = [];
  const eyes: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const x = K.SX[k]! * K.EX0;
    const z = K.SZ[k]! * K.EZ0;
    arms.push(extrude(stadiumShape(0, 0, x, z, 0.017), 0.014, 0.003, 14).rotateX(PI / 2).translate(0, -0.02, 0));
    // 귀: 기둥 + 둥근 공(줄 끝 고리가 어느 쪽으로든 돈다)
    eyes.push(lathe([[0, -0.034], [0.012, -0.034], [0.012, -0.026], [0.007, -0.024], [0.007, -0.01], [0, -0.01]], 20).translate(x, 0, z));
    eyes.push(new THREE.SphereGeometry(0.0155, 24, 16).translate(x, 0, z));
  }
  arms.push(lathe([[0, -0.032], [0.05, -0.032], [0.05, -0.01], [0.045, -0.006], [0, -0.006]], 40));
  g.add(named(mesh(merge(arms), matCarbon), 'plate'));
  g.add(named(mesh(merge(eyes), steel()), 'eyes'));
  // 전지·무선 장치가 든 통
  const pod = lathe([[0, -0.03], [0.046, -0.03], [0.062, -0.042], [0.064, -0.05], [0.064, -0.082], [0.06, -0.084], [0.06, -0.09], [0.064, -0.092], [0.064, -0.13], [0.058, -0.142], [0.03, -0.152], [0, -0.152]].reverse() as V2[], 48);
  g.add(named(mesh(pod, paint(0xf2b619, { roughness: 0.35 })), 'pod'));
  setMM(root, { kind: 'lever' });

  // 옆으로 도는 고리 + 포크
  const pan = named(new THREE.Group(), 'pan');
  const fork: THREE.BufferGeometry[] = [lathe([[0, -0.186], [0.03, -0.186], [0.036, -0.18], [0.036, -0.164], [0.022, -0.158], [0.022, -0.146], [0, -0.146]], 40)];
  // 포크 윤곽(거꾸로 된 ㄷ자)
  const W = 0.105;
  const out: V2[] = [];
  const Y = -K.TILT0;
  for (let i = 0; i <= 10; i++) out.push([-0.094 + 0.022 * Math.cos(PI + (PI * i) / 10), Y + 0.022 * Math.sin(PI + (PI * i) / 10)]);
  out.push([-0.083, -0.225], [-0.066, -0.198], [0.066, -0.198], [0.083, -0.225]);
  for (let i = 0; i <= 10; i++) out.push([0.094 + 0.022 * Math.cos(PI + (PI * i) / 10), Y + 0.022 * Math.sin(PI + (PI * i) / 10)]);
  out.push([0.112, -0.21], [0.088, -0.182], [-0.088, -0.182], [-0.112, -0.21]);
  // 다리는 카메라 몸통(반폭 0.066) 바깥
  fork.push(extrude(shapeFrom(out), 0.034, 0.003, 8));
  pan.add(named(mesh(merge(fork), matCarbon), 'fork'));
  const caps: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) caps.push(lathe([[0, 0], [0.019, 0], [0.019, 0.006], [0.014, 0.01], [0, 0.01]], 28).rotateZ((-s * PI) / 2).translate(s * (W + 0.004), Y, 0));
  pan.add(named(mesh(merge(caps), steel()), 'tiltCaps'));
  setMM(pan, { kind: 'lever' });
  g.add(pan);

  // 위아래로 기우는 카메라(축 x, 원점이 축)
  const tilt = named(new THREE.Group(), 'tilt');
  tilt.position.y = Y;
  const body = [
    extrude(rrect(0.13, 0.112, 0.018), 0.2, 0.006, 8).translate(0, 0, -0.01),
    extrude(rrect(0.1, 0.022, 0.009), 0.11, 0.004, 8).translate(0, 0.0635, -0.02)
  ];
  tilt.add(named(mesh(merge(body), paint(0x2b323a, { roughness: 0.4, metalness: 0.15 })), 'camBody'));
  tilt.add(named(mesh(lathe(rodProfile(0.013, -0.108, 0.108, 0.001, 0.001), 24).rotateZ(PI / 2), steel()), 'tiltAxle'));
  const barrel = latheZ([[0, 0.085], [0.05, 0.085], [0.05, 0.11], [0.046, 0.112], [0.046, 0.118], [0.05, 0.12], [0.05, 0.138], [0.044, 0.142], [0.044, 0.15], [0.058, 0.17], [0.06, 0.2], [0.055, 0.2], [0.048, 0.168], [0, 0.166]], 48);
  tilt.add(named(mesh(barrel, darkSteel()), 'lensBarrel'));
  const ring = latheZ(tubeProfile(0.048, 0.0525, 0.123, 0.135, 0.001), 48);
  tilt.add(named(mesh(ring, paint(0xf2b619)), 'focusRing'));
  const gp: V2[] = [[0, 0.16], [0.046, 0.16]];
  for (let i = 0; i <= 8; i++) gp.push([0.046 * Math.cos((PI / 2) * (i / 8)), 0.168 + 0.014 * Math.sin((PI / 2) * (i / 8))]);
  tilt.add(named(mesh(latheZ(gp, 40), paint(0x3f6fb5, { roughness: 0.06, metalness: 0.5 })), 'lensGlass'));
  tilt.add(named(mesh(new THREE.SphereGeometry(0.008, 16, 12).translate(0.035, 0.0745, 0.02), glow(0xff3b30, 1.2)), 'recLamp'));
  setMM(tilt, { kind: 'lever' });
  pan.add(tilt);
  return { group: root, pan, tilt };
}

/** +Y 로 향하는 화살(길이 len, 끝이 원점) */
function arrowGeo(len: number, r: number): THREE.BufferGeometry {
  const hh = r * 4.4;
  return merge([lathe([[0, -len], [r, -len], [r, -hh], [0, -hh]], 20), lathe([[0, -hh], [r * 2.5, -hh], [0, 0]], 28)]);
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: K.P3;
  follow?: boolean;
  /** 감는 중 / 푸는 중에만 */
  when?: 1 | -1;
}

export default function buildD181(): ModernModel {
  const g = new THREE.Group();
  const floor = floorStand(3.5, 2.8);
  floor.position.z = -0.24; // 뒤 관중석 −1.58 ~ 앞 감개 받침 1.08
  g.add(floor, buildField());

  // ───────────── 네 귀퉁이(고정) ─────────────
  const corner = buildCorner();
  for (let k = 0; k < 4; k++) {
    const c = k === 3 ? corner : corner.clone();
    c.name = `corner${k}`;
    c.scale.set(K.SX[k]!, 1, K.SZ[k]!);
    setMM(c, { kind: 'block' });
    g.add(c);
  }

  // ───────────── 감개·도르래·줄 ─────────────
  const COL_REST = new THREE.Color(0x2a2f36);
  const COL_IN = new THREE.Color(0x1f74e0);
  const COL_OUT = new THREE.Color(0xf0800f);
  const matCable = [0, 1, 2, 3].map(() => paint(0x2a2f36, { roughness: 0.5, metalness: 0.1 }));
  const dp = drumParts();
  const matDrum = aluminum({ color: 0xc9d0d7, roughness: 0.42 });
  const matMark = paint(0xe0392e);
  const matSheave = paint(0xf2b619, { roughness: 0.4 });
  const matBlock = paint(0x56616d, { roughness: 0.45, metalness: 0.35 });
  const matFit = steel();
  const sheave = sheaveGeo();
  const block = blockGeo();
  const SEG = 48; //  감개 한 바퀴 나눔
  const TURNS = 4.5;
  const RAD = 8;
  const ARC_SEG = 72;
  const cyl = new THREE.CylinderGeometry(K.CR, K.CR, 1, 14).translate(0, 0.5, 0);
  const fit = lathe([[0, 0.008], [0.0125, 0.012], [0.0145, 0.022], [0.0145, 0.05], [0.0105, 0.066], [0, 0.066]], 20);

  const drums: THREE.Group[] = [];
  const coils: THREE.Mesh[] = [];
  const heads: THREE.Group[] = [];
  const wheels: THREE.Mesh[] = [];
  const arcs: THREE.Mesh[] = [];
  const rises: THREE.Mesh[] = [];
  const frees: THREE.Mesh[] = [];
  const fits: THREE.Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    const s = K.SX[k]!;
    const x = s * DX;
    const z = K.SZ[k]! * K.VZ;
    const m = matCable[k]!;
    const d = named(new THREE.Group(), `drum${k}`);
    d.position.set(x, K.DRUM_Y, z);
    d.add(named(mesh(dp.body, matDrum), `drumBody${k}`), named(mesh(dp.mark, matMark), `drumMark${k}`));
    // 감긴 줄: 감개에 붙어 함께 돈다. 떠나는 자리(안쪽 옆)의 각에서 거꾸로 감아 온다
    const out = s > 0 ? PI : 0;
    const helix = new EvenCurve((t) => {
      const w = t * TURNS;
      const a = out - s * w * K.TAU;
      return v3(K.RD * Math.cos(a), K.RD * Math.sin(a), K.wrapZ(w));
    });
    const coil = named(mesh(new THREE.TubeGeometry(helix, SEG * TURNS, K.CR, RAD), m), `coil${k}`);
    d.add(coil);
    // 줄 첫 끝을 감개에 눌러 고정한 쇠
    d.add(named(mesh(extrude(rrect(0.024, 0.036, 0.005), 0.02, 0.003, 6).translate(-s * (K.RD + 0.001), 0, K.wrapZ(0) + 0.001), matFit), `coilClamp${k}`));
    setMM(d, { kind: 'wheel', axis: 'z', r: K.RD });
    g.add(d);
    drums.push(d);
    coils.push(coil);

    const h = named(new THREE.Group(), `block${k}`);
    h.position.set(s * K.VX, K.HS, z);
    h.add(named(mesh(block, matBlock), `blockFrame${k}`));
    const w = named(mesh(sheave, matSheave), `sheave${k}`);
    w.position.x = K.RS;
    setMM(w, { kind: 'wheel', axis: 'z', r: K.RS });
    h.add(w);
    const arc = new EvenCurve((t) => v3(K.RS + K.RS * Math.cos(PI - t * PI), K.RS * Math.sin(PI - t * PI), 0));
    const am = named(mesh(new THREE.TubeGeometry(arc, ARC_SEG, K.CR, RAD), m), `arc${k}`);
    h.add(am);
    setMM(h, { kind: 'lever' });
    g.add(h);
    heads.push(h);
    wheels.push(w);
    arcs.push(am);

    const r = named(mesh(cyl, m), `rise${k}`);
    const f = named(mesh(cyl, m), `cable${k}`);
    const e = named(mesh(fit, matFit), `cableEnd${k}`);
    g.add(r, f, e);
    rises.push(r);
    frees.push(f);
    fits.push(e);
  }
  const dirV = new THREE.Vector3();
  const setBar = (m: THREE.Mesh, a: K.P3, b: K.P3): void => {
    dirV.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dirV.length();
    m.position.set(a[0], a[1], a[2]);
    m.quaternion.setFromUnitVectors(UP, dirV.divideScalar(len));
    m.scale.y = len;
  };

  // ───────────── 조종대와 조종 전선 ─────────────
  const desk = buildDesk();
  g.add(desk.group);
  {
    const wires: THREE.BufferGeometry[] = [];
    const wy = FLOOR + 0.007;
    const curve = (pts: THREE.Vector3[]): THREE.BufferGeometry => {
      const p = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 0; i + 1 < pts.length; i++) p.add(new THREE.LineCurve3(pts[i]!, pts[i + 1]!));
      return new THREE.TubeGeometry(p, 110, 0.007, 6);
    };
    /** 꺾이는 모서리를 둥글게 한 바닥 길 */
    const round = (pts: THREE.Vector3[], r: number): THREE.Vector3[] => {
      const o: THREE.Vector3[] = [pts[0]!];
      for (let i = 1; i + 1 < pts.length; i++) {
        const c = pts[i]!;
        const a = pts[i - 1]!.clone().sub(c).setLength(r).add(c);
        const b = pts[i + 1]!.clone().sub(c).setLength(r).add(c);
        for (let j = 0; j <= 6; j++) {
          const t = j / 6;
          o.push(a.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(c, 2 * t * (1 - t)).addScaledVector(b, t * t));
        }
      }
      o.push(pts[pts.length - 1]!);
      return o;
    };
    const mz = K.VZ - 0.3;
    for (const s of [-1, 1]) {
      const bx = s * (DX - 0.09);
      const end = [v3(s * 1.2, wy, 0), v3(s * 1.2, 0.3, 0), v3(bx, 0.33, 0)];
      const at = (z: number): THREE.Vector3[] => end.map((p) => v3(p.x, p.y, z));
      wires.push(curve(round([v3(s * 0.2, wy, DESK_Z), v3(s * 1.1, wy, DESK_Z), v3(s * 1.1, wy, mz),...at(mz)], 0.035)));
      wires.push(curve(round([v3(s * 1.1, wy, mz + 0.06), v3(s * 1.1, wy, -mz),...at(-mz)], 0.035)));
    }
    const wm = named(mesh(merge(wires), rubber({ color: 0x30353c })), 'controlWires');
    setMM(wm, { kind: 'block' });
    g.add(wm);
  }

  // ───────────── 매달린 카메라 ─────────────
  const rig = buildRig();
  g.add(rig.group);

  // ───────────── 힘 화살표: 손(보라)·무게(초록) ─────────────
  const matHand = glow(PURPLE, 0.8);
  const hands = [0, 1].map((i) => {
    const h = named(new THREE.Group(), `handForce${i}`);
    h.add(mesh(arrowGeo(0.15, 0.013), matHand));
    h.position.set(0, 0.091, 0);
    quiet(h);
    setMM(h, { kind: 'arrow' });
    desk.sticks[i]!.add(h);
    return h;
  });
  const weight = named(new THREE.Group(), 'weightForce');
  {
    // 카메라 한가운데에서 시작해 아래로. 몸통에 가려지지 않게 깊이 검사를 끄고 나중에 그린다
    const wm = glow(0x12b886, 0.6);
    wm.depthTest = false;
    wm.depthWrite = false;
    const a = mesh(arrowGeo(0.36, 0.015).rotateX(PI), wm);
    a.renderOrder = 6;
    weight.add(a);
    weight.position.set(0, -0.78, 0);
    quiet(weight);
    setMM(weight, { kind: 'arrow' });
    rig.group.add(weight);
  }

  // ───────────── 지시선 끝 ─────────────
  const FR = 3; // 앞 오른쪽
  const FL = 2;
  const tDrum = tip('tipDrum', g, DX + 0.02, K.DRUM_Y + 0.138, K.VZ + 0.092);
  const tMotor = tip('tipMotor', g, DX - 0.03, K.DRUM_Y + 0.066, K.VZ - 0.3);
  const tTowerL = tip('tipTowerL', g, -TX, 1.1, K.VZ + TW + 0.006);
  const tSheave = tip('tipSheave', heads[FL]!, K.RS, 0.088, 0.016);
  const tDesk = tip('tipDesk', desk.group, 0.2, 0.39, 0.12);
  const tRise = tip('tipRise', g, K.VX, 1.16, K.VZ + K.CR);
  const tCable = tip('tipCable', g, 0, 0, 0);
  const tCableF = tip('tipCableF', g, 0, 0, 0);
  const tCam = tip('tipCam', rig.tilt, -0.066, 0.02, 0);
  const tCamR = tip('tipCamR', rig.tilt, 0.066, 0.02, 0);
  const tPlate = tip('tipPlate', rig.group, 0.052, -0.022, 0.054);
  const tWeight = tip('tipWeight', rig.group, 0, -0.67, 0.016);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '도르래', target: tSheave, k: 0.74, p: [-1.12, 2.3, 0.95] },
    { st: 0, text: '줄', target: tCable, k: 0.74, p: [0.5, 2.06, 0.3] },
    { st: 0, text: '기둥', target: tTowerL, k: 0.74, p: [-1.02, 1.64, 1.0] },
    { st: 0, text: '감개', target: tDrum, k: 0.74, p: [0.92, 0.62, 1.1] },
    { st: 0, text: '조종대', target: tDesk, k: 0.74, p: [0.56, 0.28, 1.12] },
    { st: 0, text: '카메라', target: tCam, k: 0.74, p: [-0.48, -0.42, 0.2], follow: true },
    { st: 1, text: '감개', target: tDrum, k: 0.56, p: [0.93, 0.28, 1.12] },
    { st: 1, text: '모터', target: tMotor, k: 0.56, p: [0.88, 0.56, 0.9] },
    { st: 1, text: '감는 중', target: tRise, k: 0.56, p: [0.92, 1.26, 1.0], when: 1 },
    { st: 1, text: '푸는 중', target: tRise, k: 0.56, p: [0.92, 1.26, 1.0], when: -1 },
    { st: 1, text: '카메라', target: tCamR, k: 0.56, p: [0.4, -0.38, 0.1], follow: true },
    { st: 2, text: '줄', target: tCableF, k: 0.5, p: [0.62, -0.06, 0.2], follow: true },
    { st: 2, text: '받침판', target: tPlate, k: 0.5, p: [0.4, -0.24, 0.2], follow: true },
    { st: 2, text: '카메라', target: tCam, k: 0.5, p: [-0.48, -0.42, 0.1], follow: true },
    { st: 2, text: '무게', target: tWeight, k: 0.5, p: [0.38, -0.72, 0.1], follow: true }
  ];
  const wraps: THREE.Group[] = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.p);
    (td.follow === true ? rig.group : g).add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  let posV = 50;
  let hgtV = 50;
  let cur: K.P3 = K.pathOf(0);
  let vel: K.P3 = [0, 0, 0]; // 조작 중 움직이는 빠르기
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  const E = 0.02;
  const here = (): K.P3 => (mode === 'auto' ? K.pathOf(tm) : cur);
  const velocity = (): K.P3 => {
    if (mode !== 'auto') return vel;
    const a = K.pathOf(tm - E);
    const b = K.pathOf(tm + E);
    return [(b[0] - a[0]) / (2 * E), (b[1] - a[1]) / (2 * E), (b[2] - a[2]) / (2 * E)];
  };
  const states: K.CableState[] = [];
  const armUp = new THREE.Vector3();

  const apply = (): void => {
    const p = here();
    const v = velocity();
    rig.group.position.set(p[0], p[1], p[2]);
    const a = K.aim(p);
    rig.pan.rotation.y = a.pan;
    rig.tilt.rotation.x = a.tilt;
    const ahead: K.P3 = [p[0] + v[0] * E, p[1] + v[1] * E, p[2] + v[2] * E];
    let rateFR = 0;
    for (let k = 0; k < 4; k++) {
      const s = K.SX[k]!;
      const c = K.cable(p, k);
      states[k] = c;
      const rate = (c.len - K.cable(ahead, k).len) / E; // + 감는 중
      if (k === FR) rateFR = rate;
      const mix = K.clamp(Math.abs(rate) / 0.05, 0, 1);
      const mat = matCable[k]!;
      mat.color.copy(COL_REST).lerp(rate > 0 ? COL_IN : COL_OUT, mix);
      mat.emissive.copy(mat.color).multiplyScalar(0.55 * mix);
      // 감개: 오른쪽은 반시계로 돌면 감긴다(안쪽 옆이 내려간다), 왼쪽은 거울
      drums[k]!.rotation.z = s * c.turns * K.TAU;
      coils[k]!.geometry.setDrawRange(0, Math.ceil(c.turns * SEG) * RAD * 6);
      const z = K.SZ[k]! * K.VZ;
      setBar(rises[k]!, [s * K.VX, K.DRUM_Y, z + K.wrapZ(c.turns)], [s * K.VX, K.HS + 0.002, z]);
      heads[k]!.rotation.y = Math.atan2(-c.dz, c.dx);
      wheels[k]!.rotation.z = -c.len / K.RS; // 풀려 나가면(길어지면) 윗면이 카메라 쪽으로 간다
      arcs[k]!.geometry.setDrawRange(0, Math.ceil(((PI - c.beta) / PI) * ARC_SEG) * RAD * 6);
      setBar(frees[k]!, c.leave, c.eye);
      const e = fits[k]!;
      e.position.set(...c.eye);
      dirV.set(c.leave[0] - c.eye[0], c.leave[1] - c.eye[1], c.leave[2] - c.eye[2]).normalize();
      e.quaternion.setFromUnitVectors(UP, dirV);
    }
    const cF = states[FR]!;
    const cB = states[1]!;
    tCable.position.set(cB.leave[0] * 0.6 + cB.eye[0] * 0.4, cB.leave[1] * 0.6 + cB.eye[1] * 0.4, cB.leave[2] * 0.6 + cB.eye[2] * 0.4);
    const u = Math.min(1, 0.36 / cF.free);
    tCableF.position.set(cF.eye[0] + (cF.leave[0] - cF.eye[0]) * u, cF.eye[1] + (cF.leave[1] - cF.eye[1]) * u, cF.eye[2] + (cF.leave[2] - cF.eye[2]) * u);

    // 조종대: 왼쪽 막대 = 위아래(뒤로 당기면 위), 오른쪽 막대 = 옆·앞뒤
    const lean = 0.42;
    const push = (q: number): number => K.clamp(q / 0.35, -1, 1) * lean;
    const [s0, s1] = desk.sticks as [THREE.Group, THREE.Group];
    s0.rotation.set(push(v[1]), 0, 0);
    s1.rotation.set(push(v[2]), 0, -push(v[0]));
    const pushArrow = (i: number, x: number, z: number): void => {
      const n = Math.hypot(x, z);
      hands[i]!.visible = n > 0.06;
      if (n <= 0.06) return;
      armUp.set(x / n, 0, z / n);
      hands[i]!.quaternion.setFromUnitVectors(UP, armUp);
      hands[i]!.position.set((-x / n) * 0.026, 0.091, (-z / n) * 0.026);
    };
    pushArrow(0, 0, v[1]);
    pushArrow(1, v[0], v[2]);
    weight.visible = stage === 2;
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      wraps[i]!.visible = td.st === stage && (td.when === undefined || (Math.abs(rateFR) > 0.03 && Math.sign(rateFR) === td.when));
    }
  };

  /** 정지 단추를 누르면 update 가 오지 않으므로, 멈춘 것을 알아채면 목표 자리로 바로 간다 */
  const settle = (): void => {
    if (mode === 'auto' || !stopped()) return;
    if (mode === 'return') mode = 'auto';
    else {
      const to = K.ctlPos(posV, hgtV);
      if (to.every((q, i) => q === cur[i]) && vel.every((q) => q === 0)) return;
      cur = to;
    }
    vel = [0, 0, 0];
    apply();
  };
  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const m = (q: number): string => `${(q * K.M_PER).toFixed(1)}m`;
  const notes = (): MovementNote[] => {
    settle();
    const out: MovementNote[] = [];
    out.push({ label: '앞 왼쪽 줄', value: m(states[2]!.free) });
    out.push({ label: '앞 오른쪽 줄', value: m(states[3]!.free) });
    out.push({ label: '뒤 왼쪽 줄', value: m(states[0]!.free) });
    out.push({ label: '뒤 오른쪽 줄', value: m(states[1]!.free) });
    const principle = [
      '네 줄의 길이가 카메라 자리를 정해요.',
      '감개가 줄을 감으면 카메라가 그 쪽으로 옮겨가요.',
      '줄은 카메라 무게로 항상 팽팽해요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '파란 줄 = 감겨서 짧아지는 줄, 주황 줄 = 풀려서 길어지는 줄. 넷이 함께 감으면 카메라가 위로 올라가요.' });
    if (stage === 2) out.push({ label: '메모', value: '초록 화살표 = 카메라의 무게. 보라색 화살표 = 조종 막대를 미는 손의 힘.' });
    else out.push({ label: '메모', value: '보라색 화살표 = 조종 막대를 미는 손의 힘. 컴퓨터가 네 감개를 얼마나 돌릴지 셈해요.' });
    out.push({ label: '메모', value: '작은 경기장으로 치고 셈한 길이예요. 감개·도르래·카메라는 잘 보이게 실물보다 훨씬 크게 그렸어요.' });
    return out;
  };

  const VIEW0 = { pos: [0.45, 2.65, 4.6] as K.P3, target: [0, 1.0, -0.1] as K.P3 };
  const follow: K.P3 = [0, 0, 0];
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '네 줄의 길이가 카메라 자리를 정해요.', view: VIEW0 },
      { id: 'spool', label: '감개', hint: '감개가 줄을 감으면 카메라가 그 쪽으로 옮겨가요.', view: { pos: [0.1, 1.55, 3.3], target: [0.42, 0.8, 0.3] } },
      { id: 'line', label: '줄', hint: '줄은 카메라 무게로 항상 팽팽해요.', view: { pos: [0.35, 0.2, 2.0], target: [0, -0.3, 0] } }
    ],
    setStage,
    controls: [
      { id: 'pos', label: '자리', min: 0, max: 100, step: 5, value: 50, unit: '%' },
      { id: 'height', label: '높이', min: 0, max: 100, step: 5, value: 50, unit: '%' }
    ],
    presets: [
      { label: '왼쪽', values: { pos: 0 } },
      { label: '가운데', values: { pos: 50 } },
      { label: '오른쪽', values: { pos: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id === 'pos') posV = K.clamp(v, 0, 100);
      else if (id === 'height') hgtV = K.clamp(v, 0, 100);
      else return;
      if (mode === 'auto') cur = K.pathOf(tm);
      mode = 'manual';
      if (stopped()) {
        cur = K.ctlPos(posV, hgtV);
        vel = [0, 0, 0];
      }
      apply();
    },
    resetControls(): void {
      posV = 50;
      hgtV = 50;
      if (mode === 'auto') return;
      mode = stopped() ? 'auto' : 'return';
      apply();
    },
    isManual: () => {
      settle();
      return mode === 'manual';
    },
    followPoint: () => {
      settle();
      if (stage !== 2) return null;
      const p = here();
      follow[0] = p[0];
      follow[1] = p[1];
      follow[2] = p[2];
      return follow;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const st = dt * speed;
      tm += st;
      if (mode !== 'auto' && st !== 0) {
        const goal = mode === 'return' ? K.pathOf(tm) : K.ctlPos(posV, hgtV);
        const d: K.P3 = [goal[0] - cur[0], goal[1] - cur[1], goal[2] - cur[2]];
        const dist = Math.hypot(...d);
        const h = Math.abs(st);
        // 멀면 일정한 빠르기로, 가까워지면 천천히 멎는다
        const step = Math.min(dist, Math.max(Math.min(0.75 * h, dist * (1 - Math.exp(-3 * h))), 0.03 * h));
        const f = dist > 1e-6 ? step / dist : 0;
        const nv: K.P3 = [(d[0] * f) / h, (d[1] * f) / h, (d[2] * f) / h];
        const ease = 1 - Math.exp(-10 * h);
        vel = dist <= 1e-6 ? [0, 0, 0] : [vel[0] + (nv[0] - vel[0]) * ease, vel[1] + (nv[1] - vel[1]) * ease, vel[2] + (nv[2] - vel[2]) * ease];
        cur = f >= 1 ? goal : [cur[0] + d[0] * f, cur[1] + d[1] * f, cur[2] + d[2] * f];
        if (mode === 'return' && dist < 0.02) mode = 'auto';
      }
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
