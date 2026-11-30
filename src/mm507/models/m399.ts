// 399 조임 고리 쇠사슬 — 두 반쪽 고리의 나사가 서로 다른 쪽 회전 너트에 물려 있다.
// 너트 틀 둘을 반대 방향으로 같은 각만큼 돌리면 고리가 짧아져 오른쪽 쇠사슬·토막이 끌려오고 용수철이 늘어난다(팽팽).
// 설계표 docs/mm507-sheets/399.md
import * as THREE from 'three';
import type { MovementModel } from '../types';
import { coilSpring, displayStand, leaderTo, tag } from '../kit';
import { chainLink399, halfLink399, K399, state399, swivelNut399 } from '../kit/k399';
import { castIron, paint, steel } from '../../models/materials';
import { lathe, mesh, rodProfile } from '../../models/parts/geom';

const D2R = Math.PI / 180;

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 두 꼭짓점 (x0,y0,z0)~(x1,y1,z1) 인 상자 */
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** root 아래 모든 메시 재질의 emissive 를 hex 로(재질은 호출마다 새 인스턴스라 변조 안전) */
const setEmi = (root: THREE.Object3D, hex: number): void => {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) (mat as THREE.MeshStandardMaterial).emissive.setHex(hex);
  });
};

export default function buildM399(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 기둥(고정): 쇠사슬 왼 고리가 걸린 세로 기둥 ──
  const post = new THREE.Group();
  post.name = 'post';
  const iron = castIron();
  const postShaft = mesh(lathe(rodProfile(0.05, 0.18, 1.95, 0.004, 0.004), 24), iron);
  postShaft.position.x = -1.07;
  const postHead = mesh(lathe(rodProfile(0.08, 1.95, 1.99, 0.005, 0.004), 24), iron);
  postHead.position.x = -1.07;
  post.add(postShaft, postHead, mesh(box(-1.2, -0.94, 0.18, 0.26, -0.13, 0.13), iron));
  g.add(post);

  // ── 왼쪽 쇠사슬 고리(고정): 기둥과 조임 고리 왼 막대를 꿰는 스타디움 ──
  const linkL = chainLink399();
  linkL.name = 'chainLinkL';
  linkL.position.set(-0.94, K399.YC, 0);
  g.add(linkL);

  // ── 왼쪽 반쪽 고리(고정) ──
  g.add(halfLink399('left'));

  // ── 레일(고정): 토막이 미끄러지는 위·아랫 레일 + 뒤 판 + 눈금 일곱 ──
  const rails = new THREE.Group();
  rails.name = 'rails';
  rails.add(
    mesh(box(0.95, 1.8, 1.852, 1.9, -0.12, 0.095), iron),
    mesh(box(0.95, 1.8, 1.6, 1.648, -0.12, 0.095), iron),
    mesh(box(0.95, 1.8, 1.6, 1.9, -0.3, -0.12), iron)
  );
  for (let k = 0; k < 7; k++) {
    const x = 1.18 - 0.02 * k;
    rails.add(mesh(box(x - 0.003, x + 0.003, 1.855, 1.885, 0.095, 0.099), paint(0xf2b619)));
  }
  g.add(rails);

  // ── 끝판(고정): 용수철 오른 끝이 붙는다 ──
  const endStop = mesh(box(1.8, 1.86, 1.55, 1.95, -0.3, 0.12), iron);
  endStop.name = 'endStop';
  g.add(endStop);

  // ── 위 회전 너트(고정 x, rotation.x = −ν): 왼쪽 쪽 위 다리에 회전 이음 ──
  const nutUpper = swivelNut399();
  nutUpper.name = 'nutUpper';
  nutUpper.position.set(0, K399.YU, 0);
  g.add(nutUpper);

  // ── 오른쪽 쪽 묶음(position.x = −Δ) ──
  const bundle = new THREE.Group();
  g.add(bundle);
  bundle.add(halfLink399('right')); // halfRight + screwUpper + 어깨 둘
  const linkR = chainLink399();
  linkR.name = 'chainLinkR';
  linkR.position.set(0.94, K399.YC, 0);
  bundle.add(linkR);
  // 걸쇠: 핀 + 볼 판 둘 — 쇠사슬 오른 고리에 걸리고 토막에 붙는다
  const clevis = new THREE.Group();
  clevis.name = 'clevis';
  const clevisPin = mesh(lathe(rodProfile(0.04, 1.66, 1.84, 0.004, 0.004), 20), steel());
  clevisPin.position.x = 1.08;
  clevis.add(clevisPin, mesh(box(1.02, 1.18, 1.66, 1.69, -0.06, 0.06), steel()), mesh(box(1.02, 1.18, 1.81, 1.84, -0.06, 0.06), steel()));
  bundle.add(clevis);
  // 미끄럼 토막 + 바늘(눈금 가리킴)
  const slider = new THREE.Group();
  slider.name = 'slider';
  const needle = mesh(box(1.295, 1.305, 1.8, 1.9, 0.1, 0.106), paint(0xd03020));
  needle.name = 'needle';
  slider.add(mesh(box(1.18, 1.42, 1.65, 1.85, -0.1, 0.1), paint(0x4f8fc0)), needle);
  bundle.add(slider);
  // 아래 회전 너트(묶음 안, rotation.x = +ν): 오른쪽 쪽 아래 다리에 회전 이음
  const nutLower = swivelNut399(true);
  nutLower.name = 'nutLower';
  nutLower.position.set(0, K399.YD, 0);
  bundle.add(nutLower);

  // ── 당김 용수철: 토막 오른면 ↔ 끝판 왼면, 양끝 고리 붙음 ──
  const spring = new THREE.Group();
  spring.name = 'spring';
  spring.position.set(K399.SPRING_X, K399.YC, 0);
  const coil = coilSpring(0.06, 0.01, 9); // 로컬 +X 길이 1 — scale.x 로 길이
  const ringL = mesh(new THREE.TorusGeometry(0.03, 0.008, 10, 28), steel());
  ringL.position.x = -0.038; // 바깥면이 토막 오른면에 붙음
  const ringR = mesh(new THREE.TorusGeometry(0.03, 0.008, 10, 28), steel());
  spring.add(coil, ringL, ringR);
  g.add(spring);

  // ── 이름표 9(이름표 표 그대로, leaderTo 로 대상 지정) ──
  g.add(
    leaderTo(tag('쇠사슬', v(-1.45, 2.55, 0.3)), 'chainLinkL'),
    leaderTo(tag('왼쪽 반쪽 고리', v(-0.2, 2.55, 0.3)), 'halfLeft'),
    leaderTo(tag('오른쪽 반쪽 고리', v(1.3, 2.55, 0.3)), 'halfRight'),
    leaderTo(tag('위 회전 너트', v(-0.2, 2.98, 0.3)), 'nutUpper'),
    leaderTo(tag('나사', v(0.92, 2.98, 0.3)), 'screwUpper'),
    leaderTo(tag('용수철', v(1.95, 2.98, 0.3)), 'spring'),
    leaderTo(tag('기둥', v(-1.55, 1.0, 0.3)), 'post'),
    leaderTo(tag('아래 회전 너트', v(-0.25, 1.0, 0.3)), 'nutLower'),
    leaderTo(tag('미끄럼 토막', v(1.3, 1.0, 0.3)), 'slider')
  );

  // ── 자세 계산(절대 자세 — t 에서 다시 계산) ──
  const apply = (): void => {
    const st = state399(tm);
    bundle.position.x = -st.delta;
    nutUpper.rotation.x = -st.nu * D2R;
    nutLower.rotation.x = st.nu * D2R;
    spring.position.x = K399.SPRING_X - st.delta;
    coil.scale.x = st.springLen;
    ringR.position.x = st.springLen - 0.038; // 바깥면이 끝판 왼면(1.80)에 붙음
    const emiNut = st.tightening ? 0x332200 : 0x000000;
    setEmi(nutUpper, emiNut);
    setEmi(nutLower, emiNut);
    (coil.material as THREE.MeshStandardMaterial).emissive.setHex(st.springLen > 0.45 ? 0x401010 : 0x000000);
  };
  apply();

  return {
    group: g,
    notes: () => {
      const st = state399(tm);
      return [
        { label: '너트 돌림', value: st.turns.toFixed(2) + ' 바퀴' },
        { label: '고리 줄어듦', value: st.delta.toFixed(3) },
        { label: '용수철 길이', value: st.springLen.toFixed(3) },
        { label: '메모', value: '두 반쪽의 나사가 서로 다른 쪽 너트에 들어가 있어, 너트 둘을 같이 돌리면 고리가 짧아져 쇠사슬이 팽팽해진다' },
        { label: '메모', value: '두 나사는 나란히 이어져 있어 한 바퀴에 고리는 피치 0.05 만큼만 줄어든다' },
        { label: '메모', value: '판화의 고리 하나에 쇠사슬·기둥·용수철 토막을 더하고 고리를 가로로 눕혔다' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.33, 2.2, 5.4], target: [0.33, K399.YC, 0] }
  };
}
