// 367 간격 눈금 평행자 — 길이 0.70 인 두 흔들 팔이 위 날 A·아래 날 B 를 평행사변형으로 잇는다(325 와 같은 틀).
// A 를 벌리거나 오므리면 두 날 사이 폭이 바뀌고, B 에 박힌 황동 호의 바깥 가장자리가
// A 앞 가장자리 상아 눈금 위를 지나는 자리가 곧 지금 폭을 가리킨다.
// 연필이 위 날 앞 가장자리를 따라 왼쪽에서 오른쪽으로 지나며 간격 0.10·0.20·0.30 마다 한 줄씩 긋는다. 13 초 주기.
// 설계표 docs/mm507-sheets/367.md · 키트 kit/k367.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { drawingBoard322, flatPlate322, paper322 } from '../kit/k322';
import { brassArc367, K367, PEN367, pen367, pin367, state367, wavyArm367 } from '../kit/k367';
import { brass, paint } from '../../models/materials';
import { lathe, merge, mesh, rodProfile } from '../../models/parts/geom';

const Y_AXIS = new THREE.Vector3(0, 1, 0);

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const RAD = 180 / Math.PI;

export default function buildM367(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(drawingBoard322(), paper322());

  // 아래 날 B(고정, 흑단)
  const bladeB = flatPlate322([[-1.05, 0.41], [-1.05, 0.69], [0.95, 0.69], [0.95, 0.41]], 0.04, 0.225, paint(0x3a2a1e));
  bladeB.name = 'bladeB';
  g.add(bladeB);

  // A 그룹(위치 (x_A, 0, z_A))
  const gA = new THREE.Group();
  const bladeA = flatPlate322([[-1, -0.14], [-1, 0.14], [1, 0.14], [1, -0.14]], 0.04, 0.225, paint(0x5a3a22));
  bladeA.name = 'bladeA';
  gA.add(bladeA);
  const ivory = flatPlate322([[-0.17, 0.09], [-0.17, 0.14], [0.45, 0.14], [0.45, 0.09]], 0.003, 0.265, paint(0xf2ead0));
  ivory.name = 'ivoryScale';
  gA.add(ivory);

  // 눈금(하나의 합친 메시) + 큰 눈금(0.05 배수) 뒤 끝 붉은 점
  const tickGeos: THREE.BufferGeometry[] = [];
  const dotGeos: THREE.BufferGeometry[] = [];
  K367.TICKS.forEach((s, k) => {
    const big = k % 5 === 1; // g 0.10·0.15·0.20·0.25·0.30
    const box = new THREE.BoxGeometry(0.005, 0.001, big ? 0.045 : 0.022);
    box.translate(s, 0.2685, big ? 0.1175 : 0.129);
    tickGeos.push(box);
    if (big) {
      const dot = new THREE.CylinderGeometry(0.008, 0.008, 0.002, 16);
      dot.translate(s, 0.269, 0.09);
      dotGeos.push(dot);
    }
  });
  const ticks = mesh(merge(tickGeos), paint(0x222222));
  ticks.name = 'scaleTicks';
  gA.add(ticks);
  gA.add(mesh(merge(dotGeos), paint(0xc8553d)));
  g.add(gA);

  // 핀 넷
  const pinA1 = pin367('pinA1');
  const pinA2 = pin367('pinA2');
  const pinB1 = pin367('pinB1');
  const pinB2 = pin367('pinB2');
  g.add(pinA1, pinA2, pinB1, pinB2);
  pinB1.position.set(K367.B_PINS[0]![0], K367.PIN_Y, K367.B_PINS[0]![1]);
  pinB2.position.set(K367.B_PINS[1]![0], K367.PIN_Y, K367.B_PINS[1]![1]);

  // 흔들 팔 둘(그룹이 y 축 둘레로 기울어짐)
  const arm1 = new THREE.Group();
  arm1.name = 'arm1';
  arm1.add(wavyArm367());
  const arm2 = new THREE.Group();
  arm2.name = 'arm2';
  arm2.add(wavyArm367());
  g.add(arm1, arm2);

  // 호 받침 기둥 + 황동 호(B 에 고정)
  const post = mesh(lathe(rodProfile(0.035, 0.265, 0.3, 0.002, 0.002), 24), brass());
  post.name = 'arcPost';
  post.position.set(K367.E[0], 0, K367.E[1]);
  g.add(post);
  const arc = brassArc367();
  arc.name = 'brassArc';
  g.add(arc);

  // 읽는 점(A 와 함께 움직이지 않고 세계 좌표로 매 프레임 옮김)
  const readMark = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.002, 20), paint(0xc8553d));
  readMark.name = 'readMark';
  const rm = readMark.material as THREE.MeshPhysicalMaterial;
  rm.transparent = true;
  rm.opacity = 0.9;
  g.add(readMark);

  // 그은 선 셋(종이 위 0.002, 왼쪽 끝이 원점이라 scale.x 로 길어짐)
  const LEN = PEN367.X1 - PEN367.X0;
  const lines: THREE.Mesh[] = PEN367.G.map((gk, k) => {
    const geo = new THREE.BoxGeometry(1, 0.0008, 0.012);
    geo.translate(0.5, 0, 0);
    const m = mesh(geo, paint(0x3b3b3b));
    m.name = 'drawnLine' + (k + 1);
    m.castShadow = false;
    const mat = m.material as THREE.MeshPhysicalMaterial;
    mat.transparent = true;
    m.position.set(PEN367.X0, PEN367.Y, 0.41 - gk + PEN367.LINE_Z);
    m.visible = false;
    g.add(m);
    return m;
  });

  // 연필(심 끝이 그룹 원점, 몸통은 +y 로 서 있다가 기울임)
  const pencil = new THREE.Group();
  pencil.name = 'pencil';
  const lead = mesh(new THREE.CylinderGeometry(0.009, 0, 0.04, 12), paint(0x1a1a1a));
  lead.position.y = 0.02;
  lead.name = 'pencilLead';
  const wood = mesh(new THREE.CylinderGeometry(0.03, 0.009, 0.12, 6), paint(0xe0b887));
  wood.position.y = 0.1;
  wood.name = 'pencilWood';
  const body = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), paint(0xf2c230));
  body.position.y = 0.41;
  body.name = 'pencilBody';
  pencil.add(lead, wood, body);
  pencil.quaternion.setFromUnitVectors(Y_AXIS, new THREE.Vector3(...PEN367.DIR).normalize());
  g.add(pencil);

  g.add(
    leaderTo(tag('위 날', v(-1.3, 0.7, -0.28)), 'bladeA'),
    leaderTo(tag('상아 눈금', v(-0.05, 0.8, -0.28)), 'ivoryScale'),
    leaderTo(tag('황동 호', v(1.15, 0.8, -0.28)), 'brassArc'),
    leaderTo(tag('흔들 팔', v(-0.75, 0.28, 1)), 'arm1'),
    leaderTo(tag('아래 날', v(0.75, 0.28, 1)), 'bladeB'),
    leaderTo(tag('연필', v(-0.7, 0.8, -0.28)), 'pencilBody'),
    leaderTo(tag('그은 선', v(0, 0.28, 1)), 'drawnLine1')
  );

  const apply = (): void => {
    const s = state367(t);
    gA.position.set(s.xA, 0, s.zA);
    pinA1.position.set(s.xA + K367.A_PIN_OFF[0], K367.PIN_Y, s.zA);
    pinA2.position.set(s.xA + K367.A_PIN_OFF[1], K367.PIN_Y, s.zA);
    arm1.position.set(s.xA + K367.A_PIN_OFF[0], 0.277, s.zA);
    arm1.rotation.y = -s.theta;
    arm2.position.set(s.xA + K367.A_PIN_OFF[1], 0.277, s.zA);
    arm2.rotation.y = -s.theta;
    readMark.position.set(s.xi, 0.27, s.zf - 0.006);
    const pn = pen367(t);
    pencil.position.set(pn.x, PEN367.TIP_Y + PEN367.LIFT * pn.lift, s.zf + PEN367.TIP_Z);
    lines.forEach((m, k) => {
      const pk = pn.p[k]!;
      m.visible = pk > 0.0005 && pn.fade > 0.001;
      m.scale.x = Math.max(1e-4, LEN * pk);
      (m.material as THREE.MeshPhysicalMaterial).opacity = pn.fade;
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 3.15, 2.05], target: [0, 0.24, 0.22] },
    notes: () => {
      const s = state367(t);
      const pn = pen367(t);
      const done = pn.p.filter((q) => q >= 1).length;
      const pencilNow = pn.drawing >= 0 ? `${pn.drawing + 1}번째 줄 긋는 중` : done > 0 && pn.fade > 0.5 ? `${done}번째 줄까지 그음` : '아직 안 그음';
      return [
        { label: '간격', value: s.g.toFixed(3) },
        { label: '그은 줄', value: pencilNow },
        { label: '눈금 읽기', value: (Math.round(s.g * 100) / 100).toFixed(2) },
        { label: '팔 기울기', value: (s.theta * RAD).toFixed(1) + '°' },
        { label: '메모', value: '위 날을 간격만큼 벌려 멈추고, 연필이 위 날 앞 가장자리를 따라 왼쪽에서 오른쪽으로 지나가며 종이에 선을 긋는다. 간격 0.10·0.20·0.30 에서 한 줄씩 긋고, 다 긋고 나면 처음으로 돌아가 줄이 지워진다' },
        { label: '메모', value: '두 팔이 평행사변형을 이루어 위 날은 늘 아래 날과 평행하다. 아래 날에 박힌 황동 호의 바깥 가장자리가 위 날 앞 가장자리의 상아 눈금 위를 지나는 자리가 두 날 사이 폭이다' },
        { label: '메모', value: '눈금 값은 판화에서 읽을 수 없어, 팔 길이와 호의 반지름으로 폭 0.01 마다 자리를 계산해 새겼다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
