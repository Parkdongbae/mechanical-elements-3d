// 424 사각 피스톤 기관 — 네모 실린더 A 속에서 가로 피스톤 B 는 좌우로, 그 속의 세로 피스톤 C 는 위아래로 미끄러진다.
// C 가 원을 그리며 평행 이동하고 C 가운데 손목 a 가 주축 b 의 크랭크를 사점 없이 돌린다(반시계).
// 검은 구멍 넷이 번갈아 새 증기(흰빛)·배기(회색)로 바뀌고, 흰 방이 늘 넓어지는 쪽이다. 앞 덮개를 뗀 정면.
// 설계표 docs/mm507-sheets/424.md · 키트 kit/k424.ts. 크랭크 각 θ(t) 하나만 시간표.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { K424, dots424, frame424, placeDots424, state424, type P3 } from '../kit/k424';
import { brass, castIron, chrome, copper, darkSteel, ghost, glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const PI = Math.PI;

function boxG(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** z 방향 원기둥(반지름 r, z0 ~ z1), 중심 (cx, cy) */
function zRodG(r: number, z0: number, z1: number, cx = 0, cy = 0, seg = 32): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(PI / 2).translate(cx, cy, (z0 + z1) / 2);
}

function slab(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  return extrude(shape, z1 - z0, 0, 24).translate(0, 0, (z0 + z1) / 2);
}

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};

/** 실린더 A 바깥 윤곽(위 두 모서리 반지름 0.12 둥근 8 점) */
const A_OUT: V2[] = [
  [-1.15, 0.4],
  [1.15, 0.4],
  [1.15, 1.98],
  [1.115, 2.065],
  [1.03, 2.1],
  [-1.03, 2.1],
  [-1.115, 2.065],
  [-1.15, 1.98]
];

/** A 벽 모양(안 구멍 x −1.05~1.05, y 0.50~2.00) */
function aShape(): THREE.Shape {
  const s = shapeFrom(A_OUT);
  s.holes.push(pathFrom([[-1.05, 0.5], [1.05, 0.5], [1.05, 2.0], [-1.05, 2.0]]));
  return s;
}

/** 뒤 덮개 모양(같은 윤곽, 주축이 지나는 구멍 0.052) */
function coverShape(): THREE.Shape {
  const s = shapeFrom(A_OUT);
  s.holes.push(circlePath(K424.B[0], K424.B[1], 0.052));
  return s;
}

/** 원판(가운데 구멍 rIn) — 크랭크 양 끝 원판이 축·손목을 구멍(0.052·0.042)으로만 꿰는다 */
function ringS(cx: number, cy: number, rOut: number, rIn: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(cx, cy, rOut, 0, PI * 2, false);
  s.holes.push(circlePath(cx, cy, rIn));
  return s;
}

/** 꺾은선 관(굽은 곳 반지름 bendR). 반투명 — 안쪽 면을 뒤집어 더해 속이 보이게 */
function pipe(pts: P3[], r: number, bendR: number, mat: THREE.MeshStandardMaterial, name: string): THREE.Mesh {
  const path = new THREE.CurvePath<THREE.Vector3>();
  let cur = new THREE.Vector3(...pts[0]!);
  for (let i = 1; i < pts.length - 1; i++) {
    const b = new THREE.Vector3(...pts[i]!);
    const d1 = b.clone().sub(new THREE.Vector3(...pts[i - 1]!)).normalize();
    const d2 = new THREE.Vector3(...pts[i + 1]!).sub(b).normalize();
    const rr = Math.min(bendR, b.clone().sub(new THREE.Vector3(...pts[i - 1]!)).length() * 0.49, new THREE.Vector3(...pts[i + 1]!).sub(b).length() * 0.49);
    const p1 = b.clone().addScaledVector(d1, -rr);
    const p2 = b.clone().addScaledVector(d2, rr);
    path.add(new THREE.LineCurve3(cur, p1));
    path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2));
    cur = p2;
  }
  path.add(new THREE.LineCurve3(cur, new THREE.Vector3(...pts[pts.length - 1]!)));
  const tube = new THREE.TubeGeometry(path, 96, r, 16, false);
  const inner = new THREE.TubeGeometry(path, 96, r - 0.008, 16, false);
  const idx = inner.getIndex()!;
  for (let i = 0; i < idx.count; i += 3) {
    const t = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, t);
  }
  const nor = inner.getAttribute('normal');
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
  mat.transparent = true;
  mat.opacity = 0.5;
  mat.depthWrite = false;
  mat.side = THREE.DoubleSide;
  const m = mesh(merge([tube, inner]), mat);
  m.castShadow = false;
  return named(m, name);
}

