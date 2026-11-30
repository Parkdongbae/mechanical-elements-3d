// 496 방적의 늘임과 꼬임 — 앞 롤러 B 가 뒤 롤러 A 보다 4 배 빨리 돌아 섬유 다발을 늘여 가늘게 하고,
// 플라이어가 돌며 실을 꼬아 플라이어보다 느린 보빈에 감는다. 입력은 A 아래 롤러 각 θA = −20°·t 하나.
// 설계표 docs/mm507-sheets/496.md · 키트 kit/k496.ts. 마디 자리는 모두 시간 t 만의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, shaftZ, tag } from '../kit';
import { K496, bobbin496, bead496, flyerGroup496, yarnFixed496 } from '../kit/k496';
import { brass, castIron, darkSteel, glow, paint, wood } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxAt(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 원기둥, z0 ~ z1 */
function cylZ(r: number, z0: number, z1: number, segs = 48): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 늘임 롤러 하나(그룹, 위치 = 축 자리) — 표시 막대와 흰 점이 앞면에 */
function roller(name: string, x: number, y: number, color: number): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, 0);
  const body = mesh(cylZ(0.155, -0.03, 0.43), paint(color));
  body.name = `${name}Body`;
  g.add(body);
  const bar = mesh(boxAt(0.055, 0.145, -0.014, 0.014, 0.428, 0.438), paint(0xf2b619));
  bar.name = `${name}Bar`;
  g.add(bar);
  const dot = mesh(cylZ(0.016, 0.428, 0.436, 20).translate(-0.11, 0, 0), paint(0xf4f4f0));
  dot.name = `${name}Dot`;
  g.add(dot);
  return g;
}

/** 직선 화살표(진짜 화살표 — kind 'arrow'). from → to, 끝 원뿔 포함 길이 */
function straightArrow(name: string, from: THREE.Vector3, to: THREE.Vector3): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const mat = glow(0x2fae5a, 0.8);
  const len = from.distanceTo(to);
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, len - 0.08, 12);
  shaft.translate(0, (len - 0.08) / 2, 0);
  const head = new THREE.ConeGeometry(0.035, 0.08, 16);
  head.translate(0, len - 0.04, 0);
  g.add(mesh(shaft, mat), mesh(head, mat));
  g.position.copy(from);
  g.quaternion.setFromUnitVectors(v(0, 1, 0), to.clone().sub(from).normalize());
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}

