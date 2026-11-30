// 397 연속 회전을 간헐 왕복으로(재봉틀 북) — 크랭크 핀이 지레의 반원 홈을 따라 반 바퀴 미끄러지는 동안 지레와 위 막대는 쉬고,
// 나머지 반 바퀴에는 핀이 지레를 25° 젖혔다 되돌려 연결 막대가 위 미끄럼 막대를 0.92 나갔다 돌아오게 한다. 크랭크 각 하나만 입력, 나머지는 닫힌 식.
// 설계표 docs/mm507-sheets/397.md · 키트 kit/k397.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K397, box397, crank397, lever397, state397, zCyl, zExt, type State397 } from '../kit/k397';
import { castIron, steel, wood } from '../../models/materials';
import { circlePath, merge, mesh, stadiumShape } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM397(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [Px, Py] = K397.P;
  const [Cx, Cy] = K397.C;

  // ── 고정: 지레 축 받침 · 축 핀 ──
  const pivot = mesh(box397(0.13, 0.37, 0.178, 0.44, -0.12, -0.01), castIron());
  pivot.name = 'leverPivot';
  const pivotPin = mesh(merge([zCyl(0.03, -0.11, 0.064, Px, Py, 32), zCyl(0.045, 0.064, 0.074, Px, Py, 32)]), steel());
  pivotPin.name = 'leverPin';
  g.add(pivot, pivotPin);

  // ── 앞 받침대(크랭크 축을 앞에서 받침) ──
  const armShape = new THREE.Shape();
  armShape.moveTo(0.68, 1.64);
  armShape.lineTo(1.46, 1.64);
  armShape.lineTo(1.46, 1.74);
  armShape.lineTo(0.68, 1.74);
  armShape.closePath();
  armShape.holes.push(circlePath(Cx, Cy, 0.05));
  const ring = new THREE.Shape();
  ring.absarc(Cx, Cy, 0.09, 0, Math.PI * 2, false);
  ring.holes.push(circlePath(Cx, Cy, 0.042));
  const bracket = mesh(
    merge([
      zExt(armShape, 0.2, 0.28),
      zExt(ring, 0.202, 0.278),
      box397(1.36, 1.46, 0.178, 1.738, 0.202, 0.278),
      box397(1.3, 1.52, 0.178, 0.24, 0.14, 0.34)
    ]),
    castIron()
  );
  bracket.name = 'frontBracket';
  g.add(bracket);

  // ── 막대 안내 둘(뒤판에 붙음) ──
  const guideGeos: THREE.BufferGeometry[] = [];
  for (const cx of [-0.4, 0.55]) {
    guideGeos.push(
      box397(cx - 0.08, cx + 0.08, 2.58, 2.82, -0.31, -0.042),
      box397(cx - 0.08, cx + 0.08, 2.742, 2.8, -0.05, 0.035),
      box397(cx - 0.08, cx + 0.08, 2.6, 2.658, -0.05, 0.035)
    );
  }
  const guides = mesh(merge(guideGeos), castIron());
  guides.name = 'barGuides';
  g.add(guides);

  // ── 흔들 지레 · 크랭크 ──
  const leverGrp = lever397();
  const slotMesh = leverGrp.getObjectByName('leverSlot') as THREE.Mesh;
  const crankGrp = crank397();
  g.add(leverGrp, crankGrp);

  // ── 연결 막대(로컬: 꼭대기 핀 T 가 원점, 귀 핀 G 가 +x 로 1.30) ──
  const linkShape = stadiumShape(0, 0, K397.LINK, 0, 0.03);
  linkShape.holes.push(circlePath(0, 0, 0.022), circlePath(K397.LINK, 0, 0.022));
  const link = mesh(zExt(linkShape, 0.066, 0.09), steel({ color: 0xc9ced6 }));
  link.name = 'link';
  g.add(link);

  // ── 위 미끄럼 막대 + 귀 + 귀 핀(그룹 원점 x = x_G) ──
  const slide = new THREE.Group();
  slide.name = 'slideGroup';
  const bar = mesh(box397(-0.6, 1.8, 2.66, 2.74, -0.04, 0.04), wood(0xb08850));
  bar.name = 'slideBar';
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.04, 2.7);
  earShape.lineTo(-0.04, K397.YG);
  earShape.absarc(0, K397.YG, 0.04, Math.PI, Math.PI * 2, false);
  earShape.lineTo(0.04, 2.7);
  earShape.closePath();
  const ear = mesh(merge([zExt(earShape, 0.038, 0.062)]), steel());
  ear.name = 'slideEar';
  const earPin = mesh(merge([zCyl(0.02, 0.04, 0.092, 0, K397.YG, 32), zCyl(0.03, 0.092, 0.098, 0, K397.YG, 32)]), steel());
  earPin.name = 'earPin';
  slide.add(bar, ear, earPin);
  g.add(slide);

  // ── 회전 화살표 · 이름표 ──
  const arr = rotArrow(0.2, true);
  arr.position.set(Cx, Cy, 0.32);
  g.add(arr);
  g.add(
    leaderTo(tag('흔들 지레', v3(-0.75, 1.55, 0.3)), 'lever'),
    leaderTo(tag('굽은 홈', v3(-0.8, 1.05, 0.3)), 'leverSlot'),
    leaderTo(tag('크랭크', v3(1.75, 2.15, 0.3)), 'crankArm'),
    leaderTo(tag('크랭크 핀', v3(1.75, 1.25, 0.3)), 'crankPin'),
    leaderTo(tag('연결 막대', v3(-1.3, 2.2, 0.3)), 'link'),
    leaderTo(tag('미끄럼 막대', v3(0.3, 3.05, 0.3)), 'slideBar'),
    leaderTo(tag('안내', v3(1.55, 3.05, 0.3)), 'barGuides'),
    leaderTo(tag('지레 축', v3(-0.6, 0.42, 0.3)), 'leverPivot'),
    leaderTo(tag('앞 받침대', v3(1.8, 0.6, 0.3)), 'frontBracket')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  const barMat = bar.material as THREE.MeshStandardMaterial;
  const slotMat = slotMesh.material as THREE.MeshStandardMaterial;
  let st: State397 = state397(0);
  const apply = (): void => {
    st = state397(t);
    crankGrp.rotation.z = st.theta * DEG;
    leverGrp.rotation.z = st.beta * DEG;
    const G: [number, number] = [st.xG, K397.YG];
    link.position.set(st.T[0], st.T[1], 0);
    link.rotation.z = Math.atan2(G[1] - st.T[1], G[0] - st.T[0]);
    slide.position.x = st.xG;
    barMat.emissive.setHex(st.dwell ? 0x2a3a10 : 0x000000);
    slotMat.emissive.setHex(st.dwell ? 0x000000 : 0x664400);
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.55, 5.6], target: [0, 1.55, 0] },
    notes: () => [
      { label: '크랭크 각', value: (((st.theta - 72) % 360 + 360) % 360).toFixed(0) + '°' },
      { label: '지레 각', value: st.beta.toFixed(1) + '°' },
      { label: '막대 위치', value: (st.xG + 0.9798).toFixed(3) },
      { label: '상태', value: st.dwell ? '쉼 — 핀이 홈을 따라 미끄러짐' : '왕복 — 핀이 지레를 젖힘' },
      { label: '메모', value: '홈이 크랭크 원과 같은 반지름의 반원이라, 핀이 왼쪽 반원을 도는 동안 지레는 꼼짝 않는다' },
      { label: '메모', value: '판화의 홈은 반원보다 짧고 크랭크가 커서, 계속 돌 수 있게 홈을 반원으로 늘리고 크랭크를 줄였다(젖힘 25°)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
