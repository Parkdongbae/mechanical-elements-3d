// 전시대 e-gmp-platform: 전기차 전용 플랫폼 — 평평한 바닥 배터리와 앞뒤 모터가 보이는 스케이트보드 뼈대(실물 크기).
// 체험: ① 급속 충전(충전 시간 눈금: 10→80% 약 18분, 800 V/400 V 전류 비교) ② V2L(캠핑 조명·전기 주전자를 차에 연결하면 켜짐, 최대 3.6 kW).

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots, Particles, glowSprite } from '../../../../musk/kit/fx';
import { emissive } from '../../../../musk/kit/mats';
import { sfx } from '../../../../musk/kit/audio';
import { Bag, vcMat } from './bag';
import { buildSuv, type SuvModel } from './suv';
import { fillEvInner, type InnerRig } from './inner';
import { tag, disposeTree, PH } from './common';
import { NOW, KICKER } from './data';

export const GMP_W = 6.6;
export const GMP_D = 3.4;
const CAR_X = -0.75;
const PORT = new THREE.Vector3(CAR_X + 2.33, PH + 0.72, 0);
const POST = new THREE.Vector3(2.75, 0, 1.2);
const TABLE = new THREE.Vector3(2.7, 0, -0.95);

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function cable(pts: THREE.Vector3[], color: number): THREE.Mesh {
  const bag = new Bag();
  const c = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3).getPoints(18);
  for (let i = 0; i < c.length - 1; i++) bag.rod(c[i]!, c[i + 1]!, 0.018, color, 6);
  return bag.mesh(vcMat(0.7, 0))!;
}

export interface GmpDisplay {
  object: THREE.Group;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildGmp(_kit: HallKit): GmpDisplay {
  const g = new THREE.Group();

  const ev = buildSuv('ev', 0x7ea6d8);
  ev.group.rotation.y = -Math.PI / 2;
  ev.group.position.set(CAR_X, PH, 0);
  g.add(ev.group);
  const rig = fillEvInner(ev, true);
  ev.setPeel(0.86);
  rig.setCharge(0.1);

  // 충전기 기둥 + 충전구(차 뒤)
  const props = new Bag();
  props.box(0.1, 0.1, 0.16, PORT.x + 0.0, PORT.y - 0.05, PORT.z, 0x1c2026);
  props.box(0.5, 1.5, 0.3, POST.x, PH, POST.z, 0x2d343d);
  props.box(0.44, 0.3, 0.02, POST.x - 0.0, PH + 1.0, POST.z - 0.16, 0x151a20);
  props.box(0.5, 0.06, 0.34, POST.x, PH + 1.5, POST.z, 0x1c2026);
  props.box(0.02, 0.3, 0.3, POST.x - 0.26, PH + 0.95, POST.z, 0x2ad39a);
  props.box(0.02, 0.06, 0.18, POST.x - 0.26, PH + 0.72, POST.z, 0xe8f4ff);
  // 탁자
  props.box(1.1, 0.04, 0.8, TABLE.x, PH + 0.5, TABLE.z, 0x8a6a45);
  for (const [dx, dz] of [[-0.47, -0.32], [0.47, -0.32], [-0.47, 0.32], [0.47, 0.32]] as const) props.box(0.05, 0.5, 0.05, TABLE.x + dx, PH, TABLE.z + dz, 0x5b5f66);
  // 멀티탭
  props.box(0.28, 0.04, 0.1, TABLE.x - 0.1, PH + 0.54, TABLE.z + 0.28, 0x2b2f36);
  // 캠핑 조명: 받침·고리·윗뚜껑
  const LAMP = new THREE.Vector3(TABLE.x + 0.3, PH + 0.54, TABLE.z - 0.15);
  props.cyl(0.075, 0.08, 0.03, LAMP.x, LAMP.y, LAMP.z, 0x30343b);
  props.cyl(0.085, 0.07, 0.02, LAMP.x, LAMP.y + 0.23, LAMP.z, 0x30343b);
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) props.cyl(0.006, 0.006, 0.2, LAMP.x + Math.cos(a) * 0.07, LAMP.y + 0.03, LAMP.z + Math.sin(a) * 0.07, 0x30343b, 5);
  // 전기 주전자
  const KET = new THREE.Vector3(TABLE.x - 0.28, PH + 0.54, TABLE.z - 0.05);
  props.cyl(0.095, 0.105, 0.22, KET.x, KET.y, KET.z, 0xcfd5dc, 18);
  props.cyl(0.07, 0.095, 0.03, KET.x, KET.y + 0.22, KET.z, 0xcfd5dc, 18);
  props.cyl(0.02, 0.02, 0.03, KET.x, KET.y + 0.25, KET.z, 0x2b2f36, 8);
  props.boxC(0.12, 0.03, 0.04, KET.x - 0.12, KET.y + 0.16, KET.z, 0xcfd5dc, 0, 0, 0.5);
  props.boxC(0.03, 0.2, 0.05, KET.x + 0.13, KET.y + 0.12, KET.z, 0x2b2f36, 0, 0, 0.18);
  const propMesh = props.mesh(vcMat(0.4, 0.4))!;
  g.add(propMesh);

