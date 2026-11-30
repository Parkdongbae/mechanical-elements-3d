// 412 캡스턴 밑의 유성 기어 — 캡스턴 막대로 드럼머리(가운데 기어)를 돌리면 축이 고정된 유성 기어 셋이 반대로 돌며 배럴 안쪽 이(링)를 밀어
// 링이 드럼머리와 반대 방향으로 3분의 1 빠르기로 돈다. 링 바깥 래칫 테에 멈춤쇠 둘이 걸려 되돌지 못하고, 코가 비탈을 타고 들렸다 딸깍 떨어진다(접촉 이분법).
// 설계표 docs/mm507-sheets/412.md · 키트 kit/k412.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { coilSpring, displayStand, internalGear, leaderTo, rotArrow, spurGear, tag } from '../kit';
import { zRod, zTube } from '../kit/k336';
import { K412, carrierOutline412, pawl412, ratchetRing412, state412, type State412 } from '../kit/k412';
import { brass, castIron, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const [CX, CY] = K412.C;

/** z 축 CylinderGeometry(끝면이 정면을 봄), 깊이 z0 ~ z1 */
function zCyl(r: number, z0: number, z1: number, segs = 64): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

export default function buildM412(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 받침 테(고정): 링 뒷면이 앞면에 얹힘 ──
  const baseTrack = mesh(zTube(1.18, 1.3, -0.31, -0.062, 0.002, 128), paint(0x4a4f55, { roughness: 0.6, metalness: 0.6 }));
  baseTrack.name = 'baseTrack';
  baseTrack.position.set(CX, CY, 0);
  g.add(baseTrack);

  // ── 스핀들 보스(고정) · 스핀들(드럼머리와 함께 돎) ──
  const boss = mesh(zCyl(0.1, -0.31, -0.2), castIron());
  boss.name = 'spindleBoss';
  boss.position.set(CX, CY, 0);
  const spindle = mesh(zRod(0.05, -0.24, 0.27, 0, 0, 40), steel());
  spindle.name = 'spindle';
  spindle.position.set(CX, CY, 0);
  g.add(boss, spindle);

  // ── 고정 받침판(세 잎) ──
  const cShape = shapeFrom(carrierOutline412());
  cShape.holes.push(circlePath(0, 0, 0.06));
  const carrier = mesh(extrude(cShape, 0.06, 0.003, 24), paint(0x6b7a5e, { roughness: 0.55, metalness: 0.5 }));
  carrier.name = 'carrier';
  carrier.position.set(CX, CY, -0.13);
  g.add(carrier);

  // ── 유성 축 셋(고정) · 유성 기어 셋 ──
  const planets: THREE.Group[] = [];
  K412.PLANET_A.forEach((a, j) => {
    const x = CX + K412.PLANET_R * Math.cos(a);
    const y = CY + K412.PLANET_R * Math.sin(a);
    const pin = mesh(merge([zRod(0.04, -0.31, 0.07, 0, 0, 32), zRod(0.06, 0.06, 0.08, 0.004, 0.004, 32)]), steel());
    pin.name = `planetPin${j}`;
    pin.position.set(x, y, 0);
    const pl = spurGear(K412.Z_PLANET, K412.M, { width: 0.12 });
    pl.name = `planet${j}`;
    pl.position.set(x, y, 0);
    planets.push(pl);
    g.add(pin, pl);
  });

  // ── 가운데 기어 ──
  const sun = spurGear(K412.Z_SUN, K412.M, { width: 0.12, driver: true });
  sun.name = 'sunGear';
  sun.position.set(CX, CY, 0);
  g.add(sun);

  // ── 링(배럴 안쪽 기어) + 래칫 테(자식) ──
  const ring = internalGear(K412.Z_RING, K412.M, { width: 0.12, wall: 0.08 });
  ring.name = 'ringGear';
  ring.position.set(CX, CY, 0);
  const rk = K412.RATCHET;
  const ratchet = ratchetRing412(rk.n, rk.rTip, rk.rRoot, rk.rIn, 0.116);
  ratchet.name = 'ratchetRing';
  ring.add(ratchet);
  g.add(ring);

  // ── 드럼머리(스핀들과 함께) + 막대 구멍 넷 + 위 덮개 ──
  const drum = new THREE.Group();
  drum.name = 'drumheadGroup';
  const drumBody = mesh(zCyl(0.22, 0.12, 0.26, 80), wood(0x9a7448));
  drumBody.name = 'drumhead';
  drum.add(drumBody);
  for (let i = 0; i < 4; i++) {
    const hole = new THREE.CylinderGeometry(0.03, 0.03, 0.004, 24);
    hole.rotateZ(Math.PI / 2); // 축 = x
    hole.translate(0.222, 0, 0.19);
    hole.rotateZ(i * 90 * DEG);
    drum.add(mesh(hole, paint(0x2a2018, { roughness: 0.8, metalness: 0 })));
  }
  const cap = mesh(zCyl(0.08, 0.26, 0.28, 48), brass());
  cap.name = 'drumCap';
  drum.add(cap);
  drum.position.set(CX, CY, 0);
  g.add(drum);

  // ── 캡스턴 막대(드럼머리와 함께) ──
  const bar = new THREE.Group();
  bar.name = 'capstanBar';
  // 막대를 세 토막으로 — 이름표 지시선이 늘 가운데 토막을 가리키게(사용자 지적: 막대 끝을 가리켜 헷갈림)
  const barMat = wood(0xc9a46a);
  const barIn = new THREE.BoxGeometry(0.25, 0.07, 0.06);
  barIn.translate(0.325, 0, 0.19);
  const barMid = new THREE.BoxGeometry(0.3, 0.07, 0.06);
  barMid.translate(0.6, 0, 0.19);
  const barOut = new THREE.BoxGeometry(0.25, 0.07, 0.06);
  barOut.translate(0.875, 0, 0.19);
  const barHead = new THREE.SphereGeometry(0.045, 24, 16);
  barHead.translate(1.0, 0, 0.19);
  const barMidMesh = mesh(barMid, barMat);
  barMidMesh.name = 'capstanBarMid';
  bar.add(mesh(merge([barIn, barOut, barHead]), barMat), barMidMesh);
  bar.position.set(CX, CY, 0);
  g.add(bar);

  // ── 멈춤쇠 둘 · 돌쩌귀 핀 · 스프링 기둥 · 스프링 ──
  const pawlTop = new THREE.Group();
  pawlTop.name = 'pawlTop';
  pawlTop.add(pawl412(K412.NL1));
  pawlTop.position.set(K412.P1[0], K412.P1[1], 0);
  const pawlBottom = new THREE.Group();
  pawlBottom.name = 'pawlBottom';
  pawlBottom.add(pawl412(K412.NL2));
  pawlBottom.position.set(K412.P2[0], K412.P2[1], 0);
  g.add(pawlTop, pawlBottom);
  [K412.P1, K412.P2].forEach((p, i) => {
    const pin = mesh(merge([zRod(0.025, -0.31, 0.06, 0, 0, 24), zRod(0.04, 0.05, 0.07, 0.003, 0.003, 24)]), steel());
    pin.name = `pawlPin${i}`;
    pin.position.set(p[0], p[1], 0);
    g.add(pin);
  });
  const posts: [number, number][] = [
    [0.8, 2.88],
    [0.95, 0.6]
  ];
  for (const [x, y] of posts) {
    const post = mesh(zRod(0.02, -0.31, 0.03, 0.002, 0.002, 20), steel());
    post.position.set(x, y, 0);
    g.add(post);
  }
  const springMat = paint(0xf4f7fa, { roughness: 0.25, metalness: 0.6 });
  const springTop = coilSpring(0.018, 0.004, 7);
  springTop.name = 'springTop';
  springTop.material = springMat;
  const springBottom = coilSpring(0.018, 0.004, 7);
  springBottom.name = 'springBottom';
  springBottom.material = springMat;
  g.add(springTop, springBottom);

  // ── 회전 화살표 ──
  const arrow1 = rotArrow(0.14, false);
  arrow1.position.set(0, 1.7, 0.3);
  const arrow2 = rotArrow(0.2, true);
  arrow2.position.set(-1.05, 2.85, 0.1);
  g.add(arrow1, arrow2);

  // ── 이름표 아홉 ──
  g.add(
    leaderTo(tag('가운데 기어', v(-1.25, 2.95, 0.3)), 'sunGear'),
    leaderTo(tag('유성 기어', v(-1.45, 2.35, 0.3)), 'planet1'),
    leaderTo(tag('배럴 안쪽 기어', v(-1.2, 0.7, 0.3)), 'ringGear'),
    leaderTo(tag('고정 받침판', v(1.75, 1.2, 0.3)), 'carrier'),
    leaderTo(tag('멈춤쇠', v(1.75, 2.65, 0.3)), 'pawlTop'),
    leaderTo(tag('래칫 테', v(1.75, 1.85, 0.3)), 'ratchetRing'),
    leaderTo(tag('캡스턴 막대', v(-1.35, 1.5, 0.3)), 'capstanBarMid'),
    leaderTo(tag('스프링', v(0.25, 3.2, 0.3)), 'springTop'),
    leaderTo(tag('드럼머리', v(1.7, 0.6, 0.3)), 'drumhead')
  );

  // ── 스프링 맞춤: 기둥 ↔ 멈춤쇠 가장자리 점 ──
  const fitSpring = (sp: THREE.Mesh, post: [number, number], P: [number, number], beta: number, local: [number, number]): void => {
    const c = Math.cos(beta);
    const s = Math.sin(beta);
    const ex = P[0] + c * local[0] - s * local[1];
    const ey = P[1] + s * local[0] + c * local[1];
    const dx = ex - post[0];
    const dy = ey - post[1];
    sp.position.set(post[0], post[1], 0);
    sp.rotation.z = Math.atan2(dy, dx);
    sp.scale.x = Math.hypot(dx, dy);
  };

  // ── 자세: 닫힌 식 + 멈춤쇠 접촉 ──
  let st: State412 = state412(0);
  const apply = (): void => {
    st = state412(t);
    spindle.rotation.z = st.theta;
    sun.rotation.z = st.theta;
    drum.rotation.z = st.theta;
    bar.rotation.z = st.theta;
    for (const p of planets) p.rotation.z = st.phi;
    ring.rotation.z = st.thetaR;
    pawlTop.rotation.z = st.beta1;
    pawlBottom.rotation.z = st.beta2;
    fitSpring(springTop, posts[0]!, K412.P1, st.beta1, [-0.35, -0.04]);
    fitSpring(springBottom, posts[1]!, K412.P2, st.beta2, [-0.35, 0.04]);
  };
  apply();

  const deg = (r: number): number => r / DEG;
  const mod = (a: number, m: number): number => ((a % m) + m) % m;
  return {
    group: g,
    view: { pos: [0.25, 1.75, 5.0], target: [0.15, 1.7, 0] },
    notes: () => [
      { label: '드럼머리', value: '시계 60°/s' },
      { label: '배럴', value: '반시계 20°/s' },
      { label: '빠르기 비', value: '3 : 1 (반대 방향)' },
      { label: '방식', value: '잠금 풀림 — 3 배 힘' },
      { label: '배럴 돈 각', value: mod(deg(st.thetaR), 360).toFixed(0) + '°' },
      {
        label: '메모',
        value: '캡스턴 막대로 드럼머리(가운데 기어)를 돌리면, 축이 고정된 유성 기어 셋이 반대로 돌며 배럴 안쪽 이를 밀어 배럴이 드럼머리와 반대 방향으로 3 분의 1 빠르기로 돈다. 빠르기가 3 분의 1 이니 힘은 3 배'
      },
      {
        label: '메모',
        value: '드럼머리를 배럴에 잠그면 둘이 함께 돌아 단일 힘이 된다(이때는 유성 기어가 빠져야 함 — 이 장면에서는 보이지 않음). 멈춤쇠 둘은 배럴이 되돌아 풀리지 않게 래칫 테에 걸려 딸깍거린다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
