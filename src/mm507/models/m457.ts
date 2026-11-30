// 457 두레박 우물 지레 — 긴 막대가 받침 핀 위에서 시소처럼 기울어, 찬 두레박을 우물에서 올리고(평형추가 반을 도움)
// 걸이에 걸려 기울며 물받이 통에 쏟고, 빈 두레박을 끌어내려 우물 물에 잠겨 다시 찬다(주기 8 초).
// 막대 각 α 하나만 시간표(두레박 고리 높이 P(t) 로 적음). 설계표 docs/mm507-sheets/457.md · 키트 kit/k457.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, tag } from '../kit';
import { setMM } from '../kit/mm';
import { glow } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import {
  K457,
  alphaOf457,
  bucket457,
  bucketWater457,
  flowArrow457,
  frac457,
  mod457,
  pole457,
  psiOf457,
  scenery457,
  heightP457,
  state457,
  surf457
} from '../kit/k457';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM457(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(scenery457());

  // 막대 묶음(핀 둘레로 회전)
  const pole = pole457();
  g.add(pole.group);

  // 줄(밝은 삼베색, 늘 세로)
  const rope = new Rope(0.012);
  rope.group.name = 'rope';
  g.add(rope.group);
  // 줄 양 끝 표시(연결 검사용): 위 끝 ↔ 막대 끝 눈, 아래 끝 ↔ 두레박 고리
  const ropeTop = new THREE.Object3D();
  ropeTop.name = 'ropeTop';
  const ropeEnd = new THREE.Object3D();
  ropeEnd.name = 'ropeEnd';
  g.add(ropeTop, ropeEnd);
  const setRopeColor = (): void => {
    const s = rope.group.children[0];
    if (s instanceof THREE.Mesh) (s.material as THREE.MeshStandardMaterial).color.set(0xeadcb0);
  };

  // 두레박
  const bk = bucket457();
  g.add(bk.group);

  // 쏟는 물 24 입자(세계 z 0.07·0.15·0.23)
  const dotGeo = new THREE.SphereGeometry(0.018, 12, 8);
  const dotMat = glow(0xd8f2ff, 0.6);
  const pourDots: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const m = mesh(dotGeo, dotMat);
    m.name = 'waterDots';
    m.castShadow = false;
    setMM(m, { kind: 'arrow' }); // 표시용 점(검사에서 뺌)
    g.add(m);
    pourDots.push(m);
  }

  // 흐름 화살표 둘 · 힘 화살표
  const flowUp = flowArrow457([v(-0.5, 0.95, 0.6), v(-0.5, 1.55, 0.6)], 0x2f7fd8);
  flowUp.name = 'flowUp';
  const flowPour = flowArrow457([v(-1.0, 2.12, 0.6), v(-1.3, 1.8, 0.6)], 0x2f7fd8);
  flowPour.name = 'flowPour';
  const pull = flowArrow457([v(0, 0, 0), v(0, 0.3, 0)], 0xd8432f);
  pull.name = 'pullArrow';
  g.add(flowUp, flowPour, pull);

  // 이름표 8(이름표 표 그대로)
  g.add(
    leaderTo(tag('긴 막대', v(0.35, 3.1, 0.5)), 'pole'),
    leaderTo(tag('받침 기둥', v(1.75, 1.05, 0.6)), 'post'),
    leaderTo(tag('평형추', v(1.62, 2.55, 0.6)), 'counterweight'),
    leaderTo(tag('줄', v(-0.1, 2.25, 0.6)), 'rope'),
    leaderTo(tag('두레박', v(0.05, 1.05, 0.7)), 'bucketBody'),
    leaderTo(tag('우물', v(0.1, 0.42, 0.75)), 'wellCurb'),
    leaderTo(tag('물받이 통', v(-1.55, 0.85, 0.75)), 'trough'),
    leaderTo(tag('기울이는 걸이', v(-1.35, 2.45, 0.6)), 'rail')
  );

  let cur = state457(0);
  const apply = (): void => {
    cur = state457(t);
    const { tc, P, alpha, ex, ey, psi, A } = cur;
    pole.group.rotation.z = Math.PI - alpha;
    const ropePts = [v(ex, ey, K457.Z), v(ex, P, K457.Z)];
    rope.setPath(ropePts);
    ropeTop.position.copy(ropePts[0]!);
    ropeEnd.position.copy(ropePts[1]!);
    setRopeColor();
    bk.group.position.set(ex, P, K457.Z);
    bk.group.rotation.z = psi;
    bucketWater457(bk.waterGeo, A, psi, 1);

    // 차오르는 물(두레박 로컬)
    const rising = tc >= K457.T_IN && tc < K457.T_IN + 0.6;
    const yw = surf457(A, psi, 0) - 0.3;
    bk.riseDots.forEach((m, j) => {
      m.visible = rising;
      if (!rising) return;
      m.position.set(-0.09 + 0.06 * (j % 4), -0.05 - (-0.05 - yw) * frac457(j / 8 + t / 0.4), j < 4 ? -0.05 : 0.05);
    });

    // 쏟는 물: 과거 시각 te 의 입술에서 포물선
    pourDots.forEach((m, i) => {
      const k = Math.floor(i / 8);
      const j = i % 8;
      const tau = 0.32 * frac457(j / 8 + k / 24 + t / 0.32);
      const te = t - tau;
      const tce = mod457(te, K457.T);
      const Pe = heightP457(te);
      const pe = psiOf457(Pe);
      const exe = K457.OX - K457.L * Math.cos(alphaOf457(Pe));
      const lx = exe - 0.13 * Math.cos(pe) + 0.05 * Math.sin(pe);
      const ly = Pe - 0.13 * Math.sin(pe) - 0.05 * Math.cos(pe);
      const y = ly - 4.9 * tau * tau;
      m.position.set(lx - 1.8 * tau, y, 0.07 + 0.08 * k);
      m.visible = tce >= K457.POUR_FROM && tce < 3.6 && y > 1.42;
    });

    flowUp.visible = tc < 2.4;
    flowPour.visible = tc >= K457.POUR_FROM && tc < 3.6;

    // 힘 화살표: 올림(tc < 2.4) / 끌어내림(4 ≤ tc < 7)
    if (tc < 2.4 || (tc >= 4 && tc < 7)) {
      pull.visible = true;
      pull.position.set(ex + 0.12, P + 0.4, 0.25);
      pull.quaternion.setFromAxisAngle(v(0, 0, 1), tc < 2.4 ? 0 : Math.PI);
    } else pull.visible = false;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.05, 1.75, 6.5], target: [0.05, 1.6, 0.15] },
    notes: () => [
      { label: '막대 각', value: (cur.alpha / DEG).toFixed(1) + '°' },
      {
        label: '사람이 쓰는 힘',
        value: cur.tc >= 4 && cur.tc < 7 ? '4.5 킬로그램 끌어내림' : cur.tc < 2.4 ? '7.5 킬로그램 올림(추 없으면 15 킬로그램)' : '쉼'
      },
      { label: '두레박 물', value: ((cur.A / K457.A_FULL) * 12).toFixed(1) + ' 킬로그램' },
      { label: '메모', value: '평형추가 찬 두레박 무게의 절반쯤이라 빈 두레박은 끌어내려야 하고, 찬 두레박은 추가 반을 들어 준다' },
      { label: '메모', value: '두레박 귀 막대가 걸이에 걸려 기울며 물받이 통에 쏟는 장치는 판화에 없는 보충이다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
