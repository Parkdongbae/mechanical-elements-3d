// 체험 1 「연결해 보기」(전용 장면): 두 지점을 고르면 집 안테나 → 위성 →(레이저로 위성끼리) → 지상국 → 인터넷 경로가
// 빛줄기로 이어진다. 위성은 계속 움직이므로 머리 위 위성이 낮아지면 다음 위성이 이어받는다(핸드오버).
// 지구 반지름 4 m, 위성 고도는 실제 비례(550 km → 0.35 m).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { Beam, FlowDots, glowSprite, lightCone } from '../../kit/fx';
import { emissive } from '../../kit/mats';
import { backdrop } from '../../kit/env';
import { sfx } from '../../kit/audio';
import { Earth, llToVec, sunLights, type EarthTextures } from './earthtex';
import { Constellation } from './constellation';
import { GATEWAYS, PLACE_LL } from './geo';
import { gateway } from './models';
import { label } from './exhibits';
import { IsoScene } from './iso';
import { TEXT } from './data';

const RE = 4;
const MIN_EL = Math.sin(THREE.MathUtils.degToRad(25));
const LASER = 1.35; // 위성끼리 레이저가 닿는 거리(월드 m ≈ 2,100 km)
const RADIO = 0x7fe8ff;
const LASER_C = 0xff4fd8;
const GOLD = 0xffcf5a;

function angBetween(a: THREE.Vector3, b: THREE.Vector3): number {
  return Math.acos(THREE.MathUtils.clamp(a.dot(b) / (a.length() * b.length()), -1, 1));
}
/** 땅 위 g 에서 위성 s 가 올려다보이는 정도(sin 고도각) */
function elev(g: THREE.Vector3, s: THREE.Vector3): number {
  const d = tmpA.subVectors(s, g);
  const len = d.length();
  return len > 0 ? d.dot(g) / (len * g.length()) : -1;
}
const tmpA = new THREE.Vector3();

export class ConnectExp implements Experience {
  private world: THREE.Group | null = null;
  private iso = new IsoScene();
  private x: ExperienceCtx | null = null;
  private earth!: Earth;
  private sats!: Constellation;
  private pos!: Float32Array;
  private beams: Beam[] = [];
  private chainGlows: THREE.Sprite[] = [];
  private markerA = new THREE.Group();
  private markerB = new THREE.Group();
  private labelA: THREE.Sprite | null = null;
  private labelB: THREE.Sprite | null = null;
  private gw!: THREE.Group;
  private gwGlow!: THREE.Sprite;
  private fiber: FlowDots | null = null;
  private fiberLine: THREE.Line | null = null;
  private packets: THREE.Sprite[] = [];
  private pathPts: THREE.Vector3[] = [];
  private packetU = 0;
  private from = 2;
  private to = 0;
  private A = new THREE.Vector3();
  private B = new THREE.Vector3();
  private G = new THREE.Vector3();
  private cur = -1;
  private handovers = 0;
  private toasted = false;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private lastSummary = '';
  private speed = 1;
  private sun = new THREE.Vector3(1, 0.3, 0.4).normalize();
  private sunL!: THREE.Group;

  constructor(private kit: HallKit, private tex: EarthTextures) {}

