// ★ signal-beacon-play 횃불 수로 소식 전하기(봉수 기둥 묶음 2/3 · 주인공 체험).
// 방에는 남쪽 줄의 큰 디오라마(나무 탁자 위 산등성이 다섯 봉우리와 봉수대, 불이 차례로 넘어가는 모습이 되풀이됨)를 두고,
// [E] 를 누르면 전용 장면(scene.ts)으로 들어간다. 소식 카드 고르기 → 불 수 정하기 → 「불 올리기」 → 봉수대가 받은 수만큼 다시 올려 다음으로,
// 서울 봉수대에 닿으면 병조 앞 판에 도장. 안개를 끼우면 가운데 봉수대 다음이 어두운 채로 남아 끊기고, 「사람이 달려가 알리기」로 이어 간다.
// 낮에는 연기, 밤에는 불빛. 쉬움(불 수 표가 보임, 카드 다섯) / 보통(표 숨김, 두 카드를 견주어 더 급한 쪽에 더 많은 불), 시범 보기, 실패 까닭.
// 체험용으로 정한 것: 급한 정도 카드, 봉수대 다섯 곳·거리(줄여 그림), 넘어가는 빠르기(빠르게 보여 줌), 봉수대 크기.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type TagBag, Demo, addStation, sgSix, statusLine, subHead, light, woodPlinth, canvasTex, A_COLOR, FIRE, type Status } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { FONT, css } from '../../../../../musk/kit/text';
import { sixCard } from '../../../../shared/sixCard';
import { noteEl } from '../../../../shared/note';
import { buildBeaconScene, PEAKS, FOG_AT, ORIGIN, type BeaconScene } from './scene';
import type { Part } from './index';

const B = TEXT.beaconPlay;
const SLOT = SLOTS['signal-beacon-play']!;
/** 봉수대 하나에서 다음으로 넘어가는 시간(초) — 체험용(실제보다 빠르게) */
const STEP = 1.3;
/** 사람이 달려가는 시간(초) — 체험용 */
const RUN = 4.2;
const PAIRS: [number, number][] = [
  [0, 4],
  [0, 2],
  [1, 4],
  [0, 3],
  [2, 4],
  [1, 3]
];

/** 검증 훅(개발 때만): window.__signalA[전시대 id] = { 단계 이름: 함수 } */
export function testHook(id: string, steps: Record<string, () => void>): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as { __signalA?: Record<string, Record<string, () => void>> };
  (w.__signalA ??= {})[id] = steps;
}

// ───────── 방의 디오라마(걷는 동안 보이는 겉모습) ─────────

