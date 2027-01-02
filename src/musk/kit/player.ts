// 캐릭터(학생 인형) + 걷기 동작 + 입력(키보드·마우스 끌기·터치 조이스틱) + 벽 충돌 + 뒤따르는 카메라.
// 키 1.66 m. 앞 = +z(rotation.y = 0 일 때).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Collider } from './collide';
import { radialTexture } from './text';
import { sfx } from './audio';

export const PLAYER_RADIUS = 0.32;
const WALK = 2.4;
const RUN = 4.8;

// ───────── 입력 ─────────

export class Input {
  keys = new Set<string>();
  /** 화면 조이스틱(-1~1, y + = 앞) */
  stick = { x: 0, y: 0 };
  /** 이번 프레임에 쌓인 끌기 양(px) */
  look = { x: 0, y: 0 };
  zoom = 0;
  runToggle = false;
  /** 끌기가 최근에 있었는지(카메라 자동 따라가기 멈춤) */
  lastLook = -1e9;
  onInteract: (() => void) | null = null;
  onEscape: (() => void) | null = null;
  enabled = true;
  private drags = new Map<number, { x: number; y: number; sx: number; sy: number }>();
  private canvas: HTMLElement;

  constructor(canvas: HTMLElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    window.addEventListener('blur', this.blur);
    canvas.addEventListener('pointerdown', this.pd);
    window.addEventListener('pointermove', this.pm);
    window.addEventListener('pointerup', this.pu);
    window.addEventListener('pointercancel', this.pu);
    canvas.addEventListener('wheel', this.wh, { passive: false });
  }

  private typing(e: Event): boolean {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  }
  private kd = (e: KeyboardEvent): void => {
    if (this.typing(e) && e.code !== 'Escape') return;
    if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') {
      if (!e.repeat && (e.code !== 'Space' || this.enabled)) {
        if (e.code === 'Space' || e.code === 'Enter') {
          // 단추에 초점이 있으면 그 단추가 받게 둔다
          const t = e.target as HTMLElement | null;
          if (t && t.tagName === 'BUTTON') return;
        }
        this.onInteract?.();
        e.preventDefault();
      }
      return;
    }
    if (e.code === 'Escape') {
      this.onEscape?.();
      return;
    }
    if (/^(Arrow|Key[WASD]|Shift)/.test(e.code)) {
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    }
  };
  private ku = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };
  private blur = (): void => {
    this.keys.clear();
    this.drags.clear();
  };
  private pd = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    this.drags.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
  };
  private pm = (e: PointerEvent): void => {
    const d = this.drags.get(e.pointerId);
    if (!d) return;
    this.look.x += e.clientX - d.x;
    this.look.y += e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4) this.lastLook = performance.now();
  };
  private pu = (e: PointerEvent): void => {
    this.drags.delete(e.pointerId);
  };
  private wh = (e: WheelEvent): void => {
    e.preventDefault();
    this.zoom += Math.sign(e.deltaY);
  };

  /** 이동 의도(카메라 기준): x = 오른쪽, y = 앞. 길이 ≤ 1 */
  move(): { x: number; y: number; run: boolean } {
    let x = this.stick.x;
    let y = this.stick.y;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    const run = k.has('ShiftLeft') || k.has('ShiftRight') || this.runToggle || Math.hypot(this.stick.x, this.stick.y) > 0.92;
    return { x, y, run };
  }

  consumeLook(): { x: number; y: number; zoom: number } {
    const r = { x: this.look.x, y: this.look.y, zoom: this.zoom };
    this.look.x = this.look.y = 0;
    this.zoom = 0;
    return r;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.kd);
    window.removeEventListener('keyup', this.ku);
    window.removeEventListener('blur', this.blur);
    this.canvas.removeEventListener('pointerdown', this.pd);
    window.removeEventListener('pointermove', this.pm);
    window.removeEventListener('pointerup', this.pu);
    window.removeEventListener('pointercancel', this.pu);
    this.canvas.removeEventListener('wheel', this.wh);
  }
}

// ───────── 캐릭터 모델 ─────────

interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  ankleL: THREE.Group;
  ankleR: THREE.Group;
  shL: THREE.Group;
  shR: THREE.Group;
  elL: THREE.Group;
  elR: THREE.Group;
}

function capsule(r: number, len: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat);
  m.castShadow = true;
  return m;
}

