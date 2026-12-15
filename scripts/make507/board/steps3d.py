# 507 출력만으로 만들기 — 그림으로 보는 조립 단계(입체): 번호 파일의 steps3d() → 단계 그림·부품 그림·steps.json
#   python scripts/make507/board/steps3d.py 096          # 그림을 찍고 public/mm507/print/steps/096/ 에 저장
#   python scripts/make507/board/steps3d.py 096 --serve  # 서버만 띄워 눈으로 보기(주소를 출력)
# 자료 형식은 docs/make507-print-steps3d-prd.md §4, 그리는 화면은 render3d.html.
# 서버·머리 없는 크롬 방식은 scripts/make507/steps/build_steps.py 를 본떠 씀(그 파일은 고치지 않음).
import argparse
import base64
import io
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
sys.path.insert(0, HERE)

import build as B  # noqa: E402  (core 보다 먼저 — core 가 make507 를 path 앞에 넣어 다른 build.py 를 잡지 않게)
import core as K  # noqa: E402
import stage as S  # noqa: E402

STEPS_DIR = pathlib.Path(K.OUT_DIR) / "steps"    # 결과: public/mm507/print/steps/NNN/·steps/common/
W, H = 1200, 900
WEBP_Q = 82
TIMEOUT = 300
CHROME = os.environ.get("CHROME", "C:/Program Files/Google/Chrome/Application/chrome.exe")
SAVE_RE = re.compile(r"(step-\d\d|part-[A-Za-z0-9-]+|common-[A-Za-z0-9-]+)\.(png|webp)")
# 바닥판 입체의 좌표는 (x, 앞뒤, 높이) → 조립 좌표(x, 높이, 앞뒤+15). 거울 변환이라서 면 방향을 되돌려야 한다
M_BASE = np.array([[1.0, 0, 0, 0], [0, 0, 1.0, 0], [0, 1.0, 0, 15.0], [0, 0, 0, 1.0]])
BUY_SVG = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" role="img" aria-label="고무줄">'
           '<rect x="12" y="24" width="96" height="32" rx="16" fill="none" stroke="#c2410c" stroke-width="7"/>'
           '<rect x="24" y="33" width="72" height="14" rx="7" fill="#fecaca" stroke="#c2410c" stroke-width="2"/></svg>')


def out_dir(no):
    return STEPS_DIR / f"{no:03d}"


def save_img(raw, path):
    """화면이 보낸 PNG → WebP(품질 82). WebP 를 못 쓰면 색 수를 줄인 PNG 로"""
    from PIL import Image, features
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    if path.suffix == ".webp" and features.check("webp"):
        im.save(path, "WEBP", quality=WEBP_Q, method=6)
    else:
        im.quantize(256, method=Image.Quantize.MEDIANCUT).save(path.with_suffix(".png"), optimize=True)


def make_handler(out_dir):
    """서버 하나에 딸린 처리기(실행마다 따로)"""
    out_dir = pathlib.Path(out_dir)

    class Handler(SimpleHTTPRequestHandler):
        done = threading.Event()
        log = []

        def log_message(self, *a):
            pass

        def translate_path(self, path):
            path = unquote(urlparse(path).path)
            if path.startswith("/node_modules/"):
                return str(pathlib.Path(ROOT) / path.lstrip("/"))
            if path.startswith("/tool/"):
                return str(pathlib.Path(HERE) / path[len("/tool/"):])
            if path.startswith("/mesh/"):
                return str(self.server.mesh_dir / path[len("/mesh/"):])
            return str(pathlib.Path(K.OUT_DIR) / path.lstrip("/"))

        def do_POST(self):
            u = urlparse(self.path)
            n = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(n)
            if u.path == "/save":
                name = parse_qs(u.query).get("name", [""])[0]
                if not SAVE_RE.fullmatch(name):
                    self.send_error(400)
                    return
                if name.startswith("common-"):        # 공용 그림: steps/common/ 에 접두어 떼고 저장
                    d, fname = out_dir.parent / "common", name[len("common-"):]
                else:
                    d, fname = out_dir, name
                d.mkdir(parents=True, exist_ok=True)
                raw = base64.b64decode(body.decode().split(",", 1)[1])
                save_img(raw, d / fname)
                print("  찍음", name)
            elif u.path == "/log":
                msg = body.decode("utf-8", "replace")
                Handler.log.append(msg)
                print("  [화면]", msg)
            elif u.path == "/done":
                Handler.done.set()
            self.send_response(204)
            self.end_headers()

    return Handler


