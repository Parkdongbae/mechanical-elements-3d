// 411 자동 기록 수준기 — 수레가 언덕을 오르내리며 기울어도 진자는 늘 수직이라, 진자 끝 연필이 뒤 바퀴에서 기어로 도는 드럼 종이 위에
// 기울기를 따라 옆으로 쏠린 빨간 선을 남긴다. 입력은 뒤 바퀴 닿는 점 x_R(t) 하나, 나머지는 기하(앞 바퀴는 이분법).
// 설계표 docs/mm507-sheets/411.md · 키트 kit/k411.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, meshAngle, tag } from '../kit';
import { coneBevelGear } from '../kit/gear5';
import { spurGear } from '../kit/gear';
import { K411, cartFrame411, drum411, ground411Mesh, groundLength411, state411, trace411, type State411 } from '../kit/k411';
import { brass, paint, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const K = K411;
const AX = K.AXLE_X;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};
/** 축이 z 인 원기둥(CylinderGeometry), z0 ~ z1 */
const zCyl = (r: number, z0: number, z1: number, segs = 32): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs, 1, false);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
};

/** 수레바퀴 하나(그룹 원점 = 바퀴 중심, 축 z): 테 + 살 여섯 + 허브 + 흰 표시. zc = 바퀴 가운데 z′, front = 앞쪽 바퀴인가 */
function wheel411(name: string, zc: number, front: boolean): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const iron = paint(0x3a3f45, { roughness: 0.5, metalness: 0.5 });
  const ring = new THREE.Shape();
  ring.absarc(0, 0, K.RW, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.17, 0, Math.PI * 2, true);
  ring.holes.push(hole);
  const rimGeo = new THREE.ExtrudeGeometry(ring, { depth: 0.05, bevelEnabled: false, curveSegments: 64 });
  rimGeo.translate(0, 0, -0.025);
  const rim = mesh(rimGeo, iron);
  rim.name = name + 'Rim';
  g.add(rim);
  const spokes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.BoxGeometry(0.135, 0.022, 0.02);
    b.translate(0.04 + 0.135 / 2, 0, 0);
    b.rotateZ((i / 6) * Math.PI * 2);
    spokes.push(b);
  }
  const sp = mesh(merge(spokes), iron);
  sp.name = name + 'Spokes';
  g.add(sp);
  const hub = mesh(zCyl(0.045, -0.029, 0.029, 32), iron);
  hub.name = name + 'Hub';
  g.add(hub);
  // 흰 표시: 테 앞(바깥쪽) 면에 놓인 작은 판 — 도는 것이 보인다
  const markGeo = front ? box(0.17, 0.2, -0.025, 0.025, 0.023, 0.031) : box(0.17, 0.2, -0.025, 0.025, -0.031, -0.023);
  const mk = mesh(markGeo, paint(0xf4f1e6, { roughness: 0.5, metalness: 0 }));
  mk.name = name + 'Mark';
  mk.castShadow = false;
  g.add(mk);
  g.position.set(0, 0, zc);
  return g;
}

