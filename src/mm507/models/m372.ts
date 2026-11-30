// 372 화이트의 동력계 — 손잡이가 축에 고정된 왼쪽 베벨을 돌리면, 테 속 가로 베벨 둘(받이 살 둘레로만 돎)을 거쳐
// 축에 헐겁게 낀 오른쪽 베벨(짐 풀리)이 반대로 같은 빠르기로 돈다. 테는 띠에 단 추가 붙들어 멈춰 있다(재는 중).
// 설계표 docs/mm507-sheets/372.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, pulley, rotArrow, tag, weight } from '../kit';
import { coneBevelGear } from '../kit/gear5';
import { brass, castIron, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, roundedRect, rodProfile, sweep, tubeProfile, type V2 } from '../../models/parts/geom';
import { setMM } from '../kit/mm';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const YC = 1.55; // 축 높이
const ZC = 0.275; // 축 깊이
const M = 0.025; // 모듈
const D1 = Math.atan(0.3 / 0.2); // 옆 베벨 반각 56.31°
const D2 = Math.atan(0.2 / 0.3); // 가로 베벨 반각 33.69°
const BAND_R = 0.472; // 띠 중심 반지름(안쪽 면을 테 면에 0.002 묻음)
const ZB = ZC + BAND_R; // 띠 곧은 가닥 z

/** x 축 둘레 원기둥(x0~x1) — lathe 의 +Y 를 +X 로 눕힘 */
const xRod = (r: number, x0: number, x1: number, c0 = 0, c1 = 0): THREE.BufferGeometry => {
  const g = lathe(rodProfile(r, x0, x1, c0, c1), 40);
  g.rotateZ(-Math.PI / 2);
  return g;
};
/** x 축 둘레 관 */
const xTube = (rIn: number, rOut: number, x0: number, x1: number, c = 0, segs = 64): THREE.BufferGeometry => {
  const g = lathe(tubeProfile(rIn, rOut, x0, x1, c), segs);
  g.rotateZ(-Math.PI / 2);
  return g;
};
/** y 축 둘레 원기둥(y0~y1) */
const yRod = (r: number, y0: number, y1: number, c0 = 0, c1 = 0): THREE.BufferGeometry => lathe(rodProfile(r, y0, y1, c0, c1), 32);

/** 로컬 X·Y·Z 가 세계의 어느 방향인지로 정한 틀 */
const frame = (pos: [number, number, number], X: THREE.Vector3, Y: THREE.Vector3, Z: THREE.Vector3): THREE.Group => {
  const f = new THREE.Group();
  f.position.set(pos[0], pos[1], pos[2]);
  f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  return f;
};

/** x 축 방향 구멍이 난 기둥 */
const postGeo = (cx: number, holeR: number): THREE.BufferGeometry => {
  const y0 = 0.175;
  const y1 = 1.72;
  const hc = (y0 + y1) / 2;
  const shape = roundedRect(-0.06, -(y1 - y0) / 2, 0.06, (y1 - y0) / 2, 0.012);
  shape.holes.push(circlePath(0, YC - hc, holeR));
  const g = extrude(shape, 0.1, 0.008);
  g.rotateY(-Math.PI / 2); // 로컬 x → 세계 z, 로컬 z(깊이) → 세계 x
  g.translate(cx, hc, ZC);
  return g;
};

