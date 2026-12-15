// 시험 주행: 공장 밖 곧은 시험로(약 500 m) 한 번 — 가속·브레이크·조향, 끝의 노란 정지 상자 안에 멈추기.
// 엔진 차답게 힘은 「출력 ÷ 속도」로 줄고(빠를수록 덜 밀림), 변속은 자동으로 친다(수동 변속 없음).
// 출력·무게는 채택 값(80 PS, 870 kg)으로 셈한다. 화면 숫자는 속도·남은 거리만.

import * as THREE from 'three';
import { backdrop } from '../../../../musk/kit/env';
import { Drone, sfx } from '../../../../musk/kit/audio';
import { LINE_TEXT } from './data';
import { canvasTex } from './props';
import type { PonyRig } from './pony';

const D = LINE_TEXT.drive;
const ROAD_LEN = 520;
const ROAD_HALF = 4;
const BOX0 = 470;
const BOX1 = 480;
const MASS = 870;
const POWER = 80 * 735.5;
const WB = 2.34;

export type DriveBtn = 'gas' | 'brake' | 'left' | 'right';

const CSS = `
.dr-root{position:absolute;inset:0;pointer-events:none;color:#fff;font-family:inherit}
.dr-hidden{display:none}
.dr-gauge{position:absolute;left:18px;bottom:18px;width:190px;height:190px;border-radius:50%;background:radial-gradient(circle at 50% 40%,#1d2430,#0b0f16);border:3px solid #c9b48a;box-shadow:0 6px 30px rgba(0,0,0,.6)}
.dr-gauge svg{width:100%;height:100%}
.dr-gauge b{position:absolute;left:0;right:0;top:118px;text-align:center;font:900 30px/1 inherit}
.dr-gauge small{position:absolute;left:0;right:0;top:152px;text-align:center;font-size:12px;font-weight:800;color:#c9b48a}
.dr-dist{position:absolute;left:222px;bottom:24px;background:rgba(8,12,20,.66);border-radius:12px;padding:7px 12px;font-weight:800;font-size:13px}
.dr-dist b{display:block;font-size:22px}
.dr-msg{position:absolute;left:calc(50% - 190px);top:30%;transform:translate(-50%,-50%);text-align:center;font-size:24px;font-weight:900;text-shadow:0 3px 18px rgba(0,0,0,.85);white-space:nowrap}
.dr-msg.ok{color:#7dffb0}.dr-msg.warn{color:#ffd166}
.dr-keys{position:absolute;left:calc(50% - 190px);top:14px;transform:translateX(-50%);background:rgba(8,12,20,.6);padding:6px 14px;border-radius:99px;font-size:12.5px;font-weight:800;white-space:nowrap}
.dr-pad{position:absolute;right:396px;bottom:18px;display:flex;gap:10px;pointer-events:none}
.dr-pad button,.dr-steer button{pointer-events:auto;border:1px solid rgba(255,255,255,.3);background:rgba(10,16,28,.66);color:#fff;font:900 15px inherit;border-radius:16px;width:92px;height:76px;touch-action:none;user-select:none;-webkit-user-select:none}
.dr-pad button.on,.dr-steer button.on{background:#f07a28;color:#08101c}
.dr-pad [data-b=brake].on{background:#ff6b5b}
.dr-steer{position:absolute;left:330px;bottom:18px;display:flex;gap:10px;pointer-events:none}
.dr-steer button{width:76px}
@media (max-width:760px){
  .dr-gauge{left:8px;top:110px;bottom:auto;width:120px;height:120px;border-width:2px}
  .dr-gauge b{top:72px;font-size:20px}.dr-gauge small{top:96px;font-size:10px}
  .dr-dist{left:136px;top:118px;bottom:auto;font-size:11px}.dr-dist b{font-size:17px}
  .dr-keys{display:none}
  .dr-msg{left:50%;top:44%;font-size:17px;white-space:normal;width:90%}
  .dr-pad{right:8px;bottom:calc(var(--dr-panel,100px) + 8px)}
  .dr-steer{left:8px;bottom:calc(var(--dr-panel,100px) + 8px)}
  .dr-pad button,.dr-steer button{width:72px;height:62px;font-size:13px}
}
`;

export interface DriveState {
  x: number;
  z: number;
  v: number;
  yaw: number;
  top: number;
  done: boolean;
  inBox: boolean | null;
  started: boolean;
}

