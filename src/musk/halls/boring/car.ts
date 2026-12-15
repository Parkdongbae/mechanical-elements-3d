// 터널 속 전기차(로고 없음): 단면을 이어 만든 곡면 차체(루프트) + 유리 지붕 + 바퀴·브레이크 디스크 + 앞뒤 등.
// 원점 = 바닥 가운데, +z 가 앞, 1 = 1 m. 길이 약 4.6 m. 바퀴는 x 축으로 구른다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { carPaint, emissive } from '../../kit/mats';
import { mergeStatic } from '../../kit/merge';

export interface LoopCar {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheels: THREE.Object3D[];
  length: number;
  /** 운전석 눈높이 자리(차 좌표: 앞 = +z 이므로 운전자 왼쪽 = +x, 왼쪽 운전석) */
  eye: THREE.Vector3;
  tail: THREE.Mesh;
  head: THREE.Mesh;
  paint: THREE.MeshPhysicalMaterial;
}

const LEN = 4.6;
const Z0 = -LEN / 2;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function sm(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
}

/** 길이 방향 z 에서의 단면 치수 */
function dims(z: number): { a: number; yb: number; yt: number; belt: number } {
  // 위쪽 높이(앞 코 → 보닛 → 앞유리 → 지붕 → 뒷유리 → 트렁크)
  const pts: [number, number][] = [
    [-2.3, 0.78],
    [-2.05, 0.98],
    [-1.5, 1.1],
    [-0.95, 1.28],
    [-0.35, 1.4],
    [0.35, 1.4],
    [0.85, 1.24],
    [1.3, 0.98],
    [1.9, 0.86],
    [2.3, 0.7]
  ];
  let yt = pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [z0, y0] = pts[i - 1]!;
    const [z1, y1] = pts[i]!;
    if (z <= z1) {
      yt = lerp(y0, y1, sm((z - z0) / (z1 - z0)) * 0.6 + ((z - z0) / (z1 - z0)) * 0.4);
      break;
    }
    yt = y1;
  }
  const yb = 0.24 + 0.1 * Math.pow(Math.abs(z) / 2.3, 3);
  const a = 0.93 - 0.05 * Math.pow(Math.max(0, Math.abs(z) - 1.5) / 0.8, 1.5);
  const belt = Math.min(yt - 0.002, 0.94);
  return { a, yb, yt, belt };
}

/** 한 단면의 오른쪽 절반 점들(위 가운데 → 아래 가운데) */
function halfSection(d: { a: number; yb: number; yt: number; belt: number }, cabinK: number): THREE.Vector2[] {
  const { a, yb, yt, belt } = d;
  const cabin = Math.max(0, yt - belt);
  const ar = a - 0.1 - cabin * 0.36;
  const mid = (belt + yb) / 2;
  const pts: [number, number][] = [
    [0, yt],
    [ar * 0.55, yt - 0.012],
    [ar, yt - 0.05 * cabinK - 0.012],
    [lerp(ar, a - 0.04, 0.4), lerp(yt - 0.1, belt, 0.55)],
    [a - 0.03, belt + 0.006],
    [a, belt - 0.03],
    [a + 0.012, mid + 0.02],
    [a * 0.985, yb + 0.14],
    [a * 0.9, yb + 0.03],
    [a * 0.6, yb],
    [0, yb]
  ];
  // 점들을 부드럽게(캣멀롬)
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal', 0.5);
  return curve.getPoints(24).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
}

const ray = new THREE.Raycaster();
function rayHit(mesh: THREE.Mesh, from: THREE.Vector3, dir: THREE.Vector3): THREE.Intersection | null {
  ray.set(from, dir.clone().normalize());
  ray.far = 12;
  const h = ray.intersectObject(mesh, false);
  return h[0] ?? null;
}

/** 차 앞(+1) 또는 뒤(-1)에서 높이 y 로 가로 줄을 따라 겉면 점을 모아 가는 빛 띠(관)를 만든다 */
function surfaceStrip(body: THREE.Mesh, y: number, side: number, halfW: number, r: number, mat: THREE.Material): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const x = -halfW + (2 * halfW * i) / 14;
    const h = rayHit(body, new THREE.Vector3(x, y, side * 4), new THREE.Vector3(0, 0, -side));
    if (h) pts.push(h.point.clone().addScaledVector(h.face!.normal.clone().transformDirection(body.matrixWorld), 0.006));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, r, 6, false), mat);
  return m;
}

