// screen-color-dots 「컬러 텔레비전의 세 가지 점」: 크게 키운 형광면(빨강·초록·파랑 점이 세 개씩 한 묶음), 그 뒤 0.3 m 에 구멍 뚫린 금속판(섀도 마스크),
// 3 m 뒤에 전자총 셋. 세 빔은 묶음마다 하나인 구멍에서 엇갈려 지나 자기 색 점에만 닿는다(구멍·점·총의 자리는 이 기하에 맞춰 계산).
// 체험: 전자총을 하나씩 켜고 끄기(눈에 보이는 색), 「금속판 빼기」 — 빔이 엉뚱한 색 점에도 닿아 색이 번진다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { glowSprite } from '../../../../musk/kit/fx';
import { type Ctx, type TagItem, boxPlinth, canvasTex, clamp01, light, RGB_R, RGB_G, RGB_B } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, focusEarly, head, tail } from './ui';

const PX = -19.5;
const PY = 1.6;
const PZ = 8.6;
const PLAT = { x: PX, z: 10.3, hw: 1.7, hd: 2.4, h: 0.12 };
export const DOTS_STATION: [number, number] = [PX, 5.6];
const NX = 13;
const NY = 9;
const P = 0.16;
const Q = 0.165;
const DR = 0.034;
const HOLE = 0.026;
const ZM = 0.3; // 금속판은 형광면에서 총 쪽으로 0.3 m
const ZG = 3.2; // 총은 3.2 m
const KOFF = [-0.047, 0.047, 0] as const;
const KOFY = [-0.026, -0.026, 0.05] as const;
const COL = [RGB_R, RGB_G, RGB_B];
/** 총 자리(구멍 가운데에서 엇갈려 자기 점으로 가는 선 위): 착지 = H + (H − G)·ZM/(ZG − ZM) */
const GUN_OFF: [number, number][] = KOFF.map((dx, k) => {
  const s = (ZG - ZM) / ZM;
  return [-dx * s, -KOFY[k]! * s] as [number, number];
});

