// 전신관 B 구역·전신국 체험이 함께 쓰는 3D 모형: 전건(누름쇠), 기록기(전자석·지렛대·기록 펜·종이 띠·태엽 바퀴), 유리 단지 전지,
// 전류가 지나는 길(흐르는 빛 줄무늬 관). 크기 근거는 값 표에 없어 모형은 키워 그리고 「크기는 실제와 달라요」를 붙인다(쓰는 쪽에서).
// 원점·방향: 모형마다 바닥 가운데가 원점, 앞(보는 사람 쪽) = +z, 왼쪽 = −x.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { CURRENT, TG_CREAM } from '../common';
import { emissive } from '../../../../../musk/kit/mats';
import { mergeStatic } from '../../../../../musk/kit/merge';

/** 톱니바퀴 모양(납작한 원기둥에 이). r 바깥 반지름, n 이 수, t 두께 — 축은 z */
export function gearGeo(r: number, n: number, t: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const ri = r * 0.84;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 0.25) / n) * Math.PI * 2;
    const a2 = ((i + 0.5) / n) * Math.PI * 2;
    const a3 = ((i + 0.75) / n) * Math.PI * 2;
    const p = (rr: number, a: number): [number, number] => [Math.cos(a) * rr, Math.sin(a) * rr];
    if (i === 0) s.moveTo(...p(ri, a0));
    else s.lineTo(...p(ri, a0));
    s.lineTo(...p(r, a1));
    s.lineTo(...p(r, a2));
    s.lineTo(...p(ri, a3));
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, r * 0.18, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -t / 2);
  return g;
}

/** 전건: 나무 받침 + 황동 지렛대(앞 끝에 검은 손잡이). lever 를 돌려 누른다(set). 크기 단위 m(실물 어림 × k) */
export class KeyModel {
  readonly group = new THREE.Group();
  readonly lever = new THREE.Group();
  /** 누를 때 맞히는 손잡이(체험에서 눌러 쓰기) */
  readonly knob: THREE.Mesh;
  private a = 0;
  private target = 0;
  constructor(c: Ctx, k = 1) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.11 * k, 0.022 * k, 0.2 * k), c.M.woodDark);
    base.position.y = 0.011 * k;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.05 * k, 0.006 * k, 0.15 * k), c.M.brassDark);
    plate.position.set(0, 0.025 * k, -0.01 * k);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.03 * k, 0.03 * k, 0.02 * k), c.M.brass);
    post.position.set(0, 0.04 * k, -0.05 * k);
    const contact = new THREE.Mesh(new THREE.CylinderGeometry(0.008 * k, 0.008 * k, 0.012 * k, 10), c.M.brass);
    contact.position.set(0, 0.03 * k, 0.05 * k);
    this.group.add(base, plate, post, contact);
    // 지렛대: 축은 post 위(뒤쪽), 앞(+z)으로 뻗음
    this.lever.position.set(0, 0.055 * k, -0.05 * k);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016 * k, 0.012 * k, 0.15 * k), c.M.brass);
    arm.position.set(0, 0, 0.075 * k);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005 * k, 0.005 * k, 0.03 * k, 8), c.M.brass);
    stem.position.set(0, 0.018 * k, 0.13 * k);
    this.knob = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * k, 0.022 * k, 0.012 * k, 18), c.M.rubber);
    this.knob.position.set(0, 0.036 * k, 0.13 * k);
    const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.006 * k, 0.006 * k, 0.025 * k, 8), c.M.iron);
    spring.position.set(0, -0.016 * k, 0.04 * k);
    this.lever.add(arm, stem, this.knob, spring);
    this.group.add(this.lever);
  }
  set(down: boolean): void {
    this.target = down ? 0.1 : 0;
  }
  update(dt: number): void {
    this.a += (this.target - this.a) * Math.min(1, dt * 30);
    this.lever.rotation.x = this.a;
  }
}

/**
 * 기록기: 전자석(두 코일) 위 지렛대(전기자)가 끌려 내려오면 반대쪽 끝의 기록 펜이 올라가 위로 흐르는 종이 띠에 닿는다.
 * 종이 띠는 태엽 바퀴가 일정한 빠르기로 끈다(바퀴가 돈다). 표시는 캔버스에 그려 띠와 함께 흐른다.
 * 부품 묶음(분해 보기용): magnet, armature(지렛대 + 펜), clock(태엽 바퀴 + 종이 띠 + 두루마리)
 */
