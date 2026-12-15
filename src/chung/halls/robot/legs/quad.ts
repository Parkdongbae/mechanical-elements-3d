// 네 발 로봇 모델(직접 만든 형태, 글자·로고 없음): 납작한 둥근 모서리 몸통, 앞뒤 감지 머리(입체 카메라 창),
// 몸통 모서리의 엉덩이 모터 두 개(옆 벌림 + 앞뒤), 굵은 넓적다리 외장, 뒤로 꺾이는 무릎, 가는 정강이, 고무 발바닥.
// 모델 좌표: 앞 = +x, 위 = +y, 오른쪽 = +z. 뼈 'body' 가 몸 가운데. 다리 순서 0 왼앞, 1 오른앞, 2 왼뒤, 3 오른뒤.
// pose(몸 위치·자세, 발 네 개 위치) → 다리 역기구학(무릎은 뒤로)으로 관절을 돌린다.

import * as THREE from 'three';
import { RigBuilder, rbox, cyl, cylX, cylZ, caps, tube, limbShell, type Rig } from './rig';

/** 넓적다리·정강이 길이 */
export const L1 = 0.33;
export const L2 = 0.34;
/** 엉덩이(옆 벌림 축) 자리: 앞뒤 ±HX, 좌우 ±HZ, 높이 HY(몸 가운데 기준) */
export const HX = 0.3;
export const HZ = 0.1;
export const HY = -0.03;
/** 옆 벌림 축에서 다리 면까지 옆 거리 */
export const OFF = 0.075;
/** 서 있을 때 몸 가운데 높이 */
export const STAND_H = 0.53;
/** 다리 이름(뼈 이름 앞머리)과 좌우 부호(오른쪽 +1) */
export const LEGS = [
  { k: 'lf', fx: 1, side: -1 },
  { k: 'rf', fx: 1, side: 1 },
  { k: 'lh', fx: -1, side: -1 },
  { k: 'rh', fx: -1, side: 1 }
] as const;

export interface QuadStyle {
  shell: number;
  dark: number;
  accent: number;
  /** 감지 머리 색 */
  head: number;
}

export const SPOT_STYLE: QuadStyle = { shell: 0xf0be2c, dark: 0x22252a, accent: 0x111316, head: 0x2b2e33 };
export const LAB_STYLE: QuadStyle = { shell: 0xe8eef5, dark: 0x2a313b, accent: 0x3d7fc4, head: 0x34404e };

export class Quad {
  readonly rig: Rig;
  readonly group: THREE.Group;
  private body: THREE.Bone;
  private hipX: THREE.Bone[] = [];
  private hipY: THREE.Bone[] = [];
  private knee: THREE.Bone[] = [];
  /** 몸 좌표의 엉덩이 자리 */
  readonly hips: THREE.Vector3[] = [];
  private tmpM = new THREE.Matrix4();
  private tmpV = new THREE.Vector3();

