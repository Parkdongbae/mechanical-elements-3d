// 474 헤론의 증기 공 — 솥의 증기가 관 둘을 타고 공 속으로 들어가 굽은 팔 넷 끝으로 뿜어 나오고,
// 그 반작용으로 공이 반시계로 돈다(438 바커의 물레방아와 같은 원리).
// 공의 각 θ = 72°·t 하나만 시간표, 기포·증기·불꽃은 모두 t 의 닫힌 식. 설계표 docs/mm507-sheets/474.md · 키트 kit/k474.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rod, rotArrow, setMM, tag } from '../kit';
import { ARM_PTS474, K474, PIPE_PTS474, armDot474, jet474, pipeDot474 } from '../kit/k474';
import { brass, castIron, copper, ghost, glass, glow, paint, wood } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);

/** 솥 단면: 바깥 (0.50·sin a, 1.00 − 0.44·cos a) a 0→90°, 안쪽 a 90°→0 */
function boilerProfile(): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = 7.5 * i * DEG;
    pts.push([0.5 * Math.sin(a), 1.0 - 0.44 * Math.cos(a)]);
  }
  for (let i = 12; i >= 0; i--) {
    const a = 7.5 * i * DEG;
    pts.push([0.47 * Math.sin(a), 1.0 - 0.41 * Math.cos(a)]);
  }
  return pts;
}

/** 끓는 물 단면: (0.465·sin a, 1.00 − 0.405·cos a) a 0→66° 뒤에 (0, 0.8353) */
function waterProfile(): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i <= 11; i++) {
    const a = 6 * i * DEG;
    pts.push([0.465 * Math.sin(a), 1.0 - 0.405 * Math.cos(a)]);
  }
  pts.push([0, 0.8353]);
  return pts;
}