  // 캠핑 조명 유리(켜면 빛남)
  const lampMat = emissive(0xffe6a8, 0.05, 0x3a3a34);
  lampMat.transparent = true;
  lampMat.opacity = 0.85;
  const lampGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.2, 14), lampMat);
  lampGlass.position.set(LAMP.x, LAMP.y + 0.13, LAMP.z);
  g.add(lampGlass);
  const halo = glowSprite(0xffd27a, 0.9, 0.9);
  halo.position.copy(lampGlass.position);
  halo.visible = false;
  g.add(halo);
  const lampLight = new THREE.PointLight(0xffe0a0, 0, 4, 2);
  lampLight.position.copy(lampGlass.position);
  g.add(lampLight);
  // 주전자 표시등
  const ketLed = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), emissive(0x35f0c0, 0.05, 0x203028));
  ketLed.position.set(KET.x + 0.0, KET.y + 0.1, KET.z + 0.105);
  g.add(ketLed);
  const steam = new Particles({ kind: 'smoke', count: 30, color: 0xffffff, life: [0.9, 1.6], size: [0.18, 0.5], rate: 14, velocity: [0, 0.45, 0], spread: 0.15, gravity: -0.05, drag: 0.5, radius: 0.015, opacity: 0.38 });
  steam.position.set(KET.x - 0.12, KET.y + 0.3, KET.z);
  steam.emitting = false;
  g.add(steam);

  // 케이블 둘(충전·V2L)
  const cCharge = cable([PORT.clone(), V(PORT.x + 0.2, PH + 0.3, 0.1), V(PORT.x + 0.7, PH + 0.1, 0.7), V(POST.x - 0.05, PH + 0.95, POST.z - 0.18)], 0x20262d);
  const cV2l = cable([PORT.clone(), V(PORT.x + 0.2, PH + 0.3, -0.1), V(PORT.x + 0.5, PH + 0.1, -0.6), V(TABLE.x - 0.1, PH + 0.56, TABLE.z + 0.28)], 0xff7a2a);
  cV2l.visible = false;
  g.add(cCharge, cV2l);

  // 충전 전기 흐름 점(충전기 → 차)
  const chargeFlow = new FlowDots(new THREE.CatmullRomCurve3([V(POST.x - 0.05, PH + 0.95, POST.z - 0.18), V(PORT.x + 0.7, PH + 0.12, 0.7), V(PORT.x + 0.2, PH + 0.3, 0.1), PORT.clone(), V(PORT.x - 0.4, 0.4, 0.0), V(0.2, 0.34, 0)], false, 'catmullrom', 0.3), { count: 28, color: 0x35f0c0, size: 0.06, speed: 1.4 });
  chargeFlow.visible = false;
  g.add(chargeFlow);

  const dev = { lamp: false, kettle: false };
  const refreshDev = (): void => {
    lampMat.emissiveIntensity = dev.lamp ? 6 : 0.05;
    halo.visible = dev.lamp;
    lampLight.intensity = dev.lamp ? 6 : 0;
    (ketLed.material as THREE.MeshStandardMaterial).emissiveIntensity = dev.kettle ? 4 : 0.05;
    steam.emitting = dev.kettle;
    cV2l.visible = dev.lamp || dev.kettle;
  };

  const exp = new GmpExperience(g, ev, rig, { cCharge, cV2l, chargeFlow, refreshDev, dev, steam });
  return {
    object: g,
    experience: exp,
    update(dt) {
      rig.update(dt);
      if (chargeFlow.visible) chargeFlow.update(dt);
      steam.update(dt);
    },
    dispose() {
      rig.dispose();
      ev.dispose();
      chargeFlow.geometry.dispose();
      (chargeFlow.material as THREE.Material).dispose();
    }
  };
}

