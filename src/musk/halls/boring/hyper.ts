// 전시대 5: 하이퍼루프 구상(2013) — 진공에 가까운 관 안을 달리는 탑승체를 그림으로 보여 주는 「구상」 전시.
// 관 속 공기의 양 슬라이더: 공기가 많으면 알갱이가 가득하고 탑승체가 느리다, 뽑을수록 저항이 줄어 빨라진다(그림으로 본 크기).
// 아직 실제 노선이 없다는 것과 베이거스 루프와 다르다는 것을 글과 표지로 분명히 한다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { darkMetal, emissive, glass, gloss } from '../../kit/mats';
import { textSprite } from '../../kit/text';
import { sfx } from '../../kit/audio';
import { TEXT } from './data';
import { mergeStatic } from '../../kit/merge';
import { ORANGE } from './consts';

const TUBE_R = 0.2;
const TUBE_LEN = 2.3;
const N_AIR = 260;

export interface HyperModel {
  object: THREE.Group;
  setAir(a: number): void;
  tick(dt: number, t: number): void;
  speedK(): number;
}

function podGeometry(): THREE.BufferGeometry {
  // 유선형 탑승체(축 = x): 앞이 뾰족하고 뒤가 둥글다
  const pts: THREE.Vector2[] = [];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = -0.36 + t * 0.72;
    const r = 0.095 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.97 + 0.015)), 0.62) * (t > 0.6 ? 1 - (t - 0.6) * 0.3 : 1);
    pts.push(new THREE.Vector2(Math.max(0.002, r), x));
  }
  const g = new THREE.LatheGeometry(pts, 28);
  g.rotateZ(-Math.PI / 2);
  return g;
}

