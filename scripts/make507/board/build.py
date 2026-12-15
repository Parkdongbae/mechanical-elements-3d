# 507 출력만으로 만들기(구멍판) — 무대·번호별 STL, 그림, 검사, ZIP, data.json
#   python scripts/make507/board/build.py          무대 + 모든 번호(items/nNNN.py) + data.json
#   python scripts/make507/board/build.py 096 192  그 번호만(STL·그림·검사·ZIP). data.json 은 이미 있는 것에 그 번호만 바꿔 넣음
#   python scripts/make507/board/build.py stage    무대만
#   --no-data 를 붙이면 data.json 을 쓰지 않는다(여러 작업자가 동시에 돌릴 때)
#   --skewer 5.4   꼬치 지름을 바꿔 모든 구멍·홈을 다시 만든다(기본 5.2)
#   --out 폴더     public 대신 그 폴더에 쓴다(다른 꼬치용 파일을 따로 만들 때)
import csv
import importlib.util
import io
import json
import os
import sys
import time
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def _take_opt(name):
    # core 를 불러오기 전에 --skewer·--out 을 환경 변수로 넘긴다(구멍 크기가 불러올 때 정해지므로)
    if name in sys.argv:
        i = sys.argv.index(name)
        val = sys.argv[i + 1]
        del sys.argv[i:i + 2]
        return val
    return None


_sk = _take_opt("--skewer")
_out = _take_opt("--out")
if _sk:
    os.environ["MM507_SKEWER"] = _sk
if _out:
    os.environ["MM507_OUT"] = os.path.abspath(_out)
import core as K  # noqa: E402
import stage as S  # noqa: E402

ITEM_DIR = os.path.join(HERE, "items")
ZIP_DIR = os.path.join(K.OUT_DIR, "zip")
DATA = os.path.join(K.OUT_DIR, "data.json")


def load_item(no):
    path = os.path.join(ITEM_DIR, f"n{int(no):03d}.py")
    spec = importlib.util.spec_from_file_location(f"board_n{int(no):03d}", path)
    mod = importlib.util.module_from_spec(spec)
    sys.path.insert(0, ITEM_DIR)
    spec.loader.exec_module(mod)
    return mod


def all_item_nos():
    return sorted(int(f[1:4]) for f in os.listdir(ITEM_DIR) if f.startswith("n") and f.endswith(".py") and f[1:4].isdigit())


def build_stage():
    out = []
    for f, label, n, fn, desc in S.STAGE_PARTS:
        rep = K.stl_report(K.write_stl(f, fn()))
        out.append(dict(file=f, label=label, count=n, desc=desc, **rep))
        print(f"  {f}: {'물샐틈없음' if rep['watertight'] else '!! 구멍 있음'}, {rep['size']} mm, {rep['volume_cm3']} cm³{'' if rep['fits'] else ' !! 출력판 밖'}")
    figs = S.draw()
    rows = S.check()
    for name, ok, txt in rows:
        print(f"  [{'통과' if ok else '실패'}] {name}: {txt}")
    return dict(parts=out, figs=figs, checks=[dict(name=a, ok=b, text=c) for a, b, c in rows],
                fit=K.FIT_D, turn=K.TURN_D, test_fit=list(S.TEST_FIT), test_turn=list(S.TEST_TURN),
                slot=S.SLOT_W, test_slot=list(S.TEST_SLOT),
                skewer=K.SKEWER_D, skewer_ref=K.SKEWER_REF, skewer_ok=list(K.SKEWER_OK), fit_allow=K.FIT_ALLOW, turn_allow=K.TURN_ALLOW)


