// 362 비스듬한 홈으로 왕복 이동 — 아래 원통이 돌면 꼭대기의 비스듬한 홈이 좌우로 오가고, 홈에 끼인 빨간 핀이
// 위 축과 드럼을 함께 옆으로 밀었다 당긴다(위 축·드럼은 돌지 않고 미끄러지기만 함). 아래 축 각만 일정 회전, 나머지는 닫힌 식.
// 설계표 docs/mm507-sheets/362.md · 키트 kit/k362.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { brass, darkSteel, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';
import { K362, grooveCylinder362, state362, type State362 } from '../kit/k362';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const ZC = K362.ZC;

/** x 축 관(안 rIn, 바깥 rOut, x0~x1), 축 중심 (·, y, ZC) */
function xTube(rIn: number, rOut: number, x0: number, x1: number, y: number, c = 0): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, x0, x1, c), 64);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, y, ZC);
  return g;
}

/** x 축 둥근 막대 */
function xRod(r: number, x0: number, x1: number, c0 = 0, c1 = 0): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, x0, x1, c0, c1), 48);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 기둥: x0~x1, y 0.18~yTop, z 0.17~0.37, 축 구멍(반지름 0.037) 여러 개 */
function post(x0: number, x1: number, yTop: number, holes: number[], name: string): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-0.37, 0.18);
  s.lineTo(-0.17, 0.18);
  s.lineTo(-0.17, yTop);
  s.lineTo(-0.37, yTop);
  s.closePath();
  for (const y of holes) s.holes.push(circlePath(-ZC, y, 0.037));
  const g = extrude(s, x1 - x0, 0, 32);
  g.rotateY(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  const m = mesh(g, wood(0x7a5a3a));
  m.name = name;
  return m;
}

export default function buildM362(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 고정: 기둥 셋 · 부시 여섯 ──
  g.add(post(-0.815, -0.655, 1.48, [K362.YU], 'postL'));
  g.add(post(0.07, 0.245, 1.48, [K362.YU, K362.YL], 'postM'));
  g.add(post(0.73, 0.875, 0.94, [K362.YL], 'postR'));
  const bushUp = merge([
    xTube(0.037, 0.07, -0.835, -0.815, K362.YU),
    xTube(0.037, 0.07, -0.655, -0.635, K362.YU),
    xTube(0.037, 0.07, 0.05, 0.07, K362.YU),
    xTube(0.037, 0.07, 0.245, 0.265, K362.YU)
  ]);
  const bushUpper = mesh(bushUp, brass());
  bushUpper.name = 'bushesUpper';
  const bushLow = merge([
    xTube(0.037, 0.07, 0.05, 0.07, K362.YL),
    xTube(0.037, 0.07, 0.245, 0.265, K362.YL),
    xTube(0.037, 0.07, 0.71, 0.73, K362.YL),
    xTube(0.037, 0.07, 0.875, 0.895, K362.YL)
  ]);
  const bushLower = mesh(bushLow, brass());
  bushLower.name = 'bushesLower';
  g.add(bushUpper, bushLower);

  // ── 위 축 묶음(돌지 않고 옆으로만) ──
  const upper = new THREE.Group();
  upper.name = 'upperGroup';
  const upperShaft = mesh(xRod(0.035, -1.142, 0.488, 0.003, 0.003), steel());
  upperShaft.name = 'upperShaft';
  upperShaft.position.set(0, K362.YU, ZC);
  const drum = mesh(
    merge([
      xTube(0.035, 0.52, -0.607, -0.233, K362.YU),
      xTube(0.035, 0.5, -0.627, -0.607, K362.YU),
      xTube(0.035, 0.5, -0.233, -0.213, K362.YU)
    ]),
    wood(0xc89a5a)
  );
  drum.name = 'drum';
  const drumRim = mesh(merge([xTube(0.5, 0.525, -0.627, -0.607, K362.YU), xTube(0.5, 0.525, -0.233, -0.213, K362.YU)]), darkSteel());
  drumRim.name = 'drumRim';
  const pinGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.31, 32);
  pinGeo.translate(K362.PIN_X0, 1.345, ZC);
  const pinHead = new THREE.SphereGeometry(0.035, 24, 16);
  pinHead.translate(K362.PIN_X0, 1.505, ZC);
  const pin = mesh(merge([pinGeo, pinHead]), paint(0xd8432f));
  pin.name = 'pin';
  const collarGeo = lathe(tubeProfile(0.025, 0.045, 1.29, 1.315), 40);
  collarGeo.translate(K362.PIN_X0, 0, ZC);
  const collar = mesh(collarGeo, steel());
  collar.name = 'pinCollar';
  upper.add(upperShaft, drum, drumRim, pin, collar);
  g.add(upper);

  // ── 아래 축 + 홈 원통(돎) ──
  const lower = mesh(xRod(0.035, -0.03, 0.95, 0.003, 0.003), steel());
  lower.name = 'lowerShaft';
  lower.position.set(0, K362.YL, ZC);
  const collars = mesh(
    merge([
      lathe(tubeProfile(0.035, 0.06, 0.03, 0.05), 48).rotateZ(-Math.PI / 2),
      lathe(tubeProfile(0.035, 0.06, 0.895, 0.915), 48).rotateZ(-Math.PI / 2)
    ]),
    steel()
  );
  collars.name = 'shaftCollars';
  const cyl = grooveCylinder362();
  lower.add(collars, cyl);
  g.add(lower);

  // ── 회전 화살표 · 이름표 ──
  const arr = rotArrow(0.15, true);
  arr.position.set(0.95, 0.4, 0.7);
  g.add(arr);
  g.add(
    leaderTo(tag('드럼', v3(-1.25, 2.05, 0.7)), 'drum'),
    leaderTo(tag('위 축', v3(-1.4, 1.55, 0.7)), 'upperShaft'),
    leaderTo(tag('축 끝 핀', v3(0.95, 1.95, 0.7)), 'pin'),
    leaderTo(tag('비스듬한 홈', v3(1.12, 1.45, 0.7)), 'grooveFace'),
    leaderTo(tag('아래 원통', v3(1.12, 0.95, 0.7)), 'grooveCylinder'),
    leaderTo(tag('아래 축', v3(1.2, 0.5, 0.7)), 'lowerShaft'),
    leaderTo(tag('기둥', v3(-1.35, 0.5, 0.7)), 'postL')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State362 = state362(0);
  const apply = (): void => {
    st = state362(t);
    lower.rotation.x = st.theta;
    upper.position.x = st.v;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.0, 1.25, 4.7], target: [-0.05, 1.0, 0.27] },
    notes: () => {
      const deg = (((st.theta * 180) / Math.PI) % 360 + 360) % 360;
      return [
        { label: '아래 축 각', value: deg.toFixed(0) + '°' },
        { label: '위 축 밀림', value: st.v.toFixed(3) },
        { label: '원리', value: '핀 x = 0.486 − 0.128·cos(각) — 비스듬한 평면 홈이 꼭대기에서 좌우로 오감' },
        { label: '메모', value: '아래 원통이 돌면 비스듬한 홈이 꼭대기에서 좌우로 오가고, 홈에 끼인 핀이 위 축과 드럼을 함께 옆으로 밀었다 당긴다' },
        { label: '메모', value: '핀이 축에 박혀 있어 위 축과 드럼은 돌지 않고 옆으로만 오간다. 깊이 한계 때문에 판화를 줄였고, 드럼이 기둥에 닿지 않게 왼쪽으로 조금 옮겼다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
