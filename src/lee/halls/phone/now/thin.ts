// 전시대 phone-fold-thin: 접을 때·펼 때 두께를 실제의 45배로 키워 세운 막대(두께만 키운 모형)와 두께 자.
// 2019년 첫 제품(접었을 때 최대 17.1 mm·펼쳤을 때 최대 7.6 mm) ↔ 2025년 7월 갤럭시 Z 폴드7(8.9 mm·4.2 mm) ↔ 2026년 7월 공개 모델(M206: 두께·무게).
// 값은 값 표(M204·M206·M207)만. 2019년 값은 「최대」 두께이므로 늘 시기를 밝힌다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { FONT, roundRect } from '../../../../musk/kit/text';
import type { Ctx } from '../common';
import { canvasTex } from '../common';
import { NOW } from '../data';
import { DemoSeq } from '../demoSeq';
import { PH, SPOTS, clamp, type Disp } from './nowCommon';

const S = SPOTS.thin;
const MM = 0.045; // 1 mm 를 0.045 m 로(45배)
const BW = 0.5;
const BD = 0.82;

interface Block {
  x: number;
  mm: number;
  /** 0 접음, 1 폄, 2 신제품 */
  kind: 0 | 1 | 2;
  /** 접힌 막대는 두 장을 겹친 모양 */
  folded: boolean;
  grp: 0 | 1 | 2;
}
const BLOCKS: Block[] = [
  { x: -2.55, mm: 17.1, kind: 0, folded: true, grp: 0 },
  { x: -1.9, mm: 7.6, kind: 1, folded: false, grp: 0 },
  { x: -0.95, mm: 8.9, kind: 0, folded: true, grp: 1 },
  { x: -0.3, mm: 4.2, kind: 1, folded: false, grp: 1 },
  { x: 0.65, mm: 4.1, kind: 2, folded: false, grp: 2 },
  { x: 1.3, mm: 6.1, kind: 2, folded: false, grp: 2 }
];
const GCOL = [new THREE.Color(0x5d6b80), new THREE.Color(0x0f9d90), new THREE.Color(0x2f86e8)];
const RULER_X0 = -2.95;
const RULER_X1 = 1.7;
const RULER_Z = -1.15;

function rulerTex(): THREE.CanvasTexture {
  const H = 1024;
  const W = 1024;
  const plateH = 0.95;
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#101a26';
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'middle';
    for (let mm = 0; mm <= 21; mm++) {
      const y = H - (mm * MM * H) / plateH - 6;
      const major = mm % 5 === 0;
      g.strokeStyle = major ? 'rgba(160,220,255,0.55)' : 'rgba(160,220,255,0.18)';
      g.lineWidth = major ? 3 : 1.5;
      g.beginPath();
      g.moveTo(major ? 0 : W * 0.0, y);
      g.lineTo(W, y);
      g.stroke();
      if (major) {
        g.fillStyle = '#bfe6ff';
        g.font = `800 34px ${FONT}`;
        g.textAlign = 'left';
        g.fillText(`${mm} mm`, 14, y - 20);
        g.textAlign = 'right';
        g.fillText(`${mm} mm`, W - 14, y - 20);
      }
    }
  });
}

function labelTex(): THREE.CanvasTexture {
  const T = NOW.foldThin;
  const W = 2048;
  const H = 360;
  const total = RULER_X1 - RULER_X0;
  const px = (x: number): number => ((x - RULER_X0) / total) * W;
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#0e1620';
    roundRect(g, 0, 0, W, H, 26);
    g.fill();
    g.textBaseline = 'alphabetic';
    const groups = [
      [BLOCKS[0]!.x - 0.3, BLOCKS[1]!.x + 0.3],
      [BLOCKS[2]!.x - 0.3, BLOCKS[3]!.x + 0.3],
      [BLOCKS[4]!.x - 0.3, BLOCKS[5]!.x + 0.3]
    ];
    groups.forEach(([a, b], i) => {
      const col = '#' + GCOL[i]!.getHexString();
      g.fillStyle = col;
      g.fillRect(px(a!) + 6, 20, px(b!) - px(a!) - 12, 8);
      g.fillStyle = '#ffffff';
      g.font = `800 36px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(T.groups[i]!, (px(a!) + px(b!)) / 2, 82);
    });
    BLOCKS.forEach((b, i) => {
      const cx = px(b.x);
      g.textAlign = 'center';
      g.fillStyle = '#9fd8ff';
      g.font = `700 32px ${FONT}`;
      g.fillText(T.cells[i]![0]!, cx, 168);
      g.fillStyle = '#ffffff';
      g.font = `800 34px ${FONT}`;
      g.fillText(T.cells[i]![1]!, cx, 218);
    });
    g.fillStyle = '#7f93a8';
    g.font = `700 28px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(T.scale, 24, 322);
  });
}

