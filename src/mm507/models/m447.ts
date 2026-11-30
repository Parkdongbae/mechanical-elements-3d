// 447 물살로 건너는 배 — 닻줄에 매인 배가 키를 꺾으면 물살이 옆을 밀어 닻(부표)을 중심으로 원호를 그리며 건넌다.
// 입력은 키 각 ρ(t) 하나, 나머지는 힘의 균형 + 기슭 접촉(키트 k447 표). 설계표 docs/mm507-sheets/447.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rod, setMM, tag } from '../kit';
import { K447, dotHidden447, dotXZ447, state447 } from '../kit/k447';
import { glass, glow, paint, steel, wood } from '../../models/materials';
import { extrude, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
function box(name: string, mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.Mesh {
  const m = mesh(boxGeo(x0, x1, y0, y1, z0, z1), mat);
  m.name = name;
  return m;
}
function cyl(name: string, mat: THREE.Material, r: number, y0: number, y1: number, x = 0, z = 0): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, y1 - y0, 24);
  geo.translate(x, (y0 + y1) / 2, z);
  const m = mesh(geo, mat);
  m.name = name;
  return m;
}
/** 평면 모양 점 (x, s) 를 배 그룹 안 y0 ~ y1 로 세운 몸 */
function hullGeo(pts: V2[], holes: V2[] | null, y0: number, y1: number): THREE.BufferGeometry {
  const sh = shapeFrom(pts);
  if (holes) sh.holes.push(pathFrom(holes));
  const g = extrude(sh, y1 - y0);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 흐림 없는 아주 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 물속 부품·물 점을 물보다 나중에 그려(불투명 그대로) 밸브·피스톤 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true) return;
      (m.material as THREE.Material).transparent = true;
      m.renderOrder = 3;
    });
  });
}

