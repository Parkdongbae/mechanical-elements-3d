// 「카메라 8개」: 실물 크기 차 + 바닥에 시야 부채꼴 8개 + 동쪽 벽 「카메라가 본 화면」 8칸.
// 화면은 차에 단 작은 카메라로 이 전시장을 실제로 그린다(렌더 타깃). 한 장면에 1~2개씩 돌아가며 새로 그린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { darkMetal } from '../../../kit/mats';
import { css, roundRect } from '../../../kit/text';
import { sfx } from '../../../kit/audio';
import { carFleet } from './carinst';
import { AUTO } from './data';
import { font } from './uikit';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const C = AUTO.cams;
const N = 8;
const COLORS = [0xff5a5a, 0xffa23a, 0xffe14a, 0x5fd7ff, 0x5f8dff, 0x7dff8a, 0x3fe0c0, 0xd77bff];
const RT_W = 256;
const RT_H = 160;

interface CamSpec {
  /** 차 기준 자리(앞 = +z, 왼쪽 = +x) — 차 크기 비율 */
  p: [number, number, number];
  /** 보는 방향(rad, 0 = 앞, + = 왼쪽) */
  yaw: number;
  /** 가로 시야각(도) */
  fov: number;
  /** 부채꼴 길이(m, 보기용) */
  range: number;
}

const SPECS: CamSpec[] = [
  { p: [0, 0.93, 0.12], yaw: 0, fov: 35, range: 5.6 },
  { p: [0, 0.93, 0.12], yaw: 0, fov: 50, range: 4.6 },
  { p: [0, 0.93, 0.12], yaw: 0, fov: 120, range: 2.9 },
  { p: [0.98, 0.72, -0.02], yaw: 1.2, fov: 90, range: 3.6 },
  { p: [-0.98, 0.72, -0.02], yaw: -1.2, fov: 90, range: 3.6 },
  { p: [1, 0.48, 0.3], yaw: 2.4, fov: 75, range: 4.2 },
  { p: [-1, 0.48, 0.3], yaw: -2.4, fov: 75, range: 4.2 },
  { p: [0, 0.62, -0.5], yaw: Math.PI, fov: 120, range: 3.4 }
];

