// 507 번호 → 그 번호에서 이어 만든 「요즘 기계 200」 번호들.
// 요즘 기계 목록(public/modern100/catalog.json)의 related 칸을 거꾸로 읽는다 — 따로 적어 둔 표는 없다.
import type { MmLang } from './lang';

export interface MdLink {
  n: number;
  title: string;
}

let cache: Promise<Map<number, MdLink[]>> | null = null;

function fetchLinks(): Promise<Map<number, MdLink[]>> {
  if (cache) return cache;
  const p = fetch('/modern100/catalog.json')
    .then((res) => (res.ok ? (res.json() as Promise<unknown>) : []))
    .then((data) => {
      const m = new Map<number, MdLink[]>();
      if (!Array.isArray(data)) return m;
      for (const raw of data) {
        if (typeof raw !== 'object' || raw === null) continue;
        const e = raw as Record<string, unknown>;
        if (typeof e.n !== 'number' || typeof e.title !== 'string' || !Array.isArray(e.related)) continue;
        for (const r of e.related) {
          if (typeof r !== 'number') continue;
          const list = m.get(r) ?? [];
          if (!list.some((x) => x.n === e.n)) list.push({ n: e.n, title: e.title });
          m.set(r, list);
        }
      }
      for (const list of m.values()) list.sort((a, b) => a.n - b.n);
      return m;
    })
    .catch(() => {
      cache = null; // 다음에 다시 받아 본다
      return new Map<number, MdLink[]>();
    });
  cache = p;
  return p;
}

/** 507 의 n 번에서 이어 만든 요즘 기계들(없으면 빈 배열)과 머리말 — 제목은 고른 언어로 */
export async function mdLinksFor(n: number, lang: MmLang): Promise<{ head: string; links: MdLink[] }> {
  const links = (await fetchLinks()).get(n) ?? [];
  if (links.length === 0) return { head: '', links };
  // 요즘 기계 쪽 문구·사전은 쓸 때만 불러온다(507 묶음을 키우지 않게)
  const md = await import('../modern100/lang');
  const head = md.uiText(lang).appTitle;
  if (lang === 'ko') return { head, links };
  const dict = await md.loadMdDict(lang);
  return { head, links: links.map((x) => ({ n: x.n, title: dict.models[String(x.n)]?.text?.title ?? x.title })) };
}
