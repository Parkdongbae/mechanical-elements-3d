// 체험 2 「높이와 지연」(전용 장면): 고도 슬라이더(약 550 km ↔ 약 36,000 km).
// 화면에서 실제로 계산한다: 왕복 거리 = 고도 × 4(집 → 위성 → 지상국 → 위성 → 집, 바로 위에 있을 때) ÷ 빛의 속도(약 30만 km/s).
// 한 위성이 덮는 넓이 = 지구 위 구 모자 넓이(땅에서 25°보다 높이 보이는 곳), 필요한 위성 수 = 지구 겉넓이 ÷ 그 넓이 × 1.21(원이 겹치는 몫).
// 지구와 높이는 같은 비율(지구 반지름 1.3 m).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { Beam, glowSprite } from '../../kit/fx';
import { emissive } from '../../kit/mats';
import { backdrop } from '../../kit/env';
import { sfx } from '../../kit/audio';
import { Earth, llToVec, sunLights, type EarthTextures } from './earthtex';
import { EARTH_KM } from './constellation';
import { satellite } from './models';
import { label } from './exhibits';
import { IsoScene } from './iso';
import { TEXT } from './data';

const R = 1.3;
const C_KM_S = 300000;
const MIN_ELEV = THREE.MathUtils.degToRad(25);
const H_MIN = 550;
const H_MAX = 36000;
const SLOW = 10;

/** 슬라이더 0~100 → 고도 km(로그 눈금) */
const altOf = (v: number): number => H_MIN * Math.pow(H_MAX / H_MIN, v / 100);
const valOf = (h: number): number => (Math.log(h / H_MIN) / Math.log(H_MAX / H_MIN)) * 100;

export function latencyMath(h: number): { rttKm: number; rttMs: number; lambda: number; area: number; need: number } {
  const lambda = Math.acos((EARTH_KM * Math.cos(MIN_ELEV)) / (EARTH_KM + h)) - MIN_ELEV;
  const area = 2 * Math.PI * EARTH_KM * EARTH_KM * (1 - Math.cos(lambda));
  const need = Math.ceil(((4 * Math.PI * EARTH_KM * EARTH_KM) / area) * 1.21);
  const rttKm = h * 4;
  return { rttKm, rttMs: (rttKm / C_KM_S) * 1000, lambda, area, need };
}

export class LatencyExp implements Experience {
  private world: THREE.Group | null = null;
  private iso = new IsoScene();
  private x: ExperienceCtx | null = null;
  private earth!: Earth;
  private sat = new THREE.Group();
  private capMesh!: THREE.Mesh;
  private cone!: THREE.Mesh;
  private up!: Beam;
  private down!: Beam;
  private pulse!: THREE.Sprite;
  private home = new THREE.Vector3(0, R, 0);
  private gw = new THREE.Vector3();
  private h = H_MIN;
  private playT = -1;
  private cardRtt: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private mArea: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private mNeed: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private note: HTMLElement | null = null;
  private slider: { set(v: number): void } | null = null;
  private watch = 0;

  constructor(private kit: HallKit, private tex: EarthTextures) {}

