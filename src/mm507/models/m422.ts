// 422 진동 피스톤 기관 — 부채꼴 실린더 A 속 판 피스톤 B 가 축 C 둘레로 흔들리고, 꼭대기 미끄럼 밸브 D 가 새 증기(흰 점)를 한쪽 끝 방에 넣고
// 반대쪽 방의 다 쓴 증기(회색 점)를 가운데 구멍으로 뺀다. 흔들이 팔·연결봉이 크랭크를 돌리고, 크랭크 축의 편심이 밸브를 민다(앞 덮개를 뗀 모습).
// 설계표 docs/mm507-sheets/422.md · 키트 kit/k422.ts. 크랭크 각 φ = 60°·t 하나만 시간표, 나머지는 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import {
  K422,
  PATHS,
  backCover422,
  base422,
  chamber422,
  connRod422,
  crankGroup422,
  crankStand422,
  cylinderA422,
  eccentricStrap422,
  exhaustPipe422,
  moveDots422,
  passages422,
  pistonArrow422,
  rockGroup422,
  rodFork422,
  setChamber422,
  state422,
  steamDots422,
  steamInlet422,
  valveChest422,
  valveD422,
  valveRod422,
  valveSeat422,
  type P3
} from '../kit/k422';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;

export default function buildM422(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 고정 부품 ──
  g.add(base422(), cylinderA422(), valveSeat422(), backCover422(), passages422(), valveChest422(), steamInlet422(), exhaustPipe422(), crankStand422());

  // ── 움직이는 부품 ──
  const rock = rockGroup422();
  const crank = crankGroup422();
  const conn = connRod422();
  const strap = eccentricStrap422();
  const fork = rodFork422();
  const valve = valveD422();
  const vRod = valveRod422();
  const chL = chamber422('chamberL');
  const chR = chamber422('chamberR');
  const arrow = pistonArrow422();
  g.add(rock.group, crank, conn, strap, fork, valve, vRod, chL, chR, arrow);

  const rot = rotArrow(0.3, true);
  rot.position.set(K422.F[0], K422.F[1], 0.08);
  g.add(rot);

  // ── 증기 점 다섯 길 ──
  const inD = steamDots422('inPath', true);
  const admLD = steamDots422('admL', true);
  const admRD = steamDots422('admR', true);
  const exLD = steamDots422('exL', false);
  const exRD = steamDots422('exR', false);
  g.add(inD.group, admLD.group, admRD.group, exLD.group, exRD.group);

  // ── 이름표 10 ──
  g.add(
    leaderTo(tag('A 실린더', v(-1.4, 1.6, 0.4)), 'cylinderA'),
    leaderTo(tag('B 피스톤', v(-0.85, 0.75, 0.4)), 'pistonB'),
    leaderTo(tag('C 흔들이 축', v(-1.25, 0.35, 0.4)), 'rockShaft'),
    leaderTo(tag('D 미끄럼 밸브', v(-1.1, 3.1, 0.4)), 'valveD'),
    leaderTo(tag('크랭크', v(2.05, 3.15, 0.4)), 'crankDisk'),
    leaderTo(tag('연결봉', v(2.1, 1.6, 0.4)), 'connRod'),
    leaderTo(tag('흔들이 팔', v(1.95, 0.45, 0.4)), 'rockArm'),
    leaderTo(tag('편심', v(1.0, 2.05, 0.4)), 'eccentricStrap'),
    leaderTo(tag('증기 들어옴', v(0.6, 3.45, 0.4)), 'steamInlet'),
    leaderTo(tag('배기', v(-1.7, 2.7, 0.4)), 'exhaustPipe')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let st = state422(0);
  const shift = (p: P3[], idx: number[], dx: number): P3[] => p.map((q, i) => (idx.includes(i) ? ([q[0] + dx, q[1], q[2]] as P3) : q));
  const apply = (): void => {
    st = state422(tm);
    const { phi, psi, dpsi, A, P, E, xr, xv } = st;
    crank.rotation.z = phi;
    rock.group.rotation.z = psi;
    // 연결봉: 팔 끝 A → 크랭크 핀 P
    conn.position.set(A[0], A[1], 0);
    conn.rotation.z = Math.atan2(P[1] - A[1], P[0] - A[0]);
    // 편심 띠·막대: E → 갈래 핀
    strap.position.set(E[0], E[1], 0);
    strap.rotation.z = Math.atan2(K422.YV - E[1], xr - E[0]);
    fork.position.x = xr;
    valve.position.set(xv, K422.YSEAT + 0.002, 0);
    vRod.position.x = xv;
    // 증기 방 색판: 새 증기 쪽은 흰색, 배기 쪽은 남색(|x_v| < 0.002 이면 둘 다 배기)
    const psiDeg = psi * DEG;
    const leftSteam = xv > 0.002;
    const rightSteam = xv < -0.002;
    setChamber422(chL, 90 + psiDeg + 1.5, 117.4, leftSteam);
    setChamber422(chR, 62.6, 90 + psiDeg - 1.5, rightSteam);
    // 피스톤 방향 화살표: B 에 수직, ψ′ > 2°/s 이면 반시계(왼쪽) 쪽
    const a = 90 + psiDeg;
    arrow.visible = Math.abs(dpsi) > 2;
    const ar = (a * Math.PI) / 180;
    arrow.position.set(K422.C[0] + 1.1 * Math.cos(ar), K422.C[1] + 1.1 * Math.sin(ar), 0.15);
    arrow.rotation.z = ar + (dpsi > 0 ? Math.PI / 2 : -Math.PI / 2);
    // 증기 점(밸브 가장자리·오목을 따라가는 점은 x_v 만큼 함께)
    const s = Math.abs(xv) / K422.E;
    moveDots422(inD.dots, PATHS.inPath, tm, s);
    moveDots422(admLD.dots, shift(PATHS.admL, [0], xv), tm, xv > 0 ? s : 0);
    moveDots422(admRD.dots, shift(PATHS.admR, [0], xv), tm, xv < 0 ? s : 0);
    moveDots422(exLD.dots, shift(PATHS.exL, [8], xv), tm, xv < 0 ? s : 0);
    moveDots422(exRD.dots, shift(PATHS.exR, [8], xv), tm, xv > 0 ? s : 0);
  };
  apply();

  return {
    group: g,
    notes: () => {
      const { phi, psi, xv } = st;
      const ph = (((phi * DEG) % 360) + 360) % 360;
      return [
        { label: '크랭크 각', value: ph.toFixed(0) + '°' },
        { label: '피스톤 B 각', value: (psi * DEG).toFixed(1) + '°' },
        { label: '밸브 D', value: xv.toFixed(3) },
        { label: '왼쪽 방', value: xv > 0.002 ? '새 증기 들어감 ' + xv.toFixed(3) : xv < -0.002 ? '배기 ' + (-xv).toFixed(3) : '닫힘' },
        { label: '오른쪽 방', value: xv < -0.002 ? '새 증기 들어감 ' + (-xv).toFixed(3) : xv > 0.002 ? '배기 ' + xv.toFixed(3) : '닫힘' },
        { label: '원리', value: '부채꼴 실린더 속 판 피스톤 B 가 새 증기 든 방이 커지는 쪽으로 축 C 둘레를 흔들리고, 흔들이 팔·연결봉이 크랭크를 돌린다' },
        { label: '메모', value: '흔들이 팔·크랭크·편심·기둥은 판화에 없어 보충했다. 앞 덮개를 떼어 낸 모습이다' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.35, 1.7, 6.3], target: [0.35, 1.65, 0] }
  };
}
