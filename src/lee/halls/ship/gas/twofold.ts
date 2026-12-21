// 전시대 ship-lng-twofold: 두 화물창 방식의 벽 단면을 나란히(아주 크게 키운 모형).
// 왼쪽 「주름 스테인리스강 방식」: 주름진 1차 막 → 단열 패널 → 복합 소재 2차 막 → 단열 패널 → 선체.
// 오른쪽 「인바 방식」: 인바 1차 막 → 단열 상자 → 인바 2차 막 → 단열 상자 → 선체(H202 — 두 막 모두 인바, 2차 막이 1차 막과 같다).
// 「1차 막에 틈 내기」를 누르면 두 모형 모두 틈(빨간 줄)에서 새는 액체(파란 점)가 1차 막 뒤 단열층으로 스며들다가 2차 막에서 멈춘다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import type { Ctx } from '../common';
import { boxPlinth, light, MID, tagSheet, type TagItem } from '../common';
import { FONT } from '../../../../musk/kit/text';
import { GAS } from '../data';
import { ColorBag } from './bag';
import { layerGeo, type LayerKind } from './layers';
import { Board, Demo, focusFit, head, tail, SPOT, ease, smooth, type Disp } from './util';

const S = SPOT.twofold;
const PH = S.h;
const WH = 1.5;
const WD = 0.8;
const Y0 = PH + 0.05;
const LIQW = 0.34;
const LIQ_TOP = Y0 + 1.15;

interface Model {
  /** 모형 가운데 x(지역) */
  cx: number;
  kinds: LayerKind[];
  th: number[];
}
const MODELS: Model[] = [
  { cx: -0.98, kinds: ['p', 'i', 's', 'i', 'hull'], th: [0.07, 0.3, 0.05, 0.3, 0.1] },
  { cx: 0.98, kinds: ['invar', 'box', 'invar', 'box', 'hull'], th: [0.05, 0.3, 0.05, 0.3, 0.1] }
];
const NL = 90;

function layout(m: Model): { x0: number; edges: number[] } {
  const total = LIQW + m.th.reduce((a, b) => a + b, 0);
  const x0 = m.cx - total / 2;
  const edges = [x0 + LIQW];
  for (const t of m.th) edges.push(edges[edges.length - 1]! + t);
  return { x0, edges };
}

