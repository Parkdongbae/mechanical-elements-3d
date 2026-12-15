// 두 발 사람형 로봇 모델(직접 만든 형태, 글자·로고 없음) — 키 1.9 m.
// 둥근 원반 머리 앞면에 고리 모양 빛, 둥근 모서리 외장, 관절마다 전동 관절 하우징(굵은 원통), 등의 배터리 판, 다리 뒤 케이블.
// 모델 좌표: 앞 = +z, 위 = +y, 왼쪽 = +x. 뼈 'pelvis' 가 골반. 관절 각도는 joint(이름, 라디안)으로.

import * as THREE from 'three';
import { RigBuilder, rbox, cyl, cylX, caps, tube, limbShell, lathe, type Rig } from './rig';

export const HUMAN_H = 1.9;

const SHELL = 0xdfe4ea;
const SHELL2 = 0xc9d0d8;
const DARK = 0x2a2f37;
const DARK2 = 0x40464f;
const METAL = 0x9aa4b0;

/** 돌려 볼 수 있는 관절 */
export type JointName = 'waist' | 'head' | 'lShoulder' | 'rElbow' | 'lWrist' | 'rShoulder' | 'lElbow' | 'lHip' | 'rHip' | 'lKnee' | 'rKnee' | 'lAnkle' | 'rAnkle' | 'rWrist';

export class Humanoid {
  readonly rig: Rig;
  readonly group: THREE.Group;
  private j: Record<JointName, { bone: THREE.Bone; axis: 'x' | 'y' | 'z' }>;