interface Hooks {
  cCharge: THREE.Mesh;
  cV2l: THREE.Mesh;
  chargeFlow: FlowDots;
  refreshDev(): void;
  dev: { lamp: boolean; kettle: boolean };
  steam: Particles;
}

class GmpExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private tab = 0;
  private min = 0;
  private playing = false;
  private volt = 0;
  private tags = new THREE.Group();
  private slider: { set(v: number): void } | null = null;
  private meterCurrent: { set(k: number, text?: string): void } | null = null;
  private meterPower: { set(k: number, text?: string): void } | null = null;
  private status: HTMLElement | null = null;

  constructor(
    private obj: THREE.Group,
    private ev: SuvModel,
    private rig: InnerRig,
    private h: Hooks
  ) {}

  enter(x: ExperienceCtx): void {
    this.x = x;
    this.tab = 0;
    this.min = 0;
    this.playing = false;
    this.volt = 0;
    x.panel.title(NOW.gmp.title, KICKER);
    this.obj.add(this.tags);
    this.addTags();
    this.render();
    x.setOrbitLimits(3, 10);
  }

  private addTags(): void {
    const T = NOW.gmp.tags;
    const add = (text: string, px: number, py: number, pz: number): void => {
      const s = tag(text, 0.15);
      s.position.set(px, py, pz);
      this.tags.add(s);
    };
    add(T[0]!, CAR_X, 0.62, 0.0);
    add(T[1]!, CAR_X - 1.5, 1.15, 0);
    add(T[2]!, CAR_X + 1.5, 1.15, 0);
    add(T[4]!, POST.x, PH + 1.8, POST.z);
    add(T[5]!, TABLE.x - 0.28, PH + 1.05, TABLE.z - 0.05);
    add(T[6]!, TABLE.x + 0.3, PH + 1.0, TABLE.z - 0.15);
    add(T[3]!, PORT.x - 0.2, PORT.y + 0.45, PORT.z + 0.0);
  }

  private render(): void {
    const x = this.x!;
    const T = NOW.gmp;
    x.panel.clear();
    x.panel.text(T.intro);
    x.panel.choices([...T.tabs], (i) => this.setTab(i), this.tab);
    if (this.tab === 0) this.renderCharge(x);
    else this.renderV2l(x);
    x.panel.text(T.scale, 'mk-exp-note');
    const wp = this.obj.localToWorld(new THREE.Vector3(0, 0, 0));
    if (this.tab === 0) x.focus({ pos: [wp.x - 0.8, 2.3, wp.z + 6.4], target: [wp.x + 0.3, 0.55, wp.z] }, 0.9);
    else x.focus({ pos: [wp.x + 1.4, 1.9, wp.z + 4.2], target: [wp.x + 2.1, 0.65, wp.z - 0.4] }, 0.9);
  }

  private setTab(i: number): void {
    if (i === this.tab) return;
    this.tab = i;
    this.playing = false;
    this.h.dev.lamp = false;
    this.h.dev.kettle = false;
    this.h.refreshDev();
    this.h.cCharge.visible = i === 0;
    this.h.chargeFlow.visible = i === 0 && this.min > 0;
    sfx('blip', 0.6);
    this.render();
  }

  private soc(): number {
    return 10 + (70 * this.min) / 18;
  }

  private renderCharge(x: ExperienceCtx): void {
    const C = NOW.gmp.charge;
    this.slider = x.panel.slider({
      label: C.slider,
      min: 0,
      max: 18,
      step: 0.5,
      value: this.min,
      ends: [C.ends[0]!, C.ends[1]!],
      format: (v) => C.format(Math.round(v), Math.round(10 + (70 * v) / 18)),
      onInput: (v) => {
        this.playing = false;
        this.setMin(v);
      }
    });
    x.panel.button('충전 시작', () => {
      if (this.min >= 18) this.setMin(0);
      this.playing = true;
      sfx('ok', 0.6);
    }, true);
    const card = x.panel.card();
    card.set(C.card[0]!, C.card[1]!, C.card[2]!);
    x.panel.text(C.voltTitle, 'mk-exp-note');
    x.panel.choices([...C.volts], (i) => this.setVolt(i), this.volt);
    this.meterCurrent = x.panel.meter(C.currentLabel);
    this.setVolt(this.volt);
    x.panel.text([...C.voltText]);
    x.panel.text(C.note, 'mk-exp-note');
    this.setMin(this.min);
  }

  private setVolt(i: number): void {
    this.volt = i;
    this.meterCurrent?.set(i === 0 ? 0.5 : 1, NOW.gmp.charge.current[i]!);
  }

  private setMin(v: number): void {
    this.min = v;
    const soc = this.soc();
    this.rig.setCharge(soc / 100);
    this.h.chargeFlow.visible = this.tab === 0 && v > 0 && v < 18;
    this.slider?.set(v);
  }

  private renderV2l(x: ExperienceCtx): void {
    const V2 = NOW.gmp.v2l;
    x.panel.text([...V2.text]);
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    x.panel.body.appendChild(row);
    const mk = (label: string, key: 'lamp' | 'kettle'): void => {
      const b = x.panel.button(`${label}: ${V2.off}`, () => {
        this.h.dev[key] = !this.h.dev[key];
        b.textContent = `${label}: ${this.h.dev[key] ? V2.on : V2.off}`;
        b.classList.toggle('mk-btn-primary', this.h.dev[key]);
        this.h.refreshDev();
        sfx(this.h.dev[key] ? 'ok' : 'blip', 0.6);
        this.refreshMeter();
      });
      row.appendChild(b);
    };
    mk(V2.lamp, 'lamp');
    mk(V2.kettle, 'kettle');
    this.meterPower = x.panel.meter(V2.meter);
    this.status = x.panel.text('', 'mk-exp-note');
    x.panel.text(V2.note, 'mk-exp-note');
    this.refreshMeter();
  }

  private refreshMeter(): void {
    const V2 = NOW.gmp.v2l;
    const { lamp, kettle } = this.h.dev;
    const k = (lamp ? 0.06 : 0) + (kettle ? 0.42 : 0);
    this.meterPower?.set(k, V2.meterEnds);
    if (this.status) this.status.textContent = !lamp && !kettle ? V2.none : lamp && kettle ? V2.both : lamp ? V2.onlyLamp : V2.onlyKettle;
  }

  update(dt: number): void {
    if (this.playing) {
      this.setMin(Math.min(18, this.min + dt * 2.2));
      if (this.min >= 18) {
        this.playing = false;
        sfx('ok', 0.5);
      }
    }
  }

  exit(): void {
    this.playing = false;
    this.h.dev.lamp = false;
    this.h.dev.kettle = false;
    this.h.refreshDev();
    this.h.cCharge.visible = true;
    this.h.chargeFlow.visible = false;
    this.rig.setCharge(0.1);
    this.ev.setPeel(0.86);
    this.slider = null;
    this.meterCurrent = null;
    this.meterPower = null;
    this.status = null;
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
    this.x = null;
  }
}
