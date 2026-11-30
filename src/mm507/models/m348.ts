// 348 축 한 바퀴에 두 번 왕복 — 스나이더(1836) 재봉틀 바늘. 원판 십자 홈 둘 속을 미끄럼쇠 둘이 미끄러지고,
// 둘을 이은 연결봉 위 끝은 세로 안내 속 바늘대에 핀으로 이어져 한 바퀴에 두 번 오르내린다. 원판 각만 시간표, 나머지는 닫힌 식.
// 설계표 docs/mm507-sheets/348.md · 키트 kit/k348.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { brass, castIron, paint, steel } from '../../models/materials';
import { circlePath, merge, mesh, shapeFrom, tubeProfile, lathe } from '../../models/parts/geom';
import { K348, crossSlot348, guideFrame348, rodB348, state348, type State348 } from '../kit/k348';
import { zExt, zRod } from '../kit/k326';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 핀: 반지름 0.03, z −0.062~0 + 머리 반지름 0.045 z 0~0.01 */
function pinGeo(z0: number): THREE.BufferGeometry {
  return merge([zRod(0.03, z0, 0, 0, 0, 32), zRod(0.045, 0, 0.01, 0, 0.002, 32)]);
}

/** 미끄럼쇠 c: 길이 0.22 × 폭 0.156, 가운데 핀 구멍 0.032, z −0.128~−0.062 */
function slideGeo(): THREE.BufferGeometry {
  const s = shapeFrom([[-0.11, -0.078], [0.11, -0.078], [0.11, 0.078], [-0.11, 0.078]]);
  s.holes.push(circlePath(0, 0, 0.032));
  return zExt(s, -0.128, -0.062, 0);
}

export default function buildM348(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);
  const [OX, OY] = K348.O;

  // ── 고정: 축 보스(뒤판 앞면에 붙음), 안내 틀 ──
  const boss = named(mesh(lathe(tubeProfile(0.052, 0.11, -0.3, -0.18), 48).rotateX(Math.PI / 2), castIron()), 'diskBoss');
  boss.position.set(OX, OY, 0);
  g.add(boss);
  g.add(named(mesh(zExt(guideFrame348(), -0.3, -0.18, 0), frameMat), 'guideFrame'));

  // ── 원판 묶음 ──
  const disk = new THREE.Group();
  disk.name = 'diskGroup';
  disk.position.set(OX, OY, 0);
  setMM(disk, { kind: 'wheel', fn: 'slotDisk348', axis: 'z', rim: 'flat', r: K348.DISK_R, width: 0.1, span: [-0.16, -0.06] });
  disk.add(named(mesh(zRod(0.05, -0.3, -0.13, 0, 0.004, 32), steel()), 'diskShaft'));
  disk.add(named(mesh(zRod(K348.DISK_R, -0.16, -0.13, 0, 0, 96), paint(0x6f8796)), 'diskBack'));
  const front = new THREE.Shape();
  front.absarc(0, 0, K348.DISK_R, 0, Math.PI * 2, false);
  front.holes.push(crossSlot348());
  disk.add(named(mesh(zExt(front, -0.13, -0.06, 0, 96), paint(0x9fb3c2)), 'diskA'));
  const mark = named(mesh(new THREE.BoxGeometry(0.06, 0.03, 0.004), paint(0xf2b619)), 'diskMark');
  mark.position.set(0.6, 0.6, -0.058);
  disk.add(mark);
  g.add(disk);

  // ── 미끄럼쇠 c 둘 · 핀 둘 ──
  const slideC1 = named(mesh(slideGeo(), brass()), 'slideC1');
  const slideC2 = named(mesh(slideGeo(), brass()), 'slideC2');
  const pinC1 = named(mesh(pinGeo(-0.062), steel()), 'pinC1');
  const pinC2 = named(mesh(pinGeo(-0.062), steel()), 'pinC2');
  g.add(slideC1, slideC2, pinC1, pinC2);

  // ── 연결봉 B ──
  const rodB = named(mesh(zExt(rodB348(), -0.04, 0, 0), (() => { const m = paint(0xc98a4b); m.transparent = true; m.opacity = 0.45; m.depthWrite = false; return m; })()), 'rodB');
  rodB.castShadow = false;
  g.add(rodB);

  // ── 바늘대 미끄럼쇠 · 핀 ──
  const needle = named(mesh(merge([box(-0.078, 0.078, -0.08, 0.08, -0.298, -0.18), box(-0.15, 0.15, -0.08, 0.08, -0.178, -0.15)]), brass()), 'needleSlider');
  const pinT = named(mesh(pinGeo(-0.15), steel()), 'pinT');
  g.add(needle, pinT);

  const arr = rotArrow(0.22, true);
  arr.position.set(-0.78, 2.02, 0.02);
  g.add(arr);

  // ── 이름표 여섯(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('원판 A', v(-1.3, 2.05, 0.1)), 'diskA'),
    leaderTo(tag('홈 a', v(-1.4, 1.1, 0.1)), 'diskBack'),
    leaderTo(tag('연결봉 B', v(1.15, 2.15, 0.1)), 'rodB'),
    leaderTo(tag('미끄럼쇠 c', v(1.25, 1.3, 0.1)), 'slideC1'),
    leaderTo(tag('바늘대', v(1.05, 2.78, 0.1)), 'needleSlider'),
    leaderTo(tag('안내 틀', v(-1.05, 2.78, 0.1)), 'guideFrame')
  );

  let st: State348 = state348(0);
  const apply = (): void => {
    st = state348(t);
    disk.rotation.z = st.theta;
    slideC1.position.set(st.P1[0], st.P1[1], 0);
    slideC1.rotation.z = st.theta;
    slideC2.position.set(st.P2[0], st.P2[1], 0);
    slideC2.rotation.z = st.theta + Math.PI / 2;
    pinC1.position.set(st.P1[0], st.P1[1], 0);
    pinC2.position.set(st.P2[0], st.P2[1], 0);
    rodB.position.set(0, st.T[1], 0);
    rodB.rotation.z = st.beta;
    needle.position.y = st.T[1];
    pinT.position.y = st.T[1];
  };
  apply();

  return {
    group: g,
    view: { pos: [0.7, 1.85, 4.35], target: [0, 1.64, -0.1] },
    notes: () => {
      const deg = (((st.theta * 180) / Math.PI) % 360 + 360) % 360;
      const rev = (st.theta - K348.THETA0) / (2 * Math.PI);
      return [
        { label: '원판 각', value: deg.toFixed(0) + '°' },
        { label: '바늘대 높이', value: st.T[1].toFixed(3) },
        { label: '바늘대 왕복', value: (rev * 2).toFixed(1) + ' 번' },
        { label: '원리', value: '두 미끄럼쇠 사이가 일정하고 두 홈이 직각이라, 그 가운데 점이 원판 두 배 빠르기로 작은 원을 돈다 — 한 바퀴에 두 번 왕복' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
