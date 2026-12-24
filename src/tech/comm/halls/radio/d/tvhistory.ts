// radio-tv-history 텔레비전, 보내는 쪽의 발달 — 기계식(원판)과 전자식(전자 장치) 모형을 견주고 연표를 끌어 본다. 읽기 전용 전시.
import * as THREE from 'three';
import { type Ctx, type TagBag, D_COLOR, light, statusLine, subHead, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { DX } from './text';
import { Exp3, type Part, type Piece, box, cyl, loc, mergePieces, mesh, panelView, stand } from '../c/util';

const S = TEXT.tvHistory;
const SLOT = SLOTS['radio-tv-history']!;
const PH = 0.8;

export function buildTvHistory(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  woodPlinth(c, px, pz, 1.1, 0.55, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  box(1.9, 0.04, 0.8, M.woodLight, 0, 0.02, 0, st);
  const spin = new THREE.Group();
  spin.position.set(-0.45, 0.5, 0);
  const disc = mesh(new THREE.CircleGeometry(0.3, 40), new THREE.MeshStandardMaterial({ color: 0x2d333d, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }), 0, 0, 0, spin);
  void disc;
  // 나선 구멍 30개(V2-146)는 한 메시로 합쳐 그리기 호출 1번
  const holes: Piece[] = [];
  for (let i = 0; i < 30; i++) {
    const a = (-i * Math.PI * 2) / 30;
    const r = 0.28 - i * 0.0035;
    holes.push({ geo: new THREE.CircleGeometry(0.008, 8), p: [Math.cos(a) * r, Math.sin(a) * r, 0.002] });
  }
  mesh(mergePieces(holes), M.glowD, 0, 0, 0, spin);
  dyn.add(spin);
  box(0.2, 0.34, 0.16, M.iron, -0.45, 0.2, -0.12, st);
  const neon = mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshStandardMaterial({ color: 0x331208, emissive: 0xff6a2a, emissiveIntensity: 1.2 }), -0.45, 0.5, -0.2, dyn);
  void neon;
  const mech = spin;
  // 전자식: 촬영관 + 수상관(브라운관 겉모양만)
  const elec = new THREE.Group();
  elec.position.set(0.5, 0, 0);
  cyl(0.07, 0.07, 0.32, M.glass, -0.15, 0.4, 0, elec, 16).rotation.z = Math.PI / 2;
  box(0.18, 0.14, 0.14, M.iron, -0.38, 0.4, 0, elec);
  box(0.4, 0.3, 0.3, M.ebonite, 0.25, 0.28, 0, elec);
  const scr = mesh(new THREE.PlaneGeometry(0.26, 0.2), M.glowC, 0.25, 0.3, 0.151, elec);
  void scr;
  dyn.add(elec);
  const TG = S.tags;
  tags.add(TG.disc, loc(px, PH, pz, yaw, -0.45, 0.95, 0), { yaw, color: D_COLOR });
  tags.add(TG.neon, loc(px, PH, pz, yaw, -0.45, 0.72, -0.2), { yaw, color: D_COLOR });
  tags.add(TG.motor, loc(px, PH, pz, yaw, -0.45, 0.46, -0.12), { yaw, color: D_COLOR });
  tags.add(TG.camera, loc(px, PH, pz, yaw, 0.12, 0.7, 0), { yaw, color: D_COLOR });
  tags.add(TG.screen, loc(px, PH, pz, yaw, 0.75, 0.74, 0), { yaw, color: D_COLOR });
  light(c, [px, 4.2, pz + Math.cos(yaw) * 1.8], [px, PH + 0.6, pz], { intensity: 140, angle: 0.5, lens: 'cool', color: 0xe8f0ff });

  const k = { mode: 0, idx: 0, active: false, t: 0 };
  let status: ReturnType<typeof statusLine> | null = null;
  let cardEl: HTMLElement | null = null;
  let modeBtns: HTMLButtonElement[] = [];
  const showCard = (): void => {
    const e = S.timeline[k.idx]!;
    if (cardEl) {
      cardEl.replaceChildren();
      const d = document.createElement('div');
      d.className = 'mk-exp-text';
      d.style.cssText = 'padding:8px 12px;border-left:5px solid #7f9de0;background:rgba(127,157,224,0.15);border-radius:8px;font-weight:800;';
      d.textContent = `${DX.yearOf(e.year)} — ${e.text}`;
      cardEl.appendChild(d);
      if (e.year === '1936' || e.year === '1937') {
        const n = document.createElement('div');
        n.className = 'mk-exp-note';
        n.textContent = S.timelineNote;
        cardEl.appendChild(n);
      }
    }
  };
  const setMode = (m: number): void => {
    k.mode = m;
    modeBtns.forEach((b, i) => b.classList.toggle('is-on', i === m));
    status?.set(m === 0 ? DX.mechLine : S.exp.elecBubble, 'info');
  };
  const exp = new Exp3({
    id: S.id,
    title: S.title,
    line: S.line,
    desc: S.desc,
    also: S.also,
    more: S.more,
    notes: ['simple', 'size'],
    get view() {
      return panelView(px, PH + 0.4, pz, yaw, 3.2, 1.0, 0.1);
    },
    get viewPhone() {
      return panelView(px, PH + 0.5, pz, yaw, 3.4, 1.0, 0);
    },
    orbit: [1.6, 6],
    build(x, p) {
      k.active = true;
      status = statusLine(p);
      subHead(p, DX.mode);
      const ch = p.choices([S.exp.mech, S.exp.elec], (i) => setMode(i), 0);
      modeBtns = Array.from(ch.el.querySelectorAll('button')) as HTMLButtonElement[];
      subHead(p, DX.timeline);
      p.slider({
        label: DX.step,
        min: 0,
        max: S.timeline.length - 1,
        step: 1,
        value: k.idx,
        format: (v) => DX.yearOf(S.timeline[v]!.year),
        ends: [S.timeline[0]!.year, S.timeline[S.timeline.length - 1]!.year],
        onInput: (v) => {
          k.idx = v;
          showCard();
        }
      });
      cardEl = document.createElement('div');
      p.body.appendChild(cardEl);
      showCard();
      void x;
      setMode(0);
    },
    update(dt) {
      k.t += dt;
      mech.rotation.z -= dt * 1.2;
      // 크기를 0 가까이 줄이면 그리기 호출이 그대로 남으므로 보이기/숨기기로 바꾼다
      mech.visible = k.mode === 0;
      neon.visible = k.mode === 0;
      elec.visible = k.mode === 1;
    },
    exit() {
      k.active = false;
      status = null;
      cardEl = null;
      modeBtns = [];
    }
  });
  c.kit.station({ id: S.id, title: S.title, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.1, experience: exp });
  return { stations: 1, update() {} };
}