export class RecorderModel {
  readonly group = new THREE.Group();
  readonly magnet = new THREE.Group();
  readonly armature = new THREE.Group();
  readonly clock = new THREE.Group();
  readonly tape: THREE.Mesh;
  private gear: THREE.Mesh;
  get gearMesh(): THREE.Mesh {
    return this.gear;
  }
  private pen: THREE.Mesh;
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private a = 0;
  /** 종이가 흐른 길이(픽셀) */
  private scroll = 0;
  /** 표시: 시작·끝(흐른 길이 기준 픽셀) */
  private marks: [number, number][] = [];
  private on = false;
  /** 종이가 흐르는 빠르기(px/초) */
  speed = 90;
  running = true;
  private dirty = true;
  constructor(c: Ctx, k = 1) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34 * k, 0.025 * k, 0.16 * k), c.M.woodDark);
    base.position.y = 0.0125 * k;
    this.group.add(base);
    // 전자석: 쇠 멍에 + 두 코일
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.075 * k, 0.012 * k, 0.03 * k), c.M.iron);
    yoke.position.y = 0.031 * k;
    this.magnet.add(yoke);
    for (const sx of [-1, 1]) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * k, 0.016 * k, 0.05 * k, 16), c.M.coil);
      coil.position.set(sx * 0.022 * k, 0.062 * k, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * k, 0.018 * k, 0.004 * k, 16), c.M.woodLight);
      cap.position.set(sx * 0.022 * k, 0.089 * k, 0);
      this.magnet.add(coil, cap);
    }
    this.magnet.position.set(-0.06 * k, 0, 0);
    this.group.add(this.magnet);
    // 지렛대 축 받침
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.014 * k, 0.09 * k, 0.03 * k), c.M.brass);
    post.position.set(0.03 * k, 0.07 * k, 0);
    this.group.add(post);
    // 지렛대(전기자): 축 = post 꼭대기. 왼쪽 끝에 쇠붙이(전자석 위), 오른쪽 끝에 펜
    this.armature.position.set(0.03 * k, 0.112 * k, 0);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2 * k, 0.01 * k, 0.016 * k), c.M.brass);
    bar.position.set(-0.02 * k, 0, 0);
    const iron = new THREE.Mesh(new THREE.BoxGeometry(0.07 * k, 0.01 * k, 0.03 * k), c.M.iron);
    iron.position.set(-0.09 * k, -0.01 * k, 0);
    this.pen = new THREE.Mesh(new THREE.ConeGeometry(0.004 * k, 0.03 * k, 8), c.M.ink);
    this.pen.position.set(0.075 * k, 0.018 * k, 0);
    this.armature.add(bar, iron, this.pen);
    this.group.add(this.armature);
    // 종이 띠(펜 위를 지나 왼→오른쪽으로 흐름) + 두 롤러 + 두루마리 + 태엽 바퀴 상자
    this.cv = document.createElement('canvas');
    this.cv.width = 1024;
    this.cv.height = 64;
    this.g = this.cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const tapeLen = 0.3 * k;
    this.tape = new THREE.Mesh(new THREE.PlaneGeometry(tapeLen, 0.022 * k), new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.9, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: c.bright ? 0.15 : 0.45, side: THREE.DoubleSide }));
    this.tape.position.set(0.075 * k, 0.15 * k, 0.012 * k);
    this.tape.rotation.x = -0.25;
    this.clock.add(this.tape);
    for (const sx of [-0.06, 0.21]) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.008 * k, 0.008 * k, 0.03 * k, 10), c.M.brass);
      roller.rotation.x = Math.PI / 2;
      roller.position.set(sx * k, 0.15 * k, 0.012 * k);
      this.clock.add(roller);
    }
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * k, 0.035 * k, 0.024 * k, 20), c.M.paper);
    roll.rotation.x = Math.PI / 2;
    roll.position.set(-0.13 * k, 0.17 * k, 0.012 * k);
    const rollPost = new THREE.Mesh(new THREE.BoxGeometry(0.01 * k, 0.15 * k, 0.01 * k), c.M.brassDark);
    rollPost.position.set(-0.13 * k, 0.095 * k, -0.005 * k);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.09 * k, 0.1 * k, 0.07 * k), c.M.wood);
    box.position.set(0.12 * k, 0.075 * k, -0.04 * k);
    this.gear = new THREE.Mesh(gearGeo(0.04 * k, 18, 0.006 * k), c.M.brass);
    this.gear.position.set(0.12 * k, 0.085 * k, -0.002 * k);
    this.clock.add(roll, rollPost, box, this.gear);
    this.group.add(this.clock);
    this.paint();
  }
  /** 전자석에 전류가 흐르는가 */
  setCurrent(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    if (on) this.marks.push([this.scroll, this.scroll]);
  }
  clear(): void {
    this.marks = [];
    this.dirty = true;
  }
  update(dt: number): void {
    this.a += ((this.on ? 1 : 0) - this.a) * Math.min(1, dt * 28);
    // 쇠붙이 쪽(왼쪽)이 내려가면 펜 쪽(오른쪽)이 올라간다
    this.armature.rotation.z = this.a * 0.09;
    if (this.running) {
      this.scroll += this.speed * dt;
      this.gear.rotation.z -= dt * 1.4;
      this.dirty = true;
    }
    if (this.on) {
      const m = this.marks[this.marks.length - 1];
      if (m) m[1] = this.scroll;
    }
    if (this.dirty) this.paint();
  }
  /** 펜 끝 아래 자리(캔버스 x): 띠의 오른쪽 1/3 쯤에서 표시가 생겨 오른쪽으로 흘러간다 */
  private paint(): void {
    const g = this.g;
    const W = this.cv.width;
    const H = this.cv.height;
    g.fillStyle = '#' + TG_CREAM.toString(16).padStart(6, '0');
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(120,96,50,.25)';
    g.fillRect(0, 2, W, 2);
    g.fillRect(0, H - 4, W, 2);
    const penX = W * 0.6;
    g.fillStyle = '#1d1a16';
    for (const [s, e] of this.marks) {
      const x0 = penX + (this.scroll - e);
      const x1 = penX + (this.scroll - s);
      if (x1 < 0 || x0 > W) continue;
      g.fillRect(x0, H / 2 - 6, Math.max(3, x1 - x0), 12);
    }
    if (this.marks.length > 60) this.marks.splice(0, this.marks.length - 60);
    this.tex.needsUpdate = true;
    this.dirty = false;
  }
}

