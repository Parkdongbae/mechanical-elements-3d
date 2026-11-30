// 387 조수에 맞는 부두 계단 — 부두 기둥과 물에 떠서 오르내리는 배 위 기둥 사이에 옆 널(아래)·난간 막대(위)가 핀으로 걸린 큰 평행사변형.
// 발판은 오른쪽 가장자리가 옆 널 핀 P_k, 왼쪽 가장자리가 난간에서 매달린 막대에 꽂혀 늘 같은 삼각형 → 계단이 기울어도 발판 일곱은 수평.
// 설계표 docs/mm507-sheets/387.md 그대로.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K387, bar387, boat387, state387 } from '../kit/k387';
import { zExt, zRod } from '../kit/k336';
import { ghost, paint, steel, wood } from '../../models/materials';
import { merge, mesh, stadiumShape } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 상자 — 두 꼭짓점 (x0,y0,z0)~(x1,y1,z1), 전체 좌표로 박힌 지오메트리 */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** z 축 핀(강철, 반지름 0.012) — 깊이 z0~z1 */
function pinZ(z0: number, z1: number): THREE.BufferGeometry {
  return zRod(0.012, z0, z1, 0, 0, 16);
}

export default function buildM387(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 부두 돌 + 부두 기둥(꼭대기 공, 고정) ──
  const pierBlock = mesh(box(1.26, 1.95, 0.18, 1.72, -0.24, 0.30), paint(0x9a8f80));
  pierBlock.name = 'pierBlock';
  const pierPost = mesh(
    merge([box(1.14, 1.265, 0.18, 2.47, -0.17, 0.17), new THREE.SphereGeometry(0.07, 24, 16).translate(1.20, 2.54, 0)]),
    wood(0x7a5a3a)
  );
  pierPost.name = 'pierPost';
  g.add(pierBlock, pierPost);

  // ── 부두 난간(고정 장식): 둘째 기둥 + 공 + 가로대 둘 + X 버팀 둘 ──
  const railing = mesh(
    merge([
      box(1.80, 1.90, 1.72, 2.40, -0.04, 0.04),
      new THREE.SphereGeometry(0.06, 24, 16).translate(1.85, 2.46, 0),
      box(1.265, 1.90, 2.34, 2.40, -0.03, 0.03),
      box(1.265, 1.90, 1.78, 1.82, -0.03, 0.03),
      zExt(stadiumShape(1.265, 1.82, 1.80, 2.34, 0.02), -0.02, 0.02),
      zExt(stadiumShape(1.265, 2.34, 1.80, 1.82, 0.02), -0.02, 0.02)
    ]),
    wood(0x7a5a3a)
  );
  railing.name = 'pierRailing';
  g.add(railing);

  // ── 물높이 눈금(부두 기둥 앞면에 0.002 묻힘) + 밀물·썰물 빨간 표시 ──
  const gauge = new THREE.Group();
  gauge.name = 'tideGauge';
  gauge.add(mesh(box(1.15, 1.25, 0.20, 1.70, 0.168, 0.178), paint(0xf0f0e8)));
  for (let i = 0; i < 14; i++) {
    const y = 0.30 + 0.10 * i;
    gauge.add(mesh(box(1.17, 1.23, y - 0.003, y + 0.003, 0.178, 0.182), paint(0x222222)));
  }
  const yHigh = K387.W_MID + K387.W_AMP; // 밀물 1.424
  const yLow = K387.W_MID - K387.W_AMP; // 썰물 0.450
  for (const y of [yHigh, yLow]) gauge.add(mesh(box(1.15, 1.25, y - 0.006, y + 0.006, 0.178, 0.182), paint(0xc8553d)));
  g.add(gauge);

  // ── 물: 받침 위 고정, 윗면만 w(t) 로 오르내림. 유체라 배·기둥·눈금과 겹치는 게 정상이라
  //    두께 없는 면 5장(앞·뒤·왼·오른·윗면)으로 같은 범위를 그린다 — 판화·검산상 물 상자와 같은 모습 ──
  const waterM = (): THREE.MeshStandardMaterial => {
    const m = ghost(0x3a7bd5, 0.35);
    m.side = THREE.DoubleSide;
    return m;
  };
  const water = new THREE.Group();
  water.name = 'water';
  const WX0 = -1.95;
  const WX1 = 1.255;
  const WZ0 = -0.24;
  const WZ1 = 0.28;
  const waterTop = mesh(new THREE.PlaneGeometry(WX1 - WX0, WZ1 - WZ0).rotateX(-Math.PI / 2).translate((WX0 + WX1) / 2, 0, (WZ0 + WZ1) / 2), waterM());
  waterTop.name = 'waterTop';
  const waterFront = mesh(new THREE.PlaneGeometry(WX1 - WX0, 1).translate((WX0 + WX1) / 2, 0, WZ1), waterM());
  const waterBack = mesh(new THREE.PlaneGeometry(WX1 - WX0, 1).translate((WX0 + WX1) / 2, 0, WZ0), waterM());
  const waterLeft = mesh(new THREE.PlaneGeometry(WZ1 - WZ0, 1).rotateY(Math.PI / 2).translate(WX0, 0, (WZ0 + WZ1) / 2), waterM());
  const waterRight = mesh(new THREE.PlaneGeometry(WZ1 - WZ0, 1).rotateY(Math.PI / 2).translate(WX1, 0, (WZ0 + WZ1) / 2), waterM());
  water.add(waterTop, waterFront, waterBack, waterLeft, waterRight);
  g.add(water);

  // ── 배(물에 떠서 함께 오르내림) ──
  const boat = boat387();
  g.add(boat);

  // ── 바깥 기둥(배 갑판에 0.002 묻힘, 배와 함께) ──
  const floatPost = new THREE.Group();
  floatPost.name = 'floatPost';
  floatPost.add(mesh(merge([box(-0.05, 0.05, 0.118, 1.04, -0.17, 0.17), new THREE.SphereGeometry(0.07, 24, 16).translate(0, 1.11, 0)]), wood(0x7a5a3a)));
  g.add(floatPost);

  // ── 옆 널(아래)·난간 막대(위) — 앞은 반투명(발판이 보이게). 그룹 원점 = 핀 B / B + V ──
  const strings = new THREE.Group();
  const stringFront = mesh(bar387(K387.LB, 0.05, 0.235), ghost(0xb08850, 0.55));
  stringFront.name = 'stringFront';
  const stringBack = mesh(bar387(K387.LB, 0.05, -0.175), wood(0xb08850));
  stringBack.name = 'stringBack';
  strings.add(stringFront, stringBack);
  g.add(strings);

  const rails = new THREE.Group();
  const railFront = mesh(bar387(K387.LB, 0.035, 0.235), ghost(0xb08850, 0.55));
  railFront.name = 'railFront';
  const railBack = mesh(bar387(K387.LB, 0.035, -0.175), wood(0xb08850));
  railBack.name = 'railBack';
  rails.add(railFront, railBack);
  g.add(rails);

  // ── 핀: A·A+V 는 고정, B·B+V 는 옆 널·난간 그룹에 태워 함께 움직인다 ──
  const pinA = mesh(pinZ(-0.235, 0.235), steel());
  pinA.name = 'pinA';
  pinA.position.set(K387.A[0], K387.A[1], 0);
  const pinAV = mesh(pinZ(-0.235, 0.235), steel());
  pinAV.name = 'pinAV';
  pinAV.position.set(K387.A[0], K387.A[1] + K387.V[1], 0);
  const pinB = mesh(pinZ(-0.235, 0.235), steel());
  pinB.name = 'pinB';
  const pinBV = mesh(pinZ(-0.235, 0.235), steel());
  pinBV.name = 'pinBV';
  strings.add(pinB);
  rails.add(pinBV);
  g.add(pinA, pinAV);

  // ── 발판 7(늘 수평 + 빨간 띠) + 매단 막대 14 + 발판·매단 핀. 그룹 원점 = 발판 핀 P_k ──
  const steps: THREE.Group[] = [];
  const smallPin = (z0: number, z1: number, x: number, y: number): THREE.Mesh => {
    const p = mesh(pinZ(z0, z1), steel());
    p.position.set(x, y, 0);
    return p;
  };
  const rodGeo = new THREE.BoxGeometry(0.6174, 0.025, 0.025); // 0.5924 + 0.025
  for (let k = 1; k <= 7; k++) {
    const s = new THREE.Group();
    s.name = `step${k}`;
    const deck = mesh(new THREE.BoxGeometry(K387.STEP_D, 0.04, 0.28), paint(0xf2b619));
    deck.position.x = -K387.STEP_D / 2; // 발판 x [P_k − 0.22, P_k]
    s.add(deck);
    const strip = mesh(new THREE.BoxGeometry(K387.STEP_D, 0.004, 0.006), paint(0xc8553d));
    strip.position.set(-K387.STEP_D / 2, 0.022, 0.133); // 윗면 앞 가장자리 — 수평 보조 표시
    s.add(strip);
    // 핀: P_k(앞 0.10~0.235, 뒤 거울) · H_k(앞 0.145~0.235, 뒤 거울) · Q_k(앞 0.10~0.170, 뒤 거울)
    s.add(
      smallPin(0.10, 0.235, 0, 0),
      smallPin(-0.235, -0.10, 0, 0),
      smallPin(0.145, 0.235, 0, K387.V[1]),
      smallPin(-0.235, -0.145, 0, K387.V[1]),
      smallPin(0.10, 0.17, -K387.STEP_D, 0),
      smallPin(-0.17, -0.10, -K387.STEP_D, 0)
    );
    // 매단 막대: 가운데 = P_k + (−0.11, 0.275), 각은 늘 68.199°
    const rodF = mesh(rodGeo, steel());
    rodF.name = `rodFront${k}`;
    rodF.position.set(-0.11, 0.275, 0.1575);
    rodF.rotation.z = K387.ROD_ANG;
    const rodB = mesh(rodGeo, steel());
    rodB.name = `rodBack${k}`;
    rodB.position.set(-0.11, 0.275, -0.1575);
    rodB.rotation.z = K387.ROD_ANG;
    s.add(rodF, rodB);
    g.add(s);
    steps.push(s);
  }

  // ── 이름표 9(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('부두 기둥', v(1.40, 3.05, 0.3)), 'pierPost'),
    leaderTo(tag('옆 널(스트링 피스)', v(-0.55, 0.70, 0.3)), 'stringFront'),
    leaderTo(tag('난간 막대', v(0.10, 3.05, 0.3)), 'railFront'),
    leaderTo(tag('발판', v(0.55, 1.05, 0.3)), 'step5'),
    leaderTo(tag('매단 막대', v(1.75, 2.25, 0.3)), 'rodFront7'),
    leaderTo(tag('배', v(-1.95, 1.00, 0.3)), 'boat'),
    leaderTo(tag('물', v(0.15, 0.30, 0.35)), 'water'),
    leaderTo(tag('물높이 눈금', v(1.75, 0.55, 0.35)), 'tideGauge'),
    leaderTo(tag('바깥 기둥', v(-1.75, 3.05, 0.3)), 'floatPost')
  );

  // ── 자세: 물높이 w(t) 하나의 닫힌 식으로 매번 다시 계산 ──
  const apply = (): void => {
    const st = state387(t);
    waterTop.position.y = st.w;
    for (const p of [waterFront, waterBack, waterLeft, waterRight]) {
      p.scale.y = st.w - 0.18;
      p.position.y = (st.w + 0.18) / 2;
    }
    boat.position.set(st.B[0], st.w, 0);
    floatPost.position.set(st.B[0], st.w, 0);
    strings.position.set(st.B[0], st.B[1], 0);
    strings.rotation.z = st.beta;
    rails.position.set(st.B[0], st.B[1] + K387.V[1], 0);
    rails.rotation.z = st.beta;
    st.P.forEach((p, i) => {
      steps[i]!.position.set(p[0], p[1], 0);
    });
  };
  apply();

  const deg = (r: number): string => ((r * 180) / Math.PI).toFixed(1) + '°';

  return {
    group: g,
    view: { pos: [0, 3.0, 7.6], target: [0, 1.5, 0] },
    notes: () => {
      const st = state387(t);
      const tc = ((t % K387.T) + K387.T) % K387.T;
      return [
        { label: '물높이', value: st.w.toFixed(3) },
        { label: '계단 기울기', value: deg(st.beta) },
        { label: '발판 기울기', value: '0.0°(늘 수평)' },
        { label: '조수', value: tc < 5 ? '썰물(물이 빠짐)' : '밀물(물이 참)' },
        { label: '메모', value: '옆 널과 난간 막대가 두 기둥 사이에 평행사변형을 이루고, 발판·매단 막대·세로 간격이 늘 같은 삼각형이라 계단이 기울어도 발판은 수평이다' },
        { label: '메모', value: '배가 물에 떠 바깥 기둥을 올리고 내린다. 옆 널 길이가 그대로라 썰물 때 배가 부두 쪽으로 조금 다가온다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