def serve(out_dir, mesh_dir):
    """빈 포트를 운영체제가 골라 주게(포트 0) 서버를 띄운다"""
    H_ = make_handler(out_dir)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), H_)
    srv.daemon_threads = True
    srv.mesh_dir = pathlib.Path(mesh_dir)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1], H_


def render(out_dir, mesh_dir, n_steps, ext, timeout=TIMEOUT):
    """머리 없는 크롬으로 render3d.html?save=1 을 열어 그림을 받는다"""
    out_dir = pathlib.Path(out_dir)
    # 공용 그림(common)은 지우지 않고 덮어써요: 번호마다 쓰는 고리·꼬치가 달라, 지우면 다른 번호의 그림이 사라져요
    (out_dir.parent / "common").mkdir(parents=True, exist_ok=True)
    for d, pat in ((out_dir, "step-*"), (out_dir, "part-*")):
        d.mkdir(parents=True, exist_ok=True)
        for f in list(d.glob(pat + ".png")) + list(d.glob(pat + ".webp")):
            f.unlink()
    srv, port, H_ = serve(out_dir, mesh_dir)
    prof = tempfile.mkdtemp(prefix="mm507-chrome3d-")   # 실행마다 새 임시 프로필(다른 크롬과 섞이지 않음)
    url = f"http://127.0.0.1:{port}/tool/render3d.html?save=1&ext={ext}"
    cmd = [CHROME, "--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
           f"--user-data-dir={prof}", "--no-first-run", "--no-default-browser-check", "--disable-extensions",
           f"--window-size={W},{H}", "--hide-scrollbars", url]
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        ok = H_.done.wait(timeout)
    finally:
        # 자기가 띄운 크롬(과 그 자식 프로세스)만 PID 로 나무째 끈다
        if os.name == "nt":
            subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            proc.kill()
        try:
            proc.wait(10)
        except subprocess.TimeoutExpired:
            pass
        srv.shutdown()
        srv.server_close()
        for _ in range(10):                    # 크롬이 프로필 파일을 놓을 때까지 조금 기다렸다 지움
            time.sleep(0.5)
            shutil.rmtree(prof, ignore_errors=True)
            if not os.path.exists(prof):
                break
    if not ok:
        raise SystemExit(f"그림 찍기가 {timeout}초 안에 끝나지 않았어요")
    if any(m.startswith("오류") for m in H_.log):
        raise SystemExit("그림 화면에서 오류가 났어요(위 [화면] 줄 참고)")
    n = len(list(out_dir.glob(f"step-*.{ext}")))
    if n != n_steps:
        raise SystemExit(f"그림 수 {n} ≠ 단계 수 {n_steps}")
    ni = len(list(out_dir.glob(f"part-*.{ext}")))
    nc = len(list((out_dir.parent / "common").glob(f"*.{ext}")))
    print(f"  그림 {n}장 + 부품 그림 {ni}장 + 공용 그림 {nc}장")
    return n


def icon_name(file):
    """096-cam.stl → cam"""
    return re.sub(r"^\d+-", "", file)[:-4]


