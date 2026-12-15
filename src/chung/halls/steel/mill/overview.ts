// 방 안 「네 단계」 모형(받침 위, 1 m 안팎의 작은 모형): ① 제선(고로·열풍로·쇳물차) → ② 제강(전로·랜스·래들)
// → ③ 연속 주조(턴디시·주형·굽은 가닥·자르기·슬래브) → ④ 압연(가열로·스탠드 넷·띠) → 코일 → 자동차 문짝.
// 원점 = 받침 윗면 가운데 아래 좌표(x 는 방 x 그대로 쓰도록 바깥에서 x 만 맞춘다). 움직이지 않으므로 바깥에서 합친다.

import * as THREE from 'three';
import { addHeat, hotMaterial } from './hot';
import { ringTexture } from './line';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Overview {
  group: THREE.Group;
  /** 단계 이름표 자리(그룹 좌표) */
  anchors: { bf: THREE.Vector3; bof: THREE.Vector3; cast: THREE.Vector3; roll: THREE.Vector3; coil: THREE.Vector3; door: THREE.Vector3 };
  /** 흐름 길(그룹 좌표) */
  flow: THREE.Vector3[];
  /** 달궈진 부분(온도 속성이 있어 합치기에서 뺀다) */
  hot: THREE.Mesh;
}