function buildCharacter(): Rig {
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xf0c3a0, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(0xffd9c0) });
  const hoodie = new THREE.MeshPhysicalMaterial({ color: 0x2f7de1, roughness: 0.78, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x9cc8ff) });
  const hoodDark = new THREE.MeshPhysicalMaterial({ color: 0x235fb0, roughness: 0.8, sheen: 0.8, sheenColor: new THREE.Color(0x7fb0ff) });
  const pants = new THREE.MeshPhysicalMaterial({ color: 0x232b3b, roughness: 0.8, sheen: 0.6, sheenColor: new THREE.Color(0x5a6a88) });
  const hair = new THREE.MeshPhysicalMaterial({ color: 0x2b1d16, roughness: 0.45, sheen: 1, sheenColor: new THREE.Color(0x6b4a36), clearcoat: 0.3 });
  const shoe = new THREE.MeshPhysicalMaterial({ color: 0xf2f4f7, roughness: 0.5, clearcoat: 0.4 });
  const sole = new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.8 });
  const bag = new THREE.MeshPhysicalMaterial({ color: 0xf08a24, roughness: 0.6, sheen: 0.6, sheenColor: new THREE.Color(0xffc28a) });
  const bagDark = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.7 });
  const eye = new THREE.MeshPhysicalMaterial({ color: 0x14161a, roughness: 0.1, clearcoat: 1 });

  const root = new THREE.Group();
  root.name = 'player';
  const body = new THREE.Group();
  root.add(body);

  // 골반(반바지 윗부분)
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), pants);
  pelvis.scale.set(1, 0.62, 0.78);
  pelvis.position.y = 0.9;
  pelvis.castShadow = true;
  body.add(pelvis);

  // 몸통(후드티) — 단면을 돌려 만든 둥근 몸통
  const torso = new THREE.Group();
  torso.position.y = 0.9;
  body.add(torso);
  const prof = [
    [0.0, -0.02],
    [0.15, -0.02],
    [0.165, 0.06],
    [0.18, 0.2],
    [0.195, 0.32],
    [0.19, 0.4],
    [0.15, 0.46],
    [0.08, 0.5],
    [0.0, 0.51]
  ].map(([r, y]) => new THREE.Vector2(r!, y!));
  const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), hoodie);
  torsoMesh.scale.z = 0.72;
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);
  // 밑단 띠·주머니·지퍼선
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.022, 8, 28), hoodDark);
  hem.rotation.x = Math.PI / 2;
  hem.scale.y = 0.72;
  hem.position.y = 0.0;
  torso.add(hem);
  const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.09, 0.03, 2, 0.015), hoodDark);
  pocket.position.set(0, 0.1, 0.118);
  pocket.rotation.x = -0.12;
  torso.add(pocket);
  // 후드(목 뒤 둥근 깃)
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.05, 10, 22, Math.PI * 1.25), hoodDark);
  hood.rotation.set(Math.PI / 2 + 0.35, 0, Math.PI * 0.125 + Math.PI);
  hood.position.set(0, 0.47, -0.03);
  hood.castShadow = true;
  torso.add(hood);
  // 끈 두 가닥
  for (const sx of [-0.04, 0.04]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 5), shoe);
    cord.position.set(sx, 0.4, 0.12);
    cord.rotation.x = -0.25;
    torso.add(cord);
  }

  // 가방
  const pack = new THREE.Group();
  pack.position.set(0, 0.24, -0.15);
  torso.add(pack);
  const packBody = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.36, 0.15, 4, 0.06), bag);
  packBody.castShadow = true;
  pack.add(packBody);
  const packPocket = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.14, 0.06, 3, 0.025), bagDark);
  packPocket.position.set(0, -0.08, -0.08);
  pack.add(packPocket);
  const packTop = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 14, Math.PI), bagDark);
  packTop.position.set(0, 0.19, 0);
  pack.add(packTop);
  for (const sx of [-0.1, 0.1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.015), bagDark);
    strap.position.set(sx, 0.27, 0.135);
    strap.rotation.x = 0.06;
    torso.add(strap);
  }

  // 머리
  const head = new THREE.Group();
  head.position.y = 0.53;
  torso.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 12), skin);
  neck.position.y = 0.0;
  head.add(neck);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 32, 24), skin);
  skull.scale.set(1, 1.06, 1.0);
  skull.position.y = 0.13;
  skull.castShadow = true;
  head.add(skull);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.134, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), hair);
  hairCap.position.y = 0.135;
  hairCap.rotation.x = -0.42;
  hairCap.scale.set(1, 1.07, 1.02);
  hairCap.castShadow = true;
  head.add(hairCap);
  // 앞머리(옆으로 넘긴 둥근 덩어리)
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), hair);
  fringe.scale.set(1.5, 0.55, 0.9);
  fringe.position.set(0.03, 0.215, 0.08);
  fringe.rotation.z = -0.25;
  head.add(fringe);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), skin);
    ear.scale.set(0.6, 1, 0.8);
    ear.position.set(sx * 0.124, 0.125, 0.0);
    head.add(ear);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 8), eye);
    e.scale.set(1, 1.25, 0.6);
    e.position.set(sx * 0.044, 0.135, 0.114);
    head.add(e);
  }

  // 다리
  const leg = (side: number): [THREE.Group, THREE.Group, THREE.Group] => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.085, 0.86, 0);
    body.add(hip);
    const thigh = capsule(0.068, 0.26, pants);
    thigh.position.y = -0.19;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.38;
    hip.add(knee);
    const shin = capsule(0.056, 0.28, pants);
    shin.position.y = -0.18;
    knee.add(shin);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.062, 0.03, 14), pants);
    cuff.position.y = -0.33;
    knee.add(cuff);
    const ankle = new THREE.Group();
    ankle.position.y = -0.4;
    knee.add(ankle);
    const s = new THREE.Mesh(new RoundedBoxGeometry(0.105, 0.08, 0.25, 3, 0.035), shoe);
    s.position.set(0, -0.02, 0.045);
    s.castShadow = true;
    ankle.add(s);
    const so = new THREE.Mesh(new RoundedBoxGeometry(0.112, 0.025, 0.258, 2, 0.01), sole);
    so.position.set(0, -0.058, 0.045);
    ankle.add(so);
    return [hip, knee, ankle];
  };
  const [hipL, kneeL, ankleL] = leg(1);
  const [hipR, kneeR, ankleR] = leg(-1);

  // 팔
  const arm = (side: number): [THREE.Group, THREE.Group] => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.215, 0.43, 0);
    torso.add(sh);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), hoodie);
    sh.add(ball);
    const upper = capsule(0.055, 0.17, hoodie);
    upper.position.y = -0.13;
    sh.add(upper);
    const el = new THREE.Group();
    el.position.y = -0.27;
    sh.add(el);
    const fore = capsule(0.048, 0.16, hoodie);
    fore.position.y = -0.11;
    el.add(fore);
    const cuffA = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 14), hoodDark);
    cuffA.rotation.x = Math.PI / 2;
    cuffA.position.y = -0.21;
    el.add(cuffA);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 10), skin);
    hand.scale.set(0.85, 1.1, 0.9);
    hand.position.y = -0.26;
    hand.castShadow = true;
    el.add(hand);
    return [sh, el];
  };
  const [shL, elL] = arm(1);
  const [shR, elR] = arm(-1);

  return { root, body, torso, head, hipL, hipR, kneeL, kneeR, ankleL, ankleR, shL, shR, elL, elR };
}

