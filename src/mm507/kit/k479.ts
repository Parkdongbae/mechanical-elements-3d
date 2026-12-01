// 479 가스 저장 탱크 전용 키트 — 흐름 화살표(flowArrow479) (설계표 docs/mm507-sheets/479.md · 키트 추가)
import * as THREE from 'three';
import { darkSteel, glow, paint } from '../../models/materials';
import { extrude, merge, mesh } from '../../models/parts/geom';
import { setMM } from './mm';

/** 흐름 화살표: 점들을 잇는 관(반지름 0.015) + 끝 원뿔(0.04×0.1). kind 'arrow' + 층 1 — 검사·이름표 대상에서 뺀다 */
export function flowArrow479(points: THREE.Vector3[], color: number): THREE.Group {
  const grp = new THREE.Group();
  const mat = glow(color, 0.7);
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
  grp.add(mesh(new THREE.TubeGeometry(curve, 40, 0.015, 10, false), mat));
  // 화살촉: 마지막 마디 방향으로 눕힌 원뿔, 뿔 밑이 관 끝에 묻히게
  const end = curve.getPoint(1);
  const dir = curve.getTangent(1).normalize();
  const cone = mesh(new THREE.ConeGeometry(0.04, 0.1, 16), mat);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  cone.position.copy(end).addScaledVector(dir, -0.04);
  grp.add(cone);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

// ───────────── 손잡이 밸브(479·480 이 같이 쓴다. 원문·판화에 없는 보충) ─────────────

/** 밸브 가운데 |x| */
export const VX479 = 1.32;
const TV = 0.5; // 여닫는 데 걸리는 시간
const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** 시작 시각 t0 부터 4 초 동안 일하는 밸브의 열린 정도(0 닫힘 ~ 1 열림) */
export const valveOpen479 = (tc: number, t0: number): number => ease((tc - t0) / TV) * (1 - ease((tc - t0 - 4 + TV) / TV));

/** x0~x1, y0~y1, z0~z1 상자 지오메트리 */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
const arcShape = (a0: number, a1: number, r0: number, r1: number): THREE.Shape => {
  const sh = new THREE.Shape();
  sh.absarc(0, 0, r1, a0, a1, false);
  sh.absarc(0, 0, r0, a1, a0, true);
  sh.closePath();
  return sh;
};
const discZ = (r: number, z0: number, z1: number): THREE.BufferGeometry => {
  const c = new THREE.CylinderGeometry(r, r, z1 - z0, 48);
  c.rotateX(Math.PI / 2);
  c.translate(0, 0, (z0 + z1) / 2);
  return c;
};
const exZ = (sh: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry => {
  const e = extrude(sh, z1 - z0, 0, 32);
  e.translate(0, 0, (z0 + z1) / 2);
  return e;
};

/**
 * 앞을 잘라 속이 보이는 몸통 + 홈 뚫린 마개 + 손잡이. 축 x 의 관(y 0.27, z 0.36, r 0.05)의 |x| VX479 에 놓는다(관은 ±0.08 을 비운다).
 * 마개의 홈이 관과 나란하면 열림, 90° 돌면 마개가 관을 막는다. 손잡이는 홈과 나란하다.
 * plug.rotation.z = −side·(1 − 열린 정도)·90°. 손잡이 색: 들어옴 초록 · 나감 빨강
 */
export function gasValve479(side: 1 | -1, tagName: 'In' | 'Out'): { group: THREE.Group; plug: THREE.Group } {
  const grp = new THREE.Group();
  grp.name = `valve${tagName}`;
  grp.position.set(side * VX479, 0.27, 0);
  const gap = (42 * Math.PI) / 180; // 관이 드나드는 틈
  const body = mesh(
    merge([
      exZ(arcShape(gap, Math.PI - gap, 0.082, 0.108), 0.3, 0.42),
      exZ(arcShape(Math.PI + gap, 2 * Math.PI - gap, 0.082, 0.108), 0.3, 0.42),
      discZ(0.108, 0.288, 0.302),
      box(-0.06, 0.06, -0.092, -0.075, 0.3, 0.418).translate(0, -0.012, 0)
    ]),
    darkSteel()
  );
  body.name = `valveBody${tagName}`;
  const plug = new THREE.Group();
  plug.name = `valvePlug${tagName}`;
  const cut = Math.asin(0.036 / 0.077);
  const seg = (up: 1 | -1): THREE.Shape => {
    const sh = new THREE.Shape();
    const a0 = up > 0 ? cut : Math.PI + cut;
    sh.absarc(0, 0, 0.077, a0, a0 + Math.PI - 2 * cut, false);
    sh.closePath();
    return sh;
  };
  const plugMesh = mesh(merge([exZ(seg(1), 0.31, 0.414), exZ(seg(-1), 0.31, 0.414)]), paint(0xf2d23c));
  plugMesh.name = `valveCock${tagName}`;
  // 홈 뒤판은 짙은 색이라 홈이 또렷하다
  const plugBack = mesh(discZ(0.077, 0.304, 0.313), paint(0x5a3a20));
  plugBack.name = `valveBack${tagName}`;
  // 열렸을 때 손잡이는 탱크 쪽으로 눕는다
  const d = -side;
  const lever = mesh(
    merge([
      box(-0.014, 0.014, 0.042, 0.07, 0.41, 0.462),
      box(Math.min(-0.016 * d, 0.26 * d), Math.max(-0.016 * d, 0.26 * d), 0.036, 0.076, 0.458, 0.486)
    ]),
    paint(tagName === 'In' ? 0x2fae5a : 0xd8432f)
  );
  lever.name = `valveLever${tagName}`;
  plug.add(plugMesh, plugBack, lever);
  grp.add(body, plug);
  return { group: grp, plug };
}
