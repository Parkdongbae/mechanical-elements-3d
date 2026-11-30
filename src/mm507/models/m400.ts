// 400 네 동작 이송 장치(윌슨 특허, 재봉틀) — 가로축의 캠 C 가 돌면 둘레의 큰 돌기가 B 를 받쳐 올리고(올림), 캠 왼쪽 면이 A 의 밀 손가락을 밀어
// A·B 가 함께 왼쪽으로 나가고(앞으로), 돌기가 지나면 B 가 제 무게로 내려앉고(내림), 면이 물러나면 용수철이 A 를 되돌린다(뒤로). 이송 이 끝이 네모꼴 자취를 그린다.
// 설계표 docs/mm507-sheets/400.md · 키트 kit/k400.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { pedestalX } from '../kit/gear6';
import { coilSpring } from '../kit/gear2';
import { K400, barA400, barB400, camC400, frame400, state400, trail400, type State400 } from '../kit/k400';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

const DOG_GLOW: Record<string, number> = { 올림: 0x401010, 앞으로: 0x103a10, 내림: 0x101a40, 뒤로: 0x402410, 쉼: 0x000000 };

export default function buildM400(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 틀: 축받이 둘(받침 위), 안내 둘, 용수철 고정 토막, 바늘판 ──
  g.add(pedestalX(-0.25, K400.YS, K400.ZC, -1), pedestalX(1.15, K400.YS, K400.ZC, 1));
  const fr = frame400();
  g.add(fr.guides, fr.block, fr.plate);

  // ── 캠 C 와 축 ──
  const cam = camC400();
  g.add(cam.group);

  // ── 막대 A(갈래·핀·밀 손가락), 막대 B(이송 이) ──
  const armA = barA400();
  g.add(armA);
  const armB = barB400();
  g.add(armB.group);

  // ── 되돌림 용수철: A 다리 오른면 ↔ 고정 토막 왼면 ──
  const spring = coilSpring(0.05, 0.01, 8);
  spring.name = 'returnSpring';
  spring.position.set(-1.72, 1.5, K400.ZC);
  g.add(spring);

  // ── 자취(실제·확대) ──
  const tr = trail400();
  g.add(tr.trail, tr.ball, tr.inset);

  // ── 회전 화살표: 캠 오른쪽, 앞면이 올라가는 쪽 ──
  const arrow = rotArrow(0.2, false);
  arrow.rotation.y = Math.PI / 2;
  arrow.position.set(0.95, K400.YS, K400.ZC);
  g.add(arrow);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('A 막대', v(-1.45, 2.62, 0.55)), 'barA'),
    leaderTo(tag('B 막대', v(-0.45, 2.3, 0.55)), 'barB'),
    leaderTo(tag('확대 자취', v(0.45, 2.92, 0.55)), 'trailInset'),
    leaderTo(tag('이송 이', v(1.55, 2.62, 0.55)), 'feedDog'),
    leaderTo(tag('자취', v(1.62, 2.26, 0.55)), 'tipTrail'),
    leaderTo(tag('용수철', v(-1.5, 0.75, 0.55)), 'returnSpring'),
    leaderTo(tag('밀 손가락', v(-0.35, 0.65, 0.55)), 'pushFinger'),
    leaderTo(tag('C 캠', v(0.75, 0.65, 0.55)), 'camC'),
    leaderTo(tag('바늘판', v(1.75, 1.2, 0.55)), 'throatPlate')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State400 = state400(0);
  const dogMat = armB.dog.material as THREE.MeshPhysicalMaterial;
  const apply = (): void => {
    st = state400(t);
    cam.group.rotation.x = -2 * Math.PI * st.tau;
    armA.position.x = st.dA;
    armB.group.position.set(K400.PB0[0] + st.dA, K400.PB0[1], 0);
    armB.group.rotation.z = st.beta;
    spring.position.x = -1.72 + st.dA;
    spring.scale.x = 0.32 - st.dA;
    tr.setTip(st.tip);
    dogMat.emissive.setHex(DOG_GLOW[st.phase] ?? 0);
    dogMat.emissiveIntensity = st.tip[1] > 1.9 ? 2 : 1;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.2, 2.35, 5.6], target: [0.05, 1.55, 0.15] },
    notes: () => [
      { label: '캠 각', value: (360 * st.tau).toFixed(0) + '°' },
      { label: '동작', value: st.phase === '쉼' ? '쉬는 중' : st.phase },
      { label: 'B 들림', value: (st.beta / DEG).toFixed(2) + '°' },
      { label: 'A 이동', value: st.dA.toFixed(3) },
      { label: '메모', value: '캠 둘레의 돌기가 B 를 올리고, 캠 왼쪽 면이 A 를 앞(왼쪽)으로 민다. 돌기가 지나면 B 는 제 무게로 내려앉고, 용수철이 A 를 되돌린다' },
      { label: '메모', value: '올림 → 앞으로 → 내림 → 뒤로 — 이 끝이 네모꼴 자취를 그리며 천을 한 땀씩 보낸다' },
      { label: '메모', value: '판화에 없는 바늘판과 밀 손가락을 더했다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