const FAN_VS = /* glsl */ `
  attribute float aCam; attribute float aR; attribute float aS;
  varying float vCam; varying float vR; varying float vS;
  void main() { vCam = aCam; vR = aR; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FAN_FS = /* glsl */ `
  uniform float uOn[8]; uniform vec3 uCol[8]; uniform float uTime;
  varying float vCam; varying float vR; varying float vS;
  void main() {
    int i = int(vCam + 0.5);
    float on = 0.0; vec3 col = vec3(1.0);
    for (int k = 0; k < 8; k++) { if (k == i) { on = uOn[k]; col = uCol[k]; } }
    if (on < 0.01) discard;
    float body = (0.42 - 0.3 * vR);
    float rim = smoothstep(0.93, 1.0, vR) * 0.9 + smoothstep(0.92, 1.0, abs(vS)) * 0.5;
    float scan = smoothstep(0.06, 0.0, abs(vR - fract(uTime * 0.45 + vCam * 0.13))) * 0.6;
    gl_FragColor = vec4(col * on * (body + rim + scan), 1.0);
  }`;

export class CameraLab {
  readonly object = new THREE.Group();
  readonly car: THREE.Object3D;
  readonly halfW: number;
  readonly halfL: number;
  private fanMat: THREE.ShaderMaterial;
  private on = new Array<number>(N).fill(0);
  private want = new Array<number>(N).fill(0);
  private cams: THREE.PerspectiveCamera[] = [];
  /** 8칸을 한 장(4×2)에 그린다 — 화면은 메시 하나 */
  private rt: THREE.WebGLRenderTarget;
  readonly wall = new THREE.Group();
  private faceG: CanvasRenderingContext2D;
  private faceTex: THREE.CanvasTexture;
  private rr = 0;
  /** 체험 중이면 true(학생이 켠 것만), 아니면 하나씩 돌아가며 켠다 */
  manual = false;
  private sweepT = 0;
  private camTick = 0;

  constructor(private kit: HallKit) {
    const model = carFleet('model3', 1, 0xf2f3f5);
    model.set(0, 0, 0, 0, 0, 1);
    model.commit();
    this.car = model.group;
    const box = new THREE.Box3();
    for (const m of model.meshes) {
      m.geometry.computeBoundingBox();
      box.union(m.geometry.boundingBox!);
    }
    const H = box.max.y;
    this.halfW = (box.max.x - box.min.x) / 2;
    this.halfL = model.length / 2;
    this.object.add(model.group);
    // 바닥 원판(눈금 고리)
    const disk = new THREE.Mesh(
      new THREE.CircleGeometry(5.7, 96),
      new THREE.MeshStandardMaterial({ map: diskTexture(), transparent: true, roughness: 0.4, metalness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    disk.rotation.x = -Math.PI / 2;
    disk.position.y = 0.006;
    disk.renderOrder = 1;
    this.object.add(disk);
    // 시야 부채꼴(한 메시, 카메라마다 켜고 끈다)
    const pos: number[] = [];
    const aCam: number[] = [];
    const aR: number[] = [];
    const aS: number[] = [];
    const SEG = 28;
    SPECS.forEach((s, ci) => {
      const ox = s.p[0] * this.halfW;
      const oz = s.p[2] * model.length;
      const half = (s.fov * Math.PI) / 360;
      for (let k = 0; k < SEG; k++) {
        const a0 = s.yaw - half + (2 * half * k) / SEG;
        const a1 = s.yaw - half + (2 * half * (k + 1)) / SEG;
        const y = 0.02 + ci * 0.002;
        pos.push(ox, y, oz, ox + Math.sin(a0) * s.range, y, oz + Math.cos(a0) * s.range, ox + Math.sin(a1) * s.range, y, oz + Math.cos(a1) * s.range);
        aCam.push(ci, ci, ci);
        aR.push(0, 1, 1);
        aS.push(0, -1 + (2 * k) / SEG, -1 + (2 * (k + 1)) / SEG);
      }
    });
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    fg.setAttribute('aCam', new THREE.Float32BufferAttribute(aCam, 1));
    fg.setAttribute('aR', new THREE.Float32BufferAttribute(aR, 1));
    fg.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
    this.fanMat = new THREE.ShaderMaterial({
      uniforms: { uOn: { value: this.on }, uCol: { value: COLORS.map((c) => new THREE.Color(c)) }, uTime: { value: 0 } },
      vertexShader: FAN_VS,
      fragmentShader: FAN_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    this.fanMat.forceSinglePass = true; // 더하기 섞기 — 양면을 한 번에
    const fans = new THREE.Mesh(fg, this.fanMat);
    fans.renderOrder = 3;
    fans.frustumCulled = false;
    fans.userData.noAO = true;
    this.object.add(fans);
    // 카메라 위치 표시(작은 빛 점) + 실제 카메라
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 6);
    let nd = 0;
    SPECS.forEach((s, ci) => {
      const p = new THREE.Vector3(s.p[0] * this.halfW, s.p[1] * H, s.p[2] * model.length);
      if (ci === 0 || ci > 2) {
        dots.setMatrixAt(nd, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
        dots.setColorAt(nd++, new THREE.Color(COLORS[ci]!));
      }
      const hf = (s.fov * Math.PI) / 180;
      const vf = (2 * Math.atan(Math.tan(hf / 2) / (RT_W / RT_H)) * 180) / Math.PI;
      const cam = new THREE.PerspectiveCamera(vf, RT_W / RT_H, 0.12, 22);
      cam.rotation.order = 'YXZ';
      cam.position.copy(p);
      cam.rotation.set(-0.06, s.yaw + Math.PI, 0);
      this.object.add(cam);
      this.cams.push(cam);
    });
    this.object.add(dots);
    this.rt = new THREE.WebGLRenderTarget(RT_W * 4, RT_H * 2, { samples: 0 });
    this.rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
    // 벽 화면(앞면 +z). 놓는 쪽에서 자리·방향을 정한다
    const SW = 0.86;
    const SH = SW * (RT_H / RT_W);
    const GAP = 0.1;
    const FW = SW * 4 + GAP * 5;
    const FH = SH * 2 + 0.5 + 0.26 * 2;
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = Math.round((1024 * FH) / FW);
    this.faceG = cv.getContext('2d')!;
    this.faceTex = new THREE.CanvasTexture(cv);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    const back = new THREE.Mesh(new THREE.BoxGeometry(FW + 0.08, FH + 0.08, 0.08), darkMetal({ color: 0x101318 }));
    back.position.z = -0.04;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), new THREE.MeshBasicMaterial({ map: this.faceTex, toneMapped: false }));
    face.position.z = 0.002;
    this.wall.add(back, face);
    const cellX = (i: number): number => -FW / 2 + GAP + SW / 2 + (i % 4) * (SW + GAP);
    const cellY = (i: number): number => FH / 2 - 0.5 - SH / 2 - Math.floor(i / 4) * (SH + 0.26);
    // 화면 8칸 = 평면 8장을 합친 메시 하나(각 칸이 한 장 그림의 제 자리를 본다)
    const planes: THREE.BufferGeometry[] = [];
    for (let i = 0; i < N; i++) {
      const pg = new THREE.PlaneGeometry(SW, SH);
      const uv = pg.getAttribute('uv') as THREE.BufferAttribute;
      const cx = i % 4;
      const cy = 1 - Math.floor(i / 4); // 그림 위쪽 줄 = 0~3번
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + uv.getX(k)) / 4, (cy + uv.getY(k)) / 2);
      pg.translate(cellX(i), cellY(i), 0.006);
      planes.push(pg);
    }
    const screens = new THREE.Mesh(mergeGeometries(planes, false)!, new THREE.MeshBasicMaterial({ map: this.rt.texture }));
    planes.forEach((g) => g.dispose());
    this.wall.add(screens);
    this.layout = { FW, FH, SW, SH, cellX, cellY };
    this.drawFace();
  }

  private layout: { FW: number; FH: number; SW: number; SH: number; cellX(i: number): number; cellY(i: number): number };

  private drawFace(): void {
    const g = this.faceG;
    const W = g.canvas.width;
    const Hc = g.canvas.height;
    const k = W / this.layout.FW;
    g.clearRect(0, 0, W, Hc);
    g.fillStyle = '#0a0d13';
    roundRect(g, 0, 0, W, Hc, 18);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = font(900, 40);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(C.screen, 28, 0.25 * k);
    g.fillStyle = '#ff6b6b';
    g.font = font(800, 22);
    g.textAlign = 'right';
    g.fillText(AUTO.zone, W - 28, 0.25 * k);
    for (let i = 0; i < N; i++) {
      const cx = (this.layout.cellX(i) + this.layout.FW / 2) * k;
      const cy = (this.layout.FH / 2 - this.layout.cellY(i)) * k;
      const w = this.layout.SW * k;
      const h = this.layout.SH * k;
      const on = this.want[i]! > 0.5;
      g.strokeStyle = on ? css(COLORS[i]!) : 'rgba(255,255,255,0.18)';
      g.lineWidth = on ? 7 : 2;
      g.strokeRect(cx - w / 2 - 4, cy - h / 2 - 4, w + 8, h + 8);
      g.fillStyle = css(COLORS[i]!);
      g.beginPath();
      g.arc(cx - w / 2 + 8, cy + h / 2 + 26, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = on ? '#ffffff' : '#aab6c8';
      g.font = font(800, 22);
      g.textAlign = 'left';
      g.fillText(C.short[i]!, cx - w / 2 + 24, cy + h / 2 + 27);
    }
    this.faceTex.needsUpdate = true;
  }

  setOn(i: number, v: boolean): void {
    this.want[i] = v ? 1 : 0;
    this.drawFace();
  }
  isOn(i: number): boolean {
    return this.want[i]! > 0.5;
  }

  /** 카메라 화면 다시 그리기 — n 개씩 돌아가며(한 장의 제 칸에) */
  private renderCams(n: number): void {
    const r = this.kit.renderer;
    const scene = this.kit.scene;
    const prevRT = r.getRenderTarget();
    const prevAuto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    this.wall.visible = false;
    this.car.visible = false;
    const mask = this.kit.camera.layers.mask;
    const rt = this.rt;
    for (let k = 0; k < n; k++) {
      const i = this.rr++ % N;
      const cam = this.cams[i]!;
      cam.layers.mask = mask;
      cam.updateMatrixWorld();
      const x = (i % 4) * RT_W;
      const y = (1 - Math.floor(i / 4)) * RT_H;
      rt.viewport.set(x, y, RT_W, RT_H);
      rt.scissor.set(x, y, RT_W, RT_H);
      rt.scissorTest = true;
      r.setRenderTarget(rt);
      r.clear();
      r.render(scene, cam);
    }
    rt.scissorTest = false;
    r.setRenderTarget(prevRT);
    r.shadowMap.autoUpdate = prevAuto;
    this.wall.visible = true;
    this.car.visible = true;
  }

  update(dt: number, t: number, active: boolean, inExp: boolean): void {
    this.fanMat.uniforms.uTime!.value = t;
    if (!this.manual) {
      // 걸어 다닐 때: 하나씩 차례로 켜졌다 꺼진다
      this.sweepT += dt;
      const cur = Math.floor(this.sweepT / 1.6) % (N + 2);
      for (let i = 0; i < N; i++) this.want[i] = cur >= N ? 1 : i === cur ? 1 : 0;
    }
    for (let i = 0; i < N; i++) this.on[i] = this.on[i]! + (this.want[i]! - this.on[i]!) * Math.min(1, dt * 6);
    // 처음 8장은 멀리서도 한 번 채워 둔다(빈 화면이 안 보이게)
    // 걸어 다닐 때는 네 장면에 한 번만(카메라 화면 하나를 그릴 때마다 관 전체를 한 번 더 그린다). 체험 중에는 매 장면
    this.camTick++;
    if (this.rr < N || (inExp ? true : active && this.camTick % 4 === 0)) this.renderCams(inExp ? 2 : 1);
  }

  dispose(): void {
    this.rt.dispose();
  }
}

function diskTexture(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const C0 = S / 2;
  const grd = g.createRadialGradient(C0, C0, 0, C0, C0, C0);
  grd.addColorStop(0, 'rgba(30,36,48,0.85)');
  grd.addColorStop(0.92, 'rgba(18,22,30,0.75)');
  grd.addColorStop(1, 'rgba(18,22,30,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.lineWidth = 2;
  for (let r = 1; r <= 5; r++) {
    g.beginPath();
    g.arc(C0, C0, (r / 5.7) * C0, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = 'rgba(232,51,58,0.7)';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(C0, C0, (5.55 / 5.7) * C0, 0, Math.PI * 2);
  g.stroke();
  for (let a = 0; a < 72; a++) {
    const an = (a / 72) * Math.PI * 2;
    const r0 = (5.25 / 5.7) * C0;
    const r1 = ((a % 6 === 0 ? 5.0 : 5.15) / 5.7) * C0;
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = a % 6 === 0 ? 3 : 1.5;
    g.beginPath();
    g.moveTo(C0 + Math.cos(an) * r0, C0 + Math.sin(an) * r0);
    g.lineTo(C0 + Math.cos(an) * r1, C0 + Math.sin(an) * r1);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class CamerasExperience implements Experience {
  private btns: HTMLButtonElement[] = [];
  constructor(private lab: CameraLab, private center: () => THREE.Vector3) {}

  enter(x: ExperienceCtx): void {
    const lab = this.lab;
    lab.manual = true;
    for (let i = 0; i < N; i++) lab.setOn(i, i === 0);
    const p = x.panel;
    p.title(C.title, AUTO.zone);
    p.text(C.intro);
    p.text(C.hint, 'mk-exp-note');
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
    this.btns = [];
    C.names.forEach((name, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-btn';
      b.style.cssText = 'display:flex;align-items:center;gap:8px;justify-content:flex-start;padding:8px 10px;font-size:13px;min-height:40px;text-align:left;';
      b.innerHTML = `<i style="flex:none;width:12px;height:12px;border-radius:50%;background:${css(COLORS[i]!)};box-shadow:0 0 8px ${css(COLORS[i]!)}"></i><span></span>`;
      b.querySelector('span')!.textContent = name;
      b.addEventListener('click', () => {
        lab.setOn(i, !lab.isOn(i));
        sfx('blip', 0.6);
        this.paint();
      });
      grid.appendChild(b);
      this.btns.push(b);
    });
    p.body.appendChild(grid);
    const r = document.createElement('div');
    r.className = 'mk-exp-row';
    r.style.cssText = 'display:flex;gap:8px;';
    const all = p.button(C.all, () => {
      for (let i = 0; i < N; i++) lab.setOn(i, true);
      sfx('ok', 0.5);
      this.paint();
    }, true);
    const none = p.button(C.none, () => {
      for (let i = 0; i < N; i++) lab.setOn(i, false);
      this.paint();
    });
    all.style.flex = none.style.flex = '1';
    r.append(all, none);
    p.body.appendChild(r);
    p.text([C.screenNote, C.note], 'mk-exp-small');
    p.text(C.outro, 'mk-exp-note');
    this.paint();
    const c = this.center();
    x.focus({ pos: [c.x - 7.8, 5.6, c.z + 3.6], target: [c.x + 2.6, 1.0, c.z - 0.3] }, 1);
    x.setOrbitLimits(5, 16);
  }

  private paint(): void {
    this.btns.forEach((b, i) => {
      const on = this.lab.isOn(i);
      b.style.background = on ? 'rgba(255,255,255,0.16)' : '';
      b.style.borderColor = on ? css(COLORS[i]!) : '';
      b.style.opacity = on ? '1' : '0.7';
    });
  }

  update(): void {}

  exit(): void {
    this.lab.manual = false;
    this.btns = [];
  }
}