function weightTex(): THREE.CanvasTexture {
  const T = NOW.foldThin;
  const Wt = T.weights;
  return canvasTex(1024, 1100, (g) => {
    g.fillStyle = '#0e1620';
    roundRect(g, 0, 0, 1024, 1100, 36);
    g.fill();
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    g.fillStyle = '#9fd8ff';
    g.font = `800 44px ${FONT}`;
    g.fillText(Wt.title, 48, 90);
    const vals = [215, 201, 180];
    const maxW = 540;
    Wt.rows.forEach((r, i) => {
      const y = 190 + i * 150;
      g.fillStyle = '#d9e6f2';
      g.font = `700 34px ${FONT}`;
      g.fillText(r[0]!, 48, y);
      g.fillStyle = '#5fb8ff';
      roundRect(g, 48, y + 22, (vals[i]! / 215) * maxW, 54, 12);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = `800 40px ${FONT}`;
      g.fillText(r[1]!, 48 + (vals[i]! / 215) * maxW + 20, y + 64);
    });
    // 머리카락과 필름 굵기 견주기
    g.fillStyle = '#9fd8ff';
    g.font = `800 40px ${FONT}`;
    g.fillText(Wt.filmNote, 48, 700);
    g.fillStyle = '#d9e6f2';
    g.font = `700 32px ${FONT}`;
    g.fillText(Wt.hair, 48, 780);
    g.fillStyle = '#b9a58a';
    roundRect(g, 48, 800, 840, 66, 10);
    g.fill();
    g.fillStyle = '#d9e6f2';
    g.fillText(Wt.film, 48, 940);
    g.fillStyle = '#19b7a8';
    roundRect(g, 48, 960, 280, 66, 10);
    g.fill();
    g.fillStyle = '#7f93a8';
    g.font = `700 28px ${FONT}`;
    g.fillText(Wt.foot, 600, 1070);
  });
}

export const THIN_W = S.hw * 2;
export const THIN_D = S.hd * 2;

export function buildThin(c: Ctx): Disp {
  const g = new THREE.Group();
  g.name = 'now-thin';
  const sx = S.x;
  const sz = S.z;
  void sx;
  void sz;

  // 두께 자(뒤판)
  const plateH = 0.95;
  const ruler = new THREE.Mesh(new THREE.PlaneGeometry(RULER_X1 - RULER_X0, plateH), new THREE.MeshBasicMaterial({ map: rulerTex(), toneMapped: false }));
  ruler.position.set((RULER_X0 + RULER_X1) / 2, PH + plateH / 2, RULER_Z);
  g.add(ruler);
  // 이름표 판(앞쪽에 비스듬히)
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(RULER_X1 - RULER_X0, ((RULER_X1 - RULER_X0) * 360) / 2048), new THREE.MeshBasicMaterial({ map: labelTex(), toneMapped: false }));
  lab.position.set((RULER_X0 + RULER_X1) / 2, PH + 0.03, 1.28);
  lab.rotation.x = -1.28;
  g.add(lab);
  // 무게·필름 판(오른쪽)
  const wb = new THREE.Mesh(new THREE.PlaneGeometry(1.5, (1.5 * 1100) / 1024), new THREE.MeshBasicMaterial({ map: weightTex(), toneMapped: false }));
  wb.position.set(2.3, PH + 0.95, -0.1);
  wb.rotation.y = -0.5;
  g.add(wb);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), c.P.get('thin:post', () => new THREE.MeshStandardMaterial({ color: 0x2b3038, metalness: 0.6, roughness: 0.4 })));
  post.position.set(sx + 2.55, PH + 0.4, sz - 0.45);
  c.statics.add(post);

  // 두께 막대(모두 한 번에 그린다)
  const slots: { b: Block; h: number; y: number }[] = [];
  for (const b of BLOCKS) {
    const t = b.mm * MM;
    if (b.folded) {
      slots.push({ b, h: t / 2, y: 0 }, { b, h: t / 2, y: t / 2 });
    } else slots.push({ b, h: t, y: 0 });
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.55 });
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(BW, 1, BD), mat, slots.length);
  const m4 = new THREE.Matrix4();
  slots.forEach((s, i) => {
    m4.compose(new THREE.Vector3(s.b.x, PH + s.y + s.h / 2 + (s.b.folded && s.y > 0 ? 0.004 : 0), 0.0), new THREE.Quaternion(), new THREE.Vector3(1, Math.max(0.001, s.h - (s.b.folded ? 0.004 : 0)), 1));
    blocks.setMatrixAt(i, m4);
  });
  blocks.instanceMatrix.needsUpdate = true;
  g.add(blocks);

  // 두께 재는 선(자 앞에 걸친 가는 빛 막대)
  const gl = new THREE.Mesh(
    new THREE.BoxGeometry(RULER_X1 - RULER_X0, 0.012, 0.03),
    new THREE.MeshBasicMaterial({ color: 0x19e0cf, toneMapped: false })
  );
  gl.position.set((RULER_X0 + RULER_X1) / 2, PH + 10 * MM, RULER_Z + 0.02);
  g.add(gl);

  const st = { mode: 0, line: 10 };
  const col = new THREE.Color();
  const paint = (): void => {
    slots.forEach((s, i) => {
      const on = st.mode === s.b.kind;
      col.copy(GCOL[s.b.grp]!).multiplyScalar(0.8);
      if (s.b.folded && s.y > 0) col.multiplyScalar(0.82);
      if (!on) col.lerp(new THREE.Color(0xaeb6bf), 0.62);
      else if (s.b.mm > st.line) col.lerp(new THREE.Color(0xaeb6bf), 0.4);
      blocks.setColorAt(i, col);
    });
    if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
    gl.position.y = PH + st.line * MM;
  };
  paint();

  const exp = new ThinExperience(g, st, paint);
  return {
    object: g,
    experience: exp,
    update() {},
    dispose() {
      blocks.geometry.dispose();
      void clamp;
    }
  };
}