export default function buildM447(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 강·기슭 ──
  g.add(box('riverBed', paint(0x5fb0e6), -1.95, 1.95, 0.18, 0.185, -0.135, 0.685));
  g.add(box('riverWater', clearGlass(0x2f9fe8, 0.08), -1.95, 1.95, 0.187, 0.28, -0.133, 0.683));
  const grass = paint(0x6b8e4e);
  g.add(box('bankNear', grass, -1.95, 1.95, 0.18, 0.36, 0.685, 0.8));
  g.add(box('bankFar', grass, -1.95, 1.95, 0.18, 0.36, -0.25, -0.135));

  // ── 닻(한 덩어리), 사슬, 부표 ──
  const ring = new THREE.TorusGeometry(0.018, 0.005, 8, 16);
  ring.rotateX(Math.PI / 2);
  ring.translate(-1.61, 0.2, 0.275);
  const anchorGeo = merge([
    boxGeo(-1.8, -1.62, 0.184, 0.2, 0.265, 0.285),
    boxGeo(-1.81, -1.79, 0.184, 0.202, 0.19, 0.36),
    boxGeo(-1.81, -1.76, 0.184, 0.204, 0.19, 0.21),
    boxGeo(-1.81, -1.76, 0.184, 0.204, 0.34, 0.36),
    ring,
  ]);
  const anchor = mesh(anchorGeo, paint(0x1c2026)); // 물속에서도 또렷하게 검정
  anchor.name = 'anchor';
  g.add(anchor);

  const chain = rod(v(-1.61, 0.2, 0.275), v(-1.55, 0.265, 0.275), 0.006);
  chain.name = 'anchorChain';
  g.add(chain);

  g.add(cyl('buoy', paint(0xc8402f), 0.05, 0.26, 0.32, K447.OX, K447.OZ));
  g.add(cyl('buoyRing', steel(), 0.012, 0.318, 0.355, K447.OX, K447.OZ));

  // ── 닻줄(길이 1 막대를 늘이고 돌림) ──
  const rope = rod(v(0, 0, 0), v(0, 1, 0), 0.008);
  rope.name = 'ferryRope';
  rope.material = paint(0xf2e6c8);
  // 검사 표식: 곧은 줄(길이 1 막대를 늘여 쓰므로 로컬 경로는 (0,0,0) → (0,1,0))
  setMM(rope, { kind: 'rope', radius: 0.008, closed: false, path: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }], wraps: [] });
  g.add(rope);

  // ── 배 묶음 ──
  const boat = new THREE.Group();
  boat.name = 'boat';
  const hullPts: V2[] = [[-0.04, 0], [0.16, -0.12], [0.76, -0.12], [0.76, 0.12], [0.16, 0.12]];
  const holePts: V2[] = [[0.0, 0], [0.17, -0.09], [0.73, -0.09], [0.73, 0.09], [0.17, 0.09]];
  const hull = mesh(hullGeo(hullPts, null, 0.26, 0.32), wood(0x8a5a2b));
  hull.name = 'hull';
  const gunwale = mesh(hullGeo(hullPts, holePts, 0.32, 0.36), wood(0x5a3518));
  gunwale.name = 'gunwale';
  const cabins = mesh(merge([boxGeo(0.22, 0.44, 0.32, 0.38, -0.07, 0.07), boxGeo(0.48, 0.7, 0.32, 0.38, -0.07, 0.07)]), paint(0xd9c9a3));
  cabins.name = 'cabins';
  boat.add(hull, gunwale, cabins, cyl('bowPost', steel(), 0.015, 0.32, 0.37));

  const rudder = new THREE.Group();
  rudder.name = 'rudder';
  rudder.position.set(K447.RUD_X, 0, 0);
  rudder.add(
    cyl('rudderPost', steel(), 0.015, 0.24, 0.41),
    box('rudderBlade', paint(0x3d5a80), 0.01, 0.28, 0.242, 0.36, -0.01, 0.01),
    box('tiller', wood(0x5a3518), -0.22, 0, 0.385, 0.405, -0.01, 0.01)
  );
  boat.add(rudder);
  g.add(boat);

  // ── 물살 화살표 ──
  const shaftG = new THREE.CylinderGeometry(0.012, 0.012, 0.415, 12);
  shaftG.rotateZ(-Math.PI / 2);
  shaftG.translate(-0.9925, 0.31, -0.08);
  const coneG = new THREE.ConeGeometry(0.035, 0.08, 16);
  coneG.rotateZ(-Math.PI / 2);
  coneG.translate(-0.76, 0.31, -0.08);
  const arrow = mesh(merge([shaftG, coneG]), glow(0x2f7fd8, 0.9));
  arrow.name = 'currentArrow';
  g.add(arrow);

  // ── 물 입자 96 개 ──
  const NK = 8;
  const NJ = 12;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 8, 6), glow(0xd8f2ff, 0.6), NK * NJ);
  dots.name = 'waterDots';
  dots.frustumCulled = false;
  g.add(dots);
  const mtx = new THREE.Matrix4();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);

  crispInWater(g, ['anchor', 'anchorChain']);

  // ── 이름표 8 ──
  g.add(
    leaderTo(tag('닻', v(-1.7, 0.45, 0.8)), 'anchor'),
    leaderTo(tag('부표', v(-1.75, 0.72, -0.2)), 'buoy'),
    leaderTo(tag('닻줄', v(-0.8, 0.45, 0.95)), 'ferryRope'),
    leaderTo(tag('배', v(0.0, 0.45, 0.95)), 'hull'),
    leaderTo(tag('키', v(1.25, 0.45, 0.42)), 'rudderBlade'),
    leaderTo(tag('물살', v(-0.75, 0.72, -0.25)), 'currentArrow'),
    leaderTo(tag('이쪽 기슭', v(0.95, 0.45, 0.98)), 'bankNear'),
    leaderTo(tag('건너편 기슭', v(1.05, 0.72, -0.25)), 'bankFar')
  );

  const Y = v(0, 1, 0);
  const dirV = new THREE.Vector3();
  let st = state447(0);
  const apply = (): void => {
    st = state447(t);
    boat.position.set(st.bx, 0, st.bz);
    boat.rotation.y = -st.th;
    rudder.rotation.y = -st.rho;
    // 닻줄: Rs → Re
    const a = v(K447.OX, 0.35, K447.OZ);
    const b = v(st.bx, 0.365, st.bz);
    dirV.copy(b).sub(a);
    const len = dirV.length();
    rope.position.copy(a);
    rope.quaternion.setFromUnitVectors(Y, dirV.normalize());
    rope.scale.set(1, len, 1);
    // 물 입자
    for (let k = 0; k < NK; k++) {
      for (let j = 0; j < NJ; j++) {
        const [x, z] = dotXZ447(t, k, j);
        if (dotHidden447(st, x, z)) dots.setMatrixAt(k * NJ + j, zero);
        else dots.setMatrixAt(k * NJ + j, mtx.makeTranslation(x, 0.282, z));
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.3, 4.3, 2.1], target: [-0.3, 0.22, 0.3] },
    notes: () => [
      { label: '배', value: st.near ? '앞 기슭에 닿음' : st.far ? '건너편에 닿음' : st.th > 0 ? '건너편으로' : '이쪽으로' },
      { label: '키 각', value: (st.rho / DEG).toFixed(1) + '°' },
      { label: '닻줄 각', value: (st.phi / DEG).toFixed(1) + '°' },
      { label: '메모', value: '닻이 배를 붙잡아 떠내려가지 않게 하고, 키를 꺾어 배를 물살에 비스듬히 세우면 물살이 배 옆을 밀어 배가 닻을 중심으로 원호를 그리며 건넌다. 노를 젓지 않고 물의 힘만 쓴다' },
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
  };
}
