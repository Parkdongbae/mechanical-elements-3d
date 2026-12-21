// screen-lcd 「액정 화면 층 분해」(다음 세대): 사람 키만 한 층별 분해 모형. 빛은 서쪽(뒤)에서 동쪽(앞)으로 간다.
// 층 순서(일반 구조): 뒤의 빛(백라이트) → 아래 편광판(세로 흔들림만) → 유리와 얇은 트랜지스터 → 액정층 → 컬러 필터 → 위 편광판(가로 흔들림만).
// 빛 줄기 셋(빨강·초록·파랑 부화소)이 층마다 어떻게 되는지 끝까지 보인다: 굵기·밝기 = 빛의 양, 화살 = 흔들리는 방향.
// 전압 0: 분자가 90° 비틀려 흔들림 방향을 돌려 위 편광판을 지난다(밝음). 전압을 올리면 분자가 서서 방향을 덜 돌려 막힌다.
// 검정일 때도 뒤의 빛은 켜져 있어 아주 조금 샌다(LEAK). 숫자는 쓰지 않는다(모형 값).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { type Ctx, MID, boxPlinth, canvasTex, light, tagSheet, type TagItem } from '../common';
import { PANEL } from '../data';
import { Demo, type Disp, clamp01, doubleArrow, ease, focusFit, head, smooth, tail } from './util';

export const LCD_POS: [number, number] = [3.4, -8.3];
const PH = 0.2;
/** 층 가운데 높이, 층 크기 */
const CY = 1.4;
const LH = 2.0;
const LW = 1.8;
/** 빛 줄기 셋의 z(빨강·초록·파랑) */
const BZ = [-0.55, 0, 0.55];
const SUB = [new THREE.Color(0xff3b3b), new THREE.Color(0x2fe05a), new THREE.Color(0x3b7bff)];
/** 층의 x — 벌렸을 때 / 모았을 때(백라이트, 아래 편광판, 유리·트랜지스터, 액정층 가운데, 컬러 필터, 위 편광판) */
const XE = [-3.05, -1.9, -0.8, 0.35, 1.5, 2.55];
const XC = [-0.72, -0.58, -0.49, -0.2, 0.09, 0.18];
/** 액정층 두께(아주 크게 키움) */
const LCT = 0.5;
const RESULT_X = 3.45;
/** 검정일 때 새는 빛(모형 값) */
const LEAK = 0.05;

type Kind = 'pol-v' | 'tft' | 'cf' | 'pol-h';

function layerTex(kind: Kind): THREE.CanvasTexture {
  const W = 512;
  const H = Math.round((W * LH) / LW);
  return canvasTex(W, H, (g) => {
    const u = (z: number): number => ((LW / 2 - z) / LW) * W;
    g.clearRect(0, 0, W, H);
    if (kind === 'pol-v' || kind === 'pol-h') {
      g.fillStyle = 'rgba(70,80,96,0.55)';
      g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(20,24,32,0.75)';
      g.lineWidth = 3;
      const n = 34;
      for (let i = 1; i < n; i++) {
        g.beginPath();
        if (kind === 'pol-v') {
          g.moveTo((i * W) / n, 0);
          g.lineTo((i * W) / n, H);
        } else {
          g.moveTo(0, (i * H) / n);
          g.lineTo(W, (i * H) / n);
        }
        g.stroke();
      }
    } else if (kind === 'tft') {
      g.fillStyle = 'rgba(150,200,220,0.22)';
      g.fillRect(0, 0, W, H);
      // 부화소 칸(세로 줄 셋 × 가로 셋) — 칸마다 얇은 트랜지스터(작은 네모)와 전선
      const cw = W / 3;
      const rh = H / 3;
      g.strokeStyle = 'rgba(200,170,90,0.95)';
      g.lineWidth = 7;
      for (let i = 0; i <= 3; i++) {
        g.beginPath();
        g.moveTo(i * cw, 0);
        g.lineTo(i * cw, H);
        g.stroke();
        g.beginPath();
        g.moveTo(0, i * rh);
        g.lineTo(W, i * rh);
        g.stroke();
      }
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          g.fillStyle = '#2a2f38';
          g.fillRect(i * cw + 6, j * rh + 6, 34, 34);
          g.fillStyle = '#d8b25a';
          g.fillRect(i * cw + 14, j * rh + 14, 18, 18);
          // 투명 전극(칸 가운데 옅은 네모)
          g.strokeStyle = 'rgba(160,230,255,0.6)';
          g.lineWidth = 3;
          g.strokeRect(i * cw + 48, j * rh + 48, cw - 70, rh - 70);
        }
      }
      void u;
    } else {
      // 컬러 필터: 줄 셋(빨강·초록·파랑)이 빛 줄기 자리에 맞는다
      g.fillStyle = 'rgba(20,22,28,0.9)';
      g.fillRect(0, 0, W, H);
      const cols = ['rgba(255,60,60,0.75)', 'rgba(50,225,95,0.75)', 'rgba(60,125,255,0.78)'];
      BZ.forEach((z, k) => {
        const cx = u(z);
        const half = (0.46 / LW) * W;
        g.fillStyle = cols[k]!;
        g.fillRect(cx - half, 10, half * 2, H - 20);
      });
    }
    g.strokeStyle = kind === 'cf' ? '#5b6372' : 'rgba(210,225,240,0.9)';
    g.lineWidth = 10;
    g.strokeRect(5, 5, W - 10, H - 10);
  });
}

