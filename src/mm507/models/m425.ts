// 425 편심 회전 기관 — 축에 고정된 놋쇠 편심 C 가 통 벽에 한 점(패킹)으로 닿은 채 시계 방향으로 돌고, 위에서 칸막이 D 가 C 에 얹혀
// 오르내리며 초승달 빈 곳을 두 방으로 나눈다. 오른쪽 방에 새 증기(흰 점)가 들어와 C 를 밀고, 왼쪽 방의 다 쓴 증기(회색 점)는 밀려 나간다.
// 설계표 docs/mm507-sheets/425.md · 키트 kit/k425.ts. 편심 방향 u(t) = −90° − 60°·t 하나만 시간표, 나머지는 닫힌 식.
import * as THREE from 'three';
import { glow, paint } from '../../models/materials';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import {
  K425,
  abutment425,
  backCover425,
  basePlate425,
  chamberPlate425,
  coil425,
  cylinderA425,
  eccentric425,
  exhaustPipe425,
  feet425,
  innerR425,
  packing425,
  plateMats425,
  port425,
  setPlate425,
  shaft425,
  state425,
  steamInlet425,
  type State425
} from '../kit/k425';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;
const [BX, BY] = K425.B;
const mod360 = (a: number): number => ((a % 360) + 360) % 360;

type P2 = [number, number];
const P = (a: number, rho: number): P2 => [BX + rho * Math.cos((a * Math.PI) / 180), BY + rho * Math.sin((a * Math.PI) / 180)];

/** 증기 점 길(설계표): 들어옴은 관 위 → 구멍 → 통 속, 나감은 통 속 → 구멍 → 관 위 */
const PATH_IN: P2[] = [[0.15, 2.85], [0.15, 2.4], [0.13, 2.24], P(70, 0.8), P(55, 0.8), P(40, 0.8)];
const PATH_OUT: P2[] = [P(140, 0.8), P(125, 0.8), P(110, 0.8), [-0.13, 2.24], [-0.15, 2.4], [-0.15, 2.85]];

interface DotPath {
  pts: P2[];
  cum: number[];
  total: number;
}
const mkPath = (pts: P2[]): DotPath => {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return { pts, cum, total: cum[cum.length - 1]! };
};
const pathAt = (p: DotPath, s: number): P2 => {
  let i = 1;
  while (i < p.cum.length - 1 && s > p.cum[i]!) i++;
  const k = (s - p.cum[i - 1]!) / (p.cum[i]! - p.cum[i - 1]!);
  const a = p.pts[i - 1]!;
  const b = p.pts[i]!;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
};

