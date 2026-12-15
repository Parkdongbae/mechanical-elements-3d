// 그리기 호출 줄이기(정주영 박물관 관 공용): kit.panel 로 단 벽 패널(앞면 그림판 + 뒤판 + 어두운 모드의 뒤 후광)은
// 패널마다 재질이 새로 만들어져 패널 하나에 그리기 호출 2~3 번이 든다. 패널은 움직이지 않으므로 관을 다 지은 뒤
// 앞면 그림은 큰 그림 한 장(아틀라스)에 옮겨 그려 한 메시로, 뒤판은 한 메시로, 후광은 꼭짓점 색으로 주제색을 살려 한 메시로 합친다.
// 겉모습(크기·자리·재질 값·글)은 그대로다. 대상은 관 뿌리(kit.root)에 바로 붙은 패널 묶음뿐이다(움직이는 묶음 속 패널은 건드리지 않는다).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { haloTexture, radialTexture } from '../../musk/kit/text';

interface PanelParts {
  group: THREE.Group;
  face: THREE.Mesh;
  back: THREE.Mesh;
  halo: THREE.Mesh | null;
  cv: HTMLCanvasElement;
}

function asPanel(o: THREE.Object3D, haloTex: THREE.Texture): PanelParts | null {
  if (!(o as THREE.Group).isGroup || !o.visible || o.name) return null;
  const kids = o.children as THREE.Mesh[];
  if (kids.length !== 2 && kids.length !== 3) return null;
  const [face, back, halo] = kids;
  if (!face?.isMesh || !back?.isMesh || face.children.length || back.children.length) return null;
  if (face.geometry.type !== 'PlaneGeometry' || back.geometry.type !== 'BoxGeometry') return null;
  const fm = face.material as THREE.MeshStandardMaterial;
  const bm = back.material as THREE.MeshStandardMaterial;
  if (Array.isArray(fm) || fm.type !== 'MeshStandardMaterial' || !fm.map || fm.emissiveMap !== fm.map) return null;
  if (Array.isArray(bm) || bm.type !== 'MeshStandardMaterial' || bm.map || bm.color.getHex() !== 0x111418) return null;
  const cv = fm.map.image as HTMLCanvasElement;
  if (!(cv instanceof HTMLCanvasElement) || cv.width !== 1024 || cv.height > 1024) return null;
  if (!face.visible || !back.visible) return null;
  if (halo) {
    const hm = halo.material as THREE.MeshBasicMaterial;
    if (!halo.isMesh || Array.isArray(hm) || hm.map !== haloTex || halo.children.length || !halo.visible) return null;
  }
  return { group: o as THREE.Group, face, back, halo: halo ?? null, cv };
}

function clean(g: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const out = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m);
  for (const name of Object.keys(out.attributes)) if (!['position', 'normal', 'uv'].includes(name)) out.deleteAttribute(name);
  return out;
}

