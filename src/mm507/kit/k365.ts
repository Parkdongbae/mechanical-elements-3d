// 365 비스듬한 롤러로 막대 보내기 전용 키트 — 상수·닫힌 식(state365)·롤러(몸통·무늬·축 끝·칼라)·노란 나선 띠
// 설계표 docs/mm507-sheets/365.md 의 치수·식 그대로. 막대 축 y(x 0, z ZC), 롤러 축은 바깥 그룹 기울기 + 안쪽 그룹 회전(그룹 좌표 x 가 롤러 축).
import * as THREE from 'three';
import { darkSteel, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, type V2 } from '../../models/parts/geom';

export const K365 = {
  R_ROD: 0.09,
  R_ROL: 0.15,
  LAM: (13.5 * Math.PI) / 180,
  DZ: 0.242,
  ZC: 0.3,
  Y0: 1.75,
  THETA_AMP: 2.742441,
  T: 8,
  KY: 0.145855,
  KPHI: 0.389076,
  HELIX: 2.66754
};

export interface State365 {
  thetaB: number;
  thetaF: number;
  yc: number;
  phiRod: number;
}

/** t(초) → 자세. 뒤 롤러 각만 시간표, 나머지는 닫힌 식 */
export function state365(t: number): State365 {
  const thetaB = K365.THETA_AMP * Math.sin((2 * Math.PI * t) / K365.T);
  return { thetaB, thetaF: -thetaB, yc: K365.Y0 - K365.KY * thetaB, phiRod: K365.KPHI * thetaB };
}

/** 롤러 한 개: 바깥 그룹(기울기는 부르는 쪽에서) → 안쪽 그룹(회전) → 몸통·무늬 넷·축 끝·칼라 */
export function roller365(bodyMat: THREE.Material, bodyName: string): { outer: THREE.Group; inner: THREE.Group; body: THREE.Mesh } {
  const outer = new THREE.Group();
  const inner = new THREE.Group();
  outer.add(inner);

  const R = K365.R_ROL;
  const prof: V2[] = [[0, -0.7], [0.1, -0.7], [R, -0.62], [R, 0.62], [0.1, 0.7], [0, 0.7]];
  const geo = lathe(prof, 64);
  geo.rotateZ(-Math.PI / 2); // 축 y → 축 x
  const body = mesh(geo, bodyMat);
  body.name = bodyName;
  inner.add(body);

  // 길이 방향 무늬 띠 넷 — 겉면 0.1505 까지만 나오게(안쪽 0.148 묻힘)
  const marks: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const b = new THREE.BoxGeometry(1.2, 0.0025, 0.02);
    b.translate(0, 0.14925, 0);
    b.rotateX((k * Math.PI) / 2);
    marks.push(b);
  }
  const mark = mesh(merge(marks), darkSteel());
  mark.name = bodyName + 'Mark';
  inner.add(mark);

  // 축 끝 + 칼라 둘(한 몸 선반 단면)
  const ax: V2[] = [[0, -0.92], [0.035, -0.92], [0.035, -0.91], [0.06, -0.91], [0.06, -0.88], [0.035, -0.88], [0.035, 0.88], [0.06, 0.88], [0.06, 0.91], [0.035, 0.91], [0.035, 0.92], [0, 0.92]];
  const axG = lathe(ax, 32);
  axG.rotateZ(-Math.PI / 2);
  const axle = mesh(axG, steel());
  axle.name = bodyName + 'Axle';
  inner.add(axle);
  return { outer, inner, body };
}

/** 막대 겉면의 노란 나선 띠 둘(한 메시, name rodStripe) — 막대 그룹 좌표 */
export function rodStripe365(): THREE.Mesh {
  const rs = 0.0905;
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let s = 0; s < 2; s++) {
    const base = pos.length / 3;
    let n = 0;
    for (let i = 0; i <= 196; i++) {
      const yl = -0.98 + i * 0.01;
      const phi = Math.PI / 2 - K365.HELIX * yl + s * Math.PI;
      const c = Math.cos(phi);
      const sn = -Math.sin(phi);
      for (const dy of [-0.015, 0.015]) {
        pos.push(rs * c, yl + dy, rs * sn);
        nor.push(c, 0, sn);
      }
      if (i > 0) {
        const a = base + (i - 1) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      n++;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  const mat = paint(0xf2b619);
  mat.side = THREE.DoubleSide;
  const m = mesh(g, mat);
  m.name = 'rodStripe';
  m.castShadow = false;
  return m;
}
