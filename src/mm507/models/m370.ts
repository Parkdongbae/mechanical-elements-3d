// 370 거울 연마 운동 — 손잡이가 크랭크를 돌리면 크랭크 핀이 긴 막대 위 끝을 원으로 끌고, 막대는 아래 레일의 두 안내 핀 사이로 미끄러지며 흔들린다.
// 막대 가운데 래칫 바퀴(앞에 거울이 붙음)가 연마판 위를 문지르고, 크랭크 축 편심이 막대 위 걸쇠를 움직여 한 바퀴마다 이 하나(15°)씩 바퀴를 돌린다.
// 설계표 docs/mm507-sheets/370.md · 키트 kit/k370.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { ratchetWheel } from '../kit/gear6';
import { zRod } from '../kit/k336';
import { K370, click370, crankParts370, eccRod370, eccentric370, frame370, handleArm370, longBar370, rubTrace370, state370, wheelOutline370, type State370 } from '../kit/k370';
import { paint } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const ZW = -0.1785; // 래칫 바퀴 중심 z (−0.2085 ~ −0.1485)

export default function buildM370(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 틀: 레일·벽 토막·안내 핀·연마판 ──
  for (const o of frame370()) g.add(o);

  // ── 크랭크: 축 받이 보스, 축, 편심, 크랭크 핀, 손잡이 팔·꼭지 ──
  const { shaft, handle, boss } = crankParts370();
  const C = K370.C;
  boss.position.set(C[0], C[1], 0);
  shaft.position.set(C[0], C[1], 0);
  const { ecc, pin } = eccentric370();
  ecc.position.set(C[0], C[1], 0);
  const arm = handleArm370();
  arm.position.set(C[0], C[1], 0);
  g.add(boss, shaft, ecc, pin, arm, handle);

  // ── 긴 막대(그룹 원점 = 크랭크 핀 K) ──
  const barG = new THREE.Group();
  barG.name = 'longBarGroup';
  const { bar, axle, spacer } = longBar370();
  barG.add(bar, axle, spacer);

  // 래칫 바퀴(막대 자식) + 거울(바퀴 자식)
  const ratchet = ratchetWheel(K370.TEETH, K370.R_OUT, K370.R_ROOT, 0.06, 0.042);
  ratchet.name = 'ratchet';
  ratchet.position.set(0, -K370.D_M, ZW);
  const ratchetBody = ratchet.children[0] as THREE.Mesh;
  ratchetBody.name = 'ratchetBody';
  if (ratchet.children[1]) ratchet.remove(ratchet.children[1]); // 키트 표시 막대는 거울 붉은 점이 대신한다
  ratchet.userData.outline = wheelOutline370();
  const mirror = mesh(new THREE.BoxGeometry(0.8, 0.8, 0.03), paint(0xdde6ec, { metalness: 0.85, roughness: 0.12 }));
  mirror.name = 'mirror';
  mirror.position.set(0, 0, -0.2235 - ZW);
  const mark = mesh(merge([zRod(0.025, -0.2085 - ZW, -0.2065 - ZW, 0, 0.0005, 24).translate(0.34, 0.34, 0)]), paint(0xc8553d));
  mark.name = 'mirrorMark';
  ratchet.add(mirror, mark);
  barG.add(ratchet);

  // 걸쇠 묶음(토막·팔·돌쩌귀 걸쇠·코일 스프링) + 안내 띠
  const clk = click370();
  barG.add(clk.strips, clk.group);
  g.add(barG);

  // ── 편심 막대(띠쇠 + 막대: 걸쇠 토막 핀까지) ──
  const eccRod = eccRod370();
  g.add(eccRod);

  // ── 문지른 자취 ──
  const trace = rubTrace370();
  g.add(trace.mesh);

  // ── 회전 화살표 · 이름표 ──
  const arrow = rotArrow(0.16, true);
  arrow.position.set(0.45, 3.05, 0.2);
  g.add(arrow);
  g.add(
    leaderTo(tag('손잡이', v(0.95, 3.15, 0.3)), 'handle'),
    leaderTo(tag('편심 바퀴', v(-1.3, 3.1, 0.3)), 'eccentric'),
    leaderTo(tag('긴 막대', v(1.1, 2.15, 0.3)), 'longBar'),
    leaderTo(tag('걸쇠', v(-1.3, 1.95, 0.3)), 'click'),
    leaderTo(tag('래칫 바퀴', v(1.3, 1.45, 0.3)), 'ratchetBody'),
    leaderTo(tag('거울', v(-1.45, 1.2, 0.3)), 'mirror'),
    leaderTo(tag('안내 핀', v(-1.2, 0.55, 0.3)), 'guidePinL'),
    leaderTo(tag('연마판', v(1.4, 0.62, 0.3)), 'bed'),
    leaderTo(tag('문지른 자취', v(1.35, 2.6, 0.3)), 'rubTrace')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State370 = state370(0);
  const apply = (): void => {
    st = state370(t);
    const th = st.theta;
    shaft.rotation.z = th;
    ecc.rotation.z = th;
    arm.rotation.z = th + Math.PI;
    pin.position.set(st.K[0], st.K[1], 0);
    handle.position.set(C[0] + K370.HANDLE_R * Math.cos(th + Math.PI), C[1] + K370.HANDLE_R * Math.sin(th + Math.PI), 0);
    barG.position.set(st.K[0], st.K[1], 0);
    barG.rotation.z = st.gamma;
    ratchet.rotation.z = st.psi;
    clk.group.position.set(0, -st.uc, 0);
    clk.setPhi(st.phi);
    eccRod.position.set(st.E[0], st.E[1], 0);
    eccRod.rotation.z = Math.atan2(st.Pc[1] - st.E[1], st.Pc[0] - st.E[0]);
    trace.set(t);
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.15, 1.75, 5.3], target: [0.05, 1.72, 0] },
    notes: () => [
      { label: '크랭크', value: '2 초에 한 바퀴' },
      { label: '막대 기울기', value: deg(st.gamma).toFixed(1) + '°' },
      { label: '거울 돈 각', value: deg(st.psi - K370.PSI0).toFixed(1) + '°' },
      { label: '걸쇠', value: st.phase === 'push' ? '래칫을 밂' : st.phase === 'ride' ? '물러나며 비탈을 타고 들림' : '딸깍 — 다음 이 앞에 앉음' },
      { label: '메모', value: '크랭크가 긴 막대 위 끝을 원으로 끌고, 막대는 아래 레일의 두 핀 사이로 미끄러지며 흔들린다. 크랭크 축의 편심이 막대 위 걸쇠를 밀어 한 바퀴마다 래칫 이 하나(15°)씩 거울을 돌려, 연마판 위를 문지르는 자리가 늘 바뀐다' },
      { label: '메모', value: '편심의 크기는 판화에 없어 정했다. 걸쇠는 판화처럼 휜 갈고리를 토막 팔 끝 핀에 매달고, 코일 스프링이 코를 래칫 쪽으로 늘 눌러 되돌아올 때 비탈을 타고 들렸다가 이 끝을 넘으면 딸깍 떨어진다. 크랭크는 판화보다 작게(0.25) 해 판 안에 넣었다. 거울은 래칫 바퀴에 고정되어 함께 움직이고 연마판이 고정이다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
