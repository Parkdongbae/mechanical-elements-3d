// phone-cell-hex 「셀은 왜 벌집 모양일까」 — 받침 위 도시 지도에 원·삼각형·사각형·육각형 셀을 같은 넓이로 깔아 보고,
// 틈·겹침 비율(그림에서 센 값)과 「기지국에서 가장 먼 곳까지」 거리(같은 넓이, 육각형 = 1)를 견준다.
// 원은 크기 슬라이더: 맞닿게(겹침 없음, 틈 생김) ↔ 같은 넓이 ↔ 틈 없게 키움(겹침 큼).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { CELL } from '../data';
import { DemoSeq } from '../demoSeq';
import { PHONE_COLOR } from '../common';

const H = CELL.hex;
export type Shape = 0 | 1 | 2 | 3; // 원, 삼각형, 사각형, 육각형

/** 캔버스 크기와 지도 칸 */
const CW = 1024;
const MX0 = 40;
const MY0 = 40;
const MW = CW - 80;
const MH = 800;
/** 육각형 바깥 반지름(px) — 넓이 기준 */
const A_HEX = 74;
const AREA = ((3 * Math.sqrt(3)) / 2) * A_HEX * A_HEX;
const S_SQ = Math.sqrt(AREA);
const T_TRI = Math.sqrt((4 * AREA) / Math.sqrt(3));
const R_SAME = Math.sqrt(AREA / Math.PI);
const R_IN = (Math.sqrt(3) / 2) * A_HEX;
const R_OUT = A_HEX;

/** 같은 넓이일 때 가운데에서 가장 먼 곳까지(육각형 = 1) — 기하 계산 */
export const FAR = {
  tri: Math.sqrt(2),
  square: Math.sqrt((3 * Math.sqrt(3)) / 4),
  hex: 1
};

interface Cell {
  poly?: [number, number][];
  cx: number;
  cy: number;
  r?: number;
  tone: number;
}

function hexCenters(): [number, number][] {
  const out: [number, number][] = [];
  const dx = 1.5 * A_HEX;
  const dy = Math.sqrt(3) * A_HEX;
  for (let i = -1; i * dx < MW + dx; i++)
    for (let j = -1; j * dy < MH + dy; j++) out.push([MX0 + 30 + i * dx, MY0 + 30 + j * dy + (i & 1 ? dy / 2 : 0)]);
  return out;
}

function cells(shape: Shape, circleR: number): Cell[] {
  const out: Cell[] = [];
  if (shape === 3 || shape === 0) {
    hexCenters().forEach(([cx, cy], k) => {
      const i = Math.round((cx - MX0 - 30) / (1.5 * A_HEX));
      const j = Math.round((cy - MY0 - 30 - (i & 1 ? (Math.sqrt(3) * A_HEX) / 2 : 0)) / (Math.sqrt(3) * A_HEX));
      const tone = (((i % 3) + 3) % 3 + 2 * ((((j % 3) + 3) % 3))) % 3;
      if (shape === 0) out.push({ cx, cy, r: circleR, tone });
      else {
        const poly: [number, number][] = [];
        for (let a = 0; a < 6; a++) poly.push([cx + Math.cos((a * Math.PI) / 3) * A_HEX, cy + Math.sin((a * Math.PI) / 3) * A_HEX]);
        out.push({ poly, cx, cy, tone });
      }
      void k;
    });
  } else if (shape === 2) {
    for (let i = -1; i * S_SQ < MW + S_SQ; i++)
      for (let j = -1; j * S_SQ < MH + S_SQ; j++) {
        const x = MX0 + 10 + i * S_SQ;
        const y = MY0 + 10 + j * S_SQ;
        out.push({ poly: [[x, y], [x + S_SQ, y], [x + S_SQ, y + S_SQ], [x, y + S_SQ]], cx: x + S_SQ / 2, cy: y + S_SQ / 2, tone: (((i + j) % 2) + 2) % 2 });
      }
  } else {
    const h = (Math.sqrt(3) / 2) * T_TRI;
    for (let j = -1; j * h < MH + h; j++)
      for (let i = -2; (i * T_TRI) / 2 < MW + T_TRI; i++) {
        const x = MX0 + (i * T_TRI) / 2 + (j & 1 ? T_TRI / 2 : 0);
        const y = MY0 + j * h;
        const upTri = (i & 1) === 0;
        const poly: [number, number][] = upTri
          ? [[x, y + h], [x + T_TRI / 2, y], [x + T_TRI, y + h]]
          : [[x, y], [x + T_TRI, y], [x + T_TRI / 2, y + h]];
        // 무게중심(기지국 자리)
        const cx = (poly[0]![0] + poly[1]![0] + poly[2]![0]) / 3;
        const cy = (poly[0]![1] + poly[1]![1] + poly[2]![1]) / 3;
        out.push({ poly, cx, cy, tone: (((i + j * 2) % 3) + 3) % 3 });
      }
  }
  return out;
}

