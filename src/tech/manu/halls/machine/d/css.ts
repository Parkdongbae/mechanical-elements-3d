// 넷째 구역(d/) 체험 창 꾸밈 — 막대 단추·견줌 줄. 클래스는 「mc-」 로 시작한다(common.ts 의 MC_CSS 와 겹치지 않는 것만).

const CSS = `
.mc-bars{display:flex;flex-direction:column;gap:6px;margin:6px 0}
.mc-bar{display:grid;grid-template-columns:1fr auto;gap:2px 8px;align-items:center;width:100%;text-align:left;border-radius:10px;border:1px solid rgba(200,96,74,.55);background:rgba(200,96,74,.1);color:inherit;font-weight:800;font-size:13px;padding:7px 9px;cursor:pointer}
.mc-bar:hover{background:rgba(200,96,74,.2)}
.mc-bar.sel{border-color:#ff9a80;background:rgba(200,96,74,.32)}
.mc-bar b{font-size:14px}
.mc-track{grid-column:1 / -1;height:12px;border-radius:7px;background:rgba(128,128,128,.22);overflow:hidden}
.mc-track i{display:block;height:100%;border-radius:7px;transition:width .6s}
.mc-wall{display:flex;flex-direction:column;gap:10px;margin:6px 0}
.mc-wall h4{margin:0 0 4px;font-size:13.5px;font-weight:900}
.mc-ask{margin:8px 0 2px;font-size:13.5px;font-weight:900;line-height:1.45}
.mc-flow{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin:6px 0}
.mc-flow span{border-radius:9px;padding:5px 8px;font-size:12.5px;font-weight:800;background:rgba(200,96,74,.18);border:1px solid rgba(200,96,74,.5)}
.mc-flow em{font-style:normal;opacity:.6}
.mc-opts{display:flex;flex-direction:column;gap:5px;margin:4px 0}
.mc-opts button{text-align:left;border-radius:9px;border:1px solid rgba(200,96,74,.5);background:rgba(200,96,74,.1);color:inherit;font-weight:800;font-size:13px;padding:8px 9px;cursor:pointer;line-height:1.35;min-height:36px}
.mc-opts button.sel{background:rgba(200,96,74,.38);border-color:#ff9a80}
.mc-opts button.right{background:rgba(60,160,90,.25);border-color:rgba(110,210,140,.8)}
`;

let on = false;
export function ensureDCss(): void {
  if (on) return;
  const s = document.createElement('style');
  s.dataset.mcD = '1';
  s.textContent = CSS;
  document.head.appendChild(s);
  on = true;
}