// ───────── 플레이어 ─────────

export class Player {
  readonly rig: Rig;
  readonly object: THREE.Group;
  /** 평면 위치 */
  pos = { x: 0, z: 0 };
  /** 바라보는 방향(rad) — 앞 = (sin yaw, cos yaw) */
  yaw = 0;
  speed = 0;
  frozen = false;
  /** 자동 관람이 걷게 할 때: 월드 방향(길이 1)과 빠르기(m/s). null 이면 입력대로 */
  auto: { x: number; z: number; speed: number } | null = null;
  private vel = { x: 0, z: 0 };
  private phase = 0;
  private stepPhase = 0;
  private amp = 0;
  private time = 0;
  private blob: THREE.Mesh;
  private lamp: THREE.PointLight;

  constructor() {
    this.rig = buildCharacter();
    this.object = new THREE.Group();
    this.object.add(this.rig.root);
    this.blob = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({ map: radialTexture(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false })
    );
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.015;
    this.blob.renderOrder = 1;
    this.blob.userData.noAO = true;
    this.object.add(this.blob);
    // 캐릭터를 늘 읽히게 하는 작은 보조등(앞 위쪽)
    this.lamp = new THREE.PointLight(0xdfe8ff, 2.2, 5, 2);
    this.lamp.position.set(0, 2.3, 1.2);
    this.object.add(this.lamp);
  }

