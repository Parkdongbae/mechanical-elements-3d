// 먼지 한 알이 선보다 커요 — 전용 장면 미니 과제(자른 클린룸 한 칸, 자기 조명).
// ① 방 청결 손잡이(9 → 7 → 6 → 5등급): 떠다니는 먼지가 줄고 웨이퍼 위 불합격 칩 표시도 준다.
// ② 「공기 흐름」: 천장 거름 장치에서 바닥 구멍으로 공기가 곧게 흘러 먼지를 바닥으로 밀어낸다. 「방호복」: 사람에게서 나오는 먼지를 막는다.
// ③ 미니 과제: 정해진 시간 동안 웨이퍼에 먼지가 앉지 않게 지키기(쉬움: 안내 화살표, 보통: 먼지가 더 많이).
// 화면 왼쪽 위 그림: 선 폭 0.18 ㎛ 무늬와 0.5 ㎛ 먼지를 같은 비율로 키워, 먼지가 앉으면 선이 끊어지는 모습.
// 먼지 수·시간은 모형 값. 글은 ../data.ts(TEXT.fab.dustPlay).

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { sfx } from '../../../../musk/kit/audio';
import { mergeStatic } from '../../../../musk/kit/merge';
import { darkMetal, emissive } from '../../../../musk/kit/mats';
import { FONT } from '../../../../musk/kit/text';
import { TEXT } from '../data';
import { tagSheet, canvasTex, person } from '../common';

const T = TEXT.fab.dustPlay;
const MAXP = 320;
const ROOM = { x: 4.8, y: 3.9, z: 2.8 };
const WAFER = { x: 0, z: 0, r: 0.62, y: 1.03 };
const PERSON_X = 1.55;
const AIR_LEN = 0.32;
/** 방 등급마다 떠다니는 먼지 수(모형 값) */
const CLASS_N = [170, 64, 24, 7];
/** 과제: 시간(초)·버틸 수 있는 먼지 수·사람에게서 나오는 먼지(개/초)(모형 값) */
const TASK = [
  { time: 20, max: 7, emit: 5, base: 22 },
  { time: 20, max: 5, emit: 10, base: 38 }
];

type Mode = 'look' | 'task' | 'done';

declare global {
  interface Window {
    __fabDust?: {
      state(): unknown;
      cls(i: number): void;
      flow(on: boolean): void;
      suit(on: boolean): void;
      task(level: number): void;
      drop(): void;
      speed(k: number): void;
    };
  }
}

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const CSS = `
.fd-root{position:absolute;inset:0;pointer-events:none;color:#f6f1e2}
.fd-top{position:absolute;left:calc(50% - 190px);top:12px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;width:min(560px,calc(100% - 420px));min-width:300px}
.fd-step{background:rgba(24,20,10,.72);border:1px solid rgba(255,230,150,.22);border-radius:99px;padding:7px 16px;font-size:15px;font-weight:800;text-align:center}
.fd-cue{font-size:15px;font-weight:800;text-shadow:0 2px 12px rgba(0,0,0,.85);text-align:center;min-height:20px}
.fd-cue.good{color:#8dffb8}.fd-cue.warn{color:#ffd166}.fd-cue.bad{color:#ff8a7a}
.fd-inset{position:absolute;left:14px;top:76px;width:300px;background:rgba(24,20,10,.76);border:1px solid rgba(255,230,150,.22);border-radius:14px;padding:8px}
.fd-inset canvas{display:block;width:100%;height:auto;border-radius:8px}
.fd-inset b{display:block;font-size:12.5px;margin:0 2px 6px;color:#ffe9a8}
.fd-note{position:absolute;left:14px;bottom:14px;font-size:11.5px;font-weight:700;color:#d8cba4;background:rgba(24,20,10,.62);padding:4px 10px;border-radius:99px;max-width:calc(100% - 420px)}
.fd-msg{position:absolute;left:calc(50% - 190px);top:34%;transform:translate(-50%,-50%) scale(.92);opacity:0;text-align:center;transition:opacity .35s,transform .35s;width:min(600px,calc(100% - 420px))}
.fd-msg b{display:block;font-size:38px;font-weight:900;text-shadow:0 4px 30px rgba(0,0,0,.9)}
.fd-msg span{display:block;font-size:17px;font-weight:800;text-shadow:0 2px 14px rgba(0,0,0,.9);margin-top:6px}
.fd-msg.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.fd-msg.ok b{color:#8dffb8}.fd-msg.bad b{color:#ff8a7a}
.mk-exp-body .fd-tog.is-on{background:rgba(141,255,184,.18);border-color:rgba(141,255,184,.6);color:#d9ffe6}
.mk-exp-body .fd-next{box-shadow:0 0 0 2px #f5cf3a;animation:fdPulse 1.1s ease-in-out infinite}
@keyframes fdPulse{50%{box-shadow:0 0 0 5px rgba(245,207,58,.25)}}
@media (max-width:760px){
  .fd-top{left:50%;top:112px;width:calc(100% - 12px);min-width:0}
  .fd-step{font-size:12px;padding:4px 10px}.fd-cue{font-size:12px;min-height:15px}
  .fd-inset{left:6px;top:auto;bottom:calc(46% + 8px);width:128px;padding:4px;border-radius:9px}
  .fd-inset b{font-size:9.5px;margin-bottom:3px}
  .fd-note{display:none}
  .fd-msg{left:50%;top:27%;width:calc(100% - 24px)}.fd-msg b{font-size:25px}.fd-msg span{font-size:13px}
}
`;