export function buildOverview(bright = false): Overview {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x7d858e, metalness: 0.7, roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x30353b, metalness: 0.6, roughness: 0.5 });
  const brick = new THREE.MeshStandardMaterial({ color: 0x6d4638, metalness: 0.2, roughness: 0.8 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff7a1a, emissiveIntensity: 3.4 });
  const glowY = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc04a, emissiveIntensity: 3.6 });
  const panel = new THREE.MeshStandardMaterial({ color: 0xa9b1ba, metalness: 0.85, roughness: 0.28 });
  const hot = hotMaterial({ glow: bright ? 1.9 : 1 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rz = 0): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(0, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const lathe = (pts: [number, number][], seg = 28): THREE.LatheGeometry => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
  const pipe = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material = steel): void => {
    const d = new THREE.Vector3().subVectors(b, a);
    const m = add(new THREE.CylinderGeometry(r, r, d.length(), 10), mat, 0, 0, 0);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };

  // ① 제선: 고로 + 열풍로 셋 + 쇳물차
  const bfX = 9.0;
  const bfZ = 0.12;
  add(lathe([[0.001, 0], [0.3, 0], [0.3, 0.14], [0.36, 0.42], [0.38, 0.58], [0.27, 1.12], [0.21, 1.26], [0.13, 1.34], [0.001, 1.36]]), steel, bfX, 0, bfZ);
  add(new THREE.TorusGeometry(0.4, 0.035, 8, 32), dark, bfX, 0.32, bfZ, 0, 0).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) pipe(new THREE.Vector3(bfX + s * 0.08, 1.34, bfZ), new THREE.Vector3(bfX + s * 0.08, 1.62, bfZ - 0.05), 0.04);
  pipe(new THREE.Vector3(bfX - 0.08, 1.62, bfZ - 0.05), new THREE.Vector3(bfX + 0.45, 1.1, bfZ - 0.45), 0.045);
  add(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 16), dark, bfX + 0.45, 0.8, bfZ - 0.45);
  for (const [i, x] of [8.42, 8.66, 8.9].entries()) {
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 18), brick, x, 0.45, -0.55);
    add(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), brick, x, 0.9, -0.55);
    if (i === 2) pipe(new THREE.Vector3(x, 0.32, -0.55), new THREE.Vector3(bfX, 0.32, bfZ - 0.38), 0.035);
  }
  // 출선구 빛 + 쇳물 도랑
  add(new THREE.BoxGeometry(0.1, 0.06, 0.08), glow, bfX + 0.34, 0.08, bfZ + 0.12);
  const trough = new THREE.BoxGeometry(0.42, 0.025, 0.05);
  addHeat(trough, () => 0.85);
  add(trough, hot, bfX + 0.6, 0.05, bfZ + 0.22, 0, -0.12);
  // 쇳물차(어뢰 모양) + 레일
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(1.4, 0.02, 0.025), dark, 10.05, 0.012, 0.32 + s * 0.09);
  add(new THREE.CapsuleGeometry(0.11, 0.42, 6, 16), dark, 10.05, 0.2, 0.32, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 14), glow, 10.05, 0.31, 0.32);
  for (const dx of [-0.24, 0.24]) add(new THREE.BoxGeometry(0.16, 0.07, 0.22), dark, 10.05 + dx, 0.06, 0.32);

  // ② 제강: 전로 + 랜스 + 덮개 굴뚝, 래들
  const cvX = 11.2;
  const cvZ = 0.05;
  add(lathe([[0.001, 0.1], [0.17, 0.1], [0.25, 0.2], [0.27, 0.42], [0.2, 0.62], [0.12, 0.72], [0.11, 0.76]]), dark, cvX, 0, cvZ);
  add(new THREE.CircleGeometry(0.1, 20), glowY, cvX, 0.755, cvZ).rotation.x = -Math.PI / 2;
  add(new THREE.TorusGeometry(0.29, 0.03, 8, 32), steel, cvX, 0.42, cvZ).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.42, 0.08), steel, cvX, 0.21, cvZ + s * 0.36);
  pipe(new THREE.Vector3(cvX, 0.82, cvZ), new THREE.Vector3(cvX, 1.55, cvZ), 0.018, steel);
  add(new THREE.BoxGeometry(0.34, 0.14, 0.34), dark, cvX, 1.0, cvZ);
  pipe(new THREE.Vector3(cvX, 1.07, cvZ - 0.1), new THREE.Vector3(cvX, 1.42, cvZ - 0.55), 0.09, dark);
  // 래들
  add(lathe([[0.001, 0], [0.13, 0], [0.16, 0.3], [0.17, 0.31]]), brick, 12.1, 0.02, 0.3);
  add(new THREE.CircleGeometry(0.15, 20), glowY, 12.1, 0.31, 0.3).rotation.x = -Math.PI / 2;

  // ③ 연속 주조: 래들 받침 → 턴디시 → 주형 → 굽은 가닥 → 자르기 → 슬래브
  const mX = 13.0;
  const R = 0.55;
  const y0 = 0.12 + R;
  add(lathe([[0.001, 0], [0.12, 0], [0.14, 0.22], [0.15, 0.23]]), brick, mX, 1.08, 0);
  add(new THREE.CircleGeometry(0.13, 18), glowY, mX, 1.305, 0).rotation.x = -Math.PI / 2;
  add(new THREE.BoxGeometry(0.06, 0.95, 0.06), dark, mX - 0.25, 0.47, -0.25);
  add(new THREE.BoxGeometry(0.4, 0.05, 0.06), dark, mX - 0.1, 1.06, -0.25);
  add(new THREE.BoxGeometry(0.42, 0.1, 0.22), brick, mX, 0.96, 0);
  add(new THREE.BoxGeometry(0.36, 0.012, 0.16), glow, mX, 1.012, 0);
  add(new THREE.BoxGeometry(0.16, 0.16, 0.2), new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.9, roughness: 0.3 }), mX, y0 + 0.08, 0);
  const strandPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI + (i / 18) * (Math.PI / 2);
    strandPts.push(new THREE.Vector3(mX + R + R * Math.cos(a), y0 + R * Math.sin(a), 0));
  }
  for (let x = mX + R + 0.1; x <= 15.0; x += 0.1) strandPts.push(new THREE.Vector3(x, 0.12, 0));
  const curve = new THREE.CatmullRomCurve3(strandPts);
  const tube = new THREE.TubeGeometry(curve, 80, 0.05, 4, false);
  tube.rotateX(0);
  addHeat(tube, (p) => 0.92 - 0.35 * Math.min(1, Math.max(0, (p.x - mX) / (15.0 - mX)) + 0.1 * (p.y > 0.3 ? 0 : 1)));
  add(tube, hot, 0, 0, 0);
  // 받침 롤(가닥 둘레)
  for (let i = 1; i < 26; i++) {
    const u = i / 26;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const n = new THREE.Vector3(-t.y, t.x, 0);
    for (const s of [-1, 1]) {
      const r = add(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 8), steel, p.x + n.x * s * 0.075, p.y + n.y * s * 0.075, 0);
      r.rotation.x = Math.PI / 2;
    }
  }
  add(new THREE.BoxGeometry(0.06, 0.5, 0.06), dark, 14.0, 0.25, -0.25);
  add(new THREE.BoxGeometry(0.06, 0.5, 0.06), dark, 14.0, 0.25, 0.25);
  // 자르는 불꽃 자리 + 자른 슬래브
  add(new THREE.BoxGeometry(0.1, 0.08, 0.26), dark, 14.85, 0.26, 0);
  add(new THREE.SphereGeometry(0.025, 10, 8), glowY, 14.85, 0.18, 0.06);
  for (const [i, x] of [15.25, 15.6].entries()) {
    const sb = new THREE.BoxGeometry(0.3, 0.09, 0.2);
    addHeat(sb, () => 0.55 - i * 0.12);
    add(sb, hot, x, 0.06 + i * 0.0, 0.05 - i * 0.02);
  }

  // ④ 압연: 작은 가열로 + 스탠드 넷 + 판
  add(new THREE.BoxGeometry(0.4, 0.32, 0.5), brick, 15.98, 0.16, 0);
  add(new THREE.PlaneGeometry(0.3, 0.1), glow, 16.181, 0.14, 0, Math.PI / 2);
  const standX = [16.45, 16.8, 17.15, 17.5];
  const thick = [0.06, 0.042, 0.03, 0.02, 0.014];
  for (const [i, x] of standX.entries()) {
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.07, 0.46, 0.05), dark, x, 0.23, s * 0.2);
    add(new THREE.BoxGeometry(0.12, 0.05, 0.46), dark, x, 0.47, 0);
    const h = thick[i + 1]!;
    for (const s of [-1, 1]) {
      const r = add(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 12), steel, x, 0.12 + s * (h / 2 + 0.035), 0);
      r.rotation.x = Math.PI / 2;
    }
  }
  const segs: [number, number, number, number][] = [[16.18, 16.45, thick[0]!, 0.85], [16.45, 16.8, thick[1]!, 0.78], [16.8, 17.15, thick[2]!, 0.7], [17.15, 17.5, thick[3]!, 0.62], [17.5, 18.18, thick[4]!, 0.45]];
  for (const [a, b, h, k] of segs) {
    const sg = new THREE.BoxGeometry(b - a, h, 0.26);
    addHeat(sg, () => k);
    add(sg, hot, (a + b) / 2, 0.12, 0);
  }
  // 코일
  const coilMat = new THREE.MeshStandardMaterial({ color: 0x75797e, metalness: 0.7, roughness: 0.4 });
  const cside = add(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 28, 1, true), coilMat, 18.38, 0.17, 0);
  cside.rotation.x = Math.PI / 2;
  const ringM = new THREE.MeshStandardMaterial({ map: ringTexture(), color: 0x9aa0a6, metalness: 0.5, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const cap = add(new THREE.CircleGeometry(0.17, 28), ringM, 18.38, 0.17, s * 0.131);
    if (s < 0) cap.rotation.y = Math.PI;
  }
  add(new THREE.BoxGeometry(0.3, 0.04, 0.3), dark, 18.38, 0.02, 0);

  // 자동차 문짝(프레스로 찍은 강판 — 바깥 판 모양, 창문 자리 뚫림)
  const door = doorShape(0.62, 0.56);
  const dg = new THREE.ExtrudeGeometry(door, { depth: 0.012, bevelEnabled: false, curveSegments: 12 });
  dg.translate(-0.31, 0, -0.006);
  const dm = add(dg, panel, 19.3, 0.1, 0, -0.25);
  dm.castShadow = true;
  add(new THREE.BoxGeometry(0.5, 0.1, 0.18), dark, 19.3, 0.05, 0);

  // 달궈진 부분을 온도 속성째 하나로 합친다(키트 합치기는 온도 속성을 버리므로)
  const hotGeos: THREE.BufferGeometry[] = [];
  for (const c of [...g.children]) {
    const m = c as THREE.Mesh;
    if (m.isMesh && m.material === hot) {
      m.updateMatrix();
      hotGeos.push(m.geometry.clone().applyMatrix4(m.matrix));
      m.geometry.dispose();
      g.remove(m);
    }
  }
  const hotMesh = new THREE.Mesh(mergeGeometries(hotGeos, false)!, hot);
  hotGeos.forEach((x) => x.dispose());
  g.add(hotMesh);

  return {
    hot: hotMesh,
    group: g,
    anchors: {
      bf: new THREE.Vector3(9.5, 1.95, 0),
      bof: new THREE.Vector3(11.65, 1.95, 0),
      cast: new THREE.Vector3(14.0, 1.95, 0),
      roll: new THREE.Vector3(16.95, 1.95, 0),
      coil: new THREE.Vector3(18.38, 1.2, 0),
      door: new THREE.Vector3(19.3, 1.2, 0)
    },
    flow: [new THREE.Vector3(8.3, 0.03, 0.62), new THREE.Vector3(19.7, 0.03, 0.62)]
  };
}

/** 자동차 앞문 옆모습 윤곽(창문 자리는 구멍). 원점 = 아래 왼쪽, 너비 w, 높이 h */
export function doorShape(w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.02 * w, 0);
  s.lineTo(0.92 * w, 0);
  s.quadraticCurveTo(w, 0, w, 0.1 * h);
  s.lineTo(w, 0.55 * h);
  s.lineTo(0.98 * w, 0.62 * h);
  s.quadraticCurveTo(0.92 * w, 0.98 * h, 0.55 * w, h);
  s.lineTo(0.12 * w, h);
  s.lineTo(0.0, 0.62 * h);
  s.lineTo(0.0, 0.08 * h);
  s.quadraticCurveTo(0, 0, 0.02 * w, 0);
  const win = new THREE.Path();
  win.moveTo(0.1 * w, 0.66 * h);
  win.lineTo(0.9 * w, 0.66 * h);
  win.quadraticCurveTo(0.86 * w, 0.92 * h, 0.55 * w, 0.93 * h);
  win.lineTo(0.17 * w, 0.93 * h);
  win.lineTo(0.1 * w, 0.66 * h);
  s.holes.push(win);
  return s;
}
