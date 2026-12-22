// parts-tv-parts 「텔레비전 한 대의 부품」(창업 세대): 실물 크기 텔레비전 한 대를 부품별로 벌려 놓은 분해 전시.
// 틀(앞 테두리 + 뒤 틀) · 브라운관 · 회로 기판 · 콘덴서·저항 · 스피커 다섯 묶음을 줄로 매달아 벌린다(형태만, 로고 없음).
// 체험: 분해하기/합치기, 부품 고르기(이름·하는 일), 「이 부품 빼고 켜 보기」(켜지는지와 까닭). 숫자는 쓰지 않는다(값 표에 없음).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { emissive } from '../../../../musk/kit/mats';
import { type Ctx, type TagItem, boxPlinth, clamp01, light, smooth, tag, ORANGE } from '../common';
import { CAP } from '../data';
import { focusFit } from '../cell/util';
import { crtBulb, glassMat, bake } from './shared';
import { head, tail } from './ui';

export const TV_STATION: [number, number] = [-15.0, -5.2];
const PX = -15.0;
const PZ = -8.4;
const PY = 1.45;
const YAW = 0.95;
const FLOOR = 0.12;
const BAR_Y = 1.3;

interface Piece {
  g: THREE.Group;
  part: number;
  asm: THREE.Vector3;
  exp: THREE.Vector3;
  /** 줄을 매다는 윗점(조각 지역 y) */
  top: number;
  /** 줄 하나로 매달 때 막대 위 x 자리 */
  hx: number;
}