/** 원 깔기의 틈·겹침 비율(지도 칸 안을 4 px 간격으로 세기) */
function circleStats(list: Cell[]): { gap: number; over: number } {
  let n = 0;
  let gap = 0;
  let over = 0;
  for (let y = MY0 + 2; y < MY0 + MH; y += 4)
    for (let x = MX0 + 2; x < MX0 + MW; x += 4) {
      let c = 0;
      for (const k of list) {
        const dx = x - k.cx;
        const dy = y - k.cy;
        if (dx * dx + dy * dy <= k.r! * k.r!) {
          c++;
          if (c > 1) break;
        }
      }
      n++;
      if (c === 0) gap++;
      else if (c > 1) over++;
    }
  return { gap: gap / n, over: over / n };
}

export class HexMap {
  readonly cv = document.createElement('canvas');
  readonly tex: THREE.CanvasTexture;
  shape: Shape = 3;
  /** 0 = 맞닿게, 1 = 틈 없게 */
  circleK = (R_SAME - R_IN) / (R_OUT - R_IN);
  stats = { gap: 0, over: 0 };
  constructor() {
    this.cv.width = CW;
    this.cv.height = CW;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.draw();
  }
  circleR(): number {
    return R_IN + (R_OUT - R_IN) * this.circleK;
  }
  /** 가장 먼 곳까지(육각형 = 1) */
  far(): number {
    return this.shape === 0 ? this.circleR() / A_HEX : this.shape === 1 ? FAR.tri : this.shape === 2 ? FAR.square : FAR.hex;
  }
  draw(): void {
    const g = this.cv.getContext('2d')!;
    g.clearRect(0, 0, CW, CW);
    // 바탕 판
    g.fillStyle = '#10161d';
    roundRect(g, 0, 0, CW, CW, 36);
    g.fill();
    g.save();
    roundRect(g, MX0, MY0, MW, MH, 18);
    g.clip();
    // 도시(블록·길)
    g.fillStyle = '#c9cfd3';
    g.fillRect(MX0, MY0, MW, MH);
    g.fillStyle = '#b5bcc2';
    for (let x = MX0 + 20; x < MX0 + MW; x += 92)
      for (let y = MY0 + 20; y < MY0 + MH; y += 92) g.fillRect(x, y, 70, 70);
    g.fillStyle = '#86b26a';
    g.fillRect(MX0 + 20 + 92 * 3, MY0 + 20 + 92 * 4, 70 + 92, 70);
    const list = cells(this.shape, this.circleR());
    const tones = ['rgba(25,183,168,0.42)', 'rgba(80,150,230,0.38)', 'rgba(140,110,230,0.36)'];
    if (this.shape === 0) {
      // 원: 칸마다 덮은 수를 색으로(틈 빨강, 겹침 노랑)
      const st = circleStats(list);
      this.stats = st;
      const step = 4;
      for (let y = MY0; y < MY0 + MH; y += step)
        for (let x = MX0; x < MX0 + MW; x += step) {
          let c = 0;
          for (const k of list) {
            const dx = x + 2 - k.cx;
            const dy = y + 2 - k.cy;
            if (dx * dx + dy * dy <= k.r! * k.r!) {
              c++;
              if (c > 1) break;
            }
          }
          if (c === 0) g.fillStyle = 'rgba(255,72,60,0.72)';
          else if (c > 1) g.fillStyle = 'rgba(255,190,60,0.72)';
          else g.fillStyle = 'rgba(25,183,168,0.4)';
          g.fillRect(x, y, step, step);
        }
      g.strokeStyle = 'rgba(8,40,40,0.75)';
      g.lineWidth = 2.5;
      for (const k of list) {
        g.beginPath();
        g.arc(k.cx, k.cy, k.r!, 0, Math.PI * 2);
        g.stroke();
      }
    } else {
      this.stats = { gap: 0, over: 0 };
      for (const k of list) {
        g.fillStyle = tones[k.tone % 3]!;
        g.beginPath();
        k.poly!.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        g.fill();
      }
      g.strokeStyle = 'rgba(6,36,36,0.85)';
      g.lineWidth = 3;
      for (const k of list) {
        g.beginPath();
        k.poly!.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        g.stroke();
      }
      // 가장 먼 꼭짓점까지 선 하나(가운데 셀)
      const mid = list.reduce((a, b) => (Math.hypot(b.cx - CW / 2, b.cy - MH / 2) < Math.hypot(a.cx - CW / 2, a.cy - MH / 2) ? b : a));
      const far = mid.poly!.reduce((a, b) => (Math.hypot(b[0] - mid.cx, b[1] - mid.cy) > Math.hypot(a[0] - mid.cx, a[1] - mid.cy) ? b : a));
      g.strokeStyle = '#ffd166';
      g.lineWidth = 5;
      g.setLineDash([12, 8]);
      g.beginPath();
      g.moveTo(mid.cx, mid.cy);
      g.lineTo(far[0], far[1]);
      g.stroke();
      g.setLineDash([]);
    }
    // 기지국 점
    for (const k of list) {
      if (k.cx < MX0 - 10 || k.cx > MX0 + MW + 10 || k.cy < MY0 - 10 || k.cy > MY0 + MH + 10) continue;
      g.fillStyle = '#0c1418';
      g.beginPath();
      g.arc(k.cx, k.cy, 9, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      g.stroke();
    }
    g.restore();
    // 아래 범례·글
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const ly = MY0 + MH + 52;
    const items: [string, string][] = [
      ['rgba(25,183,168,0.9)', H.legend[0]!],
      ['rgba(255,190,60,0.95)', H.legend[1]!],
      ['rgba(255,72,60,0.95)', H.legend[2]!]
    ];
    let lx = MX0 + 6;
    g.font = `800 34px ${FONT}`;
    for (const [c, t] of items) {
      g.fillStyle = c;
      roundRect(g, lx, ly - 15, 30, 30, 7);
      g.fill();
      g.fillStyle = '#e8f2f4';
      g.fillText(t, lx + 42, ly + 1);
      lx += 60 + g.measureText(t).width + 28;
    }
    g.textAlign = 'right';
    g.fillStyle = '#ffffff';
    g.font = `900 46px ${FONT}`;
    g.fillText(H.shapes[this.shape]!, MX0 + MW - 6, ly + 2);
    g.textAlign = 'left';
    g.font = `700 26px ${FONT}`;
    g.fillStyle = 'rgba(220,232,236,0.85)';
    g.fillText(this.shape === 0 && Math.abs(this.circleR() - R_SAME) > 1 ? H.circleArea : H.sameArea, MX0 + 6, ly + 58);
    g.textAlign = 'right';
    g.fillText(`● ${H.tower}`, MX0 + MW - 6, ly + 58);
    this.tex.needsUpdate = true;
  }
}

/** 받침 위 지도 모형(받침 윗면 = y 0). size = 받침 반 너비 */
export function hexTableModel(size: number): { group: THREE.Group; map: HexMap } {
  const g = new THREE.Group();
  const map = new HexMap();
  const w = size * 2 - 0.12;
  // 비스듬히 세운 지도 판(관람객 쪽 +z 로 기울임)
  const tilt = new THREE.Group();
  tilt.position.set(0, 0.34, 0.05);
  tilt.rotation.x = -Math.PI / 2 + 0.38;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, w + 0.06, 0.05), new THREE.MeshStandardMaterial({ color: 0x1a2027, roughness: 0.5, metalness: 0.4 }));
  plate.position.z = -0.03;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ map: map.tex, toneMapped: false }));
  face.position.z = 0.0;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.025, 0.07), new THREE.MeshBasicMaterial({ color: PHONE_COLOR }));
  rim.position.set(0, -(w + 0.06) / 2, -0.02);
  tilt.add(plate, face, rim);
  // 받침 다리(뒤쪽을 받친다)
  const leg = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.46, 0.05), new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.5, metalness: 0.5 }));
  leg.position.set(0, 0.23, -w * 0.3);
  g.add(tilt, leg);
  return { group: g, map };
}

