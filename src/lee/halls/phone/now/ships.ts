// 전시대 phone-shipments: 스마트폰 출하량·매출에서 삼성의 몫. 같은 사실을 다른 줄자(조사 기관·기준·기간)로 재면 다른 숫자가 나온다.
// 값은 값 표 M201~M203 그대로: 시장 조사 기관 아이디시 확정 값(2026년 3분기 출하량 22.4%·5,780만 대·전체 2억 5,810만 대·1년 전보다 21.2% 감소·1위와 2위 차이 0.2%p),
// 카운터포인트 조사(2026년 3분기 출하량 22%·매출 19%), 카운터포인트 발표를 전한 보도(2025년 연간 출하량 19%, 2위). 다른 회사 이름·점유율은 쓰지 않는다.
// 조사 기관 이름과 기준 시점은 화면에 항상 보인다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { FONT, roundRect } from '../../../../musk/kit/text';
import type { Ctx } from '../common';
import { canvasTex } from '../common';
import { NOW } from '../data';
import { DemoSeq } from '../demoSeq';
import { PH, SPOTS, clamp, type Disp } from './nowCommon';

const S = SPOTS.ships;
const BAR_L = 4.4;
const BAR_H = 0.3;
const BAR_D = 0.46;
const ROW_Z = [0.15, 0.82];

type State = { big: string; title: string; rows: readonly (readonly [string, number])[]; note: string };

export const SHIPS_W = S.hw * 2;
export const SHIPS_D = S.hd * 2;