export function buildTwofold(c: Ctx): Disp {
  const kit = c.kit;
  const U = GAS.ui.twofold;
  const obj = new THREE.Group();
  obj.name = 'gas-twofold';
  boxPlinth(c, S.x, S.z, S.hw, S.hd, PH);
  light(c, [S.x, kit.ceiling - 0.6, S.z + 4.0], [S.x, 1.2, S.z], { color: MID, intensity: 210, angle: 0.5, lens: 'mid' });

  // ── 정적: 두 모형의 층·액체 칸 틀·바닥판 ──
  const bag = new ColorBag();
  const lay = MODELS.map(layout);
  MODELS.forEach((m, mi) => {
    const { x0, edges } = lay[mi]!;
    bag.add(new THREE.BoxGeometry(edges[edges.length - 1]! - x0 + 0.08, 0.05, WD + 0.08), 0x3a4049, [S.x + m.cx, PH + 0.025, S.z]);
    // 액체 칸 뒤판·기둥
    bag.add(new THREE.BoxGeometry(LIQW, WH, 0.03), 0x22303c, [S.x + x0 + LIQW / 2, Y0 + WH / 2, S.z - WD / 2 - 0.015]);
    bag.add(new THREE.BoxGeometry(0.04, WH, 0.04), 0x3a4049, [S.x + x0, Y0 + WH / 2, S.z + WD / 2]);
    bag.add(new THREE.BoxGeometry(0.04, WH, 0.04), 0x3a4049, [S.x + x0, Y0 + WH / 2, S.z - WD / 2]);
    m.kinds.forEach((kd, k) => {
      const t = m.th[k]!;
      bag.addColored(layerGeo(kd, t, WH, WD), new THREE.Matrix4().makeTranslation(S.x + edges[k]! + t / 2, Y0 + WH / 2, S.z));
    });
  });
  c.statics.add(bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 })));

  // ── 움직이는 것: 액체, 틈, 새는 점, 멈춤 빛 ──
  const liqMat = new THREE.MeshStandardMaterial({ color: 0x7cc8ff, emissive: 0x2b78c0, emissiveIntensity: c.bright ? 0.35 : 0.8, transparent: true, opacity: 0.7, roughness: 0.06, depthWrite: false });
  const crackMat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false });
  const stopMat = new THREE.MeshBasicMaterial({ color: 0x35e07a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const dotMat = new THREE.MeshStandardMaterial({ color: 0x3a9bff, emissive: 0x1a6ad0, emissiveIntensity: c.bright ? 0.5 : 1.2, roughness: 0.2 });
  const dots: THREE.InstancedMesh[] = [];
  const cracks: THREE.Mesh[] = [];
  const stops: THREE.Mesh[] = [];
  const pts = MODELS.map(() => Array.from({ length: NL }, (_, i) => ({ t: -(i / NL) * 2.2, z: -WD / 2 + 0.06 + ((i * 37) % 97) / 97 * (WD - 0.12), jit: ((i * 53) % 89) / 89 })));
  MODELS.forEach((m, mi) => {
    const { x0 } = lay[mi]!;
    const lq = new THREE.Mesh(new THREE.BoxGeometry(LIQW - 0.01, LIQ_TOP - Y0, WD - 0.04), liqMat);
    lq.position.set(x0 + LIQW / 2, Y0 + (LIQ_TOP - Y0) / 2, 0);
    lq.renderOrder = 2;
    obj.add(lq);
    const cr = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, WD + 0.01), crackMat);
    cr.position.set(lay[mi]!.edges[0]! + m.th[0]! / 2 - 0.01, Y0 + 0.75, 0);
    cr.visible = false;
    obj.add(cr);
    cracks.push(cr);
    // 2차 막 앞면(잘린 면) 위의 빛 띠
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.07, WH * 0.9), stopMat);
    sp.position.set(lay[mi]!.edges[2]! + 0.01, Y0 + WH * 0.45, WD / 2 + 0.012);
    sp.renderOrder = 3;
    obj.add(sp);
    stops.push(sp);
    const d = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), dotMat, NL);
    d.renderOrder = 4;
    obj.add(d);
    dots.push(d);
  });

  // 범례 판(두 모형 앞, 비스듬히) — 층 이름 순서
  const boards = MODELS.map((_, mi) => {
    const names = mi === 0 ? U.tagsA : U.tagsB;
    const b = new Board(1024, 360, 1.2, 0.42, (g, w, h) => {
      g.fillStyle = 'rgba(12,18,26,0.94)';
      g.beginPath();
      g.roundRect(0, 0, w, h, 22);
      g.fill();
      g.font = `900 40px ${FONT}`;
      g.fillStyle = mi === 0 ? '#ffd08a' : '#a8d8ff';
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.fillText(U.pick[mi]!, 26, 54);
      names.forEach((n, k) => {
        const y = 108 + k * 50;
        g.fillStyle = '#ffffff';
        g.font = `900 30px ${FONT}`;
        g.fillText(String(k + 1), 30, y);
        g.font = `700 30px ${FONT}`;
        g.fillStyle = '#dfe8f0';
        g.fillText(n, 70, y);
      });
    }, { transparent: true });
    // 바닥에 눕히면 서서 볼 때 검은 판처럼만 보인다 → 보는 쪽으로 세워 기울인 받침판
    b.mesh.position.set(MODELS[mi]!.cx, PH + 0.13, S.hd - 0.26);
    b.mesh.rotation.x = -Math.PI / 2 + 0.6;
    obj.add(b.mesh);
    return b;
  });
  // 층 번호(각 층 위) + 「2차 막에서 멈춰요」
  const tags: TagItem[] = [];
  MODELS.forEach((m, mi) => {
    const { edges } = lay[mi]!;
    m.kinds.forEach((_, k) => tags.push({ text: String(k + 1), pos: [(edges[k]! + edges[k + 1]!) / 2, Y0 + WH + 0.1 + (k % 2) * 0.12, WD / 2 - 0.02] }));
    tags.push({ text: U.pick[mi]!, pos: [m.cx, Y0 + WH + 0.48, 0] });
  });
  tags.push({ text: GAS.scaleBig, pos: [0, PH - 0.12, S.hd + 0.015] });
  obj.add(tagSheet(tags, 0.07));
  const stopTags = MODELS.map((_, mi) => {
    const t = tagSheet([{ text: U.stop, pos: [0, 0, 0], color: 0x35e07a }], 0.07);
    t.position.set(lay[mi]!.edges[2]! + 0.3, Y0 + 0.5, WD / 2 + 0.05);
    t.visible = false;
    obj.add(t);
    return t;
  });

  // ── 움직임 ──
  const st = { leak: false, k: 0, pick: 0 };
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const tick = (dt: number, t: number): void => {
    st.k = ease(st.k, st.leak ? 1 : 0, dt, 3);
    MODELS.forEach((_m, mi) => {
      const { edges } = lay[mi]!;
      cracks[mi]!.visible = st.leak;
      (crackMat.color as THREE.Color).setHex(0xff3a2a).multiplyScalar(0.7 + 0.3 * Math.sin(t * 8));
      const xa = edges[1]!; // 1차 막 뒤(단열층 시작)
      const xb = edges[2]!; // 2차 막 앞
      const dm = dots[mi]!;
      let reached = 0;
      pts[mi]!.forEach((p, i) => {
        if (st.leak) p.t += dt * 0.55;
        else p.t = -(i / NL) * 2.2;
        const tt = p.t;
        if (tt <= 0 || !st.leak) {
          sc.setScalar(0.0001);
          pv.set(xa, Y0 + 0.75, WD / 2 + 0.03);
        } else {
          // 틈에서 나와 단열층 속을 2차 막 쪽으로 번지며(가로) 아래로 스민다(세로). 2차 막 앞에서 멈춘다
          const f = Math.min(1, tt);
          const x = xa + 0.01 + (xb - xa - 0.035) * smooth(0, 1, f) * (0.75 + 0.25 * p.jit);
          const y = Y0 + 0.75 + (p.z / WD) * 0.5 - Math.min(0.62, tt * 0.32) * (0.4 + 0.6 * p.jit);
          if (f >= 1) reached++;
          sc.setScalar(1);
          pv.set(x, Math.max(Y0 + 0.04, y), WD / 2 + 0.03);
        }
        m4.compose(pv, q, sc);
        dm.setMatrixAt(i, m4);
      });
      dm.instanceMatrix.needsUpdate = true;
      const on = st.leak && reached > NL * 0.3;
      stopMat.opacity = on ? 0.28 + 0.12 * Math.sin(t * 4) : 0;
      stopTags[mi]!.visible = on;
    });
  };
  const exp = new TwofoldExp(st);
  return {
    object: obj,
    experience: exp,
    update(dt, t) {
      exp.tick(dt);
      tick(Math.min(dt, 0.05), t);
    },
    dispose() {
      boards.forEach((b) => b.tex.dispose());
    }
  };
}