  place(x: number, z: number, yaw: number): void {
    this.pos.x = x;
    this.pos.z = z;
    this.yaw = yaw;
    this.vel.x = this.vel.z = 0;
    this.speed = 0;
    this.sync();
  }

  /** cameraYaw: 카메라가 플레이어를 보는 방향의 yaw(카메라 → 플레이어 = -(sin, cos)) */
  update(dt: number, input: Input, cameraYaw: number, col: Collider): void {
    this.time += dt;
    // 보조등은 늘 카메라 쪽 위에서 비춘다(보이는 면이 어둡지 않게)
    this.lamp.position.set(Math.sin(cameraYaw) * 1.4, 2.3, Math.cos(cameraYaw) * 1.4);
    const mv = this.frozen || !input.enabled ? { x: 0, y: 0, run: false } : input.move();
    // 카메라 기준 앞 = -(sin camYaw, cos camYaw), 오른쪽 = (cos, -sin)·(-1)
    const fx = -Math.sin(cameraYaw);
    const fz = -Math.cos(cameraYaw);
    const rx = -fz;
    const rz = fx;
    const au = this.frozen ? null : this.auto;
    const wantX = au ? au.x * au.speed : (fx * mv.y + rx * mv.x) * (mv.run ? RUN : WALK);
    const wantZ = au ? au.z * au.speed : (fz * mv.y + rz * mv.x) * (mv.run ? RUN : WALK);
    const acc = Math.min(1, dt * (Math.hypot(wantX, wantZ) > 0.01 ? 9 : 12));
    this.vel.x += (wantX - this.vel.x) * acc;
    this.vel.z += (wantZ - this.vel.z) * acc;
    const ox = this.pos.x;
    const oz = this.pos.z;
    // 빠를 때 벽을 뚫지 않게 잘게 나눠 움직인다
    const steps = Math.max(1, Math.ceil((Math.hypot(this.vel.x, this.vel.z) * dt) / 0.12));
    for (let i = 0; i < steps; i++) {
      this.pos.x += (this.vel.x * dt) / steps;
      this.pos.z += (this.vel.z * dt) / steps;
      col.resolve(this.pos, PLAYER_RADIUS);
    }
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
    this.speed = dt > 0 ? moved / dt : 0;
    if (Math.hypot(wantX, wantZ) > 0.05) {
      const target = Math.atan2(wantX, wantZ);
      let d = target - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 11);
    }
    // 걷기 위상: 두 걸음(한 주기) = 걸을 때 1.3 m, 뛸 때 2.1 m
    const stride = this.speed > 3.2 ? 2.1 : 1.3;
    this.phase += (moved / stride) * Math.PI * 2;
    const want = Math.min(1.35, this.speed / WALK);
    this.amp += (want - this.amp) * Math.min(1, dt * 8);
    // 발소리: 반 주기마다
    const sp = Math.floor(this.phase / Math.PI);
    if (sp !== this.stepPhase) {
      this.stepPhase = sp;
      if (this.amp > 0.3) sfx('step', 0.5 + this.amp * 0.3);
    }
    this.sync();
  }

  private sync(): void {
    const r = this.rig;
    this.object.position.set(this.pos.x, 0, this.pos.z);
    r.root.rotation.y = this.yaw;
    const A = this.amp;
    const run = Math.max(0, A - 1) / 0.35;
    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);
    const thigh = 0.5 + 0.25 * run;
    r.hipL.rotation.x = -s * thigh * Math.min(1, A);
    r.hipR.rotation.x = s * thigh * Math.min(1, A);
    const kneeK = (0.85 + 0.5 * run) * Math.min(1, A);
    r.kneeL.rotation.x = Math.max(0, c) * kneeK + 0.06 * A;
    r.kneeR.rotation.x = Math.max(0, -c) * kneeK + 0.06 * A;
    r.ankleL.rotation.x = -r.kneeL.rotation.x * 0.35 + Math.max(0, s) * 0.2 * A;
    r.ankleR.rotation.x = -r.kneeR.rotation.x * 0.35 + Math.max(0, -s) * 0.2 * A;
    const armK = (0.45 + 0.35 * run) * Math.min(1, A);
    r.shL.rotation.x = s * armK;
    r.shR.rotation.x = -s * armK;
    const breathe = Math.sin(this.time * 1.8);
    r.shL.rotation.z = 0.1 + (1 - Math.min(1, A)) * 0.02 * breathe;
    r.shR.rotation.z = -0.1 - (1 - Math.min(1, A)) * 0.02 * breathe;
    r.elL.rotation.x = -(0.22 + 0.25 * A + 0.5 * run) - Math.max(0, s) * 0.25 * A;
    r.elR.rotation.x = -(0.22 + 0.25 * A + 0.5 * run) - Math.max(0, -s) * 0.25 * A;
    r.body.position.y = -Math.abs(s) * 0.035 * Math.min(1, A) - run * 0.03;
    r.body.rotation.y = 0;
    r.torso.rotation.y = s * 0.09 * Math.min(1, A);
    r.torso.rotation.x = 0.05 * A + 0.08 * run;
    r.torso.rotation.z = c * 0.025 * Math.min(1, A);
    r.torso.scale.y = 1 + breathe * 0.008 * (1 - Math.min(1, A));
    r.head.rotation.y = -r.torso.rotation.y * 0.7;
    r.head.rotation.x = -r.torso.rotation.x * 0.6 + Math.sin(this.time * 0.7) * 0.02 * (1 - Math.min(1, A));
    this.blob.scale.setScalar(1 - Math.abs(s) * 0.05 * A);
  }

  dispose(): void {
    this.object.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const x of mats) x.dispose();
      }
    });
  }
}

