// 361 핀 클러치 풀리 — 위 축(크랭크·손바퀴)이 늘 돌고 열린 벨트가 아래 축에 헐겁게 낀 풀리를 늘 돌린다.
// 레버로 풀리를 왼쪽으로 밀면 풀리 옆면 핀(빨강)이 아래 축 핀(노랑)의 길로 들어가 그 핀을 뒤에서 밀어 아래 축이 함께 돈다.
// 오른쪽으로 당기면 두 핀이 길이 방향으로 비켜나 아래 축은 멈춘다. 아래 축 각은 핀 접촉식으로만 정한다.
// 설계표 docs/mm507-sheets/361.md · 키트 kit/k361.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Belt, carryTags, displayStand, leaderTo, openBeltPath, rotArrow, tag } from '../kit';
import { K361, bush361, lever361, lowerPulleyProfile361, pulleyPinGeo361, shaftPinGeo361, state361, upperPulleyProfile361, xExt361, xLathe361, type State361 } from '../kit/k361';
import { castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { merge, mesh, rodProfile, stadiumShape, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const ZC = K361.ZC;
const RB = 0.406; // 벨트 중심 반지름 = 면 0.40 + 두께 절반 0.006

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

export default function buildM361(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 기둥 둘 · 위 가로대 ──
  const woodMat = wood(0x7a5a3a);
  for (const [nm, x0, x1] of [['postL', -1.1, -0.84], ['postR', 0.84, 1.1]] as const) {
    const post = mesh(box(x0, x1, 0.18, 3.05, 0.15, 0.41), woodMat);
    post.name = nm;
    g.add(post);
  }
  const topBar = mesh(box(-1.1, 1.1, 3.05, 3.13, 0.15, 0.41), woodMat);
  topBar.name = 'topBar';
  g.add(topBar);

  // ── 축받이 부시 여덟 ──
  for (const [yy, rIn, rOut] of [[K361.YU, 0.047, 0.09], [K361.YL, 0.052, 0.1]] as const) {
    for (const x0 of [-1.13, -0.84, 0.81, 1.1]) {
      const b = bush361(rIn, rOut, x0);
      b.name = 'bush';
      b.position.set(0, yy, ZC);
      g.add(b);
    }
  }

  // ── 위 축(+ 손바퀴 · 위 풀리 · 크랭크) ──
  const upperAxis = new THREE.Group();
  upperAxis.name = 'upperAxis';
  upperAxis.position.set(0, K361.YU, ZC);
  g.add(upperAxis);
  const upperShaft = mesh(xLathe361(rodProfile(0.045, -1.6, 1.22, 0.003, 0.003), 48), steel());
  upperShaft.name = 'upperShaft';
  upperAxis.add(upperShaft);
  for (const [nm, x0, x1] of [['upperCollarL', -1.17, -1.13], ['upperCollarR', 1.13, 1.16]] as const) {
    const c = mesh(xLathe361(rodProfile(0.08, x0, x1, 0.003, 0.003), 48), steel());
    c.name = nm;
    upperAxis.add(c);
  }
  // 손바퀴: 테 + 바퀴살 넷 + 통
  const hwParts: THREE.BufferGeometry[] = [
    xLathe361(tubeProfile(0.42, 0.5, -1.44, -1.36, 0.004), 64),
    xLathe361(tubeProfile(0.045, 0.09, -1.46, -1.3, 0.003), 48)
  ];
  for (let k = 0; k < 4; k++) {
    const sp = box(-1.425, -1.375, 0.08, 0.43, -0.025, 0.025);
    sp.rotateX(k * 90 * DEG);
    hwParts.push(sp);
  }
  const handwheel = mesh(merge(hwParts), castIron());
  handwheel.name = 'handwheel';
  upperAxis.add(handwheel);
  const nut = mesh(xLathe361(rodProfile(0.06, -1.62, -1.58, 0.004, 0.004), 6), darkSteel());
  nut.name = 'wheelNut';
  upperAxis.add(nut);
  // 위 풀리
  const upperPulley = mesh(xLathe361(upperPulleyProfile361(), 72), paint(0x8a9bb0));
  upperPulley.name = 'upperPulley';
  upperAxis.add(upperPulley);
  // 크랭크 팔 + 손잡이 핀 + 손잡이(축 좌표 y −0.42)
  const crankArm = mesh(xExt361(stadiumShape(0, 0, -0.42, 0, 0.08), 1.16, 1.2), steel());
  crankArm.name = 'crankArm';
  upperAxis.add(crankArm);
  const hPinGeo = xLathe361(rodProfile(0.02, 1.19, 1.3), 24);
  hPinGeo.translate(0, -0.42, 0);
  const handlePin = mesh(hPinGeo, steel());
  handlePin.name = 'handlePin';
  upperAxis.add(handlePin);
  const hGeo = xLathe361(rodProfile(0.04, 1.22, 1.36, 0.004, 0.004), 32);
  hGeo.translate(0, -0.42, 0);
  const crankHandle = mesh(hGeo, wood(0xb08850));
  crankHandle.name = 'crankHandle';
  upperAxis.add(crankHandle);

  // ── 아래 축(+ 축 핀) ──
  const lowerAxis = new THREE.Group();
  lowerAxis.name = 'lowerAxis';
  lowerAxis.position.set(0, K361.YL, ZC);
  g.add(lowerAxis);
  const lowerShaft = mesh(xLathe361(rodProfile(0.05, -1.22, 1.22, 0.003, 0.003), 48), steel());
  lowerShaft.name = 'lowerShaft';
  lowerAxis.add(lowerShaft);
  for (const [nm, x0, x1] of [['lowerCollarL', -1.17, -1.13], ['lowerCollarR', 1.13, 1.17]] as const) {
    const c = mesh(xLathe361(rodProfile(0.09, x0, x1, 0.003, 0.003), 48), steel());
    c.name = nm;
    lowerAxis.add(c);
  }
  const shaftPin = mesh(shaftPinGeo361(), paint(0xf2b619));
  shaftPin.name = 'shaftPin';
  lowerAxis.add(shaftPin);

  // ── 아래 풀리(축에 헐겁게, 길이 방향으로 밀림) + 풀리 핀 ──
  const lowerPulleyGroup = new THREE.Group();
  lowerPulleyGroup.name = 'lowerPulleyGroup';
  lowerPulleyGroup.position.set(0, K361.YL, ZC);
  g.add(lowerPulleyGroup);
  const lowerPulley = mesh(xLathe361(lowerPulleyProfile361(), 72), paint(0x3f7fc0));
  lowerPulley.name = 'lowerPulley';
  lowerPulleyGroup.add(lowerPulley);
  const pulleyPin = mesh(pulleyPinGeo361(), paint(0xd8432f));
  pulleyPin.name = 'pulleyPin';
  lowerPulleyGroup.add(pulleyPin);

  // ── 벨트(열린 평벨트, 풀리와 함께 x 로 옮겨 감) ──
  const path2 = openBeltPath([ZC, K361.YU], RB, [ZC, K361.YL], RB, 32);
  const wd = path2.map(() => v(1, 0, 0));
  const beltPts = (xb: number): THREE.Vector3[] => {
    const pts = path2.map((p) => v(xb, p[1], p[0]));
    carryTags(path2, pts, (a, b) => v(xb, b, a));
    return pts;
  };
  const belt = new Belt(beltPts(-0.16), { style: 'flat', width: 0.1, thickness: 0.012, closed: true, marks: 4, widthDirs: wd });
  belt.group.name = 'beltGroup';
  const beltStrip = belt.group.children[0] as THREE.Mesh;
  beltStrip.name = 'beltStrip';
  (beltStrip.material as THREE.MeshStandardMaterial).color.set(0x6b4a2a);
  g.add(belt.group);

  // ── 레버(피벗 핀에 걸림) + 피벗 핀 ──
  const leverRoot = lever361();
  leverRoot.position.set(K361.PIVOT[0], K361.PIVOT[1], 0);
  g.add(leverRoot);
  const studShaft = xLathe361(rodProfile(0.02, 0, 0.195), 24);
  studShaft.rotateY(-Math.PI / 2); // +x → +z
  studShaft.translate(0, 0, 0.4);
  const studHead = xLathe361(rodProfile(0.035, 0, 0.02, 0.003, 0.003), 32);
  studHead.rotateY(-Math.PI / 2);
  studHead.translate(0, 0, 0.58);
  const pivotStud = mesh(merge([studShaft, studHead]), steel());
  pivotStud.name = 'pivotStud';
  pivotStud.position.set(K361.PIVOT[0], K361.PIVOT[1], 0);
  g.add(pivotStud);

  // ── 회전 화살표 · 이름표 ──
  const arrow = rotArrow(0.2, true);
  arrow.rotation.y = Math.PI / 2; // 회전축 z → x
  arrow.position.set(1.45, 2.95, 0.6);
  g.add(arrow);
  g.add(
    leaderTo(tag('손바퀴', v(-2.05, 2.95, 0.8)), 'handwheel'),
    leaderTo(tag('위 풀리', v(-1.75, 2.05, 0.8)), 'upperPulley'),
    leaderTo(tag('벨트', v(-1.8, 1.6, 0.8)), 'beltStrip'),
    leaderTo(tag('아래 축 핀', v(-1.8, 1.15, 0.8)), 'shaftPin'),
    leaderTo(tag('풀리 옆면 핀', v(-1.6, 0.62, 0.8)), 'pulleyPin'),
    leaderTo(tag('헐거운 풀리', v(-0.95, 0.22, 0.8)), 'lowerPulley'),
    leaderTo(tag('레버', v(1.45, 0.75, 0.8)), 'lever'),
    leaderTo(tag('포크 핀', v(1.45, 1.25, 0.8)), 'shoePin'),
    leaderTo(tag('아래 축', v(1.5, 0.3, 0.8)), 'lowerShaft'),
    leaderTo(tag('크랭크 손잡이', v(1.3, 3.15, 0.8)), 'crankHandle')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State361 = state361(0);
  const apply = (): void => {
    st = state361(t);
    upperAxis.rotation.x = st.phiP;
    lowerPulleyGroup.position.x = st.u;
    lowerPulleyGroup.rotation.x = st.phiP;
    lowerAxis.rotation.x = st.phiS;
    leverRoot.rotation.z = st.alpha;
    belt.setPath(beltPts(-0.16 + st.u), wd);
    belt.setOffset(-st.phiP * RB);
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.9, 2.0, 6.6], target: [-0.1, 1.62, 0.28] },
    notes: () => [
      { label: '상태', value: st.engaged ? '연결 — 풀리 핀이 축 핀을 밂' : '끊김 — 풀리만 돎' },
      { label: '풀리 밀림', value: st.u.toFixed(3) },
      { label: '레버 각', value: deg(st.alpha).toFixed(1) + '°' },
      { label: '아래 축 각', value: ((((deg(st.phiS) % 360) + 360) % 360)).toFixed(0) + '°' },
      { label: '메모', value: '레버로 풀리를 왼쪽으로 밀면 풀리 옆면 핀이 아래 축 핀의 길로 들어가 그 핀을 밀어 아래 축이 함께 돈다. 오른쪽으로 당기면 두 핀이 길이 방향으로 비켜나 아래 축은 멈춘다' },
      { label: '메모', value: '판화의 레버는 홈 앞을 지나기만 해서 레버 뒤에 홈 속으로 들어가는 핀을 더했다. 깊이와 움직임 틈 때문에 손바퀴를 줄이고 풀리 통을 길게 했으며, 밀려난 풀리를 벨트가 따라가도록 위 풀리 면을 넓혔다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