  private build(): THREE.Group {
    const w = new THREE.Group();
    w.name = 'starlink:connect';
    w.add(backdrop('space', { radius: 160, brightness: 0.55 }));
    this.sunL = sunLights(this.sun, 2.2);
    w.add(this.sunL);
    this.earth = new Earth(RE, this.tex, { seg: 160, night: 1.5 });
    w.add(this.earth.group);
    this.sats = new Constellation(RE, { shells: [0, 2, 3], density: 1, size: 0.05, minPx: 2.4, maxPx: 8, period: 80 });
    this.earth.group.add(this.sats.group);
    this.pos = new Float32Array(this.sats.count * 3);
    // 지상국(학습용 예시 자리) — 작은 금빛 점
    const gm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 10), emissive(GOLD, 2.2), GATEWAYS.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    GATEWAYS.forEach(([lo, la], i) => {
      const p = llToVec(lo, la, RE + 0.02);
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
      m.compose(p, q, new THREE.Vector3(1, 1, 1));
      gm.setMatrixAt(i, m);
    });
    gm.instanceMatrix.needsUpdate = true;
    this.earth.group.add(gm);
    this.gw = gateway(0.26);
    this.earth.group.add(this.gw);
    this.gwGlow = glowSprite(GOLD, 0.5, 0.8);
    this.earth.group.add(this.gwGlow);
    // 장소 표시(빛 고리 + 빛기둥)
    const marker = (g: THREE.Group, c: number): void => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 8, 40), emissive(c, 4));
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      const pillar = lightCone(0.5, 0.05, c, 0.6, 0.01);
      pillar.rotation.x = Math.PI;
      g.add(pillar);
      g.add(glowSprite(c, 0.35, 0.9));
      this.earth.group.add(g);
    };
    marker(this.markerA, RADIO);
    marker(this.markerB, GOLD);
    for (let i = 0; i < 22; i++) {
      const b = new Beam(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), { radius: 0.014, color: RADIO, pulse: 2.2 });
      b.visible = false;
      this.earth.group.add(b);
      this.beams.push(b);
    }
    for (let i = 0; i < 20; i++) {
      const s = glowSprite(0xffffff, 0.22, 0.9);
      s.visible = false;
      this.earth.group.add(s);
      this.chainGlows.push(s);
    }
    for (let i = 0; i < 3; i++) {
      const p = glowSprite(0xffffff, 0.28, 1);
      this.earth.group.add(p);
      this.packets.push(p);
    }
    return w;
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.world) this.world = this.build();
    this.iso.enter(x, this.world);
    const T = TEXT.connect;
    x.panel.text(T.intro);
    x.panel.text(T.from, 'mk-exp-small');
    x.panel.choices(T.places, (i) => this.pick(i, this.to), this.from);
    x.panel.text(T.to, 'mk-exp-small');
    x.panel.choices(T.places, (i) => this.pick(this.from, i), this.to);
    const leg = document.createElement('div');
    leg.className = 'mk-exp-text mk-exp-small';
    leg.innerHTML = T.legend.map(([c]) => `<p><i style="display:inline-block;width:22px;height:4px;border-radius:2px;margin-right:8px;vertical-align:middle;background:${c};box-shadow:0 0 6px ${c}"></i><span></span></p>`).join('');
    leg.querySelectorAll('span').forEach((s, i) => (s.textContent = T.legend[i]![1]));
    x.panel.body.appendChild(leg);
    this.card = x.panel.card();
    x.panel.slider({ label: T.speed, min: 0.25, max: 3, step: 0.25, value: this.speed, format: (v) => `${v}×`, ends: T.speedEnds, onInput: (v) => (this.speed = v) });
    x.panel.text([T.laserNote, T.handNote], 'mk-exp-note');
    x.panel.text(T.gatewayNote, 'mk-exp-small');
    this.handovers = 0;
    this.pick(this.from, this.to, true);
  }

  private pick(from: number, to: number, first = false): void {
    const x = this.x;
    if (!x) return;
    if (from === to) {
      x.kit.toast(TEXT.connect.same, 'warn', 1800);
    }
    this.from = from;
    this.to = to;
    const [la, pa] = PLACE_LL[from]!;
    const [lb, pb] = PLACE_LL[to]!;
    llToVec(la, pa, RE, this.A);
    llToVec(lb, pb, RE, this.B);
    // 받는 곳에서 가장 가까운 지상국
    let best = 0;
    let bd = Infinity;
    const v = new THREE.Vector3();
    GATEWAYS.forEach(([lo, lat], i) => {
      const d = angBetween(llToVec(lo, lat, RE, v), this.B);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    llToVec(GATEWAYS[best]![0], GATEWAYS[best]![1], RE, this.G);
    const up = new THREE.Vector3(0, 1, 0);
    const place = (g: THREE.Object3D, p: THREE.Vector3, lift = 0.01): void => {
      const n = p.clone().normalize();
      g.position.copy(n).multiplyScalar(RE + lift);
      g.quaternion.setFromUnitVectors(up, n);
    };
    place(this.markerA, this.A);
    place(this.markerB, this.B);
    place(this.gw, this.G, 0.005);
    this.gwGlow.position.copy(this.G).normalize().multiplyScalar(RE + 0.1);
    // 이름표
    for (const l of [this.labelA, this.labelB]) if (l) {
      l.removeFromParent();
      l.geometry.dispose();
      (l.material as THREE.SpriteMaterial).map?.dispose();
      (l.material as THREE.Material).dispose();
    }
    this.labelA = label(TEXT.connect.places[from]!, 0.2, '#bff8ff');
    this.labelA.position.copy(this.A).normalize().multiplyScalar(RE + 0.7);
    this.labelB = label(TEXT.connect.places[to]!, 0.2, '#ffe7a8');
    this.labelB.position.copy(this.B).normalize().multiplyScalar(RE + 0.7);
    this.earth.group.add(this.labelA, this.labelB);
    // 지상국 → 받는 곳: 땅 위 큰 원 길(인터넷 선)
    if (this.fiber) {
      this.fiber.removeFromParent();
      this.fiber.geometry.dispose();
      (this.fiber.material as THREE.Material).dispose();
      this.fiber = null;
    }
    if (this.fiberLine) {
      this.fiberLine.removeFromParent();
      this.fiberLine.geometry.dispose();
      (this.fiberLine.material as THREE.Material).dispose();
      this.fiberLine = null;
    }
    const ga = this.G.clone().normalize();
    const gb = this.B.clone().normalize();
    const ang = angBetween(ga, gb);
    const pts: THREE.Vector3[] = [];
    const n = Math.max(2, Math.ceil(ang / 0.02));
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const p = ang < 1e-4 ? ga.clone() : ga.clone().multiplyScalar(Math.sin((1 - k) * ang) / Math.sin(ang)).add(gb.clone().multiplyScalar(Math.sin(k * ang) / Math.sin(ang)));
      pts.push(p.normalize().multiplyScalar(RE + 0.02 + Math.sin(k * Math.PI) * Math.min(0.25, ang * 0.4)));
    }
    if (pts.length >= 2 && ang > 0.002) {
      const curve = new THREE.CatmullRomCurve3(pts);
      this.fiber = new FlowDots(curve, { count: Math.max(6, Math.round(ang * 60)), color: GOLD, size: 0.07, speed: 0.8 });
      this.earth.group.add(this.fiber);
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      this.fiberLine = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.earth.group.add(this.fiberLine);
    }
    this.fiberPts = pts;
    // 카메라: 두 곳 사이 위에서
    const a = this.A.clone().normalize();
    const b = this.B.clone().normalize();
    const mid = a.clone().add(b);
    if (mid.lengthSq() < 0.05) mid.copy(a).add(new THREE.Vector3(0, 1, 0).cross(a).normalize().multiplyScalar(0.8));
    mid.normalize();
    const span = angBetween(a, b);
    const dist = RE * (2.3 + (span / Math.PI) * 1.5);
    const right = new THREE.Vector3(0, 1, 0).cross(mid).normalize();
    const camPos = mid.clone().multiplyScalar(dist).add(new THREE.Vector3(0, RE * 0.25, 0));
    x.focus({ pos: [camPos.x, camPos.y, camPos.z], target: [mid.x * RE * 0.3, mid.y * RE * 0.3, mid.z * RE * 0.3] }, first ? 1.2 : 1.0);
    x.setOrbitLimits(RE * 1.5, RE * 4.6);
    // 해: 보는 쪽이 낮이 되게(옆으로 조금 비껴 밤낮 경계가 가장자리에 보이게)
    this.sun.copy(mid).addScaledVector(right, 0.75).add(new THREE.Vector3(0, 0.3, 0)).normalize();
    this.earth.setSun(this.sun);
    this.sats.setSun(this.sun);
    this.sunL.children.forEach((c) => {
      if ((c as THREE.DirectionalLight).isDirectionalLight) c.position.copy(this.sun).multiplyScalar(30);
    });
    this.cur = -1;
    this.handovers = 0;
    if (!first) sfx('blip', 0.7);
  }
  private fiberPts: THREE.Vector3[] = [];

  private satP(i: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.pos[i * 3]!, this.pos[i * 3 + 1]!, this.pos[i * 3 + 2]!);
  }

  update(dt: number, t: number): void {
    if (!this.x || !this.world) return;
    const S = this.sats;
    S.timeScale = this.speed;
    S.update(dt, this.kit.renderer);
    const v = new THREE.Vector3();
    for (let i = 0; i < S.count; i++) {
      S.position(i, v);
      this.pos[i * 3] = v.x;
      this.pos[i * 3 + 1] = v.y;
      this.pos[i * 3 + 2] = v.z;
    }
    // 1) 보내는 곳 머리 위 위성(핸드오버)
    const p = new THREE.Vector3();
    if (this.cur >= 0 && elev(this.A, this.satP(this.cur, p)) < MIN_EL) {
      this.cur = -1;
      this.handovers++;
      sfx('blip', 0.5);
      if (!this.toasted) {
        this.toasted = true;
        this.x.kit.toast(TEXT.connect.handoverToast, 'info', 2200);
      }
    }
    if (this.cur < 0) {
      let best = -1;
      let be = MIN_EL;
      for (let i = 0; i < S.count; i++) {
        const e = elev(this.A, this.satP(i, p));
        if (e > be) {
          be = e;
          best = i;
        }
      }
      this.cur = best;
    }
    // 2) 레이저로 지상국 쪽으로 넘기기
    const chain: number[] = [];
    if (this.cur >= 0) {
      chain.push(this.cur);
      const inChain = new Set(chain);
      let c = this.cur;
      const cp = new THREE.Vector3();
      for (let step = 0; step < 18; step++) {
        this.satP(c, cp);
        if (elev(this.G, cp) > MIN_EL) break;
        let best = -1;
        let bd = angBetween(cp, this.G) - 0.01;
        for (let j = 0; j < S.count; j++) {
          if (inChain.has(j)) continue;
          this.satP(j, p);
          if (p.distanceToSquared(cp) > LASER * LASER) continue;
          const d = angBetween(p, this.G);
          if (d < bd) {
            bd = d;
            best = j;
          }
        }
        if (best < 0) break;
        chain.push(best);
        inChain.add(best);
        c = best;
      }
    }
    S.highlight(this.cur);
    // 3) 빛줄기
    let bi = 0;
    const use = (a: THREE.Vector3, b: THREE.Vector3, color: number): void => {
      const beam = this.beams[bi++];
      if (!beam) return;
      beam.visible = true;
      beam.setEnds(a, b);
      ((beam.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color).set(color);
      beam.update(dt, t);
    };
    const path: THREE.Vector3[] = [this.A.clone()];
    const last = new THREE.Vector3();
    if (chain.length) {
      const s0 = this.satP(chain[0]!, new THREE.Vector3());
      use(this.A, s0, RADIO);
      path.push(s0.clone());
      for (let k = 1; k < chain.length; k++) {
        const a = this.satP(chain[k - 1]!, new THREE.Vector3());
        const b = this.satP(chain[k]!, new THREE.Vector3());
        use(a, b, LASER_C);
        path.push(b.clone());
      }
      this.satP(chain[chain.length - 1]!, last);
      use(last, this.G, RADIO);
      path.push(this.G.clone());
    }
    for (; bi < this.beams.length; bi++) this.beams[bi]!.visible = false;
    for (const q of this.fiberPts) path.push(q);
    path.push(this.B.clone());
    this.chainGlows.forEach((g, i) => {
      const id = chain[i];
      g.visible = id !== undefined;
      if (id !== undefined) {
        this.satP(id, g.position);
        g.material.color.set(i === 0 ? 0xffd36a : 0xffb0f0);
        g.scale.setScalar(i === 0 ? 0.34 : 0.24);
      }
    });
    // 4) 데이터 빛(경로를 따라 달리는 점 3개)
    this.pathPts = path;
    let L = 0;
    for (let i = 1; i < path.length; i++) L += path[i]!.distanceTo(path[i - 1]!);
    this.packetU = (this.packetU + dt * 2.2) % Math.max(0.01, L);
    this.packets.forEach((pk, k) => {
      pk.visible = chain.length > 0;
      this.along((this.packetU + (k * L) / 3) % L, pk.position);
    });
    this.fiber?.update(dt);
    const lasers = Math.max(0, chain.length - 1);
    const sum = `${lasers}|${this.handovers}|${chain.length > 0}`;
    if (sum !== this.lastSummary && this.card) {
      this.lastSummary = sum;
      this.card.set(TEXT.connect.hops(lasers), TEXT.connect.route, TEXT.connect.handover(this.handovers));
    }
    (this.gwGlow.material as THREE.SpriteMaterial).opacity = 0.6 + 0.3 * Math.sin(t * 4);
  }

  private along(u: number, out: THREE.Vector3): void {
    const P = this.pathPts;
    let acc = 0;
    for (let i = 1; i < P.length; i++) {
      const d = P[i]!.distanceTo(P[i - 1]!);
      if (acc + d >= u) {
        out.lerpVectors(P[i - 1]!, P[i]!, d > 0 ? (u - acc) / d : 0);
        return;
      }
      acc += d;
    }
    out.copy(P[P.length - 1] ?? out);
  }

  exit(): void {
    this.iso.exit(this.kit);
    this.x = null;
    this.card = null;
    this.lastSummary = '';
  }
}