// ───────── 카메라 ─────────

export interface View {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

/** 들어설 때의 카메라(선택): pitch 내려다보는 각(음수면 올려다봄), dist 거리, lift 시선 높이 올림(m) */
export interface SpawnView {
  pitch?: number;
  dist?: number;
  lift?: number;
}

/**
 * 카메라: follow(플레이어 뒤 3인칭) / orbit(체험 중 한 점 둘레) / 그 사이를 부드럽게 옮기는 tween.
 * yaw: 카메라가 target 의 어느 쪽에 있는지(+z 쪽 = 0). pitch: 내려다보는 각.
 */
export class CameraRig {
  mode: 'follow' | 'orbit' | 'fixed' = 'follow';
  yaw = Math.PI;
  pitch = 0.36;
  dist = 5.2;
  minDist = 2.2;
  maxDist = 7.5;
  target = new THREE.Vector3();
  /** 들어설 때 시선을 위로 올리는 높이(m, 기본 0). 걷거나 끌면 천천히 0 으로 돌아간다 */
  lift = 0;
  private cur = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  private tween: { from: View; to: View; t: number; dur: number } | null = null;
  private autoDelay = 0;

  constructor(private camera: THREE.PerspectiveCamera) {}

  /** 걷기 모드로 즉시(카메라를 플레이어 뒤로) */
  snapBehind(p: Player, view?: SpawnView | null): void {
    this.mode = 'follow';
    this.yaw = p.yaw + Math.PI;
    this.pitch = view?.pitch ?? 0.36;
    this.dist = view?.dist ?? 5.2;
    this.lift = view?.lift ?? 0;
    this.minDist = 2.2;
    this.maxDist = 7.5;
    this.tween = null;
    this.target.set(p.pos.x, 1.45 + this.lift, p.pos.z);
    this.cur.target.copy(this.target);
    this.cur.pos.copy(this.followPos());
    this.apply();
  }

  /** 체험 시점으로 날아가기 */
  flyTo(view: View, dur = 0.9): void {
    this.tween = { from: { pos: this.cur.pos.clone(), target: this.cur.target.clone() }, to: { pos: view.pos.clone(), target: view.target.clone() }, t: 0, dur: Math.max(0.01, dur) };
    this.mode = 'orbit';
    const off = new THREE.Vector3().subVectors(view.pos, view.target);
    this.dist = off.length();
    this.yaw = Math.atan2(off.x, off.z);
    this.pitch = Math.asin(THREE.MathUtils.clamp(off.y / Math.max(1e-6, this.dist), -0.99, 0.99));
    this.target.copy(view.target);
    this.minDist = this.dist * 0.5;
    this.maxDist = this.dist * 1.8;
  }