/** root 에 바로 붙은 kit.panel 패널들을 합친다. 합친 패널 수를 돌려준다 */
export function mergeKitPanels(root: THREE.Object3D, name = 'hall:panels'): number {
  const haloTex = haloTexture();
  const list = root.children.map((o) => asPanel(o, haloTex)).filter((p): p is PanelParts => !!p);
  if (list.length < 2) return 0;
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const local = (o: THREE.Object3D): THREE.Matrix4 => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
  const out = new THREE.Group();
  out.name = name;
  // 아틀라스: 넓이 2048(패널 그림 두 장), 높이는 모자라면 여러 장으로 나눈다(장마다 최대 4096)
  const AW = 2048;
  const AH_MAX = 4096;
  const pages: PanelParts[][] = [];
  {
    let page: PanelParts[] = [];
    let used = 0;
    let rowH = 0;
    let col = 0;
    for (const p of list) {
      const h = p.cv.height;
      if (col === 2) {
        used += rowH;
        rowH = 0;
        col = 0;
      }
      if (used + Math.max(rowH, h) > AH_MAX) {
        pages.push(page);
        page = [];
        used = 0;
        rowH = 0;
        col = 0;
      }
      page.push(p);
      rowH = Math.max(rowH, h);
      col++;
    }
    if (page.length) pages.push(page);
  }
  const fm0 = list[0]!.face.material as THREE.MeshStandardMaterial;
  for (const page of pages) {
    if (page.length < 2) continue;
    // 자리 정하기(두 칸씩 한 줄)
    const place: { x: number; y: number }[] = [];
    let y = 0;
    for (let i = 0; i < page.length; i += 2) {
      const a = page[i]!;
      const b = page[i + 1];
      place.push({ x: 0, y });
      if (b) place.push({ x: 1024, y });
      y += Math.max(a.cv.height, b?.cv.height ?? 0);
    }
    const AH = 1 << Math.ceil(Math.log2(Math.max(2, y)));
    const atlas = document.createElement('canvas');
    atlas.width = AW;
    atlas.height = AH;
    const g = atlas.getContext('2d')!;
    const geos: THREE.BufferGeometry[] = [];
    page.forEach((p, i) => {
      const at = place[i]!;
      g.drawImage(p.cv, at.x, at.y);
      const geo = clean(p.face.geometry, local(p.face));
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) {
        uv.setXY(k, (at.x + uv.getX(k) * p.cv.width) / AW, 1 - (at.y + (1 - uv.getY(k)) * p.cv.height) / AH);
      }
      geos.push(geo);
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((gg) => gg.dispose());
    if (!merged) continue;
    const tex = new THREE.CanvasTexture(atlas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = fm0.map?.anisotropy ?? 8;
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: fm0.emissiveIntensity, roughness: fm0.roughness, metalness: fm0.metalness });
    const mesh = new THREE.Mesh(merged, mat);
    mesh.receiveShadow = page.some((p) => p.face.receiveShadow);
    out.add(mesh);
    for (const p of page) {
      const m = p.face.material as THREE.MeshStandardMaterial;
      p.face.removeFromParent();
      p.face.geometry.dispose();
      m.map?.dispose();
      m.dispose();
    }
  }
  // 뒤판
  {
    const geos = list.map((p) => clean(p.back.geometry, local(p.back)));
    const merged = mergeGeometries(geos, false);
    geos.forEach((gg) => gg.dispose());
    if (merged) {
      const bm = list[0]!.back.material as THREE.MeshStandardMaterial;
      const mesh = new THREE.Mesh(merged, bm);
      mesh.castShadow = list.some((p) => p.back.castShadow);
      mesh.receiveShadow = list.some((p) => p.back.receiveShadow);
      out.add(mesh);
      for (const p of list) {
        p.back.removeFromParent();
        p.back.geometry.dispose();
        if (p.back.material !== bm) (p.back.material as THREE.Material).dispose();
      }
    }
  }
  // 후광(어두운 모드): 주제색을 꼭짓점 색으로
  const halos = list.filter((p) => p.halo);
  if (halos.length > 1) {
    const h0 = halos[0]!.halo!.material as THREE.MeshBasicMaterial;
    const geos = halos.map((p) => {
      const geo = clean(p.halo!.geometry, local(p.halo!));
      const c = (p.halo!.material as THREE.MeshBasicMaterial).color;
      const arr = new Float32Array(geo.attributes.position!.count * 3);
      for (let k = 0; k < arr.length; k += 3) {
        arr[k] = c.r;
        arr[k + 1] = c.g;
        arr[k + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return geo;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((gg) => gg.dispose());
    if (merged) {
      const mat = new THREE.MeshBasicMaterial({ map: h0.map, vertexColors: true, transparent: true, opacity: h0.opacity, blending: h0.blending, depthWrite: false });
      const mesh = new THREE.Mesh(merged, mat);
      mesh.renderOrder = halos[0]!.halo!.renderOrder;
      out.add(mesh);
      for (const p of halos) {
        p.halo!.removeFromParent();
        p.halo!.geometry.dispose();
        (p.halo!.material as THREE.Material).dispose();
      }
    }
  }
  for (const p of list) if (!p.group.children.length) p.group.removeFromParent();
  root.add(out);
  return list.length;
}

/**
 * 그리기 호출 줄이기: 키트가 만든 전시대 받침(둥근 받침 = 돌림체·윗판·빛 고리 둘, 네모 받침 = 몸통·발·빛 줄 넷·윗판)은
 * 전시대마다 재질을 새로 만들어 따로 그려진다. 받침은 움직이지 않으므로 겉모습(재질 값)이 같은 것끼리 관 전체에서 하나로 합친다.
 */
export function mergePedestals(root: THREE.Object3D, name = 'hall:pedestals'): void {
  const round = ['LatheGeometry', 'CircleGeometry', 'TorusGeometry', 'TorusGeometry'];
  const square = ['BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'BoxGeometry', 'PlaneGeometry'];
  const buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean }>();
  const sig = (m: THREE.Material): string => {
    const s = m as THREE.MeshPhysicalMaterial;
    return [m.type, s.color?.getHex(), s.emissive?.getHex(), s.emissiveIntensity, s.roughness, s.metalness, s.clearcoat ?? 0, s.map ? s.map.uuid : ''].join('/');
  };
  root.updateMatrixWorld(true);
  for (const st of root.children) {
    if (!st.name.startsWith('station:')) continue;
    const ped = st.children[0];
    if (!ped || ped.type !== 'Group' || st.children.length < 2) continue;
    const types = ped.children.map((c) => (c as THREE.Mesh).geometry?.type);
    const same = (want: string[]): boolean => types.length === want.length && types.every((t, i) => t === want[i]);
    if (!same(round) && !same(square)) continue;
    for (const c of [...ped.children]) {
      const m = c as THREE.Mesh;
      const mat = m.material as THREE.Material;
      const k = sig(mat);
      const b = buckets.get(k) ?? { mat, geos: [], cast: false };
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      b.geos.push(g);
      b.cast ||= m.castShadow;
      buckets.set(k, b);
      m.removeFromParent();
      m.geometry.dispose();
      if (b.mat !== mat) mat.dispose();
    }
  }
  const out = new THREE.Group();
  out.name = name;
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  if (out.children.length) root.add(out);
}

/**
 * 그리기 호출 줄이기: 전시대마다 키트가 바닥에 깐 빛 원(lightPool, 안 본 전시대는 숨 쉬듯 밝아짐)을 한 메시로 합친다.
 * 키트는 원래 재질의 투명도를 매 프레임 바꾸므로, 돌려준 함수를 관 update 에서 불러 그 값을 합친 메시의 꼭짓점 알파로 옮긴다
 * (본 전시대·안 본 전시대의 밝기 차이와 숨 쉬는 움직임이 그대로 남는다).
 */
export function mergeStationPools(root: THREE.Object3D, name = 'hall:pools'): () => void {
  const tex = radialTexture();
  const stations = root.children.filter((o) => o.name.startsWith('station:'));
  const pools: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  for (const o of root.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.geometry.type !== 'PlaneGeometry' || m.children.length || !m.visible || m.renderOrder !== 1) continue;
    const mat = m.material as THREE.MeshBasicMaterial;
    if (Array.isArray(mat) || mat.type !== 'MeshBasicMaterial' || mat.map !== tex || !mat.transparent) continue;
    if (!stations.some((s) => Math.abs(s.position.x - m.position.x) < 1e-3 && Math.abs(s.position.z - m.position.z) < 1e-3)) continue;
    pools.push({ mesh: m, mat });
  }
  if (pools.length < 2) return () => {};
  const m0 = pools[0]!.mat;
  if (pools.some((p) => p.mat.blending !== m0.blending || p.mat.color.getHex() !== m0.color.getHex())) return () => {};
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const geos = pools.map((p) => {
    const g = clean(p.mesh.geometry, new THREE.Matrix4().multiplyMatrices(inv, p.mesh.matrixWorld));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 4).fill(1), 4));
    return g;
  });
  const counts = geos.map((g) => g.attributes.position!.count);
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) return () => {};
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: m0.color, transparent: true, opacity: 1, blending: m0.blending, depthWrite: false, fog: false, vertexColors: true });
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = name;
  mesh.renderOrder = 1;
  mesh.userData.noAO = true;
  root.add(mesh);
  for (const p of pools) {
    p.mesh.removeFromParent();
    p.mesh.geometry.dispose();
  }
  const col = merged.attributes.color as THREE.BufferAttribute;
  const last = pools.map(() => -1);
  return () => {
    let v = 0;
    let dirty = false;
    pools.forEach((p, i) => {
      const a = p.mat.opacity;
      if (a !== last[i]) {
        last[i] = a;
        for (let k = 0; k < counts[i]!; k++) col.setW(v + k, a);
        dirty = true;
      }
      v += counts[i]!;
    });
    if (dirty) col.needsUpdate = true;
  };
}