  private build(): THREE.Group {
    const w = new THREE.Group();
    w.name = 'starlink:latency';
    w.add(backdrop('space', { radius: 150, brightness: 0.5 }));
    const sun = new THREE.Vector3(0.55, 0.45, 0.7).normalize();
    w.add(sunLights(sun, 2.4));
    this.earth = new Earth(R, this.tex, { seg: 128, night: 1.5 });
    // 서울이 꼭대기(+y)에 오게 돌린다
    const seoul = llToVec(126.98, 37.57).normalize();
    this.earth.spin.quaternion.setFromUnitVectors(seoul, new THREE.Vector3(0, 1, 0));
    this.earth.setSun(sun);
    w.add(this.earth.group);
    // 지상국: 꼭대기에서 동쪽으로 약 4°
    const a = THREE.MathUtils.degToRad(4);
    this.gw.set(Math.sin(a) * R, Math.cos(a) * R, 0);
    const mk = (p: THREE.Vector3, c: number): void => {
      const s = glowSprite(c, 0.16, 0.95);
      s.position.copy(p).multiplyScalar(1.01);
      w.add(s);
    };
    mk(this.home, 0x7fe8ff);
    mk(this.gw, 0xffcf5a);
    // 덮는 땅(구 모자)과 원뿔
    const capM = new THREE.MeshBasicMaterial({ color: 0x19c6c0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
    this.capMesh = new THREE.Mesh(new THREE.SphereGeometry(R * 1.004, 64, 12, 0, Math.PI * 2, 0, 0.1), capM);
    w.add(this.capMesh);
    const coneM = new THREE.MeshBasicMaterial({ color: 0x8ff5ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.cone = new THREE.Mesh(new THREE.CylinderGeometry(0, 1, 1, 64, 1, true), coneM);
    w.add(this.cone);
    // 위성
    const s = satellite({ L: 0.32, segs: 4 });
    s.group.position.x = -0.22;
    this.sat.add(s.group);
    this.sat.add(glowSprite(0xdff8ff, 0.4, 0.5));
    w.add(this.sat);
    // 기준 궤도(저궤도·정지궤도 고리)
    const ringAt = (hkm: number, c: number): THREE.Mesh => {
      const rr = R * (1 + hkm / EARTH_KM);
      const m = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.006 + rr * 0.0015, 6, 256), emissive(c, 1.8));
      w.add(m); // 위성이 지나는 세로 면(x-y)의 궤도
      return m;
    };
    ringAt(H_MIN, 0xdff8ff);
    const geoRing = ringAt(H_MAX, 0xffd36a);
    void geoRing;
    const l1 = label(TEXT.latency.leo, 0.16, '#bff8ff');
    l1.position.set(-R * 1.25, R * 0.25, 0);
    w.add(l1);
    const l2 = label(TEXT.latency.geo, 0.4, '#ffe7a8');
    l2.position.set(-R * (1 + H_MAX / EARTH_KM) * 0.72, R * (1 + H_MAX / EARTH_KM) * 0.72, 0);
    w.add(l2);
    this.up = new Beam(this.home, new THREE.Vector3(0, 2, 0), { radius: 0.01, color: 0x7fe8ff, pulse: 0 });
    this.down = new Beam(this.gw, new THREE.Vector3(0, 2, 0), { radius: 0.01, color: 0xffcf5a, pulse: 0 });
    this.up.opacity = 0.35;
    this.down.opacity = 0.35;
    w.add(this.up, this.down);
    this.pulse = glowSprite(0xffffff, 0.3, 1);
    this.pulse.visible = false;
    w.add(this.pulse);
    return w;
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.world) this.world = this.build();
    this.iso.enter(x, this.world, 600);
    const T = TEXT.latency;
    x.panel.text(T.intro);
    this.slider = x.panel.slider({ label: T.slider, min: 0, max: 100, step: 0.5, value: valOf(this.h), format: (v) => T.km(altOf(v)), ends: T.ends, onInput: (v) => this.setAlt(altOf(v)) });
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    x.panel.body.appendChild(row);
    row.append(
      x.panel.button(T.presets[0]!, () => this.jump(H_MIN)),
      x.panel.button(T.presets[1]!, () => this.jump(H_MAX))
    );
    this.cardRtt = x.panel.card();
    this.mArea = x.panel.meter(T.area);
    this.mNeed = x.panel.meter(T.need);
    x.panel.button(T.play, () => this.play(), true);
    this.note = x.panel.text(T.slow, 'mk-exp-small');
    x.panel.text([T.formula, T.real], 'mk-exp-note');
    x.panel.text([T.trade, T.real2, T.assume], 'mk-exp-small');
    this.setAlt(this.h, true);
    this.play();
  }

  private jump(h: number): void {
    this.slider?.set(valOf(h));
    this.setAlt(h);
    this.play();
  }

  private setAlt(h: number, first = false): void {
    const x = this.x;
    if (!x) return;
    this.h = h;
    const m = latencyMath(h);
    const rr = R * (1 + h / EARTH_KM);
    this.sat.position.set(0, rr, 0);
    this.sat.scale.setScalar(0.35 + (valOf(h) / 100) * 3.5); // 멀리 있어도 보이게(크기만 키움)
    // 덮는 땅
    this.capMesh.geometry.dispose();
    this.capMesh.geometry = new THREE.SphereGeometry(R * 1.004, 64, 12, 0, Math.PI * 2, 0, m.lambda);
    const rb = R * Math.sin(m.lambda);
    const yb = R * Math.cos(m.lambda);
    this.cone.scale.set(rb, rr - yb, rb);
    this.cone.position.set(0, (rr + yb) / 2, 0);
    this.up.setEnds(this.home, this.sat.position);
    this.down.setEnds(this.sat.position, this.gw);
    const T = TEXT.latency;
    this.cardRtt?.set(T.ms(m.rttMs), T.cardRtt, T.rttNote(m.rttKm));
    const maxArea = latencyMath(H_MAX).area;
    this.mArea?.set(m.area / maxArea, T.areaFmt(m.area));
    const maxNeed = latencyMath(H_MIN).need;
    this.mNeed?.set(m.need / maxNeed, T.needFmt(m.need));
    // 카메라: 지구와 위성이 함께 보이게(높을수록 멀리)
    const k = valOf(h) / 100;
    const ty = THREE.MathUtils.lerp(R * 0.6, rr * 0.5, k);
    const dist = THREE.MathUtils.lerp(R * 2.9, rr * 1.85, k);
    const el = THREE.MathUtils.lerp(0.75, 0.12, k);
    x.focus({ pos: [dist * 0.36, ty + dist * el, dist * 0.8], target: [0, ty, 0] }, first ? 1.1 : 0.35);
    x.setOrbitLimits(dist * 0.6, dist * 1.6);
    this.playT = -1;
    this.pulse.visible = false;
  }

  private play(): void {
    this.playT = 0;
    this.watch = 0;
    this.pulse.visible = true;
    sfx('blip', 0.6);
  }

  update(dt: number, t: number): void {
    if (!this.x || !this.world) return;
    this.earth.tickClouds(dt);
    this.sat.rotation.y = t * 0.3;
    if (this.playT >= 0) {
      const m = latencyMath(this.h);
      // 화면 시간 = 실제 시간 × SLOW
      this.playT += dt;
      const real = this.playT / SLOW; // 실제 흐른 초
      const total = m.rttMs / 1000;
      const k = Math.min(1, real / total);
      // 네 구간(집→위성→지상국→위성→집)
      const seg = Math.min(3, Math.floor(k * 4));
      const f = k * 4 - seg;
      const s = this.sat.position;
      const [a, b] = seg === 0 ? [this.home, s] : seg === 1 ? [s, this.gw] : seg === 2 ? [this.gw, s] : [s, this.home];
      this.pulse.position.lerpVectors(a, b, f);
      this.pulse.scale.setScalar(0.12 + 0.05 * Math.sin(t * 20));
      this.watch = real * 1000;
      if (this.cardRtt) {
        const T = TEXT.latency;
        this.cardRtt.el.querySelector('strong')!.textContent = T.ms(Math.min(this.watch, m.rttMs));
      }
      if (k >= 1) {
        this.playT = -1;
        this.pulse.visible = false;
        sfx('ok', 0.4);
      }
    }
    this.up.update(dt, t);
    this.down.update(dt, t);
    void this.note;
  }

  exit(): void {
    this.iso.exit(this.kit);
    this.x = null;
    this.cardRtt = null;
    this.mArea = this.mNeed = null;
    this.slider = null;
    this.note = null;
  }
}
