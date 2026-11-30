// 331 홈 십자머리 기관 — 플라이휠의 크랭크 핀 상자가 십자머리 가로 홈 속을 좌우로 미끄러지고,
// 십자머리는 기둥 안내 사이에서 위아래로만 움직인다(세로 스카치 요크). 크랭크 각만 일정 회전, 나머지는 닫힌 식.
// 설계표 docs/mm507-sheets/331.md · 키트 kit/k331.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { bronze, brass, castIron, darkSteel, ghost, paint, steel } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { K331, crossHead331, pillar331, state331, type State331 } from '../kit/k331';
import { zExt, zHex, zTube } from '../kit/k326';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const ZC = 0.06;

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** z 축 둥근 막대 z0~z1 (앞 끝 모따기 c1) */
function zPin(r: number, z0: number, z1: number, c1: number): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, z0, z1, 0, c1), 32);
  g.rotateX(Math.PI / 2);
  return g;
}

/** 크랭크 팔: 원(0.09) + 막대(반폭 0.065) + 원(0.07) 의 합친 윤곽, 구멍 둘 */
function crankArmShape(): THREE.Shape {
  const R0 = 0.09;
  const R1 = 0.07;
  const w = 0.065;
  const xa = Math.sqrt(R0 * R0 - w * w);
  const xb = 0.25 - Math.sqrt(R1 * R1 - w * w);
  const a1 = Math.asin(w / R1);
  const a0 = Math.atan2(w, xa);
  const s = new THREE.Shape();
  s.moveTo(xa, w);
  s.lineTo(xb, w);
  s.absarc(0.25, 0, R1, a1, -a1, true);
  s.lineTo(xa, -w);
  s.absarc(0, 0, R0, -a0, a0 - 2 * Math.PI, true);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.05), circlePath(0.25, 0, 0.045));
  return s;
}

/** 버팀대 둘(폭 0.06, 끝은 x ±0.45 에서 세로로 자름, 엇갈림에 축 구멍) */
function braceShapes(): THREE.Shape[] {
  const out: THREE.Shape[] = [];
  for (const sg of [1, -1]) {
    const xL = -0.45;
    const xR = 0.45;
    const yAt = (x: number): number => 2.6 - ((x * sg + 0.45) / 0.9) * 1.3;
    const h = (0.03 * Math.hypot(0.9, 1.3)) / 0.9;
    const pts: V2[] = [[xL, yAt(xL) + h], [xR, yAt(xR) + h], [xR, yAt(xR) - h], [xL, yAt(xL) - h]];
    const s = shapeFrom(pts);
    s.holes.push(circlePath(0, 1.95, 0.052));
    out.push(s);
  }
  return out;
}

