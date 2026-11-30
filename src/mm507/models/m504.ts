// 504 퍼거슨의 역설 기어 — 고정 바퀴 A 둘레를 팔이 돌고, 팔의 핀 M 의 두꺼운 B 가 A 와 물리며,
// 핀 N 의 E(21)·F(20)·G(19) 가 모두 B 와 물린다. F 는 늘 위, E 는 팔과 같은 쪽, G 는 반대쪽으로 천천히 돈다.
// 팔 각 φ = 60°·t 하나만 시간표, 나머지는 모두 t 의 닫힌 식(키트 k504 state504). 설계표 docs/mm507-sheets/504.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { setMM } from '../kit/mm';
import { hand504, state504, wheel504 } from '../kit/k504';
import { brass, castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 축 z 원기둥 r, z a ~ b (CylinderGeometry — 끝면이 둥근 판) */
function cylZ(r: number, a: number, b: number, seg = 48): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, b - a, seg);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (a + b) / 2);
  return g;
}

/** 축 z 관 (안, 바깥, a ~ b) */
function tubeZ(rin: number, rout: number, a: number, b: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rin, rout, a, b), 48);
  g.rotateX(Math.PI / 2);
  return g;
}

function at<T extends THREE.Object3D>(o: T, x: number, y: number, z = 0): T {
  o.position.set(x, y, z);
  return o;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

export default function buildM504(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const OY = 1.7;
  const M = 0.52;
  const N = 1.04;
  let t = 0;

  // ── 고정 받침 · 기둥 · 목 · 마개 ──
  const baseGeo = new THREE.CylinderGeometry(0.13, 0.2, 0.12, 64);
  baseGeo.rotateX(Math.PI / 2);
  baseGeo.translate(0, 0, -0.242);
  g.add(at(named(mesh(merge([baseGeo, cylZ(0.43, -0.301, -0.268, 64)]), castIron()), 'base'), 0, OY));
  g.add(at(named(mesh(cylZ(0.055, -0.22, 0.245), steel()), 'stud'), 0, OY));
  g.add(at(named(mesh(tubeZ(0.054, 0.085, 0.044, 0.124), darkSteel()), 'studCollar'), 0, OY));
  g.add(at(named(mesh(cylZ(0.075, 0.224, 0.25), darkSteel()), 'studCap'), 0, OY));

  // ── 바퀴 A(고정) ──
  const gearA = wheel504(20, 0, 0.054, 0.122, 0.226, 0x3d4a58, 0.1);
  gearA.name = 'gearA';
  g.add(at(gearA, 0, OY, gearA.position.z));

  // ── 팔 묶음 ──
  const arm = named(new THREE.Group(), 'armCD');
  setMM(arm, { axis: 'z' });
  arm.position.set(0, OY, 0);
  g.add(arm);

  // C 팔 통과 앞쪽 원판(기어 A 밖으로 테가 보여 팔과 함께 도는 것을 알아볼 수 있다)
  arm.add(
    named(mesh(merge([tubeZ(0.056, 0.105, -0.178, -0.018), tubeZ(0.057, 0.335, -0.06, -0.0185)]), paint(0xc98a2b)), 'armBoss')
  );

  const bs = new THREE.Shape();
  const a0 = 34.85 * DEG;
  bs.moveTo(0.105 * Math.cos(a0), 0.105 * Math.sin(a0));
  bs.absarc(0, 0, 0.105, a0, 325.15 * DEG, false);
  bs.lineTo(1.46, -0.06);
  bs.lineTo(1.46, 0.06);
  bs.closePath();
  bs.holes.push(circlePath(0, 0, 0.056));
  const barGeo = extrude(bs, 0.06);
  barGeo.translate(0, 0, 0.01);
  arm.add(named(mesh(barGeo, paint(0xf2b619)), 'armBar'));

  // 핀 M · N 과 고리·마개
  arm.add(at(named(mesh(cylZ(0.03, -0.1, 0.366, 32), steel()), 'pinM'), M, 0));
  arm.add(at(mesh(tubeZ(0.029, 0.06, 0.038, 0.068), brass()), M, 0));
  arm.add(at(mesh(tubeZ(0.029, 0.055, 0.334, 0.35), darkSteel()), M, 0));
  arm.add(at(named(mesh(cylZ(0.022, -0.1, 0.418, 32), steel()), 'pinN'), N, 0));
  arm.add(at(mesh(tubeZ(0.021, 0.045, 0.038, 0.075), brass()), N, 0));
  arm.add(at(mesh(cylZ(0.036, 0.4, 0.424, 32), darkSteel()), N, 0));

  // 팔 뒤의 접시 고리와 너트(한 메시)
  const nutParts: THREE.BufferGeometry[] = [];
  for (const px of [M, N]) {
    const dish = new THREE.CylinderGeometry(0.065, 0.045, 0.028, 40);
    dish.rotateX(Math.PI / 2);
    dish.translate(px, 0, -0.032);
    const nut = new THREE.CylinderGeometry(0.044, 0.044, 0.042, 6);
    nut.rotateX(Math.PI / 2);
    nut.translate(px, 0, -0.064);
    nutParts.push(dish, nut);
  }
  arm.add(named(mesh(merge(nutParts), darkSteel()), 'nuts'));

  // 손잡이(보충)
  arm.add(at(named(mesh(cylZ(0.028, 0.038, 0.2, 32), wood(0x8a4b22)), 'handle'), 1.42, 0));

  // 바퀴 B
  const gearB = wheel504(20, 0, 0.031, 0.07, 0.33, 0x8a5cc0, 0.07);
  gearB.name = 'gearB';
  arm.add(at(gearB, M, 0, gearB.position.z));

  // E · F · G 묶음(관 + 바늘 + 바퀴)
  const makeTrain = (
    name: string,
    gearName: string,
    handName: string,
    p: { teeth: number; x: number; hole: number; z0: number; z1: number; color: number; lineFrom: number },
    tube: [number, number, number, number],
    hd: { ringIn: number; ringOut: number; halfW: number; shoulder: number; tip: number; z0: number; z1: number; ang: number }
  ): THREE.Group => {
    const tg = named(new THREE.Group(), name);
    setMM(tg, { axis: 'z' });
    const w = wheel504(p.teeth, p.x, p.hole, p.z0, p.z1, p.color, p.lineFrom);
    w.name = gearName;
    tg.add(w);
    tg.add(mesh(tubeZ(tube[0], tube[1], tube[2], tube[3]), paint(p.color)));
    const h = hand504(hd.ringIn, hd.ringOut, hd.halfW, hd.shoulder, hd.tip, hd.z0, hd.z1, p.color);
    h.name = handName;
    h.rotation.z = hd.ang * DEG;
    tg.add(h);
    tg.position.set(N, 0, 0);
    arm.add(tg);
    return tg;
  };
  const trainE = makeTrain(
    'trainE', 'gearE', 'handE',
    { teeth: 21, x: -0.4493, hole: 0.066, z0: 0.25, z1: 0.305, color: 0xd8261c, lineFrom: 0.085 },
    [0.051, 0.068, 0.221, 0.356],
    { ringIn: 0.066, ringOut: 0.088, halfW: 0.04, shoulder: 0.27, tip: 0.35, z0: 0.34, z1: 0.353, ang: 81.4286 }
  );
  // 바늘이 또렷이 보이도록 E 앞면에 하얀 바탕판
  trainE.add(named(mesh(tubeZ(0.066, 0.225, 0.316, 0.326), paint(0xf4f1e6)), 'dialFace'));
  const trainF = makeTrain(
    'trainF', 'gearF', 'handF',
    { teeth: 20, x: 0, hole: 0.048, z0: 0.163, z1: 0.218, color: 0x2fa36b, lineFrom: 0.085 },
    [0.037, 0.05, 0.134, 0.376],
    { ringIn: 0.048, ringOut: 0.072, halfW: 0.026, shoulder: 0.31, tip: 0.4, z0: 0.36, z1: 0.373, ang: 90 }
  );
  // F 와 한 몸인 눈금 고리: F 가 방향을 바꾸지 않으므로 늘 같은 자세 → E·G 바늘이 벌어진 각을 읽는 기준(30° 마다 눈금)
  trainF.add(named(mesh(tubeZ(0.365, 0.425, 0.3615, 0.3715), paint(0xf4f1e6)), 'dialRing'));
  const tickGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 12; k++) {
    if (k === 3) continue; // 위쪽은 초록 바늘 끝이 눈금을 대신한다
    const long = k % 3 === 0;
    const tk = new THREE.BoxGeometry(long ? 0.05 : 0.034, long ? 0.016 : 0.01, 0.004);
    tk.translate(0.395, 0, 0.372);
    tk.rotateZ((k * Math.PI) / 6);
    tickGeos.push(tk);
  }
  trainF.add(mesh(merge(tickGeos), paint(0x2b2f36)));
  const strut = new THREE.BoxGeometry(0.014, 0.31, 0.008);
  strut.translate(0, -0.215, 0.3665);
  trainF.add(named(mesh(strut, paint(0x6b7480)), 'dialStrut'));
  const trainG = makeTrain(
    'trainG', 'gearG', 'handG',
    { teeth: 19, x: 0.54458, hole: 0.034, z0: 0.077, z1: 0.131, color: 0x2f6fb0, lineFrom: 0.085 },
    [0.023, 0.036, 0.0765, 0.396],
    { ringIn: 0.034, ringOut: 0.058, halfW: 0.018, shoulder: 0.23, tip: 0.29, z0: 0.38, z1: 0.393, ang: 99.4737 }
  );

  // 회전 화살표(팔의 방향)
  g.add(at(rotArrow(0.4, true), 0, OY, 0.41));

  // ── 이름표 ──
  g.add(
    leaderTo(tag('A 고정 기어', v3(-1.8, 2.5, 0.2)), 'gearA'),
    leaderTo(tag('B 기어', v3(-1.42, 2.95, 0.2)), 'gearB'),
    leaderTo(tag('C 팔 통', v3(-1.8, 1.05, 0.2)), 'armBoss'),
    leaderTo(tag('D 팔', v3(1.88, 1.74, 0.2)), 'armBar'),
    leaderTo(tag('E 이 21', v3(1.45, 2.95, 0.2)), 'gearE'),
    leaderTo(tag('F 이 20', v3(1.78, 2.5, 0.2)), 'gearF'),
    leaderTo(tag('G 이 19', v3(1.78, 0.95, 0.2)), 'gearG'),
    leaderTo(tag('M 핀', v3(-1.9, 1.75, 0.2)), 'pinM'),
    leaderTo(tag('N 핀', v3(1.5, 0.5, 0.2)), 'pinN'),
    leaderTo(tag('고정 받침', v3(-1.32, 0.38, 0.2)), 'base')
  );

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  let s = state504(0);
  const apply = (): void => {
    s = state504(t);
    arm.rotation.z = s.phi;
    gearB.rotation.z = s.B;
    trainE.rotation.z = s.E;
    trainF.rotation.z = s.F;
    trainG.rotation.z = s.G;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.75, 2.0, 4.95], target: [0.0, 1.69, 0.1] },
    notes: () => [
      { label: '팔이 돈 바퀴', value: s.notes.turns },
      { label: 'F(이 20) 바늘', value: '돈 각 0° — 늘 위를 가리킴' },
      { label: 'E(이 21) 바늘', value: s.notes.handE },
      { label: 'G(이 19) 바늘', value: s.notes.handG },
      { label: '팔 한 바퀴에', value: 'E 는 17.1°, F 는 0°, G 는 −18.9°' },
      {
        label: '메모',
        value: '바퀴가 도는 각 = 팔 × (1 − 20÷이의 수). 이의 수가 A 와 같은 F 는 0, 하나 많은 E 는 +21분의 1, 하나 적은 G 는 −19분의 1 바퀴. 사이에 낀 B 의 이의 수는 상관없다'
      },
      {
        label: '메모',
        value: '판화는 옆에서 본 모습이라, 축이 앞을 보게 세웠다. 앞의 바퀴에 가려지는 F·G 가 보이도록 겹친 관과 바늘 셋을 보충했다. 하얀 눈금 고리(눈금 하나 30°)는 F 에 붙어 있어 방향이 바뀌지 않으므로, E·G 바늘이 얼마나 벌어졌는지 읽을 수 있다.세 바퀴는 이의 수가 달라도 크기가 거의 같도록 이 모양을 조금 옮겼다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