export default function buildM474(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let theta = 0;
  g.add(displayStand());

  // ── 장작 둘 ──
  const logGeo = (): THREE.BufferGeometry => {
    const geo = new THREE.CylinderGeometry(0.035, 0.035, 0.56, 16);
    geo.rotateZ(Math.PI / 2);
    return geo;
  };
  const logA = logGeo();
  logA.translate(0, 0.215, 0.18);
  const logB = logGeo();
  logB.translate(0, 0.215, 0.36);
  const logs = mesh(merge([logA, logB]), wood(0x5a3b22));
  logs.name = 'logs';
  g.add(logs);

  // ── 불꽃 셋(겉불꽃 + 속불꽃, 밑면이 그룹 원점 — scale.y 로 위로 자람) ──
  const flames: THREE.Group[] = [];
  const outerFlameGeo = new THREE.ConeGeometry(0.07, 0.26, 20);
  outerFlameGeo.translate(0, 0.13, 0);
  const innerFlameGeo = new THREE.ConeGeometry(0.035, 0.15, 16);
  innerFlameGeo.translate(0, 0.075, 0);
  const FLAME_X = [-0.14, 0, 0.14];
  for (let k = 0; k < 3; k++) {
    const fl = new THREE.Group();
    fl.name = `flame${k}`;
    fl.position.set(FLAME_X[k] ?? 0, 0.24, K474.ZC);
    const outer = mesh(outerFlameGeo.clone(), glow(0xff8a1f, 0.9));
    outer.castShadow = false;
    const inner = mesh(innerFlameGeo.clone(), glow(0xffd54a, 1));
    inner.castShadow = false;
    inner.position.z = 0.045;
    fl.add(outer, inner);
    flames.push(fl);
    g.add(fl);
  }

  // ── 솥·테·뚜껑·발 넷·손잡이·끓는 물(축선 (0, ZC)) ──
  const boiler = mesh(lathe(boilerProfile(), 64), ghost(0xb5652f, 0.62));
  boiler.name = 'boiler';
  boiler.geometry.translate(0, 0, K474.ZC);
  boiler.castShadow = false;
  const boilerRim = mesh(lathe(tubeProfile(0.475, 0.515, 0.955, 1.0), 64), brass());
  boilerRim.name = 'boilerRim';
  boilerRim.geometry.translate(0, 0, K474.ZC);
  const lidGeo = new THREE.CylinderGeometry(0.485, 0.485, 0.032, 64);
  lidGeo.translate(0, 1.014, K474.ZC);
  const lid = mesh(lidGeo, paint(0x8a4a24));
  lid.name = 'lid';
  const boilWater = mesh(lathe(waterProfile(), 48), glass(0x3a8fd8, 0.6));
  boilWater.name = 'boilWater';
  boilWater.geometry.translate(0, 0, K474.ZC);
  boilWater.castShadow = false;
  g.add(boiler, boilerRim, lid, boilWater);

  // 발 넷: 방위 45°+90°k, 막대 (r 0.29, y 0.66)↔(r 0.48, y 0.21), 발바닥 r 0.045
  for (let k = 0; k < 4; k++) {
    const b = (45 + 90 * k) * DEG;
    const sin = Math.sin(b);
    const cos = Math.cos(b);
    const bar = rod(v(0.29 * sin, 0.66, K474.ZC + 0.29 * cos), v(0.48 * sin, 0.21, K474.ZC + 0.48 * cos), 0.026);
    bar.material = castIron();
    const footGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.035, 24);
    footGeo.translate(0.48 * sin, 0.1975, K474.ZC + 0.48 * cos);
    const foot = mesh(footGeo, castIron());
    const leg = new THREE.Group();
    leg.name = `leg${k}`;
    leg.add(bar, foot);
    g.add(leg);
  }

  // 손잡이 둘: CatmullRom 관 s = ±1
  const potHandles = new THREE.Group();
  potHandles.name = 'potHandles';
  for (const s of [1, -1]) {
    const curve = new THREE.CatmullRomCurve3([
      v(s * 0.505, 0.98, K474.ZC),
      v(s * 0.6, 1.01, K474.ZC),
      v(s * 0.63, 0.94, K474.ZC),
      v(s * 0.58, 0.87, K474.ZC),
      v(s * 0.465, 0.86, K474.ZC)
    ]);
    potHandles.add(mesh(new THREE.TubeGeometry(curve, 24, 0.014, 10), brass()));
  }
  g.add(potHandles);

  // ── 축 그룹: 위치 (0, CY, ZC), y 로 35° — 로컬 +z 가 오른쪽 앞 ──
  const axisGroup = new THREE.Group();
  axisGroup.name = 'axisGroup';
  axisGroup.position.set(0, K474.CY, K474.ZC);
  axisGroup.rotation.y = K474.PSI * DEG;
  g.add(axisGroup);

  // 증기 관 둘(고정): 아래 끝 세계 y 0.99(뚜껑에 박힘)
  const pipeMat = ghost(0xd98b52, 0.65);
  for (const q of [1, -1]) {
    const pts = PIPE_PTS474.map((p) => v(p[0], p[1], q * p[2]));
    const pipe = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 60, 0.026, 14), pipeMat);
    pipe.name = q === 1 ? 'steamPipeF' : 'steamPipeB';
    pipe.castShadow = false;
    axisGroup.add(pipe);
  }

  // 관 밑 고리 둘: 뚜껑 윗면(세계 y 1.030)에서 0.002 묻힘
  const pipeCollars = new THREE.Group();
  pipeCollars.name = 'pipeCollars';
  const collarGeo = lathe(tubeProfile(0.026, 0.045, -0.662, -0.632), 32);
  for (const q of [1, -1]) {
    const c = mesh(collarGeo.clone(), brass());
    c.position.set(0, 0, q * 0.455);
    pipeCollars.add(c);
  }
  axisGroup.add(pipeCollars);

  // ── 도는 그룹(원점, rotation.z = θ) ──
  const ballGroup = new THREE.Group();
  ballGroup.name = 'ballGroup';
  axisGroup.add(ballGroup);

  const ball = mesh(new THREE.SphereGeometry(K474.RB, 48, 32), ghost(0xe0a36a, 0.62));
  ball.name = 'ball';
  ball.castShadow = false;
  ballGroup.add(ball);

  // 축 이음 고리 둘: 로컬 z 0.372~0.402 와 −0.402~−0.372(관 0.026 이 구멍 0.028 에 끼워짐)
  const hubGeoF = lathe(tubeProfile(0.028, 0.055, 0.372, 0.402), 32);
  hubGeoF.rotateX(Math.PI / 2);
  const hubF = mesh(hubGeoF, brass());
  hubF.name = 'hubF';
  const hubGeoB = lathe(tubeProfile(0.028, 0.055, 0.372, 0.402), 32);
  hubGeoB.rotateX(Math.PI / 2);
  hubGeoB.rotateY(Math.PI);
  const hubB = mesh(hubGeoB, brass());
  hubB.name = 'hubB';
  ballGroup.add(hubF, hubB);

  // 노란 표시: 방향 (cos45°·0.8, sin45°·0.8, 0.6) 위 공 겉면
  const ballMark = mesh(new THREE.SphereGeometry(0.03, 16, 12), paint(0xf2b619));
  ballMark.name = 'ballMark';
  ballMark.position.set(0.372 * 0.8 * Math.cos(45 * DEG), 0.372 * 0.8 * Math.sin(45 * DEG), 0.372 * 0.6);
  ballGroup.add(ballMark);

  // ── 점(모두 setMM kind flow, 그림자 없음) ──
  const dotGeo14 = new THREE.SphereGeometry(0.014, 12, 8);
  const dotGeo16 = new THREE.SphereGeometry(0.016, 12, 8);
  const dotGeo13 = new THREE.SphereGeometry(0.013, 12, 8);
  const bubbleMat = glow(0xe8f6ff, 0.7);
  const whiteMat = glow(0xffffff, 0.9);
  const jetMat = glow(0xc9ced4, 0.5);
  const mkDot = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.castShadow = false;
    setMM(m, { kind: 'flow' });
    parent.add(m);
    return m;
  };

  const bubbles = new THREE.Group();
  bubbles.name = 'bubbles';
  const bubbleDots: THREE.Mesh[] = [];
  for (let j = 0; j < 10; j++) bubbleDots.push(mkDot(bubbles, dotGeo14, bubbleMat, 'bubbles'));
  g.add(bubbles);

  const steamUp = new THREE.Group();
  steamUp.name = 'steamUp';
  const upDots: THREE.Mesh[] = [];
  for (let j = 0; j < 8; j++) upDots.push(mkDot(steamUp, dotGeo16, whiteMat, 'steamUp'));
  g.add(steamUp);

  const pipeSteamF = new THREE.Group();
  pipeSteamF.name = 'pipeSteamF';
  const pipeDotsF: THREE.Mesh[] = [];
  for (let j = 0; j < 8; j++) pipeDotsF.push(mkDot(pipeSteamF, dotGeo14, whiteMat, 'pipeSteamF'));
  axisGroup.add(pipeSteamF);
  const pipeSteamB = new THREE.Group();
  pipeSteamB.name = 'pipeSteamB';
  const pipeDotsB: THREE.Mesh[] = [];
  for (let j = 0; j < 8; j++) pipeDotsB.push(mkDot(pipeSteamB, dotGeo14, whiteMat, 'pipeSteamB'));
  axisGroup.add(pipeSteamB);

  // 굽은 팔 넷: 하위 그룹 rotation.z = 90°·k, 끝 고리 + 팔 속 증기 7
  const armCurve = new THREE.CatmullRomCurve3(ARM_PTS474.map((p) => v(p[0], p[1], p[2])), false, 'centripetal');
  const tipGeo = lathe(tubeProfile(0.013, 0.03, 0, 0.03), 24);
  const armDots: THREE.Mesh[][] = [];
  for (let k = 0; k < 4; k++) {
    const arm = new THREE.Group();
    arm.name = `arm${k}`;
    arm.rotation.z = 90 * DEG * k;
    arm.add(mesh(new THREE.TubeGeometry(armCurve, 40, 0.024, 14), brass()));
    const tip = mesh(tipGeo.clone(), copper());
    tip.name = `tip${k}`;
    tip.position.set(0.57, -0.14, 0);
    arm.add(tip);
    const dots: THREE.Mesh[] = [];
    for (let i = 0; i < 7; i++) dots.push(mkDot(arm, dotGeo13, whiteMat, 'armSteam'));
    armDots.push(dots);
    ballGroup.add(arm);
  }

  // 뿜는 증기 32: 축 그룹 자식 — 공과 함께 돌지 않는다
  const jetSteam = new THREE.Group();
  jetSteam.name = 'jetSteam';
  const jets: THREE.Mesh[] = [];
  for (let k = 0; k < 4; k++) for (let j = 0; j < 8; j++) jets.push(mkDot(jetSteam, dotGeo16, jetMat, 'jetSteam'));
  axisGroup.add(jetSteam);

  // 도는 쪽 화살표(반시계)
  axisGroup.add(rotArrow(0.7, true));

  // ── 이름표 아홉(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('둥근 그릇', v(-1.25, 2.25, 0.3)), 'ball'),
    leaderTo(tag('굽은 팔', v(1.2, 2.35, 0.3)), 'arm1'),
    leaderTo(tag('뿜는 증기', v(-1.3, 1.75, 0.3)), 'jetSteam'),
    leaderTo(tag('증기 관', v(1.2, 1.5, 0.5)), 'steamPipeF'),
    leaderTo(tag('축 이음', v(1.25, 1.92, 0.5)), 'hubF'),
    leaderTo(tag('보일러 솥', v(-1.3, 0.95, 0.5)), 'boiler'),
    leaderTo(tag('끓는 물', v(1.3, 0.9, 0.5)), 'boilWater'),
    leaderTo(tag('불', v(1.0, 0.4, 0.6)), 'flame1'),
    leaderTo(tag('다리', v(-1.0, 0.45, 0.6)), 'leg3')
  );

  // ── 자세: t 만의 닫힌 식으로 매번 다시 계산 ──
  const apply = (): void => {
    theta = K474.OMEGA * t;
    ballGroup.rotation.z = theta;
    // 동작 5: 불꽃 흔들림
    flames.forEach((fl, k) => {
      fl.scale.y = 1 + 0.1 * Math.sin(9 * t + 2 * k);
    });
    // 동작 2: 물속 기포
    bubbleDots.forEach((m, j) => {
      const f = frac(j / 10 + t / 1.1);
      const ph = 137.5 * DEG * j;
      const rho = 0.05 + 0.18 * frac(0.618 * j);
      m.position.set(rho * Math.sin(ph), 0.68 + 0.145 * f, K474.ZC + rho * Math.cos(ph));
    });
    // 동작 3: 물 위 증기
    upDots.forEach((m, j) => {
      const f = frac(j / 8 + t / 0.9);
      const ph = 137.5 * DEG * j;
      const rho = 0.1 + 0.25 * f;
      m.position.set(rho * Math.sin(ph), 0.85 + 0.12 * f, K474.ZC + rho * Math.cos(ph));
    });
    // 동작 4: 관 속 증기(앞 q=+1, 뒤 q=−1)
    pipeDotsF.forEach((m, j) => {
      const p = pipeDot474(t, j, 1);
      m.position.set(p[0], p[1], p[2]);
    });
    pipeDotsB.forEach((m, j) => {
      const p = pipeDot474(t, j, -1);
      m.position.set(p[0], p[1], p[2]);
    });
    // 동작 6: 팔 속 증기
    armDots.forEach((dots) => {
      dots.forEach((m, i) => {
        const p = armDot474(t, i);
        m.position.set(p[0], p[1], p[2]);
      });
    });
    // 동작 7: 뿜는 증기 — 세계 높이 1.06 아래로는 숨김
    jets.forEach((m, idx) => {
      const jt = jet474(t, Math.floor(idx / 8), idx % 8);
      m.position.set(jt.x, jt.y, 0);
      m.scale.setScalar(1 + 2.5 * jt.tau);
      m.visible = jt.visible;
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 2.1, 4.5], target: [0, 1.26, 0.27] },
    notes: () => [
      { label: '공의 각', value: ((((theta / DEG) % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '도는 쪽', value: '반시계(빨간 화살표)' },
      { label: '증기가 뿜는 쪽', value: '팔 끝이 굽은 쪽 — 도는 쪽과 반대' },
      {
        label: '메모',
        value: '솥의 물이 끓어 생긴 증기가 관 둘을 타고 공 속으로 들어간 뒤 굽은 팔 넷의 끝으로 뿜어 나온다. 관 둘의 꺾인 끝은 공이 도는 축이기도 하다'
      },
      { label: '메모', value: '증기가 한쪽으로 뿜어 나가면 그 반작용으로 팔은 반대쪽으로 밀린다 — 438번 바커의 물방앗간, 회전 스프링클러와 같은 원리다' },
      { label: '메모', value: '알렉산드리아의 헤론이 쓴 기록에 나오며 최초의 증기 기관으로 여겨진다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