def write_zip(no, mod, parts, figs=()):
    os.makedirs(ZIP_DIR, exist_ok=True)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["종류", "이름", "개수", "파일·길이"])
    for p in parts:
        w.writerow(["출력", p["label"], p["count"], p["file"]])
    for t, n in sorted(getattr(mod, "RINGS", {}).items()):
        if n:
            w.writerow(["출력(공용)", f"멈춤 고리 {t} mm", n, f"000-ring{t}.stl"])
    for s in getattr(mod, "SKEWERS", []):
        w.writerow(["꼬치(사서 자름)", s.get("use", ""), s["count"], f"{s['len']} mm"])
    for b in getattr(mod, "BUY", []):
        w.writerow(["살 것", b[0], b[1] if len(b) > 1 else "", ""])
    for t, n in getattr(mod, "RINGS", {}).items():   # 무대를 아직 안 만들었어도 고리 STL 은 있게
        ring_path = os.path.join(K.STL_DIR, f"000-ring{t}.stl")
        if n and not os.path.exists(ring_path):
            K.write_stl(f"000-ring{t}.stl", S.ring(float(t)))
    name = f"{no:03d}.zip"
    with zipfile.ZipFile(os.path.join(ZIP_DIR, name), "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        z.writestr(f"{no:03d}/목록.csv", "﻿" + buf.getvalue())
        for p in parts:
            z.write(os.path.join(K.STL_DIR, p["file"]), f"{no:03d}/{p['file']}")
        for t, n in sorted(getattr(mod, "RINGS", {}).items()):
            if n:
                z.write(os.path.join(K.STL_DIR, f"000-ring{t}.stl"), f"{no:03d}/000-ring{t}.stl")
        for fg in figs:   # 조립·부품·단계 그림(인쇄용)
            fp = os.path.join(K.FIG_DIR, fg)
            if os.path.exists(fp):
                z.write(fp, f"{no:03d}/그림/{fg}")
    return "zip/" + name


def build_item(no):
    t0 = time.time()
    mod = load_item(no)
    print(f"{no:03d} {mod.NAME}")
    parts = []
    for p in mod.PARTS:
        rep = K.stl_report(K.write_stl(p["file"], p["make"]()))
        parts.append(dict(file=p["file"], label=p["label"], count=p.get("count", 1), pose=p.get("pose", ""), **rep))
        print(f"  {p['file']}: {'물샐틈없음' if rep['watertight'] else '!! 구멍 있음'}, {rep['size']} mm, {rep['volume_cm3']} cm³"
              f"{'' if rep['fits'] else ' !! 출력판 밖'}{'' if abs(rep['z0']) < 1e-6 else ' !! 바닥이 z=0 이 아님'}")
    figs = mod.draw() or []
    rows = mod.check() or []
    bad = 0
    for name, ok, txt in rows:
        bad += 0 if ok else 1
        print(f"  [{'통과' if ok else '실패'}] {name}: {txt}")
    z = write_zip(no, mod, parts, figs)
    G = mod.GUIDE
    rec = dict(no=no, name=mod.NAME, model=getattr(mod, "MODEL", f"m{no:03d}"),
               principle=G.get("principle", ""), steps=G.get("steps", []), ask=G.get("ask", []),
               simplify=G.get("simplify", []), note=G.get("note", ""),
               parts=parts, rings={str(k): v for k, v in getattr(mod, "RINGS", {}).items() if v},
               skewers=getattr(mod, "SKEWERS", []), buy=[list(b) for b in getattr(mod, "BUY", [])],
               figs=figs, zip=z, checks=[dict(name=a, ok=b, text=c) for a, b, c in rows],
               tested=getattr(mod, "TESTED", ""))   # 실제로 뽑아 조립해 확인한 날(없으면 계산·그림으로만 확인)
    sp = os.path.join(K.OUT_DIR, "steps", f"{no:03d}", "steps.json")   # 그림으로 보는 조립 단계(steps3d.py 결과)
    if os.path.exists(sp):
        with open(sp, encoding="utf-8") as fh:
            rec["stepImgs"] = json.load(fh).get("steps", [])
    print(f"  검사 {len(rows) - bad}/{len(rows)} 통과, 그림 {len(figs)}장, {time.time() - t0:.1f}초")
    return rec, bad


def main(args):
    data = {}
    if os.path.exists(DATA):
        with open(DATA, encoding="utf-8") as fh:
            data = json.load(fh)
    nos = [int(a) for a in args if a.isdigit()]
    want_stage = not nos or "stage" in args
    if not nos and "stage" not in args:
        nos = all_item_nos()
    bad = 0
    print(f"꼬치 Ø{K.SKEWER_D:g} → 꼭 끼는 구멍 Ø{K.FIT_D:g}, 도는 구멍 Ø{K.TURN_D:g}, 고리 Ø{K.RING_D:g} (쓰는 곳: {K.OUT_DIR})")
    if want_stage:
        print("무대")
        data["stage"] = build_stage()
        bad += sum(0 if c["ok"] else 1 for c in data["stage"]["checks"])
    items = {it["no"]: it for it in data.get("items", [])}
    for no in nos:
        rec, b = build_item(no)
        items[no] = rec
        bad += b
    data["items"] = [items[k] for k in sorted(items)]
    if "--no-data" in args:
        print("(--no-data: data.json 은 쓰지 않음)" + (f", 실패한 검사 {bad}개" if bad else ", 모든 검사 통과"))
        return 1 if bad else 0
    data["grid"] = dict(cols=K.COLS, rows=K.ROWS, pitch=K.PITCH, skewer=K.SKEWER_D)
    os.makedirs(K.OUT_DIR, exist_ok=True)
    with open(DATA, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"data.json: 번호 {len(data['items'])}개" + (f", 실패한 검사 {bad}개" if bad else ", 모든 검사 통과"))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