  /** 걷기로 돌아가기(플레이어 뒤로 날아감) */
  flyBack(p: Player, dur = 0.8): void {
    this.mode = 'follow';
    this.lift = 0;
    this.minDist = 2.2;
    this.maxDist = 7.5;
    this.dist = THREE.MathUtils.clamp(this.dist, 3.6, 5.6);
    this.pitch = 0.36;
    this.target.set(p.pos.x, 1.45, p.pos.z);
    const to = { pos: this.followPos(), target: this.target.clone() };
    this.tween = { from: { pos: this.cur.pos.clone(), target: this.cur.target.clone() }, to, t: 0, dur };
  }

  /** 촬영용 고정 시점 */
  fix(view: View): void {
    this.mode = 'fixed';
    this.tween = null;
    this.cur.pos.copy(view.pos);
    this.cur.target.copy(view.target);
    this.apply();
  }

  private followPos(): THREE.Vector3 {
    const cp = Math.cos(this.pitch);
    return new THREE.Vector3(
      this.target.x + Math.sin(this.yaw) * cp * this.dist,
      this.target.y + Math.sin(this.pitch) * this.dist,
      this.target.z + Math.cos(this.yaw) * cp * this.dist
    );
  }

  update(dt: number, input: Input, p: Player, col: Collider): void {
    if (this.mode === 'fixed') {
      input.consumeLook();
      this.apply();
      return;
    }
    const lk = input.consumeLook();
    const h = Math.max(320, window.innerHeight);
    this.yaw -= (lk.x / h) * 3.2;
    this.pitch = THREE.MathUtils.clamp(this.pitch + (lk.y / h) * 2.4, this.mode === 'follow' ? -0.15 : -0.4, 1.25);
    if (lk.zoom) this.dist = THREE.MathUtils.clamp(this.dist * (1 + lk.zoom * 0.1), this.minDist, this.maxDist);

    if (this.mode === 'follow') {
      // 들어설 때 올려 둔 시선은 걷거나 끌면 기본 시점으로 천천히 돌아간다
      if (this.lift > 0 && (p.speed > 0.4 || lk.x || lk.y)) {
        const k = Math.min(1, dt * 1.5);
        this.lift = Math.max(0, this.lift - k * Math.max(0.3, this.lift));
        if (!lk.y) this.pitch += (0.36 - this.pitch) * k;
      }
      this.target.set(p.pos.x, 1.45 + this.lift + Math.max(0, this.pitch - 0.6) * 0.2, p.pos.z);
      // 걷는 동안(끌기가 없으면) 카메라가 천천히 등 뒤로 돈다 — RPG 식
      const idle = performance.now() - input.lastLook > 1500;
      if (idle && p.speed > 0.4) {
        this.autoDelay += dt;
        if (this.autoDelay > 0.3) {
          let d = p.yaw + Math.PI - this.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          // 뒤로 걸을 때(카메라 쪽으로)는 돌리지 않는다
          if (Math.abs(d) < 2.4) this.yaw += d * Math.min(1, dt * 0.9 * Math.min(1, p.speed / 2.4));
        }
      } else this.autoDelay = 0;
    }

    let wantPos: THREE.Vector3;
    if (this.mode === 'follow') {
      wantPos = this.followPos();
      // 벽 뒤로 가지 않게 당긴다
      const t = col.clip(this.target.x, this.target.z, wantPos.x, wantPos.z);
      if (t < 1) {
        const k = Math.max(0.15, t - 0.4 / Math.max(0.5, this.dist));
        wantPos.lerpVectors(this.target, wantPos, k);
      }
    } else wantPos = this.followPos();

    if (this.tween) {
      const tw = this.tween;
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      // 걷기로 돌아가는 동안에는 도착점이 플레이어를 따라 움직인다
      const toPos = this.mode === 'follow' ? wantPos : tw.to.pos;
      const toT = this.mode === 'follow' ? this.target : tw.to.target;
      this.cur.pos.lerpVectors(tw.from.pos, toPos, e);
      this.cur.target.lerpVectors(tw.from.target, toT, e);
      if (k >= 1) this.tween = null;
    } else {
      const s = this.mode === 'follow' ? 1 - Math.exp(-dt * 10) : 1 - Math.exp(-dt * 14);
      this.cur.pos.lerp(wantPos, s);
      this.cur.target.lerp(this.target, this.mode === 'follow' ? 1 - Math.exp(-dt * 14) : s);
    }
    this.apply();
  }

  private apply(): void {
    this.camera.position.copy(this.cur.pos);
    this.camera.lookAt(this.cur.target);
    this.camera.updateMatrixWorld();
  }

  get position(): THREE.Vector3 {
    return this.cur.pos;
  }
}
