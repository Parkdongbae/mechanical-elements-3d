// 369 사이클로이드 면 진자 — 매단 점 양쪽의 사이클로이드 볼에 줄이 감기며 흔들리는 길이가 줄어, 추가 사이클로이드를 그린다.
// 크게(±90°)·작게(±40°) 흔들어도 한 번 오가는 시간이 3.00 s 로 같다(등시성).
// 설계표 docs/mm507-sheets/369.md · 부품·식은 kit/k369
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, tag } from '../kit';
import { K369, bobPath369, cheek369, cordPoints369, cycT369, startMarks369, state369, stopwatch369, type State369 } from '../kit/k369';
import { paint, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const WOOD = 0x7a5a3a;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
};

/** 폭 0.05 두께 0.10 막대 — (x0,y0) → (x1,y1) */
const brace = (x0: number, y0: number, x1: number, y1: number): THREE.BufferGeometry => {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const g = new THREE.BoxGeometry(0.05, len, 0.1);
  g.rotateZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  return g;
};

export default function buildM369(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 틀: 가로대·매단 토막·받침 토막·기둥 둘·빗대 둘 ──
  const frame = mesh(
    merge([
      box(-0.9, 0.9, 3.06, 3.16, -0.06, 0.06),
      box(-0.05, 0.05, 3.0, 3.06, -0.06, 0.06),
      box(-0.2, 0.2, 2.98, 3.16, -0.3, -0.06),
      box(0.59, 0.65, 2.23, 3.06, -0.05, 0.05),
      box(-0.65, -0.59, 2.23, 3.06, -0.05, 0.05),
      brace(0.15, 3.06, 0.6, 2.27),
      brace(-0.15, 3.06, -0.6, 2.27)
    ]),
    wood(WOOD)
  );
  frame.name = 'frame';
  g.add(frame);

  // ── 사이클로이드 볼 둘(고정) · 추의 길 점선 ──
  g.add(cheek369(1), cheek369(-1), bobPath369());

  // ── 진자 줄 · 추 · 고리 ──
  const rope = new Rope(K369.ROPE_R);
  rope.group.name = 'cordRope';
  g.add(rope.group);

  const bob = mesh(new THREE.SphereGeometry(K369.BOB_R, 40, 28), paint(0xd9a531));
  bob.name = 'bob';
  const ring = mesh(new THREE.TorusGeometry(0.018, 0.005, 10, 24), steel());
  ring.name = 'bobRing';
  bob.add(ring);
  g.add(bob);

  // ── 스톱워치 · 출발 끝 표시 ──
  const sw = stopwatch369();
  g.add(sw.group, startMarks369());

  // ── 이름표 7개 ──
  g.add(
    leaderTo(tag('사이클로이드 면', v(1.45, 2.75, 0.3)), 'cheekR'),
    leaderTo(tag('진자 줄', v(0.6, 3.38, 0.3)), 'cord'),
    leaderTo(tag('진자 추', v(0.8, 0.32, 0.3)), 'bob'),
    leaderTo(tag('추의 길', v(-1.45, 0.72, 0.3)), 'bobPath'),
    leaderTo(tag('틀', v(-0.7, 3.38, 0.3)), 'frame'),
    leaderTo(tag('스톱워치', v(-1.75, 3.38, 0.3)), 'stopwatch'),
    leaderTo(tag('출발', v(2.05, 1.55, 0.3)), 'startFlag')
  );

  let st: State369 = state369(0);
  const apply = (): void => {
    st = state369(t);
    sw.set(t);
    rope.setPath(cordPoints369(st.tau));
    const strand = rope.group.children[0];
    if (strand) strand.name = 'cord';
    bob.position.set(st.bob[0], st.bob[1], 0);
    const T = cycT369(Math.abs(st.tau));
    const sg = st.tau < 0 ? -1 : 1;
    // 고리 중심: 고리 꼭대기가 줄 끝 E 에 오도록 줄 방향으로 0.018 안쪽
    ring.position.set(-0.082 * sg * T[0], -0.082 * T[1], 0);
  };
  apply();
  const cordMat = (rope.group.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
  cordMat.color.set(0xf4ecd8); // 밝은 크림색 — 나무 판 위에서 보이게(Opus 판정)

  return {
    group: g,
    view: { pos: [0, 1.85, 5.9], target: [0, 1.85, 0] },
    notes: () => [
      { label: '흔들림', value: st.big ? '크게(±90°)' : '작게(±40°)' },
      { label: '한 번 오가는 시간', value: '3.00 s' },
      { label: '지금 경과', value: `${(Math.floor((((t % 3) + 3) % 3) * 100 + 1e-6) / 100).toFixed(2)} s` },
      { label: '지난 진동', value: t >= 3 ? `3.00 s (${state369(Math.floor(t / 3) * 3).big ? '큰 흔들림' : '작은 흔들림'})` : '아직 없음' },
      { label: '볼에 감긴 줄', value: st.wrapLen.toFixed(3) },
      { label: '메모', value: '줄이 양쪽 사이클로이드 볼에 감기며 흔들리는 길이가 줄어, 추가 원 대신 사이클로이드를 그린다. 사이클로이드에서는 크게 흔들리든 작게 흔들리든 한 번 오가는 시간이 같다(등시성)' },
      { label: '메모', value: '볼은 굴림원 반지름 0.60 의 사이클로이드, 줄 길이는 그 네 배 2.40 이다. 큰 흔들림과 작은 흔들림을 번갈아 보여 주며, 맨 아래를 지나는 시각은 늘 1.5 초 간격이다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
