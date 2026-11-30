// 326 미끄럼 안내 평행 운동 — 크랭크가 돌면 연결 막대가 미끄럼쇠 A 를 밀고, A 는 대패질한 세로 홈 안에서 곧게만 오르내려
// 피스톤 막대·피스톤을 안내한다. 크랭크 각만 일정 회전, 미끄럼쇠 높이·막대 기울기는 닫힌 식.
// 설계표 docs/mm507-sheets/326.md · 키트 kit/k326.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { markPin } from '../kit/mm';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, rodProfile, stadiumShape, tubeProfile } from '../../models/parts/geom';
import {
  K326,
  conRod326,
  cylinder326,
  flywheel326,
  frame326,
  pedestal326,
  state326,
  zExt,
  zHex,
  zRod,
  zTube,
  type State326
} from '../kit/k326';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 핀·연결 막대가 놋는 깊이(연결 막대 가운데, 크랭크 팔 앞면 0.194 와 틈 0.006) */
const PIN_Z = K326.Z0 + 0.175;

/** 상자 x0..x1, y0..y1, z0..z1 */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

export default function buildM326(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);

  // ── 고정: 틀(위로 좁아지는 기둥꼴, 아래 아치가 실린더 자리, 세로 홈) + 축 받침 ──
  const frame = mesh(zExt(frame326(), -0.05, 0.15, 0.008), frameMat);
  frame.name = 'frame';
  g.add(frame);
  const pedestal = mesh(zExt(pedestal326(), -0.05, 0.15, 0.008), frameMat);
  pedestal.name = 'pedestal';
  g.add(pedestal);

  // ── 고정: 대패질한 홈 면 둘(틀 홈 벽 ±0.115 에 붙고, 앞뒷면보다 0.002 안쪽) ──
  g.add(box(-0.115, -0.1, 0.95, 1.7, -0.048, 0.148, steel(), 'guideL'));
  g.add(box(0.1, 0.115, 0.95, 1.7, -0.048, 0.148, steel(), 'guideR'));

  // ── 크랭크 축 묶음(축 받침 구멍 0.052 에 꿴 축 + 크랭크 팔 + 핀 + 뒤의 플라이휠) ──
  const crank = new THREE.Group();
  crank.name = 'crankShaft';
  crank.position.set(K326.C[0], K326.C[1], 0);
  const axle = mesh(zRod(0.05, -0.22, 0.194, 0.01, 0.01, 40), steel());
  axle.name = 'crankAxle';
  // 크랭크 팔: 스타디움(반폭 0.12) — 끝 원(0.075·0.06)이 안에 들어 합친 윤곽과 같다
  const arm = mesh(zExt(stadiumShape(0, 0, K326.CRANK_R, 0, 0.12), 0.154, 0.194, 0.003), steel());
  arm.name = 'crankArm';
  const cPin = new THREE.Group();
  cPin.name = 'crankPin';
  cPin.position.set(K326.CRANK_R, 0, PIN_Z);
  cPin.add(mesh(zRod(0.035, -0.031, 0.025, 0.004, 0.004, 24), steel()), mesh(zHex(0.07, 0.025, 0.05, 0.035), steel()));
  markPin(cPin, [0, 0, 0]);
  crank.add(axle, arm, cPin, flywheel326());
  g.add(crank);

  // ── 미끄럼쇠 A(황동, 한 메시): 몸 ±0.098(홈 면 ±0.100 과 틈 0.002) + 앞·뒤 날개(틀 면을 감쌈) ──
  const slideA = mesh(
    merge([
      new THREE.BoxGeometry(0.196, 0.18, 0.204).translate(0, 0, 0.05),
      new THREE.BoxGeometry(0.3, 0.18, 0.028).translate(0, 0, 0.166),
      new THREE.BoxGeometry(0.3, 0.18, 0.028).translate(0, 0, -0.066)
    ]),
    brass()
  );
  slideA.name = 'slideA';
  g.add(slideA);

  // ── 십자머리 핀(원점 = 핀 축·연결 막대 가운데 깊이; 받침 고리 뒷면이 미끄럼쇠 앞 날개에 닿음) ──
  const xPin = new THREE.Group();
  xPin.name = 'crossPin';
  xPin.position.set(0, 0, PIN_Z);
  xPin.add(
    mesh(zRod(0.035, -0.045, 0.025, 0.004, 0.004, 24), steel()),
    mesh(zTube(0.035, 0.06, -0.045, -0.025, 0, 40), steel()),
    mesh(zHex(0.07, 0.025, 0.05, 0.035), steel())
  );
  markPin(xPin, [0, 0, 0]);
  g.add(xPin);

  // ── 연결 막대(원점 = 십자머리 핀, 윗눈이 크랭크 핀에 걸림) ──
  const conRod = mesh(zExt(conRod326(K326.ROD_L), -0.025, 0.025, 0.002, 32), steel());
  conRod.name = 'conRod';
  g.add(conRod);

  // ── 피스톤 막대·피스톤(고리 띠 2는 어두운 쇠) ──
  const pistonRod = mesh(lathe(rodProfile(0.035, 0, 0.68, 0.006, 0.006), 32), steel());
  pistonRod.name = 'pistonRod';
  g.add(pistonRod);
  const piston = new THREE.Group();
  piston.name = 'piston';
  piston.add(mesh(lathe(rodProfile(0.198, 0, 0.06, 0.006, 0.006), 64), brass()));
  for (const y of [0.036, 0.048]) piston.add(mesh(lathe(tubeProfile(0.196, 0.1985, y, y + 0.006, 0), 64), darkSteel()));
  g.add(piston);

  // ── 실린더(고정, 반투명 벽이라 피스톤이 보임) ──
  g.add(cylinder326());

  // ── 회전 화살표 ──
  const arr = rotArrow(0.18, true);
  arr.position.set(-0.45, 2.62, 0.28);
  g.add(arr);

  // ── 이름표 일곱(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('플라이휠', v(-1.5, 3.05, 0.35)), 'flywheel'),
    leaderTo(tag('미끄럼쇠 A', v(-1.25, 1.25, 0.35)), 'slideA'),
    leaderTo(tag('세로 홈', v(-1.4, 1.72, 0.35)), 'guideL'),
    leaderTo(tag('실린더', v(-1.15, 0.55, 0.35)), 'cylinder'),
    leaderTo(tag('크랭크', v(1.4, 2.85, 0.35)), 'crankArm'),
    leaderTo(tag('연결 막대', v(1.45, 2.05, 0.35)), 'conRod'),
    leaderTo(tag('피스톤 막대', v(1.35, 1.0, 0.35)), 'pistonRod')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State326 = state326(0);
  const apply = (): void => {
    st = state326(t);
    crank.rotation.z = st.theta;
    slideA.position.set(0, st.Sy, 0);
    xPin.position.set(0, st.Sy, PIN_Z);
    conRod.position.set(0, st.Sy, PIN_Z);
    conRod.rotation.z = -st.beta;
    pistonRod.position.set(0, st.pistonTop, K326.Z0);
    piston.position.set(0, st.pistonTop - 0.06, K326.Z0);
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.72, 5.4], target: [0, 1.72, 0] },
    notes: () => {
      const deg = (((st.theta * 180) / Math.PI) % 360 + 360) % 360;
      return [
        { label: '크랭크 각', value: deg.toFixed(0) + '°' },
        { label: '미끄럼쇠 높이', value: st.Sy.toFixed(3) },
        { label: '연결 막대 기울기', value: ((st.beta * 180) / Math.PI).toFixed(1) + '°' },
        { label: '홈 면과 미끄럼쇠 틈', value: '0.002 (일정)' },
        { label: '원리', value: '연결 막대가 기울어 옆으로 미는 힘을 대패질한 홈 면이 받아, 미끄럼쇠와 피스톤 막대는 곧게만 오르내린다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