export default function buildM372(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 기둥 둘 · 구멍 덧판 · 아래 버팀 ──
  const postL = mesh(postGeo(-0.6, 0.036), wood(0x7a5a3a));
  postL.name = 'postL';
  const postR = mesh(postGeo(0.6, 0.051), wood(0x7a5a3a));
  postR.name = 'postR';
  const plateL = mesh(xTube(0.036, 0.09, -0.552, -0.542, 0.002), castIron());
  plateL.name = 'postPlateL';
  plateL.position.set(0, YC, ZC);
  const plateR = mesh(xTube(0.051, 0.09, 0.542, 0.552, 0.002), castIron());
  plateR.name = 'postPlateR';
  plateR.position.set(0, YC, ZC);
  g.add(postL, postR, plateL, plateR);

  const prof: V2[] = [[0, -0.56]];
  const spl = new THREE.SplineCurve(
    ([[-0.56, 0.035], [-0.4, 0.045], [-0.2, 0.03], [-0.07, 0.03], [0, 0.06], [0.07, 0.03], [0.2, 0.03], [0.4, 0.045], [0.56, 0.035]] as const).map(
      ([x, r]) => new THREE.Vector2(x, r)
    )
  );
  for (const p of spl.getPoints(90)) prof.push([Math.max(0.001, p.y), p.x]);
  prof.push([0, 0.56]);
  const stretchGeo = lathe(prof, 40);
  stretchGeo.rotateZ(-Math.PI / 2);
  const stretcher = mesh(stretchGeo, wood(0x9a7448));
  stretcher.name = 'stretcher';
  stretcher.position.set(0, 0.55, ZC);
  g.add(stretcher);

  // ── 축(왼쪽 베벨에 고정) + 칼라 ──
  const mainShaft = mesh(
    merge([xRod(0.035, -0.84, 0.4, 0.003, 0.002), xRod(0.06, -0.54, -0.5, 0.003, 0.003), xRod(0.06, -0.7, -0.66, 0.003, 0.003)]),
    steel()
  );
  mainShaft.name = 'mainShaft';
  mainShaft.position.set(0, YC, ZC);
  g.add(mainShaft);

  // ── 관축(오른쪽 베벨에 고정) + 칼라 ──
  const sleeve = mesh(merge([xTube(0.036, 0.05, 0.095, 0.84, 0.002), xTube(0.045, 0.07, 0.5, 0.54, 0.003)]), brass());
  sleeve.name = 'sleeve';
  sleeve.position.set(0, YC, ZC);
  g.add(sleeve);

  // ── 손잡이 크랭크(축 왼끝, 팔은 아래로 시작) ──
  const arm = new THREE.BoxGeometry(0.04, 0.27, 0.04);
  arm.translate(-0.8, -0.105, 0);
  const hub = xRod(0.05, -0.825, -0.775, 0.004, 0.004);
  // 손잡이 길이 x −0.92 ~ −0.80, 팔 끝 중심 y −0.22
  const handleGeo = xRod(0.02, -0.92, -0.8, 0.003, 0);
  handleGeo.translate(0, -0.22, 0);
  const crank = mesh(merge([arm, hub, handleGeo]), steel());
  crank.name = 'crank';
  crank.position.set(0, YC, ZC);
  g.add(crank);

  // ── 베벨 넷 ──
  const mkBevel = (
    teeth: number,
    delta: number,
    bore: number,
    pos: [number, number, number],
    X: THREE.Vector3,
    Y: THREE.Vector3,
    Z: THREE.Vector3,
    meshName: string,
    groupName: string,
    opts: { driver?: boolean; color?: number } = {}
  ): { outer: THREE.Group; gear: THREE.Group } => {
    const gear = coneBevelGear(teeth, M, delta, { face: 0.1, bore, driver: opts.driver === true });
    gear.name = groupName;
    const body = gear.children[0] as THREE.Mesh;
    body.name = meshName;
    if (opts.color !== undefined) {
      const m = paint(opts.color);
      body.material = m;
      (gear.children[1] as THREE.Mesh).material = m; // 뒷판도 같은 색
    }
    const outer = frame(pos, X, Y, Z);
    outer.add(gear);
    g.add(outer);
    return { outer, gear };
  };
  const X = v(1, 0, 0);
  const Y = v(0, 1, 0);
  const Zp = v(0, 0, 1);
  const nX = v(-1, 0, 0);
  const nY = v(0, -1, 0);
  const nZ = v(0, 0, -1);
  const left = mkBevel(24, D1, 0.035, [-0.2, YC, ZC], Y, Zp, X, 'leftBevel', 'leftBevelG', { driver: true });
  const right = mkBevel(24, D1, 0.05, [0.2, YC, ZC], Y, nZ, nX, 'rightBevel', 'rightBevelG');
  const top = mkBevel(16, D2, 0.027, [0, YC + 0.3, ZC], X, Zp, nY, 'spiderTop', 'spiderTopG', { color: 0xc8553d });
  const bot = mkBevel(16, D2, 0.027, [0, YC - 0.3, ZC], X, nZ, Y, 'spiderBot', 'spiderBotG', { color: 0xc8553d });

  // ── 짐 풀리(관축에 고정) ──
  const lp = pulley(0.16, { flat: true, width: 0.1, hub: 0.05 });
  delete lp.userData.mm; // 바퀴 수에 넣지 않음(설계표 선언 wheel 0)
  (lp.children[0] as THREE.Mesh).name = 'loadPulley';
  const lpFrame = new THREE.Group();
  lpFrame.position.set(0.75, YC, ZC);
  lpFrame.rotation.y = Math.PI / 2; // 로컬 +Z → 세계 +X
  lpFrame.add(lp);
  g.add(lpFrame);

  // ── 테 틀(멈춤) ──
  const hoopGroup = new THREE.Group();
  hoopGroup.name = 'hoopGroup';
  hoopGroup.position.set(0, YC, ZC);
  const hoopMat = paint(0x3f7fbf);
  hoopMat.transparent = true;
  hoopMat.opacity = 0.55;
  hoopMat.depthWrite = false;
  const hoop = mesh(xTube(0.43, 0.47, -0.09, 0.09, 0.006, 96), hoopMat);
  hoop.name = 'hoop';
  const hoopHub = mesh(xTube(0.037, 0.07, -0.085, 0.085, 0.006), paint(0x3f7fbf));
  hoopHub.name = 'hoopHub';
  const stud = mesh(merge([yRod(0.025, 0.06, 0.435), yRod(0.025, -0.435, -0.06)]), steel());
  stud.name = 'stud';
  hoopGroup.add(hoop, hoopHub, stud);
  g.add(hoopGroup);

  // ── 띠(테 꼭대기 → 앞쪽 90° 감김 → 수직 아래 → 추) ──
  const pts: THREE.Vector3[] = [];
  const ns: THREE.Vector3[] = [];
  const bs: THREE.Vector3[] = [];
  const N_ARC = 24;
  for (let i = 0; i <= N_ARC; i++) {
    const a = (90 - (90 * i) / N_ARC) * DEG;
    pts.push(v(0, YC + BAND_R * Math.sin(a), ZC + BAND_R * Math.cos(a)));
    ns.push(v(0, Math.sin(a), Math.cos(a)));
    bs.push(v(-1, 0, 0));
  }
  for (const y of [1.3, 1.05, 0.8]) {
    pts.push(v(0, y, ZB));
    ns.push(v(0, 0, 1));
    bs.push(v(-1, 0, 0));
  }
  const band = mesh(
    sweep(pts, ns, bs, [[-0.004, -0.06], [0.004, -0.06], [0.004, 0.06], [-0.004, 0.06]], false, true, 40),
    paint(0xe8d9a8, { roughness: 0.6 })
  );
  { const bm = band.material as THREE.MeshPhysicalMaterial; bm.side = THREE.DoubleSide; bm.transparent = true; bm.opacity = 0.5; bm.depthWrite = false; } // 반투명 — 뒤 가로 베벨이 보이게(Opus 판정)
  band.castShadow = false;
  band.name = 'band';
  setMM(band, {
    kind: 'belt',
    style: 'flat',
    width: 0.12,
    thickness: 0.008,
    closed: false,
    path: pts.map((p) => ({ x: p.x, y: p.y, z: p.z })),
    ends: [[0, YC + BAND_R, ZC], [0, 0.8, ZB]]
  });
  g.add(band);
  const rivet = mesh(yRod(0.015, -0.006, 0.006, 0.001, 0.001), steel());
  rivet.name = 'bandRivet';
  rivet.position.set(0, 2.027, ZC);
  g.add(rivet);

  // ── 추 ──
  const wt = weight(0.1, 0.18);
  wt.name = 'weight';
  wt.position.set(0, 0.7, ZB);
  g.add(wt);

  // ── 회전 화살표 둘 · 이름표 ──
  const arCrank = rotArrow(0.14, true);
  arCrank.rotation.y = Math.PI / 2; // 로컬 +Z → 세계 +X (손잡이는 +X 둘레로 +θ)
  arCrank.position.set(-0.95, YC, ZC);
  const arLoad = rotArrow(0.14, false);
  arLoad.rotation.y = Math.PI / 2;
  arLoad.position.set(0.88, YC, ZC);
  g.add(arCrank, arLoad);

  g.add(
    leaderTo(tag('고정 베벨', v(-1.2, 2.05, 0.5)), 'leftBevel'),
    leaderTo(tag('헐거운 베벨', v(1.15, 2.25, 0.5)), 'rightBevel'),
    leaderTo(tag('가로 베벨', v(-0.25, 2.5, 0.5)), 'spiderTop'),
    leaderTo(tag('테 틀', v(1.1, 1.8, 0.5)), 'hoop'),
    leaderTo(tag('띠', v(0.55, 1.05, 0.85)), 'band'),
    leaderTo(tag('추', v(0.7, 0.45, 0.85)), 'weight'),
    leaderTo(tag('손잡이', v(-1.05, 1.4, 0.5)), 'crank'),
    leaderTo(tag('짐 풀리', v(1.35, 1.3, 0.5)), 'loadPulley'),
    leaderTo(tag('기둥', v(-1.05, 0.45, 0.5)), 'postL')
  );

  // ── 자세: 손잡이 각 θ 하나로 모두 정해짐 ──
  let theta = 0;
  const apply = (): void => {
    theta = (Math.PI / 3) * t;
    left.gear.rotation.z = theta;
    right.gear.rotation.z = theta;
    top.gear.rotation.z = -1.5 * theta + Math.PI / 16;
    bot.gear.rotation.z = -1.5 * theta + Math.PI / 16;
    mainShaft.rotation.x = theta;
    crank.rotation.x = theta;
    sleeve.rotation.x = -theta;
    lp.rotation.z = -theta;
  };
  apply();

  const mod360 = (r: number): string => (((r / DEG) % 360) + 360) % 360 < 359.5 ? ((((r / DEG) % 360) + 360) % 360).toFixed(0) : '0';
  return {
    group: g,
    view: { pos: [1.1, 2.1, 3.8], target: [0.0, 1.3, 0.275] },
    notes: () => [
      { label: '손잡이(고정 베벨)', value: mod360(theta) + '°' },
      { label: '헐거운 베벨(짐)', value: mod360(-theta) + '°, 반대 방향 같은 빠르기' },
      { label: '테 틀', value: '0° — 추가 붙들어 멈춤' },
      { label: '읽는 법', value: '토크 T = W·R/2, 동력 P = W·R·ω/2 (R = 0.474)' },
      { label: '메모', value: '손잡이로 돌린 고정 베벨의 운동이 테 속 가로 베벨을 거쳐 헐거운 베벨(짐 풀리)로 간다. 테를 놓으면 테가 따라 돌므로, 테를 멈춰 두는 추의 무게로 전해지는 동력을 읽는다' },
      { label: '메모', value: '예: 추 40 N, 띠 반지름 0.474 m, 손잡이 60°/s 이면 T = 9.48 N·m, P ≈ 9.9 W' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