/** 왼쪽 위 그림: 같은 비율로 키운 선(0.18 ㎛)과 먼지(0.5 ㎛) */
class Inset {
  readonly el: HTMLElement;
  private g: CanvasRenderingContext2D;
  /** 떨어지는 먼지(0 = 위, 1 = 앉음), 앉은 자리 */
  private k = -1;
  private sx = 0.5;
  private landed: number[] = [];
  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'fd-inset';
    this.el.innerHTML = `<b>${esc(T.inset.title)}</b><canvas width="600" height="380"></canvas>`;
    parent.appendChild(this.el);
    this.g = this.el.querySelector('canvas')!.getContext('2d')!;
    this.draw();
  }
  drop(): void {
    this.k = 0;
    this.sx = 0.3 + Math.random() * 0.4;
  }
  clear(): void {
    this.landed = [];
    this.k = -1;
    this.draw();
  }
  update(dt: number): void {
    if (this.k < 0) return;
    this.k += dt * 1.1;
    if (this.k >= 1) {
      this.landed.push(this.sx);
      if (this.landed.length > 3) this.landed.shift();
      this.k = -1;
    }
    this.draw();
  }
  private draw(): void {
    const g = this.g;
    const W = 600;
    const H = 380;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#20232a';
    g.fillRect(0, 0, W, H);
    // 1 ㎛ = 240 px. 선 폭 0.18 ㎛, 사이 0.18 ㎛ 로 가로줄
    const um = 240;
    const lw = 0.18 * um;
    const y0 = 70;
    const lines: number[] = [];
    for (let y = y0; y < H - 40; y += lw * 2) lines.push(y);
    const dr = (0.5 * um) / 2;
    const hits = [...this.landed];
    lines.forEach((y) => {
      // 먼지가 덮은 곳은 끊긴 선(어두운 틈)
      g.fillStyle = '#7fc6e6';
      g.fillRect(0, y, W, lw);
      for (const sx of hits) {
        const cx = sx * W;
        const cy = H * 0.55;
        if (y + lw > cy - dr && y < cy + dr) {
          g.fillStyle = '#20232a';
          g.fillRect(cx - dr - 8, y, dr * 2 + 16, lw);
        }
      }
    });
    // 앉은 먼지
    const dust = (cx: number, cy: number, a: number): void => {
      g.globalAlpha = a;
      const gr = g.createRadialGradient(cx - dr * 0.3, cy - dr * 0.3, dr * 0.1, cx, cy, dr);
      gr.addColorStop(0, '#e8d6b0');
      gr.addColorStop(1, '#8a6f45');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(cx, cy, dr, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    };
    for (const sx of hits) dust(sx * W, H * 0.55, 1);
    if (this.k >= 0) dust(this.sx * W, -dr + (H * 0.55 + dr) * this.k * this.k, 1);
    // 자 표시
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.font = `800 24px ${FONT}`;
    g.fillStyle = '#bfe6ff';
    g.fillText(`${T.inset.line} (${T.inset.lineNote})`, 14, 12);
    g.fillStyle = '#ffe2a8';
    g.fillText(T.inset.dust, 14, 40);
    // 선 폭 눈금
    g.strokeStyle = '#bfe6ff';
    g.lineWidth = 3;
    const ly = lines[0]!;
    g.beginPath();
    g.moveTo(W - 30, ly);
    g.lineTo(W - 30, ly + lw);
    g.stroke();
    // 먼지 지름 눈금
    if (hits.length) {
      const cx = hits[hits.length - 1]! * W;
      g.strokeStyle = '#ffe2a8';
      g.beginPath();
      g.moveTo(cx - dr, H * 0.55 + dr + 14);
      g.lineTo(cx + dr, H * 0.55 + dr + 14);
      g.stroke();
      g.fillStyle = '#ff9a8a';
      g.font = `900 26px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(T.inset.cut, clamp(cx, 120, W - 120), H - 34);
    }
  }
}

export class DustPlay implements Experience {
  private x: ExperienceCtx | null = null;
  private group: THREE.Group | null = null;
  private dust: THREE.InstancedMesh | null = null;
  private air: THREE.LineSegments | null = null;
  private airPos: Float32Array | null = null;
  private plain: THREE.Group | null = null;
  private gown: THREE.Group | null = null;
  private waferTex: THREE.CanvasTexture | null = null;
  private waferG: CanvasRenderingContext2D | null = null;
  private P = new Float32Array(MAXP * 3);
  private V = new Float32Array(MAXP * 3);
  private alive = new Uint8Array(MAXP);
  private fromPerson = new Uint8Array(MAXP);
  private marks: [number, number][] = [];
  private cls = 0;
  private flowOn = false;
  private suitOn = true;
  private flowK = 0;
  private mode: Mode = 'look';
  private level = 0;
  private taskT = 0;
  private landed = 0;
  private emitAcc = 0;
  private timeMul = 1;
  private root: HTMLElement | null = null;
  private inset: Inset | null = null;
  private stepEl: HTMLElement | null = null;
  private cueEl: HTMLElement | null = null;
  private msgEl: HTMLElement | null = null;
  private flowBtn: HTMLButtonElement | null = null;
  private suitBtn: HTMLButtonElement | null = null;
  private rejectEl: HTMLElement | null = null;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private yawOff = 0;
  private pitchOff = 0;
  private zoom = 1;
  private drag: { id: number; x: number; y: number } | null = null;
  private pmrem: THREE.PMREMGenerator | null = null;
  private envMap: THREE.Texture | null = null;
  private m4 = new THREE.Matrix4();
  private saved: { bg: THREE.Scene['background']; fog: THREE.Scene['fog']; env: THREE.Texture | null; envI: number; exposure: number; near: number; far: number; shadow: boolean; floors: number[] } | null = null;

  constructor(private kit: HallKit) {}

  // ───────── 장면 ─────────

  private build(): THREE.Group {
    const g = new THREE.Group();
    g.name = 'fab-dust';
    const st = new THREE.Group();
    g.add(st);
    // 바닥(구멍 뚫린 올린 바닥) + 바닥 밑 공간
    const ft = canvasTex(128, 128, (c) => {
      c.fillStyle = '#d9d6cc';
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = '#7d7a70';
      for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
        c.beginPath();
        c.arc(14 + x * 20, 14 + y * 20, 4.5, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = '#9b988d';
      c.lineWidth = 4;
      c.strokeRect(0, 0, 128, 128);
    });
    ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
    ft.repeat.set(ROOM.x * 2 / 0.6, ROOM.z * 2 / 0.6);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(ROOM.x * 2, 0.08, ROOM.z * 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.7, metalness: 0.2 }));
    floor.position.y = -0.04;
    g.add(floor);
    const dm = darkMetal({ color: 0x24272d, rough: 0.4 });
    const under = new THREE.Mesh(new THREE.BoxGeometry(ROOM.x * 2, 0.7, ROOM.z * 2), dm);
    under.position.y = -0.08 - 0.35;
    st.add(under);
    // 천장 거름 장치(노란 빛 판) + 벽(뒤·왼쪽)
    const ct = canvasTex(256, 128, (c) => {
      c.fillStyle = '#fff3c2';
      c.fillRect(0, 0, 256, 128);
      c.strokeStyle = '#b8a25e';
      c.lineWidth = 8;
      for (let x = 0; x <= 256; x += 64) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, 128);
        c.stroke();
      }
      c.strokeRect(0, 0, 256, 128);
      c.strokeStyle = 'rgba(150,130,70,.4)';
      c.lineWidth = 2;
      for (let x = 8; x < 256; x += 8) {
        c.beginPath();
        c.moveTo(x, 8);
        c.lineTo(x, 120);
        c.stroke();
      }
    });
    ct.wrapS = THREE.RepeatWrapping;
    ct.repeat.set(2, 1);
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(ROOM.x * 2, 0.24, ROOM.z * 2), [dm, dm, dm, new THREE.MeshBasicMaterial({ map: ct, color: 0xe8d590 }), dm, dm]);
    ceil.position.y = ROOM.y + 0.12;
    g.add(ceil);
    const wallM = new THREE.MeshStandardMaterial({ color: 0xe6e1cf, roughness: 0.75 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(ROOM.x * 2, ROOM.y + 0.8, 0.1), wallM);
    back.position.set(0, (ROOM.y - 0.8) / 2 + 0.0, -ROOM.z - 0.05);
    st.add(back);
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, ROOM.y + 0.8, ROOM.z * 2), wallM);
    side.position.set(-ROOM.x - 0.05, (ROOM.y - 0.8) / 2, 0);
    st.add(side);
    const trimM = emissive(0xf5cf3a, 2.2);
    for (const [w, d, x, z] of [
      [ROOM.x * 2, 0.04, 0, ROOM.z + 0.02],
      [0.04, ROOM.z * 2, ROOM.x + 0.02, 0]
    ] as const) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), trimM);
      t.position.set(x, ROOM.y - 0.02, z);
      st.add(t);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), trimM);
      b.position.set(x, 0.02, z);
      st.add(b);
    }
    // 웨이퍼 받침 + 웨이퍼(위에서 본 칩 자리)
    const legM = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 0.7, roughness: 0.3 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.5), legM);
    top.position.set(WAFER.x, WAFER.y - 0.06, WAFER.z);
    st.add(top);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, WAFER.y - 0.1, 0.07), legM);
      l.position.set(WAFER.x + sx * 0.75, (WAFER.y - 0.1) / 2, WAFER.z + sz * 0.65);
      st.add(l);
    }
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    this.waferG = cv.getContext('2d')!;
    this.waferTex = new THREE.CanvasTexture(cv);
    this.waferTex.colorSpace = THREE.SRGBColorSpace;
    const wafer = new THREE.Mesh(new THREE.CylinderGeometry(WAFER.r, WAFER.r, 0.02, 64), [
      new THREE.MeshStandardMaterial({ color: 0x8b93a3, metalness: 0.8, roughness: 0.25 }),
      new THREE.MeshStandardMaterial({ map: this.waferTex, emissive: 0xffffff, emissiveMap: this.waferTex, emissiveIntensity: 0.25, metalness: 0.4, roughness: 0.25 }),
      new THREE.MeshStandardMaterial({ color: 0x8b93a3 })
    ]);
    wafer.position.set(WAFER.x, WAFER.y - 0.01, WAFER.z);
    g.add(wafer);
    this.paintWafer();
    // 작업자: 보통 옷 / 방호복
    const plain = new THREE.Group();
    const shirt = person(new THREE.MeshStandardMaterial({ color: 0x5b7fb0, roughness: 0.8 }));
    plain.add(shirt);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.9 }));
    hair.position.y = 1.6;
    plain.add(hair);
    mergeStatic(plain);
    const gown = new THREE.Group();
    const suitM = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.6 });
    gown.add(person(suitM, 1.72));
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10), suitM);
    hood.position.y = 1.6;
    hood.scale.set(1, 1.1, 1.05);
    gown.add(hood);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.03), new THREE.MeshStandardMaterial({ color: 0x223040, metalness: 0.5, roughness: 0.2 }));
    visor.position.set(0, 1.62, 0.13);
    gown.add(visor);
    mergeStatic(gown);
    for (const p of [plain, gown]) {
      p.position.set(PERSON_X, 0, 0.1);
      p.rotation.y = -Math.PI / 2;
      g.add(p);
    }
    this.plain = plain;
    this.gown = gown;
    // 먼지(실제보다 크게)
    const dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.03, 1), new THREE.MeshStandardMaterial({ color: 0xb99a66, roughness: 0.9, emissive: 0x3a2a10 }), MAXP);
    dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    dust.frustumCulled = false;
    g.add(dust);
    this.dust = dust;
    // 공기 흐름(천장 거르개 → 바닥 틈, 위에서 아래로 내려가는 짧은 줄)
    const na = 220;
    this.airPos = new Float32Array(na * 6);
    for (let i = 0; i < na; i++) {
      const x = (Math.random() * 2 - 1) * (ROOM.x - 0.2);
      const y = Math.random() * ROOM.y;
      const z = (Math.random() * 2 - 1) * (ROOM.z - 0.2);
      this.airPos.set([x, y + AIR_LEN, z, x, y, z], i * 6);
    }
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.BufferAttribute(this.airPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.air = new THREE.LineSegments(ag, new THREE.LineBasicMaterial({ color: 0x2f8fd8, transparent: true, opacity: 0, depthWrite: false }));
    this.air.frustumCulled = false;
    g.add(this.air);
    // 이름표
    g.add(
      tagSheet(
        [
          { text: T.tags.filter, pos: [-2.6, ROOM.y - 0.3, ROOM.z + 0.05] },
          { text: T.tags.floor, pos: [-2.8, 0.25, ROOM.z + 0.05] },
          { text: T.tags.wafer, pos: [0, WAFER.y + 0.35, WAFER.r + 0.3] },
          { text: T.tags.person, pos: [PERSON_X + 0.2, 2.05, 0.4] }
        ],
        0.17
      )
    );
    // 빛
    const hemi = new THREE.HemisphereLight(0xfff0c4, 0x3a3222, 1.2);
    const key = new THREE.DirectionalLight(0xfff6e4, 1.3);
    key.position.set(4, 8, 7);
    g.add(hemi, key);
    mergeStatic(st);
    return g;
  }

  private paintWafer(): void {
    const g = this.waferG;
    if (!g || !this.waferTex) return;
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#9aa3b2';
    g.fillRect(0, 0, 256, 256);
    const D = 26;
    for (let r = -5; r < 5; r++) for (let q = -5; q < 5; q++) {
      const x0 = 128 + q * D;
      const y0 = 128 + r * D;
      if (Math.hypot(x0 + D / 2 - 128, y0 + D / 2 - 128) > 118 - D * 0.4) continue;
      g.fillStyle = '#7f8fa8';
      g.fillRect(x0 + 1.5, y0 + 1.5, D - 3, D - 3);
    }
    g.strokeStyle = '#ff3a2a';
    g.lineWidth = 4;
    for (const [mx, mz] of this.marks) {
      // 웨이퍼 위 자리 → 캔버스(원기둥 윗면 uv: u = z 쪽, v = x 쪽, 캔버스는 위아래가 뒤집힘)
      const px = 128 + (mz / WAFER.r) * 128;
      const py = 128 - (mx / WAFER.r) * 128;
      const q = Math.floor((px - 128) / D);
      const r = Math.floor((py - 128) / D);
      const x0 = 128 + q * D;
      const y0 = 128 + r * D;
      g.fillStyle = 'rgba(255,58,42,0.45)';
      g.fillRect(x0 + 1.5, y0 + 1.5, D - 3, D - 3);
      g.beginPath();
      g.moveTo(x0 + 5, y0 + 5);
      g.lineTo(x0 + D - 5, y0 + D - 5);
      g.moveTo(x0 + D - 5, y0 + 5);
      g.lineTo(x0 + 5, y0 + D - 5);
      g.stroke();
    }
    this.waferTex.needsUpdate = true;
  }

  // ───────── 들어가기·나가기 ─────────

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.group) this.group = this.build();
    this.group.visible = false;
    x.isolate(this.group);
    this.group.visible = true;
    const k = this.kit;
    const scene = k.scene;
    const rnd = k.renderer;
    const cam = k.camera;
    this.saved = {
      bg: scene.background,
      fog: scene.fog,
      env: scene.environment,
      envI: scene.environmentIntensity,
      exposure: rnd.toneMappingExposure,
      near: cam.near,
      far: cam.far,
      shadow: rnd.shadowMap.enabled,
      floors: k.floors.map((f) => f.strength)
    };
    for (const f of k.floors) f.strength = 0;
    scene.background = new THREE.Color(0x1c1a12);
    scene.fog = null;
    if (!this.envMap) {
      this.pmrem = new THREE.PMREMGenerator(rnd);
      this.envMap = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    }
    scene.environment = this.envMap;
    scene.environmentIntensity = 0.35;
    rnd.toneMappingExposure = 1.0;
    rnd.shadowMap.enabled = false;
    cam.near = 0.05;
    cam.far = 200;
    cam.updateProjectionMatrix();
    // 화면 위 계기
    const r = document.createElement('div');
    r.className = 'fd-root';
    r.innerHTML = `<style>${CSS}</style><div class="fd-top"><div class="fd-step"></div><div class="fd-cue"></div></div>
      <div class="fd-msg"><b></b><span></span></div><div class="fd-note">${esc(T.model)}</div>`;
    x.layer.appendChild(r);
    this.root = r;
    this.stepEl = r.querySelector('.fd-step');
    this.cueEl = r.querySelector('.fd-cue');
    this.msgEl = r.querySelector('.fd-msg');
    this.inset = new Inset(r);
    x.panel.title(T.title, T.kicker);
    const cv = rnd.domElement;
    cv.addEventListener('pointerdown', this.onPD);
    window.addEventListener('pointermove', this.onPM);
    window.addEventListener('pointerup', this.onPU);
    cv.addEventListener('wheel', this.onWheel, { passive: true });
    this.installHook();
    this.camInit = false;
    this.yawOff = this.pitchOff = 0;
    this.zoom = 1;
    this.toLook();
  }

  exit(): void {
    const sv = this.saved;
    const k = this.kit;
    if (sv) {
      k.scene.background = sv.bg;
      k.scene.fog = sv.fog;
      k.scene.environment = sv.env;
      k.scene.environmentIntensity = sv.envI;
      k.renderer.toneMappingExposure = sv.exposure;
      k.renderer.shadowMap.enabled = sv.shadow;
      k.camera.near = sv.near;
      k.camera.far = sv.far;
      k.camera.updateProjectionMatrix();
      k.floors.forEach((f, i) => (f.strength = sv.floors[i] ?? f.strength));
    }
    this.saved = null;
    const cv = k.renderer.domElement;
    cv.removeEventListener('pointerdown', this.onPD);
    window.removeEventListener('pointermove', this.onPM);
    window.removeEventListener('pointerup', this.onPU);
    cv.removeEventListener('wheel', this.onWheel);
    this.root?.remove();
    this.root = null;
    this.inset = null;
    if (window.__fabDust) delete window.__fabDust;
    if (this.group) this.group.visible = false;
    this.timeMul = 1;
    this.x = null;
  }

  dispose(): void {
    this.envMap?.dispose();
    this.envMap = null;
    this.pmrem?.dispose();
    this.pmrem = null;
  }

  private onPD = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  private onPM = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const h = Math.max(320, window.innerHeight);
    this.yawOff = clamp(this.yawOff - ((e.clientX - d.x) / h) * 2.4, -1.0, 1.0);
    this.pitchOff = clamp(this.pitchOff + ((e.clientY - d.y) / h) * 1.6, -0.2, 0.8);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  private onPU = (e: PointerEvent): void => {
    if (this.drag?.id === e.pointerId) this.drag = null;
  };
  private onWheel = (e: WheelEvent): void => {
    this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.1), 0.55, 1.8);
  };

  // ───────── 흐름 ─────────

  private msg(big: string, small = '', ok: boolean | null = null): void {
    const m = this.msgEl;
    if (!m) return;
    m.querySelector('b')!.textContent = big;
    m.querySelector('span')!.textContent = small;
    m.classList.toggle('on', !!big);
    m.classList.toggle('ok', ok === true);
    m.classList.toggle('bad', ok === false);
  }
  private cue(t: string, kind: '' | 'good' | 'warn' | 'bad' = ''): void {
    if (!this.cueEl) return;
    this.cueEl.textContent = t;
    this.cueEl.className = `fd-cue ${kind}`;
  }
  private step(t: string): void {
    if (this.stepEl) this.stepEl.textContent = t;
  }

  private clearDust(): void {
    this.alive.fill(0);
    this.marks = [];
    this.paintWafer();
    this.inset?.clear();
  }

  private toLook(): void {
    this.mode = 'look';
    this.msg('');
    this.step(T.classLabel);
    this.cue(T.classNotes[this.cls]!);
    this.lookPanel();
  }

  private toggleRow(p: ExperienceCtx['panel']): void {
    this.flowBtn = p.button('', () => this.setFlow(!this.flowOn));
    this.suitBtn = p.button('', () => this.setSuit(!this.suitOn));
    this.flowBtn.classList.add('fd-tog');
    this.suitBtn.classList.add('fd-tog');
    this.paintToggles();
    p.text([T.flowNote, T.suitNote], 'mk-exp-small');
  }
  private paintToggles(): void {
    const set = (b: HTMLButtonElement | null, label: string, on: boolean, next: boolean): void => {
      if (!b) return;
      b.textContent = `${label} · ${on ? T.on : T.off}`;
      b.classList.toggle('is-on', on);
      b.classList.toggle('fd-next', next);
    };
    const guide = this.mode === 'task' && this.level === 0;
    set(this.flowBtn, T.flow, this.flowOn, guide && !this.flowOn);
    set(this.suitBtn, T.suit, this.suitOn, guide && this.flowOn && !this.suitOn);
  }

  private lookPanel(): void {
    const p = this.x?.panel;
    if (!p) return;
    p.clear();
    p.text(T.intro);
    const note = p.text([T.classNotes[this.cls]!], 'mk-exp-note');
    p.slider({
      label: T.classLabel,
      min: 0,
      max: 3,
      step: 1,
      value: this.cls,
      ends: T.classEnds,
      format: (v) => T.classTicks[v]!,
      onInput: (v) => {
        this.cls = v;
        note.innerHTML = `<p>${esc(T.classNotes[v]!)}</p>`;
        this.cue(T.classNotes[v]!);
      }
    });
    this.toggleRow(p);
    this.rejectEl = p.text([T.rejects(this.marks.length)], 'mk-exp-note');
    p.button(T.drop, () => this.dropOne());
    p.button(T.newWafer, () => this.clearDust());
    p.text([T.task.head], 'mk-exp-note');
    p.text([T.task.goal], 'mk-exp-small');
    const lnote = p.text([T.task.levelNotes[this.level]!], 'mk-exp-small');
    p.choices([...T.task.levels], (i) => {
      this.level = i;
      lnote.innerHTML = `<p>${esc(T.task.levelNotes[i]!)}</p>`;
    }, this.level);
    p.button(T.task.start, () => this.startTask(), true);
    p.text([T.know], 'mk-exp-small');
  }

  private setFlow(on: boolean): void {
    this.flowOn = on;
    sfx('blip');
    this.paintToggles();
  }
  private setSuit(on: boolean): void {
    this.suitOn = on;
    sfx('blip');
    this.paintToggles();
  }

  /** 웨이퍼 바로 위에서 먼지 한 알을 떨어뜨려 본다 */
  private dropOne(): void {
    const i = this.alive.indexOf(0);
    if (i < 0) return;
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * WAFER.r * 0.6;
    this.spawnAt(i, WAFER.x + Math.cos(a) * r, 2.6, WAFER.z + Math.sin(a) * r, 0, -0.6, 0, false);
  }

  private startTask(): void {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.mode = 'task';
    this.clearDust();
    this.flowOn = false;
    this.suitOn = false;
    this.flowK = 0;
    this.taskT = 0;
    this.landed = 0;
    const cfg = TASK[this.level]!;
    for (let k = 0; k < cfg.base; k++) this.spawnRandom();
    sfx('whoosh');
    const p = this.x?.panel;
    if (!p) return;
    p.clear();
    p.text([T.task.goal], 'mk-exp-note');
    this.toggleRow(p);
    this.rejectEl = p.text([T.task.landed(0, cfg.max)], 'mk-exp-note');
    p.button(T.task.back, () => this.toLook());
    p.text([T.task.model], 'mk-exp-small');
    this.step(T.task.time(cfg.time));
  }

  private endTask(win: boolean): void {
    this.mode = 'done';
    sfx(win ? 'ok' : 'wrong');
    this.msg(win ? T.task.win : T.task.lose, win ? T.task.winSub : T.task.loseSub, win);
    const p = this.x?.panel;
    if (!p) return;
    p.clear();
    const card = p.card();
    const cfg = TASK[this.level]!;
    card.set(`${this.landed} / ${cfg.max}`, win ? T.task.win : T.task.lose, win ? T.task.winSub : T.task.loseSub);
    p.text(T.intro, 'mk-exp-note');
    p.button(T.task.again, () => this.startTask(), true);
    p.button(T.task.back, () => this.toLook());
    p.text([T.task.model], 'mk-exp-small');
  }

  // ───────── 먼지 ─────────

  private spawnAt(i: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, fromPerson: boolean): void {
    this.alive[i] = 1;
    this.fromPerson[i] = fromPerson ? 1 : 0;
    this.P[i * 3] = x;
    this.P[i * 3 + 1] = y;
    this.P[i * 3 + 2] = z;
    this.V[i * 3] = vx;
    this.V[i * 3 + 1] = vy;
    this.V[i * 3 + 2] = vz;
  }
  private spawnRandom(): void {
    const i = this.alive.indexOf(0);
    if (i < 0) return;
    this.spawnAt(i, (Math.random() * 2 - 1) * (ROOM.x - 0.3), 0.2 + Math.random() * (ROOM.y - 0.5), (Math.random() * 2 - 1) * (ROOM.z - 0.3), 0, 0, 0, false);
  }
  private spawnPerson(): void {
    const i = this.alive.indexOf(0);
    if (i < 0) return;
    this.spawnAt(i, PERSON_X - 0.15 + (Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 1.2, 0.1 + (Math.random() - 0.5) * 0.4, -(0.45 + Math.random() * 0.5), 0.1 + Math.random() * 0.2, (Math.random() - 0.5) * 0.4, true);
  }

  private land(i: number): void {
    const x = this.P[i * 3]! - WAFER.x;
    const z = this.P[i * 3 + 2]! - WAFER.z;
    this.alive[i] = 0;
    this.marks.push([x, z]);
    this.paintWafer();
    this.inset?.drop();
    if (this.mode === 'task') {
      this.landed++;
      const cfg = TASK[this.level]!;
      if (this.rejectEl) this.rejectEl.innerHTML = `<p>${esc(T.task.landed(this.landed, cfg.max))}</p>`;
      if (this.landed > cfg.max) this.endTask(false);
    } else if (this.rejectEl) this.rejectEl.innerHTML = `<p>${esc(T.rejects(this.marks.length))}</p>`;
  }

  private stepDust(dt: number): void {
    const fk = this.flowK;
    let n = 0;
    for (let i = 0; i < MAXP; i++) {
      if (!this.alive[i]) continue;
      n++;
      const o = i * 3;
      // 공기 흐름이 있으면 옆 움직임은 빨리 줄고 아래로 곧게 흐른다. 없으면 이리저리 떠다니며 천천히 가라앉는다
      const damp = 1 - Math.exp(-dt * (0.6 + 4.5 * fk));
      const wantVy = -0.16 - 1.5 * fk;
      this.V[o] = this.V[o]! + (0 - this.V[o]!) * damp + (Math.random() - 0.5) * 0.9 * (1 - fk) * dt * 6;
      this.V[o + 2] = this.V[o + 2]! + (0 - this.V[o + 2]!) * damp + (Math.random() - 0.5) * 0.9 * (1 - fk) * dt * 6;
      this.V[o + 1] = this.V[o + 1]! + (wantVy - this.V[o + 1]!) * (1 - Math.exp(-dt * 2.2)) + (Math.random() - 0.5) * 0.5 * (1 - fk) * dt * 6;
      let x = this.P[o]! + this.V[o]! * dt;
      let y = this.P[o + 1]! + this.V[o + 1]! * dt;
      let z = this.P[o + 2]! + this.V[o + 2]! * dt;
      if (Math.abs(x) > ROOM.x - 0.05) {
        x = Math.sign(x) * (ROOM.x - 0.05);
        this.V[o] = -this.V[o]! * 0.5;
      }
      if (Math.abs(z) > ROOM.z - 0.05) {
        z = Math.sign(z) * (ROOM.z - 0.05);
        this.V[o + 2] = -this.V[o + 2]! * 0.5;
      }
      if (y > ROOM.y - 0.05) {
        y = ROOM.y - 0.05;
        this.V[o + 1] = -Math.abs(this.V[o + 1]!) * 0.5;
      }
      // 웨이퍼 위에 내려앉음
      const pw = this.P[o + 1]!;
      if (pw >= WAFER.y && y < WAFER.y && Math.hypot(x - WAFER.x, z - WAFER.z) < WAFER.r) {
        this.P[o] = x;
        this.P[o + 2] = z;
        this.land(i);
        continue;
      }
      // 받침 윗면
      if (pw >= WAFER.y - 0.02 && y < WAFER.y - 0.02 && Math.abs(x - WAFER.x) < 0.85 && Math.abs(z - WAFER.z) < 0.75) {
        if (fk > 0.5) {
          x += Math.sign(x - WAFER.x || 1) * 0.02;
        } else {
          y = WAFER.y;
          this.V[o + 1] = 0.12;
        }
      }
      // 바닥: 공기 흐름이 있으면 구멍으로 빠져나가고, 없으면 다시 떠오른다
      if (y < 0.03) {
        if (fk > 0.3) {
          this.alive[i] = 0;
          continue;
        }
        y = 0.03;
        this.V[o + 1] = 0.25 + Math.random() * 0.3;
      }
      this.P[o] = x;
      this.P[o + 1] = y;
      this.P[o + 2] = z;
    }
    // 새 먼지: 둘러보기 = 방 등급만큼(거름 장치가 있어도 방 공기의 먼지 수), 사람 몸에서
    if (this.mode === 'look') {
      const wantN = CLASS_N[this.cls]!;
      let base = 0;
      for (let i = 0; i < MAXP; i++) if (this.alive[i] && !this.fromPerson[i]) base++;
      for (let k = base; k < wantN && k < base + 6; k++) this.spawnRandom();
      if (base > wantN + 2) {
        for (let i = 0, cut = base - wantN; i < MAXP && cut > 0; i++) if (this.alive[i] && !this.fromPerson[i]) {
          this.alive[i] = 0;
          cut--;
        }
      }
    }
    const emit = this.mode === 'task' || this.mode === 'done' ? TASK[this.level]!.emit : 4;
    const rate = this.suitOn ? emit * 0.08 : emit;
    this.emitAcc += rate * dt;
    while (this.emitAcc >= 1) {
      this.emitAcc -= 1;
      this.spawnPerson();
    }
    void n;
    // 그리기
    const dm = this.dust!;
    for (let i = 0; i < MAXP; i++) {
      if (this.alive[i]) this.m4.makeTranslation(this.P[i * 3]!, this.P[i * 3 + 1]!, this.P[i * 3 + 2]!);
      else this.m4.makeScale(0, 0, 0);
      dm.setMatrixAt(i, this.m4);
    }
    dm.instanceMatrix.needsUpdate = true;
  }

  update(rawDt: number): void {
    if (!this.x || !this.group) return;
    const dt = Math.min(0.05, rawDt) * this.timeMul;
    this.flowK += ((this.flowOn ? 1 : 0) - this.flowK) * (1 - Math.exp(-dt * 3));
    this.stepDust(dt);
    // 공기 점
    const ap = this.airPos!;
    for (let i = 0; i < ap.length / 6; i++) {
      let y = ap[i * 6 + 4]! - dt * 1.6;
      if (y < 0) y = ROOM.y - AIR_LEN - 0.05;
      ap[i * 6 + 1] = y + AIR_LEN;
      ap[i * 6 + 4] = y;
    }
    (this.air!.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.air!.material as THREE.LineBasicMaterial).opacity = 0.75 * this.flowK;
    this.air!.visible = this.flowK > 0.02;
    this.plain!.visible = !this.suitOn;
    this.gown!.visible = this.suitOn;
    this.inset?.update(rawDt);
    if (this.mode === 'task') {
      const cfg = TASK[this.level]!;
      this.taskT += dt;
      const left = Math.max(0, Math.ceil(cfg.time - this.taskT));
      this.step(T.task.time(left));
      if (!this.flowOn) this.cue(this.level === 0 ? T.task.hintFlow : '', 'warn');
      else if (!this.suitOn) this.cue(this.level === 0 ? T.task.hintSuit : '', 'warn');
      else this.cue(T.task.keep, 'good');
      this.paintToggles();
      if (this.taskT >= cfg.time) this.endTask(true);
    }
    this.updCamera(rawDt);
  }

  private updCamera(dt: number): void {
    const cam = this.kit.camera;
    const phone = window.innerWidth < 760;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    const dist = 10.5 * this.zoom * (phone ? (asp < 0.6 ? 1.75 : 1.4) : 1);
    const yaw = 0.42 + this.yawOff;
    const pitch = clamp(0.1 + this.pitchOff, -0.1, 1.1);
    const look = new THREE.Vector3(0.2, 1.75, 0);
    if (phone) look.y -= dist * 0.025;
    else look.x += dist * 0.12;
    const cp = Math.cos(pitch);
    const want = new THREE.Vector3(look.x + Math.sin(yaw) * cp * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * cp * dist);
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camInit = true;
    } else {
      this.camPos.lerp(want, 1 - Math.exp(-dt * 2.4));
      this.camLook.lerp(look, 1 - Math.exp(-dt * 3.2));
    }
    cam.position.copy(this.camPos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.camLook);
    cam.updateMatrixWorld();
  }

  private installHook(): void {
    window.__fabDust = {
      state: () => {
        let n = 0;
        for (let i = 0; i < MAXP; i++) n += this.alive[i]!;
        return { mode: this.mode, cls: this.cls, flow: this.flowOn, suit: this.suitOn, level: this.level, t: +this.taskT.toFixed(1), landed: this.landed, marks: this.marks.length, airborne: n, calls: (window.__museum?.info() as { calls?: number } | undefined)?.calls ?? -1 };
      },
      cls: (i) => {
        this.cls = clamp(Math.round(i), 0, 3);
        if (this.mode === 'look') this.lookPanel();
      },
      flow: (on) => this.setFlow(on),
      suit: (on) => this.setSuit(on),
      task: (lv) => {
        this.level = lv ? 1 : 0;
        this.startTask();
      },
      drop: () => this.dropOne(),
      speed: (k) => (this.timeMul = Math.max(0.1, k))
    };
  }
}
