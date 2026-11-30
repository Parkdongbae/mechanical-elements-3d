// 318 시계 속도 조절기 — 두 커브 핀이 스프링의 한 점 P 를 잡아 그 바깥은 움직이지 않게 하고, 핀을 옮겨 작용 길이를 바꾼다.
// 바늘 각만 시간표, 진동수 √(L270/L), 바퀴 각 90°·sin∫2πf dt. 설계표 docs/mm507-sheets/318.md · 부품은 kit/k318
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, shaftZ, tag } from '../kit';
import { darkSteel, paint, steel } from '../../models/materials';
import { lathe, mesh, tubeProfile } from '../../models/parts/geom';
import { D2R, K318, balance318, lever318, scale318, spring318, state318 } from '../kit/k318';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K318;

export default function buildM318(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [ox, oy] = K.O;
  g.add(shaftZ(ox, oy, 0.19, 0.03));

  // 뒤 사이 관(고정) — 보스 윗면 −0.20 속에 0.002 박음, 허브 뒷면 −0.02 와 0.001
  const tubeGeo = lathe(tubeProfile(0.031, 0.05, -0.202, -0.021, 0), 32);
  tubeGeo.rotateX(Math.PI / 2);
  const tube = mesh(tubeGeo, darkSteel());
  tube.position.set(ox, oy, 0);
  g.add(tube);

  const balance = balance318();
  balance.position.set(ox, oy, 0);
  g.add(balance);

  // 스프링(매 프레임 다시 만듦) — 작용 부분 밝은 파랑, 죽은 부분 어둡게
  const springG = new THREE.Group();
  springG.position.set(ox, oy, 0);
  const activeMat = paint(0x2f7de1);
  const active = mesh(new THREE.BufferGeometry(), activeMat);
  active.name = 'springActive';
  const dead = mesh(new THREE.BufferGeometry(), darkSteel());
  dead.name = 'springDead';
  springG.add(active, dead);
  g.add(springG);

  // 고정 고리(축에 고정, 레버가 그 위에서 돎) · 스터드 팔 · 스터드 R
  const ringGeo = lathe(tubeProfile(0.031, 0.104, 0.097, 0.155, 0.003), 64);
  ringGeo.rotateX(Math.PI / 2);
  const fixedRing = mesh(ringGeo, steel());
  fixedRing.name = 'fixedRing';
  fixedRing.position.set(ox, oy, 0);
  g.add(fixedRing);
  const studMat = steel();
  const armBox = mesh(new THREE.BoxGeometry(0.36, 0.04, 0.015), studMat);
  armBox.position.set(ox - 0.28, oy, 0.1325);
  g.add(armBox);
  // 스터드: 위 0.142(팔 앞면 0.14 보다 0.002 앞), 아래 0.055
  const stud = mesh(new THREE.BoxGeometry(0.05, 0.05, 0.087), studMat);
  stud.name = 'studR';
  stud.position.set(ox - K.R_OUT, oy, 0.0985);
  g.add(stud);

  const lever = lever318();
  lever.position.set(ox, oy, 0);
  g.add(lever);
  g.add(scale318());

  g.add(
    leaderTo(tag('균형 바퀴', v(-1.25, 2.98, 0.3)), 'balanceRim'),
    leaderTo(tag('균형 스프링', v(1.25, 2.95, 0.3)), 'springActive'),
    leaderTo(tag('R 스터드', v(-1.25, 2.62, 0.3)), 'studR'),
    leaderTo(tag('P 커브 핀', v(1.25, 1.2, 0.3)), 'curbPinOuter'),
    leaderTo(tag('조절 바늘', v(-1.25, 1.2, 0.3)), 'regLever'),
    leaderTo(tag('느리게', v(-1.25, 0.62, 0.3)), 'slowZone'),
    leaderTo(tag('빠르게', v(1.25, 0.62, 0.3)), 'fastZone')
  );

  let t = 0;
  let st = state318(0);
  const place = (): void => {
    st = state318(t);
    balance.rotation.z = st.beta * D2R;
    lever.rotation.z = (st.alphaP - 270) * D2R;
    const sp = spring318(st.beta, st.alphaP);
    active.geometry.dispose();
    dead.geometry.dispose();
    active.geometry = sp.active;
    dead.geometry = sp.dead;
    active.userData.outline = sp.outline;
  };
  place();

  return {
    group: g,
    view: { pos: [0, 1.78, 4.5], target: [0, 1.78, 0] },
    notes: () => [
      { label: '바늘 자리', value: st.alphaP > 271 ? 'FAST 쪽' : st.alphaP < 269 ? 'SLOW 쪽' : '가운데' },
      { label: '스프링 작용 길이', value: st.L.toFixed(3) },
      { label: '진동수', value: st.f.toFixed(3) + ' Hz' },
      { label: '빠르기 변화', value: ((st.f - 1) * 100).toFixed(1) + ' %' },
      { label: '메모', value: '두 커브 핀 바깥의 스프링(어두운 부분)은 움직이지 않는다 — 핀이 축 쪽으로 오면 움직이는 파란 부분이 짧아져 세지고 바퀴가 빨리 흔들린다' },
      { label: '메모', value: '빠르기 변화는 보이게 과장했다(실제 조속기는 하루 몇 분, 모델은 ±2.4 %). 핀이 지나는 바깥 감김은 축과 같은 중심의 원호로 만들었다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
