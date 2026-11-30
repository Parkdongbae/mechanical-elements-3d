// 415 딕슨의 방향 바꿈 간헐 회전 — 레버 A 가 ±15° 흔들리면, 테 안쪽에 닿은 걸쇠(빨강 C 또는 파랑 B)가 미는 쪽으로 갈 때만 버팀대처럼 끼어 바퀴 D 를 30° 씩 끈다.
// 작은 크랭크 E 를 반 바퀴 돌리면 끈 하나가 맞물린 걸쇠를 들고 다른 걸쇠는 스프링이 테에 내려 바퀴 방향이 바뀐다(레버가 끝에 멈춘 동안).
// 설계표 docs/mm507-sheets/415.md · 키트 kit/k415.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, rotArrow, tag } from '../kit';
import { coilSpring } from '../kit/gear2';
import { K415, axle415, cordPath415, crankE415, guide415, lever415, pawl415, rod415, state415, wheelD415, type State415 } from '../kit/k415';
import { steel } from '../../models/materials';
import { setMM } from '../kit/mm';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const C = K415.C;

export default function buildM415(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 고정: 바퀴 축·너트·뒤 보스, 안내 레일·받침 기둥 ──
  for (const o of axle415()) g.add(o);
  const gd = guide415();
  g.add(gd.guide, gd.post);

  // ── 바퀴 D ──
  const wheel = wheelD415();
  wheel.position.set(C[0], C[1], 0);
  g.add(wheel);

  // ── 레버 A(+ 걸쇠·작은 크랭크·끈·스프링) ──
  const lv = lever415();
  const leverG = lv.group;
  leverG.position.set(C[0], C[1], 0);
  const pB = pawl415(0x2f6db5, 'pawlB');
  const pC = pawl415(0xc8553d, 'pawlC');
  pB.group.position.set(K415.HB[0], K415.HB[1], 0);
  pC.group.position.set(K415.HC[0], K415.HC[1], 0);
  const crank = crankE415();
  crank.group.position.set(K415.QE[0], K415.QE[1], 0);

  const cordB = new Rope(0.006);
  cordB.group.name = 'cordB';
  const cordC = new Rope(0.006);
  cordC.group.name = 'cordC';
  for (const r of [cordB, cordC]) {
    // 줄 메시는 setPath 때 처음 생기므로 재질을 직접 바꾼다(Opus 판정: 전에는 삼줄색 그대로였음)
    const m = (r as unknown as { mat: THREE.MeshStandardMaterial }).mat;
    m.color.set(0xfff0c0);
    m.roughness = 0.6;
  }

  const mkSpring = (name: string): THREE.Mesh => {
    const s = coilSpring(0.014, 0.003, 7);
    s.name = name;
    s.material = steel({ color: 0xf4f7fa });
    s.position.z = K415.SPRING_Z;
    return s;
  };
  const springB = mkSpring('springB');
  const springC = mkSpring('springC');
  leverG.add(pB.group, pC.group, crank.group, cordB.group, cordC.group, springB, springC);
  g.add(leverG);

  // ── 연결 막대·미끄럼 토막 ──
  const rod = rod415();
  g.add(rod, gd.slider);

  // ── 회전 화살표 둘 · 이름표 ──
  const arrowC = rotArrow(0.22, true);
  const arrowB = rotArrow(0.22, false);
  arrowC.position.set(-0.95, 2.75, 0.1);
  arrowB.position.set(-0.95, 2.75, 0.1);
  g.add(arrowC, arrowB);
  g.add(
    leaderTo(tag('A 레버', v(1.55, 0.35, 0.3)), 'lever'),
    leaderTo(tag('B 걸쇠', v(-1.45, 2.65, 0.3)), 'pawlB'),
    leaderTo(tag('C 걸쇠', v(1.7, 2.55, 0.3)), 'pawlC'),
    leaderTo(tag('D 바퀴', v(-1.45, 0.7, 0.3)), 'rimD'),
    leaderTo(tag('E 작은 크랭크', v(-0.85, 3.15, 0.3)), 'crankE'),
    leaderTo(tag('끈', v(0.95, 3.1, 0.3)), 'cordC'),
    leaderTo(tag('스프링', v(-1.5, 1.6, 0.3)), 'springB'),
    leaderTo(tag('연결 막대', v(1.65, 1.35, 0.3)), 'rod')
  );

  const attach = (H: readonly [number, number], phi: number, sy: number): [number, number] => {
    const lx = K415.SPRING_AT;
    const ly = sy * 0.035;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    return [H[0] + c * lx - s * ly, H[1] + s * lx + c * ly];
  };
  const setSpring = (sp: THREE.Mesh, post: readonly [number, number], a: [number, number]): void => {
    const dx = a[0] - post[0];
    const dy = a[1] - post[1];
    sp.position.x = post[0];
    sp.position.y = post[1];
    sp.rotation.z = Math.atan2(dy, dx);
    sp.scale.x = Math.hypot(dx, dy);
  };
  const z = K415.CORD_Z;
  const setCord = (r: Rope, Q: [number, number], A: [number, number]): void => {
    r.setPath(cordPath415(Q, A, K415.CORD_L).map((p) => v(p[0], p[1], z)));
    setMM(r.group, { point: [A[0], A[1], z] });
  };

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State415 = state415(0);
  const apply = (): void => {
    st = state415(t);
    wheel.rotation.z = st.psi;
    leverG.rotation.z = st.lam;
    pB.group.rotation.z = st.phiB;
    pC.group.rotation.z = st.phiC;
    crank.group.rotation.z = st.eps;
    setCord(cordC, st.Q, st.AC);
    // 끈 B 는 E 핀 쪽을 끝점으로 검사한다 — 경로는 E 핀 → 고리 B, 검사 점은 E 핀
    setCord(cordB, st.Q, st.AB);
    setMM(cordB.group, { point: [st.Q[0], st.Q[1], z] });
    setSpring(springB, K415.POST_B, attach(K415.HB, st.phiB, +1));
    setSpring(springC, K415.POST_C, attach(K415.HC, st.phiC, -1));
    rod.position.set(st.P[0], st.P[1], 0);
    rod.rotation.z = Math.atan2(st.S[1] - st.P[1], st.S[0] - st.P[0]);
    gd.slider.position.set(st.S[0], st.S[1], 0);
    const showC = st.eps < Math.PI / 2;
    arrowC.visible = showC;
    arrowB.visible = !showC;
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.15, 1.68, 5.0], target: [0.15, 1.66, 0] },
    notes: () => [
      { label: '레버 A', value: deg(st.lam).toFixed(1) + '°' },
      { label: '바퀴 D', value: deg(st.psi).toFixed(1) + '°' },
      { label: '맞물린 걸쇠', value: st.contactC ? 'C — 바퀴가 반시계로 조금씩' : st.contactB ? 'B — 바퀴가 시계로 조금씩' : '바꾸는 중 (둘 다 들림)' },
      { label: '한 번 흔들 때', value: '30° (레버가 미는 쪽으로 갈 때만)' },
      { label: '메모', value: '레버 A 가 흔들리면, 테 안쪽에 닿은 걸쇠가 미는 쪽으로 갈 때는 버팀대처럼 끼어 바퀴 D 를 함께 끌고, 되돌아올 때는 미끄러져 바퀴는 멈춰 있다 — 그래서 바퀴가 한 방향으로 끊어 끊어 돈다' },
      { label: '메모', value: '작은 크랭크 E 를 반 바퀴 돌리면 한쪽 끈이 당겨져 맞물린 걸쇠를 들어 올리고, 다른 쪽 끈이 느슨해져 스프링이 반대쪽 걸쇠를 테에 닿게 한다 — 바퀴가 도는 방향이 바뀐다. 테 안쪽이 매끈해 걸쇠는 이에 걸리지 않고 마찰로 끼어 끈다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
