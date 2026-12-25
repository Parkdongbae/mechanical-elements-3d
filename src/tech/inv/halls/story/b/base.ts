// 둘째 구역 공통 도우미(작업자 b/): 전시대 틀(받침 + 모형 묶음 + 전시 조명), 모형 좌표 이름표, 간단한 트윈, 검증 훅.
// 모형 묶음 g 는 받침 윗면 가운데가 원점이고 앞면이 +z(slot.yaw 로 돌린다). 받침 윗면(가로 2.6 × 세로 1.6 m 안쪽)에 모형을 놓는다.

import * as THREE from 'three';
import { type Ctx, TagBag, type View, light, plinthFor, clamp01, B_COLOR } from '../common';
import type { Slot } from '../zone';
import { world, frontView, type Frame } from '../a/base';

/** 전시대 제목 이름표(부품 이름표보다 크게) — 구역 index 가 flush 한다 */
export const titleBag = new TagBag(0.075);

/** 모형 x = cx 를 정면에서 보는 시점(조작 칸 몫의 화면 비킴은 키트가 한다) */
export function panelView(f: Frame, dist: number, h: number, ty: number, cx = 0): View {
  return frontView(f, dist, h, ty, 0, cx);
}

export { box, cyl, stepButtons, world, frontView } from '../a/base';
export type { Frame } from '../a/base';

/** 받침 + 모형 묶음 + 제목 이름표(titleBag, 모형 좌표 [tagX, tagY, tagZ]) + 전시 조명(그림자 없음) */
export function frame(c: Ctx, s: Slot, title: string, tagY = 1.15, tagX = 0, tagZ = 0.02): Frame {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  light(c, [x + fx * 2.2, 4.8, z + fz * 2.2], [x, top + 0.4, z], { intensity: 170, angle: 0.42 });
  const f: Frame = { top, fx, fz, g };
  titleBag.add(title, world(f, [tagX, tagY, tagZ]), { yaw: s.yaw, color: B_COLOR });
  return f;
}

/** 모형 좌표 이름표(바깥 좌표로 바꿔 TagBag 에) */
export function tagAt(tags: TagBag, f: Frame, s: Slot, text: string, p: [number, number, number]): void {
  tags.add(text, world(f, p), { yaw: s.yaw, color: B_COLOR });
}

/** 차례로 도는 간단한 트윈(dur 초 동안 f(0→1), 끝나면 done) */
export class Tweens {
  private list: { t: number; dur: number; f: (k: number) => void; done?: () => void }[] = [];
  add(dur: number, f: (k: number) => void, done?: () => void): void {
    this.list.push({ t: 0, dur, f, done });
  }
  get busy(): boolean {
    return this.list.length > 0;
  }
  clear(): void {
    this.list.length = 0;
  }
  update(dt: number): void {
    const cur = this.list[0];
    if (!cur) return;
    cur.t += dt;
    const k = clamp01(cur.t / cur.dur);
    cur.f(k * k * (3 - 2 * k));
    if (k >= 1) {
      this.list.shift();
      cur.done?.();
    }
  }
}

/** 지운 모형 조각(기하까지) 버리기 */
export function dropObj(o: THREE.Object3D | null): void {
  if (!o) return;
  o.traverse((n) => (n as THREE.Mesh).geometry?.dispose());
  o.removeFromParent();
}

/** 체험 속도(검증용 배속) */
export const speed = { v: 1 };
