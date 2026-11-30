// 480 가운데 관식 가스 저장 탱크 전용 키트 — 흐름 화살표(flowArrow480) (설계표 docs/mm507-sheets/480.md · 키트 추가)
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { setMM } from './mm';

/** 흐름 화살표: 점들을 잇는 관(반지름 0.015) + 끝 원뿔(0.04×0.1). kind 'arrow' + 층 1 — 검사·이름표 대상에서 뺀다 */
export function flowArrow480(points: THREE.Vector3[], color: number): THREE.Group {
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
