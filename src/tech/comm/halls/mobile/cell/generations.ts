// mobile-generations 세대 견줌판(큰 체험) — 세대 계단 다섯 칸, 세대 단추를 누르면 그 세대에서 보낼 수 있는 것만 전화기 화면에 켜져요.
// 쉬움: 세대 단추로 연도 카드 보기 / 보통: 보낼 것 카드 다섯 장을 처음 보낼 수 있게 된 세대에 놓기.
// 연도·이름은 data.ts(값 표 V3-076~088)의 것만 쓴다. 3세대는 우리나라 2000년 10월·일본 2001년 10월을 함께 적고 순서 말은 없다.
import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, A_COLOR, Demo, Exp, addStation, boxPlinth, ease, levelChoice, light, localToWorld, panelPhotos, pickOn, statusLine, testHook } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { FONT } from '../../../../../musk/kit/text';
import { sfx } from '../../../../../musk/kit/audio';
import { T } from './text';
import { box, cyl, mesh, stand, standView } from './util';

const S = TEXT.generations;
const SLOT = SLOTS['mobile-generations']!;
/** 카드(S.cards)마다 처음 보낼 수 있게 된 세대 번호(0 = 1세대) — 글 초안의 세대별 「보낼 수 있게 된 것」 */
const START = [0, 1, 1, 2, 4];
const GEN_X = (i: number): number => -0.2 + i * 0.5;
const STEP_H = (i: number): number => 0.2 + i * 0.2;

