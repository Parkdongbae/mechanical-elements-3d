// 455 옛 회전 펌프 — 로터가 시계 방향으로 돌고, 로터에 매달린 빨간 날개 둘이 받침의 수평 윗면에 밀려 접혔다가 지나면 다시 펴진다.
// 펴진 날개가 아래 입구에서 왼쪽·위를 지나 오른쪽 위 출구로 물을 민다. 날개 핀 각 하나만 시간표, 날개 ω 는 받침 접촉 표(키트 k455).
// 설계표 docs/mm507-sheets/455.md · 정면 단면을 앞뒤로 민 상자꼴(뒤판 + 단면 벽 + 앞 유리)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { zExt, zRod } from '../kit/k336';
import {
  ABUT455,
  CASING455,
  DRUM455,
  DRUM_HOLE455,
  EAR455,
  K455,
  OUTLINE455,
  VANE455,
  WIN455,
  WOUT455,
  WRING455,
  state455,
  type Dot455
} from '../kit/k455';
import { circlePath, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import { brass, castIron, glass, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 붙어 있는 같은 점(첫·끝 포함) 하나로 줄임 */
function clean(pts: V2[]): V2[] {
  const out: V2[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (q === undefined || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) out.push(p);
  }
  const f = out[0]!;
  const l = out[out.length - 1]!;
  if (out.length > 1 && Math.hypot(f[0] - l[0], f[1] - l[1]) <= 1e-6) out.pop();
  return out;
}

/** 물·점·화살표는 흐름 표시(겹침 검사·지시선 대상에서 빠짐) */
const flow = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });

/** 물 점 묶음 */
function dotSet(n: number, name: string): { group: THREE.Group; place: (d: Dot455[]) => void } {
  const geo = new THREE.SphereGeometry(0.018, 12, 10);
  const mat = glow(0xd8f2ff, 0.6);
  const group = new THREE.Group();
  group.name = name;
  setMM(group, { kind: 'flow' });
  const ms: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const m = mesh(geo, mat);
    m.name = `${name}_${i}`;
    m.castShadow = false;
    group.add(m);
    ms.push(m);
  }
  return {
    group,
    place: (d: Dot455[]): void => {
      ms.forEach((m, i) => {
        const p = d[i];
        if (!p || !p.vis) {
          m.visible = false;
          return;
        }
        m.visible = true;
        m.position.set(p.x, p.y, p.z);
      });
    }
  };
}

/** 꺾인 흐름 화살표: 점열 → 원기둥 r 0.012 들 + 끝 원뿔 r 0.035 × 0.08 (z 고정) */
function polyArrow(name: string, pts: V2[], z: number): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  setMM(g, { kind: 'arrow' });
  const geos: THREE.BufferGeometry[] = [];
  const place = (geo: THREE.BufferGeometry, cx: number, cy: number, dx: number, dy: number): THREE.BufferGeometry => {
    geo.rotateZ(Math.atan2(dy, dx) - Math.PI / 2);
    geo.translate(cx, cy, z);
    return geo;
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const last = i === pts.length - 2;
    const L = last ? len - 0.08 : len;
    const ux = dx / len;
    const uy = dy / len;
    geos.push(place(new THREE.CylinderGeometry(0.012, 0.012, L, 14), a[0] + (ux * L) / 2, a[1] + (uy * L) / 2, dx, dy));
    if (last) geos.push(place(new THREE.ConeGeometry(0.035, 0.08, 18), b[0] - ux * 0.04, b[1] - uy * 0.04, dx, dy));
  }
  const m = mesh(merge(geos), glow(0x2f7fd8, 0.9));
  m.name = `${name}Body`;
  m.castShadow = false;
  g.add(m);
  return g;
}

