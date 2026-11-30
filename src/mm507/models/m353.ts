// 353 변형된 기울임(트립) 해머 — 도는 바퀴의 발톱 돌기가 자루 꼬리의 누름쇠를 눌러 내리면 반대쪽 해머 머리가 들리고(1종 지레), 돌기가 빠지면 머리가 떨어져 모루를 친다.
// 바퀴 각만 시간표, 자루 각은 받침 각 표 + 낙하 포물선. 설계표 docs/mm507-sheets/353.md · 키트 kit/k353.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rod, rotArrow, shaftZ, tag } from '../kit';
import { castIron, paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';
import { K353, anvil353, helve353, state353, wiperWheel353, type State353 } from '../kit/k353';
import { zExt } from '../kit/k326';
import { circlePath, shapeFrom } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 구멍 하나 뚫린 기둥(세계 xy 상자 x0..x1, y0..y1, 구멍 중심 (hx, hy)) */
function post(x0: number, x1: number, y0: number, y1: number, hx: number, hy: number, hr: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const s = shapeFrom([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  s.holes.push(circlePath(hx, hy, hr));
  const m = mesh(zExt(s, z0, z1, 0.003), mat);
  m.name = name;
  return m;
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

export default function buildM353(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 고정: 모루 ──
  const anvil = anvil353();
  g.add(anvil);
  const topMat = anvil.userData.topMat as THREE.MeshStandardMaterial;

  // ── 고정: 받침점 핀·받침 기둥 ──
  const [fx, fy] = K353.F;
  const [wx, wy] = K353.W;
  const pin = shaftZ(fx, fy, 0.1115, 0.035);
  pin.name = 'fulcrumPin';
  g.add(pin);
  g.add(post(fx - 0.06, fx + 0.06, 0.18, 1.52, fx, fy, 0.036, -0.19, -0.09, castIron(), 'fulcrumPost'));

  // ── 고정: 바퀴 축·기둥·받침돌·버팀 ──
  const camShaft = shaftZ(wx, wy, 0.1, 0.04);
  camShaft.name = 'camShaft';
  g.add(camShaft);
  g.add(post(0.74, 0.86, 0.3, 1.52, wx, wy, 0.041, -0.19, -0.09, paint(0x5b6e7a), 'camPost'));
  g.add(box(0.45, 1.15, 0.18, 0.3, -0.25, 0.05, castIron(), 'camBase'));
  g.add(rod(v(0.5, 0.3, -0.14), v(0.74, 0.95, -0.14), 0.02), rod(v(1.1, 0.3, -0.14), v(0.86, 0.95, -0.14), 0.02));

  // ── 움직이는 것: 자루 묶음, 돌기 바퀴 ──
  const helve = helve353();
  helve.position.set(fx, fy, 0);
  g.add(helve);
  const wheel = wiperWheel353();
  wheel.position.set(wx, wy, 0);
  g.add(wheel);

  const arr = rotArrow(0.55, true);
  arr.position.set(wx, wy, 0.12);
  g.add(arr);

  // ── 이름표 여섯(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('해머 머리', v(-1.3, 2.52, 0.3)), 'hammerHead'),
    leaderTo(tag('자루(1종 지레)', v(-0.25, 2.1, 0.3)), 'helve'),
    leaderTo(tag('받침점', v(-0.4, 0.62, 0.3)), 'hurst'),
    leaderTo(tag('누름쇠', v(0.95, 2.52, 0.3)), 'tappetKnob'),
    leaderTo(tag('돌기 바퀴', v(1.18, 2.05, 0.3)), 'camHub'),
    leaderTo(tag('모루', v(-1.55, 0.3, 0.3)), 'anvil')
  );

  let st: State353 = state353(0);
  const apply = (): void => {
    st = state353(t);
    helve.rotation.z = st.phi;
    wheel.rotation.z = st.theta;
    // 쿵 직후 0.15 s(바퀴 상대각 57.17° ~ 63.92°) 모루 윗판이 달아오름
    topMat.emissive.setHex(st.u >= K353.U_LAND && st.u < K353.U_FLASH ? 0x663300 : 0x000000);
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.15, 1.35, 4.4], target: [-0.15, 1.35, 0] },
    notes: () => {
      const deg = (st.phi * 180) / Math.PI;
      const headY = fy + Math.sin(st.phi) * -1.08 - Math.cos(st.phi) * 0.01;
      return [
        { label: '단계', value: st.phase === 'press' ? '누름' : st.phase === 'fall' ? '떨어짐' : '쉼' },
        { label: '자루 각', value: deg.toFixed(1) + '°' },
        { label: '머리 들림', value: (headY - 1.44).toFixed(3) },
        { label: '원리', value: '받침점이 가운데인 제1종 지레 — 돌기가 꼬리를 누르면 반대쪽 머리가 팔 비 1.9 만큼 크게 들린다' },
        { label: '72 와 비교', value: '72 는 받침점이 끝이고 캠이 가운데를 밀어 올리는 제3종 지레' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