export class TestDrive {
  readonly group = new THREE.Group();
  private car: PonyRig | null = null;
  private carRoot = new THREE.Group();
  private hud: HTMLElement | null = null;
  private needle: SVGElement | null = null;
  private keys: Record<DriveBtn, boolean> = { gas: false, brake: false, left: false, right: false };
  private touch: Record<DriveBtn, boolean> = { gas: false, brake: false, left: false, right: false };
  hold: Record<DriveBtn, boolean> = { gas: false, brake: false, left: false, right: false };
  s: DriveState = { x: 0, z: 0, v: 0, yaw: 0, top: 0, done: false, inBox: null, started: false };
  private delta = 0;
  private spin = 0;
  private stillT = 0;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private engine = new Drone('sawtooth', 0.35);
  private own: { dispose(): void }[] = [];
  private sun: THREE.DirectionalLight;
  onFinish: ((s: DriveState) => void) | null = null;

  constructor(private makeRig: (color: number) => PonyRig) {
    const g = this.group;
    g.name = 'line-drive';
    g.visible = false;
    g.add(backdrop('day', { radius: 1400 }));
    // 땅(풀밭)
    const gt = canvasTex(256, 256, (c) => {
      c.fillStyle = '#6f8a4a';
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1800; i++) {
        const v = Math.random();
        c.fillStyle = v < 0.5 ? 'rgba(90,120,60,0.35)' : 'rgba(140,150,90,0.3)';
        c.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 2 + Math.random() * 4);
      }
    });
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping;
    gt.repeat.set(160, 160);
    const gm = new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), gm);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(ROAD_LEN / 2, 0, 0);
    ground.receiveShadow = true;
    g.add(ground);
    // 시험로(아스팔트 + 가장자리 흰 줄 + 가운데 점선)
    const rt = canvasTex(512, 128, (c) => {
      c.fillStyle = '#4a4c4f';
      c.fillRect(0, 0, 512, 128);
      for (let i = 0; i < 1400; i++) {
        const v = 60 + Math.random() * 40;
        c.fillStyle = `rgba(${v},${v},${v + 4},0.35)`;
        c.fillRect(Math.random() * 512, Math.random() * 128, 2, 2);
      }
      c.fillStyle = '#e9e6dc';
      c.fillRect(0, 6, 512, 5);
      c.fillRect(0, 117, 512, 5);
      c.fillStyle = '#e8b21f';
      c.fillRect(0, 61, 300, 6);
    });
    rt.wrapS = THREE.RepeatWrapping;
    rt.repeat.set((ROAD_LEN + 60) / 12, 1);
    const rm = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.85 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_LEN + 60, ROAD_HALF * 2), rm);
    road.rotation.x = -Math.PI / 2;
    road.position.set((ROAD_LEN + 60) / 2 - 30, 0.02, 0);
    road.receiveShadow = true;
    g.add(road);
    // 정지 상자(노란 테두리 네 줄)
    const ym = new THREE.MeshStandardMaterial({ color: 0xf2c11d, roughness: 0.6, emissive: 0x6a5200, emissiveIntensity: 0.3 });
    const box = new THREE.Group();
    const bar = (w: number, d: number, x: number, z: number): void => {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ym);
      b.rotation.x = -Math.PI / 2;
      b.position.set(x, 0.035, z);
      box.add(b);
    };
    bar(BOX1 - BOX0, 0.3, (BOX0 + BOX1) / 2, -3.2);
    bar(BOX1 - BOX0, 0.3, (BOX0 + BOX1) / 2, 3.2);
    bar(0.3, 6.7, BOX0, 0);
    bar(0.3, 6.7, BOX1, 0);
    g.add(box);
    // 원뿔 표지(길 양옆 20 m 마다) + 나무
    const coneGeo = new THREE.ConeGeometry(0.22, 0.6, 12);
    coneGeo.translate(0, 0.3, 0);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.6 });
    const nC = Math.floor(ROAD_LEN / 20) * 2;
    const cones = new THREE.InstancedMesh(coneGeo, coneMat, nC);
    const mt = new THREE.Matrix4();
    for (let i = 0; i < nC / 2; i++)
      for (const s of [0, 1]) {
        mt.makeTranslation(20 + i * 20, 0, (s ? 1 : -1) * (ROAD_HALF + 0.8));
        cones.setMatrixAt(i * 2 + s, mt);
      }
    g.add(cones);
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.25, 2.4, 8);
    trunkGeo.translate(0, 1.2, 0);
    const leafGeo = new THREE.ConeGeometry(2.0, 5.5, 10);
    leafGeo.translate(0, 4.6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4330, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3d6a35, roughness: 0.9 });
    const nT = 90;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, nT);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, nT);
    let seed = 7;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < nT; i++) {
      const x = -40 + rnd() * (ROAD_LEN + 120);
      const side = rnd() < 0.5 ? -1 : 1;
      const z = side * (14 + rnd() * 60);
      const s = 0.7 + rnd() * 0.8;
      mt.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
      trunks.setMatrixAt(i, mt);
      leaves.setMatrixAt(i, mt);
    }
    trunks.castShadow = leaves.castShadow = true;
    g.add(trunks, leaves);
    // 출발 쪽 공장 건물(톱날 지붕)
    const wallM = new THREE.MeshStandardMaterial({ color: 0xb9b2a2, roughness: 0.9 });
    const roofM = new THREE.MeshStandardMaterial({ color: 0x5b5a55, roughness: 0.85 });
    const fac = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(46, 8, 34), wallM);
    body.position.set(-48, 4, -6);
    fac.add(body);
    for (let k = 0; k < 6; k++) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(46, 0.3, 6.2), roofM);
      t.position.set(-48, 8.9, -20 + k * 5.6);
      t.rotation.x = 0.28;
      fac.add(t);
    }
    const doorM = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.7 });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), doorM);
    door.rotation.y = Math.PI / 2;
    door.position.set(-24.98, 2.5, 0);
    fac.add(door);
    fac.traverse((o) => ((o as THREE.Mesh).castShadow = (o as THREE.Mesh).receiveShadow = true));
    g.add(fac);
    this.own.push(gt, gm, rt, rm, ym, coneGeo, coneMat, trunkGeo, leafGeo, trunkMat, leafMat, wallM, roofM, doorM);
    // 빛
    g.add(new THREE.HemisphereLight(0xdfeaff, 0x6b6a52, 1.3));
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 80;
    sun.shadow.bias = -0.0006;
    g.add(sun, sun.target);
    this.sun = sun;
    this.carRoot.name = 'drive-car';
    g.add(this.carRoot);
  }

  /** 완성 차로 출발 자리에 서기 */
  start(color: number, layer: HTMLElement, accent: string): void {
    if (this.car) {
      this.carRoot.remove(this.car.group);
      this.car.dispose();
    }
    const rig = this.makeRig(color);
    rig.paint.color.setHex(color);
    rig.paint.metalness = 0.35;
    rig.paint.roughness = 0.34;
    rig.paint.clearcoat = 0.8;
    for (const list of [rig.shell, rig.doors, rig.glass, rig.seats, rig.engine, rig.drive, rig.wheels, rig.trim]) for (const o of list) o.visible = true;
    if (rig.hood) rig.hood.visible = true;
    rig.head.emissiveIntensity = 2.2;
    rig.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = true;
    });
    this.car = rig;
    this.carRoot.add(rig.group);
    this.s = { x: 0, z: 0, v: 0, yaw: 0, top: 0, done: false, inBox: null, started: false };
    this.delta = 0;
    this.stillT = 0;
    this.camInit = false;
    this.group.visible = true;
    this.buildHud(layer, accent);
    this.msg(D.goStart, '');
  }

  private buildHud(layer: HTMLElement, accent: string): void {
    this.hud?.remove();
    const r = document.createElement('div');
    r.className = 'dr-root';
    r.style.setProperty('--ln-c', accent);
    // 속도계 눈금(0~160 km/h, 240° 호)
    const ticks: string[] = [];
    for (let v = 0; v <= 160; v += 10) {
      const a = (-120 + (v / 160) * 240) * (Math.PI / 180);
      const r0 = v % 20 === 0 ? 70 : 76;
      ticks.push(`<line x1="${100 + Math.sin(a) * r0}" y1="${100 - Math.cos(a) * r0}" x2="${100 + Math.sin(a) * 84}" y2="${100 - Math.cos(a) * 84}" stroke="#e8e0c8" stroke-width="${v % 20 === 0 ? 3 : 1.5}"/>`);
      if (v % 40 === 0) ticks.push(`<text x="${100 + Math.sin(a) * 56}" y="${100 - Math.cos(a) * 56 + 5}" fill="#e8e0c8" font-size="14" font-weight="800" text-anchor="middle">${v}</text>`);
    }
    r.innerHTML = `<style>${CSS}</style>
      <div class="dr-gauge"><svg viewBox="0 0 200 200">${ticks.join('')}<g class="dr-needle"><line x1="100" y1="100" x2="100" y2="26" stroke="#ff6b3a" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="100" r="8" fill="#c9b48a"/></g></svg><b>0</b><small>${D.kmh}</small></div>
      <div class="dr-dist">${D.dist}<b>0 ${D.m}</b></div>
      <div class="dr-msg"></div>
      <div class="dr-keys">${D.keys}</div>
      <div class="dr-steer"><button type="button" data-b="left">◀ ${D.left}</button><button type="button" data-b="right">${D.right} ▶</button></div>
      <div class="dr-pad"><button type="button" data-b="brake">${D.brake}</button><button type="button" data-b="gas">${D.gas}</button></div>`;
    layer.appendChild(r);
    this.hud = r;
    this.needle = r.querySelector('.dr-needle');
    r.querySelectorAll<HTMLButtonElement>('button[data-b]').forEach((b) => {
      const k = b.dataset.b as DriveBtn;
      const on = (e: PointerEvent): void => {
        e.preventDefault();
        e.stopPropagation();
        b.setPointerCapture?.(e.pointerId);
        this.touch[k] = true;
        b.classList.add('on');
      };
      const off = (e: PointerEvent): void => {
        e.preventDefault();
        this.touch[k] = false;
        b.classList.remove('on');
      };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('lostpointercapture', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  setPanelHeight(px: number): void {
    this.hud?.style.setProperty('--dr-panel', `${Math.round(px)}px`);
  }

  private msg(text: string, kind: '' | 'ok' | 'warn'): void {
    const m = this.hud?.querySelector('.dr-msg');
    if (!m) return;
    m.textContent = text;
    m.className = `dr-msg ${kind}`;
  }

  key(code: string, down: boolean): boolean {
    let k: DriveBtn | null = null;
    if (code === 'KeyW' || code === 'ArrowUp') k = 'gas';
    else if (code === 'KeyS' || code === 'ArrowDown' || code === 'Space') k = 'brake';
    else if (code === 'KeyA' || code === 'ArrowLeft') k = 'left';
    else if (code === 'KeyD' || code === 'ArrowRight') k = 'right';
    if (!k) return false;
    this.keys[k] = down;
    return true;
  }
  releaseKeys(): void {
    for (const k of Object.keys(this.keys) as DriveBtn[]) {
      this.keys[k] = false;
      this.touch[k] = false;
      this.hold[k] = false;
    }
    this.hud?.querySelectorAll('button').forEach((b) => b.classList.remove('on'));
  }
  private held(k: DriveBtn): boolean {
    return this.keys[k] || this.touch[k] || this.hold[k];
  }

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    if (!this.car || !this.group.visible) return;
    const s = this.s;
    const h = Math.min(0.05, dt);
    const gas = this.held('gas') && !s.done ? 1 : 0;
    const brake = this.held('brake') ? 1 : 0;
    const steer = (this.held('left') ? 1 : 0) - (this.held('right') ? 1 : 0);
    if (gas && !s.started) s.started = true;
    // 앞뒤 힘: 엔진(출력 ÷ 속도, 미끄러지지 않는 한계) − 구름 − 공기 − 브레이크
    const off = Math.abs(s.z) > ROAD_HALF + 0.3;
    const drive = gas ? Math.min(MASS * 3.0, POWER / Math.max(2, s.v)) : 0;
    const roll = (off ? 0.12 : 0.015) * MASS * 9.81;
    const air = 0.5 * 1.2 * 0.72 * s.v * s.v;
    let acc = (drive - roll * Math.sign(s.v) - air) / MASS;
    if (brake) acc -= 7.5;
    s.v = Math.max(0, s.v + acc * h);
    if (s.v < 0.05 && !gas) s.v = 0;
    // 조향: 빠를수록 바퀴를 덜 꺾는다
    const dmax = 0.45 / (1 + (s.v / 7) * (s.v / 7));
    this.delta += (steer * dmax - this.delta) * Math.min(1, h * 6);
    s.yaw += (s.v / WB) * Math.tan(this.delta) * h;
    s.x += Math.cos(s.yaw) * s.v * h;
    s.z -= Math.sin(s.yaw) * s.v * h;
    s.top = Math.max(s.top, s.v);
    // 차 자세(포니 +z 가 앞 → 월드 +x 로)
    const g = this.carRoot;
    g.position.set(s.x, 0, s.z);
    g.rotation.y = s.yaw + Math.PI / 2;
    this.spin += (s.v / this.car.wheelR) * h;
    this.car.wheels.forEach((w, i) => {
      w.rotation.y = i < 2 ? this.delta : 0;
    });
    for (const sp of this.car.spins) sp.rotation.x = this.spin;
    this.car.tail.emissiveIntensity = brake ? 3.4 : 0.6;
    // 정지 판정
    if (s.started && !s.done && s.x > 30 && s.v === 0 && !gas) {
      this.stillT += h;
      if (this.stillT > 0.6) {
        s.done = true;
        s.inBox = s.x >= BOX0 && s.x <= BOX1 && Math.abs(s.z) < 3.2;
        if (s.inBox) {
          this.msg(D.stopOk, 'ok');
          sfx('ok');
        } else {
          this.msg(s.x < BOX0 ? D.stopShort : D.stopOver, 'warn');
          sfx('wrong', 0.6);
        }
        if (s.x < BOX0 && s.x > 30) {
          // 앞에서 멈추면 다시 갈 수 있게
          s.done = false;
          this.stillT = -1.5;
        } else this.onFinish?.(s);
      }
    } else if (s.v > 0) this.stillT = 0;
    if (!s.done && s.started) {
      if (off) this.msg(D.offRoad, 'warn');
      else if (s.x > BOX0 - 70 && s.v > 3) this.msg(D.braking, 'warn');
      else if (s.v > 0.5) this.msg(D.goal, '');
    }
    if (s.x > ROAD_LEN + 25 && !s.done) {
      s.done = true;
      s.inBox = false;
      this.msg(D.stopOver, 'warn');
      this.onFinish?.(s);
    }
    // 소리(자동 변속: 속도 띠마다 높이가 다시 내려감)
    const kmh = s.v * 3.6;
    const band = [0, 25, 50, 80, 200];
    let gi = 0;
    while (gi < 3 && kmh > band[gi + 1]!) gi++;
    const kk = (kmh - band[gi]!) / (band[gi + 1]! - band[gi]!);
    this.engine.set(0.25 + gas * 0.55, 55 + kk * 70 + gi * 6);
    // 계기
    const ang = -120 + (Math.min(160, kmh) / 160) * 240;
    this.needle?.setAttribute('transform', `rotate(${ang} 100 100)`);
    const hb = this.hud?.querySelector('.dr-gauge b');
    if (hb) hb.textContent = String(Math.round(kmh));
    const db = this.hud?.querySelector('.dr-dist b');
    if (db) db.textContent = `${Math.max(0, Math.round(BOX0 - s.x))} ${D.m}`;
    // 그림자 해가 차를 따라간다
    this.sun.position.set(s.x - 20, 40, s.z + 25);
    this.sun.target.position.set(s.x, 0, s.z);
    // 카메라: 차 뒤에서 따라감
    const back = new THREE.Vector3(-Math.cos(s.yaw), 0, Math.sin(s.yaw));
    const want = new THREE.Vector3(s.x, 2.6, s.z).addScaledVector(back, 7.2);
    const look = new THREE.Vector3(s.x, 1.0, s.z).addScaledVector(back, -6);
    if (!this.camInit) {
      this.camPos.copy(want);
      this.camLook.copy(look);
      this.camInit = true;
    }
    const k = 1 - Math.exp(-dt * 5);
    this.camPos.lerp(want, k);
    this.camLook.lerp(look, k);
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
    const el = document.querySelector('canvas');
    const w = el?.clientWidth ?? 0;
    const hh = el?.clientHeight ?? 0;
    if (w >= 760 && hh > 0) camera.setViewOffset(w, hh, 190, 0, w, hh);
    else if (camera.view) camera.clearViewOffset();
  }

  stop(): void {
    this.group.visible = false;
    this.engine.stop();
    this.releaseKeys();
    this.hud?.remove();
    this.hud = null;
  }

  dispose(): void {
    this.stop();
    if (this.car) this.car.dispose();
    this.car = null;
    for (const o of this.own) o.dispose();
  }
}