function backlightTex(): THREE.CanvasTexture {
  return canvasTex(512, 568, (g) => {
    const gr = g.createRadialGradient(256, 284, 40, 256, 284, 360);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(1, '#dfe9f5');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 568);
    // 가장자리 빛 소자 줄
    g.fillStyle = '#9fb2c8';
    for (let i = 0; i < 16; i++) g.fillRect(14 + i * 31, 8, 20, 12);
    g.strokeStyle = '#8a97a8';
    g.lineWidth = 12;
    g.strokeRect(6, 6, 500, 556);
  });
}

export function buildLcd(c: Ctx): Disp {
  const T = PANEL.lcd;
  const [OX, OZ] = LCD_POS;
  boxPlinth(c, OX + 0.2, OZ, 3.85, 1.45, PH);
  light(c, [OX - 1.6, 6.0, OZ + 3.4], [OX - 1.2, 1.2, OZ], { color: MID, intensity: 170, angle: 0.55, lens: 'mid' });
  light(c, [OX + 2.2, 6.0, OZ + 3.4], [OX + 1.6, 1.2, OZ], { color: MID, intensity: 150, angle: 0.55, lens: 'mid' });

  const g = new THREE.Group();
  g.name = 'screen-lcd';

  // 층 받침 레일(정적 — 모았을 때도 층이 이 위에 선다)
  const rail = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.05, 0.12), c.M.frame);
  rail.position.set(OX - 0.25, PH + 0.025, OZ - LW / 2 + 0.06);
  const rail2 = rail.clone();
  rail2.position.z = OZ + LW / 2 - 0.06;
  c.statics.add(rail, rail2);

  // ── 층(움직인다) ──
  const layers: THREE.Group[] = [];
  const mkLayer = (): THREE.Group => {
    const lg = new THREE.Group();
    // 아래 발(레일 위에 얹힘)
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, LW + 0.04), c.M.frame);
    foot.position.set(0, PH + 0.14, 0);
    lg.add(foot);
    g.add(lg);
    layers.push(lg);
    return lg;
  };
  // 0 백라이트
  {
    const lg = mkLayer();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.14, LH, LW), c.M.caseGrey);
    box.position.set(-0.08, CY, 0);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(LW, LH), new THREE.MeshBasicMaterial({ map: backlightTex(), toneMapped: false }));
    face.rotation.y = Math.PI / 2;
    face.position.set(0.0, CY, 0);
    lg.add(box, face);
  }
  const plane = (kind: Kind, opacity: number): THREE.Mesh => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(LW, LH),
      new THREE.MeshBasicMaterial({ map: layerTex(kind), transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
    );
    m.rotation.y = Math.PI / 2;
    m.position.y = CY;
    m.renderOrder = 2;
    return m;
  };
  mkLayer().add(plane('pol-v', 0.95));
  mkLayer().add(plane('tft', 1));
  // 3 액정층(유리 상자 + 분자 막대)
  const lcMat = new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
  {
    const lg = mkLayer();
    const box = new THREE.Mesh(new THREE.BoxGeometry(LCT, LH, LW), lcMat);
    box.position.y = CY;
    box.renderOrder = 1;
    lg.add(box);
    // 상자 모서리 틀
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(LCT, LH, LW)), new THREE.LineBasicMaterial({ color: c.bright ? 0x55708c : 0x9fc4e6 }));
    edges.position.y = CY;
    lg.add(edges);
  }
  mkLayer().add(plane('cf', 0.95));
  mkLayer().add(plane('pol-h', 0.95));

  // 액정 분자(막대) — 액정층 안. 깊이 5 × 높이 6 × 가로 6
  const NXr = 5;
  const NYr = 6;
  const NZr = 6;
  const rodGeo = new THREE.CapsuleGeometry(0.03, 0.17, 3, 8);
  const rods = new THREE.InstancedMesh(rodGeo, new THREE.MeshStandardMaterial({ color: 0xc9a8ff, roughness: 0.35, metalness: 0.1, emissive: 0x3a2266, emissiveIntensity: 0.5 }), NXr * NYr * NZr);
  layers[3]!.add(rods);

  // 빛 줄기: 줄기 셋 × 마디 여섯
  const NSEG = 6;
  const beamGeo = new THREE.CylinderGeometry(0.075, 0.075, 1, 12, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, depthWrite: false, toneMapped: false });
  const beams = new THREE.InstancedMesh(beamGeo, beamMat, 3 * NSEG);
  beams.renderOrder = 3;
  g.add(beams);
  // 흔들림 방향 화살(마디마다 하나, 첫 마디는 두 개 — 여러 방향)
  const arrowGeo = doubleArrow(0.46, 0.018);
  const arrows = new THREE.InstancedMesh(arrowGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 3 * (NSEG + 1));
  arrows.renderOrder = 4;
  g.add(arrows);

  // 앞에서 보이는 화소(부화소 셋)
  const res = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.9, 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 3);
  const m4 = new THREE.Matrix4();
  BZ.forEach((z, k) => res.setMatrixAt(k, m4.makeTranslation(RESULT_X, CY, z)));
  g.add(res);
  const resBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, LW + 0.1), c.M.caseBlack);
  resBack.position.set(OX + RESULT_X + 0.09, CY, OZ);
  const resPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, CY - 0.6 - PH, 0.1), c.M.frame);
  resPost.position.set(OX + RESULT_X + 0.09, PH + (CY - 0.6 - PH) / 2, OZ);
  c.statics.add(resBack, resPost);

  // 이름표(벌렸을 때만 보인다)
  const items: TagItem[] = T.layers6.map((s, i) => ({ text: s, pos: [XE[i]!, CY + LH / 2 + 0.28 + (i % 2) * 0.26, 0], yaw: 0 }));
  items.push({ text: T.tagEye, pos: [RESULT_X, CY + 0.78, 0] });
  items.push({ text: T.tagFlow, pos: [-0.2, PH + 0.42, LW / 2 + 0.25], color: 0xffe9cc });
  items.push({ text: T.tagArrow, pos: [-0.2, PH + 0.16, LW / 2 + 0.25], color: 0xffe9cc });
  const labels = tagSheet(items, 0.15);
  g.add(labels);
  const leakTag = tagSheet([{ text: T.tagLeak, pos: [RESULT_X - 0.55, CY - 0.72, 0.7], color: 0xffcf94 }], 0.13);
  g.add(leakTag);

  // ── 상태 ──
  const S = { v: 0, vShow: 0, explode: 1, t0: -10, time: 0 };
  const lx = XE.slice();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const col = new THREE.Color();

  const rodLayout = (): void => {
    const s = smooth(0.08, 0.92, S.vShow);
    let n = 0;
    for (let a = 0; a < NXr; a++) {
      const f = (a + 0.5) / NXr; // 0 = 들어오는 쪽, 1 = 나가는 쪽
      const edge = 1 - Math.min(1, Math.min(f, 1 - f) / 0.22) * 1; // 유리 가까이는 붙잡혀 덜 선다
      const tilt = s * (1 - edge * 0.65);
      const tw = f * (Math.PI / 2);
      for (let j = 0; j < NYr; j++) {
        for (let k = 0; k < NZr; k++) {
          dir.set(0, Math.cos(tw), Math.sin(tw)).lerp(new THREE.Vector3(1, 0, 0), tilt).normalize();
          q.setFromUnitVectors(up, dir);
          pos.set(-LCT / 2 + f * LCT, CY - LH / 2 + 0.2 + (j * (LH - 0.4)) / (NYr - 1), -LW / 2 + 0.17 + (k * (LW - 0.34)) / (NZr - 1));
          rods.setMatrixAt(n++, m4.compose(pos, q, sc.set(1, 1, 1)));
        }
      }
    }
    rods.instanceMatrix.needsUpdate = true;
  };

  /** 액정을 지난 뒤 흔들림 방향(세로에서 잰 각) */
  const thetaOut = (): number => (Math.PI / 2) * (1 - smooth(0.08, 0.92, S.vShow));
  const through = (): number => Math.max(LEAK, Math.sin(thetaOut()) ** 2);

  const beamLayout = (): void => {
    const th = thetaOut();
    const T2 = through();
    // 마디 끝점
    const ends: [number, number][] = [
      [lx[0]! + 0.01, lx[1]!],
      [lx[1]!, lx[2]!],
      [lx[2]!, lx[3]! - LCT / 2],
      [lx[3]! + LCT / 2, lx[4]!],
      [lx[4]!, lx[5]!],
      [lx[5]!, RESULT_X - 0.04]
    ];
    const inten = [1, 0.5, 0.47, 0.47, 0.42, 0.42 * T2];
    const ang = [0, 0, 0, th, th, Math.PI / 2];
    let ai = 0;
    for (let b = 0; b < 3; b++) {
      for (let s = 0; s < NSEG; s++) {
        const [a, e] = ends[s]!;
        const len = Math.max(0.001, e - a);
        const I = inten[s]!;
        const w = 0.25 + 0.75 * Math.sqrt(I);
        pos.set((a + e) / 2, CY, BZ[b]!);
        beams.setMatrixAt(b * NSEG + s, m4.compose(pos, q.identity(), sc.set(len, w, w)));
        if (s < 4) (c.bright ? col.setRGB(1, 0.9, 0.62) : col.setRGB(1, 1, 1)).multiplyScalar(0.25 + 0.75 * I);
        else col.copy(SUB[b]!).multiplyScalar(0.25 + 0.75 * Math.min(1, I * 2.2));
        if (s === 5 && I < 0.06) col.copy(SUB[b]!).multiplyScalar(0.32);
        beams.setColorAt(b * NSEG + s, col);
        // 화살(흔들림 방향): 마디 가운데, 빛 줄기 위에 가로로 걸침
        const arrowLen = 0.35 + 0.65 * Math.sqrt(Math.min(1, I * 2));
        const put = (angle: number): void => {
          q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
          arrows.setMatrixAt(ai, m4.compose(pos, q, sc.set(1, arrowLen, 1)));
          arrows.setColorAt(ai, s >= 4 ? col.copy(SUB[b]!).lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(0.45 + 0.55 * Math.min(1, I * 2.2)) : c.bright ? col.setRGB(0.78, 0.45, 0.02).multiplyScalar(0.6 + 0.4 * I) : col.setRGB(1, 0.92, 0.6).multiplyScalar(0.5 + 0.5 * I));
          ai++;
        };
        if (len < 0.25) {
          // 층을 모았을 때는 화살을 숨긴다
          arrows.setMatrixAt(ai, m4.makeScale(0, 0, 0));
          ai++;
          if (s === 0) {
            arrows.setMatrixAt(ai, m4.makeScale(0, 0, 0));
            ai++;
          }
          continue;
        }
        put(ang[s]!);
        if (s === 0) put(Math.PI / 2);
      }
    }
    beams.instanceMatrix.needsUpdate = true;
    if (beams.instanceColor) beams.instanceColor.needsUpdate = true;
    arrows.instanceMatrix.needsUpdate = true;
    if (arrows.instanceColor) arrows.instanceColor.needsUpdate = true;
    // 앞에서 보이는 화소
    BZ.forEach((_, k) => res.setColorAt(k, col.copy(SUB[k]!).multiplyScalar(0.06 + 0.9 * T2)));
    if (res.instanceColor) res.instanceColor.needsUpdate = true;
    leakTag.visible = S.vShow > 0.85 && S.explode > 0.5;
    lcMat.color.setHex(0xcfe6ff).lerp(new THREE.Color(0xfff0b8), smooth(0, 1, S.vShow) * 0.7);
    lcMat.opacity = 0.14 + 0.1 * S.vShow;
  };

  const placeLayers = (): void => {
    layers.forEach((lg, i) => lg.position.set(lx[i]!, 0, 0));
    labels.visible = Math.abs(lx[5]! - XE[5]!) < 0.05;
  };
  placeLayers();
  rodLayout();
  beamLayout();

  const exp = new LcdExp(S, () => {
    rodLayout();
    beamLayout();
  }, through);

  return {
    object: g,
    experience: exp,
    update(dt) {
      S.time += dt;
      exp.tick(dt);
      let moved = false;
      // 전압 → 보이는 값(부드럽게)
      const pv = S.vShow;
      S.vShow = ease(S.vShow, S.v, dt, 5);
      if (Math.abs(S.vShow - S.v) < 0.002) S.vShow = S.v;
      if (pv !== S.vShow) {
        rodLayout();
        moved = true;
      }
      // 층 벌리기/모으기(하나씩 차례로 — 벌릴 때는 앞쪽 층부터 떨어져 나간다)
      for (let i = 0; i < 6; i++) {
        const order = S.explode > 0.5 ? 5 - i : i;
        const go = S.time - S.t0 > order * 0.28;
        const to = go ? (S.explode > 0.5 ? XE[i]! : XC[i]!) : lx[i]!;
        const nx = ease(lx[i]!, to, dt, 4);
        if (Math.abs(nx - lx[i]!) > 1e-4) {
          lx[i] = Math.abs(nx - to) < 0.003 ? to : nx;
          moved = true;
        }
      }
      if (moved) {
        placeLayers();
        beamLayout();
      }
    },
    dispose() {
      beamGeo.dispose();
      arrowGeo.dispose();
      rodGeo.dispose();
    }
  };
}

class LcdExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private slider: { set(v: number): void } | null = null;
  private btn: HTMLButtonElement | null = null;
  private demo = new Demo();
  private last = -1;

  constructor(
    private S: { v: number; vShow: number; explode: number; t0: number; time: number },
    private apply: () => void,
    private through: () => number
  ) {}

  private setV(v: number): void {
    this.S.v = clamp01(v);
    this.slider?.set(Math.round(this.S.v * 100));
    this.show();
  }

  private show(): void {
    const T = PANEL.lcd;
    const k = this.S.v < 0.3 ? 0 : this.S.v < 0.75 ? 1 : 2;
    if (k !== this.last) {
      const cd = T.cards[k]!;
      this.card?.set(cd[0], cd[1], cd[2]);
      this.last = k;
    }
  }

  private toggle(): void {
    const S = this.S;
    S.explode = S.explode > 0.5 ? 0 : 1;
    S.t0 = S.time;
    if (this.btn) this.btn.textContent = S.explode > 0.5 ? PANEL.lcd.gather : PANEL.lcd.peel;
    sfx('whoosh', 0.4);
  }

  enter(x: ExperienceCtx): void {
    const T = PANEL.lcd;
    head(x, T, 0);
    this.slider = x.panel.slider({
      label: T.volt,
      min: 0,
      max: 100,
      value: Math.round(this.S.v * 100),
      ends: T.voltEnds,
      format: (v) => (v === 0 ? T.voltWords[0]! : v < 35 ? T.voltWords[1]! : v < 70 ? T.voltWords[2]! : T.voltWords[3]!),
      onInput: (v) => {
        this.demo.stop();
        this.S.v = v / 100;
        this.show();
      }
    });
    this.meter = x.panel.meter(T.meter);
    this.card = x.panel.card();
    this.last = -1;
    this.show();
    this.btn = x.panel.button(this.S.explode > 0.5 ? T.gather : T.peel, () => {
      this.demo.stop();
      this.toggle();
    });
    x.panel.button(
      PANEL.common.demo,
      () => {
        this.demo.start([
          [0, () => (this.S.explode < 0.5 ? this.toggle() : undefined)],
          [0.1, () => this.setV(0)],
          [2.2, () => this.setV(0.5)],
          [4.4, () => this.setV(1)],
          [7.2, () => this.setV(0)],
          [9.0, () => this.toggle()],
          [12.0, () => this.toggle()]
        ]);
      },
      true
    );
    x.panel.text([T.arrowNote], 'mk-exp-note');
    tail(x, T);
    const [OX, OZ] = LCD_POS;
    // 분해 모형(뒤의 빛 ~ 앞에서 보이는 화소)이 오른쪽 설명 창에 가리지 않게 과녁을 오른쪽으로 둔다
    focusFit(x, { pos: [OX + 3.4, 3.1, OZ + 8.0], target: [OX + 1.1, 1.3, OZ] }, 1.1);
    x.setOrbitLimits(3, 11);
  }

  tick(dt: number): void {
    this.demo.update(dt);
    if (this.meter) {
      const k = this.through();
      const T = PANEL.lcd;
      this.meter.set(k, k > 0.7 ? T.meterWords[0]! : k > 0.2 ? T.meterWords[1]! : T.meterWords[2]!);
    }
    void this.apply;
  }

  update(): void {}

  exit(): void {
    this.demo.stop();
    this.S.v = 0;
    if (this.S.explode < 0.5) {
      this.S.explode = 1;
      this.S.t0 = this.S.time;
    }
    this.card = null;
    this.meter = null;
    this.slider = null;
    this.btn = null;
  }
}