export class HexExp implements Experience {
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private demo: DemoSeq | null = null;
  constructor(
    private map: HexMap,
    private view: { pos: [number, number, number]; target: [number, number, number] }
  ) {}
  enter(x: ExperienceCtx): void {
    this.map.shape = 3;
    this.map.circleK = (R_SAME - R_IN) / (R_OUT - R_IN);
    this.map.draw();
    // 시범 보기: 원(같은 넓이 — 틈) → 원을 키워 틈 없게(겹침) → 삼각형 → 사각형 → 육각형
    const pick = (i: number, k?: number) => (): void => {
      this.map.shape = i as Shape;
      if (k !== undefined) this.map.circleK = k;
      this.map.draw();
      sfx('blip', 0.4);
      this.render(x);
    };
    const same = (R_SAME - R_IN) / (R_OUT - R_IN);
    this.demo = new DemoSeq([pick(0, same), pick(0, 1), pick(1), pick(2), pick(3)], 2.6);
    this.render(x);
    x.focus(this.view);
    x.setOrbitLimits(1.4, 4.5);
  }
  private render(x: ExperienceCtx): void {
    const p = x.panel;
    p.clear();
    p.title(H.title, H.kicker);
    p.text([H.lead]);
    p.text(H.desc[0]!);
    p.text(H.how);
    p.choices(H.shapes, (i) => {
      this.demo?.stop();
      this.map.shape = i as Shape;
      this.map.draw();
      sfx('blip', 0.5);
      this.render(x);
    }, this.map.shape);
    if (this.map.shape === 0) {
      p.slider({
        label: H.circle,
        min: 0,
        max: 100,
        value: Math.round(this.map.circleK * 100),
        format: (v) => (Math.abs(v / 100 - (R_SAME - R_IN) / (R_OUT - R_IN)) < 0.03 ? H.circleSame : `${v}%`),
        ends: H.circleEnds,
        onInput: (v) => {
          this.demo?.stop();
          this.map.circleK = v / 100;
          this.map.draw();
          this.updateCard();
        }
      });
    }
    this.card = p.card();
    this.updateCard();
    p.button(H.demo, () => this.demo?.start());
    const rows: [string, number][] = [
      [H.shapes[1]!, FAR.tri],
      [H.shapes[2]!, FAR.square],
      [H.shapes[3]!, FAR.hex]
    ];
    p.text([`${H.far}`], 'mk-exp-small');
    for (const [name, v] of rows) p.meter(name).set(v / 1.5, v.toFixed(2));
    p.text([H.farNote, H.desc[1]!, H.desc[2]!, H.calc]);
  }
  private updateCard(): void {
    const s = this.map.stats;
    const notes = [H.notes.circle, H.notes.tri, H.notes.square, H.notes.hex];
    this.card?.set(`${H.gap} ${Math.round(s.gap * 100)}% · ${H.over} ${Math.round(s.over * 100)}%`, H.shapes[this.map.shape]!, `${notes[this.map.shape]} (${H.far} ${this.map.far().toFixed(2)})`);
  }
  update(dt: number): void {
    this.demo?.tick(dt);
  }
  exit(): void {
    this.demo?.stop();
    this.demo = null;
    this.map.shape = 3;
    this.map.draw();
    this.card = null;
  }
}