function buildBody(paint: THREE.Material, glass: THREE.Material): THREE.Mesh {
  // 단면 위치(양 끝은 촘촘하게 둥글린다)
  const zs: number[] = [];
  const N = 44;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    zs.push(Z0 + LEN * (0.5 - 0.5 * Math.cos(Math.PI * u)));
  }
  const secs: THREE.Vector2[][] = [];
  const cab: number[] = [];
  for (const z of zs) {
    const d = dims(z);
    // 양 끝을 둥글게: 끝에서 단면이 작아진다
    const edge = 2.3 - Math.abs(z);
    const e = edge < 0.55 ? Math.sqrt(Math.max(0, 1 - Math.pow((0.55 - edge) / 0.55, 2))) : 1;
    const ee = Math.max(0.03, e);
    // 끝으로 갈수록 폭만 좁아져(위에서 보면 둥근 코) 세로선으로 닫힌다. 위아래는 조금만 둥글려 범퍼 아래 모서리가 접히지 않게
    const dd = { a: d.a * ee, yb: lerp(d.yb + 0.07, d.yb, Math.sqrt(ee)), yt: lerp(d.yt - 0.06, d.yt, Math.sqrt(ee)), belt: d.belt };
    dd.belt = Math.min(dd.belt, dd.yt - 0.002);
    secs.push(halfSection(dd, Math.max(0, d.yt - d.belt)));
    cab.push(Math.max(0, d.yt - d.belt));
  }
  const M = secs[0]!.length;
  const pos: number[] = [];
  // 오른쪽 절반(j=0..M-1) 뒤 왼쪽 절반(거울, j=M-2..0)
  const ring = 2 * M - 1;
  for (let i = 0; i < secs.length; i++) {
    const s = secs[i]!;
    for (let j = 0; j < M; j++) pos.push(s[j]!.x, s[j]!.y, zs[i]!);
    for (let j = M - 2; j >= 0; j--) pos.push(-s[j]!.x, s[j]!.y, zs[i]!);
  }
  // 유리 구간: 위(지붕+창) 샘플 번호
  const gA = 2; // 지붕 가장자리
  const gB = 10; // 창 아래(벨트라인)
  const idxPaint: number[] = [];
  const idxGlass: number[] = [];
  for (let i = 0; i < secs.length - 1; i++) {
    const zm = (zs[i]! + zs[i + 1]!) / 2;
    const cabinHere = Math.min(cab[i]!, cab[i + 1]!) > 0.1 && zm > -1.55 && zm < 0.95;
    for (let j = 0; j < ring; j++) {
      const j2 = (j + 1) % ring;
      const a = i * ring + j;
      const b = i * ring + j2;
      const c = (i + 1) * ring + j;
      const d = (i + 1) * ring + j2;
      // 이 칸이 유리인가(오른쪽 j, 왼쪽 거울 j')
      const jj = j < M ? j : 2 * M - 2 - j;
      const glass = cabinHere && jj < gB + 0 && (jj >= 0 || true) && jj >= 0 && jj <= gB - 1;
      void gA;
      (glass ? idxGlass : idxPaint).push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const all = [...idxPaint, ...idxGlass];
  geo.setIndex(all);
  geo.addGroup(0, idxPaint.length, 0);
  geo.addGroup(idxPaint.length, idxGlass.length, 1);
  geo.computeVertexNormals();
  // 바깥을 향하는지 확인(안쪽이면 뒤집는다)
  const p = geo.attributes.position as THREE.BufferAttribute;
  const n = geo.attributes.normal as THREE.BufferAttribute;
  let sum = 0;
  for (let i = 0; i < p.count; i += 7) sum += n.getX(i) * p.getX(i) + n.getY(i) * (p.getY(i) - 0.7) + n.getZ(i) * p.getZ(i);
  if (sum < 0) {
    const ix = geo.index!.array as Uint32Array | Uint16Array;
    for (let i = 0; i < ix.length; i += 3) {
      const t = ix[i + 1]!;
      (ix as unknown as number[])[i + 1] = ix[i + 2]!;
      (ix as unknown as number[])[i + 2] = t;
    }
    geo.index!.needsUpdate = true;
    geo.computeVertexNormals();
  }
  const m = new THREE.Mesh(geo, [paint, glass]);
  m.castShadow = true;
  return m;
}

function buildWheel(rim: THREE.Material, tire: THREE.Material, disc: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const R = 0.34;
  const Wd = 0.23;
  // 타이어: 둥근 단면 회전체(축 = x)
  const prof: THREE.Vector2[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * (i / steps);
    prof.push(new THREE.Vector2(R - 0.07 + Math.sin(a) * 0.07 + (i === 0 ? 0 : 0), -Wd / 2 + (Wd * (1 - Math.cos(a))) / 2));
  }
  prof.unshift(new THREE.Vector2(0.2, -Wd / 2));
  prof.push(new THREE.Vector2(0.2, Wd / 2));
  const tg = new THREE.LatheGeometry(prof, 36);
  tg.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(tg, tire));
  // 휠: 접시 + 5살 + 가운데 덮개를 한 덩어리로
  const rimParts: THREE.BufferGeometry[] = [];
  const dishG = new THREE.CylinderGeometry(0.205, 0.2, 0.05, 28);
  dishG.rotateZ(Math.PI / 2);
  dishG.translate(0.075, 0, 0);
  rimParts.push(dishG);
  for (let k = 0; k < 5; k++) {
    const b = new THREE.BoxGeometry(0.03, 0.17, 0.05);
    b.translate(0.1, 0.1, 0);
    b.rotateX((k * Math.PI * 2) / 5);
    rimParts.push(b);
  }
  const capG = new THREE.CylinderGeometry(0.04, 0.04, 0.04, 14);
  capG.rotateZ(Math.PI / 2);
  capG.translate(0.11, 0, 0);
  rimParts.push(capG);
  g.add(new THREE.Mesh(mergeGeometries(rimParts.map((x) => (x.index ? x.toNonIndexed() : x)))!, rim));
  // 브레이크 디스크(안쪽에 어둡게)
  const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 26), disc);
  bd.rotation.z = Math.PI / 2;
  bd.position.x = 0.02;
  g.add(bd);
  return g;
}

