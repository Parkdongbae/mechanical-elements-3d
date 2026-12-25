// auto-card 「구멍 카드로 짜는 무늬」 — 카드 한 장이 천 한 줄. 카드가 바늘 넷을 누르면
//   구멍 있음 → 바늘 끝이 지나감 → 고리가 곧게 서 있음 → 들대가 고리를 걸어 올림 → 그 실이 들림
//   구멍 없음 → 바늘이 뒤로 밀림 → 고리가 뒤로 기울어 들대를 비켜남 → 실은 그대로
// 들린 실 아래로 북이 지나가 씨실을 놓으므로 들린 실이 천의 위로 보인다. 카드의 구멍과 차례가 무늬를 정한다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, el, photoStand, smooth } from '../common';
import { CARD, X_CARD as X, fill } from '../data';
import { type Bar, type Frame, Lab, addRow, bar, DEV } from '../kit';
import { COL, box, cylX, cylY, cylZ, join, paint, ringG, rodG } from '../mech';
import { FONT } from '../../../../../musk/kit/text';

type Row = [number, number, number, number];
const EASY: Row[] = [[1, 1, 0, 0], [0, 1, 1, 0], [0, 0, 1, 1], [1, 0, 0, 1]];
const HARD: Row[] = [[1, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 0], [0, 1, 0, 1]];
const ROWS = 8;

const KX = [-0.21, -0.07, 0.07, 0.21];
/** 카드가 누르는 자리(높이 · 쉴 때 z · 누를 때 z) */
const CY = 0.72;
const CZ0 = 0.21;
const CZ1 = 0.11;
/** 바늘 끝이 쉴 때 z(카드보다 앞), 막히면 밀리는 거리 */
const TIP = 0.155;
const PUSH = TIP - CZ1;
/** 고리: 아래 축 y · 앞뒤 자리 · 위 끝 */
const HY = 0.36;
const HZ = -0.13;
const HT = 0.94;
/** 들대가 오르는 높이 */
const RAISE = 0.13;
/** 기다리는 들대 윗면과 갈고리 안쪽 사이 틈 */
const SLACK = 0.033;
const WARP = 0.27;
const FELL = 0.16;
const BACK = -0.52;
const RACK = [0.58, 0.96] as const;
const PER = 1.5;
const TILT = Math.atan(PUSH / (CY - HY));

/** 같은 꼴 넷(실마다 하나)을 한 번에 그린다. 자리는 at[k] = [y, z, 앞뒤 기울기] */
class Four {
  readonly at: [number, number, number][];
  private o = new THREE.Object3D();
  constructor(
    private m: THREE.InstancedMesh,
    y: number,
    z: number
  ) {
    this.at = KX.map(() => [y, z, 0]);
    this.flush();
    m.computeBoundingSphere();
    m.boundingSphere!.radius += 0.2;
  }
  flush(): void {
    this.at.forEach(([y, z, r], k) => {
      this.o.position.set(KX[k]!, y, z);
      this.o.rotation.x = r;
      this.o.updateMatrix();
      this.m.setMatrixAt(k, this.o.matrix);
    });
    this.m.instanceMatrix.needsUpdate = true;
  }
}

class CardLab extends Lab {
  private cards: Row[] = EASY.map((r) => [...r] as Row);
  private row = 0;
  private q = 0;
  /** 관에 들어서면 진열이 바로 짜기 시작한다 */
  private run = true;
  private woven: Row[] = [];
  private plates: THREE.Mesh[];
  private ctxs: { g: CanvasRenderingContext2D; t: THREE.CanvasTexture }[] = [];
  private needles: Four;
  private hooks: Four;
  /** 고리에서 실까지 곧게 매달린 실 고리 */
  private heddles: Four;
  private griffe: THREE.Mesh;
  private shuttle: THREE.Mesh;
  private warp: THREE.BufferGeometry;
  private cloth: CanvasRenderingContext2D;
  private clothTex: THREE.CanvasTexture;
  private lift = [0, 0, 0, 0];
  private grid: HTMLElement | null = null;
  private goalCv: HTMLCanvasElement | null = null;
  private bRow: Bar | null = null;

