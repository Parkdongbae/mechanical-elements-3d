// 같은 차를 여러 대 놓을 때 그리기 호출을 줄인다: buildCar 결과를 재질별로 합쳐 InstancedMesh 로.
// (차 모델은 ../cars 가 만든다 — 여기서는 고치지 않고 모양만 가져다 쓴다)
// opts.spin 이면 바퀴를 따로 InstancedMesh 로 두어 set(…, roll) 의 굴림각만큼 바퀴가 돈다(움직이는 차).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildCar, type CarId } from '../cars';

export interface CarFleet {
  group: THREE.Group;
  meshes: THREE.InstancedMesh[];
  length: number;
  count: number;
  /** 바퀴 반지름(모형 크기 1 기준, m) — 굴림각 = 간 거리 / (wheelR × 크기 배율) */
  wheelR: number;
  /** i 번째 차 놓기(평면 x, z, 방향 yaw, 크기 배율, 바퀴 굴림각 rad) */
  set(i: number, x: number, y: number, z: number, yaw: number, scale?: number, roll?: number): void;
  setColor(i: number, color: number): void;
  commit(): void;
}

/** 위치·법선·uv·꼭짓점 색만 남긴 사본(차의 검은 묶음·휠·등은 꼭짓점 색으로 구분되므로 색을 꼭 남긴다) */
function clean(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g.clone();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', src.getAttribute('position'));
  if (!src.getAttribute('normal')) src.computeVertexNormals();
  out.setAttribute('normal', src.getAttribute('normal'));
  const pos = src.getAttribute('position');
  out.setAttribute('uv', src.getAttribute('uv') ?? new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  out.setAttribute('color', src.getAttribute('color') ?? new THREE.BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3));
  return out;
}

export function carFleet(id: CarId, count: number, color = 0xffffff, opts: { spin?: boolean } = {}): CarFleet {
  const car = buildCar(id, { color });
  car.group.updateMatrixWorld(true);
  // body[0] = 차체 도장(그 뒤는 유리·장식 — 색을 바꾸지 않는다)
  const paint = new Set<THREE.Material>(car.body.slice(0, 1));
  const spinSet = new Set<THREE.Object3D>(opts.spin ? car.wheels : []);
  const spinOf = (o: THREE.Object3D): THREE.Object3D | null => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (spinSet.has(p)) return p;
    return null;
  };
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  // 바퀴 본보기: 첫 바퀴의 메시(바퀴 자기 좌표로)
  const tmpl = car.wheels[0];
  const wheelBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const usedGeo = new Set<THREE.BufferGeometry>();
  const inv = new THREE.Matrix4();
  car.group.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const mat = mats[0];
    if (!mat) return;
    usedGeo.add(m.geometry);
    const sp = spinOf(m);
    if (sp) {
      if (sp !== tmpl) return;
      const g = clean(m.geometry);
      g.applyMatrix4(inv.copy(sp.matrixWorld).invert().multiply(m.matrixWorld));
      const list = wheelBuckets.get(mat) ?? [];
      list.push(g);
      wheelBuckets.set(mat, list);
      return;
    }
    const g = clean(m.geometry);
    g.applyMatrix4(m.matrixWorld);
    const list = buckets.get(mat) ?? [];
    list.push(g);
    buckets.set(mat, list);
  });
  // 바퀴마다: 차 기준 자리(pivot) + 본보기와 좌우가 다르면 y 로 반 바퀴
  const wheelT: THREE.Matrix4[] = [];
  const wheelF: THREE.Matrix4[] = [];
  if (opts.spin && tmpl) {
    const tmplLeft = tmpl.parent!.position.x < 0;
    for (const w of car.wheels) {
      const piv = w.parent!;
      wheelT.push(new THREE.Matrix4().makeTranslation(piv.position.x, piv.position.y, piv.position.z));
      wheelF.push(new THREE.Matrix4().makeRotationY(piv.position.x < 0 !== tmplLeft ? Math.PI : 0));
    }
  }
  const nW = wheelT.length;
  const group = new THREE.Group();
  const meshes: THREE.InstancedMesh[] = [];
  const wheelMeshes: THREE.InstancedMesh[] = [];
  const make = (mat: THREE.Material, geos: THREE.BufferGeometry[], n: number): THREE.InstancedMesh | null => {
    const merged = geos.length > 1 ? mergeGeometries(geos, false) : geos[0]!;
    if (geos.length > 1) geos.forEach((g) => g.dispose());
    if (!merged) return null;
    let useMat = mat;
    if (paint.has(mat)) {
      useMat = mat.clone();
      (useMat as THREE.MeshStandardMaterial).color?.set(0xffffff);
    }
    const im = new THREE.InstancedMesh(merged, useMat, n);
    im.castShadow = true;
    im.receiveShadow = true;
    if (paint.has(mat)) {
      im.userData.paint = true;
      for (let i = 0; i < n; i++) im.setColorAt(i, new THREE.Color(color));
    }
    group.add(im);
    return im;
  };
  for (const [mat, geos] of buckets) {
    const im = make(mat, geos, count);
    if (im) meshes.push(im);
  }
  // 작은 모형 바퀴는 타이어(검은 묶음)·휠(금속)을 한 재질로 합쳐 한 번에 그린다(둘 다 꼭짓점 색 재질)
  if (wheelBuckets.size > 1) {
    const all = [...wheelBuckets.values()].flat();
    const keepMat = [...wheelBuckets.keys()][0]!;
    wheelBuckets.clear();
    wheelBuckets.set(keepMat, all);
  }
  for (const [mat, geos] of wheelBuckets) {
    const im = make(mat, geos, count * nW);
    if (im) {
      im.frustumCulled = false;
      wheelMeshes.push(im);
    }
  }
  // 원래 차는 버린다(합친 사본만 쓴다)
  usedGeo.forEach((g) => g.dispose());
  for (const mat of [...buckets.keys(), ...wheelBuckets.keys()]) if (paint.has(mat)) mat.dispose();
  const m4 = new THREE.Matrix4();
  const w4 = new THREE.Matrix4();
  const r4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  return {
    group,
    meshes: [...meshes, ...wheelMeshes],
    length: car.length,
    count,
    wheelR: car.dims.R,
    set(i, x, y, z, yaw, scale = 1, roll = 0) {
      q.setFromAxisAngle(up, yaw);
      m4.compose(v.set(x, y, z), q, s.setScalar(scale));
      for (const im of meshes) im.setMatrixAt(i, m4);
      if (!nW) return;
      r4.makeRotationX(roll);
      for (let k = 0; k < nW; k++) {
        // 차 × 바퀴 자리 × 굴림(바퀴 축 x) × (좌우 반 바퀴)
        w4.copy(m4).multiply(wheelT[k]!).multiply(r4).multiply(wheelF[k]!);
        for (const im of wheelMeshes) im.setMatrixAt(i * nW + k, w4);
      }
    },
    setColor(i, c) {
      for (const im of meshes) if (im.userData.paint) im.setColorAt(i, new THREE.Color(c));
    },
    commit() {
      for (const im of [...meshes, ...wheelMeshes]) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
      }
    }
  };
}