export default function buildM424(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 받침 띠(고정) ──
  g.add(named(mesh(boxG(-1.25, 1.25, 0.18, 0.4, -0.215, 0.15), castIron()), 'plinth'));

  // ── 실린더 A 벽 + 앞면 단면색(주홍) ──
  const cylA = new THREE.Group();
  cylA.name = 'cylinderA';
  cylA.add(named(mesh(slab(aShape(), -0.155, 0.15), castIron()), 'cylinderWall'));
  const cylFace = mesh(new THREE.ShapeGeometry(aShape()), paint(0xd2552e));
  cylFace.position.z = 0.152;
  cylA.add(named(cylFace, 'cylinderFace'));
  g.add(cylA);

  // ── 뒤 덮개(앞면 밝은 회색) + 베어링 보스(구멍 0.052, 뒤로 나옴) ──
  const back = new THREE.Group();
  back.name = 'backCover';
  back.add(named(mesh(slab(coverShape(), -0.215, -0.155), castIron()), 'backPlate'));
  const backFace = mesh(new THREE.ShapeGeometry(coverShape()), paint(0x8a8f96));
  backFace.position.z = -0.1545;
  back.add(named(backFace, 'backFace'));
  const bossS = new THREE.Shape();
  bossS.absarc(K424.B[0], K424.B[1], 0.1, 0, PI * 2, false);
  bossS.holes.push(circlePath(K424.B[0], K424.B[1], 0.052));
  back.add(named(mesh(slab(bossS, -0.25, -0.215), castIron()), 'backBoss'));
  g.add(back);

  // ── 증기 구멍 넷: 검은 판 + 그 위 빛판(새 증기 흰빛 / 배기 회색, 열림 f) ──
  const makePort = (k: 'L' | 'R' | 'T' | 'B'): THREE.Mesh => {
    const [x0, x1, y0, y1] = K424.PORTS[k];
    g.add(named(mesh(boxG(x0, x1, y0, y1, -0.1515, -0.1505), paint(0x111111)), `port${k}`));
    const gm = glow(0xffffff, 0.9);
    gm.transparent = true;
    gm.depthWrite = false;
    const plate = mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), gm);
    plate.castShadow = false;
    plate.receiveShadow = false;
    plate.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.149);
    plate.visible = false;
    g.add(named(plate, `portGlow${k}`));
    return plate;
  };
  const glows = { L: makePort('L'), R: makePort('R'), T: makePort('T'), B: makePort('B') };

  // ── 가로 피스톤 B(파랑 네모 틀) ──
  const pistonB = frame424();
  g.add(pistonB);

  // ── 세로 피스톤 C(놋쇠 반투명 0.6 — 뒤의 크랭크가 비치게) + 앞면 테두리 ──
  const pistonC = new THREE.Group();
  pistonC.name = 'pistonC';
  const cS = shapeFrom([
    [-K424.C_HALF[0], -K424.C_HALF[1]],
    [K424.C_HALF[0], -K424.C_HALF[1]],
    [K424.C_HALF[0], K424.C_HALF[1]],
    [-K424.C_HALF[0], K424.C_HALF[1]]
  ]);
  cS.holes.push(circlePath(0, 0, 0.042));
  const cMat = brass();
  cMat.transparent = true;
  cMat.opacity = 0.6;
  cMat.depthWrite = false;
  pistonC.add(named(mesh(slab(cS, -0.08, 0.145), cMat), 'pistonCBody'));
  const W = K424.C_HALF[0] + 0.006;
  const H = K424.C_HALF[1] + 0.006;
  const edge = merge([
    boxG(-W, W, H - 0.012, H, 0.145, 0.147),
    boxG(-W, W, -H, -H + 0.012, 0.145, 0.147),
    boxG(-W, -W + 0.012, -H, H, 0.145, 0.147),
    boxG(W - 0.012, W, -H, H, 0.145, 0.147)
  ]);
  pistonC.add(named(mesh(edge, paint(0x8a6a1c)), 'pistonCEdge'));
  g.add(pistonC);

  // ── 주축 b(뒤 끝은 보스 뒷면보다 0.005 안쪽) ──
  const shaftB = named(mesh(zRodG(0.05, -0.245, -0.085, K424.B[0], K424.B[1]), steel()), 'shaftB');
  g.add(shaftB);

  // ── 크랭크 팔(그룹 위치 b, rotation.z = θ) + 노란 표시 ──
  const crankArm = new THREE.Group();
  crankArm.name = 'crankArm';
  crankArm.position.set(K424.B[0], K424.B[1], 0);
  // 팔 상자는 b 쪽 원판(0.07) 안쪽에서 시작해 축(0.05)과 겹치지 않는다
  const arm = merge([boxG(0.052, 0.3, -0.05, 0.05, -0.14, -0.09), slab(ringS(0, 0, 0.07, 0.052), -0.14, -0.09), slab(ringS(0.3, 0, 0.06, 0.042), -0.14, -0.09)]);
  crankArm.add(named(mesh(arm, steel()), 'crankArmBody'));
  crankArm.add(named(mesh(boxG(0.13, 0.17, -0.01, 0.01, -0.09, -0.086), paint(0xf2b619)), 'crankMark'));
  g.add(crankArm);

  // ── 손목 a(앞 끝이 C 앞면보다 0.005 나옴) ──
  const wristA = named(mesh(zRodG(0.04, -0.14, 0.15), chrome()), 'wristA');
  g.add(wristA);

  // ── 방 색판 넷(얇은 판, 매 프레임 크기·위치·재질) ──
  const chamber = (name: string): THREE.Mesh => {
    const m = mesh(new THREE.PlaneGeometry(1, 1), ghost(0xffffff, 0.45));
    m.castShadow = false;
    m.receiveShadow = false;
    m.visible = false;
    return named(m, name);
  };
  const chL = chamber('chamberL');
  const chR = chamber('chamberR');
  const chT = chamber('chamberT');
  const chBt = chamber('chamberBt');
  g.add(chL, chR, chT, chBt);

  // ── 증기 들어오는 관(구리) · 배기 관(짙은 강재) — 반투명 0.5 ──
  g.add(pipe([[0.75, 2.75, -0.185], [0.75, 2.1, -0.185]], 0.03, 0.08, copper(), 'steamInlet'));
  g.add(pipe([[-1.15, 0.8, -0.185], [-1.45, 0.8, -0.185], [-1.45, 0.42, -0.185]], 0.03, 0.08, darkSteel(), 'exhaustPipe'));

  // ── 증기 점: 방 넷(흰/회색 쌍, 4 점씩 한 줄) + 들어옴·배기(늘 보임) ──
  const ROWS = [1.1, 1.2, 1.3, 1.4];
  const COLS = [-0.18, -0.06, 0.06, 0.18];
  const line = (white: boolean, offs: number[]): { group: THREE.Group; dots: THREE.Mesh[] } =>
    dots424(white ? 0xffffff : 0xb8bcc2, 4, offs);
  const dLw = line(true, ROWS);
  const dLg = line(false, ROWS);
  const dRw = line(true, ROWS);
  const dRg = line(false, ROWS);
  const dTw = line(true, COLS);
  const dTg = line(false, COLS);
  const dBw = line(true, COLS);
  const dBg = line(false, COLS);
  const dIn = dots424(0xffffff, 4);
  const dOut = dots424(0xb8bcc2, 4);
  g.add(dLw.group, dLg.group, dRw.group, dRg.group, dTw.group, dTg.group, dBw.group, dBg.group, dIn.group, dOut.group);

  // ── 피스톤 방향 화살표 둘(노랑, +x 자세로 만들고 rotation 으로 돌린다) ──
  const mkArrow = (name: string): THREE.Group => {
    const a = new THREE.Group();
    a.name = name;
    const mat = paint(0xf2b619);
    a.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 12).rotateZ(-PI / 2), mat));
    a.add(mesh(new THREE.ConeGeometry(0.05, 0.1, 16).rotateZ(-PI / 2).translate(0.16, 0, 0), mat));
    a.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
      o.castShadow = false;
    });
    setMM(a, { kind: 'arrow' });
    return a;
  };
  const arrowB = mkArrow('arrowB');
  const arrowC = mkArrow('arrowC');
  g.add(arrowB, arrowC);
  const rot = rotArrow(0.12, true);
  rot.position.set(K424.B[0], K424.B[1], 0.17);
  g.add(rot);

  // ── 이름표 9(설계표 이름표 표 그대로) ──
  g.add(
    leaderTo(tag('A 실린더', v(0.2, 2.4, 0.4)), 'cylinderA'),
    leaderTo(tag('B 가로 피스톤', v(-1.1, 2.42, 0.4)), 'pistonB'),
    leaderTo(tag('C 세로 피스톤', v(1.2, 0.25, 0.4)), 'pistonC'),
    leaderTo(tag('a 크랭크 손목', v(1.3, 1.62, 0.4)), 'wristA'),
    leaderTo(tag('b 주축', v(-1.45, 0.95, 0.4)), 'shaftB'),
    leaderTo(tag('증기 포트', v(1.4, 2.3, 0.4)), 'portR'),
    leaderTo(tag('증기 들어옴', v(1.2, 2.8, 0.4)), 'steamInlet'),
    leaderTo(tag('배기', v(-1.45, 0.25, 0.4)), 'exhaustPipe'),
    leaderTo(tag('크랭크 팔', v(-1.45, 1.55, 0.4)), 'crankArm')
  );

  // ── 자세·상태: 시간 t 만의 닫힌 식(누적 오차 없음) ──
  let st = state424(0);
  const setChamber = (c: THREE.Mesh, x0: number, x1: number, y0: number, y1: number, fresh: boolean): void => {
    c.scale.set(Math.max(x1 - x0, 0.005), Math.max(y1 - y0, 0.005), 1);
    c.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.153);
    const m = c.material as THREE.MeshStandardMaterial;
    if (fresh) {
      m.color.setHex(0xffffff);
      m.emissive.setHex(0xffffff);
      m.emissiveIntensity = 0.4;
    } else {
      m.color.setHex(0x2f3e55);
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    }
  };
  const setGlow = (plate: THREE.Mesh, fresh: boolean, f: number): void => {
    if (f <= 0.02) {
      plate.visible = false;
      return;
    }
    plate.visible = true;
    const m = plate.material as THREE.MeshStandardMaterial;
    if (fresh) {
      m.color.setHex(0xffffff);
      m.emissive.setHex(0xffffff);
      m.emissiveIntensity = 0.9;
    } else {
      m.color.setHex(0x7a8696);
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    }
    m.opacity = f;
  };
  const apply = (): void => {
    st = state424(tm);
    pistonB.position.x = st.xa;
    pistonC.position.set(st.xa, st.ya, 0);
    wristA.position.set(st.xa, st.ya, 0);
    crankArm.rotation.z = st.theta;
    setGlow(glows.L, st.leftFresh, st.fh);
    setGlow(glows.R, !st.leftFresh, st.fh);
    setGlow(glows.T, st.topFresh, st.fv);
    setGlow(glows.B, !st.topFresh, st.fv);
    // 방 색판: 왼쪽 방은 B 오른쪽 면부터, 위 방은 C 윗면부터(가장 좁을 때 0.07)
    setChamber(chL, -1.05, st.xa - 0.68, 0.5, 2.0, st.leftFresh);
    setChamber(chR, st.xa + 0.68, 1.05, 0.5, 2.0, !st.leftFresh);
    setChamber(chT, st.xa - 0.58, st.xa + 0.58, st.ya + 0.297, 1.917, st.topFresh);
    setChamber(chBt, st.xa - 0.58, st.xa + 0.58, 0.583, st.ya - 0.297, !st.topFresh);
    // 증기 점: 길이 λ 는 방이 열린 만큼, 흰 점은 구멍→방, 회색 점은 방→구멍
    const lamL = Math.min(0.25, st.xa + 0.32);
    const lamR = Math.min(0.25, 0.32 - st.xa);
    const lamT = Math.min(0.25, 1.57 - st.ya);
    const lamB = Math.min(0.25, st.ya - 0.93);
    const Z = 0.1;
    dLw.group.visible = st.leftFresh;
    dLg.group.visible = !st.leftFresh;
    placeDots424(dLw.dots, [-1.03, 1.25, Z], [-1.03 + lamL, 1.25, Z], tm, st.fh, false);
    placeDots424(dLg.dots, [-1.03, 1.25, Z], [-1.03 + lamL, 1.25, Z], tm, st.fh, true);
    dRw.group.visible = !st.leftFresh;
    dRg.group.visible = st.leftFresh;
    placeDots424(dRw.dots, [1.03, 1.25, Z], [1.03 - lamR, 1.25, Z], tm, st.fh, false);
    placeDots424(dRg.dots, [1.03, 1.25, Z], [1.03 - lamR, 1.25, Z], tm, st.fh, true);
    dTw.group.visible = st.topFresh;
    dTg.group.visible = !st.topFresh;
    placeDots424(dTw.dots, [0, 1.885, Z], [0, 1.885 - lamT, Z], tm, st.fv, false);
    placeDots424(dTg.dots, [0, 1.885, Z], [0, 1.885 - lamT, Z], tm, st.fv, true);
    dBw.group.visible = !st.topFresh;
    dBg.group.visible = st.topFresh;
    placeDots424(dBw.dots, [0, 0.615, Z], [0, 0.615 + lamB, Z], tm, st.fv, false);
    placeDots424(dBg.dots, [0, 0.615, Z], [0, 0.615 + lamB, Z], tm, st.fv, true);
    placeDots424(dIn.dots, [0.75, 2.7, -0.185], [0.75, 2.16, -0.185], tm, 1, false);
    placeDots424(dOut.dots, [-1.45, 0.76, -0.185], [-1.45, 0.46, -0.185], tm, 1, false);
    // 방향 화살표: 가로는 B 위, 세로는 C 오른쪽 — 끝에서 멈출 때(±0.05 안) 숨김
    arrowB.position.set(st.xa, 1.957, 0.2);
    arrowB.rotation.z = st.vx > 0 ? 0 : PI;
    arrowB.visible = Math.abs(st.vx) >= 0.05;
    arrowC.position.set(st.xa + 0.4, st.ya, 0.2);
    arrowC.rotation.z = st.vy > 0 ? PI / 2 : -PI / 2;
    arrowC.visible = Math.abs(st.vy) >= 0.05;
  };
  apply();

  return {
    group: g,
    notes: () => {
      const deg = ((((st.theta * 180) / Math.PI) % 360) + 360) % 360;
      return [
        { label: '크랭크 각', value: deg.toFixed(0) + '°' },
        { label: 'B (가로)', value: st.vx > 0.05 ? '오른쪽으로 → (왼쪽 방에 새 증기)' : st.vx < -0.05 ? '← 왼쪽으로 (오른쪽 방에 새 증기)' : '끝에서 멈춤 — 가로 사점' },
        { label: 'C (세로)', value: st.vy < -0.05 ? '아래로 ↓ (위 방에 새 증기)' : st.vy > 0.05 ? '위로 ↑ (아래 방에 새 증기)' : '끝에서 멈춤 — 세로 사점' },
        { label: '원리', value: 'C 는 B 와 함께 좌우로, B 속에서 위아래로 움직여 원을 그리며 손목 a 로 크랭크를 돌린다. 한쪽이 사점일 때 다른 쪽이 가장 세게 민다' },
        { label: '증기', value: '흰 점은 검은 구멍으로 들어가는 새 증기, 회색 점은 다 쓰고 빠지는 증기다' },
        { label: '메모', value: '판화에 없는 분배 밸브는 뒤 덮개 뒤에 있다고 보고 그리지 않았다. 앞 덮개를 떼어 낸 모습이다' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 1.35, 5.3], target: [0, 1.3, 0] }
  };
}