  constructor(style: QuadStyle, mats: { shell: THREE.Material; mech: THREE.Material; glow: THREE.Material }, name = 'quad', lite = false) {
    const b = new RigBuilder();
    const seg = lite ? 12 : 20;
    b.bone('body', null, [0, STAND_H, 0]);
    // ── 몸통 ──
    b.add('body', rbox(0.84, 0.17, 0.3, 0.055, lite ? 2 : 3), style.shell, 'shell');
    // 윗판(짐 싣는 판 자리)과 레일 둘
    b.add('body', rbox(0.62, 0.02, 0.22, 0.008, 1), style.dark, 'mech', { p: [0, 0.092, 0] });
    for (const s of [-1, 1]) b.add('body', rbox(0.6, 0.025, 0.025, 0.008, 1), style.accent, 'mech', { p: [0, 0.112, s * 0.095] });
    // 배 쪽 어두운 판
    b.add('body', rbox(0.74, 0.04, 0.24, 0.015, 1), style.dark, 'mech', { p: [0, -0.095, 0] });
    // 앞·뒤 감지 머리(둥근 모서리 덩어리 + 입체 카메라 창 두 쌍)
    for (const fx of [1, -1]) {
      b.add('body', rbox(0.13, 0.14, 0.27, 0.045, lite ? 2 : 3), style.head, 'mech', { p: [fx * 0.45, -0.005, 0] });
      for (const s of [-1, 1]) {
        b.add('body', cylX(0.024, 0.02, 14), 0x0b0d10, 'mech', { p: [fx * 0.515, 0.01, s * 0.065] });
        b.add('body', cylX(0.014, 0.022, 12), 0x3a6ea8, 'mech', { p: [fx * 0.518, 0.01, s * 0.065] });
      }
      // 범퍼 띠
      b.add('body', rbox(0.03, 0.05, 0.25, 0.012, 1), style.dark, 'mech', { p: [fx * 0.52, -0.06, 0] });
    }
    // 옆 카메라 창(몸통 옆면, 앞뒤 둘씩)
    for (const s of [-1, 1])
      for (const fx of [1, -1]) {
        b.add('body', rbox(0.15, 0.055, 0.012, 0.01, 1), 0x0e1114, 'mech', { p: [fx * 0.2, 0.01, s * 0.152] });
        b.add('body', cylZ(0.012, 0.014, 10), 0x3a6ea8, 'mech', { p: [fx * 0.2 + 0.035, 0.01, s * 0.158] });
        b.add('body', cylZ(0.012, 0.014, 10), 0x3a6ea8, 'mech', { p: [fx * 0.2 - 0.035, 0.01, s * 0.158] });
      }
    // 상태 등(위쪽 작은 빛)
    b.add('body', rbox(0.06, 0.012, 0.03, 0.005, 1), style.accent === 0x111316 ? 0x7fd0ff : 0x9fd0ff, 'glow', { p: [0.33, 0.104, 0] });
    // ── 다리 ──
    LEGS.forEach((L, i) => {
      const hip: [number, number, number] = [L.fx * HX, HY, L.side * HZ];
      this.hips.push(new THREE.Vector3(...hip));
      const hx = b.bone(`${L.k}-hipx`, 'body', hip);
      const hy = b.bone(`${L.k}-hipy`, hx, [0, 0, L.side * OFF]);
      const kn = b.bone(`${L.k}-knee`, hy, [0, -L1, 0]);
      // 옆 벌림 모터 하우징(몸통 아래 모서리, 축 = x)
      b.add(hx, cylX(0.06, 0.13, seg), style.dark, 'mech', { p: [0, 0, 0] });
      b.add(hx, cylX(0.045, 0.135, seg), 0x8e98a4, 'mech');
      // 앞뒤 모터 하우징(축 = z) + 뚜껑
      b.add(hy, cylZ(0.072, 0.075, seg), style.dark, 'mech');
      b.add(hy, cylZ(0.05, 0.08, seg), 0x9aa4b0, 'mech', { p: [0, 0, L.side * 0.002] });
      // 넓적다리 외장(위가 굵고 아래로 가늘어짐, 앞뒤로 납작)
      // (단면이 옆으로 납작 — 앞뒤로 넓고 좌우로 얇다)
      b.add(hy, limbShell(L1 * 0.92, 0.062, 0.04, 0.62, seg), style.shell, 'shell', { p: [0, -0.02, 0] });
      // 넓적다리 뒤쪽 케이블
      b.add(hy, tube([[-0.05, -0.04, 0], [-0.065, -0.16, 0], [-0.05, -L1 + 0.05, 0]], 0.009, 12), 0x15171a, 'mech');
      // 무릎 하우징
      b.add(kn, cylZ(0.042, 0.07, seg), style.dark, 'mech');
      b.add(kn, cylZ(0.028, 0.074, seg), 0x9aa4b0, 'mech');
      // 정강이(가는 탄소 막대) + 발바닥 패드
      b.add(kn, caps(0.021, L2 - 0.02, 10), 0x1a1c20, 'mech', { p: [0, -(L2 - 0.02) / 2 - 0.01, 0] });
      b.add(kn, new THREE.SphereGeometry(0.036, 14, 10), 0x0c0d0f, 'mech', { p: [0, -L2, 0], s: [1, 0.85, 1] });
      b.add(kn, cyl(0.03, 0.02, 12, 0.024), 0x2a2d32, 'mech', { p: [0, -L2 + 0.04, 0] });
      void i;
    });
    this.rig = b.build({ shell: mats.shell, mech: mats.mech, glow: mats.glow }, name);
    this.group = this.rig.group;
    this.body = this.rig.byName.body!;
    for (const L of LEGS) {
      this.hipX.push(this.rig.byName[`${L.k}-hipx`]!);
      this.hipY.push(this.rig.byName[`${L.k}-hipy`]!);
      this.knee.push(this.rig.byName[`${L.k}-knee`]!);
    }
  }

