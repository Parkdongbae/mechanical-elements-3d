// 캔버스 글자·도해 패널 — 3D 공간 안의 글(문 위 이름, 벽 전시 패널, 바닥 글자).
// 글은 관의 data.ts 에서 가져와 넘긴다(여기에는 글을 두지 않는다).

import * as THREE from 'three';
import { isBright } from './theme';

export const FONT = `'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;

export function css(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/** 글자 단위 줄바꿈(한글은 글자마다, 영문·숫자는 낱말마다) — 줄 수의 기준 */
function wrapByChar(g: CanvasRenderingContext2D, para: string, maxW: number): string[] {
  const out: string[] = [];
  const tokens = para.match(/[A-Za-z0-9.,%·:/()'"!?~\-+]+\s*|\s+|./gu) ?? [];
  let line = '';
  for (const tk of tokens) {
    const test = line + tk;
    if (g.measureText(test).width > maxW && line.trim()) {
      out.push(line.trimEnd());
      line = tk.trimStart();
    } else line = test;
  }
  out.push(line.trimEnd());
  return out;
}

/** 띄어쓰기 단위 줄바꿈. 줄이 fill 비율보다 덜 찼는데 다음 낱말이 넘치면 그 낱말만 글자 단위로 자른다 */
function wrapByWord(g: CanvasRenderingContext2D, para: string, maxW: number, fill: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of para.split(/\s+/).filter(Boolean)) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width <= maxW) {
      line = test;
      continue;
    }
    if (line && g.measureText(line).width >= maxW * fill && g.measureText(word).width <= maxW) {
      out.push(line);
      line = word;
      continue;
    }
    // 낱말 가운데서 자른다(줄이 많이 비거나 낱말이 한 줄보다 길 때)
    let cur = line ? `${line} ` : '';
    for (const ch of Array.from(word)) {
      if (g.measureText(cur + ch).width > maxW && cur.trim()) {
        out.push(cur.trimEnd());
        cur = ch;
      } else cur += ch;
    }
    line = cur;
  }
  out.push(line);
  return out;
}

/**
 * 줄바꿈. 되도록 띄어쓰기 자리에서 끊는다(한글 낱말 가운데서 끊기지 않게).
 * 줄 수가 글자 단위 줄바꿈보다 늘어나면 칸을 넘칠 수 있으므로, 줄 수가 늘지 않는 범위에서만
 * 낱말 단위를 쓴다(늘어나면 덜 찬 줄에서만 낱말 가운데를 자르는 쪽으로 물러난다).
 */
export function wrapText(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const base = wrapByChar(g, para, maxW);
    let best = base;
    if (base.length > 1) {
      for (const fill of [0, 0.5, 0.7, 0.85]) {
        const cand = wrapByWord(g, para, maxW, fill);
        if (cand.length <= base.length) {
          best = cand;
          break;
        }
      }
    }
    out.push(...best);
  }
  return out;
}

export interface TextTexOpts {
  /** 글자 크기(px, 캔버스 기준) */
  size?: number;
  weight?: number;
  color?: string;
  /** 바탕(없으면 투명) */
  bg?: string;
  /** 글자 둘레 빛(발광 느낌) */
  glow?: string;
  pad?: number;
  align?: CanvasTextAlign;
  maxWidth?: number;
  lineHeight?: number;
  radius?: number;
}

/** 글자 텍스처(가로세로 비 aspect 를 함께 돌려준다) */
export function textTexture(text: string, o: TextTexOpts = {}): { tex: THREE.CanvasTexture; aspect: number } {
  const size = o.size ?? 72;
  const pad = o.pad ?? Math.round(size * 0.35);
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  g.font = `${o.weight ?? 800} ${size}px ${FONT}`;
  const lines = o.maxWidth ? wrapText(g, text, o.maxWidth) : text.split('\n');
  const lh = size * (o.lineHeight ?? 1.25);
  const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width)) + pad * 2);
  const h = Math.ceil(lh * lines.length + pad * 2 - (lh - size));
  c.width = Math.min(2048, w);
  c.height = Math.min(2048, h);
  g.font = `${o.weight ?? 800} ${size}px ${FONT}`;
  if (o.bg) {
    g.fillStyle = o.bg;
    roundRect(g, 0, 0, c.width, c.height, o.radius ?? size * 0.3);
    g.fill();
  }
  g.textBaseline = 'top';
  g.textAlign = o.align ?? 'center';
  const x = g.textAlign === 'center' ? c.width / 2 : g.textAlign === 'right' ? c.width - pad : pad;
  lines.forEach((l, i) => {
    const y = pad + i * lh;
    if (o.glow) {
      g.shadowColor = o.glow;
      g.shadowBlur = size * 0.35;
    }
    g.fillStyle = o.color ?? '#ffffff';
    g.fillText(l, x, y);
    g.shadowBlur = 0;
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, aspect: c.width / c.height };
}

/** 글자 판(평면) — height m 높이, 너비는 글 길이에 맞춤. emissive 면 어둠 속에서도 빛난다 */
export function textPlane(text: string, height: number, o: TextTexOpts & { emissive?: number } = {}): THREE.Mesh {
  const { tex, aspect } = textTexture(text, o);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: true, side: THREE.DoubleSide });
  if (o.emissive) mat.color.setScalar(o.emissive);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height), mat);
  mesh.userData.noAO = true;
  mesh.renderOrder = 2;
  return mesh;
}

/** 늘 카메라를 보는 글자(스프라이트) */
export function textSprite(text: string, height: number, o: TextTexOpts = {}): THREE.Sprite {
  const { tex, aspect } = textTexture(text, o);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(height * aspect, height, 1);
  s.renderOrder = 3;
  return s;
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export interface PanelSpec {
  /** 큰 제목 */
  title: string;
  /** 두세 문장 */
  body?: string;
  /** 작은 윗글(예: 「2026년 12월 기준」, 「전시 1」) */
  kicker?: string;
  /** 주제색 */
  color: number;
  /** 너비 m(기본 2.4). 높이는 ratio 로 정해진다 */
  width?: number;
  /** 세로/가로 비(기본 0.62) */
  ratio?: number;
  /** 도해 그리기: 패널 아래쪽(또는 오른쪽) 칸에 코드로 그린다. 칸의 x, y, w, h(px)를 받는다 */
  draw?: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;
  /** 도해 칸 위치(기본 'right') */
  drawAt?: 'right' | 'bottom';
}

/** 벽 전시 패널 텍스처(1024 px 너비) */
export function panelTexture(spec: PanelSpec): THREE.CanvasTexture {
  const W = 1024;
  const H = Math.round(W * (spec.ratio ?? 0.62));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const col = css(spec.color);
  // 바탕: 짙은 유리판 + 은은한 주제색 그라데이션
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#10141c');
  bg.addColorStop(1, '#070a10');
  g.fillStyle = bg;
  roundRect(g, 0, 0, W, H, 28);
  g.fill();
  const glow = g.createRadialGradient(W * 0.1, 0, 10, W * 0.1, 0, W * 0.9);
  glow.addColorStop(0, col + '40');
  glow.addColorStop(1, col + '00');
  g.fillStyle = glow;
  g.fill();
  // 테두리와 왼쪽 띠
  g.lineWidth = 4;
  g.strokeStyle = col + 'aa';
  roundRect(g, 3, 3, W - 6, H - 6, 26);
  g.stroke();
  g.fillStyle = col;
  g.fillRect(48, 56, 10, 86);

  const hasDraw = !!spec.draw;
  const right = hasDraw && (spec.drawAt ?? 'right') === 'right';
  const textW = right ? W * 0.5 : W - 140;
  let y = 52;
  if (spec.kicker) {
    g.font = `700 30px ${FONT}`;
    g.fillStyle = col;
    g.textBaseline = 'top';
    g.fillText(spec.kicker, 80, y);
    y += 44;
  } else y += 10;
  g.font = `900 64px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.textBaseline = 'top';
  for (const l of wrapText(g, spec.title, textW)) {
    g.fillText(l, 80, y);
    y += 76;
  }
  y += 18;
  if (spec.body) {
    g.font = `500 34px ${FONT}`;
    g.fillStyle = '#c9d3e2';
    for (const l of wrapText(g, spec.body, textW)) {
      if (y > H - 60) break;
      g.fillText(l, 80, y);
      y += 50;
    }
  }
  if (spec.draw) {
    g.save();
    if (right) spec.draw(g, W * 0.58, 50, W * 0.38, H - 100);
    else spec.draw(g, 80, y + 10, W - 160, H - y - 60);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** 벽 전시 패널 메시(앞면 +z). 뒤에 은은한 주제색 빛판이 붙는다 */
export function panelMesh(spec: PanelSpec): THREE.Group {
  const w = spec.width ?? 2.4;
  const h = w * (spec.ratio ?? 0.62);
  const g = new THREE.Group();
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: panelTexture(spec), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0, roughness: 0.25, metalness: 0 })
  );
  // 글이 어둠 속에서도 읽히게: 색 지도를 그대로 발광으로도 쓴다
  const m = face.material as THREE.MeshStandardMaterial;
  m.emissiveMap = m.map;
  m.emissiveIntensity = 0.85;
  face.position.z = 0.03;
  g.add(face);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.04), new THREE.MeshStandardMaterial({ color: 0x111418, metalness: 0.8, roughness: 0.4 }));
  g.add(back);
  // 뒤 후광(가산)은 밝은 벽에서 뿌옇게만 보여 밝은 전시장에서는 뺀다
  if (isBright()) return g;
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 0.5, h + 0.5),
    new THREE.MeshBasicMaterial({ map: haloTexture(), color: spec.color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  halo.position.z = -0.03;
  g.add(halo);
  return g;
}

let halo: THREE.CanvasTexture | null = null;
/** 네모 빛번짐(패널 뒤 후광) */
export function haloTexture(): THREE.CanvasTexture {
  if (halo) return halo;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const img = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const dx = Math.max(0, Math.abs(x - 63.5) - 44) / 20;
      const dy = Math.max(0, Math.abs(y - 63.5) - 44) / 20;
      const d = Math.sqrt(dx * dx + dy * dy);
      const inside = Math.abs(x - 63.5) < 44 && Math.abs(y - 63.5) < 44;
      const a = inside ? 0.0 : Math.max(0, 1 - d) ** 2;
      const i = (y * 128 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  halo = new THREE.CanvasTexture(c);
  halo.userData.keep = true;
  return halo;
}

let radial: THREE.CanvasTexture | null = null;
/** 둥근 빛 점(가운데 밝고 가장자리 투명) — 빛 웅덩이·불티·글로 */
export function radialTexture(): THREE.CanvasTexture {
  if (radial) return radial;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  radial = new THREE.CanvasTexture(c);
  radial.userData.keep = true;
  return radial;
}