export function buildHyperModel(): HyperModel {
  const g = new THREE.Group();
  // 받침 기둥과 관
  const baseY = 0.34 + TUBE_R + 0.06;
  const tube = new THREE.Group();
  tube.position.y = baseY;
  g.add(tube);
  const glassMat = glass(0x9fc4ff, 0.2);
  const metalA = darkMetal({ color: 0x59626d });
  const metalB = darkMetal({ color: 0x3a424c });
  const metalC = darkMetal();
  const glowB = emissive(0x7fb2ff, 4);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(TUBE_R, TUBE_R, TUBE_LEN, 36, 1, true), glassMat);
  shell.rotation.z = Math.PI / 2;
  tube.add(shell);
  for (const sx of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.TorusGeometry(TUBE_R, 0.018, 8, 40), metalA);
    cap.rotation.y = Math.PI / 2;
    cap.position.x = sx * (TUBE_LEN / 2);
    tube.add(cap);
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(TUBE_R - 0.015, 0.006, 6, 40), glowB);
    glowRing.rotation.y = Math.PI / 2;
    glowRing.position.x = sx * (TUBE_LEN / 2 - 0.03);
    tube.add(glowRing);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, baseY - 0.02, 0.12), metalC);
    leg.position.set(sx * (TUBE_LEN / 2 - 0.35), -(baseY - 0.02) / 2 - TUBE_R * 0.5 + 0.01, 0);
    tube.add(leg);
  }
  // 이음 고리
  for (let i = -3; i <= 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(TUBE_R + 0.003, 0.006, 6, 36), metalB);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = i * 0.33;
    tube.add(ring);
  }
  // 바닥 레일 띠
  const rail = new THREE.Mesh(new THREE.BoxGeometry(TUBE_LEN - 0.1, 0.012, 0.06), emissive(0x7fb2ff, 2.2));
  rail.position.y = -TUBE_R + 0.03;
  tube.add(rail);
  // 탑승체
  const podMat = gloss(0xeef2f6, 0.16);
  const pod = new THREE.Group();
  const body = new THREE.Mesh(podGeometry(), podMat);
  pod.add(body);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0955, 0.0955, 0.2, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0x0a0f16 }));
  stripe.rotation.z = Math.PI / 2;
  stripe.position.x = 0.12;
  pod.add(stripe);
  const winMat = new THREE.MeshBasicMaterial({ color: 0x1b2a3c });
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.004), winMat);
    w.position.set(-0.2 + i * 0.1, 0.045, 0.092);
    pod.add(w);
  }
  const noseGlow = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), emissive(0x9fd0ff, 6));
  noseGlow.position.set(0.36, 0, 0);
  pod.add(noseGlow);
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.05, 0.6, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fb2ff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  trail.rotation.z = Math.PI / 2;
  trail.position.x = -0.62;
  pod.add(trail);
  tube.add(pod);
  // 공기 알갱이(Points 하나)
  const pos = new Float32Array(N_AIR * 3);
  const home = new Float32Array(N_AIR * 3);
  const ph = new Float32Array(N_AIR);
  for (let i = 0; i < N_AIR; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * (TUBE_R - 0.02);
    home[i * 3] = (Math.random() - 0.5) * (TUBE_LEN - 0.1);
    home[i * 3 + 1] = Math.cos(a) * r;
    home[i * 3 + 2] = Math.sin(a) * r;
    ph[i] = Math.random() * 6.28;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const airMat = new THREE.PointsMaterial({ color: 0xcfe4ff, size: 0.022, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
  const air = new THREE.Points(geo, airMat);
  air.frustumCulled = false;
  tube.add(air);
  // 「구상」 이름표
  const tag = textSprite(TEXT.hyper.tag, 0.12, { size: 80, bg: 'rgba(8,10,14,0.82)', color: '#ffd08a', glow: '#f08a24', pad: 26, radius: 28, weight: 900 });
  tag.position.set(0, baseY + 0.45, 0);
  g.add(tag);
  const sub = textSprite(TEXT.hyper.noLine, 0.07, { size: 54, bg: 'rgba(8,10,14,0.7)', color: '#e9edf2', pad: 18, radius: 20, weight: 700 });
  sub.position.set(0, baseY + 0.32, 0);
  g.add(sub);
  mergeStatic(g, [pod, air]);
  let airK = 1;
  let phase = 0;
  const model: HyperModel = {
    object: g,
    setAir(a: number): void {
      airK = a;
      geo.setDrawRange(0, Math.round(N_AIR * a));
      airMat.opacity = 0.35 + 0.5 * a;
    },
    speedK(): number {
      return 0.12 + 0.88 * Math.pow(1 - airK, 0.85);
    },
    tick(dt: number, t: number): void {
      const v = model.speedK();
      phase = (phase + dt * (0.1 + v * 0.55)) % 1;
      const fade = Math.min(1, phase / 0.08) * Math.min(1, (1 - phase) / 0.08);
      pod.position.x = (phase - 0.5) * (TUBE_LEN - 0.9) * 1.0;
      pod.scale.setScalar(Math.max(0.001, fade));
      trail.visible = v > 0.35;
      (trail.material as THREE.MeshBasicMaterial).opacity = 0.05 + 0.22 * v;
      // 공기 알갱이: 제자리에서 떨리고, 탑승체가 지나가면 밀려난다
      const n = Math.round(N_AIR * airK);
      for (let i = 0; i < n; i++) {
        const hx = home[i * 3]!;
        let dx = 0;
        let dy = 0;
        let dz = 0;
        const rel = hx - pod.position.x;
        if (rel > -0.05 && rel < 0.35) {
          const k = (1 - rel / 0.35) * 0.5 * airK;
          const yy = home[i * 3 + 1]!;
          const zz = home[i * 3 + 2]!;
          const l = Math.hypot(yy, zz) + 0.02;
          dy = (yy / l) * k * 0.08;
          dz = (zz / l) * k * 0.08;
          dx = k * 0.04;
        }
        pos[i * 3] = hx + Math.sin(t * 2.2 + ph[i]!) * 0.012 + dx;
        pos[i * 3 + 1] = home[i * 3 + 1]! + Math.cos(t * 1.7 + ph[i]! * 1.3) * 0.012 + dy;
        pos[i * 3 + 2] = home[i * 3 + 2]! + Math.sin(t * 1.9 + ph[i]! * 0.7) * 0.012 + dz;
      }
      geo.attributes.position!.needsUpdate = true;
    }
  };
  model.setAir(1);
  void ORANGE;
  return model;
}

export class HyperExperience implements Experience {
  private air = 1;
  private ui: {
    status: HTMLElement;
    mAir: ReturnType<ExperienceCtx['panel']['meter']>;
    mSpeed: ReturnType<ExperienceCtx['panel']['meter']>;
  } | null = null;
  private last = '';

  constructor(
    private kit: HallKit,
    private model: HyperModel,
    private world: THREE.Object3D
  ) {}

  enter(x: ExperienceCtx): void {
    const T = TEXT.hyper;
    x.panel.title(TEXT.names.hyper, T.tag);
    x.panel.text(T.intro);
    x.panel.text(T.principle);
    const st = x.panel.text('', 'mk-exp-note');
    x.panel.slider({ label: T.slider, min: 0, max: 100, step: 1, value: 100, format: T.pct, ends: T.ends, onInput: (v) => this.set(v / 100) });
    this.ui = { status: st, mAir: x.panel.meter(T.meterAir), mSpeed: x.panel.meter(T.meterSpeed) };
    x.panel.text(T.note, 'mk-exp-note');
    x.panel.text(T.compare, 'mk-exp-note');
    const w = new THREE.Vector3();
    this.world.getWorldPosition(w);
    x.focus({ pos: [w.x + 0.15, w.y + 1.0, w.z + 2.6], target: [w.x, w.y + 0.62, w.z] }, 1.0);
    x.setOrbitLimits(1.4, 4.5);
    this.air = 1;
    this.set(1, true);
  }

  private set(a: number, first = false): void {
    this.air = a;
    this.model.setAir(a);
    const ui = this.ui;
    if (!ui) return;
    const T = TEXT.hyper;
    const v = this.model.speedK();
    ui.mAir.set(a * a * (0.3 + 0.7 * v) + a * 0.1, '');
    ui.mSpeed.set(v, '');
    const msg = a > 0.66 ? T.states.full : a > 0.2 ? T.states.mid : T.states.low;
    if (msg !== this.last) {
      this.last = msg;
      ui.status.textContent = msg;
      if (!first) sfx('blip', 0.5);
    }
    void this.kit;
  }

  update(): void {
    const ui = this.ui;
    if (!ui) return;
    // 속도 막대는 모형의 값을 그대로 따른다
    const v = this.model.speedK();
    ui.mSpeed.set(v, '');
    ui.mAir.set(this.air * this.air * (0.3 + 0.7 * v) + this.air * 0.1, '');
  }

  exit(): void {
    this.model.setAir(1);
    this.ui = null;
    this.last = '';
  }
}
