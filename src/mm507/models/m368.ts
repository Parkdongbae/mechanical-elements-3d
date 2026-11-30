// 368 원통에 나선 긋기 — 크랭크로 가로 축을 돌리면 (1) 축 끝의 큰 베벨 기어가 누운 작은 베벨 기어를 돌려 매달린 원통을 돌리고,
// (2) 같은 축의 평기어가 세로 랙을 들어 올려 랙 아래 끝 바늘이 원통 겉을 따라 올라가 나선을 긋는다. 입력은 크랭크 각 하나뿐, 나머지는 기하.
// 설계표 docs/mm507-sheets/368.md · 키트 kit/k368.ts (베벨은 kit/k200.ts 의 bevel200 을 읽기만)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { bevel200 } from '../kit/k200';
import { K368, rack368, shelf368, spiralTrace368, state368, type State368 } from '../kit/k368';
import { castIron, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';
import { spurGear } from '../kit/gear';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const K = K368;
const SPUR_OFF = Math.PI / 16;

/** 축이 x 인 회전체(프로파일 y 를 +x 로) */
function xLathe(profile: [number, number][], segs = 36): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

export default function buildM368(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(shelf368());

  // ── 가로 축(+ 노란 표지 띠) ──
  const mainShaft = mesh(xLathe(rodProfile(0.03, -0.4, 1.1, 0.002, 0.002), 32), steel());
  mainShaft.name = 'mainShaft';
  mainShaft.position.set(0, K.Y_SHAFT, K.ZC);
  const band = mesh(new THREE.BoxGeometry(0.03, 0.012, 0.012), paint(0xf2b619));
  band.position.set(0.7, 0.033, 0);
  mainShaft.add(band);
  g.add(mainShaft);

  // ── 베벨 둘(틀 + 로컬 z 회전) ──
  // 선 베벨: 로컬 +Z → 세계 −X, 로컬 +Y → +Y(그러면 로컬 +X → +Z) — 물림점이 로컬 −Y(α_V = −90°)
  const frameV = new THREE.Group();
  frameV.position.set(...K.FR_V_POS);
  frameV.rotation.y = -Math.PI / 2;
  const bevelVG = bevel200(K.NV, K.M_BEVEL, K.DELTA_V, { face: 0.12, bore: 0.032, hubR: 0.07, driver: true, marker: 'rim' });
  bevelVG.name = 'bevelVG';
  (bevelVG.children[0] as THREE.Mesh).name = 'bevelV';
  frameV.add(bevelVG);
  g.add(frameV);

  // 누운 베벨: 로컬 +Z → 세계 +Y, 로컬 +X → +X(α_H = 0°)
  const frameH = new THREE.Group();
  frameH.position.set(...K.FR_H_POS);
  frameH.rotation.x = -Math.PI / 2;
  const bevelHG = bevel200(K.NH, K.M_BEVEL, K.DELTA_H, { face: 0.12, bore: 0.032, hubR: 0.07, marker: 'web' });
  bevelHG.name = 'bevelHG';
  (bevelHG.children[0] as THREE.Mesh).name = 'bevelH';
  frameH.add(bevelHG);
  g.add(frameH);
  // 누운 베벨 허브 쇠 테 바닥(실제 기하에서 읽음) — 받침 윗면을 여기에 맞춘다
  g.updateMatrixWorld(true);
  const hubBottom = new THREE.Box3().setFromObject(bevelHG).min.y;

  // ── 누운 베벨 받침(선반 위, 허브 바닥에 닿음) ──
  const bossGeo = lathe(tubeProfile(0.032, 0.07, 1.62, hubBottom), 40);
  bossGeo.translate(K.X_CYL, 0, K.ZC);
  const bevelBoss = mesh(bossGeo, castIron());
  bevelBoss.name = 'bevelBoss';
  g.add(bevelBoss);

  // ── 평기어(브라스, 축에 고정) ──
  const frameS = new THREE.Group();
  frameS.position.set(0.4, K.Y_SHAFT, K.ZC);
  frameS.rotation.y = -Math.PI / 2;
  const spurG = spurGear(16, K.M_SPUR, { width: 0.16 });
  spurG.name = 'spurGearG';
  (spurG.children[0] as THREE.Mesh).name = 'spurGear';
  frameS.add(spurG);
  g.add(frameS);

  // ── 크랭크(축과 함께 θ): 팔 + 원판 + 핀 + 손잡이 ──
  const crankG = new THREE.Group();
  crankG.name = 'crankGroup';
  crankG.position.set(0, K.Y_SHAFT, K.ZC);
  const armBox = new THREE.BoxGeometry(0.04, 0.06, 0.25 + 0.04);
  armBox.translate(1.08, 0, (0.25 - 0.04) / 2);
  const discGeo = xLathe(rodProfile(0.055, 1.058, 1.102, 0.003, 0.003), 40);
  const endGeo = xLathe(rodProfile(0.03, 1.058, 1.102, 0.003, 0.003), 28);
  endGeo.translate(0, 0, 0.25);
  const crankArm = mesh(merge([armBox, discGeo, endGeo]), steel());
  crankArm.name = 'crankArm';
  crankG.add(crankArm);
  const pinGeo = xLathe(rodProfile(0.02, 1.09, 1.3, 0.002, 0.003), 24);
  pinGeo.translate(0, 0, 0.25);
  const crankPin = mesh(pinGeo, steel());
  crankPin.name = 'crankPin';
  crankG.add(crankPin);
  const handleGeo = xLathe(tubeProfile(0.021, 0.035, 1.11, 1.29, 0.004), 28);
  handleGeo.translate(0, 0, 0.25);
  const crankHandle = mesh(handleGeo, wood(0x7a4a2a));
  crankHandle.name = 'crankHandle';
  crankG.add(crankHandle);
  g.add(crankG);

  // ── 원통 묶음(원통과 함께 Φ): 원통 · 쇠 뚜껑 · 표시 선 · 세로 축 · 나선 자취 ──
  const cylG = new THREE.Group();
  cylG.name = 'cylinderGroup';
  cylG.position.set(K.X_CYL, 0, K.ZC);
  const cylGeo = lathe(
    [
      [0.021, 0.43],
      [0.021, 0.4],
      [K.R_CYL, 0.4],
      [K.R_CYL, 1.4],
      [0, 1.4],
      [0, 0.43],
      [0.021, 0.43]
    ],
    96
  );
  const cylinder = mesh(cylGeo, paint(0xf4efe2, { roughness: 0.6 }));
  cylinder.name = 'cylinder';
  cylG.add(cylinder);
  const cap = mesh(lathe(rodProfile(0.12, 1.398, 1.42, 0, 0.004), 40), steel());
  cap.name = 'cylCap';
  cylG.add(cap);
  const mark = mesh(new THREE.BoxGeometry(0.003, 0.99, 0.006), paint(0xb0a890));
  mark.name = 'cylMark';
  mark.position.set(K.R_CYL + 0.0005, 0.9, 0);
  cylG.add(mark);
  const vertShaft = mesh(lathe(rodProfile(0.03, 1.4, 1.8, 0, 0.003), 28), steel());
  vertShaft.name = 'vertShaft';
  cylG.add(vertShaft);
  const trace = spiralTrace368();
  cylG.add(trace);
  g.add(cylG);

  // ── 원통 받침(나무 기둥 + 쇠 꼭지) ──
  const cylStand = mesh(lathe(rodProfile(0.08, 0.18, 0.34, 0, 0.004), 40), wood(0x7a5a3a));
  cylStand.name = 'cylStand';
  cylStand.position.set(K.X_CYL, 0, K.ZC);
  const peg = mesh(lathe(rodProfile(0.02, 0.338, 0.428, 0, 0.004), 24), steel());
  peg.name = 'cylPeg';
  peg.position.copy(cylStand.position);
  g.add(cylStand, peg);

  // ── 랙(+ 바늘 팔 · 바늘) ──
  const rackG = rack368();
  rackG.position.set(0.4, K.Y0, K.Z_RACK);
  g.add(rackG);

  // ── 화살표 ──
  const cylArrow = rotArrow(0.16, false);
  cylArrow.rotation.x = -Math.PI / 2;
  cylArrow.position.set(K.X_CYL, 1.46, K.ZC);
  g.add(cylArrow);
  const upArrow = new THREE.Group();
  const ymat = paint(0xf2b619);
  const shaftBar = mesh(new THREE.BoxGeometry(0.03, 0.1, 0.012), ymat);
  shaftBar.position.y = -0.04;
  const headGeo = new THREE.ConeGeometry(0.045, 0.08, 20);
  headGeo.scale(1, 1, 0.3);
  const head = mesh(headGeo, ymat);
  head.position.y = 0.05;
  upArrow.add(shaftBar, head);
  upArrow.position.set(0.56, 1.3, 0.45);
  upArrow.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(upArrow, { kind: 'arrow', r: 0.09, ccw: false });
  g.add(upArrow);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('큰 베벨 기어', v(-1.55, 2.75, 0.4)), 'bevelV'),
    leaderTo(tag('작은 베벨 기어', v(-1.75, 2.05, 0.4)), 'bevelH'),
    leaderTo(tag('평기어', v(0.4, 2.95, 0.4)), 'spurGear'),
    leaderTo(tag('랙', v(1.15, 1.2, 0.6)), 'rack'),
    leaderTo(tag('크랭크', v(1.65, 2.55, 0.3)), 'crankArm'),
    leaderTo(tag('원통', v(-1.7, 0.75, 0.4)), 'cylinder'),
    leaderTo(tag('나선 자취', v(-1.8, 1.35, 0.4)), 'spiralTrace'),
    leaderTo(tag('긋는 바늘', v(1.05, 0.4, 0.7)), 'marker')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  const N = trace.userData.tubular as number;
  const R = trace.userData.radial as number;
  const traceMat = trace.material as THREE.MeshPhysicalMaterial;
  let st: State368 = state368(0);
  const apply = (): void => {
    st = state368(t);
    const th = st.theta;
    mainShaft.rotation.x = -th;
    crankG.rotation.x = -th;
    bevelVG.rotation.z = th;
    spurG.rotation.z = th + SPUR_OFF;
    bevelHG.rotation.z = st.Phi;
    cylG.rotation.y = st.Phi;
    rackG.position.y = st.yB;
    const steps = Math.min(N, Math.floor(st.drawn * N + 1e-9));
    trace.geometry.setDrawRange(0, steps * R * 6);
    trace.visible = steps > 0 && st.opacity > 0;
    traceMat.opacity = st.opacity;
    upArrow.visible = st.drawing;
  };
  apply();

  const deg = (r: number): number => r / DEG;
  const PHI0 = state368(0).Phi;
  return {
    group: g,
    view: { pos: [1.7, 2.0, 5.4], target: [0.05, 1.65, 0.2] },
    notes: () => [
      { label: '크랭크', value: deg(st.theta).toFixed(0) + '°' },
      { label: '원통', value: Math.abs(deg(st.Phi - PHI0) / 360).toFixed(2) + ' 바퀴' },
      { label: '바늘 높이', value: (st.yB - K.Y0).toFixed(3) },
      { label: '나선 피치', value: '2π × 0.20 × 12/20 = 0.754' },
      { label: '메모', value: '한 축의 평기어가 랙을 들어 올리고, 같은 축의 베벨 기어가 원통을 돌린다. 원통이 한 바퀴 도는 동안 바늘이 0.754 올라가 나선이 그려진다' },
      { label: '메모', value: '판화 크기대로면 원통이 반 바퀴도 못 돌아 평기어를 작게, 베벨을 20 : 12 로 했다. 원통 아래 받침과 되돌리는 동작은 보충이다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
