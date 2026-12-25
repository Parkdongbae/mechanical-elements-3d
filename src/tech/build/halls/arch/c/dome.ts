// arch-dome 「판테온 돔」 — 둥근 받침 위에 낮은 벽(드럼) 위의 반구 돔을 크게 세운 모형. 앞쪽 한 조각(위에서 보면 4분의 1)이 따로 들려 올라가 열린 단면을 보인다.
// 체험: 「단면 열기」로 안쪽 힘의 색을 본다 — 돔의 위쪽은 눌리고(붉은색), 아래 둘레는 당겨진다(푸른색, 일반 원리). 돔은 아래쪽이 밖으로 벌어지려 해서
//   「둘레 띠」로 묶거나 「돔 두께」를 아래 두껍게 해야 선다. 띠를 풀면(두껍지 않은 벽) 아래가 조용히 벌어지고 틈이 난다(무너지는 장면 없음).
//   「가벼운 돌」(위로 갈수록, B1-173)·「오목한 칸」(다섯 줄, B1-174)·「꼭대기 구멍」(B1-171)으로 무게를 줄이면 벌어지려는 힘도 줄어든다.
//   체험용 숫자: 무게 100 − (22 · 12 · 8), 벌어지려는 힘 = 무게의 0.9배, 버티는 힘 = 얇은 벽 40 · 아래 두꺼운 벽 75 (+ 띠 50). 막대는 크기 순서만 보이고 숫자는 없다.
//   띠로 버티기와 아래 두껍게(띠 없이) 버티기를 모두 해 보면 성공 글. 종교 풀이 없이 구조만 다룬다.
// 그리기 호출: 돔 몸통 1 + 열린 조각 1 + 오목한 칸 1 + 띠 1 + (이름표 1). 힘 색 판·틈·꼭대기 덮개·화살표는 체험 중에만 보인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow3, el, infoInto, light, plinthFor, slotView, tag, tagSheet, disposeTree, canvasTex, rng, forceLegend, ease, clamp01, C_COLOR, ARCH_COLOR, PUSH, PULL } from '../common';
import { DOME, STATIONS, FORCE, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { mergeGeos, btn, addRow, paintToggle, Lab, v3 } from '../b/kit';

const D = DOME;
const RO = 0.95; // 돔 바깥 반지름
const DRUM = 0.2; // 벽(드럼) 높이 — 돔 중심의 높이
const TH0 = 0.22; // 꼭대기 구멍의 반각(라디안)
const HALF = Math.PI / 2;
const PHI0 = Math.PI / 4; // 열린 조각이 앞(+z)을 향하게: 몸통은 φ = π/4 ~ 7π/4
const THS = 0.9; // 위(눌림) · 아래(당김)를 가르는 각
const W_OFF = [22, 12, 8]; // 가벼운 돌 · 오목한 칸 · 꼭대기 구멍이 덜어 내는 무게
const RES = [40, 75];
const BELT = 50;

/** 안쪽 반지름: 두께 t(θ) — 0 고르게, 1 아래 두껍고 위 얇게 */
const thickAt = (th: number, mode: number): number => (mode === 0 ? 0.075 : 0.05 + 0.17 * Math.pow(clamp01((th - TH0) / (HALF - TH0)), 1.4));

/** 단면 윤곽(r, y) 고리: 바깥 아래 → 바깥 위(꼭대기 구멍) → 안쪽 위 → 안쪽 아래 */
function loop(mode: number): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [new THREE.Vector2(RO, 0), new THREE.Vector2(RO, DRUM)];
  const N = 16;
  for (let i = N; i >= 0; i--) {
    const th = TH0 + ((HALF - TH0) * i) / N;
    pts.push(new THREE.Vector2(RO * Math.sin(th), DRUM + RO * Math.cos(th)));
  }
  for (let i = 0; i <= N; i++) {
    const th = TH0 + ((HALF - TH0) * i) / N;
    const ri = RO - thickAt(th, mode);
    pts.push(new THREE.Vector2(ri * Math.sin(th), DRUM + ri * Math.cos(th)));
  }
  const rb = RO - thickAt(HALF, mode);
  pts.push(new THREE.Vector2(rb, DRUM), new THREE.Vector2(rb, 0));
  return pts;
}

