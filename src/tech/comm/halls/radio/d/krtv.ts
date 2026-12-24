// radio-kr-tv 우리나라 텔레비전의 시작 — 옛 수상기와 채널 손잡이(9번), 흑백·컬러, 연표. 사람은 얼굴 없는 인형.
import * as THREE from 'three';
import { type Ctx, type TagBag, D_COLOR, light, person, statusLine, subHead, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { DX } from './text';
import { Exp3, type Part, box, cyl, loc, mesh, panelView, stand } from '../c/util';

const S = TEXT.krTv;
const SLOT = SLOTS['radio-kr-tv']!;
const PH = 0.8;

export function buildKrTv(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  woodPlinth(c, px, pz, 1.0, 0.55, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  const dollMat = c.P.get('rd:doll', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb9a58a : 0x7a6d5a, roughness: 0.9 }));
  box(1.8, 0.04, 0.8, M.woodLight, 0, 0.02, 0, st);
  // 수상기
  box(0.62, 0.5, 0.42, M.wood, 0, 0.29, 0, st);
  box(0.42, 0.34, 0.02, M.ebonite, -0.06, 0.32, 0.215, st);
  // 화면: 채널이 맞지 않으면 지지직(눈송이 점), 9번에 맞으면 그림(흑백 수상기는 밝기만, 컬러 수상기는 색까지) — 작은 캔버스 하나
  const scrCv = document.createElement('canvas');
  scrCv.width = 96;
  scrCv.height = 72;
  const sg = scrCv.getContext('2d')!;
  const scrTex = new THREE.CanvasTexture(scrCv);
  scrTex.colorSpace = THREE.SRGBColorSpace;
  scrTex.magFilter = THREE.NearestFilter;
  const scrMat = new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false });
  const BARS = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
  const drawScreen = (mode: 'off' | 'snow' | 'mono' | 'color'): void => {
    const W = scrCv.width;
    const H = scrCv.height;
    if (mode === 'off') {
      sg.fillStyle = '#3a3a3a';
      sg.fillRect(0, 0, W, H);
    } else if (mode === 'snow') {
      const img = sg.createImageData(W, H);
      for (let i = 0; i < W * H; i++) {
        const v = 60 + Math.random() * 170;
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
        img.data[i * 4 + 3] = 255;
      }
      sg.putImageData(img, 0, 0);
    } else {
      // 시험 그림(세로 띠 + 가운데 원) — 흑백은 같은 그림의 밝기만
      BARS.forEach((c0, i) => {
        let col = c0;
        if (mode === 'mono') {
          const r = parseInt(c0.slice(1, 3), 16);
          const g = parseInt(c0.slice(3, 5), 16);
          const b = parseInt(c0.slice(5, 7), 16);
          const y = Math.round(0.3 * r + 0.59 * g + 0.11 * b);
          col = `rgb(${y},${y},${y})`;
        }
        sg.fillStyle = col;
        sg.fillRect(Math.floor((i * W) / BARS.length), 0, Math.ceil(W / BARS.length), H);
      });
      sg.strokeStyle = '#f2f2f2';
      sg.lineWidth = 3;
      sg.beginPath();
      sg.arc(W / 2, H / 2, H * 0.32, 0, Math.PI * 2);
      sg.stroke();
    }
    scrTex.needsUpdate = true;
  };
  drawScreen('off');
  const scr = mesh(new THREE.PlaneGeometry(0.38, 0.3), scrMat, -0.06, 0.32, 0.228, dyn);
  const knob = new THREE.Group();
  knob.position.set(0.24, 0.36, 0.215);
  cyl(0.04, 0.04, 0.03, M.brass, 0, 0, 0, knob, 16).rotation.x = Math.PI / 2;
  box(0.01, 0.04, 0.01, M.paper, 0, 0.025, 0.02, knob);
  dyn.add(knob);
  // 안테나(토끼 귀)
  cyl(0.006, 0.006, 0.45, M.iron, -0.06, 0.78, 0, st, 5).rotation.z = 0.5;
  cyl(0.006, 0.006, 0.45, M.iron, 0.06, 0.78, 0, st, 5).rotation.z = -0.5;
  // 구경하는 사람 인형(얼굴 없음)
  for (const [x, z, h] of [[-0.55, 0.45, 0.45], [-0.3, 0.55, 0.4], [0.3, 0.55, 0.42], [0.55, 0.45, 0.46]] as number[][]) {
    const d = person(dollMat, h!);
    d.position.set(x!, 0.04, z!);
    d.rotation.y = Math.PI + (x! > 0 ? 0.3 : -0.3);
    st.add(d);
  }
  const TG = S.tags;
  tags.add(TG.set, loc(px, PH, pz, yaw, -0.5, 0.62, 0), { yaw, color: D_COLOR });
  tags.add(TG.antenna, loc(px, PH, pz, yaw, 0.3, 1.05, 0), { yaw, color: D_COLOR });
  tags.add(TG.knob, loc(px, PH, pz, yaw, 0.24, 0.6, 0.2), { yaw, color: D_COLOR });
  light(c, [px, 4.2, pz + Math.cos(yaw) * 1.8], [px, PH + 0.6, pz], { intensity: 130, angle: 0.5, lens: 'warm', color: 0xffe6c8 });

  const k = { kind: 0, ch: 3, idx: 0, t: 0, ok: false, shown: 'off' as string, snowT: 0 };
  let status: ReturnType<typeof statusLine> | null = null;
  let cardEl: HTMLElement | null = null;
  let chCtl: { set(v: number): void } | null = null;
  const apply = (): void => {
    k.ok = k.ch === 9;
    status?.set(k.ok ? DX.channelOk : DX.channelOff, k.ok ? 'ok' : 'info');
  };
  const showCard = (): void => {
    const e = S.timeline[k.idx]!;
    if (!cardEl) return;
    cardEl.replaceChildren();
    const d = document.createElement('div');
    d.className = 'mk-exp-text';
    d.style.cssText = 'padding:8px 12px;border-left:5px solid #7f9de0;background:rgba(127,157,224,0.15);border-radius:8px;font-weight:700;';
    d.textContent = `${DX.yearOf(e.year)} — ${e.text}`;
    cardEl.appendChild(d);
  };
  const exp = new Exp3({
    id: S.id,
    title: S.title,
    line: S.line,
    desc: S.desc,
    also: S.also,
    more: S.more,
    get view() {
      return panelView(px, PH + 0.4, pz, yaw, 3.0, 1.0, 0.1);
    },
    get viewPhone() {
      return panelView(px, PH + 0.5, pz, yaw, 3.2, 1.0, 0);
    },
    orbit: [1.4, 5.5],
    build(x, p) {
      status = statusLine(p);
      subHead(p, DX.tvKind);
      p.choices([S.exp.mono, S.exp.color], (i) => {
        k.kind = i;
        status?.set(i === 0 ? DX.monoLine : DX.colorLine, 'info');
      }, 0);
      subHead(p, DX.channel);
      chCtl = p.slider({
        label: S.exp.knob,
        min: 1,
        max: 12,
        step: 1,
        value: k.ch,
        format: (v) => DX.channelOf(v),
        ends: ['1', '12'],
        onInput: (v) => {
          k.ch = v;
          apply();
        }
      });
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
      apply();
    },
    update(dt) {
      k.t += dt;
      knob.rotation.z = -(k.ch / 12) * Math.PI * 1.8;
      if (k.ok) {
        const want = k.kind === 1 ? 'color' : 'mono';
        if (k.shown !== want) {
          k.shown = want;
          drawScreen(want);
        }
      } else if (k.t - k.snowT > 0.08) {
        k.snowT = k.t;
        k.shown = 'snow';
        drawScreen('snow');
      }
      void scr;
    },
    exit() {
      status = null;
      cardEl = null;
      chCtl = null;
      k.shown = 'off';
      drawScreen('off');
    }
  });
  c.kit.station({ id: S.id, title: S.title, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 2.0, experience: exp });
  void chCtl;
  return { stations: 1, update() {} };
}
