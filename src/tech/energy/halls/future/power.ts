// 이 관 전시대가 함께 쓰는 발전 모형 — 첫 관(fire)의 것과 같은 꼴로 그려 「같은 발전기」임이 보이게 한다.
//   turbineG: 같은 축에 붙은 날개 바퀴 셋(축 x) — fire-problem 의 터빈과 같은 꼴
//   genG: 검은 쇠 몸 + 구리 띠(축 x) — fire 방 북쪽 벽 발전기와 같은 꼴
//   Village: 집 몇 채(창에 불이 켜진다) · Bulb: 유리 전구 하나 · pvMat: 태양 전지 칸 무늬 · bladeG: 풍력 날개 하나
//   CardSet: 카드 여러 장을 그리기 호출 하나로(그림은 한 장의 그림판에 모은다)

import * as THREE from 'three';
import { type Ctx, canvasTex } from './common';
import { type Pt, LampSet, addStat, boxG, cylG, houseG, mergeGeos, rodG } from './kit';
import type { Slot } from './zone';
import { FONT, roundRect } from '../../../../musk/kit/text';

type G = THREE.BufferGeometry;

/** 터빈(날개 바퀴 셋 + 축, 가운데 원점, 축 x). len = 축 길이, off = 축이 뻗는 가운데 */
export function turbineG(k = 1, len = 0.46, off = 0.09): G {
  const rot: G[] = [cylG(0.016 * k, len, 'x', off, 0, 0, 12)];
  for (const dx of [-0.06, 0, 0.06]) {
    rot.push(cylG(0.035 * k, 0.03 * k, 'x', dx * k, 0, 0, 14));
    for (let i = 0; i < 9; i++) {
      const b = boxG(0.012 * k, 0.075 * k, 0.034 * k, 0, 0.065 * k, 0);
      b.rotateY(0.6);
      b.translate(dx * k, 0, 0);
      b.rotateX((i / 9) * Math.PI * 2);
      rot.push(b);
    }
  }
  return mergeGeos(rot);
}

/** 발전기 몸(축 x, 가운데 [x,y,z], 반지름 r, 바닥 높이 y0 까지 받침) */
export function genG(x: number, y: number, z: number, r: number, y0: number): { iron: G[]; copper: G[] } {
  const L = r * 1.8;
  const h = Math.max(0.01, y - r * 0.75 - y0);
  const iron = [cylG(r, L, 'x', x, y, z, 28), cylG(r * 0.48, L * 1.25, 'x', x, y, z, 18), boxG(L, h, r * 1.7, x, y0 + h / 2, z)];
  const copper: G[] = [];
  for (let i = 0; i < 8; i++) {
    const b = boxG(L * 0.86, r * 0.1, r * 0.36, 0, r, 0);
    b.rotateX((i / 8) * Math.PI * 2);
    b.translate(x, y, z);
    copper.push(b);
  }
  return { iron, copper };
}

/** 집 여러 채: 벽·지붕은 정적 묶음, 창은 그리기 호출 하나. at = 집마다 [x, y, z](바닥 가운데) */
export class Village {
  readonly win: LampSet;
  private per = 2;
  constructor(c: Ctx, s: Slot, top: number, private at: Pt[], w = 0.2, lit = 0xffae1a) {
    const hs = at.map(([x, y, z]) => houseG(w, w * 0.9, w, x, y, z));
    addStat(c, s, top, hs.map((h) => h.wall), c.M.wall);
    addStat(c, s, top, hs.map((h) => h.roof), c.M.roof);
    this.win = new LampSet(
      at.flatMap(([x, y, z]) => [[x - w * 0.23, y + w * 0.5, z + w / 2 + 0.003] as Pt, [x + w * 0.23, y + w * 0.5, z + w / 2 + 0.003] as Pt]),
      new THREE.BoxGeometry(w * 0.27, w * 0.32, 0.008),
      0x3a3f46,
      lit
    );
  }
  set(i: number, k: number): void {
    for (let j = 0; j < this.per; j++) this.win.set(i * this.per + j, k);
  }
  any(): boolean {
    return this.at.some((_, i) => this.win.lit(i * this.per));
  }
  /** 앞에서부터 n 채 켜기 */
  count(n: number): void {
    this.at.forEach((_, i) => this.set(i, i < n ? 1 : 0));
  }
}

