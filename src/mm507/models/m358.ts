// 358 원뿔(퓨지) 풀리로 수레 이송 속도 바꾸기 — 크랭크가 원뿔을 같은 빠르기로 돌리면 나선 홈에 띠가 감기며 수레를 끌어온다.
// 띠가 큰 쪽에 감길 때는 수레가 빠르고 작은 쪽으로 갈수록 느려진다. 띠는 당기기만 하므로 되돌림 줄·도르래·추를 더했다.
// 설계표 docs/mm507-sheets/358.md · 부품·풀이는 kit/k358
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, pulley, Rope, ropeAround, rotArrow, tag, weight } from '../kit';
import { K358, ZONES358, ZONE_LABEL358, bandPoints358, fuseeCone358, railMarks358, state358, zone358, zoneShells358 } from '../kit/k358';
import { castIron, paint, rubber, steel, wood, brass } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';
import { markAnchor } from '../kit/mm';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const [CX, CY] = K358.C;
const [PX, PY] = K358.PULLEY;
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
};
const cylZ = (r: number, z0: number, z1: number, seg = 24): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
};
const tubeZ = (rIn: number, rOut: number, z0: number, z1: number): THREE.BufferGeometry => {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1, 0), 40);
  g.rotateX(Math.PI / 2);
  return g;
};

