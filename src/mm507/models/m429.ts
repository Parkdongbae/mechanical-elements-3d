// 429 홀리의 이중 타원 회전 기관 — 서로 기어로 물린 타원 피스톤 둘이 위 관으로 들어온 증기(흰 점)에 밀려 반대로 돌고,
// 피스톤 끝과 벽 사이에 갇힌 증기(연한 흰 곳)가 바깥을 따라 아래 관으로 나간다(회색 점).
// 설계표 docs/mm507-sheets/429.md · 키트 kit/k429.ts. 왼쪽 피스톤 각 θ1 = 40° + 45°·t 하나만 시간표, 오른쪽은 굴림 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import {
  COL_STEAM,
  K429,
  casing429,
  makeDot429,
  roomColor429,
  roomFill429,
  rotor429,
  setDotColor429,
  state429,
  steamDots429,
  type P3
} from '../kit/k429';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const norm360 = (d: number): number => ((d % 360) + 360) % 360;

export default function buildM429(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 고정 부품: 몸통 두 조각·뒤판·덮개·다리·받침판, 두 축 ──
  g.add(casing429());
  const shaftL = shaftZ(K429.C1[0], K429.C1[1], 0.125, 0.07);
  shaftL.name = 'shaftL';
  const shaftR = shaftZ(K429.C2[0], K429.C2[1], 0.125, 0.07);
  shaftR.name = 'shaftR';
  g.add(shaftL, shaftR);

  // ── 방 채움 ──
  const fillL = roomFill429('L');
  const fillR = roomFill429('R');
  g.add(fillL.mesh, fillR.mesh);

  // ── 타원 피스톤 둘 ──
  const rotL = rotor429(0xc8452f, 'rotorL');
  rotL.position.set(K429.C1[0], K429.C1[1], 0);
  const rotR = rotor429(0x2f6db5, 'rotorR');
  rotR.position.set(K429.C2[0], K429.C2[1], 0);
  g.add(rotL, rotR);

  // ── 회전 화살표 ──
  const arrL = rotArrow(0.28, true);
  arrL.position.set(-0.54, 1.55, 0.17);
  const arrR = rotArrow(0.28, false);
  arrR.position.set(0.54, 1.55, 0.17);
  g.add(arrL, arrR);

  // ── 증기 점: 관 둘 + 피스톤 바깥 갇힌 증기 ──
  const dotsIn = steamDots429([[0, 2.8, 0], [0, 1.97, 0]] as P3[], 7, 0xffffff, 'dotsIn');
  const dotsOut = steamDots429([[0, 1.13, 0], [0, 0.45, 0]] as P3[], 6, 0x8a8a8a, 'dotsOut');
  g.add(dotsIn.group, dotsOut.group);
  const OFFS = [-30, -10, 10, 30];
  const pocket = (side: 'L' | 'R'): THREE.Mesh[] => {
    const arr: THREE.Mesh[] = [];
    for (let k = 0; k < 8; k++) {
      const d = makeDot429(0xffffff, 'dotsPocket' + side + k);
      arr.push(d);
      g.add(d);
    }
    return arr;
  };
  const pockL = pocket('L');
  const pockR = pocket('R');

  // ── 이름표 7 ──
  g.add(
    leaderTo(tag('타원 피스톤 왼쪽', v(-1.25, 2.55, 0.3)), 'rotorL'),
    leaderTo(tag('타원 피스톤 오른쪽', v(1.2, 2.55, 0.3)), 'rotorR'),
    leaderTo(tag('맞물린 이', v(0.85, 0.4, 0.3)), 'rotorL'),
    leaderTo(tag('끝 패킹', v(-1.6, 1.95, 0.3)), 'packL1'),
    leaderTo(tag('증기 들어옴', v(0.75, 3.0, 0.3)), 'casingR'),
    leaderTo(tag('배기', v(-0.55, 0.45, 0.3)), 'casingL'),
    leaderTo(tag('몸통', v(-1.65, 1.05, 0.3)), 'casingL')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let st = state429(0);
  const placePocket = (arr: THREE.Mesh[], side: 'L' | 'R', th: number): void => {
    const c = side === 'L' ? K429.C1 : K429.C2;
    const thDeg = th / DEG;
    let i = 0;
    for (const base of [90, 270]) {
      for (const off of OFFS) {
        const d = arr[i++]!;
        const beta = thDeg + base + off; // 세계 각
        d.position.set(c[0] + 0.61 * Math.cos(beta * DEG), c[1] + 0.61 * Math.sin(beta * DEG), 0);
        const alpha = side === 'L' ? beta : 180 - beta; // 오른쪽은 거울
        const na = norm360(alpha);
        const lim = K429.WAIST + 8;
        d.visible = na >= lim && na <= 360 - lim;
        const col = side === 'L' ? roomColor429(alpha, thDeg) : roomColor429(alpha, 180 - thDeg);
        setDotColor429(d, d.visible ? col : COL_STEAM);
      }
    }
  };
  const apply = (): void => {
    st = state429(tm);
    rotL.rotation.z = st.th1;
    rotR.rotation.z = st.th2;
    fillL.paint(st.th1);
    fillR.paint(st.th2);
    dotsIn.move(tm);
    dotsOut.move(tm);
    placePocket(pockL, 'L', st.th1);
    placePocket(pockR, 'R', st.th2);
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '왼쪽 피스톤 각', value: norm360(st.th1 / DEG).toFixed(0) + '°' },
      { label: '빠르기 비(오른쪽/왼쪽)', value: st.ratio.toFixed(2) + ' (한 바퀴에 두 번 바뀜)' },
      { label: '회전', value: '왼쪽 반시계, 오른쪽 시계' },
      { label: '메모', value: '흰 점은 위 관으로 들어오는 증기, 회색 점은 아래 관으로 나가는 증기. 연한 흰 곳은 피스톤 끝과 벽 사이에 갇혀 실려 가는 증기' },
      { label: '메모', value: '축을 거꾸로 돌리면 아래에서 물을 빨아 위로 보내는 펌프가 된다' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 1.5, 5.0], target: [0, 1.5, 0] }
  };
}