export function buildColorDots(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.colorDots;
  boxPlinth(c, PLAT.x, PLAT.z, PLAT.hw, PLAT.hd, PLAT.h, true);
  const PL = PLAT.h;
  const W = (lx: number): number => PX - lx; // 지역 x(보는 사람 기준 오른쪽 +) → 월드 x

  // 판틀·다리
  const fw = NX * P + 0.34;
  const fh = NY * Q + 0.3;
  const barM = c.M.frame;
  for (const [w, h, ox, oy] of [
    [fw, 0.1, 0, fh / 2],
    [fw, 0.1, 0, -fh / 2],
    [0.1, fh, fw / 2, 0],
    [0.1, fh, -fw / 2, 0]
  ] as const) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), barM);
    b.position.set(PX - ox, PY + oy, PZ - 0.02);
    c.statics.add(b);
  }
  const rim = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.1, 0.03, 0.12), c.M.glow);
  rim.position.set(PX, PY + fh / 2 + 0.065, PZ - 0.02);
  c.statics.add(rim);
  for (const dx of [-fw / 2 + 0.2, fw / 2 - 0.2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, PY - fh / 2 - PL, 0.09), barM);
    leg.position.set(PX + dx, PL + (PY - fh / 2 - PL) / 2, PZ + 0.12);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.9), barM);
    foot.position.set(PX + dx, PL + 0.025, PZ + 0.3);
    c.statics.add(leg, foot);
  }
  // 뒤쪽 틀: 금속판 가장자리 틀(움직이는 판은 따로)
  // 형광면 바탕(어두운 유리 — 보는 쪽에서 점이 보인다)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(NX * P + 0.16, NY * Q + 0.14), new THREE.MeshStandardMaterial({ color: 0x0c1014, roughness: 0.6, transparent: true, opacity: 0.55, depthWrite: false }));
  back.rotation.y = Math.PI;
  back.position.set(PX, PY, PZ + 0.006);
  back.renderOrder = 3;
  c.kit.root.add(back);

  // 점(묶음 NX × NY, 점 셋씩) — 한 메시
  const dotGeo = new THREE.CircleGeometry(DR, 12);
  dotGeo.rotateY(Math.PI);
  const dots = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), NX * NY * 3);
  dots.frustumCulled = false;
  const m4 = new THREE.Matrix4();
  const triad: { cx: number; cy: number }[] = [];
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const cx = (i - (NX - 1) / 2) * P + (j % 2 ? P / 2 : 0) - P / 4;
      const cy = ((NY - 1) / 2 - j) * Q;
      triad.push({ cx, cy });
      for (let k = 0; k < 3; k++) {
        dots.setMatrixAt((j * NX + i) * 3 + k, m4.makeTranslation(W(cx + KOFF[k]!), PY + cy + KOFY[k]!, PZ));
        dots.setColorAt((j * NX + i) * 3 + k, new THREE.Color(0x222222));
      }
    }
  }
  c.kit.root.add(dots);
  // 구멍 뚫린 금속판(구멍은 묶음마다 하나 — 모양 그림, 움직이는 판)
  const MW = NX * P + 0.12;
  const MH = NY * Q + 0.1;
  const mtex = canvasTex(1024, Math.round((1024 * MH) / MW), (g) => {
    const w = 1024;
    const h = Math.round((1024 * MH) / MW);
    g.fillStyle = '#4b535d';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a414a';
    for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 1);
    g.globalCompositeOperation = 'destination-out';
    for (const t of triad) {
      g.beginPath();
      g.arc((t.cx + MW / 2) * (w / MW), (MH / 2 - t.cy) * (h / MH), HOLE * (w / MW), 0, Math.PI * 2);
      g.fill();
    }
  });
  mtex.colorSpace = THREE.SRGBColorSpace;
  const maskMat = new THREE.MeshStandardMaterial({ map: mtex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.42 });
  const maskZ = PZ + ZM;
  const mask = new THREE.Group();
  mask.position.set(PX, PY, maskZ);
  const maskPlane = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), maskMat);
  maskPlane.rotation.y = Math.PI;
  mask.add(maskPlane);
  for (const [bw, bh, bx, by] of [
    [MW + 0.08, 0.05, 0, MH / 2 + 0.01],
    [MW + 0.08, 0.05, 0, -MH / 2 - 0.01],
    [0.05, MH, MW / 2 + 0.01, 0],
    [0.05, MH, -MW / 2 - 0.01, 0]
  ] as const) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.04), c.M.caseGrey);
    bar.position.set(bx, by, 0.012);
    mask.add(bar);
  }
  c.kit.root.add(mask);
  // 전자총 셋(빨강·초록·파랑 둥근 통) — 켜지면 빛난다
  const gunMats = COL.map((col) => new THREE.MeshStandardMaterial({ color: 0x20252b, emissive: col, emissiveIntensity: 0, metalness: 0.5, roughness: 0.4 }));
  const gunPos: THREE.Vector3[] = GUN_OFF.map(([gx, gy]) => new THREE.Vector3(W(gx), PY + gy, PZ + ZG));
  gunPos.forEach((p, k) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 18), c.M.caseGrey);
    body.rotation.x = Math.PI / 2;
    body.position.set(p.x, p.y, p.z + 0.3);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.16, 18), gunMats[k]!);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(p.x, p.y, p.z + 0.02);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, Math.max(0.1, p.y - PL - 0.1), 0.1), barM);
    post.position.set(p.x, PL + (p.y - PL - 0.1) / 2, p.z + 0.35);
    c.statics.add(body, post);
    c.kit.root.add(ring);
  });
  // 빔: 총 → 가운데 묶음의 구멍(엇갈림) → 자기 점
  const cIdx = Math.floor(NY / 2) * NX + Math.floor(NX / 2);
  const ctr = triad[cIdx]!;
  const hole = new THREE.Vector3(W(ctr.cx), PY + ctr.cy, maskZ);
  const dest = [0, 1, 2].map((k) => new THREE.Vector3(W(ctr.cx + KOFF[k]!), PY + ctr.cy + KOFY[k]!, PZ + 0.02));
  const bGeo = new THREE.CylinderGeometry(0.011, 0.011, 1, 6, 1, true);
  const bMats = COL.map((col) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, blending: c.bright ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false }));
  const bm: THREE.Mesh[][] = [0, 1, 2].map((k) => {
    const a = new THREE.Mesh(bGeo, bMats[k]!);
    const b = new THREE.Mesh(bGeo, bMats[k]!);
    a.renderOrder = b.renderOrder = 6;
    c.kit.root.add(a, b);
    return [a, b];
  });
  const place = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void => {
    const d = b.clone().sub(a);
    const len = Math.max(1e-4, d.length());
    m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  const smear = COL.map((col, k) => {
    const s = glowSprite(col, 0.5, 0.6);
    s.position.copy(dest[k]!);
    s.position.z -= 0.02;
    c.kit.root.add(s);
    s.visible = false;
    return s;
  });
  // 보조 이름표
  tags.push(
    { text: T.tagDots, pos: [PX, PY + fh / 2 + 0.34, PZ - 0.04], yaw: Math.PI },
    { text: T.tagGuns, pos: [PX, PY + 1.05, PZ + ZG], yaw: Math.PI },
    { text: T.tagMask, pos: [PX - MW / 2 - 0.9, PY + 0.2, maskZ - 0.05], yaw: Math.PI, color: 0xc9d3e2 },
    { text: T.tagTriad, pos: [W(ctr.cx) + 0.5, PY + ctr.cy - 0.25, PZ - 0.04], yaw: Math.PI },
    { text: T.tagScale, pos: [PX, PL + 0.02, PZ - 0.3], pitch: 0.55, yaw: Math.PI, color: 0x8a9aa0 }
  );
  light(c, [PX + 0.6, 5.9, PZ - 3.2], [PX, 1.4, PZ + 0.5], { intensity: 200, angle: 0.5, lens: 'warm', color: 0xffe9cf });
  light(c, [PX - 0.6, 5.9, PZ + 2.2], [PX, 1.2, PZ + 2.8], { intensity: 110, angle: 0.5, lens: 'warm', color: 0xffe2bd });

  // ───────── 상태 ─────────
  const on = [true, true, false];
  let maskOn = true;
  let maskK = 1; // 1 = 제자리, 0 = 빼냄
  let card: { el: HTMLElement; set(big: string, title: string, note?: string): void } | null = null;
  let gunBtns: HTMLButtonElement[] = [];
  let maskBtn: HTMLButtonElement | null = null;
  const col = new THREE.Color();
  const apply = (): void => {
    const bright = [0, 1, 2].map((k) => {
      let b = 0.07;
      for (let j = 0; j < 3; j++) if (on[j]) b += maskOn ? (j === k ? 0.93 : 0) : j === k ? 0.93 : 0.5;
      return clamp01(b);
    });
    const base = [new THREE.Color(RGB_R), new THREE.Color(RGB_G), new THREE.Color(RGB_B)];
    for (let t = 0; t < NX * NY; t++) for (let k = 0; k < 3; k++) dots.setColorAt(t * 3 + k, col.copy(base[k]!).multiplyScalar(bright[k]!));
    dots.instanceColor!.needsUpdate = true;
    gunMats.forEach((m, k) => (m.emissiveIntensity = on[k] ? 2.4 : 0));
    bMats.forEach((m, k) => (m.opacity = on[k] ? 0.95 : 0));
    gunBtns.forEach((b, k) => (b.textContent = `${[T.gunR, T.gunG, T.gunB][k]} ${on[k] ? T.on : T.off}`));
    if (maskBtn) maskBtn.textContent = maskOn ? T.maskOut : T.maskIn;
    if (card) {
      const key = `${on[0] ? 'r' : ''}${on[1] ? 'g' : ''}${on[2] ? 'b' : ''}`;
      const hex = `#${col.setRGB(bright[0]!, bright[1]!, bright[2]!, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace)}`;
      const name = key ? T.mixNames[key]! : T.mixNone;
      if (maskOn) card.set('■', `${T.mixTitle}: ${name}`, `${T.cardMask[0]} · ${T.cardMask[1]}`);
      else card.set('■', T.cardNoMask[0]!, T.cardNoMask[1]);
      (card.el.querySelector('strong') as HTMLElement).style.color = hex;
    }
    smear.forEach((s, k) => (s.visible = !maskOn && on[k]!));
  };
  apply();
  const demo = new Demo();
  const setOn = (r: boolean, g: boolean, b: boolean): void => {
    on[0] = r;
    on[1] = g;
    on[2] = b;
    apply();
  };

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      gunBtns = [T.gunR, T.gunG, T.gunB].map((label, k) => x.panel.button(label, () => (demo.stop(), (on[k] = !on[k]), apply())));
      maskBtn = x.panel.button(maskOn ? T.maskOut : T.maskIn, () => (demo.stop(), (maskOn = !maskOn), apply()));
      // 시범 보기: 한 색씩 → 둘씩 섞기(노랑·청록·자홍) → 셋(흰색) → 금속판 빼기(색이 번짐) → 다시 넣기
      demoButton(x, () =>
        demo.start([
          [0, () => ((maskOn = true), setOn(true, false, false))],
          [1.6, () => setOn(false, true, false)],
          [3.2, () => setOn(false, false, true)],
          [4.8, () => setOn(true, true, false)],
          [6.6, () => setOn(false, true, true)],
          [8.4, () => setOn(true, false, true)],
          [10.2, () => setOn(true, true, true)],
          [12.2, () => ((maskOn = false), setOn(true, true, false))],
          [15.4, () => ((maskOn = true), apply())]
        ])
      );
      card = x.panel.card();
      tail(x, T);
      apply();
      focusEarly(x, { pos: [PX + 3.6, 2.4, PZ - 3.0], target: [PX - 0.1, 1.3, PZ + 1.5] }, [PX, 1.3, PZ + 0.9]);
      x.setOrbitLimits(2.6, 8);
    },
    update() {},
    exit() {
      demo.stop();
      card = null;
      gunBtns = [];
      maskBtn = null;
    }
  };
  c.kit.station({ id: 'screen-color-dots', title: T.title, pos: DOTS_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 2.3, desc: T.desc, experience: exp });

  return {
    update(dt) {
      demo.update(dt);
      // 금속판이 위로 빠져나가거나 돌아온다
      const goal = maskOn ? 1 : 0;
      maskK += (goal - maskK) * Math.min(1, dt * 5);
      if (Math.abs(goal - maskK) < 0.004) maskK = goal;
      mask.visible = maskK > 0.01;
      mask.position.y = PY + (1 - maskK) * 2.4;
      mask.position.x = PX;
      // 빔: 금속판이 있으면 구멍에서 엇갈려 자기 점으로, 없으면 총에서 곧게 점 근처로(넓은 빔)
      for (let k = 0; k < 3; k++) {
        const g = gunPos[k]!;
        if (maskK > 0.6) {
          place(bm[k]![0]!, g, hole);
          place(bm[k]![1]!, hole, dest[k]!);
          bm[k]![0]!.scale.x = bm[k]![1]!.scale.x = 1;
        } else {
          const land = hole.clone();
          place(bm[k]![0]!, g, land);
          place(bm[k]![1]!, land, land.clone().add(new THREE.Vector3(0, 0, -0.01)));
          bm[k]![0]!.scale.x = 2.4;
        }
      }
    }
  };
}
