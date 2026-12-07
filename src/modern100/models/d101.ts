// 101 식기세척기의 도는 물 날개 — 펌프가 밀어 올린 물이 속 빈 날개의 구멍으로 뿜어 나오고, 비스듬한 구멍의 물이 뒤로 나가는 반작용으로 날개가 돈다.
// 설계표 docs/modern100-sheets/101.md · 식은 kit/k101.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초). 조작 칸 「물세기(펌프)」는 모든 단계에서 된다(세기의 조각 기록은 k101 의 Flow).
// 좌표는 세계 좌표(전시대 윗면 y 0.18). 날개 묶음 arm 은 원점에서 rotation.y = θ 로 돈다(+x 끝이 −z 쪽으로 — 위에서 보아 반시계).
// 1단계는 앞 절반(z > 0)을 잘라 낸다(잘린 면 살구색). 날개는 윗벽을 치운 것으로 바꾼다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, sweepPlanar, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, splitZ } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k101';

const CUT = 0xf2c79b;
const WATER = 0x3fa9f5;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip 방식) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): void {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  t.castShadow = false;
  t.receiveShadow = false;
  parent.add(t);
}

/** z ≤ 0 반쪽 */
function far(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const s = splitZ(geo);
  s.near?.dispose();
  if (s.far === null) throw new Error('empty half');
  return s.far;
}

/** 잘린 면 조각들: 직사각형 [x0, x1, y0, y1] 을 z 0 ~ 0.002 로 */
type Rect = [number, number, number, number];
function capGeo(rects: Rect[]): THREE.BufferGeometry {
  return merge(rects.map(([x0, x1, y0, y1]) => boxGeo(x0, x1, y0, y1, 0, 0.002)));
}