export default function buildM411(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(ground411Mesh());

  // ── 수레(기울어지는 부모) ──
  const cart = new THREE.Group();
  cart.name = 'cart';
  g.add(cart);

  const fr = cartFrame411();
  cart.add(fr.frameF, fr.frameB, fr.cross);

  // 바퀴 축 둘(바퀴와 한 몸으로 돎)
  const axleRear = mesh(zCyl(0.02, -0.36, 0.36, 24), steel());
  axleRear.name = 'axleRear';
  axleRear.position.set(-AX, 0, 0);
  const axleFront = mesh(zCyl(0.02, -0.36, 0.36, 24), steel());
  axleFront.name = 'axleFront';
  axleFront.position.set(AX, 0, 0);
  cart.add(axleRear, axleFront);

  // 수레바퀴 넷
  const wRearF = wheel411('wheelRearF', 0.325, true);
  const wRearB = wheel411('wheelRearB', -0.325, false);
  const wFrontF = wheel411('wheelFrontF', 0.325, true);
  const wFrontB = wheel411('wheelFrontB', -0.325, false);
  wRearF.position.x = -AX;
  wRearB.position.x = -AX;
  wFrontF.position.x = AX;
  wFrontB.position.x = AX;
  cart.add(wRearF, wRearB, wFrontF, wFrontB);

  // ── 기록 드럼(종이) + 자취 ──
  const drum = drum411();
  const drumG = drum.group;
  drumG.position.set(0, K.DRUM.y, 0);
  const tr = trace411();
  drumG.add(tr.mesh);
  cart.add(drumG);

  // ── 기어열: 베벨 A(뒤 바퀴 축) ↔ 베벨 B(짧은 축) → 작은 기어 11 ↔ 드럼 기어 33 ──
  // 베벨은 꼭짓점 (−0.6283, 0, 0) 을 공유. 꼭짓점 쪽 허브(네 번째 자식)는 서로 부딪히므로 뗀다.
  const bevelOpts = { face: 0.03, bore: 0.021 };
  const bevelA = coneBevelGear(K.GEAR.bevel, K.GEAR.m, Math.PI / 4, bevelOpts);
  bevelA.name = 'bevelA';
  const bevelB = coneBevelGear(K.GEAR.bevel, K.GEAR.m, Math.PI / 4, { ...bevelOpts, bore: 0.016, driver: true });
  bevelB.name = 'bevelB';
  for (const b of [bevelA, bevelB]) {
    const hubFront = b.children[3];
    if (hubFront) b.remove(hubFront);
  }
  // 틀 A: 로컬 +Z → 수레 −z′, 로컬 +X → −x′ (피치원 중심 (−0.6283, 0, 0.07))
  const frameA = new THREE.Group();
  frameA.position.set(-AX, 0, 0.07);
  frameA.rotation.y = Math.PI;
  frameA.add(bevelA);
  // 틀 B: 로컬 +Z → 수레 −x′, 로컬 +X → +z′ (피치원 중심 (−0.5583, 0, 0))
  const frameBv = new THREE.Group();
  frameBv.position.set(-AX + 0.07, 0, 0);
  frameBv.rotation.y = -Math.PI / 2;
  frameBv.add(bevelB);
  cart.add(frameA, frameBv);
  // 베벨 물림 위상(공통 꼭짓점 규칙): φB = aB + σ(Rp(φA − aA) + πm/2)/Rg, aA = π, aB = 0, σ = −1
  const RB = (K.GEAR.bevel * K.GEAR.m) / 2;
  const bevelBLocal = (phiA: number): number => -((RB * (phiA - Math.PI) + (Math.PI * K.GEAR.m) / 2) / RB);

  // 짧은 축(왼쪽 가로대를 지남) + 작은 기어 + 드럼 기어
  const shortShaft = mesh(
    (() => {
      const geo = new THREE.CylinderGeometry(0.015, 0.015, 0.22, 20);
      geo.rotateZ(-Math.PI / 2);
      geo.translate(-0.47, 0, 0);
      return geo;
    })(),
    steel()
  );
  shortShaft.name = 'shortShaft';
  cart.add(shortShaft);

  const frameS = new THREE.Group();
  frameS.position.set(-0.375, 0, 0);
  frameS.rotation.y = Math.PI / 2;
  const smallGear = spurGear(K.GEAR.small, K.GEAR.m, { width: 0.03, spokes: 0, driver: true });
  smallGear.name = 'smallGear';
  frameS.add(smallGear);
  cart.add(frameS);

  const frameD = new THREE.Group();
  frameD.position.set(-0.375, K.DRUM.y, 0);
  frameD.rotation.y = Math.PI / 2;
  const drumGear = spurGear(K.GEAR.big, K.GEAR.m, { width: 0.03, spokes: 4 });
  drumGear.name = 'drumGear';
  frameD.add(drumGear);
  cart.add(frameD);

  // 기어 구멍을 메우는 작은 칼라(축 지름보다 구멍이 커서 비어 보이지 않게)
  const collarGeo = merge([
    (() => {
      const geo = new THREE.CylinderGeometry(0.0235, 0.0235, 0.028, 24);
      geo.rotateZ(-Math.PI / 2);
      geo.translate(-0.375, 0, 0);
      return geo;
    })()
  ]);
  const collarS = mesh(collarGeo, steel());
  collarS.name = 'smallGearCollar';
  cart.add(collarS);

  // ── 돌쩌귀: 앞 틀 꼭대기 귀 + 핀 ──
  const ear = mesh(box(-0.03, 0.03, 0.68, 0.72, 0.24, 0.28), wood(0x9a7448));
  ear.name = 'pivotEar';
  const pin = mesh(zCyl(0.012, 0.16, 0.285, 20), steel());
  pin.name = 'pivotPin';
  pin.position.set(0, K.PIVOT_Y, 0);
  cart.add(ear, pin);

  // ── 진자(세계 수직): 막대 + 고리 · 연필 받이(추) · 연필 ──
  const pendG = new THREE.Group();
  pendG.name = 'pendG';
  pendG.position.set(0, K.PIVOT_Y, 0);
  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, 0.03, 0, Math.PI * 2, false);
  const eye = new THREE.Path();
  eye.absarc(0, 0, 0.013, 0, Math.PI * 2, true);
  ringShape.holes.push(eye);
  const ringGeo = new THREE.ExtrudeGeometry(ringShape, { depth: 0.034, bevelEnabled: false, curveSegments: 32 });
  ringGeo.translate(0, 0, 0.168);
  const pendulum = mesh(merge([box(-0.015, 0.015, -0.7, -0.02, 0.17, 0.2), ringGeo]), steel({ roughness: 0.2 }));
  pendulum.name = 'pendulum';
  pendG.add(pendulum);
  const holder = mesh(box(-0.05, 0.05, -0.76, -0.68, -0.02, 0.205), brass());
  holder.name = 'pencilHolder';
  pendG.add(holder);
  const pencil = new THREE.Group();
  pencil.name = 'pencil';
  const bodyGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.136, 20);
  bodyGeo.translate(0, -0.002, 0);
  const pencilBody = mesh(bodyGeo, paint(0xf2c230, { roughness: 0.5, metalness: 0 }));
  pencilBody.name = 'pencilBody';
  const coneGeo = new THREE.ConeGeometry(0.012, 0.004, 20);
  coneGeo.translate(0, 0.068, 0);
  const lead = mesh(coneGeo, paint(0x2b2b30, { roughness: 0.5, metalness: 0.2 }));
  lead.name = 'pencilLead';
  pencil.add(pencilBody, lead);
  pendG.add(pencil);
  cart.add(pendG);

  // ── 손잡이(밀대): 뒤 틀 활에서 뒤 위로 뻗은 막대 + 끝 손잡이 ──
  const handle = new THREE.Group();
  handle.name = 'handle';
  const hA = v(-0.5, 0.44, -0.26);
  const hB = v(-0.78, 0.6, -0.26);
  const hLen = hA.distanceTo(hB);
  const hBar = mesh(new THREE.CylinderGeometry(0.022, 0.022, hLen, 20), wood(0x7a4a2a));
  hBar.position.copy(hA.clone().add(hB).multiplyScalar(0.5));
  hBar.quaternion.setFromUnitVectors(v(0, 1, 0), hB.clone().sub(hA).normalize());
  const hGrip = mesh(zCyl(0.03, -0.06, 0.06, 24), wood(0x7a4a2a));
  hGrip.position.copy(hB);
  handle.add(hBar, hGrip);
  cart.add(handle);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('기록 드럼', v(-1.25, 1.95, 0.3)), 'drum'),
    leaderTo(tag('진자', v(0.2, 2.1, 0.3)), 'pendulum'),
    leaderTo(tag('연필', v(1.25, 1.85, 0.3)), 'pencil'),
    leaderTo(tag('기록된 자취', v(-0.6, 2.35, 0.3)), 'trace'),
    leaderTo(tag('수레바퀴', v(-1.6, 1.7, 0.3)), 'wheelRearF'),
    leaderTo(tag('기어', v(-0.4, 1.78, 0.3)), 'drumGear'),
    leaderTo(tag('수레 틀', v(1.0, 2.3, 0.3)), 'frameF'),
    leaderTo(tag('땅', v(1.55, 0.3, 0.75)), 'ground')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State411 = state411(0);
  const apply = (): void => {
    st = state411(t);
    cart.position.set(st.O[0], st.O[1], K.Z_CART);
    cart.rotation.z = st.alpha;
    axleRear.rotation.z = st.psiR;
    axleFront.rotation.z = st.psiF;
    wRearF.rotation.z = st.psiR;
    wRearB.rotation.z = st.psiR;
    wFrontF.rotation.z = st.psiF;
    wFrontB.rotation.z = st.psiF;
    // 베벨 A: 수레 +z′ 둘레 ψ_R = 로컬 −ψ_R, 베벨 B: 수레 +x′ 둘레 −ψ_R = 로컬 +ψ_R + 위상
    const phiA = -st.psiR;
    bevelA.rotation.z = phiA;
    bevelB.rotation.z = bevelBLocal(phiA);
    // 짧은 축·작은 기어: 수레 +x′ 둘레 = 로컬 z 둘레 −ψ_R
    const small = -st.psiR;
    shortShaft.rotation.x = small;
    smallGear.rotation.z = small;
    collarS.rotation.x = small;
    drumGear.rotation.z = meshAngle([0, 0], K.GEAR.small, small, [0, K.DRUM.y], K.GEAR.big);
    drumG.rotation.x = st.delta;
    pendG.rotation.z = -st.alpha;
    pencil.position.y = -K.H_PEN / Math.cos(st.alpha) - 0.07;
    tr.setTime(t);
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.0, 1.45, 5.0], target: [0.0, 1.12, 0.05] },
    notes: () => [
      { label: '수레 기울기', value: deg(st.alpha).toFixed(1) + '°' },
      { label: '연필 쏠림', value: st.pencilX.toFixed(3) + ' (0.60·tan α)' },
      { label: '굴러간 거리', value: (groundLength411(st.xR) - K.RW).toFixed(2) },
      { label: '종이 구획', value: (-st.psiR / (2 * Math.PI)).toFixed(2) + ' 구획 (바퀴 한 바퀴 = 밑변 1.257 = 한 구획)' },
      { label: '메모', value: '수레가 언덕을 오르면 틀이 기울지만 진자는 늘 수직으로 매달려, 진자 끝 연필이 드럼 종이 위에서 가운데 줄(평지)에서 옆으로 쏠린다. 드럼은 뒤 바퀴에서 기어로 돌아 종이가 지나온 거리만큼 감기므로, 종이에 땅의 오르내림이 빨간 선으로 남는다' },
      { label: '메모', value: '바퀴 둘레가 밑변과 같아 바퀴 한 바퀴가 종이 한 구획이다 — 구획마다 연필이 쏠린 양으로 그 구간에서 오른 높이를 읽는다. 드럼은 축척에 맞춰 세로로, 종이를 바꾸지 않으려 가로로 옮길 수 있다(이 장면에서는 옮기지 않음)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
