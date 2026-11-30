// 383 천 다듬는 기계의 기본 요소 — 위 롤러의 천이 풀려 가운데 원통(갈퀴)의 왼쪽을 감고 아래 롤러에 감긴다.
// 천 두께만큼 감긴 반지름이 바뀌어 같은 빠르기로 가도 두 롤러가 도는 빠르기는 계속 바뀐다. 한 주기에 위 → 아래로 넘긴 뒤 되감는다.
// 설계표 docs/mm507-sheets/383.md · 부품·풀이는 kit/k383
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Belt, displayStand, leaderTo, planar, rotArrow, tag } from '../kit';
import { K383, clothPath383, cylinder383, frame383, state383 } from '../kit/k383';
import { paint, steel, wood } from '../../models/materials';
import { lathe, mesh, rodProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const [TX, TY] = K383.T_C;
const [CX, CY] = K383.C_C;
const [BX, BY] = K383.B_C;
const CLOTH_Z = (K383.Z0 + K383.Z1) / 2;
const CLOTH_W = K383.Z1 - K383.Z0;
const BLUE = 0x3d8fe0;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** z 축 원기둥(반지름 r, z0~z1) */
const zCyl = (r: number, z0: number, z1: number, seg = 48): THREE.BufferGeometry => {
  const geo = lathe(rodProfile(r, z0, z1), seg);
  geo.rotateX(Math.PI / 2);
  return geo;
};

/** 반지름 1 천 묶음 원기둥(z −0.05 ~ 0.55) — scale 로 반지름을 바꾼다 */
const unitBundle = (): THREE.BufferGeometry => {
  const geo = new THREE.CylinderGeometry(1, 1, CLOTH_W, 64, 1);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, CLOTH_Z);
  return geo;
};

/** 롤러 하나(심 + 흰 줄 + 천 묶음) */
function roller(name: string, bundleName: string): { g: THREE.Group; bundle: THREE.Mesh } {
  const g = new THREE.Group();
  g.name = name;
  const core = mesh(zCyl(K383.CORE, -0.1, 0.6), wood(0x5e3c22));
  core.name = name + 'Core';
  const stripe = mesh(box(0.04, 0.24, -0.015, 0.015, 0.6, 0.604), paint(0xf4efe0));
  stripe.name = name + 'Stripe';
  const bundle = mesh(unitBundle(), paint(BLUE));
  bundle.name = bundleName;
  g.add(core, stripe, bundle);
  return { g, bundle };
}