function buildDiorama(c: Ctx, tags: TagBag): { update(dt: number, t: number): void } {
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw; // π: 북쪽(통로)을 봄
  const TOP = 0.82;
  const HW = 2.1;
  const HD = 0.9;
  woodPlinth(c, X, Z, HW, HD, TOP, 0);
  // 탁자 위 땅(흙) + 산 다섯(작은 원뿔) + 돌 봉수대 — 정적
  const st = new THREE.Group();
  st.position.set(X, TOP, Z);
  c.statics.add(st);
  const land = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 - 0.1, 0.06, HD * 2 - 0.1), c.M.earth);
  land.position.y = 0.03;
  st.add(land);
  const sx = (HW * 2 - 0.6) / 36; // 장면 x(−18~18) → 탁자
  const peaks: THREE.Vector3[] = [];
  PEAKS.forEach(([x, h, z], i) => {
    const px = x * sx;
    const pz = -z * 0.06 - 0.15; // 남쪽 줄이라 탁자의 북쪽(통로 쪽)이 앞: 장면의 앞(+z)을 −z 로
    const ph = 0.18 + h * 0.035;
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.34 + h * 0.015, ph, 14), i % 2 ? c.M.grass : c.M.earth);
    m.position.set(px, 0.06 + ph / 2, pz);
    st.add(m);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.04, 10), c.M.stone);
    base.position.set(px, 0.06 + ph + 0.02, pz);
    st.add(base);
    peaks.push(new THREE.Vector3(X + px, TOP + 0.06 + ph + 0.05, Z + pz));
  });
  // 병조(작은 건물)
  const off = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.16), c.M.hanji);
  off.position.set(HW - 0.28, 0.12, -0.45);
  const offRoof = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.1, 4), c.M.roof);
  offRoof.position.set(HW - 0.28, 0.23, -0.45);
  offRoof.rotation.y = Math.PI / 4;
  st.add(off, offRoof);
  // 뒤판(해 질 녘 산 그림) — 탁자 남쪽 가장자리에 세움
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(HW * 2, 1.3),
    c.P.get('sg:dioramaBack', () => {
      const t = canvasTex(1024, 330, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 330);
        gr.addColorStop(0, '#3a2c48');
        gr.addColorStop(0.6, '#c8703a');
        gr.addColorStop(1, '#f0b070');
        g.fillStyle = gr;
        g.fillRect(0, 0, 1024, 330);
        g.fillStyle = '#2a2026';
        g.beginPath();
        g.moveTo(0, 330);
        for (let x = 0; x <= 1024; x += 32) g.lineTo(x, 230 - 50 * Math.abs(Math.sin(x / 140)) - 20 * Math.sin(x / 47));
        g.lineTo(1024, 330);
        g.fill();
      });
      return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.45, roughness: 0.9 });
    })
  );
  back.position.set(X, TOP + 0.65, Z + HD - 0.02);
  back.rotation.y = Math.PI; // 북쪽을 봄
  c.statics.add(back);
  // 불꽃(움직임) — 봉수대마다 작은 불 하나, 차례로 켜졌다 꺼지는 되풀이
  const fl = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 1, 8), c.M.fire, peaks.length);
  fl.frustumCulled = false;
  c.kit.root.add(fl);
  // 이름표
  tags.add(B.title, [X, TOP + 1.45, Z + HD - 0.06], { yaw, color: A_COLOR });
  light(c, [X, 4.4, Z - 2.0], [X, TOP + 0.3, Z], { intensity: 150, angle: 0.5, color: 0xffd0a0 });
  const m4 = new THREE.Matrix4();
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    update(_dt, t) {
      const cyc = (t * 0.6) % (peaks.length + 2.5);
      peaks.forEach((p, i) => {
        if (cyc >= i && cyc < peaks.length + 1.5) {
          const h = 0.1 + 0.02 * Math.sin(t * 13 + i);
          m4.makeScale(1, h, 1).setPosition(p.x, p.y + h / 2, p.z);
          fl.setMatrixAt(i, m4);
        } else fl.setMatrixAt(i, hide);
      });
      fl.instanceMatrix.needsUpdate = true;
    }
  };
}

// ───────── 체험 ─────────

type Lv = 0 | 1;

class BeaconPlay implements Experience {
  private x: ExperienceCtx | null = null;
  private lv: Lv = 0;
  private card = 0;
  private fires = 1;
  private night = false;
  private fog = false;
  private pair: [number, number] = [0, 4];
  private pairSent: (number | null)[] = [null, null];
  private pairPick = 0;
  // 전달 상태
  private running = false;
  private t = 0;
  private sentN = 0;
  private reached = -1; // 불이 올라간 마지막 봉수대
  private blocked = false;
  private runK: number | null = null;
  private ranOnce = false;
  private sentCard = 0;
  // 창 조각
  private host: HTMLElement | null = null;
  private st: Status | null = null;
  private runBtn: HTMLButtonElement | null = null;
  private fogBtn: HTMLButtonElement | null = null;
  private hud: HTMLElement | null = null;
  private hudRow: HTMLElement | null = null;
  private hudMsg: HTMLElement | null = null;
  private demo = new Demo();
  private demoBtn: HTMLButtonElement | null = null;
  private camAt = -1;
  private prevLook: { scene: THREE.Scene; fog: THREE.Fog | THREE.FogExp2 | null; bg: THREE.Scene['background'] } | null = null;

  constructor(private s: BeaconScene) {}