  constructor(mats: { shell: THREE.Material; mech: THREE.Material; glow: THREE.Material }, lite = false) {
    const b = new RigBuilder();
    const seg = lite ? 14 : 24;
    // ── 몸통 ──
    b.bone('pelvis', null, [0, 1.03, 0]);
    b.bone('waist', 'pelvis', [0, 0.08, 0]);
    b.bone('chest', 'waist', [0, 0.12, 0]);
    b.bone('head', 'chest', [0, 0.48, 0]);
    // 골반 외장 + 허리 관절 하우징(세로 원통)
    b.add('pelvis', rbox(0.34, 0.15, 0.22, 0.06, 3), SHELL, 'shell', { p: [0, -0.02, 0] });
    b.add('pelvis', rbox(0.2, 0.06, 0.16, 0.02, 2), DARK, 'mech', { p: [0, -0.1, 0] });
    b.add('waist', cyl(0.12, 0.12, seg), DARK, 'mech', { p: [0, 0.0, 0] });
    b.add('waist', cyl(0.125, 0.02, seg), METAL, 'mech', { p: [0, 0.065, 0] });
    // 가슴 외장(아래가 좁고 위가 넓은 돌림체를 앞뒤로 납작하게)
    const chest = lathe(
      [
        [0.001, 0.0],
        [0.13, 0.0],
        [0.17, 0.08],
        [0.21, 0.22],
        [0.22, 0.32],
        [0.2, 0.4],
        [0.12, 0.44],
        [0.001, 0.445]
      ],
      seg
    );
    chest.scale(1, 0.9, 0.62);
    b.add('chest', chest, SHELL, 'shell', { p: [0, 0.0, 0.0] });
    // 가슴 앞 띠·등 배터리 판
    b.add('chest', rbox(0.24, 0.05, 0.03, 0.012, 2), SHELL2, 'shell', { p: [0, 0.25, 0.122] });
    b.add('chest', rbox(0.28, 0.3, 0.09, 0.03, 2), DARK2, 'mech', { p: [0, 0.2, -0.13] });
    b.add('chest', rbox(0.22, 0.03, 0.095, 0.01, 1), METAL, 'mech', { p: [0, 0.31, -0.13] });
    b.add('chest', rbox(0.05, 0.012, 0.01, 0.004, 1), 0x8fd0ff, 'glow', { p: [0.08, 0.28, 0.135] });
    // 목
    b.add('chest', cyl(0.05, 0.1, seg), DARK, 'mech', { p: [0, 0.43, 0] });
    // 머리: 앞을 보는 둥근 원반 + 고리 빛 + 어두운 얼굴 판
    const disk = lathe(
      [
        [0.001, -0.06],
        [0.1, -0.058],
        [0.125, -0.04],
        [0.132, 0.0],
        [0.125, 0.04],
        [0.1, 0.058],
        [0.001, 0.06]
      ],
      seg + 8
    );
    disk.rotateX(Math.PI / 2);
    b.add('head', disk, SHELL, 'shell', { p: [0, 0.06, 0.0] });
    b.add('head', new THREE.CircleGeometry(0.085, seg + 8), 0x0c0f13, 'mech', { p: [0, 0.06, 0.0605] });
    b.add('head', new THREE.TorusGeometry(0.068, 0.008, 8, seg + 16), 0x9fe0ff, 'glow', { p: [0, 0.06, 0.064] });
    b.add('head', cyl(0.045, 0.05, 16), DARK, 'mech', { p: [0, -0.02, 0] });
    // ── 팔 ──
    for (const s of [1, -1]) {
      const k = s > 0 ? 'l' : 'r';
      b.bone(`${k}Shoulder`, 'chest', [s * 0.25, 0.33, 0]);
      b.bone(`${k}Elbow`, `${k}Shoulder`, [s * 0.04, -0.33, 0]);
      b.bone(`${k}Wrist`, `${k}Elbow`, [0, -0.28, 0]);
      // 어깨 관절(옆으로 누운 원통) + 외장 뚜껑
      b.add(`${k}Shoulder`, cylX(0.075, 0.12, seg), DARK, 'mech');
      b.add(`${k}Shoulder`, cylX(0.06, 0.125, seg), METAL, 'mech', { p: [s * 0.004, 0, 0] });
      b.add(`${k}Shoulder`, limbShell(0.27, 0.06, 0.05, 0.92, seg), SHELL, 'shell', { p: [s * 0.04, -0.05, 0] });
      b.add(`${k}Shoulder`, tube([[s * 0.06, -0.06, -0.05], [s * 0.07, -0.18, -0.06], [s * 0.05, -0.3, -0.04]], 0.008, 10), 0x15171a, 'mech');
      b.add(`${k}Elbow`, cylX(0.052, 0.11, seg), DARK, 'mech');
      b.add(`${k}Elbow`, limbShell(0.22, 0.05, 0.04, 0.92, seg), SHELL, 'shell', { p: [0, -0.04, 0] });
      b.add(`${k}Wrist`, cyl(0.04, 0.05, seg), DARK, 'mech', { p: [0, 0.0, 0] });
      b.add(`${k}Wrist`, cyl(0.042, 0.012, seg), METAL, 'mech', { p: [0, 0.03, 0] });
      // 손: 손바닥 + 손가락 셋 + 엄지
      b.add(`${k}Wrist`, rbox(0.075, 0.09, 0.035, 0.012, 2), DARK2, 'mech', { p: [0, -0.075, 0] });
      for (let f = 0; f < 3; f++) b.add(`${k}Wrist`, caps(0.011, 0.075, 8), DARK, 'mech', { p: [(f - 1) * 0.024, -0.155, 0.004] });
      b.add(`${k}Wrist`, caps(0.012, 0.06, 8), DARK, 'mech', { p: [s * 0.04, -0.09, 0.02], r: [0.4, 0, s * 0.5] });
    }
    // ── 다리 ──
    for (const s of [1, -1]) {
      const k = s > 0 ? 'l' : 'r';
      b.bone(`${k}Hip`, 'pelvis', [s * 0.11, -0.08, 0]);
      b.bone(`${k}Knee`, `${k}Hip`, [0, -0.44, 0]);
      b.bone(`${k}Ankle`, `${k}Knee`, [0, -0.42, 0]);
      b.add(`${k}Hip`, cylX(0.08, 0.13, seg), DARK, 'mech');
      b.add(`${k}Hip`, cylX(0.062, 0.135, seg), METAL, 'mech');
      b.add(`${k}Hip`, limbShell(0.38, 0.085, 0.062, 0.86, seg), SHELL, 'shell', { p: [0, -0.05, 0] });
      b.add(`${k}Hip`, tube([[0, -0.08, -0.07], [0, -0.22, -0.085], [0, -0.38, -0.06]], 0.009, 10), 0x15171a, 'mech');
      b.add(`${k}Knee`, cylX(0.066, 0.12, seg), DARK, 'mech');
      b.add(`${k}Knee`, cylX(0.05, 0.125, seg), METAL, 'mech');
      b.add(`${k}Knee`, limbShell(0.36, 0.068, 0.048, 0.86, seg), SHELL, 'shell', { p: [0, -0.04, 0] });
      b.add(`${k}Ankle`, cylX(0.042, 0.09, seg), DARK, 'mech');
      b.add(`${k}Ankle`, rbox(0.11, 0.06, 0.25, 0.025, 2), DARK2, 'mech', { p: [0, -0.05, 0.04] });
      b.add(`${k}Ankle`, rbox(0.115, 0.018, 0.255, 0.008, 1), 0x111316, 'mech', { p: [0, -0.078, 0.04] });
    }
    this.rig = b.build({ shell: mats.shell, mech: mats.mech, glow: mats.glow }, 'humanoid');
    this.group = this.rig.group;
    const B = this.rig.byName;
    this.j = {
      waist: { bone: B.waist!, axis: 'y' },
      head: { bone: B.head!, axis: 'y' },
      lShoulder: { bone: B.lShoulder!, axis: 'x' },
      rShoulder: { bone: B.rShoulder!, axis: 'x' },
      lElbow: { bone: B.lElbow!, axis: 'x' },
      rElbow: { bone: B.rElbow!, axis: 'x' },
      lWrist: { bone: B.lWrist!, axis: 'y' },
      rWrist: { bone: B.rWrist!, axis: 'y' },
      lHip: { bone: B.lHip!, axis: 'x' },
      rHip: { bone: B.rHip!, axis: 'x' },
      lKnee: { bone: B.lKnee!, axis: 'x' },
      rKnee: { bone: B.rKnee!, axis: 'x' },
      lAnkle: { bone: B.lAnkle!, axis: 'x' },
      rAnkle: { bone: B.rAnkle!, axis: 'x' }
    };
  }

  joint(n: JointName, a: number): void {
    const j = this.j[n];
    j.bone.rotation[j.axis] = a;
  }

  get(n: JointName): number {
    const j = this.j[n];
    return j.bone.rotation[j.axis];
  }

  /** 골반 높이 조절(무릎을 굽힐 때 발이 바닥에 붙게) */
  pelvisY(y: number): void {
    this.rig.byName.pelvis!.position.y = y;
  }

  dispose(): void {
    this.rig.dispose();
  }
}
