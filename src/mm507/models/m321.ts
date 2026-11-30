// 321 해리슨의 가는 통 — 걸쇠 T 가 큰 래칫을 붙잡는 동안 스프링 S·S′ 가 펴지며 큰 바퀴 G 를 계속 민다.
// 설계표 docs/mm507-sheets/321.md · 부품·시간표는 kit/k321
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, spurGear, tag } from '../kit';
import {
  K321,
  clickR321,
  clickT321,
  largeRatchet321,
  leafSpringPath321,
  pin321,
  postT321,
  ratchetPins321,
  smallRatchetBarrel321,
  springSSPath321,
  state321
} from '../kit/k321';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import { extrude, lathe, mesh, roundedRect, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const [OX, OY] = K321.O;
const DEG = Math.PI / 180;

function tube(pts: THREE.Vector3[], r: number, mat: THREE.Material): THREE.Mesh {
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false), 60, r, 8, false), mat);
}

export default function buildM321(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ── 가운데 축(고정) + 뒤 간격관 ──
  const shaft = shaftZ(OX, OY, 0.286, 0.04);
  const spacerGeo = lathe(tubeProfile(0.041, 0.07, -0.2, -0.158, 0), 36);
  spacerGeo.rotateX(Math.PI / 2);
  const spacer = mesh(spacerGeo, darkSteel());
  spacer.position.set(OX, OY, 0);

  // ── G 그룹 ──
  const groupG = new THREE.Group();
  groupG.position.set(OX, OY, -0.11);
  const gear = spurGear(48, 0.0408, { width: 0.06, spokes: 6 });
  gear.children[0]!.name = 'greatWheelG';
  groupG.add(gear);
  const bushGeo = lathe(tubeProfile(0.041, 0.137, -0.048, 0.048, 0), 36);
  bushGeo.rotateX(Math.PI / 2);
  groupG.add(mesh(bushGeo, brass()));
  const markG = mesh(new THREE.BoxGeometry(0.08, 0.025, 0.004), paint(0xf2b619));
  markG.name = 'markG';
  markG.position.set(0.89, 0, 0.032);
  groupG.add(markG);
  // S′ 기둥: G 로컬 극좌표 (0.70, 175°), 세계 z −0.08~0.03 (G 앞면 안쪽에서 시작)
  const ap = K321.SP_A * DEG;
  const pinSp = pin321(0.016, 0.01, 0.14, 0.024, 0.146, steel());
  pinSp.name = 'pinSprime';
  pinSp.position.set(K321.SP_R * Math.cos(ap), K321.SP_R * Math.sin(ap), 0);
  groupG.add(pinSp);

  // ── 큰 래칫 그룹 ──
  const groupLR = new THREE.Group();
  groupLR.position.set(OX, OY, 0);
  groupLR.add(largeRatchet321());
  const washGeo = lathe(tubeProfile(0.041, 0.07, -0.062, -0.05, 0), 36);
  washGeo.rotateX(Math.PI / 2);
  groupLR.add(mesh(washGeo, darkSteel()));
  groupLR.add(ratchetPins321());
  const groupR = clickR321();
  const meshR = groupR.userData.mesh as THREE.Mesh;
  const matR = meshR.material as THREE.MeshStandardMaterial;
  groupLR.add(groupR);
  let ssE = 1e9;
  let leafS = 1e9;
  const ssMat = paint(0x2f7fd8);
  const leafMat = paint(0x6f93c0);
  let ssMesh = tube(springSSPath321(0), 0.008, ssMat);
  ssMesh.name = 'springSS';
  let leafMesh = tube(leafSpringPath321(0), 0.009, leafMat);
  leafMesh.name = 'clickSpringR';
  groupLR.add(ssMesh, leafMesh);

  // ── 통 그룹 ──
  const groupB = smallRatchetBarrel321();
  groupB.position.set(OX, OY, 0);

  // ── 걸쇠 T ──
  const post = postT321();
  const groupT = clickT321();
  const matT = (groupT.userData.mesh as THREE.Mesh).material as THREE.MeshStandardMaterial;

  // ── 줄·추 ──
  const rope = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 16), paint(0x8a6a3a));
  rope.name = 'ropeHang';
  const weightG = new THREE.Group();
  const box = mesh(extrude(roundedRect(-0.33, -0.15, 0.33, 0.15, 0.015), 0.16, 0.012), darkSteel());
  box.name = 'weightBox';
  box.position.set(0, -0.15, 0.12);
  const ringW = mesh(new THREE.TorusGeometry(0.05, 0.012, 10, 24), steel());
  ringW.position.set(0, 0.055, 0.12);
  const markW = mesh(new THREE.BoxGeometry(0.33, 0.02, 0.004), paint(0xf2b619));
  markW.position.set(0, -0.15, 0.202);
  weightG.add(box, ringW, markW);
  weightG.position.x = K321.ROPE_X;

  // ── 화살표 ──
  const arrowG = rotArrow(1.1, true);
  arrowG.position.set(OX, OY, -0.11);
  const arrowB = rotArrow(0.4, false);
  arrowB.position.set(OX, OY, 0.26);

  g.add(shaft, spacer, groupG, groupLR, groupB, post, groupT, rope, weightG, arrowG, arrowB);

  // ── 이름표 8 ──
  g.add(
    leaderTo(tag('스프링 S', v(-1.66, 3.05, 0.3)), 'springSS'),
    leaderTo(tag('큰 바퀴 G', v(-1.58, 2.55, 0.3)), 'greatWheelG'),
    leaderTo(tag('큰 래칫', v(-1.7, 2.05, 0.3)), 'ratchetLarge'),
    leaderTo(tag('통 B', v(-1.8, 1.55, 0.3)), 'barrelDrum'),
    leaderTo(tag('매단 추', v(-1.66, 0.72, 0.3)), 'weightBox'),
    leaderTo(tag('걸쇠 T', v(1.98, 2.55, 0.3)), 'clickT'),
    leaderTo(tag('걸쇠 R', v(1.98, 1.75, 0.3)), 'clickR'),
    leaderTo(tag('감는 래칫', v(1.9, 1.25, 0.3)), 'ratchetSmall')
  );

  let t = 0;
  let st = state321(0);
  const pose = (): void => {
    st = state321(t);
    groupG.rotation.z = st.phiG * DEG;
    groupLR.rotation.z = st.phiLR * DEG;
    groupB.rotation.z = st.phiB * DEG;
    groupT.rotation.z = st.sigmaT * DEG;
    groupR.rotation.z = st.sigmaR * DEG;
    if (Math.abs(st.e - ssE) > 1e-7) {
      ssE = st.e;
      groupLR.remove(ssMesh);
      ssMesh.geometry.dispose();
      ssMesh = tube(springSSPath321(st.e), 0.008, ssMat);
      ssMesh.name = 'springSS';
      groupLR.add(ssMesh);
    }
    if (Math.abs(st.sigmaR - leafS) > 1e-7) {
      leafS = st.sigmaR;
      groupLR.remove(leafMesh);
      leafMesh.geometry.dispose();
      leafMesh = tube(leafSpringPath321(st.sigmaR), 0.009, leafMat);
      leafMesh.name = 'clickSpringR';
      groupLR.add(leafMesh);
    }
    const hex = st.winding ? 0xb36b00 : 0x000000;
    matT.emissive.setHex(hex);
    matR.emissive.setHex(hex);
    weightG.position.y = st.yW;
    const yTop = st.yW + 0.105;
    rope.scale.set(1, OY - yTop, 1);
    rope.position.set(K321.ROPE_X, (OY + yTop) / 2, 0.12);
    const u = t - K321.PERIOD * Math.floor(t / K321.PERIOD);
    arrowB.visible = u >= 8 && u < 11.8;
  };
  pose();

  return {
    group: g,
    view: { pos: [0.12, 1.68, 5.7], target: [0.12, 1.66, 0] },
    notes: () => [
      { label: '단계', value: st.winding ? '감는 중 — 스프링이 G 를 밂' : '가는 중 — 추가 G 를 밂' },
      { label: '큰 바퀴 G', value: st.phiG.toFixed(1) + '° (멈추지 않음)' },
      { label: '큰 래칫', value: st.phiLR.toFixed(1) + '°' },
      { label: '스프링 S·S′ 길이', value: st.chord.toFixed(3) },
      { label: '추 높이', value: st.yW.toFixed(3) },
      { label: '메모', value: '감는 동안 추의 힘이 빠져도 걸쇠 T 가 큰 래칫을 붙잡고, 눌려 있던 스프링 S·S′ 가 펴지며 큰 바퀴 G 를 계속 민다' },
      { label: '메모', value: 'G 가 늘 돌아 S′ 가 걸쇠 T 밑을 지나므로 S′ 를 큰 래칫 창 안쪽으로 옮기고 스프링을 큰 래칫 앞면에 두었다. 두 래칫의 톱니는 모두 20 으로 했다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