export default function buildM496(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 롤러 축 다섯 ──
  const axles: [string, number, number][] = [
    ['axleAL', 0.1, 2.619],
    ['axleAU', 0.1, 3.001],
    ['axleBL', 1.1, 2.637],
    ['axleBU', 1.1, 2.983],
    ['axleG', -1.2, 2.634]
  ];
  for (const [nm, x, y] of axles) {
    const a = shaftZ(x, y, 0.5, 0.035);
    a.name = nm;
    g.add(a);
  }

  // ── 늘임 롤러 넷 ──
  const rAL = roller('rollerAL', 0.1, 2.619, 0x2f6db5);
  const rAU = roller('rollerAU', 0.1, 3.001, 0x2f6db5);
  const rBL = roller('rollerBL', 1.1, 2.637, 0xc4472b);
  const rBU = roller('rollerBU', 1.1, 2.983, 0xc4472b);
  g.add(rAL, rAU, rBL, rBU);

  // ── 안내 롤러(보충) ──
  const guide = new THREE.Group();
  guide.name = 'guideRoller';
  guide.position.set(-1.2, 2.634, 0);
  const gMat = darkSteel();
  const gBody = mesh(merge([cylZ(0.14, 0.05, 0.35), cylZ(0.175, 0.03, 0.06), cylZ(0.175, 0.34, 0.37)]), gMat);
  gBody.name = 'guideBody';
  guide.add(gBody);
  const gMark = mesh(boxAt(0.05, 0.15, -0.014, 0.014, 0.368, 0.378), paint(0xf2b619));
  gMark.name = 'guideMark';
  guide.add(gMark);
  g.add(guide);

  // ── 섬유 통(보충) ──
  const can = mesh(lathe(tubeProfile(0.27, 0.3, 0.18, 1.2, 0.01), 56), paint(0x46586b));
  can.name = 'sliverCan';
  can.position.set(K496.CAN_X, 0, 0.2);
  g.add(can);
  const rim = mesh(new THREE.TorusGeometry(0.285, 0.018, 12, 56).rotateX(Math.PI / 2), brass());
  rim.name = 'canRim';
  rim.position.set(K496.CAN_X, 1.2, 0.2);
  g.add(rim);
  const canSliver = mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.78, 48), paint(0xf3e7c4));
  canSliver.name = 'canSliver';
  canSliver.position.set(K496.CAN_X, 0.58, 0.2);
  g.add(canSliver);

  // ── 고정된 다발·실·꼬임 무늬 ──
  g.add(yarnFixed496());

  // ── 받침 토막·기둥·굄 토막 ──
  const bShape = new THREE.Shape();
  bShape.moveTo(0.92, -0.32);
  bShape.lineTo(1.48, -0.32);
  bShape.lineTo(1.48, -0.08);
  bShape.lineTo(0.92, -0.08);
  bShape.closePath();
  const hole = new THREE.Path();
  hole.absarc(K496.FX, -0.2, 0.037, 0, Math.PI * 2, true);
  bShape.holes.push(hole);
  const bGeo = new THREE.ExtrudeGeometry(bShape, { depth: 0.135, bevelEnabled: false, curveSegments: 32 });
  bGeo.rotateX(-Math.PI / 2);
  bGeo.translate(0, 0.828, 0);
  const bolster = mesh(bGeo, wood(0x5f4630));
  bolster.name = 'bolster';
  g.add(bolster);
  const posts = mesh(merge([boxAt(0.92, 1.0, 0.178, 0.83, 0.14, 0.26), boxAt(1.4, 1.48, 0.178, 0.83, 0.14, 0.26)]), wood(0x8c6a44));
  posts.name = 'bolsterPosts';
  g.add(posts);
  const foot = mesh(boxAt(1.075, 1.325, 0.178, 0.356, 0.075, 0.325), castIron());
  foot.name = 'footstep';
  g.add(foot);

  // ── 방추 묶음·보빈 ──
  const flyer = flyerGroup496();
  g.add(flyer);
  const bobbin = bobbin496();
  g.add(bobbin);

  // ── 마디 표시 46 (kind 'flow') ──
  const beadGeo = new THREE.SphereGeometry(1, 14, 10);
  const beadMat = glow(0xb0302a, 0.35);
  const beads = new THREE.Group();
  beads.name = 'beads';
  const beadsFlyer = new THREE.Group();
  beadsFlyer.name = 'beadsFlyer';
  g.add(beads);
  flyer.add(beadsFlyer);
  const bead: THREE.Mesh[] = [];
  for (let j = 0; j < 46; j++) {
    const m = mesh(beadGeo, beadMat);
    m.name = `bead${j}`;
    m.castShadow = false;
    m.visible = false;
    setMM(m, { kind: 'flow' });
    beads.add(m);
    bead.push(m);
  }

  // ── 화살표 ──
  g.add(straightArrow('arrowSlow', v(-0.75, 2.92, 0.2), v(-0.6, 2.92, 0.2)));
  g.add(straightArrow('arrowFast', v(1.36, 2.62, 0.2), v(1.36, 2.3, 0.2)));
  const rotA = rotArrow(0.1, false);
  rotA.name = 'rotArrowA';
  rotA.position.set(0.1, 2.619, 0.56);
  const rotB = rotArrow(0.1, false);
  rotB.name = 'rotArrowB';
  rotB.position.set(1.1, 2.637, 0.56);
  // 화살촉을 왼쪽 아래로 — 롤러가 실을 무는 자리를 가리지 않게
  rotA.rotation.z = Math.PI;
  rotB.rotation.z = Math.PI;
  g.add(rotA, rotB);

  // ── 이름표 열 ──
  g.add(
    leaderTo(tag('A 뒤 롤러', v(-0.2, 3.46, 0.3)), 'rollerAU'),
    leaderTo(tag('B 앞 롤러', v(1.4, 3.46, 0.3)), 'rollerBU'),
    leaderTo(tag('굵은 섬유 다발', v(-0.34, 2.22, 0.3)), 'sliver'),
    leaderTo(tag('늘어나는 부분', v(0.58, 2.22, 0.3)), 'draftZone'),
    leaderTo(tag('꼬인 실', v(2.0, 2.28, 0.3)), 'twistLines'),
    leaderTo(tag('플라이어', v(2.2, 1.75, 0.3)), 'flyerArms'),
    leaderTo(tag('보빈', v(0.22, 1.3, 0.3)), 'bobbinWood'),
    leaderTo(tag('방추 풀리', v(0.1, 0.6, 0.3)), 'whorl'),
    leaderTo(tag('섬유 통', v(-0.45, 0.95, 0.3)), 'sliverCan'),
    leaderTo(tag('받침 토막', v(2.1, 1.02, 0.3)), 'bolster')
  );

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  const apply = (): void => {
    const th = -20 * DEG * t;
    rAL.rotation.z = th;
    rAU.rotation.z = -th;
    rBL.rotation.z = 4 * th;
    rBU.rotation.z = -4 * th;
    guide.rotation.z = -22.143 * DEG * t;
    flyer.rotation.y = 360 * DEG * t;
    bobbin.rotation.y = 280 * DEG * t;
    const ph = ((t % 1.8) + 1.8) % 1.8;
    for (let j = 0; j < 46; j++) {
      const m = bead[j]!;
      const b = bead496(1.8 * j + ph);
      if (b === null) {
        m.visible = false;
        continue;
      }
      const want = b.zone === 'flyer' ? beadsFlyer : beads;
      if (m.parent !== want) want.add(m);
      m.position.copy(b.p);
      m.scale.setScalar(b.r);
      m.visible = true;
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [0.0, 1.95, 6.3], target: [0.0, 1.72, 0.1] },
    notes: () => {
      const a = Math.abs(t);
      return [
        { label: 'A 뒤 롤러', value: '1 초에 20°' },
        { label: 'B 앞 롤러', value: '1 초에 80° (4 배)' },
        { label: '늘임', value: '길이 4 배, 굵기(반지름) 절반' },
        { label: '플라이어가 돈 횟수', value: a.toFixed(1) + ' 바퀴' },
        { label: '보빈이 뒤처진 각', value: (80 * a).toFixed(0) + '°' },
        { label: '보빈에 감긴 실 길이', value: (K496.VB * a).toFixed(2) },
        { label: '메모', value: '플라이어가 한 바퀴 돌 때마다 실이 한 번 꼬인다. 보빈은 플라이어보다 느려서 그 차이만큼 실이 감긴다' },
        { label: '메모', value: '갈색 꼬임 무늬는 실이 내려가면서 똑같이 돌기 때문에 제자리에 서 있는 것처럼 보인다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
