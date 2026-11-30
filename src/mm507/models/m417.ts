// 417 굽은 축으로 왕복 운동 — 굽은 축을 돌리면 굽은 끝이 원뿔을 그리고, 거기 낀 놋쇠 소켓은 기울기만 따라 간다.
// 소켓에 수직인 크롬 막대가 앞뒤·좌우로 기울며 미끄럼쇠의 공 소켓을 미끄러져 지나고, 미끄럼쇠가 홈 받침을 따라 왕복한다.
// 설계표 docs/mm507-sheets/417.md · 키트 kit/k417.ts (축 각 θ 하나만 시간표, 나머지는 닫힌 식)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K417, shaft417, slide417, state417, type State417 } from '../kit/k417';
import { brass, castIron, chrome, paint, wood } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const deg = (r: number): number => (r * 180) / Math.PI;

const box = (xa: number, xb: number, ya: number, yb: number, za: number, zb: number): THREE.BufferGeometry => {
  const b = new THREE.BoxGeometry(xb - xa, yb - ya, zb - za);
  b.translate((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2);
  return b;
};

/** 왕복 화살표(얇은 원뿔 + 막대), 시작점 (x, y, z), dir = +1 오른쪽 / −1 왼쪽, 총 길이 0.30 */
function shuttleArrow(x: number, y: number, z: number, dir: number): THREE.Group {
  const g = new THREE.Group();
  const mat = paint(0xf2b619);
  const stem = new THREE.CylinderGeometry(0.014, 0.014, 0.22, 16);
  stem.rotateZ(-Math.PI / 2);
  stem.translate(dir * 0.11, 0, 0);
  const head = new THREE.ConeGeometry(0.04, 0.08, 20);
  head.rotateZ(-dir * (Math.PI / 2));
  head.translate(dir * 0.26, 0, 0);
  g.add(mesh(stem, mat), mesh(head, paint(0xf2b619)));
  g.position.set(x, y, z);
  return g;
}

export default function buildM417(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 고정: 바닥판 · 홈 받침 · 베어링 ──
  const base = mesh(box(-1.45, 1.15, 0.18, 0.26, 0.0, 0.6), wood(0x7a5a3a));
  base.name = 'base';
  const rails = mesh(
    merge([
      box(-1.1, 0.3, 0.26, 0.46, 0.04, 0.188),
      box(-1.1, 0.3, 0.26, 0.46, 0.412, 0.56),
      box(-1.14, -1.1, 0.26, 0.46, 0.04, 0.56)
    ]),
    castIron({ color: 0x5b5f66 })
  );
  rails.name = 'rails';
  const cylB = lathe(tubeProfile(0.051, 0.17, 0.2, 0.95, 0.004), 64);
  cylB.rotateZ(-Math.PI / 2);
  cylB.translate(0, K417.YS, K417.ZS);
  const bearing = mesh(
    merge([
      cylB,
      box(0.42, 0.62, 0.32, 1.58, 0.2, 0.4), // 기둥(위끝이 통 벽 속으로 들어감)
      box(0.3, 0.42, 1.4, 1.56, 0.22, 0.38),
      box(0.62, 0.74, 1.4, 1.56, 0.22, 0.38),
      box(0.32, 0.72, 0.26, 0.32, 0.15, 0.45) // 바닥 발판
    ]),
    castIron()
  );
  bearing.name = 'bearing';
  g.add(base, rails, bearing);

  // ── 굽은 축 A (돎) ──
  const shaft = shaft417();
  shaft.position.set(0, K417.YS, K417.ZS);
  g.add(shaft);

  // ── 소켓 + 막대 B (소켓은 돌지 않고 기울기만) ──
  const sleeveGeo = lathe(tubeProfile(0.052, 0.13, -0.18, 0.18, 0.005), 48);
  sleeveGeo.rotateZ(-Math.PI / 2);
  const bossGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.12, 32);
  bossGeo.translate(0, -0.14, 0);
  const sleeve = new THREE.Group();
  const sleeveBody = mesh(merge([sleeveGeo, bossGeo]), brass());
  sleeveBody.name = 'sleeve';
  sleeve.add(sleeveBody);
  const rodGroup = new THREE.Group();
  const rodGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.18, 28);
  rodGeo.translate(0, -0.66, 0); // y −0.07 ~ −1.25
  const tip = new THREE.SphereGeometry(0.04, 24, 16);
  tip.translate(0, -1.25, 0);
  const rodB = mesh(merge([rodGeo, tip]), chrome());
  rodB.name = 'rodB';
  rodGroup.add(rodB);
  g.add(sleeve, rodGroup);

  // ── 미끄럼쇠 C ──
  const slide = slide417();
  g.add(slide);

  // ── 화살표 · 이름표 ──
  g.add(shuttleArrow(-0.45, 0.5, 0.58, -1), shuttleArrow(-0.45, 0.5, 0.58, 1));
  const arr = rotArrow(0.18, false);
  arr.position.set(1.35, K417.YS, K417.ZS);
  arr.rotation.y = Math.PI / 2;
  g.add(arr);
  g.add(
    leaderTo(tag('A 굽은 축', v3(-0.55, 2.3, 0.3)), 'bentEnd'),
    leaderTo(tag('B 막대', v3(-1.3, 1.15, 0.3)), 'rodB'),
    leaderTo(tag('C 미끄럼쇠', v3(-1.05, 0.3, 0.6)), 'slide'),
    leaderTo(tag('D 베어링', v3(1.05, 0.85, 0.3)), 'bearing'),
    leaderTo(tag('손잡이', v3(0.8, 2.3, 0.3)), 'crankHandle'),
    leaderTo(tag('소켓', v3(-1.3, 1.8, 0.3)), 'sleeve'),
    leaderTo(tag('홈 받침', v3(0.45, 0.25, 0.6)), 'rails')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State417 = state417(0);
  const apply = (): void => {
    st = state417(t);
    shaft.rotation.x = -st.theta;
    sleeve.position.copy(st.P);
    sleeve.quaternion.copy(st.quat);
    rodGroup.position.copy(st.P);
    rodGroup.quaternion.copy(st.quat);
    slide.position.x = st.xC;
  };
  apply();

  return {
    group: g,
    view: { pos: [1.15, 1.9, 4.4], target: [0.05, 1.22, 0.3] },
    notes: () => [
      { label: '축 각', value: (((deg(st.theta) % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '미끄럼쇠 위치', value: (st.xC - K417.XC0).toFixed(3) + ' (가운데 기준)' },
      { label: '막대 기울기', value: deg(Math.acos(Math.min(1, -st.u.y))).toFixed(1) + '°' },
      { label: '공 아래로 나온 막대', value: st.e.toFixed(3) },
      {
        label: '메모',
        value: '굽은 끝에 끼운 소켓은 축과 함께 돌지 않고 기울기만 따라간다. 소켓에 수직으로 붙은 막대 B 가 앞뒤로 기울어, 아랫끝이 꽂힌 미끄럼쇠 C 를 홈을 따라 밀고 당긴다(반 바퀴에 0.76 이동)'
      },
      { label: '메모', value: '굽은 끝은 앞뒤로도 움직이므로 막대는 미끄럼쇠의 공 소켓을 미끄러져 지나며 길이 차이(0.31)를 받는다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