/** (x, 세계 z) 평면 모양을 y0 ~ y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, 48);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

function circleProfile(r: number, n = 14): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i < n; i++) pts.push([r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)]);
  return pts;
}
/** 반쪽 관의 단면(n, b): z ≤ 0 쪽 반원 고리 */
function halfPipeProfile(rIn: number, rOut: number, n = 14): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI + (Math.PI * i) / n;
    pts.push([rOut * Math.cos(a), rOut * Math.sin(a)]);
  }
  for (let i = n; i >= 0; i--) {
    const a = -Math.PI + (Math.PI * i) / n;
    pts.push([rIn * Math.cos(a), rIn * Math.sin(a)]);
  }
  return pts;
}
/** 경로의 왼쪽으로 o0 ~ o1 떨어진 띠(관의 잘린 면). z 평면에서 +z 를 향한다 */
function ribbonGeo(path: V2[], o0: number, o1: number, z: number): THREE.BufferGeometry {
  const nrm = (i: number): V2 => {
    const p = path[Math.max(0, i - 1)]!;
    const q = path[Math.min(path.length - 1, i + 1)]!;
    const tx = q[0] - p[0];
    const ty = q[1] - p[1];
    const l = Math.hypot(tx, ty) || 1;
    return [-ty / l, tx / l];
  };
  const pos: number[] = [];
  const tri = (a: V2, b: V2, c: V2): void => {
    const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const t = cr >= 0 ? [a, b, c] : [a, c, b];
    for (const p of t) pos.push(p[0], p[1], z);
  };
  const off = (p: V2, n: V2, o: number): V2 => [p[0] + n[0] * o, p[1] + n[1] * o];
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!;
    const b = path[i + 1]!;
    const na = nrm(i);
    const nb = nrm(i + 1);
    const a0 = off(a, na, o0);
    const a1 = off(a, na, o1);
    const b0 = off(b, nb, o0);
    const b1 = off(b, nb, o1);
    tri(a0, a1, b1);
    tri(a0, b1, b0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nn: number[] = [];
  for (let i = 0; i < pos.length / 3; i++) nn.push(0, 0, 1);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
  return g;
}

/** 방향 화살표(원점에서 axis 방향으로 뻗는다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number, axis: 'z' | '-z'): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sh = Math.max(0.01, len - 0.1);
  const sg = new THREE.CylinderGeometry(0.018, 0.018, sh, 12);
  sg.translate(0, sh / 2, 0);
  const hg = new THREE.ConeGeometry(0.05, 0.1, 16);
  hg.translate(0, sh + 0.05, 0);
  grp.rotation.x = axis === 'z' ? Math.PI / 2 : -Math.PI / 2;
  for (const geo of [sg, hg]) {
    const me = new THREE.Mesh(geo, mat);
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 날개가 도는 방향(위에서 보아 반시계) 호 화살표: 반지름 0.55, 높이 1.30, 각 −80° → −10°(앞쪽). 세계에 고정 */
function makeTurnArrow(): THREE.Group {
  const grp = named(new THREE.Group(), 'turnArrow');
  const mat = glow(0xffffff, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const R = 0.55;
  const a0 = -80 * K.DEG;
  const a1 = -10 * K.DEG;
  const pts: THREE.Vector3[] = [];
  const N = 18;
  for (let i = 0; i <= N; i++) {
    const psi = a0 + ((a1 - a0) * i) / N;
    pts.push(v3(R * Math.cos(psi), 1.3, -R * Math.sin(psi)));
  }
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.012, 8), mat);
  const last = pts[N]!;
  const dir = last.clone().sub(pts[N - 1]!).normalize();
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 16).translate(0, 0.05, 0), mat);
  head.position.copy(last);
  head.quaternion.setFromUnitVectors(v3(0, 1, 0), dir);
  grp.add(tube, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

const HIDE_Y = -10;

export default function buildD101(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.6));

  // ───────────── 재질 ─────────────
  const dbl = <T extends THREE.Material>(m: T): T => {
    m.side = THREE.DoubleSide;
    return m;
  };
  const matFloor = dbl(paint(0xc9d2d8, { metalness: 0.3, roughness: 0.5 }));
  const matLeg = paint(0x8a96a0, { metalness: 0.3, roughness: 0.5 });
  const matWall = paint(0xaab6be, { metalness: 0.3, roughness: 0.5 });
  const matSump = dbl(paint(0x9aa6ae, { metalness: 0.3, roughness: 0.5 }));
  const matFilter = dbl(paint(0x55606a, { metalness: 0.2, roughness: 0.6 }));
  const matStrip = paint(0x3d464f, { metalness: 0.1, roughness: 0.7 });
  const matPipe = dbl(paint(0x7f8b94, { metalness: 0.4, roughness: 0.45 }));
  const matCollar = dbl(paint(0x5f6b74, { metalness: 0.4, roughness: 0.45 }));
  const matPump = paint(0x4b5560, { metalness: 0.3, roughness: 0.5 });
  const matShell = dbl(paint(0x3f4954, { metalness: 0.3, roughness: 0.55 }));
  const matMotor = paint(0x5d7184, { metalness: 0.4, roughness: 0.4 });
  const matBlade = dbl(paint(0x2f6fae, { roughness: 0.4 }));
  const matNozzle = dbl(paint(0x1f4f80, { roughness: 0.4 }));
  const matRack = paint(0xd8dde0, { metalness: 0.3, roughness: 0.4 });
  const matPlate = paint(0xf3f3ef, { roughness: 0.35 });
  const matCut = dbl(paint(CUT, { roughness: 0.6, metalness: 0 }));

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geo, mat), name);
  const mkCap = (rects: Rect[], name: string): THREE.Mesh => {
    const m = mk(capGeo(rects), matCut, name);
    m.castShadow = false;
    return m;
  };

  // 단계별 묶음: 0 = 온전한 것(0·2단계), 1 = 1단계에만 보이는 것
  // (큰 묶음 상자가 이름표를 가린다고 잘못 잡히지 않게 부품을 g 에 바로 두고 목록으로 보이기를 바꾼다)
  const listFull: THREE.Object3D[] = [];
  const listCut: THREE.Object3D[] = [];
  const gFull = {
    add(o: THREE.Object3D): void {
      g.add(o);
      listFull.push(o);
    }
  };
  const gCut = {
    add(o: THREE.Object3D): void {
      g.add(o);
      listCut.push(o);
    }
  };

  // ───────────── 통 바닥·기둥·벽 ─────────────
  const floorShape = (): THREE.Shape => {
    const s = shapeFrom([[-1.9, -1.6], [1.9, -1.6], [1.9, 1.6], [-1.9, 1.6]]);
    s.holes.push(circlePath(0, 0, 0.36));
    return s;
  };
  gFull.add(mk(prism(floorShape(), 0.86, 0.9), matFloor, 'tubFloor'));
  gCut.add(mk(far(prism(floorShape(), 0.86, 0.9)), matFloor, 'tubFloorCut'));
  gCut.add(mkCap([[-1.9, -0.36, 0.86, 0.9], [0.36, 1.9, 0.86, 0.9]], 'tubFloorCap'));
  g.add(
    mk(
      merge([-1.5].flatMap((z) => [-1.8, 1.8].map((x) => cylGeo('y', 0.05, 0.18, 0.86, x, z, 20)))),
      matLeg,
      'tubLegsBack'
    )
  );
  for (const x of [1.8, -1.8]) gFull.add(mk(cylGeo('y', 0.05, 0.18, 0.86, x, 1.5, 20), matLeg, `tubLegFront${x > 0 ? 'R' : 'L'}`));
  g.add(mk(boxGeo(-1.9, 1.9, 0.86, 3.0, -1.64, -1.6), matWall, 'tubBack'));
  g.add(mk(boxGeo(-1.94, -1.9, 0.86, 3.0, -1.64, 1.6), matWall, 'tubLeft'));

  // ───────────── 거름통·거름망·두 관·펌프(0·2단계: 온전, 1단계: 앞 절반을 잘라 낸 것) ─────────────
  const w = 0.2; // 거름통 벽의 보내는 관 지나는 창(+x 쪽, 반폭 0.2 rad)
  const sumpGeo = (): THREE.BufferGeometry =>
    merge([
      lathe(tubeProfile(0.04, 0.36, 0.56, 0.6), 48),
      lathe(tubeProfile(0.36, 0.4, 0.56, 0.62), 48),
      lathe(tubeProfile(0.36, 0.4, 0.62, 0.78), 48, Math.PI / 2 + w, K.TAU - 2 * w),
      lathe(tubeProfile(0.36, 0.4, 0.78, 0.86), 48)
    ]);
  gFull.add(mk(sumpGeo(), matSump, 'sump'));
  gCut.add(mk(far(sumpGeo()), matSump, 'sumpCut'));
  gCut.add(mkCap([[-0.4, -0.36, 0.56, 0.86], [0.36, 0.4, 0.56, 0.62], [0.36, 0.4, 0.78, 0.86], [-0.36, -0.04, 0.56, 0.6], [0.04, 0.36, 0.56, 0.6]], 'sumpCap'));

  const filterGeo = (): THREE.BufferGeometry => lathe(tubeProfile(0.3, 0.36, 0.8, 0.94), 48);
  gFull.add(mk(filterGeo(), matFilter, 'filter'));
  {
    const strips: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 24; k++) {
      const b = boxGeo(0.3605, 0.3615, 0.905, 0.935, -0.009, 0.009);
      b.rotateY(-(k * 15 * K.DEG));
      strips.push(b);
    }
    const st = mk(merge(strips), matStrip, 'filterSlots');
    st.castShadow = false;
    gFull.add(st);
  }
  gCut.add(mk(far(filterGeo()), matFilter, 'filterCut'));
  gCut.add(mkCap([[-0.36, -0.3, 0.8, 0.94], [0.3, 0.36, 0.8, 0.94]], 'filterCap'));

  // 관(z 0 평면 위의 길을 쓸어 만든다). 0단계 = 속이 찬 관, 1단계 = 반쪽 관 + 잘린 면 띠
  const pipeFull = (path: V2[]): THREE.BufferGeometry => sweepPlanar(path, circleProfile(K.PIPE_R), false, true);
  const pipeHalf = (path: V2[]): THREE.BufferGeometry => sweepPlanar(path, halfPipeProfile(K.PIPE_RIN, K.PIPE_R), false, true);
  const pipeCap = (path: V2[], name: string): THREE.Mesh => {
    const m = mk(merge([ribbonGeo(path, K.PIPE_RIN, K.PIPE_R, 0.002), ribbonGeo(path, -K.PIPE_R, -K.PIPE_RIN, 0.002)]), matCut, name);
    m.castShadow = false;
    return m;
  };
  gFull.add(mk(pipeFull(K.RETURN_PIPE), matPipe, 'returnPipe'));
  gFull.add(mk(pipeFull(K.FEED_PIPE), matPipe, 'feedPipe'));
  gCut.add(mk(pipeHalf(K.RETURN_PIPE), matPipe, 'returnPipeCut'));
  gCut.add(pipeCap(K.RETURN_PIPE, 'returnPipeCap'));
  gCut.add(mk(pipeHalf(K.FEED_PIPE), matPipe, 'feedPipeCut'));
  gCut.add(pipeCap(K.FEED_PIPE, 'feedPipeCap'));

  // 받침 고리 collar(가운데 관을 감싼다, 날개가 얹힌다)
  const collarGeo = (): THREE.BufferGeometry => lathe(tubeProfile(K.PIPE_R, 0.15, 1.1, 1.12), 48);
  gFull.add(mk(collarGeo(), matCollar, 'collar'));
  gCut.add(mk(far(collarGeo()), matCollar, 'collarCut'));
  gCut.add(mkCap([[-0.15, -0.06, 1.1, 1.12], [0.06, 0.15, 1.1, 1.12]], 'collarCap'));

  // 물 펌프(상자) + 다리. 0단계 속이 찬 상자, 1단계 속이 빈 상자(짙은 회색 안벽)
  gFull.add(
    mk(
      merge([boxGeo(0.7, 1.3, 0.25, 0.6, -0.25, 0.25), boxGeo(0.75, 0.85, 0.18, 0.25, -0.2, 0.2), boxGeo(1.15, 1.25, 0.18, 0.25, -0.2, 0.2)]),
      matPump,
      'pumpBox'
    )
  );
  gCut.add(
    mk(
      merge([
        boxGeo(0.7, 0.73, 0.25, 0.34, -0.25, 0), // 왼벽(보내는 물이 들어오는 창 y 0.34~0.46, z −0.06~0)
        boxGeo(0.7, 0.73, 0.46, 0.57, -0.25, 0),
        boxGeo(0.7, 0.73, 0.34, 0.46, -0.25, -0.06),
        boxGeo(1.27, 1.3, 0.25, 0.57, -0.25, 0), // 오른벽
        boxGeo(0.7, 0.94, 0.57, 0.6, -0.25, 0), // 윗판(물이 나가는 창 x 0.94~1.06)
        boxGeo(1.06, 1.3, 0.57, 0.6, -0.25, 0),
        boxGeo(0.94, 1.06, 0.57, 0.6, -0.25, -0.06),
        boxGeo(0.7, 1.3, 0.25, 0.28, -0.25, 0), // 아랫판
        boxGeo(0.73, 1.27, 0.28, 0.57, -0.25, -0.22), // 뒷벽
        boxGeo(0.75, 0.85, 0.18, 0.25, -0.2, 0),
        boxGeo(1.15, 1.25, 0.18, 0.25, -0.2, 0)
      ]),
      matShell,
      'pumpShellCut'
    )
  );
  gCut.add(
    mkCap(
      [[0.7, 0.73, 0.25, 0.34], [0.7, 0.73, 0.46, 0.57], [0.7, 0.94, 0.57, 0.6], [1.06, 1.3, 0.57, 0.6], [1.27, 1.3, 0.25, 0.57], [0.7, 1.3, 0.25, 0.28], [0.75, 0.85, 0.18, 0.25], [1.15, 1.25, 0.18, 0.25]],
      'pumpShellCap'
    )
  );
  // 모터(x 축 원기둥, 끝면은 펌프 옆면에 0.01 묻음) — 늘 온전
  g.add(
    mk(
      merge([cylGeo('x', 0.16, 1.29, 1.75, 0.425, 0, 40), boxGeo(1.55, 1.65, 0.18, 0.3, -0.1, 0.1)]),
      matMotor,
      'pumpMotor'
    )
  );

  // ───────────── 그릇 선반과 그릇(0단계) ─────────────
  const listRack: THREE.Object3D[] = [];
  const rackG = {
    add(o: THREE.Object3D): void {
      g.add(o);
      listRack.push(o);
    }
  };
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const z of [-1.45, 1.45]) parts.push(cylGeo('x', 0.02, -1.75, 1.75, 2.1, z, 16));
    for (const x of [-1.75, 1.75]) parts.push(cylGeo('z', 0.02, -1.45, 1.45, x, 2.1, 16));
    for (let k = -5; k <= 5; k++) parts.push(cylGeo('x', 0.012, -1.75, 1.75, 2.1, k * 0.25, 10));
    rackG.add(mk(merge(parts), matRack, 'dishRack'));
    for (const x of [-1.75, 1.75]) for (const z of [-1.45, 1.45]) rackG.add(mk(cylGeo('y', 0.03, 0.9, 2.08, x, z, 16), matRack, `rackPost${x > 0 ? 'R' : 'L'}${z > 0 ? 'F' : 'B'}`));
    const pl: THREE.BufferGeometry[] = [];
    for (const x of [-1, -0.5, 0, 0.5, 1]) pl.push(cylGeo('x', 0.4, x - 0.015, x + 0.015, 2.512, 0, 48));
    rackG.add(mk(merge(pl), matPlate, 'plates'));
  }

  // ───────────── 도는 묶음(날개) ─────────────
  const arm = named(new THREE.Group(), 'sprayArm');
  g.add(arm);
  // 0·2단계: 가운데통 + 속 빈 날개(겉만 그린다)
  const listArmFull: THREE.Object3D[] = [];
  const listArmCut: THREE.Object3D[] = [];
  const armFull = {
    add(o: THREE.Object3D): void {
      arm.add(o);
      listArmFull.push(o);
    }
  };
  const armCut = {
    add(o: THREE.Object3D): void {
      arm.add(o);
      listArmCut.push(o);
    }
  };
  armFull.add(
    mk(
      merge([
        lathe([[0.08, 1.12], [0.16, 1.12], [0.16, 1.26], [0, 1.26], [0, 1.22], [0.08, 1.22], [0.08, 1.12]], 48),
        boxGeo(0.14, 1.4, 1.14, 1.24, -0.13, 0.13),
        boxGeo(-1.4, -0.14, 1.14, 1.24, -0.13, 0.13)
      ]),
      matBlade,
      'armBlade'
    )
  );
  armFull.add(
    mk(
      merge(K.STRAIGHT_X.map((x) => lathe(tubeProfile(0.015, 0.03, 1.24, 1.27), 20).translate(x, 0, 0))),
      matNozzle,
      'washNozzles'
    )
  );
  // 1단계: 윗벽과 가운데통을 치운 날개(물길이 보인다). 물길 y 1.16~1.22·z ±0.11, 끝막음판
  armCut.add(
    mk(
      merge([
        boxGeo(0.08, 1.4, 1.14, 1.16, -0.13, 0.13),
        boxGeo(-1.4, -0.08, 1.14, 1.16, -0.13, 0.13),
        boxGeo(0.08, 0.16, 1.12, 1.14, -0.13, 0.13), // 가운데통 자리의 받침(받침 고리 위에 얹힘)
        boxGeo(-0.16, -0.08, 1.12, 1.14, -0.13, 0.13),
        boxGeo(-1.4, 1.4, 1.14, 1.22, 0.11, 0.13),
        boxGeo(-1.4, 1.4, 1.14, 1.22, -0.13, -0.11),
        boxGeo(1.38, 1.4, 1.14, 1.22, -0.13, 0.13),
        boxGeo(-1.4, -1.38, 1.14, 1.22, -0.13, 0.13)
      ]),
      matBlade,
      'armBladeCut'
    )
  );
  {
    // 잘린 벽 윗면(살구색): 옆벽 둘과 끝막음판의 윗면
    const tops = merge([
      boxGeo(-1.4, 1.4, 1.22, 1.222, 0.11, 0.13),
      boxGeo(-1.4, 1.4, 1.22, 1.222, -0.13, -0.11),
      boxGeo(1.38, 1.4, 1.22, 1.222, -0.11, 0.11),
      boxGeo(-1.4, -1.38, 1.22, 1.222, -0.11, 0.11)
    ]);
    const m = mk(tops, matCut, 'armBladeCutTop');
    m.castShadow = false;
    armCut.add(m);
  }
  // 비스듬히 뿜는 구멍(늘 보임): 밑동에서 옆벽에 0.01 묻히고 방향 (0, 0.5, ±0.866)
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const s of [1, -1]) {
      const dir = v3(0, K.DRIVE_DIR[1], s * K.DRIVE_DIR[2]);
      const geo = lathe(tubeProfile(0.015, 0.03, 0, K.DRIVE_LEN + 0.01), 20);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir));
      geo.translate(s * K.DRIVE_BASE[0] - dir.x * 0.01, K.DRIVE_BASE[1] - dir.y * 0.01, s * K.DRIVE_BASE[2] - dir.z * 0.01);
      parts.push(geo);
    }
    arm.add(mk(merge(parts), matNozzle, 'driveNozzles'));
  }

  // ───────────── 물의 점(InstancedMesh) ─────────────
  const dotGeo = new THREE.SphereGeometry(0.022, 10, 8);
  const matWater = glow(WATER, 0.85);
  const mkInst = (name: string, n: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(dotGeo, matWater, n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    im.userData.noAO = true;
    setMM(im, { kind: 'flow' });
    g.add(im);
    return im;
  };
  const jetDots = mkInst('jetDots', 6 * K.JET_J);
  const dripDots = mkInst('dripDots', K.DRIP_N * K.DRIP_J);
  const feedDots = mkInst('feedDots', 6 * K.FEED_J);
  const tmpM = new THREE.Matrix4();
  const o4 = [0, 0, 0, 0];
  const putDot = (im: THREE.InstancedMesh, i: number, ok: boolean): void => {
    if (ok && o4[3]! > 0.005) {
      tmpM.makeScale(o4[3]!, o4[3]!, o4[3]!);
      tmpM.setPosition(o4[0]!, o4[1]!, o4[2]!);
    } else {
      tmpM.makeScale(0.0001, 0.0001, 0.0001);
      tmpM.setPosition(0, HIDE_Y, 0);
    }
    im.setMatrixAt(i, tmpM);
  };

  // ───────────── 화살표(2단계) ─────────────
  const arrows = named(new THREE.Group(), 'forceArrows');
  arm.add(arrows);
  const jetArrowP = makeArrow('jetArrow', 0x2f7fd8, 0.45, 'z');
  jetArrowP.position.set(1.3, 1.22, 0.19);
  const jetArrowN = makeArrow('jetArrowB', 0x2f7fd8, 0.45, '-z');
  jetArrowN.position.set(-1.3, 1.22, -0.19);
  const pushArrowP = makeArrow('pushArrow', 0x2fae5a, 0.45, '-z');
  pushArrowP.position.set(1.3, 1.22, 0.1);
  const pushArrowN = makeArrow('pushArrowB', 0x2fae5a, 0.45, 'z');
  pushArrowN.position.set(-1.3, 1.22, -0.1);
  arrows.add(jetArrowP, jetArrowN, pushArrowP, pushArrowN);
  const turnArrow = makeTurnArrow();
  g.add(turnArrow);

  // ───────────── 지시선 끝(보이지 않는 작은 삼각형) ─────────────
  // 날개 로컬(날개와 함께 돈다)
  addTip('tipBlade', arm, 0.65, 1.242, 0);
  addTip('tipChannel', arm, -0.7, 1.162, 0);
  addTip('tipDrive', arm, 1.3, 1.239, 0.171); // 비스듬한 구멍 끝 고리 위
  addTip('tipStraight', arm, -0.828, 1.272, 0); // 곧은 구멍(−x, r 0.85) 끝 고리 위
  addTip('tipJet', arm, -0.85, 1.3, 0); // −x 의 r 0.85 곧은 구멍 바로 위, 물이 막 솟아 나오는 물줄기 밑동
  // 세계
  addTip('tipRack', g, -1.0, 2.122, 1.45);
  addTip('tipPump0', g, 1.0, 0.45, 0.252);
  addTip('tipFilter', g, 0, 0.942, 0.33);
  addTip('tipRiser', g, 0, 0.84, -0.044);
  addTip('tipSump', g, -0.38, 0.7, 0.003);
  addTip('tipReturn', g, 0.35, 0.4, -0.044);
  addTip('tipFeed', g, 0.5, 0.7, -0.044);
  addTip('tipPump1', g, 1.18, 0.585, 0.003);
  addTip('tipMotor', g, 1.6, 0.425, 0.162);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    onArm?: boolean;
    /** 물이 멎으면 끄는 이름표(물줄기·화살표의 이름) */
    force?: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '물 날개', k: 0.66, pos: [0.65, 1.62, 0.4], target: 'tipBlade', onArm: true },
    { st: 0, text: '그릇 선반', k: 0.62, pos: [-1.3, 2.55, 1.6], target: 'tipRack' },
    { st: 0, text: '물 펌프', k: 0.62, pos: [1.6, 0.95, 1.1], target: 'tipPump0' },
    { st: 0, text: '거름망', k: 0.62, pos: [-1.1, 1.25, 1.55], target: 'tipFilter' },
    { st: 0, text: '뿜는 물', k: 0.6, pos: [-0.85, 1.9, 0.45], target: 'tipJet', onArm: true, force: true },
    { st: 1, text: '가운데 관', k: 0.55, pos: [-1.3, 0.8, 0.7], target: 'tipRiser' },
    { st: 1, text: '날개 속 물길', k: 0.55, pos: [-0.7, 1.8, 0.3], target: 'tipChannel', onArm: true },
    { st: 1, text: '거름통', k: 0.55, pos: [-1.05, 0.55, 0.6], target: 'tipSump' },
    { st: 1, text: '돌아가는 관', k: 0.52, pos: [0.35, 0.18, 0.7], target: 'tipReturn' },
    { st: 1, text: '보내는 관', k: 0.52, pos: [0.45, 0.98, 0.7], target: 'tipFeed' },
    { st: 1, text: '물 펌프', k: 0.52, pos: [1.05, 0.05, 0.6], target: 'tipPump1' },
    { st: 1, text: '모터', k: 0.52, pos: [1.7, 0.85, 0.5], target: 'tipMotor' },
    { st: 2, text: '비스듬히 뿜는 구멍', k: 0.5, pos: [0.65, 1.4, 0.45], target: 'tipDrive', onArm: true },
    { st: 2, text: '곧게 뿜는 구멍(돌리지 않음)', k: 0.48, pos: [-0.85, 1.35, -0.4], target: 'tipStraight', onArm: true },
    // 파랑·초록은 작용·반작용 한 쌍: 날개(구멍)가 물을 뒤로 밀고, 물이 날개를 앞으로 민다
    { st: 2, text: '날개가 물을 미는 힘', k: 0.46, pos: [1.2, 1.4, 0.9], target: null, onArm: true, force: true },
    { st: 2, text: '물이 날개를 미는 힘', k: 0.46, pos: [1.05, 1.4, -0.5], target: null, onArm: true, force: true },
    { st: 2, text: '날개가 도는 쪽', k: 0.48, pos: [0.62, 1.32, 0.55], target: null, force: true }
  ];
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const wrap = named(new THREE.Group(), `tagWrap_${d.st}_${d.text}`);
    const sp = tag(d.text, v3(0, 0, 0));
    wrap.add(leaderTo(sp, d.target === null ? wrap : d.target));
    wrap.scale.set(d.k, d.k, 1);
    wrap.position.set(d.pos[0], d.pos[1], d.pos[2]);
    (d.onArm === true ? arm : g).add(wrap);
    wraps.push(wrap);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  // 조작 칸 「물의 세기(펌프)」: 자동은 100 %. 세기는 flow 의 조각으로 시각에 따라 기록한다(식은 k101)
  const flow = new K.Flow();
  let pump = 100;
  let manual = false;
  let lastSpeed = -1; // update 를 아직 못 받았거나 멈춘 상태면 조작이 바로 화면에 보인다
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다(d113 방식)
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  const placeDots = (): void => {
    const cutZ = stage === 1;
    for (let n = 0; n < 6; n++) {
      for (let j = 0; j < K.JET_J; j++) {
        let ok = K.jetAt(n, j, tm, o4, flow);
        // 물이 가는 길: 앞 절반의 통 바닥을 치웠으므로, 앞쪽에서 날개 높이 밑으로 내려온 물만 숨긴다(받을 바닥이 없어 허공에 떠 보이지 않게).
        // 날개 위로 솟는 물은 앞쪽도 그대로 보인다.
        if (ok && cutZ && o4[2]! > 0.03 && o4[1]! < 1.14) ok = false;
        putDot(jetDots, n * K.JET_J + j, ok);
      }
    }
    jetDots.instanceMatrix.needsUpdate = true;
    dripDots.visible = stage <= 1;
    if (dripDots.visible) {
      for (let i = 0; i < K.DRIP_N; i++) {
        for (let j = 0; j < K.DRIP_J; j++) {
          let ok = K.dripAt(i, j, tm, stage === 0, o4, flow);
          if (ok && cutZ && o4[2]! > 0.03) ok = false;
          putDot(dripDots, i * K.DRIP_J + j, ok);
        }
      }
      dripDots.instanceMatrix.needsUpdate = true;
    }
    feedDots.visible = stage === 1;
    if (feedDots.visible) {
      for (let b = 0; b < 6; b++) for (let j = 0; j < K.FEED_J; j++) putDot(feedDots, b * K.FEED_J + j, K.feedAt(b, j, tm, o4, flow));
      feedDots.instanceMatrix.needsUpdate = true;
    }
  };

  const apply = (): void => {
    arm.rotation.y = flow.thAt(tm);
    for (const o of listFull) o.visible = stage !== 1;
    for (const o of listCut) o.visible = stage === 1;
    for (const o of listRack) o.visible = stage === 0;
    for (const o of listArmFull) o.visible = stage !== 1;
    for (const o of listArmCut) o.visible = stage === 1;
    // 물이 멎으면(세기 0) 미는 힘이 없고 날개가 서므로 힘 화살표와 도는 화살표를 끈다
    const flowing = flow.sAt(tm) > 0;
    arrows.visible = stage === 2 && flowing;
    turnArrow.visible = stage === 2 && flowing;
    placeDots();
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage && (flowing || TAGS[i]!.force !== true);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작: 물의 세기(펌프) ─────────────
  const setPump = (v: number): void => {
    pump = Math.round(K.clamp(v, 0, 100));
    // 움직이는 중이면 지금부터, 정지 중이면 조금 앞 시각부터 새 세기였던 것으로 놓아 멈춘 화면에도 바로 보이게 한다
    flow.set(stopped() ? tm - K.RETRO : tm, pump / 100, tm);
    apply();
  };
  const setControl = (id: string, v: number): void => {
    if (id !== 'pump') return;
    manual = true;
    setPump(v);
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const s = pump / 100;
    out.push({ label: '물세기(펌프)', value: `${pump}%${manual ? '' : '(자동)'}` });
    out.push({
      label: '날개 빠르기',
      value: s <= 0 ? '멈춤 — 뿜는 물이 없어 날개를 미는 힘이 없어요' : `${Number((6 / s).toFixed(1))}초에 한 바퀴(보기용)`
    });
    out.push({
      label: '곧게 뿜는 물',
      value: s <= 0 ? '나오지 않아요' : s >= K.STRAIGHT_REACH ? '그릇 선반까지 올라가요' : '세기가 약해 선반까지 못 올라가고 날개 위로 되떨어져요'
    });
    out.push({ label: '물구멍', value: '곧게 위로 4개, 끝에서 비스듬히 2개' });
    if (stage === 2) out.push({ label: '돌리는 힘을 내는 구멍', value: '끝의 비스듬한 구멍 2개' });
    const principle = [
      '모터는 펌프만 돌려요. 펌프가 밀어 올린 물이 날개 구멍으로 뿜어 나오고, 뿜는 물의 반작용이 날개를 돌려요.',
      '물은 한 바퀴를 돌아요. 그릇에서 떨어진 물이 거름망을 지나 펌프로 가고, 펌프가 가운데 관과 날개로 다시 밀어 보내요.',
      '끝 구멍이 물을 뒤로 밀어내면, 물은 같은 크기의 힘으로 날개를 앞으로 밀어요. 가운데에서 멀리 떨어진 끝에서 밀어 날개가 잘 돌아요. 곧게 위로 뿜는 물은 날개를 옆으로 밀지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) {
      out.push({ label: '색', value: '연한 파랑 점이 물이에요. 짙은 파랑은 날개와 구멍의 플라스틱이에요.' });
    } else if (stage === 1) {
      out.push({ label: '색', value: '살구색은 자른 면이에요. 연한 파랑 점이 물이고, 점이 가는 곳이 물이 가는 길이에요.' });
      out.push({
        label: '치운 것',
        value:
          '속이 보이도록 그릇 선반·그릇·기둥, 통 바닥과 관·거름통·펌프의 앞 절반, 날개의 윗벽과 가운데통, 앞쪽 다리를 치웠어요. 날개 가운데에는 가운데 관 위에 얹히는 받침만 남겼어요. 윗벽과 함께 곧게 뿜는 구멍의 짧은 관도 치워서 물이 열린 물길에서 곧게 솟아요. 앞쪽은 바닥을 치웠으므로 날개보다 낮게 내려온 물과 바닥의 물은 그리지 않았어요. 선반을 치워서 떨어지는 물은 바닥에 닿은 뒤부터 보이고, 위로 뿜은 물은 선반이 있던 높이에서 끝나요.'
      });
    } else {
      out.push({ label: '색', value: '연한 파랑 점이 물이에요. 파랑 화살표는 구멍(날개)이 물을 뒤로 미는 힘, 초록 화살표는 물이 날개를 앞으로 미는 힘(반작용)이에요. 두 힘은 크기가 같아 길이가 같아요. 흰 화살표는 날개가 도는 방향이고 힘이 아니에요. 화살표는 방향을 보여 줄 뿐 물세기에 따라 길이를 바꾸지 않았어요.' });
      out.push({ label: '치운 것', value: '위에서 보기 쉽게 그릇 선반·그릇·기둥을 치웠어요. 날개는 온전한 것이에요.' });
    }
    out.push({ label: '해 보기', value: '물세기를 0으로 내리면 물이 멎고 날개도 서요. 날개를 돌리는 것이 뿜는 물의 반작용이기 때문이에요. 세기를 올리면 물줄기가 세지고 날개가 빨리 돌아요.' });
    out.push({ label: '메모', value: '날개는 세기 100 %에서 6초에 한 바퀴로 그렸고, 물줄기는 점으로 띄엄띄엄 그렸어요. 실제 빠르기와 물의 양은 제품마다 달라요.' });
    out.push({ label: '메모', value: '물세기를 바꾸면 물이 나오는 빠르기와 날개가 도는 빠르기를 같은 비율로 바꾸는 모형 값이에요(실제 펌프의 세기와 맞춰 보지 않았어요).' });
    out.push({ label: '메모', value: '날개를 떠난 물은 날개의 빠르기도 함께 가지고 나가서 위에서 보면 조금 휘어 보여요.' });
    out.push({
      label: '메모',
      value: '위 날개, 히터, 물을 빼는 펌프, 문과 오른쪽 벽은 뺐어요. 펌프는 거름통 옆에 따로 그렸고 선반 기둥은 실제로는 옆벽의 레일이에요. 가운데 관과 보내는 관은 한 줄기로 이어 그렸어요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '펌프가 보낸 물이 날개에서 뿜어 나와요. 날개를 돌리는 모터가 없는데 어떻게 돌까요?', view: { pos: [2.9, 1.8, 5.1], target: [0, 1.4, 0] } },
      { id: 'inside', label: '물이 가는 길', hint: '바닥에 떨어진 물이 거름망 → 펌프 → 가운데 관 → 날개 속을 지나 다시 뿜어 나와요.', view: { pos: [2.6, 2.6, 3.6], target: [0.15, 0.85, 0] } },
      { id: 'push', label: '도는 까닭', hint: '끝 구멍은 물을 뒤로 밀어내요. 물은 날개를 앞으로 밀어요. 곧은 구멍은 날개를 돌리지 않아요.', view: { pos: [0, 4.95, 1.72], target: [0, 1.0, 0] } }
    ],
    setStage,
    controls: [{ id: 'pump', label: '물세기(펌프)', min: 0, max: 100, step: 10, value: 100, unit: '%' }],
    presets: [
      { label: '펌프 끔', values: { pump: 0 } },
      { label: '약하게', values: { pump: 50 } },
      { label: '세게', values: { pump: 100 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      manual = false;
      setPump(100);
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: { pos: [2.9, 1.8, 5.1], target: [0, 1.4, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