def build_manifest(no, mod, data):
    """조각 STL·manifest.json 을 임시 폴더에 쓴다. 멈춤 검사(print 파일·빈 입체)도 여기서"""
    p = f"{no:03d}"
    rdir = pathlib.Path(tempfile.mkdtemp(prefix=f"mm507-steps3d-{p}-"))
    parts_by_file = {pt["file"]: pt for pt in mod.PARTS}
    # 무대: 뒤판(조립 좌표 — 뒤판 앞면 = 0)·바닥판(행렬로 옮기고 면 방향 확인)
    stage = []
    tm = K.to_mesh(S.panel().translate((0, 0, -K.BOARD_T)))
    tm.export(rdir / "panel.stl")
    stage.append(dict(file="panel.stl", kind="panel"))
    tm = K.to_mesh(S.base())
    tm.apply_transform(M_BASE)
    if tm.volume < 0:                # 거울 변환 뒤 면 방향(뒤집혀 있으면 되돌림)
        tm.invert()
    tm.export(rdir / "base.stl")
    stage.append(dict(file="base.stl", kind="base"))

    steps_out = []
    used_print, used_ring, has_skewer = [], [], False
    for si, st in enumerate(data["steps"], 1):
        pieces = []
        for k, pc in enumerate(st.get("add", []), 1):
            kind = pc["kind"]
            if kind == "print" and pc.get("file") not in parts_by_file:
                raise SystemExit(f"{p} {si}단계: {pc.get('file')} 이 PARTS 에 없어요")
            if kind == "buy" and not pc.get("label"):
                raise SystemExit(f"{p} {si}단계 {k}번 조각(buy): label 이 없어요")
            solid = pc.get("solid")
            if solid is None:
                raise SystemExit(f"{p} {si}단계 {k}번 조각({kind}): solid 가 없어요")
            tm = K.to_mesh(solid)
            if tm.faces.size == 0:
                raise SystemExit(f"{p} {si}단계 {k}번 조각({kind}) 입체가 비어요")
            f = f"p{si:02d}-{k:02d}.stl"
            tm.export(rdir / f)
            ent = dict(file=f, kind=kind)
            if kind == "skewer" and pc.get("at"):
                ent["tag"] = pc["at"]
                b = tm.bounds        # 꼬치 앞 끝 가운데: 가운데 x·y, 제일 앞 z
                ent["tagAt"] = [round((b[0][0] + b[1][0]) / 2, 2), round((b[0][1] + b[1][1]) / 2, 2), round(float(b[1][2]), 2)]
            pieces.append(ent)
            if kind == "print" and pc["file"] not in used_print:
                used_print.append(pc["file"])
            if kind == "ring" and pc["t"] not in used_ring:
                used_ring.append(pc["t"])
            if kind == "skewer":
                has_skewer = True
        steps_out.append(dict(pieces=pieces))

    # 부품 그림(icons): print 는 뽑는 자세 그대로, 꼬치는 40 mm 원기둥, 고리는 S.ring(t)
    import manifold3d as mf
    icons = []
    for f in used_print:
        nm = icon_name(f)
        K.to_mesh(parts_by_file[f]["make"]()).export(rdir / f"icon-{nm}.stl")
        icons.append(dict(name=nm, file=f"icon-{nm}.stl", kind="print"))
    if has_skewer:
        K.to_mesh(mf.Manifold.cylinder(40.0, K.SKEWER_D / 2, K.SKEWER_D / 2, 32)).export(rdir / "icon-skewer.stl")
        icons.append(dict(name="skewer", file="icon-skewer.stl", kind="skewer"))
    for t in sorted(used_ring):
        K.to_mesh(S.ring(float(t))).export(rdir / f"icon-ring{t:g}.stl")
        icons.append(dict(name=f"ring{t:g}", file=f"icon-ring{t:g}.stl", kind="ring"))

    manifest = dict(no=no, turn=data.get("turn", 0), view=data.get("view", {}), size=[W, H],
                    stage=stage, steps=steps_out, icons=icons)
    (rdir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    return rdir


def step_parts(no, mod, st):
    """단계의 add 를 (kind, file/len/t) 로 묶어 센 것 + extra → steps.json 의 parts"""
    parts_by_file = {pt["file"]: pt for pt in mod.PARTS}
    out, seen = [], {}
    for pc in st.get("add", []):
        kind = pc["kind"]
        if kind == "print":
            key = ("print", pc["file"])
            if key not in seen:
                seen[key] = dict(kind="print", label=parts_by_file[pc["file"]]["label"], n=0,
                                 icon=f"steps/{no:03d}/part-{icon_name(pc['file'])}.webp")
                out.append(seen[key])
        elif kind == "skewer":
            key = ("skewer", pc["len"])
            if key not in seen:
                seen[key] = dict(kind="skewer", label=f"{pc['len']:g} mm 꼬치", n=0, len=pc["len"],
                                 icon="steps/common/skewer.webp")
                out.append(seen[key])
        elif kind == "ring":
            key = ("ring", pc["t"])
            if key not in seen:
                seen[key] = dict(kind="ring", label=f"멈춤 고리 {pc['t']:g} mm", n=0, t=pc["t"],
                                 icon=f"steps/common/ring{pc['t']:g}.webp")
                out.append(seen[key])
        elif kind == "buy":                      # 모양 있는 사서 쓰는 것(끈 등): 그 조각 그대로, 같은 label 끼리 센다
            key = ("buy", pc["label"])
            if key not in seen:
                seen[key] = dict(kind="buy", label=pc["label"], n=0, icon="steps/common/buy.svg")
                out.append(seen[key])
        else:
            continue
        seen[key]["n"] += 1
    for ex in st.get("extra", []):
        out.append(dict(kind=ex.get("kind", "buy"), label=ex["label"], n=ex.get("n", 1), icon="steps/common/buy.svg"))
    return out


def write_json(no, mod, data, ext):
    p = f"{no:03d}"
    steps = []
    for si, st in enumerate(data["steps"], 1):
        steps.append(dict(img=f"steps/{p}/step-{si:02d}.{ext}", text=st["text"],
                          optional=bool(st.get("optional")), parts=step_parts(no, mod, st)))
    od = out_dir(no)
    od.mkdir(parents=True, exist_ok=True)
    (od / "steps.json").write_text(json.dumps(dict(no=no, steps=steps), ensure_ascii=False, indent=1), encoding="utf-8")
    needs_buy = any(st.get("extra") or any(pc["kind"] == "buy" for pc in st.get("add", []))
                    for st in data["steps"])
    if needs_buy and not (STEPS_DIR / "common" / "buy.svg").exists():
        (STEPS_DIR / "common").mkdir(parents=True, exist_ok=True)
        (STEPS_DIR / "common" / "buy.svg").write_text(BUY_SVG, encoding="utf-8")
    print(f"  steps.json: 단계 {len(steps)}개 → {od / 'steps.json'}")


def warn_counts(mod, data):
    """(선택) 단계를 뺀 조각 합이 PARTS·RINGS·SKEWERS 와 다르면 알림만 [개수?]"""
    pt, rg, sk = {}, {}, {}
    for st in data["steps"]:
        if st.get("optional"):
            continue
        for pc in st.get("add", []):
            if pc["kind"] == "print":
                pt[pc["file"]] = pt.get(pc["file"], 0) + 1
            elif pc["kind"] == "ring":
                rg[pc["t"]] = rg.get(pc["t"], 0) + 1
            elif pc["kind"] == "skewer":
                sk[pc["len"]] = sk.get(pc["len"], 0) + 1
    for p_ in mod.PARTS:
        want = p_.get("count", 1)
        if pt.get(p_["file"], 0) != want:
            print(f"  [개수?] {p_['file']}: 단계 합 {pt.get(p_['file'], 0)} ≠ PARTS {want}")
    for t, n in getattr(mod, "RINGS", {}).items():
        if n and rg.get(float(t), 0) != n:
            print(f"  [개수?] 멈춤 고리 {t:g} mm: 단계 합 {rg.get(float(t), 0)} ≠ RINGS {n}")
    # 꼬치는 줄(row)마다 보지 않고 길이별로: 같은 길이가 여러 줄이면 각 줄 count 와 전체 합이 어긋나 거짓 알림이 나온다
    sk_want = {}
    for s_ in getattr(mod, "SKEWERS", []):
        if str(s_.get("use", "")).startswith("(선택)"):
            continue
        sk_want[s_["len"]] = sk_want.get(s_["len"], 0) + s_["count"]
    for ln, want in sk_want.items():
        if sk.get(ln, 0) != want:
            print(f"  [개수?] {ln:g} mm 꼬치: 단계 합 {sk.get(ln, 0)} ≠ SKEWERS 합 {want}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("no", type=int)
    ap.add_argument("--serve", action="store_true", help="서버만 띄워 눈으로 보기(주소를 출력)")
    a = ap.parse_args()
    p = f"{a.no:03d}"
    mod = B.load_item(a.no)
    fn = getattr(mod, "steps3d", None)
    if fn is None:
        raise SystemExit(f"{p}: steps3d() 이 없어요 — 번호 파일에 단계 자료를 먼저 넣어 주세요")
    data = fn()
    od = out_dir(a.no)
    if a.serve:
        rdir = build_manifest(a.no, mod, data)
        srv, port, _ = serve(od, rdir)
        print(f"http://127.0.0.1:{port}/tool/render3d.html?no={p}&step=1  (Ctrl+C 로 끔)")
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            srv.shutdown()
        return
    from PIL import features
    ext = "webp" if features.check("webp") else "png"
    print(f"{p} {mod.NAME}: 단계 {len(data.get('steps', []))}개 그림 찍기 → {od}")
    rdir = build_manifest(a.no, mod, data)
    render(od, rdir, len(data.get("steps", [])), ext)
    write_json(a.no, mod, data, ext)
    warn_counts(mod, data)
    shutil.rmtree(rdir, ignore_errors=True)     # 임시 조각 폴더 정리


if __name__ == "__main__":
    main()