/** 유리 전구 여러 개(받침은 정적 묶음, 유리 1 + 빛나는 줄 1). at = 받침 바닥 가운데 */
export class Bulbs {
  readonly group = new THREE.Group();
  private fil: LampSet;
  private globe: LampSet;
  constructor(c: Ctx, s: Slot, top: number, at: Pt[], r = 0.075) {
    addStat(c, s, top, at.flatMap(([x, y, z]) => [cylG(r * 0.55, r * 0.35, 'y', x, y + r * 0.17, z, 18), cylG(r * 0.4, r * 0.8, 'y', x, y + r * 0.6, z, 18)]), c.M.brass);
    const parts = bulbParts(c, at, r);
    this.fil = parts.fil;
    this.globe = parts.globe;
    this.group.add(parts.globe.mesh, parts.fil.mesh);
  }
  lit(i: number): boolean {
    return this.globe.lit(i);
  }
  set(i: number, k: number): void {
    const q = Math.round(k * 30) / 30;
    this.fil.set(i, q);
    this.globe.set(i, q);
  }
}

export function bulbParts(c: Ctx, at: Pt[], r: number): { globe: LampSet; fil: LampSet } {
  // 유리 공: 꺼지면 맑은 유리빛, 켜지면 노랗게 빛난다(밝은 화면에서도 켜짐과 꺼짐이 갈려 보이게)
  const globe = new LampSet(at.map(([x, y, z]) => [x, y + r * 1.9, z] as Pt), new THREE.SphereGeometry(r, 20, 14), c.bright ? 0x7f959f : 0x55666e, 0xffb200);
  const gm = globe.mesh.material as THREE.MeshBasicMaterial;
  gm.transparent = true;
  gm.opacity = 0.5;
  gm.depthWrite = false;
  globe.mesh.renderOrder = 4;
  const w = r * 0.32;
  const fil = new LampSet(
    at.map(([x, y, z]) => [x, y + r * 1.8, z] as Pt),
    mergeGeos([rodG([-w, -r * 0.8, 0], [-w * 0.9, r * 0.12, 0], r * 0.05), rodG([w, -r * 0.8, 0], [w * 0.9, r * 0.12, 0], r * 0.05), new THREE.TorusGeometry(w * 0.9, r * 0.09, 8, 20, Math.PI).translate(0, r * 0.12, 0)]),
    0x5a564e,
    0xfff0b0
  );
  return { globe, fil };
}

/** 태양 전지 칸 무늬(짙은 파랑 칸 + 은색 줄) */
export function pvMat(c: Ctx): THREE.Material {
  return c.P.get('nw:pvcell', () => {
    const t = canvasTex(512, 384, (g) => {
      g.fillStyle = '#c9d2da';
      g.fillRect(0, 0, 512, 384);
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 4; j++) {
          const x = 6 + i * 84;
          const y = 6 + j * 94;
          const gr = g.createLinearGradient(x, y, x + 80, y + 90);
          gr.addColorStop(0, '#1c3f86');
          gr.addColorStop(1, '#0f2350');
          g.fillStyle = gr;
          roundRect(g, x, y, 80, 90, 9);
          g.fill();
          g.fillStyle = 'rgba(205,220,235,.55)';
          for (const q of [20, 40, 60]) g.fillRect(x + q - 1, y + 2, 2, 86);
        }
    });
    return new THREE.MeshStandardMaterial({ map: t, metalness: 0.25, roughness: 0.28 });
  });
}

