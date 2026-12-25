// 기술이란 관 첫째·둘째 구역 작업자 도우미(작업자 몫): 전시대 틀(받침 + 움직이는 묶음 g + 정적 묶음 sg + 제목 이름표 + 조명 하나),
// 부품 이름표(작은 글자 한 판), 막대·원기둥, 모형 좌표 → 바깥 좌표, 카드·칸 단추, 흔들림 CSS.
// g 는 kit.root 에, sg 는 c.statics 에 달린다. 둘 다 받침 윗면 가운데가 원점이고 앞면(통로 쪽)이 +z 다(slot.yaw 로 돌린다).

import * as THREE from 'three';
import { type Ctx, TagBag, TagBag as Bag, plinthFor, light, el, ZONE_COLOR, ZONE_GLOW } from '../common';
import type { Slot } from '../zone';

export interface Frame {
  /** 받침 윗면 높이 */
  top: number;
  /** 앞(통로) 방향 */
  fx: number;
  fz: number;
  /** 움직이는 묶음(kit.root) */
  g: THREE.Group;
  /** 정적 묶음(c.statics — 주인이 관 전체와 함께 합친다) */
  sg: THREE.Group;
  /** 부품 이름표(작은 글자 — done() 에서 한 판으로) */
  parts: Bag;
  color: number;
  slot: Slot;
  /** 다 지은 뒤 부른다: 부품 이름표 한 판 */
  done(): void;
}

/** 받침 + 두 묶음 + 제목 이름표(받침 위 tagY) + 전시 조명(그림자 없음) */
export function frame(c: Ctx, s: Slot, tags: TagBag, title: string, tagY = 1.25): Frame {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const color = ZONE_COLOR[s.zone];
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const sg = new THREE.Group();
  sg.position.copy(g.position);
  sg.rotation.y = s.yaw;
  c.statics.add(sg);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  tags.add(title, [x + fx * 0.02, top + tagY, z + fz * 0.02], { yaw: s.yaw, color, scale: 1.5 });
  light(c, [x + fx * 2.2, 5.0, z + fz * 2.2], [x, top + 0.35, z], { intensity: c.bright ? 55 : 110, angle: 0.42 });
  const parts = new Bag(0.045);
  const f: Frame = {
    top,
    fx,
    fz,
    g,
    sg,
    parts,
    color,
    slot: s,
    done() {
      const m = parts.flush(g, `mn:${s.id}:parts`);
      if (m) m.renderOrder = 3;
    }
  };
  return f;
}

/** 부품 이름표 하나(모형 좌표, 앞을 봄). 작은 글자 */
export function part(f: Frame, text: string, p: [number, number, number], pitch = 0): void {
  f.parts.add(text, p, { color: f.color, pitch });
}

/** 모형 좌표 → 바깥 좌표 */
export function world(f: Frame, p: [number, number, number]): [number, number, number] {
  const v = new THREE.Vector3(...p).applyAxisAngle(new THREE.Vector3(0, 1, 0), f.g.rotation.y).add(f.g.position);
  return [v.x, v.y, v.z];
}

/** 앞에서 비스듬히 내려다보는 시점(모형 좌표: 앞 dist, 높이 h, 바라보는 높이 ty, 옆 side, 바라보는 점 옆 tx) */
export function frontView(f: Frame, dist: number, h: number, ty: number, side = 0, tx = side * 0.3): { pos: [number, number, number]; target: [number, number, number] } {
  return { pos: world(f, [side, h, dist]), target: world(f, [tx, ty, 0]) };
}

/** 상자 메시 */
export function box(mat: THREE.Material, size: [number, number, number], pos: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  m.position.set(...pos);
  return m;
}

/** 원기둥(축 'x'|'y'|'z') */
export function cyl(mat: THREE.Material, r: number, len: number, pos: [number, number, number], axis: 'x' | 'y' | 'z' = 'y', seg = 16, r2 = r): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r2, len, seg);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  else if (axis === 'z') geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  return m;
}

/** 자기 재질(색을 바꿀 것) */
export function ownMat(c: Ctx, color: number, o: { rough?: number; metal?: number; emissive?: number; emissiveIntensity?: number } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0 });
  if (o.emissive !== undefined) {
    m.emissive.setHex(o.emissive);
    m.emissiveIntensity = o.emissiveIntensity ?? (c.bright ? 1.4 : 2.4);
  }
  return m;
}

// ───────── 창 ─────────

const EXTRA_CSS = `
.mn-cards button.shake,.mn-bins button.shake{animation:mnShake .5s ease-in-out}
@keyframes mnShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(4px)}}
.mn-cards button.mn-pick-res{display:flex;align-items:center;gap:6px}
.mn-cards.mn-two{display:grid;grid-template-columns:1fr 1fr}
.mn-order{display:flex;flex-direction:column;gap:4px;margin:4px 0;counter-reset:mnord}
.mn-order div{padding:6px 9px;border-radius:9px;border:1px dashed rgba(90,111,200,.55);font-weight:800;font-size:13.5px;min-height:20px}
.mn-order div.on{border-style:solid;background:rgba(90,111,200,.18)}
.mn-order div b{opacity:.65;margin-right:6px}
`;
let extraOn = false;
export function ensureExtraCss(): void {
  if (extraOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.socMeaningWorker = '1';
  s.textContent = EXTRA_CSS;
  document.head.appendChild(s);
  extraOn = true;
}

/** 단추 묶음(.mn-cards 또는 .mn-bins). label·small 글을 받는다 */
export function buttons(parent: HTMLElement, cls: string, items: { id: string; label: string; small?: string }[], onClick: (id: string) => void): Map<string, HTMLButtonElement> {
  const wrap = el('div', cls);
  const out = new Map<string, HTMLButtonElement>();
  for (const it of items) {
    const b = el('button');
    b.type = 'button';
    b.dataset.id = it.id;
    b.append(document.createTextNode(it.label));
    const sm = el('small', '', it.small ?? '');
    if (!it.small) sm.style.display = 'none';
    b.append(sm);
    b.addEventListener('click', () => onClick(it.id));
    wrap.appendChild(b);
    out.set(it.id, b);
  }
  parent.appendChild(wrap);
  return out;
}

/** 단추 아래 작은 글 바꾸기 */
export function setSmall(b: HTMLButtonElement | undefined, text: string): void {
  const sm = b?.querySelector('small');
  if (!sm) return;
  sm.textContent = text;
  sm.style.display = text ? '' : 'none';
}

/** 흔들기(틀렸을 때 카드가 튕겨 나오는 연출) */
export function shake(b: HTMLElement | undefined): void {
  if (!b) return;
  b.classList.remove('shake');
  void b.offsetWidth;
  b.classList.add('shake');
}