  /** 다리를 서 있는 자세로(발이 엉덩이 바로 아래) */
  stand(pos: THREE.Vector3, yaw: number, h = STAND_H): THREE.Vector3[] {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const p = pos.clone();
    p.y += h;
    const feet = this.hips.map((hp) => {
      const v = new THREE.Vector3(hp.x, 0, hp.z + Math.sign(hp.z) * OFF).applyQuaternion(q).add(pos);
      return v;
    });
    this.pose(p, q, feet);
    return feet;
  }

  /**
   * 몸 가운데 위치·자세(부모 좌표)와 발 네 개 위치(부모 좌표, 발바닥 중심) → 관절 각도.
   * 발이 닿지 않는 곳이면 다리를 쭉 편다.
   */
  pose(bodyPos: THREE.Vector3, bodyQuat: THREE.Quaternion, feet: THREE.Vector3[]): void {
    this.body.position.copy(bodyPos);
    this.body.quaternion.copy(bodyQuat);
    this.tmpM.compose(bodyPos, bodyQuat, new THREE.Vector3(1, 1, 1)).invert();
    for (let i = 0; i < 4; i++) {
      const side = LEGS[i]!.side;
      // 발(몸 좌표) - 엉덩이. 발바닥 패드 반지름만큼 위가 발목 끝
      const f = this.tmpV.copy(feet[i]!).applyMatrix4(this.tmpM).sub(this.hips[i]!);
      f.y += 0.03;
      // 옆 벌림(x 축 돌림): 다리 면이 OFF 만큼 옆에 있다
      const yz = Math.hypot(f.y, f.z);
      const off = side * OFF;
      const Lp = Math.sqrt(Math.max(1e-6, yz * yz - off * off));
      const gamma = -(Math.atan2(f.z, -f.y) - Math.atan2(off, Lp));
      this.hipX[i]!.rotation.set(gamma, 0, 0);
      // 다리 면 안의 두 마디(무릎은 뒤로)
      const px = f.x;
      const py = -Lp;
      let d = Math.hypot(px, py);
      d = Math.min(d, L1 + L2 - 1e-4);
      d = Math.max(d, Math.abs(L1 - L2) + 0.02);
      const phi = Math.atan2(px, -py);
      const beta = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      const a1 = phi - beta;
      const kx = L1 * Math.sin(a1);
      const ky = -L1 * Math.cos(a1);
      const fx = Math.sin(phi) * d;
      const fy = -Math.cos(phi) * d;
      const a2 = Math.atan2(fx - kx, -(fy - ky));
      this.hipY[i]!.rotation.set(0, 0, a1);
      this.knee[i]!.rotation.set(0, 0, a2 - a1);
    }
  }

  dispose(): void {
    this.rig.dispose();
  }
}

/** 네 발 로봇 재질 셋(꼭짓점 색) */
export function quadMats(): { shell: THREE.MeshPhysicalMaterial; mech: THREE.MeshStandardMaterial; glow: THREE.MeshStandardMaterial } {
  return {
    shell: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    mech: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.55 }),
    glow: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 2.2, roughness: 0.4 })
  };
}