/** 속 부품이 또렷이 보이는 물·유리: 겉 반사를 없애고 앞쪽 면만 그린다 */
function clearMat(color: number, opacity: number): THREE.Material {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

/** 물속 부품: 본 메시는 불투명으로 남기고(그늘 계산에서 빠지면 뒤쪽 그늘이 비쳐 보인다) 같은 모양만 물보다 나중에 겹쳐 그린다 */
function overWaterPart(root: THREE.Object3D): void {
  const parts: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) parts.push(o);
  });
  for (const m of parts) {
    const over = (m.material as THREE.Material).clone();
    over.transparent = true;
    const twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 6;
    setMM(twin, { kind: 'flow' }); // 검사·지시선에서 뺀다
    m.add(twin);
  }
}

/** 물 점: 물·유리보다 나중에 그려 제 색 그대로 보이게 한다(깊이 검사는 그대로라 벽 뒤에서는 가려진다) */
function overWater(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.renderOrder = 6;
    const m = o.material as THREE.Material;
    m.transparent = true; // 투명 순서로 보내되 불투명도는 1
  });
}

export default function buildM455(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [CX, CY] = K455.C;

  // ── 뒤 기둥(축 구멍) · 뒤판 · 앞 유리 ──
  const postShape = shapeFrom([
    [-0.06, 0.18],
    [0.06, 0.18],
    [0.06, 1.9],
    [-0.06, 1.9]
  ]);
  postShape.holes.push(circlePath(CX, CY, 0.037));
  g.add(named(mesh(zExt(postShape, -0.25, -0.03), wood(0x7a5a3a)), 'backPost'));

  const plateShape = shapeFrom(clean(OUTLINE455));
  plateShape.holes.push(circlePath(CX, CY, 0.037));
  g.add(named(mesh(zExt(plateShape, -0.03, 0), paint(0xa0ccee)), 'backPlate'));
  const glassShape = shapeFrom(clean(OUTLINE455));
  glassShape.holes.push(circlePath(CX, CY, 0.04));
  // 통 앞면 z 0.28 과 같은 면이 되지 않게 0.002 묻음
  g.add(named(mesh(zExt(glassShape, 0.278, 0.29), clearMat(0xcfe8ff, 0.06)), 'frontGlass'));

  // ── 바깥 통·입구관·출구관 벽(무쇠) · 받침 덩어리(청동) — 뒤판에 0.002 묻음 ──
  g.add(named(mesh(merge(CASING455.map((p) => zExt(shapeFrom(clean(p)), -0.002, 0.28))), castIron()), 'casing'));
  g.add(named(mesh(zExt(shapeFrom(clean(ABUT455)), -0.002, 0.28), paint(0x9a5a2a)), 'abutment'));

  // ── 물(단면) ──
  const waterMat = (op: number): THREE.Material => clearMat(0x0878e8, op * 0.8);
  g.add(flow(named(mesh(zExt(shapeFrom(clean(WRING455)), 0.003, 0.277), waterMat(0.45)), 'waterRing')));
  // 입구·출구 물은 지시선 대상이라 불투명도 0.62(0.6 미만이면 대상에서 빠진다)
  g.add(named(mesh(zExt(shapeFrom(clean(WIN455)), 0.003, 0.277), clearMat(0x4aa4f0, 0.6)), 'waterInlet'));
  g.add(named(mesh(zExt(shapeFrom(clean(WOUT455)), 0.003, 0.277), clearMat(0x4aa4f0, 0.6)), 'waterOutlet'));

  // ── 로터 묶음(원점 C, 회전축 z) ──
  const rotor = new THREE.Group();
  rotor.name = 'rotor';
  rotor.position.set(CX, CY, 0);
  g.add(rotor);

  const drumShape = shapeFrom(clean(DRUM455));
  drumShape.holes.push(pathFrom(clean(DRUM_HOLE455)));
  const drum = named(mesh(zExt(drumShape, 0.012, 0.266), brass()), 'drum');
  rotor.add(drum);

  const disk = new THREE.CylinderGeometry(0.547, 0.547, 0.008, 64);
  disk.rotateX(Math.PI / 2);
  disk.translate(0, 0, 0.008);
  rotor.add(named(mesh(disk, paint(0x8a94a0)), 'drumDisk'));
  // 축통: 뒤 원판 속에 0.004 묻어 같은 면이 되지 않게
  const hub = new THREE.CylinderGeometry(0.08, 0.08, 0.254, 40);
  hub.rotateX(Math.PI / 2);
  hub.translate(0, 0, 0.135);
  rotor.add(named(mesh(hub, steel()), 'hub'));

  rotor.add(named(mesh(zRod(0.035, -0.2, 0.345), steel()), 'shaft'));
  rotor.add(named(mesh(boxGeo(-0.04, 0.04, -0.04, 0.32, 0.31, 0.34), paint(0x3d5a80)), 'crankArm'));
  const knob = zRod(0.03, 0.335, 0.46);
  knob.translate(0, 0.28, 0);
  rotor.add(named(mesh(knob, wood(0x9a7448)), 'crankKnob'));

  // 경첩 핀 둘 · 앞쪽 귀 둘
  const pinGeo = merge([
    (() => {
      const p = zRod(0.008, 0.008, 0.272);
      p.translate(0.231, 0.4763, 0);
      return p;
    })(),
    (() => {
      const p = zRod(0.008, 0.008, 0.272);
      p.translate(-0.231, -0.4763, 0);
      return p;
    })()
  ]);
  const hingePins = named(mesh(pinGeo, steel()), 'hingePins');
  rotor.add(hingePins);
  const earA = clean(EAR455);
  const earB: V2[] = earA.map((p) => [-p[0], -p[1]]);
  const hingeEars = named(mesh(merge([zExt(shapeFrom(earA), 0.266, 0.274), zExt(shapeFrom(earB), 0.266, 0.274)]), steel()), 'hingeEars');
  rotor.add(hingeEars);

  // 날개 둘(핀을 원점으로 한 접힌 자세 다각형, 핀 구멍 r 0.009)
  const vaneShape = (): THREE.Shape => {
    const s = shapeFrom(clean(VANE455));
    s.holes.push(circlePath(0, 0, 0.009));
    return s;
  };
  const vaneMat = paint(0xd8432f);
  const vaneA = named(mesh(zExt(vaneShape(), 0.014, 0.264), vaneMat), 'vaneA');
  vaneA.position.set(0.231, 0.4763, 0);
  const vaneB = named(mesh(zExt(vaneShape(), 0.014, 0.264), vaneMat), 'vaneB');
  vaneB.position.set(-0.231, -0.4763, 0);
  rotor.add(vaneA, vaneB);

  // ── 우물 통 · 받는 통(받침 위, 겹치지 않는 상자) ──
  const wellBody = merge([
    boxGeo(-0.45, 0.45, 0.18, 0.21, -0.02, 0.48),
    boxGeo(-0.45, -0.42, 0.21, 0.6, -0.02, 0.48),
    boxGeo(0.42, 0.45, 0.21, 0.6, -0.02, 0.48),
    boxGeo(-0.42, 0.42, 0.21, 0.3, -0.02, 0.01),
    // 입구관 벽·뒤판이 통 뒤벽 자리(x −0.22 ~ 0.21, y 0.3 이상)를 지나므로 그만큼 비움(겹침 방지, 틈 0.002)
    boxGeo(-0.42, -0.222, 0.3, 0.6, -0.02, 0.01),
    boxGeo(0.212, 0.42, 0.3, 0.6, -0.02, 0.01)
  ]);
  g.add(named(mesh(wellBody, wood(0x8a6a48)), 'well'));
  g.add(named(mesh(boxGeo(-0.42, 0.42, 0.21, 0.6, 0.45, 0.48), glass(0xcfe8ff, 0.25)), 'wellFront'));
  g.add(flow(named(mesh(boxGeo(-0.418, 0.418, 0.212, 0.52, 0.012, 0.448), waterMat(0.45)), 'wellWater')));

  const tankBody = merge([
    boxGeo(1.35, 1.98, 0.18, 0.21, -0.02, 0.48),
    boxGeo(1.35, 1.38, 0.21, 0.7, -0.02, 0.48),
    boxGeo(1.95, 1.98, 0.21, 0.7, -0.02, 0.48),
    boxGeo(1.38, 1.95, 0.21, 0.7, -0.02, 0.01)
  ]);
  g.add(named(mesh(tankBody, wood(0x9a7448)), 'tank'));
  g.add(named(mesh(boxGeo(1.38, 1.95, 0.21, 0.7, 0.45, 0.48), glass(0xcfe8ff, 0.25)), 'tankFront'));
  g.add(flow(named(mesh(boxGeo(1.382, 1.948, 0.212, 0.5, 0.012, 0.448), waterMat(0.45)), 'tankWater')));

  // ── 물 점 넷 ──
  const ringDots = dotSet(72, 'ringDots');
  const inletDots = dotSet(12, 'inletDots');
  const outletDots = dotSet(12, 'outletDots');
  const fallDots = dotSet(24, 'fallDots');
  g.add(ringDots.group, inletDots.group, outletDots.group, fallDots.group);

  // ── 흐름 화살표 둘(z 0.32, 앞 유리 앞) · 회전 화살표 ──
  g.add(
    polyArrow(
      'arrowIn',
      [
        [0, 0.78],
        [-0.03, 0.95],
        [-0.2, 1.06]
      ],
      0.32
    ),
    polyArrow(
      'arrowOut',
      [
        [0.75, 2.26],
        [1.0, 2.43]
      ],
      0.32
    )
  );
  const rot = rotArrow(0.42, false);
  rot.name = 'rotArrow';
  rot.position.set(CX, CY, 0.36);
  g.add(rot);

  // ── 이름표 여덟(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('날개 밸브', v3(-1.5, 1.9, 0.5)), 'vaneB'),
    leaderTo(tag('로터', v3(-1.45, 1.38, 0.5)), 'drum'),
    leaderTo(tag('바깥 통', v3(-0.8, 2.88, 0.5)), 'casing'),
    leaderTo(tag('받침', v3(1.9, 1.33, 0.5)), 'abutment'),
    leaderTo(tag('입구', v3(-1.2, 0.9, 0.5)), 'waterInlet'),
    leaderTo(tag('출구', v3(1.5, 2.78, 0.5)), 'waterOutlet'),
    leaderTo(tag('우물', v3(-0.9, 0.28, 0.5)), 'well'),
    leaderTo(tag('크랭크', v3(-1.35, 2.43, 0.5)), 'crankArm')
  );

  // 축·축통·크랭크는 불투명 순서에 둔다(뒤판 축 구멍의 그늘이 비쳐 보이지 않게)
  for (const o of [drum, vaneA, vaneB, hingePins, hingeEars]) overWaterPart(o);
  for (const o of [ringDots.group,inletDots.group, outletDots.group]) overWater(o);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let cur = state455(0);
  const apply = (): void => {
    const s = state455(t);
    cur = s;
    rotor.rotation.z = s.rot;
    vaneA.rotation.z = -s.wA * DEG;
    vaneB.rotation.z = Math.PI - s.wB * DEG;
    ringDots.place(s.ring);
    inletDots.place(s.inlet);
    outletDots.place(s.outlet);
    fallDots.place(s.fall);
  };
  apply();

  const state = (w: number): string => (w > 115 ? '펴짐(물을 밂)' : w < 5 ? '접힘(받침을 지남)' : '접히거나 펴지는 중');

  return {
    group: g,
    view: { pos: [0.2, 1.75, 5.5], target: [0.2, 1.55, 0.14] },
    notes: () => [
      { label: '로터', value: '시계 방향' },
      { label: '날개 A', value: state(cur.wA) },
      { label: '날개 B', value: state(cur.wB) },
      {
        label: '메모',
        value:
          '펴진 날개가 물을 아래 입구에서 왼쪽과 위를 지나 오른쪽 위 출구로 민다. 날개가 받침에 이르면 윗면에 밀려 로터의 평평한 면에 접히고, 받침을 지나면 다시 펴진다. 그동안 반대쪽 날개가 물을 막는다'
      },
      { label: '메모', value: '날개를 다시 펴는 힘은 원문에 없어 모형에서 정했다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
