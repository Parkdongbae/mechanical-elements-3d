// screen-oled-now 「스스로 빛나는 화면 (지금)」: 액정 분해 모형과 같은 줄(z)·같은 층 간격으로 세운 분해 모형 + 같은 그림(밤하늘)을 두 방식으로 띄운 화면 둘.
// 분해 모형: 뒤의 빛 자리(비어 있음, 점선 틀) → 유리와 얇은 트랜지스터 → 유기 발광층(위아래 전극 사이, 부화소 셋) → 덮개. 빛은 발광층에서 시작한다.
// 「화소 끄기」: 전류(움직이는 점)가 끊기면 빛 줄기가 사라진다 — 진짜 검정. 층은 큰 원리만 보이게 줄여 그렸다(반사를 줄이는 막 등은 뺌).
// 화면 둘: 왼쪽 액정(뒤의 빛이 늘 켜져 검은 곳도 조금 밝다), 오른쪽 스스로 빛나는 화면(검은 곳의 화소는 꺼짐). 아래 단면 띠가 그 까닭을 보인다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { roundRect } from '../../../../musk/kit/text';
import { type Ctx, COOL, boxPlinth, canvasTex, light, tagSheet, type TagItem } from '../common';
import { PANEL } from '../data';
import { LCD_POS } from './lcd';
import { Board, Demo, type Disp, ease, focusFit, head, tail, txt } from './util';

export const OLED_POS: [number, number] = [15.0, LCD_POS[1]];
const PH = 0.2;
const CY = 1.4;
const LH = 2.0;
const LW = 1.8;
const BZ = [-0.55, 0, 0.55];
const SUB = [new THREE.Color(0xff3b3b), new THREE.Color(0x2fe05a), new THREE.Color(0x3b7bff)];
/** 층 x(물체 좌표): 뒤의 빛 자리(빈 틀), 유리·트랜지스터, 발광층, 덮개, 보이는 화소 */
const XG = -2.75;
const X = [-1.65, -0.55, 0.55];
const RESULT_X = 1.4;
/** 화면 둘(물체 좌표) */
const SCR_Z = -3.05;
const SCR = [
  { x: 4.15, lcd: true },
  { x: 6.45, lcd: false }
];
const SW = 2.0;
const SH = 1.125;
const SY = 1.95;

