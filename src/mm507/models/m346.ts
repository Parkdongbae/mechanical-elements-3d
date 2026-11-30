// 346 탁자형 기관 — 탁자 위 실린더, 그 위 홈 안내 속의 십자머리, 탁자 밑 축의 나란한 크랭크 둘을 옆 연결봉 둘이 잇는다.
// 크랭크 각만 일정 회전, 십자머리 높이·연결봉 기울기는 닫힌 식. 설계표 docs/mm507-sheets/346.md · 키트 kit/k346.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, markPin, rotArrow, tag } from '../kit';
import { brass, darkSteel, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';
import { K346, conRod346, crankArm346, cylinder346, guide346, hanger346, state346, type State346 } from '../kit/k346';
import { zExt, zHex, zRod, zTube } from '../kit/k326';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 상자 x0..x1, y0..y1, z0..z1 */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** 크랭크 핀(원점 = 연결봉 가운데 깊이): 앞(dir +1)·뒤(−1) */
function crankPin(name: string, dir: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  if (dir > 0) g.add(mesh(zRod(0.035, -0.05, 0.025, 0.004, 0.004, 24), steel()), mesh(zHex(0.07, 0.025, 0.05), steel()));
  else g.add(mesh(zRod(0.035, -0.025, 0.05, 0.004, 0.004, 24), steel()), mesh(zHex(0.07, -0.05, -0.025), steel()));
  markPin(g, [0, 0, 0]);
  return g;
}

export default function buildM346(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const zc = K346.ZC;
  const wd = wood(0x8a5a32);

  // ── 고정: 탁자 윗판·다리 넷 ──
  g.add(box(-1.0, 1.0, 1.2, 1.28, -0.05, 0.59, wd, 'tableTop'));
  const legs: THREE.BufferGeometry[] = [];
  for (const x of [-0.9, 0.9]) for (const z of [-0.01, 0.53]) legs.push(new THREE.BoxGeometry(0.08, 1.02, 0.08).translate(x, 0.69, z));
  const legMesh = mesh(merge(legs), wd);
  legMesh.name = 'tableLegs';
  g.add(legMesh);

  // ── 고정: 축 받침 꺾쇠 둘(탁자 윗판 밑면에 매달림) ──
  const hMat = paint(0x5b6e7a);
  const hangerF = mesh(zExt(hanger346(), 0.39, 0.47, 0.004), hMat);
  hangerF.name = 'hangerF';
  const hangerB = mesh(zExt(hanger346(), 0.07, 0.15, 0.004), hMat);
  hangerB.name = 'hangerB';
  g.add(hangerF, hangerB);

  // ── 크랭크 축 묶음(원점 = 축 중심, 로컬 z = 세계 z − 0.27) ──
  const crank = new THREE.Group();
  crank.name = 'crankShaft';
  crank.position.set(K346.SHAFT[0], K346.SHAFT[1], zc);
  const axle = mesh(zRod(0.05, -0.368, 0.368, 0.004, 0.004, 40), steel());
  axle.name = 'crankAxle';
  const armF = mesh(zExt(crankArm346(), 0.33, 0.37, 0.003), steel());
  armF.name = 'crankArmF';
  const armB = mesh(zExt(crankArm346(), -0.37, -0.33, 0.003), steel());
  armB.name = 'crankArmB';
  const mark = box(0.09, 0.19, -0.0125, 0.0125, 0.37, 0.374, paint(0xf2b619), 'crankMark');
  mark.castShadow = false;
  const pinF = crankPin('crankPinF', 1);
  pinF.position.set(K346.CRANK_R, 0, K346.ROD_DZ);
  const pinB = crankPin('crankPinB', -1);
  pinB.position.set(K346.CRANK_R, 0, -K346.ROD_DZ);
  crank.add(axle, armF, armB, mark, pinF, pinB);
  g.add(crank);

  // ── 고정: 실린더 + 홈 안내 ──
  g.add(cylinder346());
  const guide = mesh(zExt(guide346(), 0.222, 0.318, 0.004), paint(0x5b6e7a));
  guide.name = 'slideGuide';
  g.add(guide);

  // ── 십자머리(황동, 한 메시, 핀 구멍 0.037; 로컬 y 는 Yc 기준) ──
  const xhShape = (hw: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(-hw, -0.06);
    s.lineTo(hw, -0.06);
    s.lineTo(hw, 0.06);
    s.lineTo(-hw, 0.06);
    s.closePath();
    const h = new THREE.Path();
    h.absarc(0, 0, 0.037, 0, Math.PI * 2, true);
    s.holes.push(h);
    return s;
  };
  const crosshead = mesh(merge([zExt(xhShape(0.073), 0.22, 0.32), zExt(xhShape(0.16), 0.32, 0.345), zExt(xhShape(0.16), 0.195, 0.22)]), brass());
  crosshead.name = 'crosshead';
  g.add(crosshead);

  // ── 십자머리 핀(원점 = 앞 연결봉 가운데 깊이 z 0.67) ──
  const xPin = new THREE.Group();
  xPin.name = 'crossPin';
  const Z_F = zc + K346.ROD_DZ;
  xPin.position.z = Z_F;
  xPin.add(
    mesh(zRod(0.035, -0.825, 0.025, 0.004, 0.004, 24), steel()),
    mesh(zTube(0.034, 0.055, -0.045, -0.027, 0, 32), darkSteel()),
    mesh(zTube(0.034, 0.055, -0.773, -0.755, 0, 32), darkSteel()),
    mesh(zHex(0.07, 0.025, 0.05), steel()),
    mesh(zHex(0.07, -0.85, -0.825), steel())
  );
  markPin(xPin, [0, 0, 0]);
  g.add(xPin);

  // ── 옆 연결봉 둘(윗눈 = 십자머리 핀, 아랫눈 = 크랭크 핀) ──
  const conRodF = mesh(zExt(conRod346(K346.ROD_L), -0.025, 0.025, 0.002, 32), steel());
  conRodF.name = 'conRodF';
  const conRodB = mesh(zExt(conRod346(K346.ROD_L), -0.025, 0.025, 0.002, 32), steel());
  conRodB.name = 'conRodB';
  g.add(conRodF, conRodB);

  // ── 피스톤 막대·피스톤(고리 홈 둘은 어두운 쇠) ──
  const pistonRod = mesh(lathe(rodProfile(0.035, 0, 0.72, 0.004, 0), 32), steel());
  pistonRod.name = 'pistonRod';
  pistonRod.position.z = zc;
  const piston = new THREE.Group();
  piston.name = 'piston';
  const pBody = mesh(lathe(rodProfile(0.208, 0, 0.08, 0.004, 0.004), 64), brass());
  pBody.name = 'pistonBody';
  piston.add(pBody);
  for (const y of [0.06, 0.02]) piston.add(mesh(lathe(tubeProfile(0.205, 0.2085, y, y + 0.006, 0), 64), darkSteel()));
  piston.position.z = zc;
  g.add(pistonRod, piston);

  // ── 회전 화살표 ──
  const arr = rotArrow(0.2, true);
  arr.position.set(-0.5, 0.78, 0.75);
  g.add(arr);

  // ── 이름표 일곱(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('십자머리', v(-1.55, 2.95, 0.6)), 'crosshead'),
    leaderTo(tag('홈 안내', v(-1.7, 2.4, 0.6)), 'slideGuide'),
    leaderTo(tag('실린더', v(-1.75, 1.75, 0.6)), 'cylinder'),
    leaderTo(tag('탁자 받침', v(-1.7, 1.05, 0.6)), 'tableTop'),
    leaderTo(tag('옆 연결봉', v(1.35, 2.75, 0.6)), 'conRodF'),
    leaderTo(tag('크랭크', v(1.35, 0.45, 0.9)), 'crankArmF'),
    leaderTo(tag('피스톤 막대', v(1.4, 2.2, 0.6)), 'pistonRod')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State346 = state346(0);
  const apply = (): void => {
    st = state346(t);
    crank.rotation.z = st.theta;
    crosshead.position.set(0, st.Yc, 0);
    xPin.position.set(0, st.Yc, Z_F);
    conRodF.position.set(0, st.Yc, Z_F);
    conRodF.rotation.z = st.psi;
    conRodB.position.set(0, st.Yc, zc - K346.ROD_DZ);
    conRodB.rotation.z = st.psi;
    pistonRod.position.y = st.pistonTop;
    piston.position.y = st.pistonTop - 0.08;
  };
  apply();

  return {
    group: g,
    view: { pos: [2.7, 2.4, 5.4], target: [0, 1.62, 0.27] },
    notes: () => {
      const deg = ((((st.theta * 180) / Math.PI) % 360) + 360) % 360;
      return [
        { label: '크랭크 각', value: deg.toFixed(0) + '°' },
        { label: '십자머리 높이', value: st.Yc.toFixed(3) },
        { label: '연결봉 기울기', value: ((st.psi * 180) / Math.PI).toFixed(1) + '°' },
        { label: '원리', value: '십자머리가 곧은 홈 안내 속에서만 오르내리고, 양옆 연결봉 둘이 탁자 밑 나란한 크랭크 둘을 함께 돌린다' },
        { label: '메모', value: '판화대로면 행정이 실린더보다 길어, 실린더와 연결봉을 판화보다 길게 했다(연결봉 / 크랭크 = 6.07)' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
