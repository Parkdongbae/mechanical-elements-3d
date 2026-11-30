// 395 사방 콕 — 둥근 마개의 활 모양 통로 둘이 증기를 위 관 → 실린더 한쪽 끝으로 넣고 반대쪽 끝에서 배기 관으로 뺀다.
// 설계표 docs/mm507-sheets/395.md. 크랭크 각 θ = π·t 하나만 입력, 마개 ψ = θ/2 − 45°(벨트 2:1), 나머지는 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Belt, displayStand, leaderTo, openBeltPath, planar, pulley, rotArrow, shaftZ, tag } from '../kit';
import {
  K395,
  cockBody395,
  cockBracket395,
  conRod395,
  crosshead395,
  cylinder395,
  flywheel395,
  guide395,
  pipe395,
  piston395,
  pistonRod395,
  plug395,
  setGlow395,
  setSteam395,
  state395,
  steamDots395,
  steamVolumes395
} from '../kit/k395';
import { paint } from '../../models/materials';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const pathV = (pts: [number, number, number][]): THREE.Vector3[] => pts.map((p) => v(p[0], p[1], p[2]));
const DEG = Math.PI / 180;

export default function buildM395(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // 콕: 몸통 + 투명 덮개 + 받침 팔 + 마개(놋쇠) + 마개 축·풀리
  g.add(cockBody395(), cockBracket395());
  const plugGroup = plug395();
  g.add(plugGroup);
  const plugA = plugGroup.getObjectByName('passageGlowA') as THREE.Mesh;
  const plugB = plugGroup.getObjectByName('passageGlowB') as THREE.Mesh;
  const plugShaft = shaftZ(K395.C[0], K395.C[1], -0.08, 0.035);
  plugShaft.name = 'plugShaft';
  (plugShaft.children[1] as THREE.Mesh).scale.z = 0.9; // 베어링 보스를 짧게(풀리 면과 같은 자리 겹침 방지)
  const plugPulley = pulley(0.24, { flat: true, width: 0.04, spokes: 4 });
  plugPulley.name = 'plugPulley';
  plugPulley.position.set(K395.C[0], K395.C[1], -0.22);
  g.add(plugShaft, plugPulley);

  // 관 넷
  g.add(
    pipe395(K395.PIPE_SUP, 'supplyPipe', 'end'),
    pipe395(K395.PIPE_EXH, 'exhaustPipe', 'end'),
    pipe395(K395.PIPE_L, 'pipeL'),
    pipe395(K395.PIPE_R, 'pipeR')
  );

  // 실린더·피스톤·증기
  g.add(cylinder395());
  const steam = steamVolumes395();
  const piston = piston395();
  const rod = pistonRod395();
  const { head, pin: crossPin } = crosshead395();
  g.add(steam.left, steam.right, piston, rod, head, crossPin, guide395());
  const conRod = conRod395();
  g.add(conRod);

  // 크랭크: 플라이휠 + 크랭크 축 + 크랭크 풀리
  const flywheelGroup = flywheel395();
  const crankShaft = shaftZ(K395.CRANK[0], K395.CRANK[1], 0.06, 0.04);
  crankShaft.name = 'crankShaft';
  (crankShaft.children[1] as THREE.Mesh).scale.z = 0.9;
  const crankPulley = pulley(0.12, { flat: true, width: 0.04, spokes: 0 });
  crankPulley.name = 'crankPulley';
  crankPulley.position.set(K395.CRANK[0], K395.CRANK[1], -0.22);
  g.add(flywheelGroup, crankShaft, crankPulley);

  // 벨트(열린 평벨트, 밝은 주황)
  const belt = new Belt(planar(openBeltPath(K395.C, 0.246, K395.CRANK, 0.126), -0.22), { style: 'flat', width: 0.04, thickness: 0.012 });
  belt.group.name = 'belt';
  (belt.group.children[0] as THREE.Mesh).material = paint(0xf08c1e, { roughness: 0.55 });
  g.add(belt.group);

  // 증기 점
  const dotsSupply = steamDots395(pathV([[-0.35, 3.15, 0], [-0.35, 2.72, 0]]), 4, 0xffffff, 'dotsSupply');
  const pathL = pathV([[-0.87, 2.2, 0], [-1.3, 2.2, 0], [-1.3, 0.85, 0], [-0.8, 0.85, 0]]);
  const dotsLin = steamDots395(pathL, 19, 0xffffff, 'dotsLin');
  const dotsLout = steamDots395(pathL, 19, 0x8a8a8a, 'dotsLout');
  const pathR = pathV([[0.17, 2.2, 0], [0.3, 2.2, 0], [0.3, 1.4, 0], [0.07, 1.4, 0], [0.07, 1.07, 0]]);
  const dotsRin = steamDots395(pathR, 12, 0xffffff, 'dotsRin');
  const dotsRout = steamDots395(pathR, 12, 0x8a8a8a, 'dotsRout');
  const dotsExhaust = steamDots395(pathV([[-0.35, 1.68, 0], [-0.35, 1.45, 0], [-0.35, 1.45, 0.45]]), 6, 0x8a8a8a, 'dotsExhaust');
  g.add(dotsSupply.group, dotsLin.group, dotsLout.group, dotsRin.group, dotsRout.group, dotsExhaust.group);

  // 플라이휠 회전 화살표(시계)
  const arrow = rotArrow(0.5, false);
  arrow.position.set(K395.CRANK[0], K395.CRANK[1], 0.18);
  g.add(arrow);

  // 이름표 열
  g.add(
    leaderTo(tag('사방 콕 마개', v(-1.45, 2.85, 0.3)), 'plug'),
    leaderTo(tag('증기 들어옴', v(0.6, 3.15, 0.3)), 'supplyPipe'),
    leaderTo(tag('배기', v(0.55, 1.7, 0.3)), 'exhaustPipe'),
    leaderTo(tag('실린더', v(-1.2, 0.25, 0.3)), 'cylCovers'),
    leaderTo(tag('피스톤', v(-0.2, 0.25, 0.3)), 'piston'),
    leaderTo(tag('크랭크', v(1.7, 1.35, 0.3)), 'flywheel'),
    leaderTo(tag('벨트 2:1', v(1.1, 2.1, 0.3)), 'belt'),
    leaderTo(tag('왼쪽 관', v(-1.9, 1.55, 0.3)), 'pipeL'),
    leaderTo(tag('오른쪽 관', v(0.95, 2.6, 0.3)), 'pipeR'),
    leaderTo(tag('피스톤 막대', v(0.95, 0.35, 0.3)), 'pistonRod')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let st = state395(0);
  const apply = (): void => {
    st = state395(tm);
    const { theta, psi, f, k, k2, xs, xp, pin, rodAngle } = st;
    flywheelGroup.rotation.z = -theta;
    crankShaft.rotation.z = -theta;
    crankPulley.rotation.z = -theta;
    plugGroup.rotation.z = -psi;
    plugShaft.rotation.z = -psi;
    plugPulley.rotation.z = -psi;
    piston.position.x = xp;
    rod.position.x = xp;
    head.position.x = xs;
    crossPin.position.x = xs;
    conRod.position.set(xs, 0.85, 0);
    conRod.rotation.z = rodAngle;
    void pin;
    // 실린더 속 증기(피스톤 면에서 0.002 묻음)
    const x0 = -0.752;
    const x1 = 0.122;
    steam.left.position.x = x0;
    steam.left.scale.x = xp - 0.028 - x0;
    steam.right.position.x = xp + 0.028;
    steam.right.scale.x = x1 - (xp + 0.028);
    setSteam395(steam.left, k === 0, f);
    setSteam395(steam.right, k === 1, f);
    // 통로 빛: 증기를 나르는 통로(k2 = 0 이면 A)는 흰, 배기 통로는 회색
    setGlow395(plugA, k2 === 0, f);
    setGlow395(plugB, k2 === 1, f);
    // 증기 점
    const t = tm;
    const V = K395.DOT_V;
    dotsSupply.place(t, V, false, f);
    dotsLin.place(t, V, false, k === 0 ? f : 0);
    dotsLout.place(t, V, true, k === 1 ? f : 0);
    dotsRin.place(t, V, false, k === 1 ? f : 0);
    dotsRout.place(t, V, true, k === 0 ? f : 0);
    dotsExhaust.place(t, V, false, f);
    belt.setOffset(-0.126 * theta);
  };
  apply();

  const pistonDir = (): number => {
    const e = 1e-4;
    return state395(tm + e).xp - state395(tm - e).xp;
  };

  return {
    group: g,
    notes: () => {
      const dv = pistonDir();
      const dd = (st.delta / DEG).toFixed(0);
      return [
        { label: '마개', value: dd + '° (0° 에서 활짝 열림)' },
        {
          label: '지금 자리',
          value: st.f === 0 ? '구멍이 막힘(사점 가까이)' : st.k === 0 ? '위 그림: 증기 → 왼쪽, 오른쪽 → 배기' : '아래 그림: 증기 → 오른쪽, 왼쪽 → 배기'
        },
        { label: '열림', value: (100 * st.f).toFixed(0) + ' %' },
        { label: '피스톤', value: Math.abs(dv) < 1e-6 ? '멈춤(사점)' : dv > 0 ? '오른쪽으로 →' : '← 왼쪽으로' },
        { label: '메모', value: '흰 점은 들어가는 증기, 회색 점은 나가는 증기. 증기가 들어간 쪽이 피스톤을 반대쪽으로 민다' },
        { label: '메모', value: '마개를 4분의 1 바퀴 돌리면 증기 구멍과 배기 구멍이 바뀐다. 여기서는 크랭크와 벨트(2:1)로 마개가 늘 같은 방향으로 돌게 했다' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.25, 1.75, 6.4], target: [0.25, 1.75, 0] }
  };
}