export default function buildM425(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 고정 부품 ──
  g.add(basePlate425(), feet425(), cylinderA425(), backCover425(), port425(true), port425(false), steamInlet425(), exhaustPipe425());

  // ── 도는 부품 ──
  const shaft = shaft425();
  const rotor = new THREE.Group();
  rotor.name = 'rotorGroup';
  rotor.position.set(BX, BY, 0);
  rotor.add(eccentric425(), packing425());
  g.add(shaft, rotor);

  // ── 칸막이 D · 용수철 ──
  const dG = abutment425();
  const spring = coil425(8, 0.035, 0.008);
  g.add(dG, spring);

  // ── 방 색판 둘 ──
  const mats = plateMats425();
  const fresh = chamberPlate425('chamberFresh', mats.fresh);
  const exhaust = chamberPlate425('chamberExhaust', mats.exhaust);
  g.add(fresh, exhaust);

  // ── 증기 점 ──
  const pathIn = mkPath(PATH_IN);
  const pathOut = mkPath(PATH_OUT);
  const mkDots = (name: string, white: boolean): THREE.Mesh[] => {
    const grp = new THREE.Group();
    grp.name = name;
    const dots: THREE.Mesh[] = [];
    const geo = new THREE.SphereGeometry(0.022, 14, 10);
    const mat = white ? glow(0xffffff, 0.9) : paint(0xb8bcc2, { roughness: 0.9 });
    for (let k = 0; k < 6; k++) {
      const d = new THREE.Mesh(geo, mat);
      d.position.z = 0.2;
      grp.add(d);
      dots.push(d);
    }
    g.add(grp);
    return dots;
  };
  const dotsIn = mkDots('dotsIn', true);
  const dotsOut = mkDots('dotsOut', false);

  // ── 회전 화살표(시계 방향) ──
  const arrow = rotArrow(0.3, false);
  arrow.position.set(BX, BY, 0.17);
  g.add(arrow);

  // ── 이름표 10 ──
  g.add(
    leaderTo(tag('A 실린더', v(-1.45, 2.05, 0.4)), 'cylinderA'),
    leaderTo(tag('B 축', v(1.45, 1.05, 0.4)), 'shaftB'),
    leaderTo(tag('C 편심 피스톤', v(1.4, 0.5, 0.4)), 'eccentricC'),
    leaderTo(tag('D 미끄럼 칸막이', v(-1.15, 2.95, 0.4)), 'abutmentD'),
    leaderTo(tag('증기 들어옴', v(1.3, 2.55, 0.4)), 'steamInlet'),
    leaderTo(tag('배기', v(-1.5, 2.55, 0.4)), 'exhaustPipe'),
    leaderTo(tag('누름 용수철', v(0.95, 3.0, 0.4)), 'spring'),
    leaderTo(tag('패킹 조각', v(-1.4, 0.45, 0.4)), 'packing'),
    leaderTo(tag('새 증기 방', v(1.5, 1.7, 0.4)), 'chamberFresh'),
    leaderTo(tag('빠지는 증기 방', v(-1.45, 1.4, 0.4)), 'chamberExhaust')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let st: State425 = state425(0);
  const dotsApply = (dots: THREE.Mesh[], path: DotPath, inlet: boolean): void => {
    const open = inlet ? st.inletOpen : st.outletOpen;
    const uD = st.uDeg;
    const spanR = mod360(86.5 - uD);
    const spanL = mod360(uD - 93.5);
    // 통 속 구간: 들어옴은 구멍 점(색인 2) 이후, 나감은 구멍 점(색인 3) 이전
    const boreIn = path.cum[2]!;
    const boreOut = path.cum[3]!;
    dots.forEach((d, k) => {
      const f = (((0.5 * tm + k / 6) % 1) + 1) % 1;
      const env = f < 0.1 ? f / 0.1 : f > 0.9 ? (1 - f) / 0.1 : 1;
      const s = f * path.total;
      const [x, y] = pathAt(path, s);
      let show = open && env > 0.02;
      if (show && (inlet ? s >= boreIn : s <= boreOut)) {
        const ang = mod360(Math.atan2(y - BY, x - BX) * DEG);
        const rho = Math.hypot(x - BX, y - BY);
        // 방 밖(닿는 점 너머)이거나 편심 C 속이면 숨김
        const off = inlet ? mod360(86.5 - ang) : mod360(uD - ang);
        const lim = inlet ? (st.inSlot ? 353 : spanR) : st.inSlot ? 0 : spanL;
        if (off > lim || rho < innerR425(st.c, (ang * Math.PI) / 180) + 0.025) show = false;
      }
      d.visible = show;
      d.position.set(x, y, 0.2);
      d.scale.setScalar(Math.max(0.001, env));
    });
  };

  const apply = (): void => {
    st = state425(tm);
    const rz = st.u + Math.PI / 2;
    rotor.rotation.z = rz;
    shaft.rotation.z = rz;
    dG.position.set(0, st.yn, 0);
    const ls = K425.CEIL - (st.yn + K425.D_LEN);
    spring.position.set(0, st.yn + K425.D_LEN, 0);
    spring.scale.y = ls;

    // 방 색판 — R 은 86.5° 에서 시계 방향으로 닿는 점까지, L 은 닿는 점에서 시계 방향으로 93.5° 까지
    const uD = st.uDeg;
    if (st.inSlot) {
      const area = setPlate425(fresh, st.c, 86.5, 353);
      fresh.visible = area >= 0.005;
      fresh.material = mats.blocked;
      exhaust.visible = false;
    } else {
      const aR = setPlate425(fresh, st.c, 86.5, mod360(86.5 - uD));
      const aL = setPlate425(exhaust, st.c, uD, mod360(uD - 93.5));
      fresh.visible = aR >= 0.005;
      exhaust.visible = aL >= 0.005;
      fresh.material = st.inletOpen ? mats.fresh : mats.blocked;
    }

    dotsApply(dotsIn, pathIn, true);
    dotsApply(dotsOut, pathOut, false);
  };
  apply();

  return {
    group: g,
    notes: () => {
      const ang = mod360((tm * 360) / K425.PERIOD);
      return [
        { label: '축 각', value: ang.toFixed(0) + '° (시계 방향)' },
        { label: '칸막이 D', value: 'C 위에 얹혀 ' + (st.yn - 1.916).toFixed(3) + ' 올라감' },
        { label: '오른쪽 방', value: st.inletOpen ? '새 증기가 들어와 C 를 민다 (방이 커짐)' : '구멍이 막힘 — 닿는 점이 지나는 중' },
        { label: '왼쪽 방', value: st.outletOpen ? '다 쓴 증기를 밀어낸다 (방이 작아짐)' : '구멍이 막힘 — 닿는 점이 지나는 중' },
        { label: '원리', value: '편심 C 는 통에 한 점으로 닿고 칸막이 D 가 위에서 막아 초승달 빈 곳이 두 방으로 나뉜다. 새 증기 쪽 방이 커지는 쪽으로 C 와 축이 돈다' },
        { label: '메모', value: 'D 를 누르는 용수철과 둥근 끝은 판화에 없어 보충했다. 앞 덮개를 떼어 낸 모습이다' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 1.62, 5.4], target: [0, 1.55, 0] }
  };
}