export default function buildM358(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ── 원뿔 축·원뿔·크랭크(한 몸으로 θ) ──
  const shaft = mesh(cylZ(0.035, -0.3, 0.656, 32), steel());
  shaft.name = 'fuseeShaft';
  shaft.position.set(CX, CY, 0);
  const cone = fuseeCone358();
  cone.position.set(CX, CY, 0);
  for (const zs of zoneShells358()) cone.add(zs);

  const crankGeo = merge([
    box(-0.025, 0.025, 0, 0.28, 0.62, 0.66),
    cylZ(0.05, 0.618, 0.665, 32)
  ]);
  const crank = mesh(crankGeo, steel());
  crank.name = 'crank';
  crank.position.set(CX, CY, 0);
  const handleGeo = lathe(
    [
      [0, 0.655],
      [0.025, 0.655],
      [0.025, 0.78],
      [0.032, 0.78],
      [0.032, 0.8],
      [0, 0.8]
    ],
    24
  );
  handleGeo.rotateX(Math.PI / 2);
  const handle = mesh(handleGeo, wood(0x6b4a2a));
  handle.name = 'crankHandle';
  handle.position.set(0, 0.28, 0);
  crank.add(handle);

  // ── 축 받침(뒤 보스 + 앞 기둥 링) ──
  const rearBoss = tubeZ(0.036, 0.08, -0.3, -0.2);
  rearBoss.translate(CX, CY, 0);
  const frontRing = tubeZ(0.036, 0.08, 0.55, 0.59);
  frontRing.translate(CX, CY, 0);
  const bearings = mesh(merge([rearBoss, frontRing, box(-1.5, -1.4, 0.18, 2.33, 0.532, 0.61)]), castIron());
  bearings.name = 'shaftBearings';

  // ── 레일 바닥판 + 뒤판 팔 셋 + 홈 줄 둘 ──
  const rail = mesh(
    merge([
      box(-0.5, 1.895, 2.24, 2.3, 0.1, 0.45),
      box(-0.35, -0.25, 2.2, 2.29, -0.3, 0.12),
      box(0.65, 0.75, 2.2, 2.29, -0.3, 0.12),
      box(1.65, 1.75, 2.2, 2.29, -0.3, 0.12)
    ]),
    castIron()
  );
  rail.name = 'rail';
  const grooves = mesh(merge([box(-0.5, 1.895, 2.299, 2.304, 0.135, 0.165), box(-0.5, 1.895, 2.299, 2.304, 0.385, 0.415)]), steel());
  grooves.name = 'railGrooves';

  // ── 레일 눈금판(레일 앞면에 붙임) — 같은 색 세 구간 + 반 초마다 수레 고리 자리(미리 계산) ──
  const scale = mesh(box(-0.5, 1.895, 2.14, 2.3, 0.448, 0.47), castIron());
  scale.name = 'railScale';
  const marks = railMarks358();
  const zoneStripes: THREE.Mesh[] = ZONES358.map((zn, i) => {
    const xa = marks.edges[i]!;
    const xb = marks.edges[i + 1]!;
    const m = mesh(box(Math.min(xa, xb) + 0.004, Math.max(xa, xb) - 0.004, 2.205, 2.285, 0.468, 0.472), paint(zn.color, { roughness: 0.5 }));
    m.name = 'railStripe' + zn.name.slice(4);
    return m;
  });
  const ticks = mesh(
    merge(marks.ticks.map((tk) => box(tk.x - 0.004, tk.x + 0.004, tk.major ? 2.148 : 2.162, 2.198, 0.468, 0.472))),
    paint(0xfff6d8, { roughness: 0.5 })
  );
  ticks.name = 'railTicks';

  // ── 수레(원점 x = 고리 H, y = 2.58, z 는 세계 그대로) ──
  const carriage = new THREE.Group();
  carriage.name = 'carriage';
  carriage.position.set(K358.XH0, K358.YH, 0);
  const AXLE_X = [0.1, 0.34];
  const YW = 2.354 - K358.YH;
  const bodyGeo = merge([
    box(0.02, 0.42, -0.2, 0.04, 0.12, 0.43),
    ...AXLE_X.map((ax) => box(ax - 0.02, ax + 0.02, YW, -0.19, 0.167, 0.383))
  ]);
  const body = mesh(bodyGeo, wood(0x9a6b3c));
  body.name = 'carriageBody';
  carriage.add(body);
  const wheels: THREE.Mesh[] = [];
  for (const ax of AXLE_X) {
    const wh = mesh(merge([cylZ(0.05, 0.135, 0.165, 28), cylZ(0.05, 0.385, 0.415, 28), cylZ(0.012, 0.15, 0.4, 16)]), steel());
    wh.name = 'carriageWheels';
    wh.position.set(ax, YW, 0);
    for (const zz of [0.417, 0.133]) {
      const mk = mesh(cylZ(0.009, zz - 0.003, zz + 0.003, 12), brass());
      mk.position.set(0.03, 0, 0);
      wh.add(mk);
    }
    carriage.add(wh);
    wheels.push(wh);
  }
  // 고리 둘: 왼쪽 H(띠), 오른쪽 H + 0.44(되돌림 줄)
  for (const [hx, nubX] of [[0, 0.01], [0.44, 0.43]] as const) {
    const ring = mesh(new THREE.TorusGeometry(0.02, 0.006, 12, 28), steel());
    ring.position.set(hx, 0, K358.ZH);
    ring.name = hx === 0 ? 'hookLeft' : 'hookRight';
    const nub = mesh(
      (() => {
        const c = new THREE.CylinderGeometry(0.01, 0.01, 0.024, 12);
        c.rotateZ(Math.PI / 2);
        return c;
      })(),
      steel()
    );
    nub.position.set(nubX, 0, K358.ZH);
    carriage.add(ring, nub);
  }

  // ── 되돌림 도르래 + 볼 ──
  const returnPulley = pulley(0.07, { width: 0.05 });
  returnPulley.name = 'returnPulley';
  returnPulley.position.set(PX, PY, K358.ZH);
  const bracket = mesh(merge([box(1.87, 1.93, 2.298, 2.54, 0.215, 0.225), box(1.87, 1.93, 2.298, 2.54, 0.325, 0.335)]), castIron());
  bracket.name = 'pulleyBracket';
  const pAxle = mesh(cylZ(0.025, 0.212, 0.338, 20), steel());
  pAxle.position.set(PX, PY, 0);

  // ── 줄 둘(둥근 줄 키트) ──
  const bandRope = new Rope(0.012);
  bandRope.group.name = 'band';
  const cordRope = new Rope(0.012);
  cordRope.group.name = 'returnCord';
  const bandMat = rubber({ color: 0xf4ecd8, roughness: 0.6 });
  const cordMat = steel();

  // ── 되돌림 추 ──
  const wt = weight(0.16, 0.22);
  wt.name = 'returnWeight';
  markAnchor(wt, [0, 0.1516, 0]);

  // ── 화살표(감는 쪽 / 되감는 쪽) ──
  const arrowWind = rotArrow(0.16, true);
  const arrowBack = rotArrow(0.16, false);
  for (const a of [arrowWind, arrowBack]) a.position.set(CX, CY, 0.69);

  g.add(shaft, cone, crank, bearings, rail, scale, ...zoneStripes, ticks, grooves, carriage, returnPulley, bracket, pAxle, bandRope.group, cordRope.group, wt, arrowWind, arrowBack);

  // ── 이름표 8개(이름표 표대로) ──
  g.add(
    leaderTo(tag('원뿔(퓨지)', v(-1.65, 3.1, 0.3)), 'fuseeCone'),
    leaderTo(tag('띠', v(-0.3, 2.92, 0.3)), 'band'),
    leaderTo(tag('수레', v(0.6, 3.12, 0.3)), 'carriageBody'),
    leaderTo(tag('레일', v(0.45, 1.9, 0.3)), 'rail'),
    leaderTo(tag('크랭크', v(-0.7, 1.7, 0.3)), 'crank'),
    leaderTo(tag('되돌림 추', v(1.35, 0.9, 0.3)), 'returnWeight'),
    leaderTo(tag('도르래', v(1.5, 3.05, 0.3)), 'returnPulley'),
    leaderTo(tag('받침 기둥', v(-0.75, 0.8, 0.3)), 'shaftBearings'),
    leaderTo(tag(ZONE_LABEL358[0], v(-1.5, 3.55, 0.3)), 'zoneFast'),
    leaderTo(tag(ZONE_LABEL358[1], v(0.15, 3.55, 0.3)), 'zoneMid'),
    leaderTo(tag(ZONE_LABEL358[2], v(-1.25, 1.2, 0.3)), 'zoneSlow')
  );

  let t = 0;
  let st = state358(0);
  const pose = (): void => {
    st = state358(t);
    shaft.rotation.z = st.theta;
    cone.rotation.z = st.theta;
    crank.rotation.z = st.theta;
    carriage.position.x = st.xH;
    const rot = (K358.XH0 - st.xH) / 0.05;
    for (const w of wheels) w.rotation.z = rot;
    returnPulley.rotation.z = (K358.XH0 - st.xH) / 0.08;
    bandRope.setPath(bandPoints358(st.theta, st.phiL, st.xH));
    cordRope.setPath(
      ropeAround(
        { p: [st.xH + 0.44, K358.YH], w: K358.ZH },
        [{ c: [PX, PY], r: K358.PULLEY_R - 0.001, ccw: false, w: K358.ZH }],
        { p: [1.98, st.yW], w: K358.ZH }
      )
    );
    wt.position.set(1.98, st.yW - 0.1516, K358.ZH);
    arrowWind.visible = st.winding;
    arrowBack.visible = !st.winding;
  };
  pose();
  // 줄 재질·이름(첫 setPath 뒤에 줄 메시가 생긴다)
  const band0 = bandRope.group.children[0] as THREE.Mesh;
  band0.material = bandMat;
  const cord0 = cordRope.group.children[0] as THREE.Mesh;
  cord0.material = cordMat;

  return {
    group: g,
    view: { pos: [0.9, 2.9, 6.2], target: [0.1, 1.85, 0.2] },
    notes: () => [
      { label: '크랭크 각속도', value: st.omega.toFixed(2) + ' rad/s' },
      { label: '띠 감김 반지름', value: st.r.toFixed(3) },
      { label: '수레 빠르기', value: st.v.toFixed(3) },
      { label: '지금 감기는 곳', value: ZONE_LABEL358[zone358(st.phiL)] },
      { label: '빠르기 ÷ 각속도', value: st.omega > 0.05 ? (st.v / st.omega).toFixed(3) : '—' },
      { label: '메모', value: '같은 빠르기로 돌려도 지름이 큰 곳은 한 바퀴에 띠를 많이 감아 수레가 빠르고, 지름이 작은 곳은 적게 감아 느리다 — 수레 빠르기 ≈ 각속도 × 감기는 반지름' },
      { label: '메모', value: '레일 앞 눈금은 같은 시간 간격마다 수레가 있던 자리 — 간격이 넓은 곳이 빠르고 좁은 곳이 느리다(색은 원뿔 구역과 같음)' },
      { label: '메모', value: '띠는 당기기만 하므로 되돌림 줄·도르래·추를 더했다(판화에는 없음)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
