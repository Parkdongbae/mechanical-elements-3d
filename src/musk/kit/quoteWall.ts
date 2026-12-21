// 로비 둥근 벽, 문과 문 사이 빈 벽면에 거는 「○○가 한 말」 글 패널 8장까지(공용 부품 — 두 박물관이 함께 쓴다).
// 그리기 호출을 줄이려고 8장을 텍스처 한 장(2048×2048, 칸마다 1024×512)과 메시 하나로 합친다.
// 받침 판 1개, (어두운 전시장) 뒤 후광 1개 — 모두 합쳐 그리기 호출 3개.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FONT, css, haloTexture, roundRect, wrapText } from './text';
import type { MuseumQuote } from './timeline';

/** 이어지는 관이 없는 말의 색(금색) */
export const QUOTE_GOLD = 0xffc45e;

/** 패널 글(박물관마다) */
export interface QuoteWallText {
  /** 윗글(「머스크가 한 말」) */
  wallKicker: string;
  /** 윗글 옆 꼬리표(「옮긴 말」) */
  quoteTag: string;
}

type MuskQuote = MuseumQuote;

const TW = 1024;
const TH = 512;

/** 칸 하나 그리기(x0, y0 = 아틀라스 안 왼쪽 위) */
function drawSlot(g: CanvasRenderingContext2D, x0: number, y0: number, q: MuskQuote, bright: boolean, LOBBY_TEXT: QuoteWallText, color: number): void {
  const col = css(color);
  g.save();
  g.translate(x0, y0);
  g.beginPath();
  g.rect(0, 0, TW, TH);
  g.clip();
  // 바탕: 짙은 남색 유리판(두 모드 모두 — 밝은 벽에서는 또렷한 액자, 어두운 방에서는 빛나는 판)
  const bg = g.createLinearGradient(0, 0, TW, TH);
  bg.addColorStop(0, '#121a2a');
  bg.addColorStop(1, '#070a12');
  g.fillStyle = bg;
  roundRect(g, 0, 0, TW, TH, 26);
  g.fill();
  // 주제색 빛 번짐(왼쪽 위 따옴표 자리)
  const glow = g.createRadialGradient(120, 90, 10, 120, 90, 560);
  glow.addColorStop(0, col + '55');
  glow.addColorStop(1, col + '00');
  g.fillStyle = glow;
  g.fill();
  // 아래쪽 가는 별빛 무늬(장식)
  g.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 40; i++) {
    const sx = (Math.sin(i * 12.9898 + q.ko.length) * 43758.5453) % 1;
    const sy = (Math.sin(i * 78.233 + q.ko.length) * 12543.123) % 1;
    g.beginPath();
    g.arc(Math.abs(sx) * TW, TH - 8 - Math.abs(sy) * 120, 1.2 + (i % 3) * 0.6, 0, Math.PI * 2);
    g.fill();
  }
  // 테두리
  g.lineWidth = 4;
  g.strokeStyle = col + 'b0';
  roundRect(g, 4, 4, TW - 8, TH - 8, 23);
  g.stroke();
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  roundRect(g, 14, 14, TW - 28, TH - 28, 16);
  g.stroke();
  // 큰 따옴표
  g.font = `900 260px Georgia, 'Times New Roman', serif`;
  g.textBaseline = 'top';
  g.textAlign = 'left';
  g.fillStyle = col;
  g.shadowColor = col;
  g.shadowBlur = bright ? 10 : 30;
  g.fillText('“', 44, 6);
  g.shadowBlur = 0;
  // 윗글: 머스크가 한 말 · 옮긴 말
  const L = 196;
  const maxW = TW - L - 60;
  g.font = `800 26px ${FONT}`;
  g.fillStyle = col;
  g.fillText(LOBBY_TEXT.wallKicker, L, 44);
  const kw = g.measureText(LOBBY_TEXT.wallKicker).width;
  g.font = `700 20px ${FONT}`;
  const tw = g.measureText(LOBBY_TEXT.quoteTag).width + 22;
  g.strokeStyle = col + 'c0';
  g.lineWidth = 2;
  roundRect(g, L + kw + 14, 42, tw, 30, 15);
  g.stroke();
  g.fillStyle = '#d9e3f2';
  g.fillText(LOBBY_TEXT.quoteTag, L + kw + 25, 47);
  // 본문(우리말) — 칸에 맞을 때까지 글자 크기를 줄인다
  const en = q.en ? `“${q.en}”` : '';
  let ks = 58;
  let kl: string[] = [];
  let el: string[] = [];
  let cl: string[] = [];
  const es = 23;
  const cs = 22;
  for (; ks >= 34; ks -= 2) {
    g.font = `900 ${ks}px ${FONT}`;
    kl = wrapText(g, q.ko, maxW);
    g.font = `italic 500 ${es}px Georgia, 'Times New Roman', serif`;
    el = en ? wrapText(g, en, maxW) : [];
    g.font = `600 ${cs}px ${FONT}`;
    cl = q.context ? wrapText(g, q.context, maxW) : [];
    const h = kl.length * ks * 1.28 + (el.length ? 18 + el.length * es * 1.35 : 0) + (cl.length ? 12 + cl.length * cs * 1.4 : 0);
    if (h <= TH - 92 - 92) break;
  }
  let y = 96;
  g.font = `900 ${ks}px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.shadowColor = 'rgba(0,0,0,0.5)';
  g.shadowBlur = 6;
  for (const l of kl) {
    g.fillText(l, L, y);
    y += ks * 1.28;
  }
  g.shadowBlur = 0;
  if (cl.length) {
    y += 12;
    g.font = `600 ${cs}px ${FONT}`;
    g.fillStyle = '#c8d4e6';
    for (const l of cl) {
      g.fillText(l, L, y);
      y += cs * 1.4;
    }
  }
  if (el.length) {
    y += 18;
    g.font = `italic 500 ${es}px Georgia, 'Times New Roman', serif`;
    g.fillStyle = '#93a4bd';
    for (const l of el) {
      g.fillText(l, L, y);
      y += es * 1.35;
    }
  }
  // 출처(아래 고정)
  g.fillStyle = col;
  g.fillRect(L, TH - 70, 36, 3);
  g.font = `700 23px ${FONT}`;
  g.fillStyle = '#e8eef8';
  g.textBaseline = 'middle';
  const src = wrapText(g, q.when, maxW - 50)[0] ?? '';
  g.fillText(src, L + 50, TH - 68);
  g.restore();
}

export interface QuoteWall {
  object: THREE.Group;
  /** 칸마다 각도·벽에서 떨어진 반지름·말 번호 */
  slots: { angle: number; r: number; y: number; quote: number }[];
}

/**
 * 둥근 벽 글 패널. angles = 칸 가운데 각도(x = cos a · r, z = sin a · r), quotes = QUOTES 번호.
 * 패널은 반지름 r 에서 가운데를 본다.
 */
export function quoteWall(
  angles: number[],
  quotes: number[],
  r: number,
  bright: boolean,
  QUOTES: MuseumQuote[],
  LOBBY_TEXT: QuoteWallText,
  quoteColor: (q: MuseumQuote) => number,
  /** 칸마다 다른 윗글(말한 사람이 둘인 박물관). 없으면 LOBBY_TEXT.wallKicker */
  kickerOf?: (q: MuseumQuote) => string
): QuoteWall {
  const n = Math.min(angles.length, quotes.length, 8);
  const c = document.createElement('canvas');
  c.width = TW * 2;
  c.height = TH * 4;
  const g = c.getContext('2d')!;
  const W = 3.5;
  const H = W * (TH / TW);
  const Y = 3.55;
  const faces: THREE.BufferGeometry[] = [];
  const backs: THREE.BufferGeometry[] = [];
  const halos: THREE.BufferGeometry[] = [];
  const slots: QuoteWall['slots'] = [];
  for (let i = 0; i < n; i++) {
    const q = QUOTES[quotes[i]!]!;
    const cx = (i % 2) * TW;
    const cy = Math.floor(i / 2) * TH;
    drawSlot(g, cx, cy, q, bright, kickerOf ? { ...LOBBY_TEXT, wallKicker: kickerOf(q) } : LOBBY_TEXT, quoteColor(q));
    const a = angles[i]!;
    const yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, Y, Math.sin(a) * r), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
    // 글 면(아틀라스 칸 uv)
    const f = new THREE.PlaneGeometry(W, H);
    const uv = f.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) {
      const u = (cx + uv.getX(k) * TW) / c.width;
      const v = 1 - (cy + (1 - uv.getY(k)) * TH) / c.height;
      uv.setXY(k, u, v);
    }
    f.translate(0, 0, 0.045);
    f.applyMatrix4(m);
    faces.push(f);
    // 받침 판(얇은 상자) + 아래 선반 띠
    const b = new THREE.BoxGeometry(W + 0.12, H + 0.12, 0.06);
    b.translate(0, 0, 0.0);
    b.applyMatrix4(m);
    backs.push(b);
    const ledge = new THREE.BoxGeometry(W * 0.6, 0.035, 0.1);
    ledge.translate(0, -H / 2 - 0.16, 0.02);
    ledge.applyMatrix4(m);
    backs.push(ledge);
    // 뒤 후광(주제색) — 꼭짓점 색으로 칸마다 다른 색
    if (!bright) {
      const h = new THREE.PlaneGeometry(W + 0.9, H + 0.9);
      const colr = new THREE.Color(quoteColor(q));
      const arr = new Float32Array(h.getAttribute('position').count * 3);
      for (let k = 0; k < arr.length; k += 3) {
        arr[k] = colr.r;
        arr[k + 1] = colr.g;
        arr[k + 2] = colr.b;
      }
      h.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      h.translate(0, 0, -0.04);
      h.applyMatrix4(m);
      halos.push(h);
    }
    slots.push({ angle: a, r, y: Y, quote: quotes[i]! });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const group = new THREE.Group();
  const face = new THREE.Mesh(mergeGeometries(faces)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: bright ? 0xffffff : 0xe6e6e6 }));
  face.userData.noAO = true;
  group.add(face);
  const back = new THREE.Mesh(
    mergeGeometries(backs)!,
    bright ? new THREE.MeshStandardMaterial({ color: 0x2a3140, metalness: 0.6, roughness: 0.35 }) : new THREE.MeshStandardMaterial({ color: 0x111418, metalness: 0.8, roughness: 0.4 })
  );
  group.add(back);
  if (halos.length) {
    const halo = new THREE.Mesh(
      mergeGeometries(halos)!,
      new THREE.MeshBasicMaterial({ map: haloTexture(), vertexColors: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.userData.noAO = true;
    group.add(halo);
  }
  for (const gm of [...faces, ...backs, ...halos]) gm.dispose();
  return { object: group, slots };
}