export function buildTvParts(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = CAP.tvParts;
  boxPlinth(c, PX, PZ, 3.3, 3.3, FLOOR, true);

  // ───────── 틀(걸이대): 막대 하나와 기둥 둘 ─────────
  const gan = new THREE.Group();
  gan.position.set(PX, PY, PZ);
  gan.rotation.y = YAW;
  const zA = 1.55;
  const zB = -2.35;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, zA - zB + 0.2), c.M.frame);
  bar.position.set(0, BAR_Y, (zA + zB) / 2);
  gan.add(bar);
  for (const z of [zA, zB]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, BAR_Y + PY - FLOOR, 0.07), c.M.frame);
    post.position.set(0, (BAR_Y - (PY - FLOOR)) / 2, z);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.26), c.M.frame);
    foot.position.set(0, FLOOR - PY + 0.025, z);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.14), c.M.glow);
    cap.position.set(0, BAR_Y + 0.055, z);
    gan.add(post, foot, cap);
  }
  c.statics.add(gan);

  const root = new THREE.Group();
  root.position.set(PX, PY, PZ);
  root.rotation.y = YAW;
  c.kit.root.add(root);

  // ───────── 재질 ─────────
  const wood = c.M.wood;
  const woodDark = c.M.woodDark;
  const glass = glassMat(c, 'pt:glass', 0.5, 0x5f8da3);
  const glassThick = glassMat(c, 'pt:glassThick', 0.7, 0x4f8099);
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x0b1210, emissive: 0xaaffd8, emissiveIntensity: 0, roughness: 0.2, metalness: 0.1 });
  const hw = 0.23;
  const hh = 0.175;

  const pieces: Piece[] = [];
  const mk = (part: number, asm: [number, number, number], exp: [number, number, number], top: number, hx: number, build: (g: THREE.Group) => void): Piece => {
    const g = new THREE.Group();
    build(g);
    bake(g);
    g.position.set(...asm);
    root.add(g);
    const p: Piece = { g, part, asm: new THREE.Vector3(...asm), exp: new THREE.Vector3(...exp), top, hx };
    pieces.push(p);
    return p;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  };
  const cyl = (r: number, h: number, mat: THREE.Material, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', r2 = r): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, 14), mat);
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z);
    return m;
  };

  const ow = 0.31;
  const oh = 0.255;
  const iw = 0.215;
  const ih = 0.165;
  const sd = 0.66;
  // 0 틀 — 앞 테두리
  mk(0, [0, 0, 0.02], [0, 0, 1.1], oh + 0.02, 0, (g) => {
    g.add(box(ow * 2, oh - ih, 0.04, wood, 0, (oh + ih) / 2, 0));
    g.add(box(ow * 2, oh - ih, 0.04, wood, 0, -(oh + ih) / 2, 0));
    g.add(box(ow - iw, ih * 2, 0.04, wood, (ow + iw) / 2, 0, 0));
    g.add(box(ow - iw, ih * 2, 0.04, wood, -(ow + iw) / 2, 0, 0));
    for (let i = 0; i < 3; i++) g.add(box(0.03, 0.02, 0.012, c.M.caseSilver, -0.1 + i * 0.07, -(oh + ih) / 2, 0.026));
  });
  // 0 틀 — 뒤 틀(앞이 열린 상자)
  mk(0, [0, 0, -sd / 2 - 0.01], [0, 0, -1.55], oh + 0.02, 0, (g) => {
    g.add(box(ow * 2, 0.02, sd, woodDark, 0, oh - 0.01, 0));
    g.add(box(ow * 2, 0.02, sd, woodDark, 0, -oh + 0.01, 0));
    g.add(box(0.02, oh * 2, sd, woodDark, ow - 0.01, 0, 0));
    g.add(box(0.02, oh * 2, sd, woodDark, -ow + 0.01, 0, 0));
    g.add(box(ow * 2, oh * 2, 0.02, woodDark, 0, 0, -sd / 2 + 0.01));
    // 뒤판의 바람 구멍 줄
    for (let i = 0; i < 6; i++) g.add(box(0.3, 0.012, 0.004, c.M.rubber, 0, -0.12 + i * 0.045, -sd / 2 - 0.002));
  });
  // 1 브라운관
  let faceMesh: THREE.Mesh | null = null;
  mk(1, [0, 0, -0.012], [0, 0, 0.5], hh + 0.03, 0, (g) => {
    const b = crtBulb({ glass, glassThick, metal: c.M.caseSilver, face: faceMat }, hw, hh, 0.03, 0.32);
    faceMesh = b.face;
    g.add(b.group);
  });
  // 2 회로 기판
  mk(2, [0, -0.215, -0.33], [0, -0.55, -0.85], 0.04, 0, (g) => {
    g.add(box(0.52, 0.012, 0.44, c.M.pcb, 0, 0, 0));
    for (const [x, z, w] of [
      [-0.12, 0.1, 0.1],
      [0.1, -0.08, 0.14],
      [0.18, 0.12, 0.06]
    ] as const) g.add(box(w, 0.018, w * 0.8, c.M.caseBlack, x, 0.015, z));
    for (let i = 0; i < 9; i++) g.add(box(0.012, 0.002, 0.2 + (i % 3) * 0.05, c.M.copper, -0.22 + i * 0.055, 0.007, -0.02));
  });
  // 3 콘덴서·저항(기판 위에 붙어 있던 것들을 한 묶음으로)
  mk(3, [0, -0.19, -0.33], [-0.55, -0.1, -0.35], 0.14, 0.3, (g) => {
    for (let i = 0; i < 4; i++) {
      g.add(cyl(0.028, 0.09 + (i % 2) * 0.03, i % 2 ? c.M.copper : c.M.nickel, -0.17 + i * 0.1, 0.05, 0.1));
    }
    for (let i = 0; i < 6; i++) {
      g.add(cyl(0.008, 0.07, i % 2 ? c.M.ceramic : c.M.copper, -0.14 + i * 0.055, 0.016, -0.08, 'x'));
      g.add(box(0.012, 0.012, 0.012, c.M.caseBlack, -0.14 + i * 0.055 + 0.04, 0.016, -0.08));
    }
    for (let i = 0; i < 3; i++) g.add(cyl(0.022, 0.012, c.M.ceramic, -0.08 + i * 0.09, 0.012, -0.02));
  });
  // 4 스피커(둥근 통)
  mk(4, [0.255, -0.12, -0.15], [0.55, -0.2, 0.8], 0.08, 0, (g) => {
    g.add(cyl(0.05, 0.05, c.M.caseBlack, 0, 0, 0, 'z'));
    g.add(cyl(0.045, 0.02, c.M.caseGrey, 0, 0, 0.03, 'z', 0.015));
    g.add(cyl(0.056, 0.01, c.M.caseSilver, 0, 0, -0.03, 'z'));
  });

  // ───────── 줄(매다는 선) — 한 묶음 ─────────
  const wires = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.005, 0.005, 1, 5), c.M.frame, pieces.length * 2);
  wires.frustumCulled = false;
  root.add(wires);
  for (let i = 0; i < pieces.length * 2; i++) wires.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
  const wm = new THREE.Matrix4();
  const wq = new THREE.Quaternion();
  const ws = new THREE.Vector3();
  const wpos = new THREE.Vector3();
  const setWire = (i: number, a: THREE.Vector3, b: THREE.Vector3): void => {
    const d = b.clone().sub(a);
    const len = Math.max(1e-4, d.length());
    wpos.copy(a).addScaledVector(d, 0.5);
    wq.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    ws.set(1, len, 1);
    wires.setMatrixAt(i, wm.compose(wpos, wq, ws));
  };

  // ───────── 이름표(벌렸을 때 부품마다), 고른 표시 ─────────
  const labelPiece = [0, 2, 3, 4, 5].map((i) => i); // 틀(앞 테두리 = 조각 0), 브라운관(조각 2), 기판(3), 콘덴서(4), 스피커(5)
  const labels: THREE.Mesh[] = T.part.map((p, i) => {
    const t = tag(p.name, 0.065, 0xc87533);
    t.visible = false;
    root.add(t);
    void i;
    return t;
  });
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 12), emissive(ORANGE, 3));
  arrow.rotation.x = Math.PI;
  arrow.visible = false;
  root.add(arrow);

  // ───────── 합쳐 놓은 모습(같은 크기의 완성품 한 대, 받침 앞 왼쪽 구석) — 벌린 부품이 원래 어떤 한 대였는지 견주어 보게 ─────────
  {
    const whole = new THREE.Group();
    const WX = PX - 1.05;
    const WZ = PZ + 1.0;
    const legH = 0.36;
    const cy = FLOOR + legH + oh; // 몸통 가운데 높이
    whole.position.set(WX, 0, WZ);
    whole.rotation.y = 0.35;
    // 몸통(나무 상자)과 앞 테두리
    whole.add(box(ow * 2, oh * 2, sd, wood, 0, cy, 0));
    const bezel = box(ow * 2 - 0.02, oh * 2 - 0.02, 0.02, woodDark, 0, cy, sd / 2 + 0.006);
    whole.add(bezel);
    // 화면(어두운 유리, 가운데가 조금 부푼 꼴은 납작한 상자 둘로)
    whole.add(box(iw * 2, ih * 2, 0.02, c.M.caseBlack, -0.04, cy + 0.01, sd / 2 + 0.018));
    whole.add(box(iw * 2 - 0.04, ih * 2 - 0.04, 0.012, glass, -0.04, cy + 0.01, sd / 2 + 0.032));
    // 오른쪽 조작 칸: 손잡이 둘 + 스피커 구멍 줄
    whole.add(cyl(0.022, 0.03, c.M.caseSilver, ow - 0.05, cy + 0.12, sd / 2 + 0.025, 'z'));
    whole.add(cyl(0.016, 0.03, c.M.caseSilver, ow - 0.05, cy + 0.04, sd / 2 + 0.025, 'z'));
    for (let i = 0; i < 5; i++) whole.add(box(0.05, 0.006, 0.006, c.M.rubber, ow - 0.05, cy - 0.06 - i * 0.025, sd / 2 + 0.018));
    // 다리 넷(조금 벌어진 나무 다리)
    for (const [lx, lz] of [
      [-ow + 0.06, sd / 2 - 0.08],
      [ow - 0.06, sd / 2 - 0.08],
      [-ow + 0.06, -sd / 2 + 0.08],
      [ow - 0.06, -sd / 2 + 0.08]
    ] as const) {
      const leg = cyl(0.012, legH, woodDark, lx, FLOOR + legH / 2, lz, 'y', 0.02);
      whole.add(leg);
    }
    c.statics.add(whole);
  }

  // 고정 이름표(바닥 앞)
  tags.push(
    { text: T.tagWhole, pos: [PX - 1.05, FLOOR + 1.3, PZ + 1.05], color: 0xc87533 },
    { text: T.tagTv, pos: [PX + 0.1, FLOOR + 0.02, PZ + 2.9], pitch: 0.6 },
    { text: T.tagRope, pos: [PX - 2.2, FLOOR + 0.02, PZ + 2.5], pitch: 0.6, color: 0x8a9aa0 },
    { text: T.tagScale, pos: [PX + 2.2, FLOOR + 0.02, PZ + 2.5], pitch: 0.6, color: 0x8a9aa0 }
  );
  light(c, [PX + 2.2, 5.9, PZ + 3.4], [PX, 1.4, PZ], { intensity: 230, angle: 0.5, lens: 'warm', color: 0xffe9cf, shadow: true });
  light(c, [PX - 2.4, 5.9, PZ - 1.0], [PX, 1.3, PZ - 0.5], { intensity: 140, angle: 0.5, lens: 'warm', color: 0xffe2bd });

  // ───────── 상태 ─────────
  let k = 0; // 벌림 0 → 1
  let goal = 0;
  const vis = [1, 1, 1, 1, 1]; // 부품마다 있음 0~1
  let removed = -1;
  let sel = -1;
  let card: { el: HTMLElement; set(big: string, title: string, note?: string): void } | null = null;
  let explodeBtn: HTMLButtonElement | null = null;
  let seg: { el: HTMLElement; set(i: number): void } | null = null;
  // 빼면 화면이 꺼지는 것은 브라운관(1)·회로 기판(2)뿐. 틀(0)·스피커(4)는 빼도 켜지고, 콘덴서·저항(3)을 빼면 켜져도 화면이 흔들린다
  const lit = (): boolean => removed !== 1 && removed !== 2;
  const shaky = (): boolean => removed === 3;
  const refresh = (): void => {
    if (explodeBtn) explodeBtn.textContent = goal > 0.5 ? T.gather : T.explode;
    if (!card) return;
    const on = lit();
    if (removed >= 0) card.set(shaky() ? T.litShaky : on ? T.litOn : T.litOff, `${T.part[removed]!.name} 없이`, T.part[removed]!.without);
    else if (sel >= 0) card.set(T.litOn, T.part[sel]!.name, T.part[sel]!.role);
    else card.set('○', T.cardNone, T.cardNoneNote);
  };

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      explodeBtn = x.panel.button(goal > 0.5 ? T.gather : T.explode, () => {
        goal = goal > 0.5 ? 0 : 1;
        refresh();
      }, true);
      x.panel.text([T.pick], 'mk-exp-note');
      seg = x.panel.choices(
        T.part.map((p) => p.name),
        (i) => {
          sel = i;
          if (removed >= 0 && removed !== i) removed = -1;
          if (goal < 0.5) goal = 1;
          refresh();
        },
        -1
      );
      x.panel.button(T.removeBtn, () => {
        if (sel < 0) {
          card?.set('○', T.cardNone, T.cardNoneNote);
          return;
        }
        removed = sel;
        goal = 0;
        refresh();
      });
      x.panel.button(T.putBack, () => {
        removed = -1;
        refresh();
      });
      card = x.panel.card();
      tail(x, T);
      refresh();
      focusFit(x, { pos: [PX + 0.4, 2.3, PZ + 6.4], target: [PX - 0.1, 1.2, PZ - 0.2] });
      x.setOrbitLimits(3, 11);
    },
    update() {},
    exit() {
      card = null;
      explodeBtn = null;
      seg = null;
      removed = -1;
      sel = -1;
      goal = 0;
    }
  };
  void seg;
  c.kit.station({ id: 'parts-tv-parts', title: T.title, pos: TV_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.4, bubbleY: 2.4, desc: T.desc, experience: exp });

  const tmp = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  return {
    update(dt, t) {
      k += (goal - k) * Math.min(1, dt * 3.2);
      if (Math.abs(goal - k) < 0.003) k = goal;
      const e = smooth(0, 1, k);
      for (let i = 0; i < 5; i++) {
        const want = removed === i ? 0 : 1;
        vis[i] = vis[i]! + (want - vis[i]!) * Math.min(1, dt * 5);
        if (Math.abs(want - vis[i]!) < 0.01) vis[i] = want;
      }
      pieces.forEach((p, i) => {
        tmp.lerpVectors(p.asm, p.exp, e);
        tmp.y += Math.sin(t * 1.3 + i * 1.7) * 0.018 * e;
        const v = vis[p.part]!;
        tmp.y += (1 - v) * 1.1;
        p.g.position.copy(tmp);
        p.g.visible = v > 0.03;
        p.g.scale.setScalar(Math.max(0.01, v));
        // 줄: 막대 위 두 점 → 조각 위 두 점
        for (let w = 0; w < 2; w++) {
          const sx = (w ? 1 : -1) * 0.08 + p.hx;
          tmpB.set(sx, BAR_Y, tmp.z);
          const a = tmpB.clone();
          const b = new THREE.Vector3(tmp.x + sx * 0.6, tmp.y + p.top * v, tmp.z);
          setWire(i * 2 + w, a, v > 0.5 ? b : a);
        }
      });
      wires.instanceMatrix.needsUpdate = true;
      // 이름표·고른 표시
      labels.forEach((l, i) => {
        const pi = labelPiece[i]!;
        const p = pieces[pi]!;
        l.visible = e > 0.7 && vis[i]! > 0.9;
        l.position.set(p.g.position.x, p.g.position.y + p.top + 0.17, p.g.position.z);
      });
      const sp = sel >= 0 && vis[sel]! > 0.5 ? pieces[labelPiece[sel]!]! : null;
      arrow.visible = !!sp && e > 0.7;
      if (sp) arrow.position.set(sp.g.position.x, sp.g.position.y + sp.top + 0.34 + Math.sin(t * 4) * 0.03, sp.g.position.z);
      // 켜짐: 관·기판·콘덴서·틀이 모두 있고 합쳐져 있을 때 화면이 빛난다(벌린 채로도 관이 있으면 약하게)
      const on = lit();
      let target = on ? (e < 0.3 ? 1.5 : 0.5 * (1 - e) + 0.7) : 0;
      if (on && shaky()) target *= 0.45 + 0.55 * Math.abs(Math.sin(t * 17) * Math.sin(t * 5.3));
      faceMat.emissiveIntensity += (target - faceMat.emissiveIntensity) * Math.min(1, dt * (on && shaky() ? 30 : 6));
      void faceMesh;
      void clamp01;
    }
  };
}