/** 박공 윤곽 + 구름 구멍 */
function pedimentShape(): THREE.Shape {
  const s = shapeFrom([[-0.56, 2.755], [-0.3, 2.86], [0, 2.915], [0.3, 2.86], [0.56, 2.755]]);
  const hole = new THREE.Path();
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const x = 0.14 * Math.cos(a);
    const y = 2.83 + 0.04 * Math.sin(a);
    if (k === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  s.holes.push(hole);
  return s;
}

export default function buildM331(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);

  // ── 고정: 기둥 둘(홈 안내 D)·들보·박공·버팀대 ──
  const pillarR = pillar331(1, frameMat);
  const pillarL = pillar331(-1, frameMat);
  g.add(pillarR, pillarL);
  g.add(box(-0.62, 0.62, 2.63, 2.755, -0.165, 0.16, frameMat, 'entablature'));
  const ped = mesh(zExt(pedimentShape(), -0.02, 0.14, 0), frameMat);
  ped.name = 'pediment';
  g.add(ped);
  const braces = mesh(merge([zExt(braceShapes(), -0.165, -0.125, 0), zTube(0.052, 0.11, -0.165, -0.125, 0, 48).translate(0, 1.95, 0)]), frameMat);
  braces.name = 'braces';
  g.add(braces);

  // ── 고정: 실린더(축 (0,·,0.06)) ──
  const place = (m: THREE.Mesh, name: string): THREE.Mesh => {
    m.name = name;
    m.position.set(0, 0, ZC);
    g.add(m);
    return m;
  };
  const wall = place(mesh(lathe(tubeProfile(0.17, 0.2, 0.4, 1.26), 64), ghost(0x9fb4c8, 0.35)), 'cylinder');
  wall.castShadow = false;
  place(mesh(lathe(tubeProfile(0.032, 0.22, 1.26, 1.32, 0.008), 64), castIron()), 'cylTop');
  place(mesh(lathe(tubeProfile(0.032, 0.07, 1.32, 1.42, 0.006), 40), bronze()), 'gland');
  place(mesh(lathe(rodProfile(0.22, 0.34, 0.4, 0, 0.008), 64), castIron()), 'cylBottom');
  g.add(box(-0.24, 0.24, 0.18, 0.34, -0.14, 0.26, castIron(), 'cylStand'));

  // ── 크랭크 묶음(그룹 안은 크랭크 축 중심 로컬, 한 몸으로 돎) ──
  const crank = new THREE.Group();
  crank.name = 'crankGroup';
  crank.position.set(K331.C[0], K331.C[1], 0);
  const shaft = shaftZ(0, 0, -0.04, 0.05);
  shaft.name = 'crankShaft';
  const rim = mesh(lathe(tubeProfile(1.0, 1.07, -0.198, -0.168, 0.008), 96).rotateX(Math.PI / 2), castIron());
  rim.name = 'flywheelRim';
  const spokeGeos: THREE.BufferGeometry[] = [];
  for (const deg of [0, 90, 180, 270]) {
    const b = new THREE.BoxGeometry(0.905, 0.07, 0.023);
    b.translate(0.1 + 0.905 / 2, 0, -0.1835);
    b.rotateZ((deg * Math.PI) / 180);
    spokeGeos.push(b);
  }
  const spokes = mesh(merge(spokeGeos), castIron());
  spokes.name = 'flywheelSpokes';
  const hub = mesh(zTube(0.051, 0.12, -0.198, -0.168, 0, 48), castIron());
  hub.name = 'flywheelHub';
  const mark = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.002), paint(0xf2b619));
  mark.name = 'flywheelMark';
  mark.position.set(1.035, 0, -0.1675);
  const arm = mesh(zExt(crankArmShape(), -0.1175, -0.0625, 0.003), steel());
  arm.name = 'crankArm';
  const pin = mesh(zPin(0.045, -0.1175, 0.175, 0.008), steel());
  pin.name = 'wristPin';
  pin.position.set(0.25, 0, 0);
  const collar = mesh(zTube(0.045, 0.065, -0.0625, -0.002, 0, 40), steel());
  collar.name = 'wristCollar';
  collar.position.set(0.25, 0, 0);
  const nut = mesh(zHex(0.07, 0.13, 0.16, 0.045), darkSteel());
  nut.name = 'wristNut';
  nut.position.set(0.25, 0, 0);
  crank.add(shaft, rim, spokes, hub, mark, arm, pin, collar, nut);
  g.add(crank);

  // ── 십자머리 A(가로 홈) + 막대 소켓 ──
  const crossHead = mesh(zExt(crossHead331(), 0, 0.12, 0.008), steel());
  crossHead.name = 'crossHead';
  g.add(crossHead);
  const socket = mesh(lathe(rodProfile(0.06, -0.23, -0.16), 40), steel());
  socket.name = 'rodSocket';
  socket.position.set(0, 0, ZC);
  g.add(socket);

  // ── 저널 상자 B(청동, 돌지 않음) + 기름 구멍 표시 ──
  const blockShape = shapeFrom([
    [-K331.BLOCK_HW, -K331.BLOCK_HH],
    [K331.BLOCK_HW, -K331.BLOCK_HH],
    [K331.BLOCK_HW, K331.BLOCK_HH],
    [-K331.BLOCK_HW, K331.BLOCK_HH]
  ]);
  blockShape.holes.push(circlePath(0, 0, 0.047));
  const block = mesh(zExt(blockShape, 0, 0.13, 0.008), bronze());
  block.name = 'slideBlock';
  const oil = mesh(zPin(0.012, 0.13, 0.132, 0), darkSteel());
  oil.name = 'oilHole';
  oil.position.set(0, 0.06, 0);
  block.add(oil);
  g.add(block);

  // ── 피스톤 막대·피스톤 ──
  const pistonRod = mesh(lathe(rodProfile(0.03, -1.08, -0.17), 32), steel());
  pistonRod.name = 'pistonRod';
  pistonRod.position.set(0, 0, ZC);
  g.add(pistonRod);
  const piston = mesh(lathe(rodProfile(0.168, -1.14, -1.08, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  piston.position.set(0, 0, ZC);
  g.add(piston);

  // ── 회전 화살표 ──
  const arr = rotArrow(0.22, true);
  arr.position.set(0.8, 2.62, 0.2);
  g.add(arr);

  // ── 이름표 여덟(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('플라이휠', v(-1.72, 2.95, 0.35)), 'flywheelRim'),
    leaderTo(tag('십자머리 A', v(-1.82, 2.4, 0.35)), 'crossHead'),
    leaderTo(tag('크랭크 팔', v(-1.78, 1.9, 0.35)), 'crankArm'),
    leaderTo(tag('피스톤 막대 C', v(-1.72, 1.1, 0.35)), 'pistonRod'),
    leaderTo(tag('저널 상자 B', v(1.8, 2.5, 0.35)), 'slideBlock'),
    leaderTo(tag('크랭크 핀', v(1.78, 2.0, 0.35)), 'wristPin'),
    leaderTo(tag('기둥 안내 D', v(1.8, 1.5, 0.35)), 'pillarR'),
    leaderTo(tag('실린더', v(1.4, 0.75, 0.35)), 'cylinder')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State331 = state331(0);
  const apply = (): void => {
    st = state331(t);
    crank.rotation.z = st.theta;
    block.position.set(st.W[0], st.W[1], 0);
    for (const m of [crossHead, socket, pistonRod, piston]) m.position.y = st.Yc;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.62, 6.0], target: [0, 1.62, 0] },
    notes: () => {
      const deg = (((st.theta * 180) / Math.PI) % 360 + 360) % 360;
      return [
        { label: '크랭크 각', value: deg.toFixed(0) + '°' },
        { label: '십자머리 높이', value: st.Yc.toFixed(3) },
        { label: '상자 가로 위치', value: st.W[0].toFixed(3) },
        { label: '원리', value: '크랭크 핀의 상자가 십자머리 가로 홈 속을 좌우로 미끄러지고, 십자머리는 기둥 안내 사이에서 위아래로만 움직인다 — 높이 = 크랭크 반지름 × sin(각)' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
