// 「포니와 동력의 길」(pony-power-flow): 실물 크기 포니가 회전 받침 위에서 돈다.
// 체험: 겉 벗기기 슬라이더 → 차체가 투명해지고, 앞 엔진 → 변속기 → 추진축 → 뒤차축 → 뒷바퀴로 빛 점이 끝까지 흐른다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { mergeStatic } from '../../../../musk/kit/merge';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { type Ctx, canvasTex, light, floorDecal, CAR_COLOR } from '../common';
import { TEXT } from '../data';
import { buildPony, PONY, type PonyModel } from './model';

export const PONY_POS: [number, number] = [-17, 0.6];
const TT_R = 2.7;
const TT_H = 0.22;

export interface Turntable {
  update(dt: number, t: number): void;
}

export function buildTurntable(c: Ctx): Turntable {
  const [cx, cz] = PONY_POS;
  const T = TEXT.pony;
  // ── 받침(정적): 낮은 둥근 단 + 빛 고리 ──
  const prof = [
    [0, 0],
    [TT_R, 0],
    [TT_R, TT_H - 0.04],
    [TT_R - 0.04, TT_H],
    [TT_R - 0.12, TT_H],
    [TT_R - 0.12, TT_H - 0.01],
    [0, TT_H - 0.01]
  ].map(([a, b]) => new THREE.Vector2(a!, b!));
  const base = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), c.M.plinth);
  base.position.set(cx, 0, cz);
  base.receiveShadow = true;
  c.statics.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(TT_R - 0.02, 0.018, 6, 96), c.M.glow);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(cx, 0.06, cz);
  c.statics.add(ring);
  c.kit.collider.addCircle(cx, cz, TT_R + 0.1);

  // ── 도는 판(무늬 판) + 포니 ──
  const spin = new THREE.Group();
  spin.position.set(cx, TT_H - 0.01, cz);
  c.kit.root.add(spin);
  const discTex = canvasTex(1024, 1024, (g) => {
    g.fillStyle = c.bright ? '#c9ccd1' : '#15171b';
    g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = c.bright ? 'rgba(40,44,52,0.25)' : 'rgba(255,255,255,0.08)';
    g.lineWidth = 3;
    for (let r = 120; r < 512; r += 70) {
      g.beginPath();
      g.arc(512, 512, r, 0, Math.PI * 2);
      g.stroke();
    }
    for (let a = 0; a < 48; a++) {
      g.beginPath();
      g.moveTo(512 + Math.cos((a / 48) * Math.PI * 2) * 120, 512 + Math.sin((a / 48) * Math.PI * 2) * 120);
      g.lineTo(512 + Math.cos((a / 48) * Math.PI * 2) * 510, 512 + Math.sin((a / 48) * Math.PI * 2) * 510);
      g.stroke();
    }
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(TT_R - 0.13, 72), new THREE.MeshStandardMaterial({ map: discTex, metalness: 0.3, roughness: 0.4 }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.004;
  disc.receiveShadow = true;
  spin.add(disc);

  const pony: PonyModel = buildPony({ fewMats: true });
  const P = pony.parts;
  const keep = [P.engine, P.transmission, P.propShaft, P.rearAxle, P.wheels[2]!, P.wheels[3]!];
  mergeStatic(pony.group, keep);
  // 따로 남긴 동력 부품·뒷바퀴도 묶음마다 재질 수를 줄여 합친다(엔진의 빨간 밸브 덮개, 타이어·휠은 제 색 유지)
  const unify = (g: THREE.Object3D, keepHex: number[]): void => {
    const meshes: THREE.Mesh[] = [];
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    const hexOf = (m: THREE.Mesh): number => ((m.material as THREE.MeshStandardMaterial).color?.getHex() ?? -1);
    let main: THREE.Mesh | null = null;
    for (const m of meshes) if (!keepHex.includes(hexOf(m)) && (!main || m.geometry.getAttribute('position').count > main.geometry.getAttribute('position').count)) main = m;
    if (main) for (const m of meshes) if (!keepHex.includes(hexOf(m))) m.material = main.material;
    mergeStatic(g);
  };
  unify(P.engine, [0x7c2a22]);
  unify(P.transmission, []);
  unify(P.propShaft, []);
  unify(P.rearAxle, []);
  // 뒷바퀴: 안쪽 브레이크 드럼을 타이어 색으로(타이어 0x17181a · 휠 · 휠캡만 남김)
  for (const sp of [pony.spins[2]!, pony.spins[3]!]) unify(sp, [0xb9bec4, 0xe4e8ec]); // 도는 묶음 안에서 합쳐야 계속 구른다
  pony.group.position.y = 0.004;
  pony.setPeel(0); // 겉이 닫힌 동안 속 동력 부품은 숨김
  pony.group.rotation.y = -0.6;
  spin.add(pony.group);
  spin.rotation.y = 0.0;

  // 흐름 빛 점(차 좌표에 붙임)
  const path = pony.powerPath();
  const flowCol = 0xffc23a;
  const main = new FlowDots(path.main, { count: 34, color: flowCol, size: 0.09, speed: 1.1 });
  const left = new FlowDots(path.left, { count: 8, color: flowCol, size: 0.09, speed: 0.9 });
  const right = new FlowDots(path.right, { count: 8, color: flowCol, size: 0.09, speed: 0.9 });
  for (const d of [main, left, right]) {
    d.visible = false;
    pony.group.add(d);
  }

  // ── 제원 판(차 뒤쪽에 선 판, 남쪽을 봄) ──
  const sx = cx;
  const sz = cz - TT_R - 0.55;
  const specTex = canvasTex(1536, 640, (g) => {
    g.fillStyle = '#12100d';
    roundRect(g, 0, 0, 1536, 640, 30);
    g.fill();
    g.strokeStyle = css(CAR_COLOR) + 'cc';
    g.lineWidth = 6;
    roundRect(g, 3, 3, 1530, 634, 28);
    g.stroke();
    g.fillStyle = css(CAR_COLOR);
    g.fillRect(56, 60, 12, 80);
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = '#ffb070';
    g.font = `800 34px ${FONT}`;
    g.fillText(T.kicker, 92, 56);
    g.fillStyle = '#ffffff';
    g.font = `900 62px ${FONT}`;
    g.fillText(T.specTitle, 92, 98);
    T.specs.forEach(([k, v], i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = 92 + col * 480;
      const y = 214 + row * 136;
      const cw = 450;
      g.fillStyle = '#b9ab98';
      g.font = `600 32px ${FONT}`;
      g.fillText(k, x, y);
      g.fillStyle = '#ffffff';
      let fs = 48;
      g.font = `800 ${fs}px ${FONT}`;
      while (g.measureText(v).width > cw && fs > 26) {
        fs -= 2;
        g.font = `800 ${fs}px ${FONT}`;
      }
      g.fillText(v, x, y + 42);
    });
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.5), new THREE.MeshStandardMaterial({ map: specTex, emissive: 0xffffff, emissiveMap: specTex, emissiveIntensity: 0.8, roughness: 0.4 }));
  board.position.set(sx, 2.05, sz + 0.03);
  c.kit.root.add(board);
  // 뒷면(북쪽)에도 같은 제원 — 뒤에서 보면 검은 판만 보이지 않게
  const boardBack = new THREE.Mesh(board.geometry, board.material);
  boardBack.position.set(sx, 2.05, sz - 0.03);
  boardBack.rotation.y = Math.PI;
  c.kit.root.add(boardBack);
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.68, 1.58, 0.04), c.M.frame);
  back.position.set(sx, 2.05, sz);
  c.statics.add(back);
  for (const dx of [-1.6, 1.6]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.07), c.M.frame);
    leg.position.set(sx + dx, 0.65, sz - 0.02);
    c.statics.add(leg);
  }
  c.kit.collider.addBox(sx, sz, 1.85, 0.15);

  // ── 바닥 고리 그림(실제 크기 표시) ──
  const ringTex = canvasTex(1024, 1024, (g) => {
    g.clearRect(0, 0, 1024, 1024);
    const ink = c.bright ? '#b85a18' : '#ff9a4a';
    g.strokeStyle = ink;
    g.lineWidth = 10;
    g.beginPath();
    g.arc(512, 512, 500, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 3;
    g.setLineDash([18, 16]);
    g.beginPath();
    g.arc(512, 512, 470, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = ink;
    g.font = `800 34px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.save();
    g.translate(512, 512);
    const txt = T.sizeNote;
    const r = 438;
    const total = (txt.length - 1) * 0.06;
    for (let i = 0; i < txt.length; i++) {
      const a = Math.PI / 2 + total / 2 - i * 0.06;
      g.save();
      g.rotate(a);
      g.translate(0, -r);
      g.rotate(Math.PI);
      g.fillText(txt[i]!, 0, 0);
      g.restore();
    }
    g.restore();
  });
  floorDecal(c, cx, cz, (TT_R + 0.95) * 2, (TT_R + 0.95) * 2, ringTex, 0.008);

  // 전시 조명(그림자 하나)
  light(c, [cx + 2.5, 6.3, cz + 3.5], [cx, 0.7, cz], { intensity: 380, angle: 0.48, shadow: true, lens: 'warm', cone: 0.06 });
  light(c, [cx - 3, 6.3, cz - 1], [cx, 0.8, cz], { intensity: 200, angle: 0.45, lens: 'warm' });

  let spinOn = true;
  let flowOn = false;
  let flowT = 0;
  // 단계 강조(엔진·변속기·추진축·뒤차축)
  const hiMat = new THREE.MeshStandardMaterial({ color: 0x4a2a08, emissive: 0xffa21a, emissiveIntensity: 1.4, metalness: 0.4, roughness: 0.4 });
  c.kit.root.userData.ponyHi = hiMat; // kit.dispose 가 버리도록 아래에서 한 메시에 붙여 둔다
  const holder = new THREE.Mesh(new THREE.BufferGeometry(), hiMat);
  holder.visible = false;
  c.kit.root.add(holder);
  const stepParts = [P.engine, P.transmission, P.propShaft, P.rearAxle];
  const saved = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  let lit = -1;
  const highlight = (i: number): void => {
    if (i === lit) return;
    for (const [m, mat] of saved) m.material = mat;
    saved.clear();
    lit = i;
    if (i < 0) return;
    stepParts[i]!.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        saved.set(m, m.material);
        m.material = hiMat;
      }
    });
    if (i === 3)
      for (const w of [P.wheels[2]!, P.wheels[3]!])
        w.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && (m.material as THREE.MeshStandardMaterial).color?.getHex() !== 0x17181a) {
            saved.set(m, m.material);
            m.material = hiMat;
          }
        });
  };

  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let lastStep = -1;
  let flowBtn: HTMLButtonElement | null = null;
  let spinBtn: HTMLButtonElement | null = null;
  const setFlow = (on: boolean): void => {
    flowOn = on;
    flowT = 0;
    lastStep = -1;
    for (const d of [main, left, right]) d.visible = on;
    if (!on) highlight(-1);
    if (flowBtn) flowBtn.classList.toggle('is-on', on);
  };

  const exp: Experience = {
    enter(x: ExperienceCtx): void {
      x.panel.title(T.title, T.kicker);
      x.panel.text(T.intro);
      x.panel.slider({ label: T.peel, min: 0, max: 100, value: 0, format: (v) => `${v}%`, ends: T.peelEnds, onInput: (v) => pony.setPeel(v / 100) });
      flowBtn = x.panel.button(T.flow, () => {
        if (!flowOn) {
          const sl = x.panel.body.querySelector<HTMLInputElement>('input[type=range]');
          if (sl && Number(sl.value) < 75) {
            sl.value = '75';
            sl.dispatchEvent(new Event('input'));
          }
        }
        setFlow(!flowOn);
      }, true);
      spinBtn = x.panel.button(T.spinOff, () => {
        spinOn = !spinOn;
        if (spinBtn) spinBtn.textContent = spinOn ? T.spinOff : T.spinOn;
      });
      card = x.panel.card();
      card.set(T.steps[0]!.t, T.principle, '');
      x.panel.text([T.know], 'mk-exp-note');
      x.focus({ pos: [cx + 4.6, 2.9, cz + 5.4], target: [cx, 0.75, cz] });
      x.setOrbitLimits(3.2, 11);
    },
    update(): void {},
    exit(): void {
      pony.setPeel(0);
      setFlow(false);
      spinOn = true;
      card = null;
      flowBtn = null;
      spinBtn = null;
    }
  };

  c.kit.station({
    id: 'pony-power-flow',
    title: T.title,
    pos: PONY_POS,
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: TT_R + 1.5,
    bubbleY: 2.0,
    verb: T.verb,
    experience: exp,
    view: { pos: [cx + 4.6, 2.9, cz + 5.4], target: [cx, 0.75, cz] }
  });

  return {
    update(dt: number): void {
      if (spinOn) spin.rotation.y += dt * 0.14;
      if (flowOn) {
        flowT += dt;
        main.update(dt);
        // 단계: 빛 점이 지나가는 구간을 차례로 강조(한 바퀴 약 8초)
        const cyc = (flowT % 8) / 8;
        const st = cyc < 0.2 ? 0 : cyc < 0.42 ? 1 : cyc < 0.7 ? 2 : 3;
        highlight(st);
        if (st !== lastStep && card) {
          lastStep = st;
          card.set(T.steps[st]!.t, T.steps[st]!.n);
        }
        if (flowT > 1.4) {
          left.update(dt);
          right.update(dt);
        }
        // 뒷바퀴는 동력이 닿으면 돈다
        for (const s of [pony.spins[2]!, pony.spins[3]!]) s.rotation.x += dt * 5;
      }
    }
  };
}

void PONY;
