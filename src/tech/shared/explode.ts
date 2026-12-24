// 분해 보기(docs/tech-museum-prd.md 0-1 「어떻게 만들었나」) — 부품 묶음에 「떼어 보기」 손잡이 0~1 을 주면
// 부품이 정해진 방향으로 벌어지고, 부품 이름표가 부품을 따라간다. 이름표는 값 표·사진 표로 확인되는 부품 이름만 쓴다(_rulings.md).
// 쓰는 법(전시물 만들 때):
//   const ex = new Explode([
//     { obj: keyLever, dir: [0, 1, 0], dist: 0.12, label: '누름쇠(전건)' },
//     { obj: battery,  dir: [-1, 0, 0], dist: 0.2, label: '전지' },
//     { obj: base },                                  // 움직이지 않는 부품(이름표도 없음)
//   ], { bright: kit.bright, color: 0xc9a24a });
//   model.add(ex.labels);                             // 이름표 묶음을 모형과 같은 부모에(부품과 같은 좌표계)
//   // 체험 enter: explodeSlider(x.panel, ex)  → 「떼어 보기」 손잡이(0~100%)
//   // 체험 update: ex.update(dt)               → 손잡이를 따라 부드럽게 움직임
//   // 체험 exit:   ex.set(0, true)             → 제자리로
// 부품마다 처음 자리를 기억하고 그 자리 + dir·dist·k 로 옮긴다(부품의 부모 좌표계). 이름표는 k 가 0.15 를 넘을 때 나타난다.
// 이름표는 늘 카메라를 보는 글자(스프라이트)라 그리기 호출이 이름표 수만큼 든다 — 체험 중에만 보이게 해 걷는 동안 호출을 아낀다.

import * as THREE from 'three';
import type { ExpPanel } from '../../musk/kit/ui';
import { textSprite } from '../../musk/kit/text';

export interface ExplodePart {
  obj: THREE.Object3D;
  /** 벌어지는 방향(부모 좌표계, 길이는 상관없음). 없으면 움직이지 않는다 */
  dir?: [number, number, number];
  /** k = 1 일 때 옮겨 가는 거리 m(기본 0.15) */
  dist?: number;
  /** 이름표 글(없으면 이름표 없음) */
  label?: string;
  /** 이름표 자리: 부품 가운데에서 더하는 값(부모 좌표계, 기본 [0, 부품 높이/2 + 0.04, 0]) */
  labelOffset?: [number, number, number];
}

export interface ExplodeOpts {
  bright: boolean;
  /** 이름표 테두리 색 */
  color?: number;
  /** 이름표 글자 높이 m(기본 0.045) */
  labelH?: number;
}

interface PartState {
  p: ExplodePart;
  rest: THREE.Vector3;
  dir: THREE.Vector3;
  dist: number;
  label: THREE.Sprite | null;
  labelBase: THREE.Vector3;
}

export class Explode {
  /** 이름표 묶음 — 부품과 같은 부모에 붙인다 */
  readonly labels = new THREE.Group();
  private parts: PartState[] = [];
  private k = 0;
  private target = 0;

  constructor(parts: ExplodePart[], o: ExplodeOpts) {
    this.labels.name = 'explode:labels';
    const box = new THREE.Box3();
    const tmp = new THREE.Vector3();
    for (const p of parts) {
      const rest = p.obj.position.clone();
      const dir = new THREE.Vector3(...(p.dir ?? [0, 0, 0]));
      if (dir.lengthSq() > 0) dir.normalize();
      let label: THREE.Sprite | null = null;
      const labelBase = new THREE.Vector3();
      if (p.label) {
        // 부품 가운데(부모 좌표계) + 위로 조금
        p.obj.updateMatrix();
        box.setFromObject(p.obj, true);
        const parent = p.obj.parent;
        if (parent && !box.isEmpty()) {
          parent.updateMatrixWorld(true);
          const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
          box.applyMatrix4(inv);
        }
        if (box.isEmpty()) labelBase.copy(rest);
        else box.getCenter(labelBase);
        const off = p.labelOffset ? tmp.set(...p.labelOffset) : tmp.set(0, (box.isEmpty() ? 0 : box.max.y - box.min.y) / 2 + 0.04, 0);
        labelBase.add(off);
        label = textSprite(p.label, o.labelH ?? 0.045, {
          size: 48,
          weight: 800,
          color: o.bright ? '#1b2230' : '#fff6e0',
          bg: o.bright ? 'rgba(255,250,238,0.94)' : 'rgba(20,16,10,0.85)',
          pad: 14,
          radius: 16
        });
        label.visible = false;
        label.position.copy(labelBase);
        this.labels.add(label);
      }
      this.parts.push({ p, rest, dir, dist: p.dist ?? 0.15, label, labelBase });
    }
  }

  /** 떼어 보기 정도(0 = 붙음, 1 = 다 벌어짐). now 면 곧바로, 아니면 update 에서 부드럽게 */
  set(k: number, now = false): void {
    this.target = THREE.MathUtils.clamp(k, 0, 1);
    if (now) this.apply(this.target);
  }

  get value(): number {
    return this.k;
  }

  update(dt: number): void {
    if (Math.abs(this.target - this.k) < 1e-4) return;
    const a = Math.min(1, dt * 7);
    this.apply(this.k + (this.target - this.k) * a);
  }

  private apply(k: number): void {
    this.k = k;
    const e = k * k * (3 - 2 * k);
    for (const s of this.parts) {
      const d = s.dist * e;
      s.p.obj.position.copy(s.rest).addScaledVector(s.dir, d);
      if (s.label) {
        s.label.position.copy(s.labelBase).addScaledVector(s.dir, d);
        s.label.visible = k > 0.15;
      }
    }
  }

  /** 부품 이름 목록(창에 함께 적을 때) */
  names(): string[] {
    return this.parts.map((s) => s.p.label).filter((l): l is string => !!l);
  }
}

/** 창에 「떼어 보기」 손잡이를 단다(0~100 %). 돌려주는 set 으로 코드에서도 맞춘다 */
export function explodeSlider(panel: ExpPanel, ex: Explode, label = '떼어 보기'): { set(k: number): void } {
  const s = panel.slider({
    label,
    min: 0,
    max: 100,
    step: 1,
    value: Math.round(ex.value * 100),
    format: (v) => `${v}%`,
    ends: ['붙임', '떼어 냄'],
    onInput: (v) => ex.set(v / 100)
  });
  return {
    set(k: number): void {
      s.set(Math.round(k * 100));
      ex.set(k);
    }
  };
}