/** 유리 단지 전지(아연·구리 판이 담긴 유리 단지) — 바닥 가운데 원점 */
export function batteryJar(c: Ctx, k = 1): THREE.Group {
  const g = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * k, 0.035 * k, 0.09 * k, 18, 1, true), c.M.glassJar);
  jar.position.y = 0.045 * k;
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * k, 0.032 * k, 0.06 * k, 18), c.P.get('tg:liquid', () => new THREE.MeshStandardMaterial({ color: 0x6f9a88, roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: false })));
  liquid.position.y = 0.031 * k;
  const zn = new THREE.Mesh(new THREE.BoxGeometry(0.008 * k, 0.1 * k, 0.03 * k), c.M.zinc);
  zn.position.set(-0.014 * k, 0.06 * k, 0);
  const cu = new THREE.Mesh(new THREE.BoxGeometry(0.008 * k, 0.1 * k, 0.03 * k), c.M.copper);
  cu.position.set(0.014 * k, 0.06 * k, 0);
  g.add(jar, liquid, zn, cu);
  return g;
}

/**
 * 전류가 지나는 길: 점들을 잇는 가는 관 + 흐르는 빛 줄무늬(한 방향으로 움직임). on 일 때만 보인다.
 * update(dt) 에서 줄무늬를 민다. 방향 = 점 순서(전지 + 극에서 시작해 − 극으로 돌아오게 점을 준다).
 */
export class CurrentPath {
  readonly mesh: THREE.Mesh;
  private tex: THREE.CanvasTexture;
  private on = false;
  private k = 0;
  constructor(points: THREE.Vector3[], r: number, closed = false) {
    const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.05);
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 8;
    const g = cv.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, 'rgba(255,179,65,0)');
    grad.addColorStop(0.6, 'rgba(255,200,110,1)');
    grad.addColorStop(1, 'rgba(255,240,200,1)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 8);
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.wrapS = THREE.RepeatWrapping;
    const len = curve.getLength();
    this.tex.repeat.set(Math.max(1, Math.round(len / (r * 14))), 1);
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false, color: CURRENT });
    this.mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, Math.round(len / r / 2)), r, 6, closed), mat);
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }
  set(on: boolean): void {
    this.on = on;
  }
  update(dt: number): void {
    this.k += ((this.on ? 1 : 0) - this.k) * Math.min(1, dt * 12);
    this.mesh.visible = this.k > 0.04;
    (this.mesh.material as THREE.MeshBasicMaterial).opacity = this.k;
    if (this.mesh.visible) this.tex.offset.x -= dt * 2.2;
  }
}

/** 작은 빛 공(신호가 선을 따라 가는 것) */
export function pulseBall(r: number, bright: boolean): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), emissive(CURRENT, bright ? 2.6 : 3.6));
  m.visible = false;
  return m;
}

/** 움직이는 묶음마다 안에서 합치고, 나머지를 root 에서 합친다(그리기 호출 줄이기). keep 은 root 에서 합치지 않을 것 */
export function mergeKey(k: KeyModel): void {
  mergeStatic(k.lever);
  mergeStatic(k.group, [k.lever]);
}

export function mergeRecorder(r: RecorderModel, keepMagnet: boolean): void {
  mergeStatic(r.armature);
  mergeStatic(r.clock, [r.tape, r.gearMesh]);
  if (keepMagnet) mergeStatic(r.magnet);
  mergeStatic(r.group, [r.armature, r.clock, ...(keepMagnet ? [r.magnet] : [])]);
}
