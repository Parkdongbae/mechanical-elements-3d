// 359 원시적인 활비비 드릴 — 막대(오르내림만)에 묶인 끈이 스핀들을 번갈아 반대로 감고 푼다. 끈 길이 보존으로 축 각을 정한다.
// 설계표 docs/mm507-sheets/359.md · 키트 kit/k359.ts. 입력은 막대 높이 하나(4 초 주기), 나머지는 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, tag } from '../kit';
import { K359, cordPoints359, drillBit359, flywheel359, holeDepth359, state359 } from '../kit/k359';
import { brass, darkSteel, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const PI = Math.PI;
const deg = (r: number): number => (r * 180) / PI;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM359(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  const ZC = K359.ZC;
  g.add(displayStand());

  // ── 나무 토막: 아랫 몸통 + 구멍 뚫린 윗 판(두께 0.12). 구멍 안쪽은 짙은 관·바닥 원판이 깊이만큼 보이게 ──
  const RH = 0.04; // 판 구멍 반지름(날 몸통 0.036 보다 0.004 큼)
  const slabSh = new THREE.Shape();
  slabSh.moveTo(-0.3, -0.2);
  slabSh.lineTo(0.3, -0.2);
  slabSh.lineTo(0.3, 0.2);
  slabSh.lineTo(-0.3, 0.2);
  slabSh.closePath();
  slabSh.holes.push(circlePath(0, 0, RH));
  const slab = extrude(slabSh, 0.12, 0, 40).rotateX(PI / 2);
  slab.translate(0, 0.3, ZC);
  const body = new THREE.BoxGeometry(0.6, 0.06, 0.4).translate(0, 0.21, ZC);
  const block = mesh(merge([body, slab]), wood(0x8a6a44));
  block.name = 'workBlock';
  g.add(block);
  const holeCol = paint(0x2a1d12);
  // 구멍 벽: 높이 1 짜리 관(안 0.038 · 바깥 0.0415 는 판 속에 묻힘) — scale.y 로 깊이만큼 늘림
  const wallGeo = lathe([[0.038, 0], [0.0415, 0], [0.0415, 1], [0.038, 1], [0.038, 0]], 40, 0, 2 * PI, 60);
  const holeWall = mesh(wallGeo, holeCol);
  holeWall.name = 'holeWall';
  holeWall.position.set(0, 0, ZC);
  const holeFloor = mesh(new THREE.CylinderGeometry(0.0375, 0.0375, 0.002, 40).translate(0, -0.001, 0), holeCol);
  holeFloor.name = 'holeFloor';
  holeFloor.position.set(0, 0, ZC);
  // 톱밥 둔덕(밝은 나무색): 깊이에 따라 폭·높이가 커짐 — 매 프레임 다시 만듦(가벼운 회전체)
  const sawdust = mesh(new THREE.BufferGeometry(), wood(0xd8b980));
  sawdust.name = 'sawdust';
  sawdust.position.set(0, 0, ZC);
  g.add(holeWall, holeFloor, sawdust);
  const SURF = 0.36;
  let sawK = -1;
  const buildSawdust = (k: number): void => {
    const r0 = 0.0405;
    const r1 = r0 + 0.006 + 0.022 * k;
    const yt = SURF + 0.006 + 0.007 * k;
    const prof: [number, number][] = [
      [r0, SURF - 0.003],
      [r1, SURF - 0.003],
      [r1 - 0.002, SURF + 0.002],
      [r0 + (r1 - r0) * 0.4, yt],
      [r0, yt - 0.002],
      [r0, SURF - 0.003]
    ];
    sawdust.geometry.dispose();
    sawdust.geometry = lathe(prof, 36, 0, 2 * PI, 60);
  };

  // ── 움직이는 한 덩어리(rig): 날이 파고든 깊이만큼 스핀들·플라이휠·막대·안내 고리가 함께 내려간다 ──
  const rig = new THREE.Group();
  rig.name = 'rig';
  g.add(rig);

  // ── 스핀들 묶음(위치 (0,0,ZC), rotation.y = φ) ──
  const spindle = new THREE.Group();
  spindle.name = 'spindle';
  spindle.position.set(0, 0, ZC);
  const shaft = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.41, 40), wood(0x6b4a2a));
  shaft.name = 'spindleShaft';
  shaft.position.y = 0.6 + 1.41 / 2;
  const cap = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 32), steel());
  cap.position.y = 2.015;
  const hole = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.084, 16).rotateZ(PI / 2), darkSteel());
  hole.position.y = K359.YH;
  const flywheel = flywheel359();
  const socket = mesh(lathe(tubeProfile(0.0395, 0.06, 0.56, 0.64, 0.003), 40), brass());
  socket.name = 'socket';
  const bit = drillBit359();
  spindle.add(shaft, cap, hole, flywheel, socket, bit);
  rig.add(spindle);

  // ── 가로 막대(돌지 않음, position.y = y_e). 구멍 반지름 0.046 이 막대 폭보다 커서 가운데에 반지름 0.075 원판 덧댐 ──
  const barSh = new THREE.Shape();
  const a0 = Math.asin(0.025 / 0.075);
  const xs = Math.sqrt(0.075 * 0.075 - 0.025 * 0.025);
  barSh.moveTo(-0.5, -0.025);
  barSh.lineTo(-xs, -0.025);
  barSh.absarc(0, 0, 0.075, PI + a0, 2 * PI - a0, false);
  barSh.lineTo(0.5, -0.025);
  barSh.lineTo(0.5, 0.025);
  barSh.lineTo(xs, 0.025);
  barSh.absarc(0, 0, 0.075, a0, PI - a0, false);
  barSh.lineTo(-0.5, 0.025);
  barSh.closePath();
  barSh.holes.push(circlePath(0, 0, 0.046));
  const barGeo = extrude(barSh, 0.04, 0, 48).rotateX(PI / 2);
  barGeo.translate(0, -0.032, 0);
  const crossBar = mesh(barGeo, wood(0xb08850));
  crossBar.name = 'crossBar';
  const barGroup = new THREE.Group();
  barGroup.name = 'barGroup';
  barGroup.position.set(0, 0.92, ZC);
  barGroup.add(crossBar);
  for (const sx of [-1, 1]) {
    const knob = mesh(new THREE.SphereGeometry(0.015, 16, 12), brass());
    knob.position.set(sx * 0.47, -0.064, 0);
    const eye = mesh(new THREE.TorusGeometry(0.012, 0.004, 10, 24), steel());
    eye.position.set(sx * 0.45, 0, 0);
    barGroup.add(knob, eye);
  }
  rig.add(barGroup);

  // ── 끈 ──
  const rope = new Rope(0.008);
  rope.group.name = 'cordGroup';
  (rope as unknown as { mat: THREE.MeshStandardMaterial }).mat.color.set(0xefe2b8); // 밝은 끈(나무 판과 구분)
  g.add(rope.group);
  let named = false;

  // ── 위 안내 고리 + 팔(고정). 팔은 z −0.30 ~ ZC − 0.07, 끝 0.005 는 고리에 박힘 ──
  const ringGeo = lathe(tubeProfile(0.041, 0.075, 1.94, 2.0, 0.003), 48).translate(0, 0, ZC);
  const armEnd = ZC - 0.07 + 0.005;
  const armGeo = new THREE.BoxGeometry(0.06, 0.06, armEnd + 0.3).translate(0, 1.97, (armEnd - 0.3) / 2);
  const guide = mesh(merge([ringGeo, armGeo]), paint(0x55606b));
  guide.name = 'topGuide';
  rig.add(guide);

  // ── 위아래 화살표(누를 때 아래, 놓을 때 위) ──
  const arrow = new THREE.Group();
  const shaftA = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 16), glow(0xe03020, 1));
  const head = mesh(new THREE.ConeGeometry(0.035, 0.07, 20), glow(0xe03020, 1));
  head.position.y = -0.095;
  arrow.add(shaftA, head);
  arrow.position.set(-0.62, 1.2, ZC);
  g.add(arrow);

  g.add(
    leaderTo(tag('막대', v(-0.95, 1.38, 0.3)), 'crossBar'),
    leaderTo(tag('끈', v(0.88, 1.78, 0.3)), 'cord'),
    leaderTo(tag('플라이휠', v(0.78, 0.52, 0.3)), 'flywheel'),
    leaderTo(tag('드릴 축', v(0.72, 2.05, 0.3)), 'spindleShaft'),
    leaderTo(tag('드릴 날', v(-0.62, 0.52, 0.3)), 'drillBit'),
    leaderTo(tag('나무', v(-0.62, 0.12, 0.3)), 'workBlock'),
    leaderTo(tag('안내 고리', v(-0.66, 2.1, 0.3)), 'topGuide')
  );

  let st = state359(0);
  const apply = (): void => {
    st = state359(t);
    const d = holeDepth359(t);
    const dy = d - K359.D0; // 날이 내려간 거리
    rig.position.y = -dy;
    spindle.rotation.y = st.phi;
    barGroup.position.y = st.ye;
    rope.setPath(cordPoints359(st.phi, st.psi, st.s, st.ye, dy));
    // 구멍: 바닥은 날 끝 아래 0.003, 벽은 바닥에서 윗면 바로 밑(0.002)까지
    const yb = SURF - d;
    holeFloor.position.y = yb;
    holeWall.position.y = yb - 0.002;
    holeWall.scale.y = SURF - 0.002 - yb + 0.002;
    const k = Math.min(1, (d - K359.D0) / K359.DMAX);
    if (Math.abs(k - sawK) > 0.004) {
      buildSawdust(k);
      sawK = k;
    }
    if (!named) {
      rope.group.children[0]!.name = 'cord';
      named = true;
    }
    const press = (((t % 2) + 2) % 2) < 1;
    arrow.scale.y = press ? 1 : -1;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.6, 1.5, 3.95], target: [0, 1.1, 0.275] },
    notes: () => [
      { label: '막대 높이', value: st.ye.toFixed(3) },
      { label: '축 각', value: deg(st.phi).toFixed(0) + '°' },
      { label: '감긴 끈', value: (st.psi / (2 * PI)).toFixed(2) + ' 바퀴' },
      { label: '구멍 깊이', value: holeDepth359(t).toFixed(3) },
      { label: '도는 방향', value: st.omega < 0 ? '시계(위에서)' : '반시계(위에서)' },
      { label: '메모', value: '막대를 누르면 끈이 풀리며 축이 돌고, 다 풀린 뒤에도 무거운 플라이휠의 관성으로 같은 방향으로 계속 돌아 끈을 반대로 감으며 막대를 끌어올린다 — 그래서 누를 때마다 도는 방향이 바뀐다' },
      { label: '메모', value: '플라이휠의 관성(무게)은 계산하지 않고, 끈 길이가 늘 같다는 조건으로만 축 각을 정했다. 끈 한 가닥은 한 번 누를 때 약 1.5 바퀴 감기고, 두 가닥이 반 바퀴 어긋나 겹쳐 판화처럼 3 바퀴 줄무늬로 보인다' }
      ,
      { label: '메모', value: '드릴 날은 뾰족한 끝으로 나무를 파고들어, 한 주기마다 조금씩 깊어져 다섯 주기 만에 가장 깊어진 뒤 그대로 유지한다 — 날과 함께 축·플라이휠·막대가 내려가고 구멍 둘레에 톱밥이 쌓인다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
