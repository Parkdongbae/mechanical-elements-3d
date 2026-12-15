// 로봇 모델용 「단단한 뼈대 입히기」: 부품마다 붙을 뼈를 정하고, 같은 재질 부품을 모두 한 SkinnedMesh 로 합친다.
// 로봇 한 대 = 재질 수만큼의 그리기 호출(관절이 몇 개든). 색은 꼭짓점 색으로 칠한다.
// 부품 모양 도우미(둥근 모서리 상자·캡슐·관 등)도 여기에 둔다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type MatKey = 'shell' | 'mech' | 'glow';

interface Part {
  geo: THREE.BufferGeometry;
  bone: number;
  color: THREE.Color;
  mat: MatKey;
}

export interface Rig {
  group: THREE.Group;
  bones: THREE.Bone[];
  byName: Record<string, THREE.Bone>;
  skeleton: THREE.Skeleton;
  meshes: THREE.SkinnedMesh[];
  dispose(): void;
}

export class RigBuilder {
  private bones: THREE.Bone[] = [];
  private names: Record<string, THREE.Bone> = {};
  private parts: Part[] = [];

  bone(name: string, parent: string | null, pos: [number, number, number]): string {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(...pos);
    if (parent) this.names[parent]!.add(b);
    this.bones.push(b);
    this.names[name] = b;
    return name;
  }

  /** 부품(뼈 좌표의 모양) */
  add(bone: string, geo: THREE.BufferGeometry, color: number, mat: MatKey = 'shell', at?: { p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] }): void {
    if (at) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...(at.p ?? [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(at.r ?? [0, 0, 0]))),
        new THREE.Vector3(...(at.s ?? [1, 1, 1]))
      );
      geo.applyMatrix4(m);
    }
    const idx = this.bones.indexOf(this.names[bone]!);
    this.parts.push({ geo, bone: idx, color: new THREE.Color(color), mat });
  }

  build(mats: Record<MatKey, THREE.Material>, name: string): Rig {
    const group = new THREE.Group();
    group.name = name;
    const root = this.bones[0]!;
    group.add(root);
    group.updateMatrixWorld(true);
    const lists: Record<MatKey, THREE.BufferGeometry[]> = { shell: [], mech: [], glow: [] };
    for (const p of this.parts) {
      let g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
      if (g !== p.geo) p.geo.dispose();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(this.bones[p.bone]!.matrixWorld);
      const n = g.attributes.position!.count;
      const col = new Float32Array(n * 3);
      const si = new Uint16Array(n * 4);
      const sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        col[i * 3] = p.color.r;
        col[i * 3 + 1] = p.color.g;
        col[i * 3 + 2] = p.color.b;
        si[i * 4] = p.bone;
        sw[i * 4] = 1;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      lists[p.mat].push(g);
    }
    const skeleton = new THREE.Skeleton(this.bones);
    const meshes: THREE.SkinnedMesh[] = [];
    for (const k of ['shell', 'mech', 'glow'] as MatKey[]) {
      const l = lists[k];
      if (!l.length) continue;
      const merged = mergeGeometries(l, false)!;
      l.forEach((g) => g.dispose());
      const m = new THREE.SkinnedMesh(merged, mats[k]);
      m.name = `${name}:${k}`;
      m.frustumCulled = false;
      m.castShadow = k !== 'glow';
      m.receiveShadow = k !== 'glow';
      group.add(m);
      m.bind(skeleton);
      meshes.push(m);
    }
    return {
      group,
      bones: this.bones,
      byName: this.names,
      skeleton,
      meshes,
      dispose(): void {
        skeleton.dispose();
      }
    };
  }
}

// ───────── 모양 도우미 ─────────

/** 둥근 모서리 상자(가운데가 원점) */
export function rbox(w: number, h: number, d: number, r: number, seg = 3): THREE.BufferGeometry {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
}

/** 원기둥(축 = y) */
export function cyl(r: number, h: number, seg = 20, r2 = r): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r2, r, h, seg);
}

/** 축이 x 인 원기둥 */
export function cylX(r: number, h: number, seg = 20): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, h, seg);
  g.rotateZ(Math.PI / 2);
  return g;
}

/** 축이 z 인 원기둥 */
export function cylZ(r: number, h: number, seg = 20): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, h, seg);
  g.rotateX(Math.PI / 2);
  return g;
}

/** 캡슐(축 = y, 전체 길이 len) */
export function caps(r: number, len: number, seg = 12): THREE.BufferGeometry {
  return new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 4, seg);
}

/** 두 점을 잇는 관(케이블) */
export function tube(pts: [number, number, number][], r: number, seg = 24): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, seg, r, 6, false);
}

/** 단면 곡선을 돌린 몸(축 = y). prof: [반지름, 높이] */
export function lathe(prof: [number, number][], seg = 28): THREE.BufferGeometry {
  return new THREE.LatheGeometry(
    prof.map(([r, y]) => new THREE.Vector2(r, y)),
    seg
  );
}

/** 위·아래 반지름이 다르고 납작한(타원) 다리 외장: 길이 len 이 -y 로 뻗는다(원점 = 위 끝) */
export function limbShell(len: number, rTop: number, rBot: number, flat = 0.7, seg = 18): THREE.BufferGeometry {
  const prof: [number, number][] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    // 가운데가 조금 불룩한 외장
    const bulge = Math.sin(k * Math.PI) * 0.18;
    const r = (rTop + (rBot - rTop) * k) * (1 + bulge);
    prof.push([Math.max(0.002, r), -len * k]);
  }
  prof.unshift([0.001, 0.0005]);
  prof.push([0.001, -len - 0.0005]);
  // 돌림체 면이 바깥을 보게 아래에서 위로
  const g = lathe(prof.reverse(), seg);
  g.scale(1, 1, flat);
  return g;
}
