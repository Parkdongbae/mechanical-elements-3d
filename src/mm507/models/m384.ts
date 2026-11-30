// 384 나선 그리는 기구(헬리코그래프) — 나사 축(팔)을 바늘 둘레로 돌리면 종이에 닿은 작은 바퀴가 굴러 돌고,
// 바퀴 구멍이 나사라 축을 따라 바깥으로 나가며 먹지 아래 종이에 소용돌이를 찍는다. 입력은 팔 각 하나뿐, 나머지는 기하(r = r0·e^{k|ψ|}).
// 설계표 docs/mm507-sheets/384.md · 키트 kit/k384.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K384, arm384, fillTrace384, state384, trace384, type State384 } from '../kit/k384';
import { brass, darkSteel, paint, steel, wood } from '../../models/materials';
import { lathe, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const K = K384;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** z 축 회전체(프로파일 [반지름, z]) */
function zLathe(profile: [number, number][], segs = 40): THREE.BufferGeometry {
  const geo = lathe(profile, segs);
  geo.rotateX(Math.PI / 2);
  return geo;
}

export default function buildM384(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 제도판 · 종이 · 먹지(색 면이 아래) ──
  const board = mesh(box(-1.7, 1.7, 0.178, 3.18, -0.302, -0.26), wood(0xc8a878));
  board.name = 'board';
  g.add(board);
  const paper = mesh(box(-1.5, 1.5, 0.3, 3.1, -0.262, -0.255), paint(0xf7f3e8));
  paper.name = 'paper';
  g.add(paper);
  const transferMat = paint(0x22303f);
  transferMat.transparent = true;
  transferMat.opacity = 0.35;
  transferMat.depthWrite = false;
  const transfer = mesh(box(-1.45, 1.45, 0.36, 3.04, -0.252, -0.249), transferMat);
  transfer.name = 'transfer';
  transfer.castShadow = false;
  g.add(transfer);

  // ── 그려진 소용돌이(종이와 먹지 사이 납작 띠) ──
  const traceGeo = trace384(0);
  const traceMat = paint(0xff3b30);
  traceMat.side = THREE.DoubleSide;
  const trace = mesh(traceGeo, traceMat);
  trace.name = 'trace';
  trace.frustumCulled = false;
  trace.castShadow = false;
  g.add(trace);

  // ── 바늘(고정): 몸통 + 원뿔 끝 · 머리(놋쇠) · 받침 칼라 ──
  const pin = mesh(zLathe([[0, -0.29], [0.02, -0.2], [0.025, -0.2], [0.025, 0.105], [0, 0.105]], 32), darkSteel());
  pin.name = 'pin';
  pin.position.set(K.O[0], K.O[1], 0);
  g.add(pin);
  const pinHead = mesh(zLathe([[0, 0.07], [0.025, 0.07], [0.05, 0.1], [0.075, 0.1], [0.075, 0.13], [0, 0.13]], 40), brass());
  pinHead.name = 'pinHead';
  pinHead.position.set(K.O[0], K.O[1], 0);
  g.add(pinHead);
  const collar = mesh(zLathe([[0.02, -0.1], [0.05, -0.1], [0.05, -0.074], [0.02, -0.074], [0.02, -0.1]], 36), steel());
  collar.name = 'pinCollar';
  collar.position.set(K.O[0], K.O[1], 0);
  g.add(collar);

  // ── 팔(띠쇠 + 나사 축 + 나사산 + 바퀴 그룹) ──
  const { arm, wheelG } = arm384();
  arm.position.set(K.O[0], K.O[1], K.AXLE_Z);
  g.add(arm);

  // ── 회전 화살표(팔이 시계로 돌 때 / 되돌아올 때) ──
  const arrowCw = rotArrow(0.25, false);
  const arrowCcw = rotArrow(0.25, true);
  for (const a of [arrowCw, arrowCcw]) {
    a.position.set(1.45, 2.85, -0.05);
    g.add(a);
  }

  // ── 이름표 ──
  g.add(
    leaderTo(tag('고정 중심(바늘)', v(0.62, 2.12, 0.3)), 'pinHead'),
    leaderTo(tag('나사 축', v(-1.75, 2.55, 0.3)), 'axle'),
    leaderTo(tag('작은 바퀴', v(1.7, 1.2, 0.3)), 'wheel'),
    leaderTo(tag('먹지', v(-1.8, 0.55, 0.0)), 'transfer'),
    leaderTo(tag('제도 용지', v(1.62, 0.5, 0.0)), 'paper'),
    leaderTo(tag('그려진 소용돌이', v(-1.55, 3.05, 0.0)), 'trace')
  );

  let st: State384 = state384(0);
  const apply = (): void => {
    st = state384(t);
    arm.rotation.z = st.psi;
    wheelG.position.x = st.r;
    wheelG.rotation.x = st.phi;
    fillTrace384(traceGeo, st.psiShown);
    arrowCw.visible = !st.returning;
    arrowCcw.visible = st.returning;
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.9, 2.2, 6.6], target: [0.0, 1.72, -0.15] },
    notes: () => [
      { label: '팔 각', value: deg(st.psi).toFixed(0) + '°' },
      { label: '바퀴 자리(중심에서)', value: st.r.toFixed(3) },
      { label: '바퀴 회전', value: (st.phi / (2 * Math.PI)).toFixed(2) + ' 바퀴' },
      { label: '메모', value: '팔을 돌리면 종이에 닿은 바퀴가 굴러 돌고, 바퀴 구멍이 나사라 축을 따라 바깥으로 나간다. 그래서 닿는 점이 한 바퀴마다 중심에서 멀어지며 소용돌이를 그리고, 바퀴 테가 먹지를 눌러 종이에 찍는다' },
      { label: '메모', value: '판화는 종이를 바닥에 둔 옆모습이다. 소용돌이가 보이게 종이를 세워 붙였다. 바퀴가 구르고 나사로 나아가면 반지름이 한 바퀴마다 같은 비(1.46)로 커진다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
