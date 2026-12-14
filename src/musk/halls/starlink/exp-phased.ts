// 체험 3 「위상 배열 안테나」(전용 장면): 안테나 16줄이 신호를 조금씩 다른 시각에 보내면 파면이 기울어 빔이 꺾인다.
// 세로 판에 16개 파원의 물결을 셰이더로 겹쳐 그린다(간섭 무늬 = 실제 계산). 지나가는 위성을 빔으로 따라간다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../types';
import type { HallKit } from '../../kit/hallkit';
import { glowSprite, lightCone } from '../../kit/fx';
import { darkMetal, emissive, gloss } from '../../kit/mats';
import { backdrop } from '../../kit/env';
import { sfx } from '../../kit/audio';
import { sunLights } from './earthtex';
import { satellite } from './models';
import { IsoScene } from './iso';
import { TEXT } from './data';

const N = 16;
const D = 0.26; // 안테나 사이 간격 = 파장의 절반
const K = Math.PI / D; // 파수
const OMEGA = Math.PI * 2 * 1.1;
const Y0 = 0.98; // 안테나 윗면 높이
const ARC = 5.8; // 위성이 지나가는 길(반지름)

const WAVE_VS = /* glsl */ `
  varying vec2 vXY;
  void main() {
    vXY = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const WAVE_FS = /* glsl */ `
  uniform float uT; uniform float uPhi; uniform float uK; uniform float uD; uniform float uW; uniform float uOn;
  varying vec2 vXY;
  void main() {
    vec2 p = vXY;
    if (p.y < 0.0) discard;
    float f = 0.0;
    for (int i = 0; i < ${N}; i++) {
      float xi = (float(i) - ${((N - 1) / 2).toFixed(1)}) * uD;
      float r = length(p - vec2(xi, 0.0));
      f += cos(uW * uT - uK * r - uPhi * float(i)) / sqrt(r + 0.25);
    }
    float rc = length(p);
    float fn = f * sqrt(rc + 0.25) / ${N}.0;
    float crest = pow(max(fn, 0.0), 1.6);
    float trough = max(-fn, 0.0);
    vec3 col = vec3(0.25, 0.95, 1.0) * crest * 1.6 + vec3(0.05, 0.18, 0.45) * trough * 0.6;
    float edge = smoothstep(5.0, 3.6, abs(p.x)) * smoothstep(6.8, 5.2, p.y) * smoothstep(0.0, 0.12, p.y);
    gl_FragColor = vec4(col * edge * uOn, 1.0);
  }`;

export class PhasedExp implements Experience {
  private world: THREE.Group | null = null;
  private iso = new IsoScene();
  private x: ExperienceCtx | null = null;
  private waveMat!: THREE.ShaderMaterial;
  private pads!: THREE.InstancedMesh;
  private bars!: THREE.InstancedMesh;
  private beam!: THREE.Mesh;
  private sat = new THREE.Group();
  private ring!: THREE.Mesh;
  private s = 0; // sin(빔 각) = 시간차 상대값
  private auto = false;
  private t = 0;
  private slider: { set(v: number): void } | null = null;
  private mSig: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private status: HTMLElement | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private locked = false;
  private fresh = true;
  private col = new THREE.Color();

  constructor(private kit: HallKit) {}

  private build(): THREE.Group {
    const w = new THREE.Group();
    w.name = 'starlink:phased';
    w.add(backdrop('space', { radius: 120, brightness: 0.42 }));
    w.add(sunLights(new THREE.Vector3(0.3, 0.8, 0.6).normalize(), 2.2));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.9, metalness: 0.1 }));
    ground.rotation.x = -Math.PI / 2;
    w.add(ground);
    // 안테나 판(흰 덮개 + 다리)
    const W = N * D + 0.3;
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 1.3), gloss(0xe9ecf0, 0.35));
    body.position.y = Y0 - 0.06;
    w.add(body);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, Y0 - 0.12, 0.5), darkMetal({ color: 0x3a3f46 }));
      leg.position.set(sx * W * 0.35, (Y0 - 0.12) / 2, 0);
      w.add(leg);
    }
    // 안테나 소자 16줄 × 4칸(빛 = 지금 내보내는 신호의 위상)
    this.pads = new THREE.InstancedMesh(new THREE.BoxGeometry(D * 0.7, 0.02, 0.22), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: 1 }), N * 4);
    const m = new THREE.Matrix4();
    for (let i = 0; i < N; i++)
      for (let j = 0; j < 4; j++) {
        m.makeTranslation((i - (N - 1) / 2) * D, Y0 + 0.01, -0.45 + j * 0.3);
        this.pads.setMatrixAt(i * 4 + j, m);
        this.pads.setColorAt(i * 4 + j, new THREE.Color(0x19c6c0));
      }
    w.add(this.pads);
    // 시간차 막대(앞쪽)
    this.bars = new THREE.InstancedMesh(new THREE.BoxGeometry(D * 0.55, 1, 0.06), emissive(0xffd36a, 2.2), N);
    w.add(this.bars);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.02, 0.08), darkMetal({ color: 0x2a2f37 }));
    rail.position.set(0, Y0 - 0.12, 0.72);
    w.add(rail);
    // 물결 판
    this.waveMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uPhi: { value: 0 }, uK: { value: K }, uD: { value: D }, uW: { value: OMEGA }, uOn: { value: 1 } },
      vertexShader: WAVE_VS,
      fragmentShader: WAVE_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(10, 7, 1, 1).translate(0, 3.5, 0), this.waveMat);
    plane.position.y = Y0;
    plane.renderOrder = 3;
    w.add(plane);
    // 빔(빛 원뿔)
    this.beam = lightCone(ARC * 1.05, 0.55, 0x8ff5ff, 0.4, 0.15);
    this.beam.position.set(0, Y0, 0);
    w.add(this.beam);
    // 위성 길(점선 호)
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 80; i++) {
      const a = -1.15 + (i / 80) * 2.3;
      pts.push(new THREE.Vector3(Math.sin(a) * ARC, Y0 + Math.cos(a) * ARC, 0));
    }
    const path = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0x8ff5ff, dashSize: 0.12, gapSize: 0.12, transparent: true, opacity: 0.45 }));
    path.computeLineDistances();
    w.add(path);
    // 위성
    const s = satellite({ L: 0.5, segs: 4 });
    s.group.position.x = -0.34;
    s.group.rotation.x = 1.1; // 전지판 면이 보는 쪽으로
    this.sat.add(s.group);
    this.sat.add(glowSprite(0xdff8ff, 0.7, 0.5));
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 8, 48), emissive(0x55ff9a, 3));
    this.sat.add(this.ring);
    w.add(this.sat);
    return w;
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    if (!this.world) this.world = this.build();
    this.iso.enter(x, this.world);
    const T = TEXT.phased;
    x.panel.text(T.intro);
    x.panel.choices(
      [T.manual, T.auto],
      (i) => {
        this.auto = i === 1;
        sfx('blip', 0.6);
      },
      this.auto ? 1 : 0
    );
    this.slider = x.panel.slider({ label: T.slider, min: -0.9, max: 0.9, step: 0.01, value: this.s, format: T.delayFmt, ends: T.ends, onInput: (v) => {
      this.s = v;
      this.auto = false;
    } });
    this.card = x.panel.card();
    this.card.set(T.angleFmt(0), T.angle);
    this.fresh = true;
    this.mSig = x.panel.meter(T.signal);
    this.status = x.panel.text('', 'mk-exp-note');
    x.panel.text([T.wave, T.note], 'mk-exp-small');
    x.panel.text(T.unit, 'mk-exp-small');
    // 세로로 좁은 화면(폰)에서는 위성이 지나는 호 양 끝까지 보이게 더 멀리서
    const narrow = this.kit.camera.aspect < 1;
    x.focus(narrow ? { pos: [0.6, 4.6, 20], target: [0, 4.4, 0] } : { pos: [0.6, 3.9, 11], target: [0, 3.3, 0] }, 1.1);
    x.setOrbitLimits(6, narrow ? 24 : 16);
    this.t = 0;
  }

  update(dt: number, t: number): void {
    if (!this.x || !this.world) return;
    this.t += dt;
    const T = TEXT.phased;
    // 위성: 왼쪽 → 오른쪽으로 지나갔다 돌아오기
    const alpha = Math.sin(this.t * 0.22) * 0.95;
    this.sat.position.set(Math.sin(alpha) * ARC, Y0 + Math.cos(alpha) * ARC, 0);
    this.sat.rotation.z = -alpha;
    if (this.auto) {
      this.s += (Math.sin(alpha) - this.s) * Math.min(1, dt * 4);
      this.slider?.set(Math.round(this.s * 100) / 100);
    }
    const phi = Math.PI * this.s;
    this.waveMat.uniforms.uT!.value = t;
    this.waveMat.uniforms.uPhi!.value = phi;
    // 빔 방향
    const th = Math.asin(THREE.MathUtils.clamp(this.s, -1, 1));
    this.beam.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI - th);
    // 소자 빛(위상) · 시간차 막대
    const m = new THREE.Matrix4();
    const minD = Math.min(0, (N - 1) * this.s);
    for (let i = 0; i < N; i++) {
      const b = 0.5 + 0.5 * Math.cos(OMEGA * t - phi * i);
      this.col.setRGB(0.06 + 0.5 * b, 0.35 + 1.4 * b, 0.4 + 1.3 * b);
      for (let j = 0; j < 4; j++) this.pads.setColorAt(i * 4 + j, this.col);
      const delay = i * this.s - minD; // 0 ~ 15×0.9
      const h = 0.04 + (delay / ((N - 1) * 0.9)) * 0.9;
      m.compose(new THREE.Vector3((i - (N - 1) / 2) * D, Y0 - 0.11 + h / 2, 0.72), new THREE.Quaternion(), new THREE.Vector3(1, h, 1));
      this.bars.setMatrixAt(i, m);
    }
    this.pads.instanceColor!.needsUpdate = true;
    this.bars.instanceMatrix.needsUpdate = true;
    // 위성에 닿는 신호(배열 인자)
    const xx = Math.PI * (Math.sin(alpha) - this.s);
    const af = Math.abs(xx) < 1e-4 ? 1 : Math.abs(Math.sin((N * xx) / 2) / (N * Math.sin(xx / 2)));
    this.mSig?.set(af, `${Math.round(af * 100)}%`);
    if (this.card) this.card.el.querySelector('strong')!.textContent = T.angleFmt(THREE.MathUtils.radToDeg(th));
    const lock = af > 0.7;
    if (lock !== this.locked || this.fresh) {
      this.fresh = false;
      this.locked = lock;
      const p = this.status?.querySelector('p');
      if (p) p.textContent = lock ? T.lock : T.lost;
      if (lock) sfx('ok', 0.35);
    }
    const rm = this.ring.material as THREE.MeshStandardMaterial;
    rm.emissive.set(lock ? 0x55ff9a : 0xff6a5a);
    rm.emissiveIntensity = lock ? 3 + Math.sin(t * 6) : 1.2;
    this.ring.rotation.y = t;
  }

  exit(): void {
    this.iso.exit(this.kit);
    this.x = null;
    this.slider = null;
    this.mSig = null;
    this.status = null;
    this.card = null;
  }
}