/** 풍력 날개 하나(뿌리 원점, +y 로 뻗음, 넓은 면이 ±z). R = 길이. pitch 는 y 축 둘레 회전으로 준다 */
export function bladeG(R: number): G {
  const sh = new THREE.Shape();
  const w = R * 0.13;
  sh.moveTo(-w * 0.3, 0);
  sh.lineTo(-w * 0.45, R * 0.16);
  sh.quadraticCurveTo(-w * 0.35, R * 0.7, -w * 0.12, R);
  sh.lineTo(w * 0.12, R);
  sh.quadraticCurveTo(w * 0.45, R * 0.6, w * 0.75, R * 0.2);
  sh.lineTo(w * 0.3, 0);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: R * 0.022, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -R * 0.011);
  return g;
}

/** 카드 여러 장(그림은 한 판에 모으고 메시는 하나). 앞면 +z, 카드 가운데가 원점 */
export class CardSet {
  readonly mesh: THREE.Mesh;
  private base: Float32Array;
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  constructor(
    private n: number,
    w: number,
    h: number,
    draw: (g: CanvasRenderingContext2D, i: number, w: number, h: number) => void
  ) {
    const CW = 256;
    const CH = Math.round((CW * h) / w);
    const cols = 4;
    const rows = Math.ceil((n + 1) / cols);
    const tex = canvasTex(CW * cols, CH * rows, (g) => {
      for (let i = 0; i <= n; i++) {
        g.save();
        g.translate((i % cols) * CW, Math.floor(i / cols) * CH);
        g.beginPath();
        g.rect(0, 0, CW, CH);
        g.clip();
        if (i < n) draw(g, i, CW, CH);
        else {
          g.fillStyle = '#54606a';
          g.fillRect(0, 0, CW, CH);
        }
        g.restore();
      }
    });
    const geos: G[] = [];
    const t = 0.012;
    for (let i = 0; i < n; i++) {
      const b = new THREE.BoxGeometry(w, h, t);
      const uv = b.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) {
        const cell = k >= 16 && k < 20 ? i : n; // 앞면(+z)만 그림, 나머지는 뒤판 색
        const u = uv.getX(k);
        const v = uv.getY(k);
        uv.setXY(k, ((cell % cols) + (cell === i ? u : 0.5)) / cols, 1 - (Math.floor(cell / cols) + (cell === i ? 1 - v : 0.5)) / rows);
      }
      geos.push(b);
    }
    const g = mergeGeos(geos);
    this.pos = g.attributes.position as THREE.BufferAttribute;
    this.nor = g.attributes.normal as THREE.BufferAttribute;
    this.base = new Float32Array(this.pos.array as Float32Array);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    this.mesh.frustumCulled = false;
  }
  private v = new THREE.Vector3();
  /** i 번째 카드를 행렬 자리로 */
  set(i: number, m: THREE.Matrix4): void {
    const per = this.pos.count / this.n;
    for (let k = i * per; k < (i + 1) * per; k++) {
      this.v.set(this.base[k * 3]!, this.base[k * 3 + 1]!, this.base[k * 3 + 2]!).applyMatrix4(m);
      this.pos.setXYZ(k, this.v.x, this.v.y, this.v.z);
    }
    this.pos.needsUpdate = true;
    this.nor.needsUpdate = false;
  }
}

/** 카드 바탕 + 이름(아래) + 갈래(맨 위, 있을 때). 그림은 icon 이 가운데에 그린다 */
export function cardFace(g: CanvasRenderingContext2D, w: number, h: number, name: string, color: string, icon: (g: CanvasRenderingContext2D, x: number, y: number, r: number) => void, bg = '#fdfaf2'): void {
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  g.fillStyle = bg;
  roundRect(g, 10, 10, w - 20, h - 20, 18);
  g.fill();
  icon(g, w / 2, h * 0.4, w * 0.3);
  g.fillStyle = '#1f2a24';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let fs = 50;
  g.font = `900 ${fs}px ${FONT}`;
  while (g.measureText(name).width > w - 36) g.font = `900 ${--fs}px ${FONT}`;
  g.fillText(name, w / 2, h * 0.81);
}