export function buildShips(c: Ctx): Disp {
  const T = NOW.shipments;
  const root = new THREE.Group();
  root.name = 'now-ships';
  const g = new THREE.Group();
  g.scale.setScalar(0.84);
  g.position.y = PH * (1 - 0.84);
  root.add(g);

  // 뒤판(그림 글: 상태에 따라 다시 그린다)
  const BW = 1536;
  const BH = 820;
  const bcv = document.createElement('canvas');
  bcv.width = BW;
  bcv.height = BH;
  const bg = bcv.getContext('2d')!;
  const btex = new THREE.CanvasTexture(bcv);
  btex.colorSpace = THREE.SRGBColorSpace;
  btex.anisotropy = 8;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.6, (4.6 * BH) / BW), new THREE.MeshBasicMaterial({ map: btex, toneMapped: false }));
  board.position.set(0, PH + 0.42 + (4.6 * BH) / BW / 2, -1.5);
  g.add(board);
  const frameMat = c.P.get('ships:frame', () => new THREE.MeshStandardMaterial({ color: 0x2b3038, metalness: 0.6, roughness: 0.4 }));
  for (const lx of [-2.1, 2.1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.1), frameMat);
    leg.position.set(lx, PH + 0.225, -1.52);
    g.add(leg);
  }

  // 눈금 판(막대 뒤 바닥)
  const tick = new THREE.Mesh(
    new THREE.PlaneGeometry(BAR_L + 0.5, 0.34),
    new THREE.MeshBasicMaterial({
      map: canvasTex(1536, 128, (gg) => {
        gg.clearRect(0, 0, 1536, 128);
        gg.fillStyle = 'rgba(14,22,32,0.92)';
        roundRect(gg, 0, 0, 1536, 128, 20);
        gg.fill();
        gg.fillStyle = '#d9e6f2';
        gg.font = `800 40px ${FONT}`;
        gg.textBaseline = 'middle';
        gg.textAlign = 'center';
        const x0 = (0.25 / (BAR_L + 0.5)) * 1536;
        const span = (BAR_L / (BAR_L + 0.5)) * 1536;
        T.ticks.forEach((t, i) => {
          const x = x0 + (span * i) / 4;
          gg.fillText(t, x, 90);
          gg.fillStyle = '#9fd8ff';
          gg.fillRect(x - 2, 14, 4, 34);
          gg.fillStyle = '#d9e6f2';
        });
      }),
      toneMapped: false,
      transparent: true
    })
  );
  tick.rotation.x = -Math.PI / 2 + 0.7;
  tick.position.set(0, PH + 0.12, -0.64);
  g.add(tick);

  // 막대(바탕 + 삼성 몫 두 줄, 한 번에 그린다)
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.15 }), 4);
  const col = new THREE.Color();
  bars.setColorAt(0, col.set(0xb7c2cf));
  bars.setColorAt(1, col.set(0xb7c2cf));
  bars.setColorAt(2, col.set(0x19b7a8));
  bars.setColorAt(3, col.set(0x19b7a8));
  g.add(bars);

  // 줄 이름 판(앞쪽에 비스듬히)
  const LW = 2048;
  const LH = 300;
  const lcv = document.createElement('canvas');
  lcv.width = LW;
  lcv.height = LH;
  const lg = lcv.getContext('2d')!;
  const ltex = new THREE.CanvasTexture(lcv);
  ltex.colorSpace = THREE.SRGBColorSpace;
  ltex.anisotropy = 8;
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(BAR_L + 0.5, ((BAR_L + 0.5) * LH) / LW), new THREE.MeshBasicMaterial({ map: ltex, toneMapped: false }));
  lab.rotation.x = -1.25;
  // 판 아랫변이 받침 윗면 위에 오게 올린다(전에는 아래 반쪽이 받침 속에 묻혀 둘째 줄이 잘렸다)
  lab.position.set(0, PH + 0.02 + (((BAR_L + 0.5) * LH) / LW / 2) * Math.cos(1.25), 1.38);
  g.add(lab);

  // ── 상태 ──
  const st = { base: 0, period: 0, shown: [0, 0], target: [0, 0] };
  const cur = (): State => T.states[st.base]![st.period]! as unknown as State;
  const m4 = new THREE.Matrix4();
  const place = (): void => {
    for (let r = 0; r < 2; r++) {
      const have = r < cur().rows.length;
      const z = ROW_Z[r]!;
      // 바탕
      m4.compose(new THREE.Vector3(0, PH + BAR_H / 2 + 0.01, z), new THREE.Quaternion(), new THREE.Vector3(have ? BAR_L : 0.001, have ? BAR_H : 0.001, BAR_D));
      bars.setMatrixAt(r, m4);
      // 삼성 몫
      const len = (st.shown[r]! / 100) * BAR_L;
      m4.compose(new THREE.Vector3(-BAR_L / 2 + len / 2, PH + BAR_H / 2 + 0.03, z + 0.01), new THREE.Quaternion(), new THREE.Vector3(Math.max(0.001, len), BAR_H + 0.04, BAR_D + 0.04));
      bars.setMatrixAt(2 + r, m4);
    }
    bars.instanceMatrix.needsUpdate = true;
  };
  const drawBoard = (): void => {
    const s = cur();
    bg.clearRect(0, 0, BW, BH);
    bg.fillStyle = '#0e1620';
    roundRect(bg, 0, 0, BW, BH, 40);
    bg.fill();
    bg.textBaseline = 'alphabetic';
    bg.textAlign = 'left';
    bg.fillStyle = '#9fd8ff';
    bg.font = `800 46px ${FONT}`;
    bg.fillText(T.board.title, 56, 90);
    bg.fillStyle = '#ffffff';
    bg.font = `800 54px ${FONT}`;
    bg.fillText(s.title, 56, 170);
    // 큰 숫자(줄마다)
    const rows = s.rows;
    if (rows.length === 0) {
      bg.fillStyle = '#e9edf2';
      bg.font = `800 120px ${FONT}`;
      bg.fillText(s.big, 56, 330);
    } else {
      rows.forEach((r, i) => {
        const x = 56 + i * 640;
        bg.fillStyle = '#19e0cf';
        bg.font = `800 150px ${FONT}`;
        bg.fillText(`${r[1]}%`, x, 330);
        bg.fillStyle = '#9fd8ff';
        bg.font = `700 32px ${FONT}`;
        bg.fillText(T.board.src, x, 380);
        bg.fillStyle = '#ffffff';
        bg.font = `800 36px ${FONT}`;
        wrapLines(bg, r[0], 580).forEach((ln, k) => bg.fillText(ln, x, 424 + k * 44));
      });
    }
    bg.fillStyle = '#d9e6f2';
    bg.font = `700 34px ${FONT}`;
    wrapLines(bg, s.note, BW - 112).forEach((ln, k) => bg.fillText(ln, 56, 540 + k * 46));
    bg.fillStyle = '#7f93a8';
    bg.font = `700 30px ${FONT}`;
    bg.fillText(T.board.foot, 56, 740);
    bg.fillStyle = '#ffd37a';
    bg.fillText(T.board.asOf, 56, 786);
    btex.needsUpdate = true;
  };
  const drawLabel = (): void => {
    const s = cur();
    lg.clearRect(0, 0, LW, LH);
    lg.fillStyle = 'rgba(14,22,32,0.94)';
    roundRect(lg, 0, 0, LW, LH, 26);
    lg.fill();
    lg.textBaseline = 'alphabetic';
    lg.textAlign = 'left';
    if (s.rows.length === 0) {
      lg.fillStyle = '#e9edf2';
      lg.font = `800 52px ${FONT}`;
      lg.fillText(`${s.title} · ${T.board.none}`, 40, 120);
    } else {
      // 앞쪽 줄이 판에 가깝다(줄 1 = 뒤, 줄 2 = 앞)
      const order = [1, 0];
      order.forEach((r, k) => {
        const row = s.rows[r];
        if (!row) return;
        lg.fillStyle = '#19e0cf';
        lg.font = `800 60px ${FONT}`;
        lg.fillText(`${row[1]}%`, 40, 100 + k * 110);
        lg.fillStyle = '#ffffff';
        lg.font = `800 46px ${FONT}`;
        lg.fillText(`${row[0]}`, 300, 98 + k * 110);
      });
    }
    lg.fillStyle = '#7f93a8';
    lg.font = `700 30px ${FONT}`;
    lg.fillText(`${s.title} · ${T.board.asOf}`, 40, 276);
    ltex.needsUpdate = true;
  };
  const set = (base: number, period: number): void => {
    st.base = base;
    st.period = period;
    const rows = cur().rows;
    st.target = [rows[0]?.[1] ?? 0, rows[1]?.[1] ?? 0];
    drawBoard();
    drawLabel();
  };
  set(0, 0);
  st.shown = [0, 0];
  place();

  const exp = new ShipsExperience(root, st, set, cur);
  return {
    object: root,
    experience: exp,
    update(dt) {
      let ch = false;
      for (let i = 0; i < 2; i++) {
        const d = st.target[i]! - st.shown[i]!;
        if (Math.abs(d) > 0.01) {
          st.shown[i] = st.shown[i]! + d * Math.min(1, dt * 5);
          ch = true;
        }
      }
      if (ch) place();
    },
    dispose() {
      btex.dispose();
      ltex.dispose();
      void clamp;
    }
  };
}

