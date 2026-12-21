// chip-sand-wafer 모래에서 웨이퍼까지: 모래 더미 → 거른 규소 덩이 → 끌어올리는 장치(도가니·녹인 규소·씨앗 결정·자라는 둥근 기둥)
// → 썰기 대(기둥이 눕고 얇은 판이 떨어져 나옴) → 닦은 웨이퍼. 북쪽 벽에 흐름 벽화(코드로 그림).
// 둥근 기둥과 웨이퍼는 지름 약 0.3 m 로 실물 크기 느낌만 준다(화면에 숫자는 쓰지 않는다).

import * as THREE from 'three';
import { type Ctx, type TagBag, boxPlinth, roundPlinth, light, rng, smooth, ease, canvasTex, EARLY_COLOR, CHIP_COLOR } from '../common';
import { TEXT } from '../data';
import { ROOM_D, ROOM_H } from '../zone';
import { Exp, addStation } from '../exp';
import { emissive } from '../../../../musk/kit/mats';
import { FONT, css } from '../../../../musk/kit/text';
import type { Part } from './index';

const S = TEXT.early.sandWafer;
const Z = -10.6;
const XS = { sand: -25.6, chunk: -24.1, puller: -21.9, saw: -19.1 };
const R = 0.15; // 기둥 반지름
const LMAX = 1.5; // 다 자란 기둥 길이
const NW = 14; // 썰어 낸 판 수(모형)

