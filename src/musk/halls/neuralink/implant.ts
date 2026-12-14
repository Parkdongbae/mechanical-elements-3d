// N1 이식 장치 확대 모형: 동전 모양 본체 + 실 64가닥 + 전극 1,024개(가닥마다 16개).
// 아래에 투명한 뇌 조각과 머리뼈 판을 두어 실이 어디로 들어가는지 보인다. 원점 = 받침 윗면, 가로 약 2.2 m.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { darkMetal, emissive, gloss } from '../../kit/mats';
import { mulberry, sulcus } from './brain';

export const THREADS = 64;
export const PER_THREAD = 16;

export interface ImplantModel {
  group: THREE.Group;
  /** 실·전극을 보이게(1) / 본체만(0) */
  setReveal(k: number): void;
  /** 신호 빛이 훑는 세기 */
  setSignal(on: boolean): void;
  update(dt: number, t: number): void;
  /** 본체·실·전극 말풍선 자리(그룹 좌표) */
  anchors: { body: THREE.Vector3; threads: THREE.Vector3; electrodes: THREE.Vector3 };
}

const SLAB = { w: 2.3, h: 0.62, d: 1.7 };

export function buildImplant(): ImplantModel {
  const group = new THREE.Group();
  const slabTop = SLAB.h; // 받침 위로 조각 높이

  // 투명한 뇌 조각(조직): 윗면은 이랑·고랑이 있는 뇌 겉면
  const tGeo = new THREE.BoxGeometry(SLAB.w, SLAB.h, SLAB.d, 104, 1, 76);
  {
    const pos = tGeo.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const hi = new THREE.Color(0xe7cdfb);
    const lo = new THREE.Color(0x5a2f9a);
    const side = new THREE.Color(0xb48ee8);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y > 0) {
        const sk = sulcus(x * 1.1, 0.4, z * 1.1, 3.4);
        pos.setY(i, y - 0.04 * sk);
        c.copy(hi).lerp(lo, Math.pow(sk, 1.2) * 0.8);
      } else c.copy(side);
      col.set([c.r, c.g, c.b], i * 3);
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    tGeo.computeVertexNormals();
  }
  const tissue = new THREE.Mesh(
    tGeo,
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x2a1252, emissiveIntensity: 0.6, roughness: 0.4, clearcoat: 0.5, sheen: 0.5, sheenColor: new THREE.Color(0xf0d0ff), transparent: true, opacity: 0.5, depthWrite: false, envMapIntensity: 1.1 })
  );
  tissue.position.y = SLAB.h / 2;
  tissue.renderOrder = 5;
  group.add(tissue);
  // 머리뼈 판(조직 위, 본체 둘레만): 얇은 고리판
  const skullShape = new THREE.Shape();
  skullShape.absarc(0, 0, 0.78, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.55, 0, Math.PI * 2, true);
  skullShape.holes.push(hole);
  const skullGeo = new THREE.ExtrudeGeometry(skullShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 48 });
  skullGeo.rotateX(-Math.PI / 2);
  const skull = new THREE.Mesh(skullGeo, new THREE.MeshStandardMaterial({ color: 0xe9e1d4, roughness: 0.55, metalness: 0.0 }));
  skull.position.y = slabTop;
  group.add(skull);

  // 본체: 둥근 모서리 동전 + 윗면 덮개 + 빛 고리
  const prof: THREE.Vector2[] = [];
  const R = 0.55;
  const T = 0.14;
  prof.push(new THREE.Vector2(0, 0));
  prof.push(new THREE.Vector2(R - 0.05, 0));
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * Math.PI;
    prof.push(new THREE.Vector2(R - 0.05 + Math.cos(a) * 0.05, 0.05 + Math.sin(a) * 0.05 + 0.0));
  }
  prof.push(new THREE.Vector2(R, T - 0.02));
  prof.push(new THREE.Vector2(R - 0.04, T));
  prof.push(new THREE.Vector2(0, T));
  const bodyGeo = new THREE.LatheGeometry(prof, 64);
  const bodyMesh = new THREE.Mesh(bodyGeo, gloss(0xf1f2f6, 0.14));
  bodyMesh.position.y = slabTop;
  bodyMesh.castShadow = true;
  group.add(bodyMesh);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.012, 8, 64), emissive(0xb87dff, 4));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = slabTop + T + 0.002;
  group.add(ring);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.012, 48), darkMetal({ color: 0x1b1d26 }));
  cap.position.y = slabTop + T + 0.004;
  group.add(cap);

  // 실 64가닥: 본체 아래 한곳에서 부채꼴로 퍼져 조직 속으로 내려간다
  const rnd = mulberry(11);
  const tubeGeos: THREE.BufferGeometry[] = [];
  const curves: THREE.CatmullRomCurve3[] = [];
  const cols = 8;
  const rows = 8;
  for (let k = 0; k < THREADS; k++) {
    const gx = (k % cols) / (cols - 1) - 0.5;
    const gz = Math.floor(k / cols) / (rows - 1) - 0.5;
    const ex = gx * 1.7 + (rnd() - 0.5) * 0.05;
    const ez = gz * 1.25 + (rnd() - 0.5) * 0.05;
    const depth = 0.4 + rnd() * 0.14;
    const sx = gx * 0.3;
    const sz = gz * 0.3;
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(sx, slabTop + 0.0, sz),
        new THREE.Vector3(sx * 1.4, slabTop - 0.06, sz * 1.4),
        new THREE.Vector3(ex * 0.8, slabTop - 0.17, ez * 0.8),
        new THREE.Vector3(ex, slabTop - depth, ez)
      ],
      false,
      'catmullrom',
      0.5
    );
    curves.push(curve);
    const tg = new THREE.TubeGeometry(curve, 16, 0.0075, 4, false);
    tubeGeos.push(tg.index ? tg.toNonIndexed() : tg);
    tg.dispose();
  }
  const merged = mergeGeometries(tubeGeos, false)!;
  tubeGeos.forEach((g) => g.dispose());
  const threadMesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ color: 0xf0d9ff, emissive: 0x8e57e0, emissiveIntensity: 0.9, roughness: 0.4 }));
  group.add(threadMesh);

  // 전극 1,024개: 가닥의 아랫부분(가닥 길이의 45~100 %)에 16개씩
  const eGeo = new THREE.SphereGeometry(0.0155, 6, 4);
  const eMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const electrodes = new THREE.InstancedMesh(eGeo, eMat, THREADS * PER_THREAD);
  const m4 = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const eu: number[] = []; // 전극의 가닥 위 위치(0~1) — 신호 훑기에 쓴다
  const ex: number[] = [];
  let n = 0;
  for (let k = 0; k < THREADS; k++) {
    for (let j = 0; j < PER_THREAD; j++) {
      const u = 0.45 + (j / (PER_THREAD - 1)) * 0.55;
      curves[k]!.getPointAt(u, p);
      m4.makeTranslation(p.x, p.y, p.z);
      electrodes.setMatrixAt(n, m4);
      electrodes.setColorAt(n, new THREE.Color(0xffd36e));
      eu.push(u);
      ex.push(p.x);
      n++;
    }
  }
  electrodes.frustumCulled = false;
  electrodes.renderOrder = 4;
  group.add(electrodes);

  const base = new THREE.Color(0xe0a93a);
  const hot = new THREE.Color(0xfff2c4);
  const col = new THREE.Color();
  let reveal = 1;
  let signal = true;
  let wave = 0;

  const setReveal = (k: number): void => {
    reveal = k;
    threadMesh.visible = k > 0.02;
    electrodes.visible = k > 0.02;
    (threadMesh.material as THREE.MeshStandardMaterial).opacity = 1;
    threadMesh.scale.setScalar(1);
    tissue.material.opacity = 0.42 + (1 - k) * 0.4;
  };
  void reveal;

  return {
    group,
    setReveal,
    setSignal(on: boolean): void {
      signal = on;
    },
    anchors: {
      body: new THREE.Vector3(0, slabTop + 0.3, 0),
      threads: new THREE.Vector3(-1.45, slabTop - 0.2, 0.3),
      electrodes: new THREE.Vector3(1.45, slabTop - 0.2, 0.3)
    },
    update(dt: number, t: number): void {
      wave += dt;
      if (!electrodes.visible) return;
      // 신호가 가닥 위에서 아래로, 옆으로 번지며 지나가는 물결
      for (let i = 0; i < n; i++) {
        let g = 0;
        if (signal) {
          const ph = wave * 1.4 - eu[i]! * 1.6 - ex[i]! * 0.5;
          g = Math.max(0, Math.sin(ph * 3.0)) ** 6;
        } else {
          g = 0;
        }
        col.copy(base).multiplyScalar(0.7).lerp(hot, g);
        electrodes.setColorAt(i, col);
      }
      if (electrodes.instanceColor) electrodes.instanceColor.needsUpdate = true;
      ring.scale.setScalar(1 + Math.sin(t * 2.4) * 0.01);
    }
  };
}