/**
 * 그리기 호출 줄이기: 이미 재질별로 합친 정적 묶음(statics) 안의 무늬 없는 표준 재질 메시들을 한 메시로 다시 합친다.
 * 재질마다 다른 값(색·거칠기·금속성·발광색×세기)은 꼭짓점 속성으로 옮기고, 셰이더에서 그 값을 그대로 쓰므로 겉모습은 같다.
 * group 바로 아래 메시만 다룬다(group 은 움직이지 않는 묶음이어야 한다). 원래 재질은 다른 물체가 함께 쓸 수 있어 버리지 않는다.
 */
export function collapseStatics(group: THREE.Object3D): number {
  const buckets = new Map<string, THREE.Mesh[]>();
  for (const o of group.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || m.children.length || !m.visible || Array.isArray(m.material)) continue;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.type !== 'MeshStandardMaterial' || mat.transparent || mat.map || mat.emissiveMap || mat.normalMap || mat.roughnessMap || mat.metalnessMap || mat.aoMap || mat.alphaMap || mat.envMap || mat.lightMap || mat.bumpMap || mat.displacementMap) continue;
    if (mat.onBeforeCompile.toString() !== THREE.Material.prototype.onBeforeCompile.toString()) continue;
    const col = m.geometry.attributes.color;
    if (mat.vertexColors ? !col || col.itemSize !== 3 : !!col) continue;
    if (!m.geometry.attributes.normal) continue;
    const k = [mat.side, mat.flatShading, mat.fog, mat.toneMapped, mat.depthWrite, mat.depthTest, mat.polygonOffset, mat.envMapIntensity, mat.wireframe, m.castShadow, m.receiveShadow, m.renderOrder].join('/');
    const list = buckets.get(k) ?? [];
    list.push(m);
    buckets.set(k, list);
  }
  let saved = 0;
  group.updateMatrixWorld(true);
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((m) => {
      const mt = m.material as THREE.MeshStandardMaterial;
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
      const n = g.attributes.position!.count;
      const src = mt.vertexColors ? (g.attributes.color as THREE.BufferAttribute) : null;
      const color = new Float32Array(n * 3);
      const rm = new Float32Array(n * 2);
      const emi = new Float32Array(n * 3);
      const e = mt.emissive.clone().multiplyScalar(mt.emissiveIntensity);
      for (let i = 0; i < n; i++) {
        color[i * 3] = mt.color.r * (src ? src.getX(i) : 1);
        color[i * 3 + 1] = mt.color.g * (src ? src.getY(i) : 1);
        color[i * 3 + 2] = mt.color.b * (src ? src.getZ(i) : 1);
        rm[i * 2] = mt.roughness;
        rm[i * 2 + 1] = mt.metalness;
        emi[i * 3] = e.r;
        emi[i * 3 + 1] = e.g;
        emi[i * 3 + 2] = e.b;
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', g.attributes.position!);
      out.setAttribute('normal', g.attributes.normal!);
      out.setAttribute('uv', g.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      out.setAttribute('color', new THREE.BufferAttribute(color, 3));
      out.setAttribute('rm', new THREE.BufferAttribute(rm, 2));
      out.setAttribute('emi', new THREE.BufferAttribute(emi, 3));
      return out;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const m0 = list[0]!.material as THREE.MeshStandardMaterial;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: m0.side, flatShading: m0.flatShading, fog: m0.fog, toneMapped: m0.toneMapped, depthWrite: m0.depthWrite, depthTest: m0.depthTest, polygonOffset: m0.polygonOffset, polygonOffsetFactor: m0.polygonOffsetFactor, polygonOffsetUnits: m0.polygonOffsetUnits, envMapIntensity: m0.envMapIntensity });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 rm;\nattribute vec3 emi;\nvarying vec2 vRm;\nvarying vec3 vEmi;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm = rm;\nvEmi = emi;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vRm;\nvarying vec3 vEmi;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vRm.x;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vRm.y;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = vEmi;');
    };
    mat.customProgramCacheKey = () => 'chung-collapse-statics';
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = list[0]!.castShadow;
    mesh.receiveShadow = list[0]!.receiveShadow;
    mesh.renderOrder = list[0]!.renderOrder;
    group.add(mesh);
    for (const m of list) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    saved += list.length - 1;
  }
  return saved;
}
