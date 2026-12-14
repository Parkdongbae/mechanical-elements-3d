// 「겉을 벗겨 보기」용 차 속 부품: 바닥 배터리 팩(셀 무늬), 모터·1단 감속기, 구동축, 고압 전선, 동력 흐름 점.
// 차 좌표(원점 = 바닥 가운데, +z 앞)로 만들어 차 묶음 안에 넣는다. 체험이 끝나면 dispose().

import * as THREE from 'three';
import type { CarDims } from '../cars';
import { emissive } from '../../../kit/mats';
import { MultiFlow, mergeAlike } from '../tech/common';

let cellTex: THREE.CanvasTexture | null = null;
/** 배터리 팩 윗면 무늬: 모듈 칸 + 원통 셀 점 */
function packTexture(): THREE.CanvasTexture {
  if (cellTex) return cellTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b2433';
  g.fillRect(0, 0, c.width, c.height);
  const cols = 4;
  const rows = 6;
  const mw = c.width / cols;
  const mh = c.height / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      g.fillStyle = '#24344c';
      g.fillRect(i * mw + 6, j * mh + 6, mw - 12, mh - 12);
      for (let a = 0; a < 7; a++) {
        for (let b = 0; b < 11; b++) {
          const x = i * mw + 16 + a * ((mw - 32) / 6.5) + (b % 2 ? 7 : 0);
          const y = j * mh + 16 + b * ((mh - 32) / 10);
          g.fillStyle = '#5d7393';
          g.beginPath();
          g.arc(x, y, 5.2, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#c6d4e6';
          g.beginPath();
          g.arc(x - 1, y - 1, 1.8, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }
  cellTex = new THREE.CanvasTexture(c);
  cellTex.colorSpace = THREE.SRGBColorSpace;
  cellTex.anisotropy = 8;
  cellTex.userData.keep = true;
  return cellTex;
}

export interface Xray {
  group: THREE.Group;
  /** 모터 수(1·2·3) — 굴리는 바퀴 빛 고리와 흐름 점이 바뀐다 */
  setMotors(n: 1 | 2 | 3): void;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildXray(d: CarDims, semi = false): Xray {
  const group = new THREE.Group();
  group.name = 'xray';
  const mats: THREE.Material[] = [];
  const keepMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const housing = keepMat(new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.9, roughness: 0.32 }));
  const copper = keepMat(new THREE.MeshStandardMaterial({ color: 0xc8743a, metalness: 0.9, roughness: 0.3 }));
  const orange = keepMat(new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 0.4, roughness: 0.5 }));
  const shaft = keepMat(new THREE.MeshStandardMaterial({ color: 0x6d737b, metalness: 0.9, roughness: 0.35 }));
  const glowA = keepMat(emissive(0x5fd7ff, 3));

  // 배터리 팩: 앞·뒤 바퀴 사이 바닥 전체
  const zFront = d.zf - d.R * 0.95;
  const zBack = (semi ? d.zf - 2.6 : d.zr[0]! + d.R * 0.95);
  const packW = semi ? 0.8 : (d.wx - d.tw / 2 - 0.14) * 2;
  const packL = zFront - zBack;
  const packH = semi ? 0.5 : 0.12;
  const y0 = semi ? 0.48 : d.floorY + 0.015;
  const tex = packTexture();
  const topMat = keepMat(new THREE.MeshStandardMaterial({ map: tex, metalness: 0.5, roughness: 0.45, emissive: 0x0e2a48, emissiveIntensity: 0.6 }));
  const sideMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x2a3442, metalness: 0.7, roughness: 0.4 }));
  const pack = new THREE.Mesh(new THREE.BoxGeometry(packW, packH, packL), [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
  pack.position.set(0, y0 + packH / 2, (zFront + zBack) / 2);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(packW + 0.03, 0.012, packL + 0.03), keepMat(emissive(0x5fd7ff, 1.2)));
  edge.position.set(0, y0 + packH - 0.004, pack.position.z);

  // 모터(원통 하우징 + 감속기 상자 + 구동축)
  const yA = d.R;
  const motorAt = (z: number, x: number, len: number): THREE.Group => {
    const m = new THREE.Group();
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, len, 28), housing);
    can.rotation.z = Math.PI / 2;
    m.add(can);
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 28), copper);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = (s * len) / 2.4;
      m.add(ring);
    }
    const gear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.34), housing);
    gear.position.set(len / 2 + 0.09, -0.02, 0.06);
    m.add(gear);
    m.position.set(x, yA + 0.02, z);
    return m;
  };
  const shaftTo = (z: number, x0: number, x1: number): THREE.Mesh => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, Math.abs(x1 - x0), 10), shaft);
    s.rotation.z = Math.PI / 2;
    s.position.set((x0 + x1) / 2, yA, z);
    return s;
  };
  const zR = semi ? d.zr[0]! : d.zr[0]!;
  const front = motorAt(d.zf, 0, 0.36);
  const rear1 = motorAt(zR, 0, 0.36);
  const rearL = motorAt(zR, 0.22, 0.28);
  const rearR = motorAt(zR, -0.22, 0.28);
  rearR.rotation.y = Math.PI;
  const wx = d.wx - d.tw / 2;
  const fShaft = [shaftTo(d.zf, 0.25, wx), shaftTo(d.zf, -0.25, -wx)];
  const rShaft = [shaftTo(zR, 0.25, wx), shaftTo(zR, -0.25, -wx)];
  if (semi) {
    // 세미: 뒤 차축에 모터 3개(가운데 + 좌우)
    rear1.position.z = zR + 0.36;
  }

  // 고압 전선(주황)
  const cable = (z: number): THREE.Mesh => {
    const pts = [new THREE.Vector3(0.1, y0 + packH, z > 0 ? zFront - 0.05 : zBack + 0.05), new THREE.Vector3(0.12, yA + 0.12, z > 0 ? zFront + 0.15 : zBack - 0.15), new THREE.Vector3(0.05, yA + 0.15, z)];
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.018, 8), orange);
  };
  const fCable = cable(d.zf);
  const rCable = cable(zR);

  // 굴리는 바퀴 표시 고리
  const wheelRing = (x: number, z: number): THREE.Mesh => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(d.R + 0.04, 0.022, 8, 48), glowA);
    r.rotation.y = Math.PI / 2;
    r.position.set(x, d.R, z);
    return r;
  };
  const xo = d.wx + d.tw / 2 + 0.03;
  const rings = { fl: wheelRing(xo, d.zf), fr: wheelRing(-xo, d.zf), rl: wheelRing(xo, zR), rr: wheelRing(-xo, zR) };

  // 동력 흐름 점: 팩 → 모터 → 바퀴(한 번에 그리는 점 묶음, 갈래 0 앞 모터 1 뒤 모터 2·3 앞바퀴 4·5 뒷바퀴)
  const yTop = y0 + packH + 0.06;
  const pc = pack.position.z;
  const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const C = (pts: THREE.Vector3[]): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3(pts);
  const flows = new MultiFlow(
    [
      { curve: C([V(0, yTop, pc), V(0, yTop + 0.05, zFront), V(0, yA + 0.2, d.zf)]), count: 18, color: 0x5fd7ff, speed: 1.4 },
      { curve: C([V(0, yTop, pc), V(0, yTop + 0.05, zBack), V(0, yA + 0.2, zR)]), count: 18, color: 0x5fd7ff, speed: 1.4 },
      { curve: C([V(0.2, yA + 0.05, d.zf), V(xo - 0.05, yA + 0.05, d.zf)]), count: 10, color: 0xffd166, speed: 1.4 },
      { curve: C([V(-0.2, yA + 0.05, d.zf), V(-xo + 0.05, yA + 0.05, d.zf)]), count: 10, color: 0xffd166, speed: 1.4 },
      { curve: C([V(0.2, yA + 0.05, zR), V(xo - 0.05, yA + 0.05, zR)]), count: 10, color: 0xffd166, speed: 1.4 },
      { curve: C([V(-0.2, yA + 0.05, zR), V(-xo + 0.05, yA + 0.05, zR)]), count: 10, color: 0xffd166, speed: 1.4 }
    ],
    0.09
  );
  group.add(flows);

  // 고른 모터 수에 맞는 부품만 복제해 재질별로 합친 한 묶음(그리기 호출 절약)
  let solid: THREE.Group | null = null;
  const setMotors = (n: 1 | 2 | 3): void => {
    const hasFront = n >= 2 && !semi;
    const three = n === 3 || semi;
    flows.setOn(0, hasFront);
    flows.setOn(2, hasFront);
    flows.setOn(3, hasFront);
    if (solid) {
      solid.removeFromParent();
      solid.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
    const s = new THREE.Group();
    const add = (o: THREE.Object3D): void => {
      const c = o.clone(true);
      c.traverse((q) => {
        const m = q as THREE.Mesh;
        if (m.isMesh) m.geometry = m.geometry.clone();
      });
      s.add(c);
    };
    [pack, edge, rCable, ...rShaft, rings.rl, rings.rr].forEach(add);
    if (hasFront) [front, fCable, ...fShaft, rings.fl, rings.fr].forEach(add);
    if (!three || semi) add(rear1);
    if (three) [rearL, rearR].forEach(add);
    mergeAlike(s);
    group.add(s);
    solid = s;
  };
  setMotors(2);
  let tt = 0;
  return {
    group,
    setMotors,
    update(dt) {
      tt += dt;
      flows.update(dt);
      const k = 0.55 + 0.45 * Math.sin(tt * 4);
      (glowA as THREE.MeshStandardMaterial).emissiveIntensity = 2 + 2 * k;
    },
    dispose() {
      group.removeFromParent();
      for (const o of [pack, edge, front, rear1, rearL, rearR, fCable, rCable, ...fShaft, ...rShaft, ...Object.values(rings)]) o.traverse((q) => (q as THREE.Mesh).geometry?.dispose());
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (o === flows) (flows.material as THREE.Material).dispose();
      });
      mats.forEach((m) => m.dispose());
    }
  };
}
