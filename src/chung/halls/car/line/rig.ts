// 주인의 포니 모델(pony/model.ts, buildPony)을 공정별 부품 묶음으로 나눠 쓴다.
// 껍데기(shell)·트렁크 = 차체, 보닛 = 엔진 공정 때 열었다 닫음, 문 4·유리·좌석·엔진+변속기·추진축+뒤차축·바퀴 4.
import * as THREE from 'three';
import { buildPony, PONY } from '../pony/model';
import type { PonyRig } from './pony';

/** fewMats: 방 안 전시용(움직이지 않는 차)은 재질 수를 줄여 그리기 호출을 아낀다 */
export function makeRig(color: number, fewMats = false): PonyRig {
  const p = buildPony({ color, step: 0.06, fewMats });
  const P = p.parts;
  // 전조등·미등 재질(껍데기 안에서 발광 색으로 찾는다)
  let head: THREE.MeshStandardMaterial | null = null;
  let tail: THREE.MeshStandardMaterial | null = null;
  P.shell.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m || !(m as THREE.MeshStandardMaterial).emissive) return;
    const e = m.emissive.getHex();
    if (e === 0xfff3d6) head = m;
    else if (e === 0xe0121e) tail = m;
  });
  const headM = head ?? new THREE.MeshStandardMaterial({ emissive: 0xfff3d6 });
  const tailM = tail ?? new THREE.MeshStandardMaterial({ emissive: 0xe0121e });
  // 차체 아래 끝(받침 대차가 받치는 높이)
  p.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(P.shell);
  const sillY = Math.max(0.16, box.min.y + 0.02);
  const mats = new Set<THREE.Material>();
  p.group.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (m) (Array.isArray(m) ? m : [m]).forEach((x) => mats.add(x));
  });
  return {
    group: p.group,
    shell: [P.shell, P.trunk],
    hood: P.hood,
    doors: P.doors,
    glass: [P.glass],
    seats: [P.seats],
    engine: [P.engine, P.transmission],
    drive: [P.propShaft, P.rearAxle],
    wheels: P.wheels,
    spins: p.spins,
    trim: [],
    paint: p.paint,
    head: headM,
    tail: tailM,
    wheelR: PONY.R,
    sillY,
    length: PONY.L,
    dispose() {
      p.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      mats.forEach((m) => m.dispose());
    }
  };
}