class ThinExperience implements Experience {
  private card: { set(big: string, title: string, note?: string): void } | null = null;
  private demo: DemoSeq | null = null;

  constructor(
    private obj: THREE.Group,
    private st: { mode: number; line: number },
    private paint: () => void
  ) {}

  private show(): void {
    const T = NOW.foldThin;
    const m = this.st.mode;
    const c = m === 0 ? T.folded : m === 1 ? T.unfolded : T.july;
    this.card?.set(c.big, c.title, c.note);
  }

  enter(x: ExperienceCtx): void {
    const T = NOW.foldThin;
    x.panel.title(T.title, T.kicker);
    x.panel.text([T.desc[0]!]);
    const modeC = x.panel.choices(
      [...T.modes],
      (i) => {
        this.demo?.stop();
        this.st.mode = i;
        this.paint();
        this.show();
        sfx('blip', 0.5);
      },
      this.st.mode
    );
    this.card = x.panel.card();
    this.show();
    const upd = (v: number): void => {
      this.st.line = v / 2;
      this.paint();
    };
    const ruler = x.panel.slider({
      label: T.ruler,
      min: 0,
      max: 40,
      step: 1,
      value: this.st.line * 2,
      ends: [T.rulerEnds[0]!, T.rulerEnds[1]!],
      format: (v) => `${(v / 2).toFixed(1)} mm`,
      onInput: (v) => {
        this.demo?.stop();
        upd(v);
      }
    });
    x.panel.text(T.rulerNote, 'mk-exp-note');
    x.panel.text([T.desc[1]!, T.desc[2]!]);
    upd(this.st.line * 2);
    // 시범 보기: 접었을 때 두께 자를 내려 얇은 것부터 불이 켜지는 것 → 펼쳤을 때 → 2026년 7월 공개한 모델 → 처음
    const go = (m: number, line: number) => (): void => {
      this.st.mode = m;
      modeC.set(m);
      ruler.set(line * 2);
      upd(line * 2);
      this.show();
      sfx('blip', 0.4);
    };
    this.demo = new DemoSeq([go(0, 18), go(0, 9), go(1, 8), go(1, 4.5), go(2, 4.5), go(0, 10)], 2.4);
    x.panel.button(T.demo, () => this.demo?.start());
    const w = this.obj.localToWorld(new THREE.Vector3(-0.4, 0, 0));
    x.focus({ pos: [w.x + 0.3, PH + 3.0, w.z + 2.9], target: [w.x + 0.1, PH + 0.45, w.z - 0.5] }, 1.1);
    x.setOrbitLimits(3, 9);
  }

  update(dt: number): void {
    this.demo?.tick(dt);
  }

  exit(): void {
    this.demo?.stop();
    this.demo = null;
    this.st.mode = 0;
    this.st.line = 10;
    this.paint();
    this.card = null;
  }
}