export function buildGenerations(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.8;
  boxPlinth(c, px, pz, 2.1, 0.8, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;

  // 뒤쪽 낮은 벽(전화기 받침 뒤) 없음 — 계단 + 전화기만
  const stepMats: THREE.MeshStandardMaterial[] = [];
  const markMats: THREE.MeshStandardMaterial[] = [];
  const steps: THREE.Mesh[] = [];
  const mastGeo = new THREE.CylinderGeometry(0.012, 0.018, 0.2, 8);
  for (let i = 0; i < 5; i++) {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.07 - i * 0.012, 0.72, c.bright ? 0.44 : 0.34), roughness: 0.55, metalness: 0.1, emissive: A_COLOR, emissiveIntensity: 0 });
    stepMats.push(m);
    const s = mesh(new THREE.BoxGeometry(0.46, STEP_H(i), 0.7), m, GEN_X(i), STEP_H(i) / 2, 0.1, dyn);
    steps.push(s);
    const mm = new THREE.MeshStandardMaterial({ color: 0xe9edf1, roughness: 0.4, metalness: 0.3, emissive: 0x6fe0ff, emissiveIntensity: 0 });
    markMats.push(mm);
    mesh(mastGeo, mm, GEN_X(i), STEP_H(i) + 0.1, 0.1, dyn);
    for (const k of [0, 1, 2]) {
      const a = mesh(new THREE.BoxGeometry(0.05, 0.08, 0.012), mm, GEN_X(i) + Math.sin((k * 2 * Math.PI) / 3) * 0.032, STEP_H(i) + 0.18, 0.1 + Math.cos((k * 2 * Math.PI) / 3) * 0.032, dyn);
      a.rotation.y = (k * 2 * Math.PI) / 3;
    }
  }

  // 연도 팻말(계단 앞에 세운 판)
  const plateBoard = new Board(1300, 170, 2.6, 0.34, (g, w, h) => {
    g.fillStyle = c.bright ? '#f2e6cf' : '#1d1810';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a24a';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    // 팻말에는 세대 이름만(연도는 한 세대에 나라·표준이 여럿이라 세대를 누르면 카드에 값 표 문장으로 보인다)
    for (let i = 0; i < 5; i++) {
      const cx = (GEN_X(i) - 0.8) * 500 + w / 2;
      g.fillStyle = c.bright ? '#2a1d12' : '#f6ecd6';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 58px ${FONT}`;
      g.fillText(T.gen.gens[i]!, cx, h / 2 + 2);
    }
  }, 0.4);
  plateBoard.mesh.position.set(0.8, 0.22, 0.58);
  plateBoard.mesh.rotation.x = -0.12;
  dyn.add(plateBoard.mesh);
  box(2.6, 0.04, 0.08, M.alu, 0.8, 0.045, 0.6, st);

  // 전화기(몸체 + 화면)
  const phone = new THREE.Group();
  phone.position.set(-1.35, 0.1, -0.05);
  phone.rotation.y = 0.18;
  dyn.add(phone);
  box(0.98, 1.6, 0.08, M.ink, 0, 0.8, 0, phone);
  const phoneScr = new Board(520, 840, 0.88, 1.42, () => {}, 0.7);
  phoneScr.mesh.position.set(0, 0.8, 0.045);
  phone.add(phoneScr.mesh);
  box(0.4, 0.04, 0.3, M.alu, 0, 0.02, -0.08, phone);

  // ── 이름표 ──
  const tp = (lx: number, ly: number, lz: number): [number, number, number] => localToWorld(px, pz, yaw, lx, PH + ly, lz);
  tags.add(T.gen.tags.stairs, tp(0.9, 1.3, 0.1), { yaw, color: A_COLOR });
  tags.add(T.gen.tags.plate, tp(-0.2, 0.05, 0.85), { yaw, color: A_COLOR });
  tags.add(T.gen.tags.tower, tp(GEN_X(1) - 0.05, STEP_H(1) + 0.62, 0.1), { yaw, color: A_COLOR });
  light(c, [px - Math.sin(yaw) * 0.2, 3.9, pz + Math.cos(yaw) * 1.5], [px, PH + 0.6, pz], { intensity: 110, angle: 0.62, color: 0xffd9a6 });

  // ── 체험 상태 ──
  const demo = new Demo();
  const state = {
    level: 0 as 0 | 1,
    gen: -1,
    korea: true,
    placed: S.cards.map(() => false),
    sel: -1
  };
  const lit = [0, 0, 0, 0, 0];
  let status: ReturnType<typeof statusLine> | null = null;
  let genSeg: { el: HTMLElement; set(i: number): void } | null = null;
  let yearCard: { set(big: string, title: string, note?: string): void } | null = null;
  let carryEl: HTMLElement | null = null;
  let tray: HTMLElement | null = null;
  let koreaBtn: HTMLButtonElement | null = null;
  let hintEl: HTMLElement | null = null;
  let stopPick: (() => void) | null = null;

  const shown = (): number[] => {
    const out: number[] = [];
    for (let i = 0; i < S.cards.length; i++) {
      if (state.gen < START[i]!) continue;
      if (state.level === 1 && !state.placed[i]) continue;
      out.push(i);
    }
    return out;
  };
  const drawPhone = (): void => {
    const list = shown();
    phoneScr.setDraw((g, w, h) => {
      g.fillStyle = '#0d1320';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#6fe0ff';
      g.font = `800 40px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(state.gen >= 0 ? T.gen.gens[state.gen]! : T.gen.phoneTitle, w / 2, 56);
      g.strokeStyle = 'rgba(111,224,255,0.4)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(40, 100);
      g.lineTo(w - 40, 100);
      g.stroke();
      if (!list.length) {
        g.fillStyle = '#9fb3c8';
        g.font = `700 30px ${FONT}`;
        g.fillText(state.gen < 0 ? T.gen.nothing.slice(0, 14) : '', w / 2, h / 2 - 20);
        g.fillText(state.gen < 0 ? T.gen.nothing.slice(14, 28) : '', w / 2, h / 2 + 24);
        return;
      }
      list.forEach((ci, k) => {
        const y = 150 + k * 128;
        g.fillStyle = 'rgba(111,224,255,0.14)';
        g.beginPath();
        g.roundRect(30, y - 46, w - 60, 100, 18);
        g.fill();
        // 그림 부호
        const ix = 88;
        g.strokeStyle = '#ffd166';
        g.fillStyle = '#ffd166';
        g.lineWidth = 6;
        if (ci === 0) {
          for (const r of [10, 22, 34]) {
            g.beginPath();
            g.arc(ix - 20, y + 4, r, -0.9, 0.9);
            g.stroke();
          }
        } else if (ci === 1) {
          g.font = `800 34px ${FONT}`;
          g.fillText('0 1', ix, y + 5);
        } else if (ci === 2) {
          g.beginPath();
          g.roundRect(ix - 34, y - 24, 68, 44, 10);
          g.stroke();
          g.beginPath();
          g.moveTo(ix - 14, y + 20);
          g.lineTo(ix - 22, y + 36);
          g.lineTo(ix, y + 20);
          g.fill();
        } else if (ci === 3) {
          g.beginPath();
          g.roundRect(ix - 36, y - 24, 72, 48, 8);
          g.stroke();
          g.beginPath();
          g.moveTo(ix - 8, y - 12);
          g.lineTo(ix + 14, y);
          g.lineTo(ix - 8, y + 12);
          g.fill();
        } else {
          for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
            g.beginPath();
            g.arc(ix - 22 + a * 22, y - 20 + b * 22, 5, 0, Math.PI * 2);
            g.fill();
          }
        }
        g.fillStyle = '#eef4ff';
        g.font = `800 ${S.cards[ci]!.length > 8 ? 31 : 40}px ${FONT}`;
        g.textAlign = 'left';
        g.fillText(S.cards[ci]!, 150, y + 4);
        g.textAlign = 'center';
      });
    });
  };
  drawPhone();

  const showGen = (): void => {
    if (!yearCard) return;
    if (state.gen < 0) {
      yearCard.set('', T.gen.start, '');
      if (carryEl) carryEl.textContent = '';
      return;
    }
    const g = S.gens[state.gen]!;
    // 우리나라의 일이 값 표에 없는 세대(4세대)는 그 줄을 내지 않는다
    const kor = state.korea ? g.korea : '';
    yearCard.set(g.name, `${T.gen.world} — ${g.world}`, kor ? `${S.korea}: ${kor}` : '');
    if (carryEl) carryEl.textContent = `${T.gen.carry}: ${g.carry}`;
  };
  const trayPaint = (): void => {
    if (!tray) return;
    tray.style.display = state.level === 1 ? 'flex' : 'none';
    tray.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => {
      b.disabled = state.placed[i]!;
      b.classList.toggle('is-on', state.sel === i);
      b.style.opacity = state.placed[i] ? '0.45' : '1';
    });
  };
  const setGen = (i: number): void => {
    state.gen = i;
    genSeg?.set(i);
    showGen();
    drawPhone();
  };
  const onGen = (i: number, announce = true): void => {
    if (state.level === 1 && state.sel >= 0) {
      const k = state.sel;
      const s0 = START[k]!;
      state.sel = -1;
      if (i === s0) {
        state.placed[k] = true;
        setGen(i);
        const done = state.placed.every(Boolean);
        status?.set(done ? `${T.gen.right(S.cards[k]!, S.gens[i]!.name)} ${S.ok}` : T.gen.right(S.cards[k]!, S.gens[i]!.name), done ? 'ok' : 'info');
        if (announce) sfx(done ? 'ok' : 'blip', done ? 0.7 : 0.3);
      } else {
        setGen(i);
        status?.set(i < s0 ? S.bad : T.gen.late, 'bad');
        if (announce) sfx('wrong', 0.5);
      }
      trayPaint();
      return;
    }
    setGen(i);
    status?.set(S.gens[i]!.name + ' · ' + (state.level === 1 ? T.gen.normalHint : T.gen.easyHint), 'info');
  };
  const selCard = (k: number): void => {
    if (state.placed[k]) return;
    state.sel = state.sel === k ? -1 : k;
    if (state.sel >= 0) status?.set(T.gen.pickCard(S.cards[k]!), 'info');
    trayPaint();
  };
  const reset = (): void => {
    state.gen = -1;
    state.korea = true;
    state.sel = -1;
    state.placed = S.cards.map(() => false);
    genSeg?.set(-1);
    if (koreaBtn) koreaBtn.textContent = state.korea ? T.gen.koreaHide : T.gen.koreaBtn;
    showGen();
    drawPhone();
    trayPaint();
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, S.also],
    get view() {
      return standView(px, PH, pz, yaw, 5.4, 2.6, 0.13, 0.55);
    },
    viewPhone: { pos: localToWorld(px, pz, yaw, 0.15, PH + 3.0, 7.4), target: localToWorld(px, pz, yaw, 0.15, PH + 0.3, 0.1) },
    notes: ['simple'],
    more: S.more,
    orbit: [2.4, 7],
    build(x, p) {
      void x;
      levelChoice(
        p,
        (lv) => {
          demo.stop();
          state.level = lv;
          reset();
          if (hintEl) hintEl.textContent = lv === 0 ? T.gen.easyHint : T.gen.normalHint;
          status?.set(lv === 0 ? T.gen.start : T.gen.normalHint, 'info');
        },
        state.level
      );
      hintEl = p.text(state.level === 0 ? T.gen.easyHint : T.gen.normalHint);
      genSeg = p.choices(S.gens.map((g) => g.name), (i) => {
        demo.stop();
        onGen(i);
      }, state.gen);
      yearCard = p.card();
      carryEl = p.text('');
      koreaBtn = p.button(state.korea ? T.gen.koreaHide : T.gen.koreaBtn, () => {
        demo.stop();
        state.korea = !state.korea;
        if (koreaBtn) koreaBtn.textContent = state.korea ? T.gen.koreaHide : T.gen.koreaBtn;
        showGen();
      });
      tray = document.createElement('div');
      Object.assign(tray.style, { display: 'none', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      S.cards.forEach((nm, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn';
        b.textContent = nm;
        b.draggable = true;
        b.addEventListener('click', () => {
          demo.stop();
          selCard(k);
        });
        b.addEventListener('dragstart', (e) => {
          e.dataTransfer?.setData('text/plain', String(k));
          if (!state.placed[k]) state.sel = k;
          trayPaint();
        });
        tray!.appendChild(b);
      });
      p.body.appendChild(tray);
      // 세대 단추에 카드를 끌어다 놓을 수도 있어요
      genSeg.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => {
        b.addEventListener('dragover', (e) => e.preventDefault());
        b.addEventListener('drop', (e) => {
          e.preventDefault();
          const k = Number(e.dataTransfer?.getData('text/plain'));
          if (Number.isFinite(k) && k >= 0) state.sel = k;
          onGen(i);
        });
      });
      status = statusLine(p);
      const dbtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          demo.stop();
          dbtn.textContent = TEXT.ui.demo;
          return;
        }
        reset();
        dbtn.textContent = TEXT.ui.demoStop;
        const end = (): void => {
          dbtn.textContent = TEXT.ui.demo;
          status?.set(TEXT.ui.demoEnd, 'ok');
        };
        if (state.level === 0) {
          demo.start([...[0, 1, 2, 3, 4].map((i) => ({ at: 0.5 + i * 1.3, run: () => onGen(i, false) })), { at: 7.4, run: () => { state.korea = true; showGen(); } }, { at: 9.2, run: end }]);
        } else {
          const order = [0, 1, 2, 3, 4];
          demo.start([...order.flatMap((k, n) => [{ at: 0.5 + n * 1.8, run: () => selCard(k) }, { at: 1.2 + n * 1.8, run: () => onGen(START[k]!, false) }]), { at: 10.5, run: end }]);
        }
      });
      p.button(TEXT.ui.reset, () => {
        demo.stop();
        dbtn.textContent = TEXT.ui.demo;
        reset();
        status?.set(state.level === 0 ? T.gen.start : T.gen.normalHint, 'info');
      });
      panelPhotos(p, S.id);
      stopPick = pickOn(c, steps, (hit) => {
        const i = steps.indexOf(hit.object as THREE.Mesh);
        if (i >= 0) {
          demo.stop();
          onGen(i);
        }
      });
      reset();
      status.set(T.gen.start, 'info');
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      stopPick?.();
      stopPick = null;
      state.level = 0;
      state.gen = -1;
      state.korea = true;
      state.sel = -1;
      state.placed = S.cards.map(() => false);
      drawPhone();
      status = null;
      genSeg = null;
      yearCard = null;
      carryEl = null;
      tray = null;
      koreaBtn = null;
      hintEl = null;
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.4, bubbleY: 2.5 });

  testHook(S.id, {
    gen3: () => onGen(2),
    allEasy: () => {
      for (let i = 0; i < 5; i++) onGen(i, false);
    }
  });
  void cyl;
  return {
    stations: 1,
    update(dt) {
      for (let i = 0; i < 5; i++) {
        lit[i] = ease(lit[i]!, i <= state.gen ? 1 : 0, dt, 5);
        stepMats[i]!.emissiveIntensity = lit[i]! * (i === state.gen ? 0.9 : 0.35);
        markMats[i]!.emissiveIntensity = lit[i]! * 2.4;
      }
    }
  };
}
