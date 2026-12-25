// 둘째·셋째 구역 작업자 전시대가 함께 쓰는 작은 도우미 — 전시대 등록·설명 꼬리·카드 섞기·카드 단추·글 그림판.
// 주인의 common.ts 는 고치지 않고, 모자란 것만 여기에 둔다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Frame, Exp, el, infoInto, wrapFill, canvasTex, type View } from '../common';
import { STATIONS } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT, roundRect } from '../../../../../musk/kit/text';

export interface StationSpec {
  title: string;
  line: string;
  desc: string[];
  view: View;
  build(x: ExperienceCtx, p: ExpPanel): void;
  update?(dt: number, t: number): void;
  exit(): void;
}

/** 체험 전시대 등록: 말풍선 자리는 받침 앞, 설명 꼬리(단순 모형·크기·함께 알아 둘 것·사진·더 보기) */
export function register(c: Ctx, s: Slot, f: Frame, o: StationSpec): Exp {
  const exp = new Exp({
    title: o.title,
    line: o.line,
    desc: o.desc,
    view: o.view,
    orbit: [1.2, 5],
    build: o.build,
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      infoInto(p, STATIONS[s.id]);
    },
    update: o.update,
    exit: o.exit
  });
  c.kit.station({ id: s.id, title: o.title, pos: [s.pos[0] + f.fx * 0.9, s.pos[1] + f.fz * 0.9], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.3, experience: exp, desc: o.desc });
  return exp;
}

/** 임시 묶음 g 의 메시를 g 의 자리·방향을 얹어 parent 바로 아래로 옮긴다(rigid 가 한 메시로 합칠 수 있게) */
export function flat(parent: THREE.Object3D, g: THREE.Object3D): void {
  g.updateMatrix();
  for (const o of [...g.children]) {
    o.updateMatrix();
    o.applyMatrix4(g.matrix);
    parent.add(o);
  }
}

/** 움직이지도 숨지도 않는 모형 조각을 관 전체 정적 묶음으로 옮긴다(그리기 호출이 늘지 않게). os 는 모형 묶음 g 바로 아래의 메시나, 메시만 든 묶음 */
export function settle(c: Ctx, g: THREE.Object3D, ...os: THREE.Object3D[]): void {
  g.updateMatrix();
  for (const o of os) {
    o.updateMatrix();
    const isMesh = (o as THREE.Mesh).isMesh;
    for (const m of isMesh ? [o] : [...o.children]) {
      if (!isMesh) {
        m.updateMatrix();
        m.applyMatrix4(o.matrix);
      }
      m.applyMatrix4(g.matrix);
      c.statics.add(m);
    }
    if (!isMesh) o.removeFromParent();
  }
}

/** 카드 단추 하나(iv-cards 안) */
export function cardBtn(host: HTMLElement, text: string, cls: string, onClick: () => void, sub = '', badge?: { text: string; cls: string }): HTMLButtonElement {
  const b = el('button', cls);
  b.type = 'button';
  if (badge) b.appendChild(el('em', badge.cls, badge.text));
  b.append(text);
  if (sub) b.appendChild(el('small', '', sub));
  b.addEventListener('click', onClick);
  host.appendChild(b);
  return b;
}

/** 글 한 덩이를 그린 판(정적): 어두운 바탕 + 왼쪽 색 띠 + 가운데 글 */
export function textPlate(w: number, h: number, text: string, color: string, fs = 46, pw = 512): THREE.Mesh {
  const ph = Math.round((pw * h) / w);
  const tex = canvasTex(pw, ph, (g) => {
    g.fillStyle = '#fffaf0';
    roundRect(g, 0, 0, pw, ph, 18);
    g.fill();
    g.fillStyle = color;
    g.fillRect(0, 0, pw, 12);
    g.fillStyle = '#2a241e';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    fit(g, text, pw / 2, ph / 2 + 6, pw - 40, fs, 3);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: 0xe6e6e6, toneMapped: false }));
}

/** 가운데 정렬 여러 줄(세로도 가운데). textBaseline 은 middle 로 두고 부른다 */
export function fit(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, maxW: number, fs: number, maxLines: number): void {
  let size = fs;
  g.font = `800 ${size}px ${FONT}`;
  while (size > 14 && lines(g, text, maxW) > maxLines) g.font = `800 ${--size}px ${FONT}`;
  const n = Math.min(maxLines, lines(g, text, maxW));
  wrapFill(g, text, cx, cy - ((n - 1) * size * 1.2) / 2, maxW, size * 1.2, true, maxLines);
}

function lines(g: CanvasRenderingContext2D, text: string, maxW: number): number {
  let cur = '';
  let n = 1;
  for (const w of text.split(' ')) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > maxW && cur) {
      n++;
      cur = w;
    } else cur = t;
  }
  return n;
}