/** 글을 칸 너비에 맞춰 줄로 나눈다(한글은 글자 단위로 자른다) */
function wrapLines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const t = line ? `${line} ${word}` : word;
    if (g.measureText(t).width <= maxW) line = t;
    else {
      if (line) out.push(line);
      line = word;
    }
  }
  if (line) out.push(line);
  return out;
}

class ShipsExperience implements Experience {
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private demo: DemoSeq | null = null;

  constructor(
    private obj: THREE.Group,
    private st: { base: number; period: number },
    private set: (b: number, p: number) => void,
    private cur: () => State
  ) {}

  private show(): void {
    const s = this.cur();
    this.card?.set(s.big, s.title, s.rows.map((r) => `${r[0]}`).join(' · '));
  }

  enter(x: ExperienceCtx): void {
    const T = NOW.shipments;
    x.panel.title(T.title, T.kicker);
    x.panel.text([T.desc[0]!]);
    x.panel.text(T.baseLabel, 'mk-exp-note');
    const baseC = x.panel.choices(
      [...T.bases],
      (i) => {
        this.demo?.stop();
        this.set(i, this.st.period);
        this.show();
        sfx('blip', 0.5);
      },
      this.st.base
    );
    x.panel.text(T.periodLabel, 'mk-exp-note');
    const periodC = x.panel.choices(
      [...T.periods],
      (i) => {
        this.demo?.stop();
        this.set(this.st.base, i);
        this.show();
        sfx('blip', 0.5);
      },
      this.st.period
    );
    this.card = x.panel.card();
    this.show();
    // 시범 보기: 출하량·2026년 3분기 → 출하량·2025년 연간 → 매출·2026년 3분기 → 매출·2025년 연간(값 없음) → 처음
    const go = (b: number, p: number) => (): void => {
      baseC.set(b);
      periodC.set(p);
      this.set(b, p);
      this.show();
      sfx('blip', 0.4);
    };
    this.demo = new DemoSeq([go(0, 0), go(0, 1), go(1, 0), go(1, 1), go(0, 0)], 2.6);
    x.panel.button(T.demo, () => this.demo?.start());
    x.panel.text([T.desc[1]!]);
    x.panel.text([T.desc[2]!], 'mk-exp-note');
    const w = this.obj.localToWorld(new THREE.Vector3(0, 0, 0));
    // 앞 이름판까지 화면 안에 들어오게 더 위에서 내려다본다(남쪽 벽 앞)
    x.focus({ pos: [w.x, PH + 4.3, w.z + 3.9], target: [w.x, PH + 0.55, w.z - 0.2] }, 1.1);
    x.setOrbitLimits(2.5, 5.2);
  }

  update(dt: number): void {
    this.demo?.tick(dt);
  }

  exit(): void {
    this.demo?.stop();
    this.demo = null;
    this.set(0, 0);
    this.card = null;
  }
}