export default function buildM383(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ── 틀 둘(뒤는 불투명, 앞은 반투명) ──
  const frameBack = frame383(-0.22, -0.14, 1, 'frameBack');
  const frameFront = frame383(0.64, 0.72, 0.3, 'frameFront');

  // ── 축: z −0.24 ~ 0.74 반지름 0.04 ──
  const mkShaft = (cy: number, name: string): THREE.Mesh => {
    const m = mesh(zCyl(0.04, -0.24, 0.74, 24), steel());
    m.name = name;
    m.position.set(0, cy, 0);
    return m;
  };
  const shaftT = mkShaft(TY, 'shaftT');
  const shaftC = mkShaft(CY, 'shaftC');
  const shaftB = mkShaft(BY, 'shaftB');

  // ── 롤러 둘, 원통 ──
  const top = roller('rollTop', 'clothRollTop');
  top.g.position.set(TX, TY, 0);
  const bot = roller('rollBottom', 'clothRollBottom');
  bot.g.position.set(BX, BY, 0);
  const cyl = cylinder383();
  cyl.position.set(CX, CY, 0);

  // ── 천(납작 띠) ──
  const wd = Array.from({ length: 44 }, () => v(0, 0, 1));
  const st0 = state383(0);
  const pathOf = (Rt: number, Rb: number) => clothPath383(Rt, Rb);
  const belt = new Belt(planar(pathOf(st0.Rt, st0.Rb), CLOTH_Z), {
    style: 'flat',
    width: CLOTH_W,
    thickness: K383.TAU,
    closed: false,
    marks: 0,
    widthDirs: wd
  });
  belt.group.name = 'clothGroup';
  const clothMesh = belt.group.children[0] as THREE.Mesh;
  clothMesh.name = 'cloth';
  clothMesh.material = paint(BLUE, { roughness: 0.75 });

  // ── 천 줄무늬(흐름) — 점열 호 길이 q = (s mod 0.30) + 0.30·k 자리마다 짙은 파랑 상자 ──
  const marksG = new THREE.Group();
  marksG.name = 'clothMarks';
  const markMat = paint(0x1d4f8a, { roughness: 0.7 });
  const MARK_MAX = 14;
  const markMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < MARK_MAX; i++) {
    // 폭 방향 z 0.604(앞면에 0.002 튀어나와 정면에서 보임), 두께는 천 속 0.002 묻고 바깥 0.002 튀어나옴
    const m = mesh(box(-0.015, 0.015, -0.006, 0.01, -CLOTH_W / 2 - 0.002, CLOTH_W / 2 + 0.002), markMat);
    markMeshes.push(m);
    marksG.add(m);
  }

  // ── 회전 화살표(풀리는 쪽 · 원통 · 감는 쪽, 되감는 동안 방향을 뒤집음) ──
  const arrows = [
    { pos: v(0.62, 2.95, 0.62), cw: 0 },
    { pos: v(0.85, 1.65, 0.62), cw: 1 },
    { pos: v(0.62, 0.3, 0.62), cw: 0 }
  ].map(({ pos, cw }) => {
    const fwd = rotArrow(0.2, cw === 1);
    const rev = rotArrow(0.2, cw !== 1);
    fwd.position.copy(pos);
    rev.position.copy(pos);
    return { fwd, rev };
  });

  g.add(frameBack, frameFront, shaftT, shaftC, shaftB, top.g, bot.g, cyl, belt.group, marksG);
  for (const a of arrows) g.add(a.fwd, a.rev);

  // ── 이름표 여섯(이름표 표대로) ──
  g.add(
    leaderTo(tag('풀리는 롤러', v(1.3, 2.95, 0.4)), 'clothRollTop'),
    leaderTo(tag('감는 롤러', v(1.35, 0.75, 0.7)), 'clothRollBottom'),
    leaderTo(tag('가운데 원통', v(1.45, 1.95, 0.4)), 'slats'),
    leaderTo(tag('솔·갈퀴', v(1.35, 1.35, 0.7)), 'teasels'),
    leaderTo(tag('다듬는 천', v(-1.2, 2.3, 0.6)), 'cloth'),
    leaderTo(tag('A 자 틀', v(-1.3, 0.95, 0.4)), 'frameBack')
  );

  let t = 0;
  let st = st0;
  const pose = (): void => {
    st = state383(t);
    top.g.rotation.z = st.thT;
    shaftT.rotation.z = st.thT;
    bot.g.rotation.z = st.thB;
    shaftB.rotation.z = st.thB;
    cyl.rotation.z = st.thC;
    shaftC.rotation.z = st.thC;
    top.bundle.scale.set(st.Rt - 0.002, st.Rt - 0.002, 1);
    bot.bundle.scale.set(st.Rb - 0.002, st.Rb - 0.002, 1);
    const path = pathOf(st.Rt, st.Rb);
    belt.setPath(planar(path, CLOTH_Z), wd);
    // 줄무늬 놓기
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]));
    const total = cum[cum.length - 1]!;
    const q0 = ((st.s % 0.3) + 0.3) % 0.3;
    let seg = 0;
    markMeshes.forEach((m, k) => {
      const q = q0 + 0.3 * k;
      if (q > total) {
        m.visible = false;
        return;
      }
      m.visible = true;
      while (seg < cum.length - 2 && cum[seg + 1]! < q) seg++;
      const a = path[seg]!;
      const b = path[seg + 1]!;
      const u = (q - cum[seg]!) / Math.max(1e-9, cum[seg + 1]! - cum[seg]!);
      m.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, CLOTH_Z);
      m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
    });
    arrows.forEach((a) => {
      a.fwd.visible = !st.back;
      a.rev.visible = st.back;
    });
  };
  pose();

  return {
    group: g,
    view: { pos: [1.3, 1.85, 6.3], target: [0.0, 1.7, 0.25] },
    notes: () => [
      { label: '천 이동', value: st.s.toFixed(2) },
      { label: '위 롤러 천 반지름', value: st.Rt.toFixed(3) },
      { label: '아래 롤러 천 반지름', value: st.Rb.toFixed(3) },
      { label: '위 ÷ 아래 회전 빠르기', value: (st.Rb / st.Rt).toFixed(3) },
      { label: '메모', value: '천이 같은 빠르기로 가도 감긴 반지름이 바뀌어 두 롤러의 빠르기는 반지름에 반비례한다. 한 바퀴마다 반지름이 천 두께만큼 바뀐다' },
      { label: '메모', value: '천이 원통의 솔·갈퀴에 닿아 문질러지며 다듬어진다. 원통을 따로 돌리는 동력은 판화에 없어 천에 끌려 도는 것으로 그렸다(기그밀은 원통을 더 빨리 돌린다)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