export function buildLoopCar(color = 0xe6eaef): LoopCar {
  const group = new THREE.Group();
  const paint = carPaint(color, { metal: 0.45, rough: 0.28 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a1018, metalness: 0.7, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5 });
  const body = buildBody(paint, glass);
  group.add(body);
  // 바퀴
  const rim = new THREE.MeshStandardMaterial({ color: 0xc9d0d8, metalness: 1, roughness: 0.22 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x141517, metalness: 0, roughness: 0.92 });
  const disc = new THREE.MeshStandardMaterial({ color: 0x6b7078, metalness: 0.9, roughness: 0.45 });
  const wheelGeo = buildWheel(rim, tire, disc);
  const wheels: THREE.Object3D[] = [];
  const front: THREE.Object3D[] = [];
  const wellMat = new THREE.MeshBasicMaterial({ color: 0x07080a, side: THREE.DoubleSide });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.7, metalness: 0.2 });
  for (const [z, isFront] of [
    [1.4, true],
    [-1.4, false]
  ] as const) {
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      const w = wheelGeo.clone();
      if (sx < 0) w.rotation.y = Math.PI;
      const hub = new THREE.Group();
      hub.add(w);
      pivot.add(hub);
      pivot.position.set(sx * 0.83, 0.34, z);
      group.add(pivot);
      wheels.push(hub);
      if (isFront) front.push(pivot);
      // 바퀴집: 어두운 원판 + 테두리
      const well = new THREE.Mesh(new THREE.CircleGeometry(0.385, 28), wellMat);
      well.rotation.y = sx * Math.PI * 0.5;
      well.position.set(sx * 0.905, 0.34, z);
      group.add(well);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.018, 6, 28, Math.PI), lipMat);
      lip.rotation.y = sx * Math.PI * 0.5;
      lip.position.set(sx * 0.915, 0.34, z);
      group.add(lip);
    }
  }
  // 앞뒤 등: 차체 겉면을 따라 휘어진 빛 띠(차체에 광선을 쏴서 겉면 점을 얻는다)
  group.updateMatrixWorld(true);
  const headMat = emissive(0xf6fbff, 5);
  const tailMat = emissive(0xe0001c, 3);
  const head = surfaceStrip(body, 0.7, +1, 0.62, 0.013, headMat);
  const tail = surfaceStrip(body, 0.88, -1, 0.66, 0.014, tailMat);
  group.add(head, tail);
  // 문 틈 선
  const lineMat = new THREE.LineBasicMaterial({ color: 0x1a1d22 });
  const segs: THREE.Vector3[] = [];
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x8f959c, metalness: 1, roughness: 0.3 });
  for (const sx of [-1, 1]) {
    for (const z of [0.78, -0.12, -1.0]) {
      const pts: THREE.Vector3[] = [];
      for (let y = 0.34; y <= 0.9; y += 0.04) {
        const h = rayHit(body, new THREE.Vector3(sx * 3, y, z), new THREE.Vector3(-sx, 0, 0));
        if (h) pts.push(h.point.clone().addScaledVector(new THREE.Vector3(sx, 0, 0), 0.003));
      }
      for (let i = 0; i + 1 < pts.length; i++) segs.push(pts[i]!, pts[i + 1]!);
    }
    // 손잡이
    const hit = rayHit(body, new THREE.Vector3(sx * 3, 0.82, 0.2), new THREE.Vector3(-sx, 0, 0));
    if (hit) {
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.025, 0.14), handleMat);
      hd.position.copy(hit.point).add(new THREE.Vector3(sx * 0.004, 0, 0));
      group.add(hd);
    }
  }
  if (segs.length) group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segs), lineMat));
  // 옆거울
  for (const sx of [-1, 1]) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.17), paint);
    mir.position.set(sx * 0.98, 0.98, 0.78);
    group.add(mir);
  }
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = false;
  });
  mergeStatic(group, [...wheels.map((w) => w.parent!)]);
  return { group, wheels, frontWheels: front, length: LEN, eye: new THREE.Vector3(0.28, 1.14, 0.08), tail, head, paint };
}