class TwofoldExp implements Experience {
  private x: ExperienceCtx | null = null;
  private demo = new Demo();
  private leakBtn: HTMLButtonElement | null = null;
  private seg: { set(i: number): void } | null = null;
  private note: HTMLElement | null = null;
  constructor(private st: { leak: boolean; k: number; pick: number }) {}
  tick(dt: number): void {
    this.demo.update(dt);
  }
  private view(): void {
    if (!this.x) return;
    const cx = S.x + MODELS[this.st.pick]!.cx;
    focusFit(this.x, { pos: [cx - 0.3, 2.9, S.z + 4.8], target: [cx, 1.05, S.z] }, 0.9);
  }
  private setLeak(on: boolean): void {
    this.st.leak = on;
    if (this.leakBtn) this.leakBtn.textContent = on ? GAS.ui.twofold.mend : GAS.ui.twofold.leak;
    if (this.note) this.note.textContent = on ? GAS.ui.twofold.leakNote : '';
  }
  enter(x: ExperienceCtx): void {
    this.x = x;
    const T = GAS.twofold;
    const U = GAS.ui.twofold;
    head(x, T, 0);
    this.seg = x.panel.choices([U.pick[0]!, U.pick[1]!], (i) => {
      this.st.pick = i;
      this.view();
      sfx('blip', 0.4);
    }, this.st.pick);
    this.leakBtn = x.panel.button(U.leak, () => {
      this.demo.stop();
      this.setLeak(!this.st.leak);
      sfx(this.st.leak ? 'wrong' : 'blip', 0.4);
    }, true);
    this.note = x.panel.text('', 'mk-exp-note');
    x.panel.button(GAS.demo, () => {
      this.setLeak(false);
      this.st.pick = 0;
      this.seg?.set(0);
      this.view();
      this.demo.start([
        [0.8, () => this.setLeak(true)],
        [5.0, () => {
          this.st.pick = 1;
          this.seg?.set(1);
          this.setLeak(false);
          this.view();
        }],
        [6.0, () => this.setLeak(true)],
        [10.0, () => {
          if (this.note) this.note.textContent = `${GAS.ui.twofold.leakNote} ${GAS.demoDone}`;
        }]
      ]);
      sfx('whoosh', 0.4);
    });
    x.panel.text([GAS.walls.twofold.note], 'mk-exp-note');
    tail(x, T);
    x.panel.text([T.scale], 'mk-exp-note');
    this.view();
    x.setOrbitLimits(2, 8);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.st.leak = false;
    this.st.pick = 0;
    this.x = null;
    this.leakBtn = null;
    this.seg = null;
    this.note = null;
  }
}