  constructor(f: Frame) {
    super(f, CARD, X);
    const M = f.c.M;
    // ── 틀: 바닥 · 옆 기둥 둘 · 위 가로대 · 앞뒤 실 받침 ──
    f.S(box(1.5, 0.03, 1.2, 0.12, 0.015, -0.03), M.woodDark);
    for (const s of [-1, 1]) {
      f.S(box(0.05, 1.1, 0.07, s * 0.36, 0.58, HZ), M.wood);
      f.S(box(0.05, 0.26, 0.05, s * 0.36, 0.16, BACK), M.wood);
      f.S(box(0.05, 0.24, 0.05, s * 0.36, 0.15, 0.2), M.wood);
      f.S(box(0.03, 0.03, 0.7, s * 0.36, 0.1, -0.16), M.woodDark);
      // 북이 쉬는 선반(큰 기둥 바깥쪽에 붙음)
      f.S(box(0.17, 0.014, 0.11, s * 0.445, WARP - 0.004, -0.075), M.woodLight);
      f.S(box(0.02, 0.09, 0.05, s * 0.394, WARP - 0.055, -0.12), M.woodDark);
    }
    // 들대가 앞을 지나 오르내리도록 기둥 뒤쪽에 얹는다
    f.S(box(0.8, 0.05, 0.06, 0, 1.155, HZ - 0.05), M.wood);
    f.S(cylX(0.022, 0.74, 0, WARP - 0.026, BACK, 20), M.woodLight);
    f.S(cylX(0.016, 0.74, 0, WARP - 0.02, 0.2, 20), M.woodLight);
    f.S(cylX(0.03, 0.74, 0, 0.1, 0.45, 20), M.woodLight);
    for (const s of [-1, 1]) f.S(box(0.04, 0.1, 0.06, s * 0.36, 0.08, 0.45), M.wood);
    // 바늘 길: 앞 판(구멍 넷)과 뒤 판
    const guide = (z: number, r: number): THREE.BufferGeometry => {
      const s = new THREE.Shape([new THREE.Vector2(-0.335, -0.035), new THREE.Vector2(0.335, -0.035), new THREE.Vector2(0.335, 0.035), new THREE.Vector2(-0.335, 0.035)]);
      for (const x of KX) {
        const h = new THREE.Path();
        h.absarc(x, 0, r, 0, Math.PI * 2, true);
        s.holes.push(h);
      }
      return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }).translate(0, CY, z);
    };
    f.S(guide(0.03, 0.0095), M.woodLight);
    f.S(guide(-0.3, 0.0095), M.woodLight);
    for (const s of [-1, 1]) f.S(box(0.03, 0.05, 0.37, s * 0.345, CY, -0.12), M.woodDark);
    // 고리 축대
    f.S(cylX(0.006, 0.7, 0, HY, HZ, 12), M.steelDark);
    // 카드 걸이
    f.S(box(0.03, 1.03, 0.03, RACK[0] + 0.34, 0.54, 0.08), M.wood);
    for (let i = 0; i < 4; i++) f.S(box(0.36, 0.012, 0.03, RACK[0] + 0.17, RACK[1] - i * 0.15 - 0.055, 0.08), M.woodLight);
    // ── 바늘(원점 = 앞 끝) ──
    const four = (geo: THREE.BufferGeometry, y: number, z: number): Four => {
      const m = new THREE.InstancedMesh(geo, M.vc, 4);
      f.g.add(m);
      return new Four(m, y, z);
    };
    this.needles = four(join([paint(cylZ(0.0075, 0.49, 0, 0, -0.255, 14), COL.steel), paint(new THREE.SphereGeometry(0.0085, 12, 8).translate(0, 0, -0.0092), COL.red), paint(ringG(0.009, 0.017, 0.01).rotateX(Math.PI / 2).translate(0, 0, HZ - TIP), COL.brass)]), CY, TIP);
    // ── 고리(원점 = 아래 축): 곧은 철사 + 위에서 앞으로 굽은 갈고리 + 아래로 실 고리 ──
    this.hooks = four(
      join([
        paint(cylY(0.0055, HT - HY, 0, (HT - HY) / 2, 0, 12), COL.teal),
        paint(rodG([0, HT - HY, 0], [0, HT - HY + 0.018, 0.03], 0.0055, 10), COL.teal),
        paint(rodG([0, HT - HY + 0.018, 0.03], [0, HT - HY - 0.016, 0.042], 0.0055, 10), COL.teal),
        paint(cylX(0.009, 0.02, 0, 0, 0, 12), COL.dark)
      ]),
      HY,
      HZ
    );
    // 실 고리(잉아)는 고리 아래에 곧게 매달린다
    this.heddles = four(join([paint(cylY(0.0035, HY - WARP - 0.012, 0, (HY - WARP + 0.012) / 2, 0, 8), COL.cream), paint(new THREE.TorusGeometry(0.014, 0.0035, 8, 20), COL.cream)]), WARP, HZ);
    // ── 들대: 갈고리 아래를 지나는 가로 막대 ──
    this.griffe = f.solid(join([paint(box(0.62, 0.014, 0.012, 0, 0, 0), COL.red), ...[-1, 1].map((s) => paint(box(0.014, 0.16, 0.014, s * 0.31, 0.08, 0), COL.red)), paint(box(0.634, 0.014, 0.014, 0, 0.16, 0), COL.red)]), 0, 0, HZ + 0.026);
    // ── 북 ──
    this.shuttle = f.solid(join([paint(new THREE.SphereGeometry(0.05, 20, 12).scale(1.5, 0.3, 0.42), COL.wood), paint(cylX(0.008, 0.06, 0, 0.008, 0, 12), COL.blue)]));
    // ── 날실 넷(뒤 → 실 고리 → 천 끝) ──
    this.warp = new THREE.BufferGeometry();
    this.warp.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 6 * 3), 3));
    const idx: number[] = [];
    for (let k = 0; k < 4; k++) for (let s = 0; s < 2; s++) {
      const o = k * 6 + s * 2;
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    this.warp.setIndex(idx);
    const wm = new THREE.Mesh(this.warp, new THREE.MeshStandardMaterial({ color: 0xe0a020, emissive: 0x6b4400, emissiveIntensity: 0.4, roughness: 0.7, side: THREE.DoubleSide }));
    wm.frustumCulled = false;
    f.g.add(wm);
    // ── 천 ──
    const cv = document.createElement('canvas');
    cv.width = 448;
    cv.height = 448;
    this.cloth = cv.getContext('2d')!;
    this.clothTex = new THREE.CanvasTexture(cv);
    this.clothTex.colorSpace = THREE.SRGBColorSpace;
    this.clothTex.anisotropy = 8;
    const slope = Math.hypot(0.45 - FELL, WARP - 0.128);
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.56, slope), new THREE.MeshBasicMaterial({ map: this.clothTex, transparent: true, side: THREE.DoubleSide, toneMapped: false, color: f.c.bright ? 0xffffff : 0xd4d0c6 }));
    cl.rotation.x = -Math.PI / 2 + Math.atan2(WARP - 0.128, 0.45 - FELL);
    cl.position.set(0, (WARP + 0.128) / 2 + 0.003, (0.45 + FELL) / 2);
    f.g.add(cl);
    // ── 카드 네 장(구멍은 뚫린 그림) ──
    this.plates = [0, 1, 2, 3].map(() => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 96;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      this.ctxs.push({ g: c.getContext('2d')!, t });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.1125), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }));
      f.g.add(m);
      return m;
    });
    const L = X.labels;
    f.label(L.card, RACK[0] + 0.12, RACK[1] + 0.11, 0.13);
    f.label(L.needle, -0.45, CY, 0.05);
    f.label(L.hook, -0.46, 0.9, HZ + 0.05);
    f.label(L.warp, -0.47, WARP + 0.13, -0.2);
    f.label(L.cloth, 0.42, 0.2, 0.42);
    photoStand(f.c, f.slot, f.top, { lx: -1.0, lz: -0.1, y: 0.55, width: 0.62 });
    photoStand(f.c, f.slot, f.top, { lx: 1.21, lz: 0.14, y: 0.56, width: 0.4, index: 1 });
    DEV.report[CARD.id] = () => {
      const c = this.cards[this.row % 4]!;
      // 구멍이 있는 자리의 바늘은 제자리, 막힌 자리의 바늘은 카드 면에 닿아 밀린 자리에 있어야 한다
      const z = this.plates[this.row % 4]!.position.z;
      const press = this.q > 0.2 && this.q < 0.86;
      const e = press ? this.needles.at.map((n, k) => Math.abs(n[1] - (c[k] ? TIP : Math.min(TIP, z)))) : [0];
      return { 줄: this.row, 구멍: [...c], 바늘: this.needles.at.map((n) => n[1]), 고리: this.hooks.at.map((h) => h[0] - HY), 기움: this.hooks.at.map((h) => h[2]), 들대: this.griffe.position.y, 실: [...this.lift], low: Math.min(0.07, this.shuttle.position.y - 0.015, ...this.plates.map((m) => m.position.y - 0.056)), 짠천: this.woven.map((r) => r.join('')), err: Math.max(...e) };
    };
    this.draw();
    this.wipe();
    this.pose();
    this.mount({ dist: 2.3, h: 1.0, side: -0.45, look: 0.5, bubbleY: 2.6 });
  }
  private draw(): void {
    this.ctxs.forEach(({ g, t }, i) => {
      g.clearRect(0, 0, 512, 96);
      g.fillStyle = '#e8cf9c';
      g.fillRect(2, 2, 508, 92);
      g.strokeStyle = '#a8803e';
      g.lineWidth = 4;
      g.strokeRect(4, 4, 504, 88);
      g.fillStyle = '#6a4a1e';
      g.font = `900 34px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(i + 1), 26, 50);
      KX.forEach((x, k) => {
        const px = 256 + (x / 0.6) * 512;
        g.beginPath();
        g.arc(px, 48, 14, 0, Math.PI * 2);
        if (this.cards[i]![k]) {
          g.globalCompositeOperation = 'destination-out';
          g.fill();
          g.globalCompositeOperation = 'source-over';
          g.strokeStyle = '#7a5520';
          g.lineWidth = 4;
          g.stroke();
        } else {
          g.setLineDash([5, 5]);
          g.strokeStyle = 'rgba(122,85,32,.55)';
          g.lineWidth = 2;
          g.stroke();
          g.setLineDash([]);
        }
      });
      t.needsUpdate = true;
    });
  }
  /** 천 한 칸 그리기(위로 보이는 실) */
  private static cell(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, up: boolean): void {
    g.fillStyle = up ? '#e0a020' : '#2f7f9a';
    g.fillRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = up ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.2)';
    if (up) g.fillRect(x + w * 0.18, y + 1, w * 0.16, h - 2);
    else g.fillRect(x + 1, y + h * 0.2, w - 2, h * 0.16);
  }
  private wipe(): void {
    this.woven = [];
    this.paintCloth();
  }
  private paintCloth(): void {
    const g = this.cloth;
    g.clearRect(0, 0, 448, 448);
    // 새 줄이 위(천 끝)에 붙고, 먼저 짠 줄은 앞으로 밀려 내려간다
    const h = 448 / ROWS;
    this.woven.forEach((r, i) => {
      const y = (this.woven.length - 1 - i) * h;
      r.forEach((v, k) => CardLab.cell(g, k * 112, y, 112, h, !!v));
    });
    this.clothTex.needsUpdate = true;
  }
  private get goal(): Row[] {
    return this.easy ? EASY : HARD;
  }
  protected build(p: ExpPanel): void {
    p.body.appendChild(el('p', 'at-sec', X.goal));
    this.goalCv = el('canvas', 'at-goal');
    this.goalCv.width = 176;
    this.goalCv.height = 176;
    this.goalCv.setAttribute('role', 'img');
    p.body.appendChild(this.goalCv);
    this.grid = el('div', 'at-cards');
    p.body.appendChild(this.grid);
    addRow(
      p.body,
      btn(X.run, 'run', () => {
        this.hand();
        this.start();
      }, 'mk-btn mk-btn-primary')
    );
    this.bRow = bar(p.body, X.row);
  }
  protected closed(): void {
    this.grid = null;
    this.goalCv = null;
    this.bRow = null;
  }
  private show(): void {
    this.draw();
    const g = this.goalCv?.getContext('2d');
    if (g && this.goalCv) {
      // 목표도 천과 같은 차례(첫 줄이 맨 아래)
      for (let i = 0; i < ROWS; i++) this.goal[i % 4]!.forEach((v, k) => CardLab.cell(g, k * 44, (ROWS - 1 - i) * 22, 44, 22, !!v));
      this.goalCv.setAttribute('aria-label', this.goal.map((r, i) => fill(X.goalLine, { 수: i + 1, 실: r.flatMap((v, k) => (v ? [fill(X.threads, { 수: k + 1 })] : [])).join(', ') })).join(' / '));
    }
    const h = this.grid;
    if (!h) return;
    h.textContent = '';
    this.cards.forEach((r, i) => {
      const d = el('div');
      d.appendChild(el('span', '', fill(X.card, { 수: i + 1 })));
      r.forEach((v, k) => {
        const b = btn('', `h${i}${k}`, () => {
          this.hand();
          r[k] = v ? 0 : 1;
          this.halt();
          this.show();
        }, v ? 'on' : '');
        b.appendChild(el('i'));
        b.setAttribute('aria-label', fill(X.hole, { 가: i + 1, 나: k + 1 }));
        b.setAttribute('aria-pressed', String(!!v));
        d.appendChild(b);
      });
      const mv = (to: number, text: string, key: string, name: string): void => {
        const b = btn(text, key, () => {
          this.hand();
          [this.cards[i], this.cards[to]] = [this.cards[to]!, this.cards[i]!];
          this.halt();
          this.show();
        }, '');
        b.disabled = to < 0 || to > 3;
        b.setAttribute('aria-label', fill(name, { 수: i + 1 }));
        d.appendChild(b);
      };
      mv(i - 1, '▲', `up${i}`, X.up);
      mv(i + 1, '▼', `dn${i}`, X.down);
      h.appendChild(d);
    });
  }
  private halt(): void {
    this.run = false;
    this.row = 0;
    this.q = 0;
    this.wipe();
    this.res?.set('', '');
    this.bRow?.set(0, fill(X.count, { 수: 0 }));
  }
  private start(): void {
    this.halt();
    this.run = true;
  }
  private set(c: Row[]): void {
    this.cards = c.map((r) => [...r] as Row);
    this.show();
  }
  protected reset(): void {
    this.halt();
    this.set(!this.open ? EASY : this.easy ? [EASY[2]!, EASY[0]!, EASY[3]!, EASY[1]!] : [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    if (!this.open) this.run = true;
  }
  protected demoSteps(): [number, () => void][] {
    const go = (c: Row[]) => (): void => {
      this.set(c);
      this.start();
    };
    const g = this.goal;
    return [
      [0.4, go([g[1]!, g[0]!, g[2]!, g[3]!])],
      [0.4 + PER * ROWS + 3, go(g)]
    ];
  }
  private judge(): void {
    const g = this.goal;
    const key = (r: Row): string => r.join('');
    if (this.cards.every((r, i) => key(r) === key(g[i]!))) return this.res?.set('ok', X.ok);
    if (this.cards.map(key).sort().join() === g.map(key).sort().join()) return this.res?.set('bad', X.order);
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 4; k++)
        if (this.cards[i]![k] !== g[i]![k]) return this.res?.set('bad', fill(this.cards[i]![k] ? X.up2 : X.down2, { 가: i + 1, 나: k + 1 }));
  }
  private pose(): void {
    const { q } = this;
    const cur = this.row % 4;
    const c = this.cards[cur]!;
    // 카드: 걸이에서 와서(0~.12) 바늘을 누름(~.24) → 북이 지난 뒤 물러남(.84~.92) → 걸이로(~1)
    const press = this.run ? smooth(0.12, 0.24, q) * (1 - smooth(0.84, 0.92, q)) : 0;
    const near = this.run ? smooth(0, 0.12, q) * (1 - smooth(0.92, 1, q)) : 0;
    this.plates.forEach((m, i) => {
      const home: [number, number, number] = [RACK[0] + 0.02, RACK[1] - i * 0.15, 0.13];
      if (i !== cur) m.position.set(...home);
      else m.position.set(home[0] * (1 - near), home[1] + (CY - home[1]) * near, home[2] + (CZ0 - home[2]) * near + 0.12 * Math.sin(Math.PI * near) - (CZ0 - CZ1) * press);
    });
    const face = this.plates[cur]!.position.z;
    const up = this.run ? smooth(0.28, 0.42, q) * (1 - smooth(0.68, 0.82, q)) : 0;
    // 들대는 갈고리 바로 아래에서 기다린다
    const gy = HT - 0.03;
    this.griffe.position.y = gy + (RAISE + SLACK) * up;
    KX.forEach((x, k) => {
      const back = c[k] || !press ? 0 : Math.max(0, TIP - Math.max(CZ1, face));
      this.needles.at[k]![1] = TIP - back;
      const h = c[k] && this.run ? Math.max(0, this.griffe.position.y - gy - SLACK) : 0;
      this.lift[k] = h;
      const hk = this.hooks.at[k]!;
      hk[2] = -Math.min(TILT, Math.atan(back / (CY - HY)));
      hk[0] = HY + h;
      this.heddles.at[k]![0] = WARP + h;
      const p = this.warp.attributes.position as THREE.BufferAttribute;
      const w = 0.014;
      [[BACK, WARP], [HZ, WARP + h], [FELL, WARP]].forEach(([z, y], j) => {
        p.setXYZ(k * 6 + j * 2, x - w, y!, z!);
        p.setXYZ(k * 6 + j * 2 + 1, x + w, y!, z!);
      });
      p.needsUpdate = true;
    });
    for (const q of [this.needles, this.hooks, this.heddles]) q.flush();
    this.warp.computeVertexNormals();
    // 북: 들린 실 아래·그대로인 실 위로 지나간다(줄마다 오가는 쪽이 바뀜)
    const s = this.run ? smooth(0.44, 0.66, q) : 0;
    const dir = this.row % 2 ? -1 : 1;
    this.shuttle.position.set(dir * (-0.42 + 0.84 * s), WARP + 0.019, -0.04);
  }
  tick(dt: number): void {
    if (this.run) {
      const before = this.q;
      this.q += dt / PER;
      if (before < 0.7 && this.q >= 0.7) {
        this.woven.push([...this.cards[this.row % 4]!] as Row);
        if (this.woven.length > ROWS) this.woven.shift();
        this.paintCloth();
        this.bRow?.set(this.woven.length / ROWS, fill(X.count, { 수: this.woven.length }));
      }
      if (this.q >= 1) {
        this.q = 0;
        this.row++;
        if (this.open && this.row >= ROWS) {
          this.run = false;
          this.judge();
        }
      }
    }
    this.pose();
  }
}

export const buildCard = (f: Frame): Lab => new CardLab(f);