  /** 장면 안개·바탕을 이 장면의 하늘빛으로(방의 짙은 안개가 산을 덮지 않게). 나갈 때 되돌린다 */
  private applyLook(): void {
    let o: THREE.Object3D = this.s.group;
    while (o.parent) o = o.parent;
    const scene = o as THREE.Scene;
    if (!(scene as THREE.Scene).isScene) return;
    if (!this.prevLook) this.prevLook = { scene, fog: scene.fog, bg: scene.background };
    const L = this.s.look();
    scene.fog = new THREE.Fog(L.color, L.near, L.far);
    scene.background = new THREE.Color(L.color);
  }
  private restoreLook(): void {
    const p = this.prevLook;
    if (!p) return;
    p.scene.fog = p.fog;
    p.scene.background = p.bg;
    this.prevLook = null;
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    x.isolate(this.s.group);
    this.s.group.visible = true;
    this.applyLook();
    const p = x.panel;
    p.title(B.title, B.line);
    p.choices([TEXT.ui.easy, TEXT.ui.normal], (i) => {
      this.stopDemo();
      this.lv = i === 0 ? 0 : 1;
      this.resetAll();
      this.render();
    });
    this.host = document.createElement('div');
    p.body.appendChild(this.host);
    this.st = statusLine(p);
    sixCard(p.body, B.six, { mode: 'tabs', start: 'use', color: A_COLOR });
    sgSix(p.body);
    p.text(B.desc);
    for (const n of ['shrunk', 'faster', 'size'] as const) {
      const w = document.createElement('div');
      w.style.margin = '4px 0';
      w.appendChild(noteEl(n));
      p.body.appendChild(w);
    }
    p.text(B.more, 'mk-exp-note');
    // 화면 위 띠: 봉수대 다섯의 불 수
    this.hud = document.createElement('div');
    const narrow = window.innerWidth < 700;
    Object.assign(this.hud.style, { position: 'absolute', left: narrow ? '50%' : 'calc(50% - 110px)', top: narrow ? '132px' : '12px', transform: 'translateX(-50%)', width: narrow ? 'min(620px, 94vw)' : 'min(540px, calc(100vw - 560px))', padding: '8px 10px', borderRadius: '12px', background: 'rgba(26,18,12,.84)', border: `1px solid ${css(A_COLOR)}99`, color: '#f6ecd4', pointerEvents: 'none', font: `700 ${narrow ? 12 : 14}px ${FONT}`, boxSizing: 'border-box' });
    this.hudRow = document.createElement('div');
    Object.assign(this.hudRow.style, { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px', textAlign: 'center' });
    this.hud.appendChild(this.hudRow);
    if (narrow) {
      this.hudMsg = document.createElement('div');
      Object.assign(this.hudMsg.style, { marginTop: '6px', fontSize: '12px', lineHeight: '1.4', fontWeight: '700' });
      this.hud.appendChild(this.hudMsg);
    }
    x.layer.appendChild(this.hud);
    this.lv = 0;
    this.resetAll();
    this.render();
    this.camAt = -1;
    this.aim(0, 1.2);
  }

  exit(): void {
    this.stopDemo();
    this.s.group.visible = false;
    this.resetAll();
    this.s.setNight(false);
    this.s.setFog(false);
    this.restoreLook();
    this.hud?.remove();
    this.hud = null;
    this.hudMsg = null;
    this.x = null;
  }

  // ── 카메라: 넓은 화면은 다섯 봉우리를 한눈에, 좁은 화면은 불이 있는 곳을 따라간다 ──
  private aim(i: number, dur = 0.9): void {
    const x = this.x;
    if (!x) return;
    const asp = window.innerWidth / Math.max(1, window.innerHeight);
    if (asp >= 1.0) {
      if (this.camAt === 99) return;
      this.camAt = 99;
      const k = asp >= 1.5 ? 1 : 1.25;
      // 오른쪽 창이 화면 오른쪽을 덮으므로 보는 점을 동쪽으로 옮겨 봉우리 다섯과 병조가 왼쪽 빈 곳에 오게
      const tgt: [number, number, number] = [ORIGIN.x + 2.4, ORIGIN.y + 4.5, ORIGIN.z - 3];
      x.focus({ pos: [tgt[0], tgt[1] + 10 * k, tgt[2] + 47 * k], target: tgt }, dur);
      x.setOrbitLimits(18, 80);
      return;
    }
    const j = Math.max(0, Math.min(PEAKS.length - 2, i));
    if (j === this.camAt) return;
    this.camAt = j;
    const a = this.s.peakPos(j);
    const b = this.s.peakPos(j + 1);
    // 폰은 창이 아래 절반을 덮으므로 보는 점을 내려 봉우리가 위쪽 절반에 오게
    const tgt: [number, number, number] = [(a.x + b.x) / 2, (a.y + b.y) / 2 - 1.2, (a.z + b.z) / 2];
    x.focus({ pos: [tgt[0], tgt[1] + 9, tgt[2] + 27], target: tgt }, dur);
    x.setOrbitLimits(12, 50);
  }

  // ── 창 ──
  private render(): void {
    const h = this.host;
    const x = this.x;
    if (!h || !x) return;
    h.innerHTML = '';
    const p = x.panel;
    const take = (el: HTMLElement): void => {
      h.appendChild(el);
    };
    if (this.lv === 0) {
      take(subHead(p, B.tableTitle));
      const tb = document.createElement('div');
      Object.assign(tb.style, { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', margin: '4px 0 8px' });
      for (const r of B.table) {
        const d = document.createElement('div');
        Object.assign(d.style, { border: `2px solid ${css(FIRE)}`, borderRadius: '10px', padding: '6px 4px', textAlign: 'center', font: `800 14px ${FONT}` });
        d.innerHTML = `<div style="font-size:18px">${r.n}</div><div>${r.t}</div>`;
        tb.appendChild(d);
      }
      h.appendChild(tb);
      take(subHead(p, B.cardsTitle));
      take(p.choices(B.cards, (i) => this.pickCard(i), this.card).el);
    } else {
      take(subHead(p, B.pairTitle));
      take(p.text(B.pairHint));
      const labels = this.pair.map((ci, k) => (this.pairSent[k] !== null ? `${B.cards[ci]!} · ${B.fireUnit(this.pairSent[k]!)}` : B.cards[ci]!));
      take(p.choices(labels, (i) => this.pickPair(i), this.pairPick).el);
    }
    const cn = document.createElement('div');
    cn.style.margin = '2px 0 6px';
    cn.appendChild(noteEl(B.cardsNote));
    h.appendChild(cn);
    take(subHead(p, B.fires));
    take(p.choices([1, 2, 3, 4, 5].map((n) => B.fireUnit(n)), (i) => this.pickFires(i + 1), this.fires - 1).el);
    take(p.choices([TEXT.ui.day, TEXT.ui.night], (i) => this.setNight(i === 1), this.night ? 1 : 0).el);
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
    const btn = (label: string, f: () => void, primary = false): HTMLButtonElement => {
      const b = p.button(label, f, primary);
      row.appendChild(b);
      return b;
    };
    btn(B.send, () => this.userSend(), true);
    this.fogBtn = btn(this.fog ? B.fogOn : B.fogBtn, () => this.toggleFog());
    this.runBtn = btn(B.runner, () => this.startRun());
    this.runBtn.disabled = !(this.blocked && this.runK === null);
    btn(B.detail, () => this.say(B.detailText, 'info'));
    this.demoBtn = btn(this.demo.running ? TEXT.ui.demoStop : TEXT.ui.demo, () => (this.demo.running ? this.stopDemo() : this.startDemo()));
    btn(TEXT.ui.reset, () => {
      this.stopDemo();
      this.resetAll();
      this.render();
      this.say(B.hint, 'info');
    });
    h.appendChild(row);
    this.paintHud();
  }

  /** 상태 글: 창의 상태 줄 + 화면 위 띠의 둘째 줄(폰에서 창이 아래로 밀려도 보이게) */
  private say(text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void {
    this.st?.set(text, kind);
    if (this.hudMsg) {
      this.hudMsg.textContent = text;
      this.hudMsg.style.color = kind === 'ok' ? '#9be3b0' : kind === 'bad' ? '#ffb0a4' : '#f6ecd4';
    }
  }

  private pickCard(i: number): void {
    this.card = i;
  }
  private pickPair(i: number): void {
    this.pairPick = i;
  }
  private pickFires(n: number): void {
    this.fires = n;
  }
  private setNight(on: boolean): void {
    this.night = on;
    this.s.setNight(on);
    this.applyLook();
    this.say(on ? TEXT.beaconModel.nightNote : TEXT.beaconModel.dayNote, 'info');
  }
  private toggleFog(): void {
    this.fog = !this.fog;
    this.s.setFog(this.fog);
    if (this.fogBtn) this.fogBtn.textContent = this.fog ? B.fogOn : B.fogBtn;
    this.say(this.fog ? B.fogged : B.hint, 'info');
  }

  private resetRun(): void {
    this.running = false;
    this.t = 0;
    this.reached = -1;
    this.blocked = false;
    this.runK = null;
    this.ranOnce = false;
    for (let i = 0; i < PEAKS.length; i++) this.s.setFires(i, 0);
    this.s.setStamp(0);
    this.s.setRunner(null);
  }
  private resetAll(): void {
    this.resetRun();
    this.card = 0;
    this.fires = 1;
    this.pair = PAIRS[Math.floor(Math.random() * PAIRS.length)]!;
    this.pairSent = [null, null];
    this.pairPick = 0;
    if (this.fog) {
      this.fog = false;
      this.s.setFog(false);
    }
    this.say(B.hint, 'info');
  }

  /** 검증용(개발 훅): 짝의 k번째 소식을 그 소식에 맞는 불의 수로 보낸다 */
  testSendPair(k: number): void {
    this.pairPick = k;
    this.fires = this.pair[k]! + 1;
    this.render();
    this.userSend();
  }

  private userSend(): void {
    this.stopDemo();
    this.send(this.lv === 0 ? this.card : this.pair[this.pairPick]!, this.fires);
  }

  private send(card: number, n: number): void {
    this.resetRun();
    this.sentCard = card;
    this.sentN = n;
    this.running = true;
    this.reached = 0;
    this.s.setFires(0, n);
    this.say(B.sending, 'info');
    if (this.runBtn) this.runBtn.disabled = true;
    this.camAt = -1;
    this.aim(0);
    this.paintHud();
  }

  private startRun(): void {
    if (!this.blocked || this.runK !== null) return;
    this.runK = 0;
    this.say(B.running, 'info');
    if (this.runBtn) this.runBtn.disabled = true;
  }

  private stopDemo(): void {
    if (!this.demo.running) return;
    this.demo.stop();
    if (this.demoBtn) this.demoBtn.textContent = TEXT.ui.demo;
  }
  private startDemo(): void {
    this.lv = 0;
    this.resetAll();
    this.render();
    const D = B.demoSteps;
    this.demo.start([
      {
        at: 0,
        run: () => {
          this.card = 0;
          this.fires = 1;
          this.render();
          this.send(0, 1);
          this.say(D[0]!, 'info');
        }
      },
      {
        at: 8,
        run: () => {
          this.card = 4;
          this.fires = 5;
          this.render();
          this.send(4, 5);
          this.say(D[1]!, 'info');
        }
      },
      {
        at: 16,
        run: () => {
          if (!this.fog) this.toggleFog();
          this.card = 2;
          this.fires = 3;
          this.render();
          this.send(2, 3);
          this.say(D[2]!, 'info');
        }
      },
      {
        at: 23,
        run: () => {
          this.say(`${B.badFog} ${TEXT.ui.demoEnd}`, 'bad');
          if (this.demoBtn) this.demoBtn.textContent = TEXT.ui.demo;
        }
      }
    ]);
    if (this.demoBtn) this.demoBtn.textContent = TEXT.ui.demoStop;
  }

  /** 서울에 닿은 뒤 판정 */
  private judge(): void {
    const n = this.sentN;
    const card = this.sentCard;
    let msg: string;
    let ok: boolean;
    if (this.lv === 0) {
      ok = n === card + 1;
      msg = ok ? B.ok : card === 0 && n === 5 ? B.badCount : B.badCountGeneric(n, B.cards[card]!);
    } else {
      const k = this.pair.indexOf(card);
      this.pairSent[k] = n;
      const [a, b] = this.pair;
      const na = this.pairSent[0] ?? null;
      const nb = this.pairSent[1] ?? null;
      if (na === null || nb === null) {
        ok = true;
        msg = `${B.fireUnit(n)} — 「${B.cards[card]!}」. ${B.pairHint}`;
        this.pairPick = k === 0 ? 1 : 0;
        this.render();
        this.say(this.ranOnce ? `${B.ran} ${msg}` : msg, 'info');
        return;
      }
      const relOk = nb > na;
      const lowOk = a !== 0 || na === 1;
      const highOk = b !== 4 || nb === 5;
      ok = relOk && lowOk && highOk;
      if (ok) msg = B.okPair;
      else if (!relOk) msg = B.badPair;
      else if (!lowOk) msg = a === 0 && na === 5 ? B.badCount : B.badCountGeneric(na, B.cards[a]!);
      else msg = B.badCountGeneric(nb, B.cards[b]!);
      this.pairSent = [null, null];
      this.render();
    }
    this.s.setStamp(n);
    this.say(this.ranOnce ? `${B.ran} ${msg}` : msg, ok ? 'ok' : 'bad');
  }

  private paintHud(): void {
    const r = this.hudRow;
    if (!r) return;
    r.innerHTML = '';
    PEAKS.forEach((_p, i) => {
      const n = i <= this.reached ? this.sentN : 0;
      const d = document.createElement('div');
      const dots = Array.from({ length: 5 }, (_v, k) => `<span style="display:inline-block;width:9px;height:9px;margin:1px;border-radius:50%;background:${k < n ? css(FIRE) : 'rgba(255,255,255,.18)'}"></span>`).join('');
      const fogHere = this.fog && i === FOG_AT;
      const cut = this.blocked && i === FOG_AT + 1 && this.runK === null;
      d.innerHTML = `<div style="opacity:.85;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${B.names[i]}${fogHere ? ` · ${TEXT.ui.fog}` : ''}</div><div>${dots}</div><div style="font-size:11px;min-height:14px;color:${cut ? '#ff9a8a' : '#f6ecd4'}">${n ? B.fireUnit(n) : cut ? '…' : ''}</div>`;
      r.appendChild(d);
    });
  }

  update(dt: number, t: number): void {
    this.s.update(dt, t);
    this.demo.update(dt);
    if (this.runK !== null && this.blocked) {
      this.runK += dt / RUN;
      this.s.setRunner(this.runK);
      if (this.runK >= 1) {
        // 사람이 닿음 → 다음 봉수대가 불을 올리고 다시 이어 간다
        this.s.setRunner(null);
        this.runK = null;
        this.blocked = false;
        this.ranOnce = true;
        this.reached = FOG_AT + 1;
        this.s.setFires(this.reached, this.sentN);
        this.running = true;
        this.t = 0;
        this.aim(this.reached);
        this.paintHud();
      }
      return;
    }
    if (!this.running) return;
    this.t += dt;
    if (this.t < STEP) return;
    this.t = 0;
    const next = this.reached + 1;
    if (next >= PEAKS.length) {
      this.running = false;
      this.judge();
      return;
    }
    // 안개 낀 봉수대의 다음은 불빛·연기를 보지 못한다(사람이 달려가기 전까지)
    if (this.fog && this.reached === FOG_AT && !this.ranOnce) {
      this.running = false;
      this.blocked = true;
      this.say(B.badFog, 'bad');
      if (this.runBtn) this.runBtn.disabled = this.demo.running;
      this.paintHud();
      return;
    }
    this.reached = next;
    this.s.setFires(next, this.sentN, this.fog && next === FOG_AT);
    this.aim(next);
    this.paintHud();
  }
}

export function buildBeaconPlay(c: Ctx, tags: TagBag): Part {
  const dio = buildDiorama(c, tags);
  const scene = buildBeaconScene(c);
  const exp = new BeaconPlay(scene);
  const [X, Z] = SLOT.pos;
  addStation(c, { id: B.id, title: B.title, pos: [X, Z - 0.6], exp, reach: 3.2, bubbleY: 2.3, verb: B.verb });
  testHook(B.id, {
    open: () => c.kit.open(B.id),
    pair0: () => exp.testSendPair(0),
    pair1: () => exp.testSendPair(1)
  });
  return {
    stations: 1,
    update(dt, t) {
      dio.update(dt, t);
    }
  };
}