/** 장면 그리기(0 밝은 장면, 1 밤하늘). lcd 면 뒤의 빛이 새어 검은 곳이 조금 밝다 */
function drawScene(g: CanvasRenderingContext2D, W: number, H: number, scene: number, lcd: boolean): void {
  if (scene === 0) {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#4f9ae6');
    sky.addColorStop(1, '#bfe2ff');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff1b0';
    g.beginPath();
    g.arc(W * 0.76, H * 0.28, H * 0.11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3f9a52';
    g.beginPath();
    g.moveTo(0, H * 0.72);
    g.quadraticCurveTo(W * 0.3, H * 0.52, W * 0.6, H * 0.7);
    g.quadraticCurveTo(W * 0.82, H * 0.8, W, H * 0.66);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.fill();
  } else {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, W, H);
    // 달과 별 몇 개 — 나머지는 검정
    const mx = W * 0.72;
    const my = H * 0.32;
    const r = H * 0.12;
    g.fillStyle = '#f4f0dc';
    g.beginPath();
    g.arc(mx, my, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#000000';
    g.beginPath();
    g.arc(mx + r * 0.45, my - r * 0.2, r * 0.9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e8eef8';
    for (const [sx, sy, s] of [
      [0.12, 0.2, 3],
      [0.3, 0.12, 2],
      [0.42, 0.34, 2.5],
      [0.2, 0.46, 2],
      [0.55, 0.15, 2],
      [0.88, 0.55, 2.5],
      [0.62, 0.5, 2]
    ] as const)
      g.fillRect(W * sx, H * sy, s * 2, s * 2);
    g.fillStyle = '#050607';
    g.beginPath();
    g.moveTo(0, H * 0.82);
    g.quadraticCurveTo(W * 0.4, H * 0.7, W, H * 0.86);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.fill();
  }
  if (lcd) {
    // 뒤의 빛이 액정 문을 조금 새어 나온다: 검은 곳이 옅은 회색이 된다(밝은 곳은 그대로)
    g.globalCompositeOperation = 'lighten';
    g.fillStyle = scene === 1 ? 'rgb(38,42,50)' : 'rgb(30,32,36)';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
  }
}

/** 단면 띠: 화소 한 줄(달을 지나는 줄) */
function drawStrip(g: CanvasRenderingContext2D, W: number, H: number, scene: number, lcd: boolean, bright: boolean): void {
  const T = PANEL.oledNow;
  g.fillStyle = '#0b1018';
  roundRect(g, 0, 0, W, H, 18);
  g.fill();
  const n = 16;
  const x0 = 24;
  const cw = (W - 48) / n;
  // 이 줄에서 켜질 화소(밤하늘: 달 자리 몇 칸, 밝은 장면: 모두)
  const lit = (i: number): number => (scene === 0 ? 1 : i >= 10 && i <= 12 ? 1 : i === 4 ? 0.5 : 0);
  if (lcd) {
    // 뒤의 빛(늘 켜짐) → 액정 문(열림/닫힘) → 나오는 빛
    g.fillStyle = '#fff8e0';
    g.fillRect(x0, H - 46, W - 48, 22);
    txt(g, T.stripBack, x0 + 6, H - 54, 22, '#ffe9b0', 'left', 800);
    for (let i = 0; i < n; i++) {
      const k = lit(i);
      const x = x0 + i * cw;
      g.fillStyle = k > 0 ? '#9fc4e6' : '#2a3140';
      g.fillRect(x + 3, 62, cw - 6, 30);
      // 나오는 빛
      g.fillStyle = k > 0 ? `rgba(255,250,230,${0.35 + 0.6 * k})` : 'rgba(255,250,230,0.16)';
      g.fillRect(x + cw * 0.3, 14, cw * 0.4, 44);
    }
    txt(g, T.stripGate, W - 30, 86, 22, '#cfe0f5', 'right', 800);
  } else {
    for (let i = 0; i < n; i++) {
      const k = lit(i);
      const x = x0 + i * cw;
      g.fillStyle = k > 0 ? '#fff1c8' : '#05070a';
      g.fillRect(x + 3, 62, cw - 6, 30);
      g.strokeStyle = '#2a3140';
      g.lineWidth = 2;
      g.strokeRect(x + 3, 62, cw - 6, 30);
      if (k > 0) {
        g.fillStyle = `rgba(255,250,230,${0.35 + 0.6 * k})`;
        g.fillRect(x + cw * 0.3, 14, cw * 0.4, 44);
      }
    }
    txt(g, T.stripSelf, x0 + 6, H - 34, 22, '#cfe0f5', 'left', 800);
  }
  void bright;
}

export function buildOled(c: Ctx): Disp {
  const T = PANEL.oledNow;
  const [OX, OZ] = OLED_POS;
  boxPlinth(c, OX - 0.7, OZ + 0.3, 2.5, 1.75, PH);
  light(c, [OX - 1.0, 6.0, OZ + 3.4], [OX - 0.7, 1.2, OZ], { color: COOL, intensity: 180, angle: 0.55, lens: 'cool' });
  light(c, [OX + 5.3, 6.0, OZ + 0.2], [OX + 5.3, 1.6, OZ + SCR_Z], { color: COOL, intensity: 120, angle: 0.5, lens: 'cool' });

  const g = new THREE.Group();
  g.name = 'screen-oled-now';

  // 층 받침 레일·발(정적)
  for (const dz of [-LW / 2 + 0.06, LW / 2 - 0.06]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.05, 0.12), c.M.frame);
    rail.position.set(OX - 0.7, PH + 0.025, OZ + dz);
    c.statics.add(rail);
  }
  for (const x of [XG, ...X, RESULT_X + 0.09]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, LW + 0.04), c.M.frame);
    foot.position.set(OX + x, PH + 0.14, OZ);
    c.statics.add(foot);
  }

  // 뒤의 빛 자리: 빈 점선 틀
  const ghostPts: THREE.Vector3[] = [];
  const seg = 14;
  const corner = [
    [-LW / 2, CY - LH / 2],
    [LW / 2, CY - LH / 2],
    [LW / 2, CY + LH / 2],
    [-LW / 2, CY + LH / 2]
  ];
  for (let e = 0; e < 4; e++) {
    const [z0, y0] = corner[e]!;
    const [z1, y1] = corner[(e + 1) % 4]!;
    for (let s = 0; s < seg; s += 2) {
      ghostPts.push(new THREE.Vector3(XG, y0! + ((y1! - y0!) * s) / seg, z0! + ((z1! - z0!) * s) / seg));
      ghostPts.push(new THREE.Vector3(XG, y0! + ((y1! - y0!) * (s + 1)) / seg, z0! + ((z1! - z0!) * (s + 1)) / seg));
    }
  }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ghostPts), new THREE.LineBasicMaterial({ color: c.bright ? 0x6a7a8c : 0x9fb0c4 })));

  // 0 유리와 얇은 트랜지스터
  const tftTex = canvasTex(512, 568, (cg) => {
    cg.fillStyle = 'rgba(150,200,220,0.22)';
    cg.fillRect(0, 0, 512, 568);
    const cw = 512 / 3;
    const rh = 568 / 3;
    cg.strokeStyle = 'rgba(200,170,90,0.95)';
    cg.lineWidth = 7;
    for (let i = 0; i <= 3; i++) {
      cg.beginPath();
      cg.moveTo(i * cw, 0);
      cg.lineTo(i * cw, 568);
      cg.stroke();
      cg.beginPath();
      cg.moveTo(0, i * rh);
      cg.lineTo(512, i * rh);
      cg.stroke();
    }
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        cg.fillStyle = '#2a2f38';
        cg.fillRect(i * cw + 6, j * rh + 6, 34, 34);
        cg.fillStyle = '#d8b25a';
        cg.fillRect(i * cw + 14, j * rh + 14, 18, 18);
      }
    cg.strokeStyle = 'rgba(210,225,240,0.9)';
    cg.lineWidth = 10;
    cg.strokeRect(5, 5, 502, 558);
  });
  const tft = new THREE.Mesh(new THREE.PlaneGeometry(LW, LH), new THREE.MeshBasicMaterial({ map: tftTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  tft.rotation.y = Math.PI / 2;
  tft.position.set(X[0]!, CY, 0);
  tft.renderOrder = 2;
  g.add(tft);

  // 1 유기 발광층: 위아래 전극(얇은 판) + 부화소 셋
  const elMat = new THREE.MeshStandardMaterial({ color: 0xaab4c0, metalness: 0.7, roughness: 0.3, transparent: true, opacity: 0.55, depthWrite: false });
  for (const dx of [-0.11, 0.11]) {
    const el = new THREE.Mesh(new THREE.BoxGeometry(0.025, LH, LW), elMat);
    el.position.set(X[1]! + dx, CY, 0);
    el.renderOrder = 1;
    g.add(el);
  }
  const emit = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, LH - 0.3, 0.44), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 3);
  const m4 = new THREE.Matrix4();
  BZ.forEach((z, k) => emit.setMatrixAt(k, m4.makeTranslation(X[1]!, CY, z)));
  g.add(emit);

  // 2 덮개(막는 층)
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.05, LH, LW), new THREE.MeshPhysicalMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }));
  cover.position.set(X[2]!, CY, 0);
  cover.renderOrder = 1;
  g.add(cover);

  // 빛 줄기(발광층 → 덮개 → 눈), 보이는 화소
  const beamGeo = new THREE.CylinderGeometry(0.075, 0.075, 1, 12, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  const beams = new THREE.InstancedMesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, depthWrite: false, toneMapped: false }), 6);
  beams.renderOrder = 3;
  g.add(beams);
  const res = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.9, 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 3);
  BZ.forEach((z, k) => res.setMatrixAt(k, m4.makeTranslation(RESULT_X, CY, z)));
  g.add(res);
  const resBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, LW + 0.1), c.M.caseBlack);
  resBack.position.set(OX + RESULT_X + 0.09, CY, OZ);
  const resPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, CY - 0.6 - PH, 0.1), c.M.frame);
  resPost.position.set(OX + RESULT_X + 0.09, PH + (CY - 0.6 - PH) / 2, OZ);
  c.statics.add(resBack, resPost);

  // 전류(움직이는 점): 트랜지스터 판 아래에서 발광층 아래로 가는 줄 셋
  const NDOT = 18;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe066, toneMapped: false }), NDOT);
  g.add(dots);
  const wireMat = c.P.get('pn:wire', () => new THREE.MeshStandardMaterial({ color: 0xc89b45, metalness: 0.7, roughness: 0.35 }));
  for (const z of BZ) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(X[1]! - X[0]!, 0.02, 0.02), wireMat);
    w.position.set(OX + (X[0]! + X[1]!) / 2, CY - LH / 2 + 0.12, OZ + z);
    c.statics.add(w);
  }

  // 견주기 판(받침 앞쪽, 비스듬히) — 두 모형의 층
  const cmp = new Board(1400, 300, 4.4, 0.94, (cg, W, H) => {
    cg.fillStyle = '#0d1420';
    roundRect(cg, 0, 0, W, H, 20);
    cg.fill();
    txt(cg, T.cmpTitle, 30, 52, 34, '#ffffff', 'left', 900);
    const rows: [string, string[], string[]][] = [
      [T.cmpLcd, PANEL.lcd.short, ['#fff3cf', '#7f8b9c', '#9fc4e6', '#c9a8ff', '#e27a7a', '#7f8b9c']],
      [T.cmpOled, T.short, ['#9fc4e6', '#ffd36b', '#d8ecff']]
    ];
    rows.forEach(([name, list, cols], r) => {
      const y = 92 + r * 96;
      txt(cg, name, 30, y + 40, 28, '#cfe0f5', 'left', 800);
      const x0 = 390;
      const cw = (W - x0 - 30) / 6;
      list.forEach((s, i) => {
        cg.fillStyle = cols[i]!;
        roundRect(cg, x0 + i * cw + 4, y + 6, cw - 8, 52, 10);
        cg.fill();
        cg.fillStyle = '#10161f';
        txt(cg, s.replace(/^[①-⑥]\s*/, ''), x0 + i * cw + cw / 2, y + 41, s.length > 9 ? 19 : 22, '#10161f', 'center', 800);
      });
    });
    txt(cg, T.cmpNote, W - 30, H - 16, 22, '#8aa0bd', 'right', 700);
  });
  cmp.mesh.position.set(-0.7, PH + 0.3, 1.5);
  cmp.mesh.rotation.x = -0.95;
  g.add(cmp.mesh);

  // 화면 둘(밤하늘 견주기) — 어두운 가림 틀 안
  const hood = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.9, 0.5), c.M.caseBlack);
  hood.position.set(OX + 5.3, 1.45 + 0.05, OZ + SCR_Z - 0.3);
  c.statics.add(hood);
  c.kit.collider.addBox(OX + 5.3, OZ + SCR_Z - 0.3, 2.55, 0.35);
  const S = { scene: 0, method: 0, on: true, onShow: 1, time: 0 };
  const screens = SCR.map((s) => {
    const b = new Board(640, 360, SW, SH, (cg, W, H) => drawScene(cg, W, H, S.scene, s.lcd));
    b.mesh.position.set(s.x, SY, SCR_Z + 0.002);
    g.add(b.mesh);
    const st = new Board(640, 150, SW, SW * (150 / 640), (cg, W, H) => drawStrip(cg, W, H, S.scene, s.lcd, c.bright));
    st.mesh.position.set(s.x, SY - SH / 2 - 0.42, SCR_Z + 0.002);
    g.add(st.mesh);
    return { b, st };
  });
  const hiMat = new THREE.MeshBasicMaterial({ color: 0xffd36b, toneMapped: false });
  const hi = new THREE.Mesh(new THREE.BoxGeometry(SW + 0.12, SH + 0.12 + 0.55, 0.01), hiMat);
  hi.position.set(SCR[0]!.x, SY - 0.27, SCR_Z - 0.01);
  g.add(hi);

  const items: TagItem[] = [
    { text: T.tagGhost, pos: [XG, CY + LH / 2 + 0.28, 0], color: 0x9fb0c4 },
    { text: T.layers[0]!, pos: [X[0]!, CY + LH / 2 + 0.54, 0] },
    { text: T.layers[1]!, pos: [X[1]!, CY + LH / 2 + 0.28, 0] },
    { text: T.layers[2]!, pos: [X[2]!, CY + LH / 2 + 0.54, 0] },
    { text: T.tagEye, pos: [RESULT_X, CY + 0.78, 0] },
    { text: T.tagCurrent, pos: [(X[0]! + X[1]!) / 2, CY - LH / 2 - 0.02, LW / 2 + 0.2], color: 0xffe066 },
    { text: PANEL.common.scaleLayers, pos: [-0.7, PH + 2.95, 0], color: 0x8a9aa0 },
    { text: T.scrLcd, pos: [SCR[0]!.x, SY + SH / 2 + 0.2, SCR_Z + 0.02] },
    { text: T.scrSelf, pos: [SCR[1]!.x, SY + SH / 2 + 0.2, SCR_Z + 0.02] }
  ];
  g.add(tagSheet(items, 0.13));

  const col = new THREE.Color();
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const apply = (): void => {
    const k = S.onShow;
    BZ.forEach((z, b) => {
      emit.setColorAt(b, col.copy(SUB[b]!).multiplyScalar(0.05 + 0.9 * k));
      res.setColorAt(b, col.copy(SUB[b]!).multiplyScalar(0.03 + 0.92 * k));
      const segs: [number, number][] = [
        [X[1]! + 0.06, X[2]!],
        [X[2]!, RESULT_X - 0.04]
      ];
      segs.forEach(([a, e], s) => {
        const w = 0.1 + 0.9 * k;
        pos.set((a + e) / 2, CY, z);
        beams.setMatrixAt(b * 2 + s, m4.compose(pos, q.identity(), sc.set(e - a, k < 0.02 ? 0.0001 : w, k < 0.02 ? 0.0001 : w)));
        beams.setColorAt(b * 2 + s, col.copy(SUB[b]!).multiplyScalar(0.3 + 0.7 * k));
      });
    });
    for (const m of [emit, res, beams]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
  apply();
  const redrawScreens = (): void => {
    screens.forEach((s) => {
      s.b.redraw();
      s.st.redraw();
    });
  };
  const exp = new OledExp(S, {
    scene: () => redrawScreens(),
    method: () => hi.position.setX(SCR[S.method]!.x)
  });

  return {
    object: g,
    experience: exp,
    update(dt) {
      S.time += dt;
      exp.tick(dt);
      const to = S.on ? 1 : 0;
      if (Math.abs(S.onShow - to) > 1e-4) {
        S.onShow = ease(S.onShow, to, dt, 7);
        if (Math.abs(S.onShow - to) < 0.004) S.onShow = to;
        apply();
      }
      // 전류 점: 켜져 있을 때만 흐른다
      const L = X[1]! - X[0]!;
      for (let i = 0; i < NDOT; i++) {
        const b = i % 3;
        const f = ((S.time * 0.45 + i / NDOT) % 1 + 1) % 1;
        const s = S.onShow > 0.5 ? 1 : 0;
        pos.set(X[0]! + f * L, CY - LH / 2 + 0.12, BZ[b]!);
        dots.setMatrixAt(i, m4.compose(pos, q.identity(), sc.setScalar(s)));
      }
      dots.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      beamGeo.dispose();
      screens.forEach((s) => {
        s.b.tex.dispose();
        s.st.tex.dispose();
      });
      cmp.tex.dispose();
    }
  };
}

class OledExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private sceneSeg: { set(i: number): void } | null = null;
  private methodSeg: { set(i: number): void } | null = null;
  private pixBtn: HTMLButtonElement | null = null;
  private demo = new Demo();
  constructor(
    private S: { scene: number; method: number; on: boolean },
    private on: { scene: () => void; method: () => void }
  ) {}

  private setScene(i: number): void {
    this.S.scene = i;
    this.sceneSeg?.set(i);
    this.on.scene();
    this.show();
  }
  private setMethod(i: number): void {
    this.S.method = i;
    this.methodSeg?.set(i);
    this.on.method();
    this.show();
  }
  private setPixel(on: boolean): void {
    this.S.on = on;
    if (this.pixBtn) this.pixBtn.textContent = on ? PANEL.oledNow.pixOff : PANEL.oledNow.pixOn;
    sfx('blip', 0.4);
    this.show();
  }
  private show(): void {
    const T = PANEL.oledNow;
    const cd = this.S.scene === 0 ? T.cardDay : this.S.method === 0 ? T.cardLcd : T.cardSelf;
    this.card?.set(cd[0], cd[1], this.S.on ? cd[2] : `${cd[2]} ${T.pixNote}`);
  }

  enter(x: ExperienceCtx): void {
    const T = PANEL.oledNow;
    head(x, T, 1);
    x.panel.text([T.sceneLabel], 'mk-exp-note');
    this.sceneSeg = x.panel.choices(T.scenes, (i) => {
      this.demo.stop();
      this.setScene(i);
    }, this.S.scene);
    x.panel.text([T.methodLabel], 'mk-exp-note');
    this.methodSeg = x.panel.choices(T.methods, (i) => {
      this.demo.stop();
      this.setMethod(i);
    }, this.S.method);
    this.card = x.panel.card();
    this.show();
    this.pixBtn = x.panel.button(this.S.on ? T.pixOff : T.pixOn, () => {
      this.demo.stop();
      this.setPixel(!this.S.on);
    });
    x.panel.button(
      PANEL.common.demo,
      () =>
        this.demo.start([
          [0, () => (this.setPixel(true), this.setScene(0), this.setMethod(0))],
          [1.6, () => this.setScene(1)],
          [3.6, () => this.setMethod(1)],
          [5.6, () => this.setMethod(0)],
          [7.4, () => this.setPixel(false)],
          [9.4, () => this.setPixel(true)]
        ]),
      true
    );
    tail(x, T);
    const [OX, OZ] = OLED_POS;
    // 분해 모형(왼쪽)과 견주기 판(오른쪽 뒤)이 함께 보이고 설명 창에 가리지 않게
    focusFit(x, { pos: [OX + 2.3, 3.7, OZ + 10.2], target: [OX + 1.5, 1.4, OZ - 0.8] }, 1.1);
    x.setOrbitLimits(3, 12);
  }
  tick(dt: number): void {
    this.demo.update(dt);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.S.on = true;
    if (this.S.scene !== 0) {
      this.S.scene = 0;
      this.on.scene();
    }
    this.S.method = 0;
    this.on.method();
    this.card = null;
    this.sceneSeg = null;
    this.methodSeg = null;
    this.pixBtn = null;
  }
}