/** 윤곽 고리(r, y)를 방위각 φ 의 평면에 세운 면(바깥에서 안으로 향함) */
function capGeo(pts: THREE.Vector2[], phi: number): THREE.BufferGeometry {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts));
  g.rotateY(phi - Math.PI / 2);
  return g;
}

/** 고리 일부(각 a~b)만 모은 다각형 — 단면 위쪽(눌림)·아래쪽(당김) 색 판용 */
function regionPts(mode: number, a: number, b: number, withDrum: boolean): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const N = 10;
  for (let i = 0; i <= N; i++) {
    const th = a + ((b - a) * i) / N;
    pts.push(new THREE.Vector2(RO * Math.sin(th), DRUM + RO * Math.cos(th)));
  }
  if (withDrum) pts.push(new THREE.Vector2(RO, 0));
  const rb = RO - thickAt(HALF, mode);
  if (withDrum) pts.push(new THREE.Vector2(rb, 0), new THREE.Vector2(rb, DRUM));
  for (let i = N; i >= 0; i--) {
    const th = a + ((b - a) * i) / N;
    const ri = RO - thickAt(th, mode);
    pts.push(new THREE.Vector2(ri * Math.sin(th), DRUM + ri * Math.cos(th)));
  }
  return pts;
}

function addColors(g: THREE.BufferGeometry, light: boolean): void {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // 가벼운 돌을 켜면 위로 갈수록 옅고 가볍게(색으로), 끄면 고르게
    const k = light ? 0.74 + 0.26 * clamp01((y - DRUM * 0.5) / (RO * 0.95)) : 0.95;
    col[i * 3] = k;
    col[i * 3 + 1] = k * (light ? 0.99 : 1);
    col[i * 3 + 2] = k * (light ? 0.96 + 0.04 * clamp01(y) : 1);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

function scaleUv(g: THREE.BufferGeometry, su: number, sv: number): void {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowC);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const W = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  const domeG = new THREE.Group();
  g.add(domeG);

  // 돌을 어긋나게 쌓은 줄눈(돔 겉면·단면 공용)
  const courseTex = canvasTex(256, 256, (cg) => {
    cg.fillStyle = '#e4d2b2';
    cg.fillRect(0, 0, 256, 256);
    const q = rng(41);
    for (let i = 0; i < 900; i++) {
      const v = 200 + Math.floor(q() * 40);
      cg.fillStyle = `rgba(${v},${v - 22},${v - 52},0.4)`;
      cg.fillRect(q() * 256, q() * 256, 1 + q() * 4, 1 + q() * 3);
    }
    cg.strokeStyle = 'rgba(96,74,46,0.75)';
    cg.lineWidth = 3;
    const rowH = 32;
    for (let r = 0; r < 8; r++) {
      cg.beginPath();
      cg.moveTo(0, r * rowH);
      cg.lineTo(256, r * rowH);
      cg.stroke();
      const off = r % 2 ? 32 : 0;
      for (let k = 0; k < 4; k++) {
        cg.beginPath();
        cg.moveTo(off + k * 64, r * rowH);
        cg.lineTo(off + k * 64, (r + 1) * rowH);
        cg.stroke();
      }
    }
  });
  courseTex.wrapS = courseTex.wrapT = THREE.RepeatWrapping;
  const stoneMat = c.P.get('arch:domeStone', () => new THREE.MeshStandardMaterial({ map: courseTex, vertexColors: true, side: THREE.DoubleSide, roughness: 0.88, color: 0xffffff }));
  const cofferTex = canvasTex(512, 256, (cg) => {
    cg.fillStyle = '#cdb690';
    cg.fillRect(0, 0, 512, 256);
    const rows = 5;
    const cols = 26;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const w = 512 / cols;
        const h = 256 / (rows + 0.4);
        const px = k * w + w * 0.14;
        const py = r * h + h * 0.34;
        cg.fillStyle = '#6b5438';
        cg.fillRect(px, py, w * 0.72, h * 0.62);
        cg.fillStyle = '#8f7752';
        cg.fillRect(px + 3, py + 3, w * 0.72 - 6, h * 0.62 - 6);
      }
    }
  });
  cofferTex.wrapS = THREE.RepeatWrapping;
  const cofferMat = c.P.get('arch:domeCoffer', () => new THREE.MeshStandardMaterial({ map: cofferTex, side: THREE.DoubleSide, roughness: 0.9 }));
  const tintMat = c.P.get('arch:domeTint', () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const crackMat = c.P.get('arch:domeCrack', () => new THREE.MeshBasicMaterial({ color: 0x3a2a1c }));

  let mode = 0;
  const main = new THREE.Mesh(new THREE.BufferGeometry(), stoneMat);
  const door = new THREE.Mesh(new THREE.BufferGeometry(), stoneMat);
  const coffer = new THREE.Mesh(new THREE.BufferGeometry(), cofferMat);
  const tint = new THREE.Mesh(new THREE.BufferGeometry(), tintMat);
  tint.renderOrder = 4;
  domeG.add(main, door, coffer, tint);
  let lightStone = false;
  const rebuild = (): void => {
    const pts = loop(mode);
    const m1 = new THREE.LatheGeometry(pts, 36, PHI0, 1.5 * Math.PI);
    const d1 = new THREE.LatheGeometry(pts, 12, -PHI0, Math.PI / 2);
    const A = mergeGeos([m1, capGeo(pts, PHI0), capGeo(pts, 2 * Math.PI - PHI0)]);
    const B = mergeGeos([d1, capGeo(pts, PHI0), capGeo(pts, 2 * Math.PI - PHI0)]);
    for (const q of [A, B]) {
      scaleUv(q, 12, 5);
      addColors(q, lightStone);
    }
    main.geometry.dispose();
    main.geometry = A;
    door.geometry.dispose();
    door.geometry = B;
    // 오목한 칸: 안쪽 면(안쪽 고리 조각)을 조금 안으로 들인 반 껍질(다섯 줄)
    const inner: THREE.Vector2[] = [];
    for (let i = 0; i <= 20; i++) {
      const th = TH0 + ((HALF - TH0) * i) / 20;
      const ri = RO - thickAt(th, mode) - 0.006;
      inner.push(new THREE.Vector2(ri * Math.sin(th), DRUM + ri * Math.cos(th)));
    }
    coffer.geometry.dispose();
    coffer.geometry = new THREE.LatheGeometry(inner, 52, PHI0, 1.5 * Math.PI);
    // 단면 힘 색 판(위 붉은색 · 아래 푸른색): 열린 두 단면 위에 조금 띄워
    const red = new THREE.Color(PUSH);
    const blue = new THREE.Color(PULL);
    const list: THREE.BufferGeometry[] = [];
    for (const [phi, dir] of [
      [PHI0, -1],
      [2 * Math.PI - PHI0, 1]
    ] as const) {
      const tx = Math.cos(phi) * dir * 0.006;
      const tzv = -Math.sin(phi) * dir * 0.006;
      for (const [a, b, drum, col] of [
        [TH0, THS, false, red],
        [THS, HALF, true, blue]
      ] as const) {
        const rg = capGeo(regionPts(mode, a, b, drum), phi);
        rg.translate(tx, 0, tzv);
        const n = rg.attributes.position!.count;
        const ca = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          ca[i * 3] = col.r;
          ca[i * 3 + 1] = col.g;
          ca[i * 3 + 2] = col.b;
        }
        rg.setAttribute('color', new THREE.BufferAttribute(ca, 3));
        list.push(rg);
      }
    }
    tint.geometry.dispose();
    tint.geometry = mergeGeos(list.map((q) => q)); // 색 속성은 mergeGeos 가 지우므로 아래에서 다시 만든다
    const pos = tint.geometry.attributes.position as THREE.BufferAttribute;
    const ca = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const rad = Math.hypot(pos.getX(i), pos.getZ(i));
      const yy = pos.getY(i);
      const th = Math.atan2(rad, yy - DRUM);
      const col = yy < DRUM || th > THS ? blue : red;
      ca[i * 3] = col.r;
      ca[i * 3 + 1] = col.g;
      ca[i * 3 + 2] = col.b;
    }
    tint.geometry.setAttribute('color', new THREE.BufferAttribute(ca, 3));
  };
  rebuild();
  // 둘레 띠(아래 둘레를 묶는 쇠띠 — 열린 조각만 비운다)
  const beltG = new THREE.TorusGeometry(RO * 0.985, 0.022, 8, 48, 1.5 * Math.PI);
  beltG.rotateX(Math.PI / 2);
  beltG.rotateY(1.25 * Math.PI);
  const belt = new THREE.Mesh(beltG, M.iron);
  belt.position.y = 0.36;
  domeG.add(belt);
  const beltDG = new THREE.TorusGeometry(RO * 0.985, 0.022, 8, 16, Math.PI / 2);
  beltDG.rotateX(Math.PI / 2);
  beltDG.rotateY(-Math.PI / 4);
  const beltD = new THREE.Mesh(beltDG, M.iron);
  beltD.position.y = 0.36;
  domeG.add(beltD);
  // 틈(벌어질 때만) · 꼭대기 덮개(구멍을 막았을 때만)
  const crackList: THREE.BufferGeometry[] = [];
  for (const phi of [0.95, 1.45, -0.95, -1.45, 2.4, -2.4]) {
    const q = new THREE.BoxGeometry(0.012, 0.16, 0.012);
    q.rotateY(phi);
    q.translate((RO + 0.004) * Math.sin(phi), 0.1, (RO + 0.004) * Math.cos(phi));
    crackList.push(q);
  }
  const cracks = new THREE.Mesh(mergeGeos(crackList), crackMat);
  cracks.visible = false;
  domeG.add(cracks);
  const capR = RO * Math.sin(TH0) + 0.01;
  const capG = new THREE.CylinderGeometry(capR, capR, 0.04, 20);
  const oCap = new THREE.Mesh(capG, M.stoneLight);
  oCap.position.y = DRUM + RO * Math.cos(TH0) - 0.02;
  oCap.visible = false;
  domeG.add(oCap);

  // 이름표 · 힘 이름표
  const L = D.labels;
  const names = tagSheet(
    [
      { text: L.dome, pos: [-0.72, 1.12, 0.62], color: ARCH_COLOR },
      { text: L.oculus, pos: [0.55, 1.5, 0.1], color: ARCH_COLOR },
      { text: L.coffers, pos: [1.0, 0.8, 0.35], color: ARCH_COLOR },
      { text: L.belt, pos: [1.02, 0.3, 0.5], color: ARCH_COLOR }
    ],
    0.055
  );
  g.add(names);
  const lblPush = tag(FORCE.push, 0.06, PUSH);
  const lblPull = tag(FORCE.pull, 0.06, PULL);
  const lblSec = tag(L.section, 0.055, ARCH_COLOR);
  lblPush.position.set(-0.62, 1.12, 0.42);
  lblPull.position.set(-1.05, 0.62, 0.8);
  lblSec.position.set(0.0, 0.1, 1.1);
  g.add(lblPush, lblPull, lblSec);
  // 화살표: 단면 위쪽(붉은색 — 위에서 아래로 돌을 따라 눌림) · 아래 둘레(푸른색 — 두 쪽으로 당겨짐)
  const pushA: Arrow3[] = [];
  const pullA: Arrow3[] = [];
  const onPlane = (phi: number, r: number, y: number, off: number): THREE.Vector3 => v3(r * Math.sin(phi) + Math.cos(phi) * off, y, r * Math.cos(phi) - Math.sin(phi) * off);
  for (const [phi, dir] of [
    [PHI0, -1],
    [2 * Math.PI - PHI0, 1]
  ] as const) {
    const mid = (th: number): number => RO - thickAt(th, 0) / 2;
    const ths = [0.38, 0.62, 0.86];
    for (let i = 0; i < ths.length - 1; i++) {
      const a = new Arrow3(M.push, 0.014);
      const t0 = ths[i]!;
      const t1 = ths[i + 1]!;
      a.set(onPlane(phi, mid(t0) * Math.sin(t0), DRUM + mid(t0) * Math.cos(t0), dir * 0.03), onPlane(phi, mid(t1) * Math.sin(t1), DRUM + mid(t1) * Math.cos(t1), dir * 0.03));
      pushA.push(a);
    }
    // 아래 둘레: 단면에서 양쪽(둘레 방향)으로 벌어지는 푸른 화살표 한 쌍
    const th = 1.3;
    const rr = (RO - thickAt(th, 0) / 2) * Math.sin(th);
    const yy = DRUM + (RO - thickAt(th, 0) / 2) * Math.cos(th);
    for (const sg of [-1, 1]) {
      const a = new Arrow3(M.pull, 0.014);
      a.set(onPlane(phi, rr, yy, dir * 0.03), onPlane(phi, rr, yy, dir * 0.03 + sg * 0.3));
      pullA.push(a);
    }
  }
  for (const a of [...pushA, ...pullA]) domeG.add(a.group);
  light(c, W(0, 3.8, 1.8), W(0, 0.6, 0), { intensity: 190, angle: 0.52 });

  // ── 상태 ──
  const lab = new Lab();
  let active = false;
  let open = false;
  let beltOn = true;
  const wOn = [false, false, false]; // 가벼운 돌 · 오목한 칸 · 꼭대기 구멍
  let held = [false, false];
  let spread = 0;
  let spreadTo = 0;
  let ok = true;
  let demo = -1;
  let demoStep = 0;
  let thickSeg: { set(i: number): void } | null = null;
  const btns: Record<string, HTMLButtonElement | null> = {};
  let barW: { set(k: number, t?: string): void } | null = null;
  let barT: { set(k: number, t?: string): void } | null = null;
  let barH: { set(k: number, t?: string): void } | null = null;
  let barWhy: HTMLElement | null = null;
  let stepsEl: HTMLElement | null = null;

  const weight = (): number => 100 - wOn.reduce((a, on, i) => a + (on ? W_OFF[i]! : 0), 0);
  const paint = (): void => {
    paintToggle(btns.section ?? null, open, D.exp.sectionOff, D.exp.section);
    paintToggle(btns.belt ?? null, beltOn, D.exp.beltOff, D.exp.belt);
    paintToggle(btns.light ?? null, wOn[0]!, `${D.exp.light} ✓`, D.exp.light);
    paintToggle(btns.coffer ?? null, wOn[1]!, `${D.exp.coffer} ✓`, D.exp.coffer);
    paintToggle(btns.oculus ?? null, wOn[2]!, `${D.exp.oculus} ✓`, D.exp.oculus);
    coffer.visible = !active || wOn[1]!;
    oCap.visible = active && !wOn[2]!;
    belt.visible = beltOn;
    beltD.visible = beltOn && !(active && open);
    door.visible = !(active && open);
    tint.visible = active && open;
    lblPush.visible = lblPull.visible = lblSec.visible = active && open;
    for (const a of [...pushA, ...pullA]) a.visible = active && open;
    cracks.visible = active && !ok;
    if (barWhy) barWhy.textContent = lab.easy ? D.exp.barWhy : '';
    if (stepsEl) stepsEl.textContent = fill(D.exp.steps, { 수: held.filter(Boolean).length });
  };
  const evalNow = (announce: boolean): void => {
    const Wt = weight();
    const T = 0.9 * Wt;
    const H = RES[mode]! + (beltOn ? BELT : 0);
    ok = H >= T;
    spreadTo = ok ? 0 : clamp01(0.45 + (0.55 * (T - H)) / T);
    if (ok) {
      if (beltOn) held[0] = true;
      else if (mode === 1) held[1] = true;
    }
    barW?.set(Wt / 100);
    barT?.set(T / 100);
    barH?.set(H / 125);
    paint();
    if (!announce || !lab.res) return;
    if (ok) {
      if (held.every(Boolean)) lab.res.set('ok', D.exp.success);
      else lab.res.set('info', beltOn ? D.exp.successBelt : D.exp.successThick);
      return;
    }
    const msg = !beltOn && mode === 1 ? D.exp.failHeavy : D.exp.failBelt;
    if (lab.easy) lab.res.set('bad', msg);
    else {
      lab.res.set('bad', msg.split('. ')[0]! + '.');
      lab.askOnce(!beltOn && mode === 1 ? 'heavy' : 'belt', D.exp.askBelt, msg);
    }
  };
  const setMode = (i: number): void => {
    mode = i;
    thickSeg?.set(i);
    rebuild();
  };
  const reset = (): void => {
    demo = -1;
    open = true;
    beltOn = false;
    wOn[0] = wOn[1] = wOn[2] = false;
    held = [false, false];
    mode = 0;
    thickSeg?.set(0);
    lightStone = false;
    spread = spreadTo = 0;
    rebuild();
    lab.res?.set('', '');
    lab.clearAsk();
    evalNow(false);
  };

  const exp = new Exp({
    title: D.title,
    line: D.line,
    desc: D.desc,
    view: slotView(s, top, 3.1, 2.0),
    orbit: [1.4, 6],
    build: (_x: ExperienceCtx, p) => {
      active = true;
      lab.top(p, D.exp, () => {
        held = [false, false];
        evalNow(false);
        lab.res?.set('', '');
      });
      p.body.appendChild(forceLegend(true));
      p.text(D.exp.pushNote, 'mk-exp-note');
      btns.section = btn(D.exp.section, 'section', () => {
        open = !open;
        paint();
      });
      addRow(p, btns.section);
      p.body.appendChild(el('div', 'ar-sec', D.exp.thick));
      thickSeg = p.choices(D.exp.thicks, (i) => {
        demo = -1;
        setMode(i);
        evalNow(true);
      }, 0);
      btns.belt = btn(D.exp.belt, 'belt', () => {
        demo = -1;
        beltOn = !beltOn;
        evalNow(true);
      }, true);
      addRow(p, btns.belt);
      const keys = ['light', 'coffer', 'oculus'] as const;
      const row = el('div', 'ar-row');
      keys.forEach((k, i) => {
        btns[k] = btn(D.exp[k], k, () => {
          demo = -1;
          wOn[i] = !wOn[i];
          if (i === 0) {
            lightStone = wOn[0]!;
            rebuild();
          }
          evalNow(true);
        });
        row.appendChild(btns[k]!);
      });
      p.body.appendChild(row);
      barW = p.meter(D.exp.bar);
      barT = p.meter(D.exp.barSpread);
      barH = p.meter(D.exp.barHold);
      barWhy = el('p', 'mk-exp-note');
      p.body.appendChild(barWhy);
      stepsEl = el('p', 'ar-count');
      p.body.appendChild(stepsEl);
      lab.bottom(
        p,
        () => {
          reset();
          demoStep = 0;
          demo = 0;
        },
        reset
      );
      reset();
    },
    after: (_x, p) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      infoInto(p, STATIONS[D.id], C_COLOR);
    },
    exit: () => {
      active = false;
      demo = -1;
      lab.exit();
      thickSeg = null;
      for (const k of Object.keys(btns)) btns[k] = null;
      barW = barT = barH = null;
      barWhy = stepsEl = null;
      open = false;
      beltOn = true;
      wOn[0] = wOn[1] = wOn[2] = true;
      mode = 1;
      lightStone = true;
      held = [false, false];
      spread = spreadTo = 0;
      ok = true;
      domeG.scale.set(1, 1, 1);
      rebuild();
      paint();
    }
  });
  // 가만히 둘 때: 판테온처럼 아래 두껍고 위 얇은 돔, 가벼운 돌 · 오목한 칸 · 꼭대기 구멍, 띠(아래 둘레)
  mode = 1;
  lightStone = true;
  rebuild();
  wOn[0] = wOn[1] = wOn[2] = true;
  paint();

  c.kit.station({ id: D.id, title: D.title, pos: [x + fx * 1.0, z + fz * 1.0], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.7, verb: STATIONS[D.id].verb, experience: exp, desc: D.desc });
  tags.add(D.title, W(0, -0.24, 1.12), { yaw: s.yaw, color: C_COLOR });
  tags.add(D.part, W(0, -0.4, 1.12), { yaw: s.yaw, color: C_COLOR });

  return {
    update(dt) {
      if (demo >= 0) {
        demo += dt;
        // 띠 없이 · 얇은 벽(벌어짐) → 띠 켜기(섬) → 띠 끄고 아래 두껍게 + 무게 줄이기(섬)
        const steps: [number, () => void][] = [
          [0.3, () => (beltOn = false)],
          [2.6, () => (beltOn = true)],
          [5.2, () => (beltOn = false)],
          [5.4, () => setMode(1)],
          [6.2, () => (wOn[0] = true)],
          [6.4, () => {
            wOn[1] = true;
            wOn[2] = true;
          }]
        ];
        steps.forEach((st, i) => {
          if (demo >= st[0] && demoStep < i + 1) {
            demoStep = i + 1;
            st[1]();
            if (wOn[0]) {
              lightStone = true;
              rebuild();
            }
            evalNow(true);
          }
        });
        if (demo > 10) {
          demo = -1;
          demoStep = 0;
        }
      }
      if (!active && spread === 0) return;
      spread = ease(spread, spreadTo, dt, 4);
      domeG.scale.set(1 + 0.06 * spread, 1 - 0.05 * spread, 1 + 0.06 * spread);
    },
    dispose() {
      exp.exit();
      disposeTree(g);
    }
  };
}
