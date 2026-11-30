// 418 뷰캐넌·라이터의 미끄럼 밸브 — 밸브 A 가 자리 위에서 좌우로 미끄러지며 두 포트를 번갈아 열고, 새 증기(흰 점)가 열린 포트로 들어가
// 피스톤을 밀며 반대쪽 끝의 다 쓴 증기(회색 점)는 밸브 밑 오목을 지나 배기로 나간다. 밸브를 매단 막대 B 는 위 핀이 세로 홈에, 롤러 C 가 매단 호 D 에 얹힌다.
// 설계표 docs/mm507-sheets/418.md · 키트 kit/k418.ts. 크랭크 각 θ = (π/2)·t 하나만 시간표, 나머지는 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import {
  K418,
  PATHS,
  adjustScrew418,
  arcFrame418,
  chambers418,
  cylFeet418,
  cylinder418,
  exhaustPipe418,
  moveDots418,
  passages418,
  piston418,
  pistonArrow418,
  pistonRod418,
  rodB418,
  roller418,
  seatBlock418,
  setChamber418,
  state418,
  steamChest418,
  steamDots418,
  steamInlet418,
  topPin418,
  valve418,
  valveStem418,
  type P3
} from '../kit/k418';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;

export default function buildM418(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 고정 껍데기(뒤 반쪽 단면) ──
  g.add(cylinder418(), cylFeet418(), seatBlock418(), passages418(), steamChest418(), adjustScrew418(), exhaustPipe418(), steamInlet418(), arcFrame418());

  // ── 움직이는 부품 ──
  const valveG = valve418();
  const stem = valveStem418();
  const rod = rodB418();
  const topPin = topPin418();
  const roller = roller418();
  const piston = piston418();
  const pRod = pistonRod418();
  const ch = chambers418();
  const arrow = pistonArrow418();
  g.add(valveG, stem, rod, topPin, roller, piston, pRod, ch.left, ch.right, arrow);

  // ── 증기 점 다섯 길 ──
  const inD = steamDots418('inPath', true);
  const admLD = steamDots418('admL', true);
  const admRD = steamDots418('admR', true);
  const exLD = steamDots418('exL', false);
  const exRD = steamDots418('exR', false);
  g.add(inD.group, admLD.group, admRD.group, exLD.group, exRD.group);

  // ── 이름표 10 ──
  g.add(
    leaderTo(tag('A 밸브', v(-1.25, 1.45, 0.3)), 'valve'),
    leaderTo(tag('B 막대', v(1.3, 2.55, 0.3)), 'rodB'),
    leaderTo(tag('C 롤러', v(-1.05, 2.3, 0.3)), 'rollerC'),
    leaderTo(tag('D 매단 호', v(1.25, 1.8, 0.3)), 'arcPlateBack'),
    leaderTo(tag('밸브 자리', v(1.45, 1.05, 0.3)), 'seatBlock'),
    leaderTo(tag('피스톤', v(-1.55, 0.7, 0.3)), 'piston'),
    leaderTo(tag('증기 들어옴', v(1.35, 3.05, 0.3)), 'steamInlet'),
    leaderTo(tag('배기', v(-1.62, 2.75, 0.3)), 'exhaustPipe'),
    leaderTo(tag('증기 상자', v(-0.45, 3.08, 0.3)), 'steamChest'),
    leaderTo(tag('밸브 막대', v(1.6, 1.45, 0.3)), 'valveStem')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let st = state418(0);
  const shift = (p: P3[], idx: number[], dx: number): P3[] => p.map((q, i) => (idx.includes(i) ? ([q[0] + dx, q[1], q[2]] as P3) : q));
  const apply = (): void => {
    st = state418(tm);
    const { xv, xp, vp, yt, C, openL, openR, steamLeft } = st;
    valveG.position.set(xv, 1.202, 0);
    stem.position.x = xv;
    rod.position.set(0, yt, 0);
    rod.rotation.z = Math.atan2(xv, yt - K418.YQ);
    topPin.position.set(0, yt, 0);
    roller.position.set(C[0], C[1], 0);
    piston.position.x = xp;
    pRod.position.x = xp;
    // 증기 방: 길이·위치를 피스톤 면에서 0.003 묻어 매 프레임
    ch.left.position.x = -1.003;
    ch.left.scale.x = xp + 0.926;
    ch.right.position.x = xp + 0.077;
    ch.right.scale.x = 0.926 - xp;
    setChamber418(ch.left, steamLeft > 0);
    setChamber418(ch.right, steamLeft < 0);
    // 방향 화살표
    arrow.visible = Math.abs(vp) >= 0.05;
    arrow.position.set(xp, K418.YCYL, 0.36);
    arrow.rotation.y = vp >= 0 ? 0 : Math.PI;
    // 증기 점(밸브 가장자리·오목을 따라가는 점은 x_v 만큼 함께)
    const s = Math.abs(xv) / K418.E;
    moveDots418(inD.dots, PATHS.inPath, tm, s);
    moveDots418(admLD.dots, shift(PATHS.admL, [0], xv), tm, openL / K418.E);
    moveDots418(admRD.dots, shift(PATHS.admR, [0], xv), tm, openR / K418.E);
    moveDots418(exRD.dots, shift(PATHS.exR, [5], xv), tm, openL / K418.E);
    moveDots418(exLD.dots, shift(PATHS.exL, [5], xv), tm, openR / K418.E);
  };
  apply();

  return {
    group: g,
    notes: () => {
      const { xv, vp, theta } = st;
      const th = (((theta * DEG) % 360) + 360) % 360;
      return [
        { label: '크랭크 각', value: th.toFixed(0) + '°' },
        { label: '밸브 위치', value: xv.toFixed(3) },
        { label: '왼쪽 포트', value: xv > 0.001 ? '새 증기 들어감 ' + xv.toFixed(3) : xv < -0.001 ? '배기 ' + (-xv).toFixed(3) : '닫힘' },
        { label: '오른쪽 포트', value: xv > 0.001 ? '배기 ' + xv.toFixed(3) : xv < -0.001 ? '새 증기 들어감 ' + (-xv).toFixed(3) : '닫힘' },
        { label: '피스톤', value: vp > 0.05 ? '오른쪽으로 →' : vp < -0.05 ? '← 왼쪽으로' : '끝에서 멈춤(방향 바뀜)' },
        { label: '메모', value: '흰 점은 상자에서 열린 포트로 들어가는 새 증기, 회색 점은 다른 쪽 실린더 끝에서 밸브 밑 오목을 지나 배기로 나가는 증기다. 새 증기가 들어간 쪽에서 피스톤을 민다' },
        { label: '메모', value: '밸브를 매단 막대 B 의 롤러 C 가 매단 호 D 에 얹혀, 증기가 밸브를 누르는 힘을 호(뚜껑의 조절 나사에 매달림)가 받는다. 그래서 밸브가 자리에 세게 눌리지 않아 마찰이 적다. 호는 나사로 높이를 맞춘다' },
        { label: '메모', value: '판화에 없는 실린더·피스톤·밸브 막대를 보충했다. 밸브와 피스톤은 크랭크 각에서 나오는 단순 왕복(편심 90° 앞섬)으로 두었다' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.45, 1.9, 5.4], target: [0.25, 1.72, 0] }
  };
}