export function buildSand(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  // ── 모래 ──
  boxPlinth(c, XS.sand, Z, 0.55, 0.55, 0.7, true, M.glowEarly);
  const sand = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.42, 28, 3), M.sand);
  sand.position.set(XS.sand, 0.7 + 0.21, Z);
  c.statics.add(sand);
  tags.add(S.tags.sand, [XS.sand, 1.55, Z + 0.6], { color: EARLY_COLOR });
  // ── 거른 규소 덩이 ──
  boxPlinth(c, XS.chunk, Z, 0.55, 0.55, 0.7, true, M.glowEarly);
  const rr = rng(7);
  for (let i = 0; i < 16; i++) {
    const s = 0.07 + rr() * 0.06;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), M.siliconDark);
    m.position.set(XS.chunk + (rr() - 0.5) * 0.6, 0.7 + s * 0.7 + (i > 9 ? 0.08 : 0), Z + (rr() - 0.5) * 0.6);
    m.rotation.set(rr() * 3, rr() * 3, rr() * 3);
    c.statics.add(m);
  }
  tags.add(S.tags.chunk, [XS.chunk, 1.4, Z + 0.6], { color: EARLY_COLOR });

  // ── 끌어올리는 장치 ──
  const px = XS.puller;
  roundPlinth(c, px, Z, 0.95, 0.5, true, M.glowEarly);
  const furnaceMat = c.P.get('cp:furnace', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8d96a2 : 0x59626e, metalness: 0.75, roughness: 0.35 }));
  // 아래 화로(앞을 잘라 속이 보이게 — 270° 만)
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.8, 40, 1, true, Math.PI * 0.25, Math.PI * 1.5), furnaceMat);
  shell.material.side = THREE.DoubleSide;
  shell.position.set(px, 0.5 + 0.4, Z);
  c.statics.add(shell);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.03, 8, 48, Math.PI * 1.5), M.frame);
  rim.rotation.set(Math.PI / 2, 0, Math.PI * 0.25 + Math.PI / 2);
  rim.position.set(px, 1.3, Z);
  c.statics.add(rim);
  // 도가니(석영) + 녹인 규소
  const crucible = new THREE.Mesh(
    new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.38, 0), new THREE.Vector2(0.42, 0.05), new THREE.Vector2(0.42, 0.32), new THREE.Vector2(0.4, 0.32), new THREE.Vector2(0.4, 0.05), new THREE.Vector2(0, 0.03)], 40),
    c.P.get('cp:quartz', () => new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.2, metalness: 0.05 }))
  );
  crucible.position.set(px, 0.62, Z);
  c.statics.add(crucible);
  const melt = new THREE.Mesh(new THREE.CylinderGeometry(0.395, 0.395, 0.2, 40), emissive(0xffb36b, c.bright ? 1.4 : 2.2));
  melt.position.set(px, 0.62 + 0.13, Z);
  c.statics.add(melt);
  const meltY = 0.62 + 0.23;
  tags.add(S.tags.melt, [px + 0.95, 0.95, Z + 0.55], { color: EARLY_COLOR });
  // 위 기둥(끌어올리는 축을 단 틀): 기둥 둘 + 위 상자
  for (const dx of [-0.62, 0.62]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), M.frame);
    post.position.set(px + dx, 1.3 + 1.3, Z - 0.3);
    c.statics.add(post);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 0.6), furnaceMat);
  head.position.set(px, 3.9 + 0.2, Z - 0.15);
  c.statics.add(head);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), M.metal);
  k.root.add(shaft);
  // 자라는 기둥: 씨앗 + 어깨(원뿔) + 몸통 — 위쪽 끝이 원점, 아래로 자란다
  const ingot = new THREE.Group();
  const seed = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), M.silicon);
  seed.position.y = 0.06;
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.014, R, 0.12, 40, 1), M.silicon);
  shoulder.position.y = -0.06;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1, 40, 1), M.silicon);
  body.position.y = -0.12 - 0.5;
  ingot.add(seed, shoulder, body);
  k.root.add(ingot);
  tags.add(S.tags.seed, [px - 1.05, 2.5, Z + 0.4], { color: EARLY_COLOR });

  // ── 썰기 대와 웨이퍼 ──
  const sx = XS.saw;
  boxPlinth(c, sx, Z, 0.95, 0.5, 0.95, true, M.glowEarly);
  const cradle = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.34), M.frame);
  cradle.position.set(sx, 0.98, Z);
  c.statics.add(cradle);
  const wafMat = new THREE.MeshStandardMaterial({ color: 0x7c8494, metalness: 0.4, roughness: 0.7 });
  const wafers = new THREE.InstancedMesh(new THREE.CylinderGeometry(R, R, 0.008, 48), wafMat, NW);
  wafers.count = 0;
  k.root.add(wafers);
  tags.add(S.tags.wafer, [sx + 0.2, 1.75, Z + 0.55], { color: EARLY_COLOR });
  tags.add(S.tags.ingot, [sx - 0.2, 1.42, Z + 0.55], { color: EARLY_COLOR });

  // 북쪽 벽 흐름 벽화(코드 그림)
  const mural = canvasTex(2048, 560, (g) => {
    g.fillStyle = '#10141c';
    g.fillRect(0, 0, 2048, 560);
    g.fillStyle = css(EARLY_COLOR);
    g.fillRect(0, 0, 2048, 10);
    g.font = `900 54px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = '#ffffff';
    g.fillText(S.tags.mural, 50, 34);
    const items = S.steps;
    const w = 2048 / items.length;
    items.forEach((t, i) => {
      const cx = w * i + w / 2;
      const cy = 300;
      g.save();
      g.translate(cx, cy);
      if (i === 0) {
        g.fillStyle = '#d8c08e';
        g.beginPath();
        g.moveTo(-110, 70);
        g.quadraticCurveTo(0, -110, 110, 70);
        g.closePath();
        g.fill();
      } else if (i === 1) {
        g.fillStyle = '#59616d';
        for (let j = 0; j < 7; j++) {
          g.beginPath();
          const a = j * 0.9;
          g.arc(Math.cos(a) * 55, Math.sin(a) * 30 + 20, 34, 0, Math.PI * 2);
          g.fill();
        }
      } else if (i === 2) {
        g.fillStyle = '#e9eef2';
        g.fillRect(-100, 0, 200, 80);
        g.fillStyle = '#ffb36b';
        g.fillRect(-90, 10, 180, 50);
        g.fillStyle = '#9aa3b0';
        g.fillRect(-4, -110, 8, 120);
      } else if (i === 3) {
        const gr = g.createLinearGradient(-50, 0, 50, 0);
        gr.addColorStop(0, '#5d6572');
        gr.addColorStop(0.5, '#c9cfd8');
        gr.addColorStop(1, '#5d6572');
        g.fillStyle = gr;
        g.fillRect(-45, -100, 90, 180);
        g.beginPath();
        g.moveTo(-45, -100);
        g.lineTo(0, -130);
        g.lineTo(45, -100);
        g.fill();
      } else if (i === 4) {
        g.fillStyle = '#7c8494';
        for (let j = 0; j < 5; j++) {
          g.beginPath();
          g.ellipse(-60 + j * 30, 0, 22, 90, 0, 0, Math.PI * 2);
          g.fill();
        }
      } else {
        const gr = g.createRadialGradient(-30, -30, 10, 0, 0, 100);
        gr.addColorStop(0, '#ffffff');
        gr.addColorStop(0.4, '#aab4c4');
        gr.addColorStop(1, '#5b6577');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, 95, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      g.fillStyle = '#e8ecf2';
      g.font = `800 36px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(t, cx, 440);
      if (i < items.length - 1) {
        g.fillStyle = css(CHIP_COLOR);
        g.beginPath();
        g.moveTo(cx + w / 2 + 18, cy);
        g.lineTo(cx + w / 2 - 14, cy - 22);
        g.lineTo(cx + w / 2 - 14, cy + 22);
        g.fill();
      }
    });
  });
  const mw = 8.6;
  const mm = new THREE.Mesh(new THREE.PlaneGeometry(mw, (mw * 560) / 2048), new THREE.MeshStandardMaterial({ map: mural, emissive: 0xffffff, emissiveMap: mural, emissiveIntensity: 0.8, roughness: 0.6 }));
  mm.position.set(-22.3, 3.0, -ROOM_D / 2 + 0.07);
  k.root.add(mm);

  // ── 규소 결정(원자가 가지런히 줄 선 모습): 다이아몬드 꼴 단위 2×2×2, 아주 크게 키운 모형 ──
  {
    const LX = -18.3;
    const LZ = -5.4;
    const A = 0.9;
    const base = 0.6;
    roundPlinth(c, LX, LZ, 1.45, base, true, M.glowEarly);
    const basis = [
      [0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0],
      [0.25, 0.25, 0.25], [0.25, 0.75, 0.75], [0.75, 0.25, 0.75], [0.75, 0.75, 0.25]
    ];
    const pts: THREE.Vector3[] = [];
    const key = new Set<string>();
    for (let i = 0; i <= 2; i++)
      for (let j = 0; j <= 2; j++)
        for (let l = 0; l <= 2; l++)
          for (const b of basis) {
            const p = [i + b[0]!, j + b[1]!, l + b[2]!];
            if (p.some((v) => v > 2.001)) continue;
            const kk = p.map((v) => v.toFixed(2)).join(',');
            if (key.has(kk)) continue;
            key.add(kk);
            pts.push(new THREE.Vector3((p[0]! - 1) * A, p[1]! * A, (p[2]! - 1) * A));
          }
    const atoms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 14, 10), M.silicon, pts.length);
    const mm = new THREE.Matrix4();
    pts.forEach((p, i) => {
      mm.makeTranslation(LX + p.x, base + 0.15 + p.y, LZ + p.z);
      atoms.setMatrixAt(i, mm);
    });
    const bl = (A * Math.sqrt(3)) / 4;
    const bonds: [THREE.Vector3, THREE.Vector3][] = [];
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) if (Math.abs(pts[i]!.distanceTo(pts[j]!) - bl) < 0.01) bonds.push([pts[i]!, pts[j]!]);
    const bondM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), M.glowEarly, bonds.length);
    const up = new THREE.Vector3(0, 1, 0);
    const qq = new THREE.Quaternion();
    bonds.forEach(([a, b], i) => {
      const d = b.clone().sub(a);
      qq.setFromUnitVectors(up, d.clone().normalize());
      mm.compose(new THREE.Vector3(LX + (a.x + b.x) / 2, base + 0.15 + (a.y + b.y) / 2, LZ + (a.z + b.z) / 2), qq, new THREE.Vector3(1, d.length(), 1));
      bondM.setMatrixAt(i, mm);
    });
    k.root.add(atoms, bondM);
    tags.add(S.tags.lattice, [LX, base + 2 * A + 0.55, LZ + 0.3], { color: EARLY_COLOR });
    tags.add(S.tags.latticeNote, [LX, base + 2 * A + 0.33, LZ + 0.3], { color: EARLY_COLOR });
    light(c, [LX + 1.5, ROOM_H - 0.4, LZ + 2.5], [LX, 1.4, LZ], { intensity: 170, angle: 0.4, lens: 'warm', color: 0xffe2c0 });
  }

  light(c, [px + 1.6, ROOM_H - 0.4, Z + 3], [px, 1.6, Z], { intensity: 240, angle: 0.45, lens: 'warm', color: 0xffe2c0, shadow: true });
  light(c, [XS.sand + 0.6, ROOM_H - 0.4, Z + 3], [XS.chunk - 0.6, 0.9, Z], { intensity: 160, angle: 0.4, lens: 'warm', color: 0xffe2c0 });
  light(c, [sx, ROOM_H - 0.4, Z + 3], [sx, 1.0, Z], { intensity: 160, angle: 0.36, lens: 'warm', color: 0xffe2c0 });

  // ── 상태: 0 담금 · 1 자라는 중 · 2 다 자람 · 3 썰기(눕힘·판) · 4 닦음 ──
  let state = 0;
  let L = 0.05; // 기둥 길이
  let lay = 0; // 0 매달림 → 1 썰기 대에 누움
  let sliced = 0; // 떨어져 나온 판 수(연속)
  let shine = 0;
  let spin = 0;
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const hangTop = (): number => meltY + L + 0.12;
  let status: HTMLElement | null = null;
  let btns: HTMLButtonElement[] = [];
  const setStatus = (): void => {
    if (status) status.textContent = S.status[Math.min(state, 4)]!;
    if (btns.length) {
      btns[0]!.disabled = state !== 0;
      btns[1]!.disabled = state !== 2;
      btns[2]!.disabled = state !== 3 || sliced < NW - 0.5;
    }
  };
  const reset = (): void => {
    state = 0;
    L = 0.05;
    lay = 0;
    sliced = 0;
    shine = 0;
    setStatus();
  };
  const place = (dt: number): void => {
    spin += dt * (state === 1 ? 1.4 : 0.25);
    // 매달린 자리(장치 위) ↔ 누운 자리(썰기 대 위) 사이를 lay 로 잇는다
    const kk = smooth(0, 1, lay);
    const hx = px;
    const hy = hangTop();
    const lx = sx - 0.75; // 누운 기둥의 씨앗 쪽 끝
    const ly = 0.98 + 0.03 + R;
    pos.set(hx + (lx - hx) * kk, hy + (ly - hy) * kk + Math.sin(kk * Math.PI) * 0.8, Z);
    ingot.position.copy(pos);
    ingot.rotation.set(0, kk > 0.01 ? 0 : spin, (kk * -Math.PI) / 2);
    const bodyL = Math.max(0.001, L - (sliced / NW) * L * 0.55);
    body.scale.y = bodyL;
    body.position.y = -0.12 - bodyL / 2;
    // 축: 위 상자에서 기둥 끝까지(눕힐 때는 숨김)
    shaft.visible = kk < 0.02;
    const top = 3.9;
    shaft.scale.y = Math.max(0.01, top - hy);
    shaft.position.set(px, (top + hy) / 2, Z);
    // 판: 썰기 대 위에 기둥 끝에서 떨어져 나와 오른쪽으로 줄 선다
    const n = Math.min(NW, Math.ceil(sliced));
    wafers.count = n;
    for (let i = 0; i < n; i++) {
      const f = Math.min(1, sliced - i);
      const endX = lx + 0.24 + bodyL;
      const tx = sx + 0.15 + i * 0.05;
      const x = endX + (tx - endX) * f;
      q.setFromEuler(new THREE.Euler(0, 0, Math.PI / 2 + (f >= 1 ? 0 : 0)));
      mtx.compose(pos.set(x, ly, Z), q, one);
      wafers.setMatrixAt(i, mtx);
    }
    wafers.instanceMatrix.needsUpdate = true;
    wafMat.roughness = 0.7 - shine * 0.66;
    wafMat.metalness = 0.4 + shine * 0.55;
    wafMat.color.setRGB(0.49 + shine * 0.12, 0.52 + shine * 0.13, 0.58 + shine * 0.14);
  };
  // 걸어 다닐 때는 다 자란 기둥이 매달려 있다
  state = 2;
  L = LMAX;
  place(0);

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    note: S.note,
    view: { pos: [-20.3, 2.7, -4.4], target: [-20.6, 1.3, Z] },
    build(_x, p) {
      reset();
      status = p.text(S.status[0]!);
      btns = [
        p.button(S.pull, () => {
          if (state === 0) state = 1;
          setStatus();
        }, true),
        p.button(S.slice, () => {
          if (state === 2) state = 3;
          setStatus();
        }),
        p.button(S.polish, () => {
          if (state === 3) state = 4;
          setStatus();
        })
      ];
      p.button(S.reset, reset);
      setStatus();
    },
    update(dt) {
      if (state === 1) {
        L = Math.min(LMAX, L + dt * 0.45);
        if (L >= LMAX) {
          state = 2;
          setStatus();
        }
      } else if (state === 3) {
        lay = Math.min(1, lay + dt * 0.7);
        if (lay >= 1) sliced = Math.min(NW, sliced + dt * 6);
        if (sliced >= NW && btns[2]?.disabled) setStatus();
      } else if (state === 4) shine = ease(shine, 1, dt, 2.5);
      place(dt);
    },
    exit() {
      status = null;
      btns = [];
      state = 2;
      L = LMAX;
      lay = 0;
      sliced = 0;
      shine = 0;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [-21.6, Z + 1.6], exp, reach: 3.0, bubbleY: 2.6 });
  return {
    stations: 1,
    update(dt) {
      if (!status) place(dt);
    }
  };
}
