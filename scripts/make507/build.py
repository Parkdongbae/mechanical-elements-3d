# 507 직접 만들기 — STL 과 그림(SVG) 만들기.
#   python scripts/make507/build.py            모든 번호(items/nNNN.py) + 공용 부품 901~908, STL 과 그림
#   python scripts/make507/build.py 097        097 번만(STL 과 그림). 번호는 여러 개 써도 된다: 097 117
#   python scripts/make507/build.py stl        STL 만 / fig 그림만 / common 공용 부품만(stl·fig 와 함께 써도 됨)
# 결과: public/mm507/make/stl/*.stl, public/mm507/make/fig/*.svg, public/mm507/make/common.json
# 번호별 모양·그림·검사는 items/nNNN.py 에 있다(규칙: items/README.md). 그림 공통 도구는 draw.py.
import json
import math
import os
import sys
import time

import manifold3d as mf
import numpy as np
import trimesh
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import parts as P  # noqa: E402
import common as CM  # noqa: E402
import lego_colors as LC  # noqa: E402
from draw import (C, FIG_DIR, MAKE_DIR, STL_DIR, STUD, T, Fig, axle_side, beam, cross_mark,  # noqa: E402,F401
                  man_plan, man_project, man_slice, mv, notes, rot, write_lego_icons, write_print_icon)
import items  # noqa: E402


# ═════════════════════════════ STL ═════════════════════════════
def write_manifold(name, m):
    # 아주 짧은 모서리(길이 0 에 가까운 것)를 없애야 STL 로 저장했다 읽어도 물 샐 틈 없는 겉면이 된다
    mesh = m.simplify(1e-4).to_mesh()
    tm = trimesh.Trimesh(vertices=np.asarray(mesh.vert_properties)[:, :3].astype(np.float64),
                         faces=np.asarray(mesh.tri_verts), process=False)
    os.makedirs(STL_DIR, exist_ok=True)
    path = os.path.join(STL_DIR, name)
    tm.export(path)
    return path


def build_item_stls(mods):
    """번호 파일의 PARTS 마다 STL 하나"""
    out = []
    for mod in mods:
        for part in mod.PARTS:
            m = part["make"]()
            out.append((write_manifold(part["file"], m), part.get("probe")))
            write_print_icon(part["file"], man_plan(m))   # 페이지 준비물 칸의 주황 빗금 그림(뚫린 구멍은 비움)
    return out


def build_common_stls():
    """공용 출력 부품 901~908"""
    out = []
    for n, fn, probe in CM.stl_jobs():
        m = fn()
        out.append((write_manifold(n, m), probe))
        write_print_icon(n, man_plan(m))
    return out


# ═════════════════════════════ 공용 출력 부품 901~908 그림 ═════════════════════════════
def fig_901():
    f = Fig(800, 580)
    f.text(20, 32, "901 도르래(홈 바퀴) — 작은 것(바깥 지름 16)·큰 것(32)", "h", "start", px=True)
    for kind, (ox, s) in (("small", (115, 6.0)), ("big", (345, 4.5))):
        R = CM.PUL_R[kind]
        f.at(ox, 190, s)
        f.printed(Point(0, 0).buffer(R, 128).difference(CM.pulley_holes(kind)))
        f.path(Point(0, 0).buffer(R - CM.PUL_DEPTH, 128), "none", C["part_s"], 0.9, dash="3 2")
        cross_mark(f, 0, 0)
        f.line(-R, -2, -R, -R - 6, "lead")
        f.line(R, -2, R, -R - 6, "lead")
        f.dimension(-R, -R - 4.5, R, -R - 4.5, f"바깥 지름 {2 * R:.0f}", (0, 15))
        f.text(f.xy(0, 0)[0], f.xy(0, -R - 4.5)[1] + 38, "작은 것" if kind == "small" else "큰 것", "t", px=True)
    f.at(345, 190, 4.5)
    f.label(STUD + 1.8, 1.8, 13, 23, "핀 구멍 Ø5.1 4개", "start")
    f.text(345 + 4.5 * 13 + 4, 190 - 4.5 * 23 + 20, "(가운데에서 8 mm)", "s", "start", px=True)
    f.at(115, 190, 6.0)
    f.label(1.0, 1.2, -6, 15, "십자 구멍", "end")
    # 큰 것 자른 모습
    R = CM.PUL_R["big"]
    f.at(590, 215, 5.2)
    prof = CM.pulley_profile(R)
    sec = unary_union([prof, affinity.scale(prof, -1, 1, origin=(0, 0))])
    cut = unary_union([box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, T + 1)] +
                      [box(x - P.PIN_D / 2, -1, x + P.PIN_D / 2, T + 1) for x in (STUD, -STUD)])
    f.printed(sec.difference(cut))
    f.text(0, T + 6.5, "큰 것을 가운데로 자른 모습", "t")
    zb = CM.PUL_LIP + CM.PUL_DEPTH + CM.PUL_FLAT / 2
    for sx in (1, -1):
        f.path(Point(sx * (R - CM.PUL_DEPTH + 0.6), zb).buffer(0.6, 16), "#6b4f2a", "#3b2a14", 0.8)
    f.label(R - 0.85, CM.PUL_LIP + CM.PUL_DEPTH + CM.PUL_FLAT + 0.85, R + 2, T + 3, "홈 벽 45°", "start")
    f.label(-R + 0.3, T - 1.0, -R - 2, T + 3, "테 두께 2", "end")
    f.label(-(R - CM.PUL_DEPTH + 0.6), zb - 0.6, -R + 6, -5.5, "끈(지름 1~1.5)", "start")
    f.dimension(R + 2.2, 0, R + 2.2, T, "7.8", (14, 4))
    f.line(R - CM.PUL_DEPTH, zb, R + 0.5, zb, "lead")
    f.text(R - 4.5, -3.2, "홈 깊이 1.7", "s")
    y = notes(f, 380, [
        "뽑는 법: 바닥에 눕혀 한 번에 뽑는다. 홈 벽이 45° 라 지지대가 필요 없다(채움 20%면 된다).",
        "반쪽 둘을 붙이는 방식도 생각했지만, 붙인 자리가 조금만 어긋나도 끈이 걸리고 풀칠이 번거로워 한 조각으로 했다.",
        "홈 양옆 테는 2 mm 로 두껍게 해 끈이 당겨도 깨지지 않게 했다. 홈 바닥 지름: 작은 것 12.6, 큰 것 28.6.",
    ])
    h = f.table(20, y + 22, [("lego", "axle3", "도르래마다 1개"), ("lego", "bush", "1~2개"), ("lego", "half_bush", "필요한 만큼"),
                             ("print", "작은 도르래", "필요한 만큼", CM.pulley_plan("small")),
                             ("print", "큰 도르래", "필요한 만큼", CM.pulley_plan("big")), ("buy", "끈", "")],
                title="함께 쓰는 레고 · 뽑을 것 · 살 것")
    f.h = y + 22 + h + 14
    f.save("901-parts.svg", "901 도르래 부품 그림")


def fig_903():
    f = Fig(820, 700)
    f.text(20, 32, f"903 웜과 웜 기어 — 축 사이 {CM.WM_A:.0f} mm(= 2칸), 웜 한 바퀴에 웜 기어 한 이({CM.WM_Z}:1)", "h", "start", px=True)
    wheel = CM.worm_wheel()
    worm = CM.worm_full()
    f.at(300, 330, 6.5)
    axle_side(f, -20, CM.WM_A, 5, "axle5", 0)
    f.printed(man_slice(wheel, T / 2))
    f.printed(man_project(CM.worm_place(worm, 0.0)), 1.0, "hp2")
    f.axle(0, 0, key="axle3")
    f.line(0, 0, 0, CM.WM_A, "dim", True, True)
    f.text(1.2, CM.WM_A / 2 - 4.5, "16", "t", "start")
    f.label(-9.5, -4, -18, -14, "웜 기어(이 20개, 모듈 1)", "end")
    f.label(5.5, CM.WM_A + 6.3, 9, 27, "웜(한 줄 나사, 피치 3.14)", "start")
    f.label(-18, CM.WM_A + 2.4, -22, 27, "5칸 축(연회색)", "end")
    f.label(1.2, -1.2, 9, -16, "3칸 축(노랑)", "start")
    f.text(0, -21.5, "위에서 본 맞물림: 두 축은 직각, 서로 다른 높이", "s")
    # 웜 반쪽(자른 면)
    sec = man_slice(worm, CM.WM_LEN / 2)
    up = sec.intersection(box(-20, 0, 20, 20))
    dn = rot(sec.intersection(box(-20, -20, 20, 0)), 180)
    f.at(630, 200, 9.0)
    f.printed(mv(up, -9, 0))
    f.printed(mv(dn, 9, 0), 1.0, "hp2")
    f.line(-18, 0, 18, 0, "dim")
    f.text(0, -2.6, "프린터 바닥", "s")
    f.text(0, 10.4, "웜을 반으로 가른 두 조각(끝에서 본 모습)", "t")
    f.label(-9, 1.2, -16, 7, "45° 돌린 십자 홈", "end")
    y = notes(f, 510, [
        "뽑는 법: 웜은 반으로 가른 두 조각을 자른 면이 바닥에 오게 눕혀 뽑는다. 산이 바깥으로 갈수록 좁아 처지는 곳이 없다.",
        "(통째로 세우면 나사산 아랫면이 70° 로 처져 지지대가 필요하다.)",
        "두 조각을 축에 끼워 십자 홈을 맞추고, 양 끝을 책상에 세워 가지런히 한 뒤 자른 면에만 순간접착제를 얇게 바른다.",
        "끝의 작은 홈이 같은 쪽이어야 산이 이어진다.",
        "웜 기어는 웜 모양 칼로 깎은 모양이라 이가 웜을 따라 살짝 오목하다. 눕혀서 지지대 없이 뽑는다(가장 처진 면 34°).",
        "웜을 돌려야 웜 기어가 돈다. 웜 기어를 돌려서는 웜이 돌지 않는다(멈춤 장치 노릇).",
    ])
    h = f.table(20, y + 20, [("lego", "axle5", "웜 축 1개"), ("lego", "axle3", "웜 기어 축 1개"), ("lego", "bush", "3~4개"),
                             ("print", "웜 반쪽 두 조각", "한 벌", man_project(CM.worm_halves())),
                             ("print", "웜 기어", "1개", man_slice(wheel, T / 2)), ("buy", "순간접착제", "")],
                title="함께 쓰는 레고 · 뽑을 것 · 살 것")
    f.h = y + 20 + h + 14
    f.save("903-parts.svg", "903 웜과 웜 기어 부품 그림")


def fig_904():
    f = Fig(820, 620)
    f.text(20, 32, "904 나사 막대와 너트 — 굵은 사다리꼴 나사(지름 12, 피치 4), 세워서 뽑기", "h", "start", px=True)
    rod = CM.screw_rod()
    sil = man_project(rod.rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    sil = mv(sil, -x0, -(y0 + y1) / 2)
    f.at(70, 140, 5.0)
    axle_side(f, -6, 0, 8, "axle8")
    f.printed(sil)
    f.dimension(0, -8.5, CM.SC_LEN, -8.5, f"길이 {CM.SC_LEN:.0f}", (0, 15))
    f.line(0, -6.5, 0, -10, "lead")
    f.line(CM.SC_LEN, -6.5, CM.SC_LEN, -10, "lead")
    f.label(CM.SC_LEN + 4, 1.2, CM.SC_LEN + 8, 8, "8칸 축(검정)을 꿰어 돌림", "start")
    f.text(20, 82, "나사 막대(옆모습) — 가운데에 십자 구멍이 끝까지 뚫려 있다", "t", "start", px=True)
    # 너트
    f.at(230, 300, 5.0)
    nut_g = CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 128))
    f.printed(nut_g)
    f.path(Point(0, 0).buffer(CM.SC_R + CM.SC_CLEAR, 128), "none", C["part_s"], 0.8, dash="3 2")
    f.dimension(-CM.NUT_EAR, -12.5, CM.NUT_EAR, -12.5, "핀 구멍 사이 32(= 4칸)", (0, 15))
    f.line(-CM.NUT_EAR, -3, -CM.NUT_EAR, -14, "lead")
    f.line(CM.NUT_EAR, -3, CM.NUT_EAR, -14, "lead")
    f.label(CM.NUT_EAR + 1.8, 1.8, 24, 12, "핀 구멍 Ø5.1", "start")
    f.label(-4.5, -4.5, -12, 13, "안쪽 나사(두께 7.8)", "end")
    f.text(0, -20.5, "너트(위에서 본 모습)", "t")
    # 나사산 단면 크게
    rodp, nutp = CM.screw_axial_profiles(3)
    clip = box(-6.0, 3.6, 6.0, 8.6)
    f.at(610, 470, 15.0)
    f.printed(rodp.intersection(clip))
    f.printed(nutp.intersection(clip), 1.0, "hp2")
    f.text(-6.4, 4.2, "막대", "t", "end")
    f.text(-6.4, 7.6, "너트", "t", "end")
    f.dimension(-2.0, 3.3, 2.0, 3.3, "피치 4", (0, 14))
    f.label(-1.0, 5.4, -6.4, 9.6, "비탈 45°(세워도 처지지 않음)", "end")
    f.label(0.0, CM.SC_R + CM.SC_CLEAR / 2, 3.0, 9.6, f"틈 {CM.SC_CLEAR}", "start")
    f.text(0, 11.0, "나사산 자른 모습(크게)", "t")
    y = notes(f, 450, [
        "뽑는 법: 막대·너트 모두 세워서(축이 위아래) 뽑는다.",
        "산 비탈이 45° 라 지지대가 필요 없다.",
        f"산 높이 {CM.SC_H}, 틈 {CM.SC_CLEAR} mm.",
        "너트 양옆 핀 구멍에 빔을 달아 돌지",
        "못하게 막으면, 막대를 돌릴 때 너트가",
        "미끄러져 오르내린다(한 바퀴에 4 mm).",
    ])
    h = f.table(20, y + 18, [("lego", "axle8", "1개"), ("lego", "bush", "2개"), ("lego", "pin", "2개"),
                             ("print", "나사 막대", "1개", sil), ("print", "너트", "1개", nut_g)], title="준비물")
    f.h = y + 18 + h + 14
    f.save("904-parts.svg", "904 나사 막대와 너트 부품 그림")


def fig_905():
    f = Fig(840, 640)
    f.text(20, 32, f"905 내접 고리 기어 — 안쪽 이 {CM.RG_Z}개(모듈 1), 상자의 12이·28이 기어와 맞물림", "h", "start", px=True)
    f.at(230, 310, 4.6)
    f.printed(CM.ring_gear_plan())
    for key, (z, a) in CM.RG_PINIONS.items():
        cx = a if key == "gear12" else -a
        f.lego(mv(CM.pinion(z), cx, 0), key, 1.0, 1.0)
        f.axle(cx, 0, key="axle3")
    f.label(16 + 3, 4, 14, 40, "12이 기어(검정): 축 사이 16 = 2칸", "start")
    f.label(-8 - 8, -6, -30, -38, "28이 기어(연회색): 축 사이 8 = 1칸", "start")
    f.label(24 + 1.8, 16 + 1.8, 34, 30, "핀 구멍 Ø5.1 4개", "start")
    f.path(Point(0, 0).buffer(1.2), C["ink"], C["ink"], 0.5)
    f.label(0, 0, -20, 40, "고리 가운데", "end")
    f.line(-24, -16, 24, -16, "dim", True, True)
    f.text(0, -21.5, "48(= 6칸)", "s")
    f.line(-31, -16, -31, 16, "dim", True, True)
    f.text(-32, 0, "32(= 4칸)", "s", "end")
    x = 560
    f.text(x, 80, "치수", "t", "start", px=True)
    rp = CM.RG_M * CM.RG_Z / 2
    notes_lines = [
        f"안쪽 이 {CM.RG_Z}개, 모듈 1, 압력각 20°",
        f"이끝 지름 {2 * (rp - CM.RG_ADD):.1f}, 이뿌리 지름 {2 * (rp + CM.RG_DED):.1f}",
        f"바깥 지름 {2 * (rp + CM.RG_DED + CM.RG_WALL):.1f}, 두께 7.8",
        "핀 구멍 4개: 가운데에서 가로 ±24, 세로 ±16",
        "",
        "맞물리는 상자 기어(계산으로 확인)",
        "12이 기어(검정) — 축 사이 16 mm = 2칸",
        "28이 기어(연회색) — 축 사이 8 mm = 1칸",
        "20이·36이는 축 사이가 12·4 mm 라",
        "레고 구멍에 맞지 않아 쓰지 않는다.",
        "",
        "뽑는 법: 바닥에 눕혀 지지대 없이.",
        "핀 4개로 틀이나 빔에 고정하고,",
        "가운데에 축을 세워 작은 기어를 돌린다.",
    ]
    for i, s in enumerate(notes_lines):
        f.text(x, 104 + 18 * i, s, "s", "start", px=True)
    h = f.table(20, 530, [("lego", "gear12", "1개"), ("lego", "gear28", "1개"), ("lego", "axle3", "1~2개"), ("lego", "pin", "4개"),
                          ("print", "고리 기어", "1개", CM.ring_gear_plan())], title="준비물")
    f.h = 530 + h + 14
    f.save("905-parts.svg", "905 내접 고리 기어 부품 그림")


def fig_906():
    f = Fig(820, 560)
    f.text(20, 32, "906 맞물림 클러치 한 쌍 — 축 방향으로 밀면 턱이 물려 함께 돈다", "h", "start", px=True)
    for kind, ox, title in (("drive", 130, "십자 구멍 쪽(축과 함께 돎)"), ("idle", 380, "둥근 구멍 쪽(축 위에서 헛돎)")):
        b, u = CM.clutch_plans(kind)
        f.at(ox, 200, 6.0)
        f.printed(b)
        f.printed(u, 1.0, "hp2", 1.6)
        if kind == "drive":
            cross_mark(f, 0, 0)
        f.text(0 if kind == "drive" else 5, -16.5, title, "t")
    f.at(130, 200, 6.0)
    f.label(7.5, 1.0, 13, 14, "턱 3개(폭 50°, 높이 3.8)", "middle")
    f.at(380, 200, 6.0)
    f.label(CM.CL_EAR + 1.8, -1.8, 17, -12, "핀 구멍 Ø5.1(2칸 옆)", "start")
    f.label(0, -1.5, -8, -12, "둥근 구멍 Ø5.1", "end")
    # 옆모습(개념도)
    f.at(670, 250, 4.2)
    for yb, sep in ((24.0, True), (0.0, False)):
        f.printed(box(-10.5, yb, 10.5, yb + 4.0))
        for a, b in ((-10.5, -6.5), (-2.0, 2.0), (6.5, 10.5)):
            f.printed(box(a, yb + 4.0, b, yb + 7.8), 1.0, "hp2")
        top = yb + (8.6 if sep else 4.0)
        for a, b in ((-6.0, -2.5), (2.5, 6.0)):
            f.printed(box(a, top, b, top + 3.8), 1.0, "hp2")
        f.printed(box(-10.5, top + 3.8, 10.5, top + 7.8))
        f.text(13, yb + 6, "떨어짐: 헛돎" if sep else "물림: 함께 돎", "s", "start")
    f.text(0, -6, "옆에서 본 개념도", "s")
    y = notes(f, 400, [
        "뽑는 법: 둘 다 턱이 위로 오게 바닥에 눕혀 뽑는다(지지대 없음). 하나를 뒤집어 턱끼리 마주 보게 한다.",
        "빈자리가 70° 라 물릴 때 10° 씩 여유가 있다. 헛도는 쪽은 옆 핀 구멍에 빔·기어를 달아 힘을 꺼낸다.",
    ])
    h = f.table(20, y + 20, [("lego", "axle5", "1개"), ("lego", "bush", "2개"), ("lego", "pin", "1~2개"),
                             ("print", "클러치 십자 쪽", "1개", CM.clutch_plans("drive")[0]),
                             ("print", "클러치 헛도는 쪽", "1개", CM.clutch_plans("idle")[0])], title="준비물")
    f.h = y + 20 + h + 14
    f.save("906-parts.svg", "906 맞물림 클러치 부품 그림")


def fig_907():
    f = Fig(820, 600)
    f.text(20, 32, "907 유니버설 조인트 — 갈래 2개 + 가운데 토막 1개(모두 한 파일)", "h", "start", px=True)
    zc = CM.UJ_HUB + CM.UJ_UP
    # 갈래 옆모습
    f.at(175, 330, 7.0)
    f.printed(box(-CM.UJ_OUT, 0, CM.UJ_OUT, CM.UJ_HUB))
    f.printed(CM.prong_profile(), 1.0, "hp2", 1.4)
    f.path(box(-P.AX_LEN / 2, 0, P.AX_LEN / 2, CM.UJ_HUB), "none", C["part_s"], 0.8, dash="3 2")
    f.label(0, zc + 4.5, 9, zc + 9, f"홈 폭 {CM.UJ_SLOT}", "start")
    f.label(-2.0, zc - 1.6, -9, zc + 9, "핀 구멍 Ø5.1", "end")
    f.label(0, 3, 12, 3, "십자 구멍", "start")
    f.dimension(-CM.UJ_OUT - 2, 0, -CM.UJ_OUT - 2, zc, f"{zc:.1f}", (-16, 4))
    f.text(0, -4.5, "갈래(옆모습) — 허브가 바닥, 세워서 뽑음", "t")
    # 가운데 토막
    f.at(420, 300, 7.0)
    sp = unary_union([box(-CM.SP_BODY / 2, -CM.SP_BODY / 2, CM.SP_BODY / 2, CM.SP_BODY / 2),
                      box(-CM.UJ_OUT, -CM.SP_PIN / 2, CM.UJ_OUT, CM.SP_PIN / 2),
                      box(-CM.SP_PIN / 2, -CM.UJ_OUT, CM.SP_PIN / 2, CM.UJ_OUT)])
    f.printed(sp)
    f.label(CM.UJ_OUT - 1, 0, 11, 9, f"핀 지름 {CM.SP_PIN}", "start")
    f.text(0, -13, f"가운데 토막(위에서) — 두께 {CM.SP_TH}, 눕혀 뽑음", "t")
    f.text(0, -16.2, f"핀 위아래가 납작(두께 {CM.SP_TH})해서 홈({CM.UJ_SLOT})으로 들어간다", "s")
    # 조립 모습(개념도)
    f.at(660, 330, 4.8)
    f.printed(box(-CM.UJ_OUT, 0, CM.UJ_OUT, CM.UJ_HUB))
    f.printed(CM.prong_profile(), 1.0, "hp2", 1.2)
    f.printed(box(-CM.UJ_OUT, zc - CM.SP_TH / 2, CM.UJ_OUT, zc + CM.SP_TH / 2), 1.0, "hp", 1.0)
    top0 = 2 * zc
    f.printed(box(-CM.UJ_OUT, top0 - CM.UJ_HUB, CM.UJ_OUT, top0))
    for sx in (1, -1):
        g = box(CM.UJ_GAP, zc - CM.UJ_W / 2, CM.UJ_OUT, top0 - CM.UJ_HUB)
        f.printed(affinity.scale(g, sx, 1, origin=(0, 0)), 1.0, "hp2", 1.2)
    axle_side(f, -2.4, -2 * STUD, 2, "axle3", 90)
    axle_side(f, -2.4, top0 - STUD, 2, "axle3", 90)
    f.text(0, top0 + 10, "조립한 모습(옆)", "t")
    y = notes(f, 470, [
        "조립: 가운데 토막을 세워(넓은 면이 축과 나란히) 핀의 납작한 면을 갈래 홈에 맞춰 내려 넣고 90° 눕히면 빠지지 않는다.",
        "다른 갈래도 90° 돌려 같은 방법으로 끼운다. 갈래 끝 십자 구멍에 3칸 축(노랑)을 끼운다.",
        f"계산으로는 꺾임 약 30° 까지 돌아가는 동안 부딪지 않는다.",
    ])
    h = f.table(20, y + 16, [("lego", "axle3", "2개"), ("print", "갈래", "2개", CM.yoke_hub_plan()),
                             ("print", "가운데 토막", "1개", sp)], title="준비물")
    f.h = y + 16 + h + 14
    f.save("907-parts.svg", "907 유니버설 조인트 부품 그림")


def fig_908():
    f = Fig(800, 500)
    f.text(20, 32, f"908 판 스프링 — 두께 {CM.LS_T} mm 띠, 뿌리에 핀 구멍 2개", "h", "start", px=True)
    g = CM.leaf_spring_plan()
    f.at(80, 140, 9.0)
    f.printed(g)
    x0 = STUD + 5.0
    f.dimension(x0, -5.5, x0 + CM.LS_FREE, -5.5, f"띠 길이 {CM.LS_FREE:.0f}", (0, 15))
    f.line(x0, -1, x0, -7, "lead")
    f.line(x0 + CM.LS_FREE, -1.5, x0 + CM.LS_FREE, -7, "lead")
    f.label(40, 0.45, 44, 5, f"띠 두께 {CM.LS_T}(0.4 노즐로 두 줄)", "start")
    f.label(STUD + 1.8, 1.8, 14, 7, "핀 구멍 Ø5.1 2개(8 mm 사이)", "start")
    f.text(x0 + CM.LS_FREE, 2.6, "끝 둥근 혹", "s")
    # 단 모습
    f.at(80, 330, 5.5)
    bm, pts = beam(7, 0, 0)
    f.lego(bm, "beam7")
    gs = mv(g, 0, 0)
    f.printed(gs, 0.95)
    for x, yv in pts[:2]:
        f.lego(Point(x, yv).buffer(2.4), "pin", 1.0, 0.8)
    xs = np.linspace(x0, x0 + CM.LS_FREE, 30)
    dfl = [(x, 9.0 * ((x - x0) / CM.LS_FREE) ** 2) for x in xs]
    f.raw('<polyline points="' + " ".join(f"{f.xy(x, y)[0]:.1f},{f.xy(x, y)[1]:.1f}" for x, y in dfl) + f'" fill="none" stroke="{C["part_s"]}" stroke-width="1.4" stroke-dasharray="4 3"/>')
    f.line(x0 + CM.LS_FREE + 3, 0, x0 + CM.LS_FREE + 3, 9, "arr", False, True)
    f.text(x0 + CM.LS_FREE + 5, 4, "밀면 휘었다 되돌아옴", "s", "start")
    f.label(4, -3.6, 10, -12, "7칸 빔(하늘색)에 핀(검정) 2개로", "start")
    k, s10 = CM.leaf_numbers()
    y = notes(f, 432, [
        "뽑는 법: 띠가 서도록(뿌리의 핀 구멍이 위아래) 세워서 뽑는다. 띠 결이 길이 방향이라 잘 휘고 덜 부러진다.",
        f"끝을 1 mm 밀 때 힘 약 {k * 1000 / 9.8:.1f} g(PLA 계산). 10 mm 밀면 굽힘 응력 {s10:.0f} N/mm² 로 PLA 가 견디는 값(약 50)의 절반쯤이다.",
    ])
    h = f.table(20, y + 16, [("lego", "beam7", "1개(받침)"), ("lego", "pin", "2개"), ("print", "판 스프링", "1개", g)], title="준비물")
    f.h = y + 16 + h + 14
    f.save("908-parts.svg", "908 판 스프링 부품 그림")


COMMON = [
    dict(id="901", parts=[("axle3", 1), ("bush", 2), ("half_bush", "필요한 만큼")], match=["도르래"], name="도르래(홈 바퀴)", fig="fig/901-parts.svg",
         use="끈을 걸어 힘의 방향을 바꾸거나 움직도르래·감아올리기를 만든다.",
         files=[dict(stl="stl/901-pulley-small.stl", label="작은 것(지름 16)", count="필요한 만큼"),
                dict(stl="stl/901-pulley-big.stl", label="큰 것(지름 32)", count="필요한 만큼")],
         print="바닥에 눕혀 지지대 없이 뽑는다. 홈 벽이 45° 라 처지지 않는다.",
         lego="가운데 십자 구멍에 3칸 축(노랑)을 끼우고 부시(연회색)로 막는다. 큰 것은 핀 구멍 4개로 빔에 고정할 수 있다."),
    dict(id="903", parts=[("axle5", 1), ("axle3", 1), ("bush", "3~4")], match=["웜"], name="웜과 웜 기어", fig="fig/903-parts.svg",
         use="웜 한 바퀴에 웜 기어가 한 이(20분의 1 바퀴)만 돌아 크게 느려지고, 거꾸로는 돌지 않는다.",
         files=[dict(stl="stl/903-worm-halves.stl", label="웜(반쪽 두 조각)", count="한 벌"),
                dict(stl="stl/903-worm-wheel.stl", label="웜 기어(이 20개)", count="1개")],
         print="웜은 두 조각을 자른 면이 바닥에 오게 눕혀 뽑고, 축에 끼워 맞춘 뒤 자른 면만 순간접착제로 붙인다. 웜 기어는 눕혀서.",
         lego="두 축은 직각, 축 사이 16 mm(2칸). 웜 축 5칸 축(연회색), 웜 기어 축 3칸 축(노랑), 부시로 자리를 잡는다."),
    dict(id="904", parts=[("axle8", 1), ("bush", 2), ("pin", 2)], match=["나사 막대", "나사와 너트"], name="나사 막대와 너트", fig="fig/904-parts.svg",
         use="막대를 돌리면 너트가 곧게 오르내린다(한 바퀴에 4 mm). 들어 올리기·조이기.",
         files=[dict(stl="stl/904-screw-rod.stl", label="나사 막대(길이 48)", count="1개"),
                dict(stl="stl/904-nut.stl", label="너트", count="1~2개")],
         print="둘 다 세워서(축이 위아래) 뽑는다. 산 비탈이 45° 라 지지대가 필요 없다.",
         lego="막대 가운데 십자 구멍에 8칸 축(검정)을 꿰어 양 끝을 빔 구멍에 받친다. 너트 양옆 핀 구멍(32 mm 사이)에 빔을 달아 돌지 않게 막는다."),
    dict(id="905", parts=[("gear12", 1), ("gear28", 1), ("axle3", "1~2"), ("pin", 4)], match=["고리 기어"], name="내접 고리 기어", fig="fig/905-parts.svg",
         use="안쪽에 이가 난 고리. 유성 기어, 안쪽으로 맞물리는 기어 운동을 만든다.",
         files=[dict(stl="stl/905-ring-gear.stl", label="고리 기어(안쪽 이 44개)", count="1개")],
         print="바닥에 눕혀 지지대 없이 뽑는다.",
         lego="12이 기어(검정)는 가운데에서 16 mm(2칸), 28이 기어(연회색)는 8 mm(1칸) 자리에 둔다. 핀 4개(검정)로 틀이나 빔에 고정."),
    dict(id="906", parts=[("axle5", 1), ("bush", 2), ("pin", "1~2")], match=["클러치"], name="맞물림 클러치 한 쌍", fig="fig/906-parts.svg",
         use="축 방향으로 밀어 턱을 물리면 함께 돌고, 떼면 한쪽이 헛돈다.",
         files=[dict(stl="stl/906-clutch-drive.stl", label="십자 구멍 쪽", count="1개"),
                dict(stl="stl/906-clutch-idle.stl", label="둥근 구멍 쪽(옆 핀 구멍)", count="1개")],
         print="턱이 위로 오게 눕혀 뽑는다. 하나를 뒤집어 턱끼리 마주 보게 끼운다.",
         lego="한 축에 둘 다 꿴다. 십자 쪽은 축과 함께 돌고, 둥근 쪽은 헛돈다. 둥근 쪽 옆 핀 구멍에 빔·기어를 핀(검정)으로 단다."),
    dict(id="907", parts=[("axle3", 2)], match=["유니버설"], name="유니버설 조인트", fig="fig/907-parts.svg",
         use="꺾인 두 축 사이로 돌림을 전한다(꺾임 약 30° 까지).",
         files=[dict(stl="stl/907-ujoint.stl", label="갈래 2개 + 가운데 토막 1개", count="한 벌")],
         print="한 파일을 그대로 뽑는다. 갈래는 허브가 바닥, 가운데 토막은 눕혀서. 지지대 없음.",
         lego="가운데 토막의 납작한 핀을 갈래 홈에 넣고 90° 돌려 잠근다. 갈래 끝 십자 구멍에 3칸 축(노랑)."),
    dict(id="908", parts=[("beam7", 1), ("pin", 2)], match=["판 스프링"], name="판 스프링", fig="fig/908-parts.svg",
         use="밀면 휘었다가 되돌아오는 힘으로 지레·멈춤쇠를 제자리로 돌린다.",
         files=[dict(stl="stl/908-leaf-spring.stl", label="판 스프링(띠 48 mm)", count="필요한 만큼")],
         print="띠가 서도록 세워서 뽑는다(띠 두께 0.9 mm = 0.4 노즐 두 줄). 채움 100% 로 해도 된다.",
         lego="뿌리 핀 구멍 2개(8 mm 사이)를 핀(검정) 2개로 빔에 단다."),
]


def write_common_json():
    """공용 부품 카드 자료. parts 는 페이지의 부품 그림 칸에 맞게 펼친다(사진 lego/키.png 가 있으면 사진)"""
    from draw import lego_shape
    out = []
    for c in COMMON:
        c = dict(c)
        ps = []
        for k, n in c.get("parts", []):
            nm, col, _, _, note = LC.LEGO[k]
            png = os.path.join(MAKE_DIR, "lego", f"{k}.png")
            ps.append(dict(key=k, n=n, name=nm, color=col, unsure="확인 필요" in note, len=lego_shape(k)[2], memo="",
                           img=f"lego/{k}.png" if os.path.exists(png) else f"lego/{k}.svg"))
        c["parts"] = ps
        out.append(c)
    path = os.path.join(MAKE_DIR, "common.json")
    with open(path, "w", encoding="utf-8") as fp:
        json.dump(out, fp, ensure_ascii=False, indent=1)
    return path


def build_common_figs():
    for fn in (fig_901, fig_903, fig_904, fig_905, fig_906, fig_907, fig_908):
        fn()


def verify_stls(items_):
    """STL 을 다시 읽어 watertight·크기·구멍·조각 수를 본다(scipy 없이 manifold3d 로 자른다).
    probe: 구멍이 뚫려 있어야 할 점들. None 이면 가운데 십자 구멍(0,0 둘레 5점)만 본다. [] 이면 보지 않는다."""
    print("STL 검사:")
    bad = 0
    for p, probe in items_:
        m = trimesh.load(p)
        ext = m.bounds[1] - m.bounds[0]
        man = mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, dtype=np.float32),
                                  tri_verts=np.asarray(m.faces, dtype=np.uint32)))
        name = os.path.basename(p)
        if probe is None and not name[0] == "9":
            probe = [(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), (0, -1.8)]
        hole = "따로 봄"
        if probe:
            hole_ok = True
            zs = [z for z in (0.5, 3.2, 5.0, 7.3) if z < m.bounds[1][2]]
            for z in zs:
                contours = man.slice(z).to_polygons()
                for x, y in probe:
                    inside = sum(Polygon(c).contains(Point(x, y)) for c in contours if len(c) >= 3) % 2 == 1
                    hole_ok &= not inside
            hole = str(hole_ok)
            bad += not hole_ok
        bad += not m.is_watertight
        bad += abs(m.bounds[0][2]) > 1e-3   # 바닥이 z=0 이어야 눕혀 뽑힌다
        print(f"  {name}: watertight={m.is_watertight} 부피={m.volume:.0f} mm³ "
              f"크기 {ext[0]:.1f}×{ext[1]:.1f}×{ext[2]:.2f} mm, z {m.bounds[0][2]:.2f}~{m.bounds[1][2]:.2f}, "
              f"구멍 뚫림={hole}, 덩어리 수={len(man.decompose())}")
    return bad


def print_walls():
    print("공용 부품 살 두께 검사(2 mm 이상, 이·나사산·판 스프링 띠 빼고):")
    bad = 0
    for part, what, v in CM.wall_rows():
        if "넓이" in what:
            ok = v <= 0.2
            print(f"  {part} — {what}: {v:.3f}" + ("" if ok else "  ← 얇은 곳 있음"))
        else:
            ok = v >= 2.0 - 1e-6
            print(f"  {part} — {what}: {v:.2f} mm" + ("" if ok else "  ← 2mm 미만"))
        bad += not ok
    return bad


def parse(argv):
    """번호들, 할 일(stl/fig), 공용 부품 포함 여부"""
    nos = [a for a in argv if a.isdigit()]
    words = {a.lower() for a in argv if not a.isdigit()}
    unknown = words - {"stl", "fig", "common"}
    if unknown:
        raise SystemExit(f"모르는 말: {', '.join(sorted(unknown))}  (번호, stl, fig, common 만 쓴다)")
    what = words & {"stl", "fig"} or {"stl", "fig"}
    common = "common" in words or not nos
    mods = items.load_all(nos) if nos else ([] if words == {"common"} else items.load_all())
    return mods, what, common


if __name__ == "__main__":
    t0 = time.time()
    mods, what, common = parse(sys.argv[1:])
    bad = 0
    if "stl" in what:
        jobs = build_item_stls(mods)
        if common:
            jobs += build_common_stls()
        bad += verify_stls(jobs)
        if common:
            bad += print_walls()
    if "fig" in what:
        write_lego_icons()   # 페이지 준비물 칸의 레고 부품 그림(사진이 없을 때 씀)
        names = []
        for mod in mods:
            names += mod.draw() or []
        if common:
            build_common_figs()
            print("목록:", write_common_json())
        print("그림:", ", ".join(names) + (" + 공용 901~908" if common else ""))
    print(f"걸린 시간 {time.time() - t0:.1f}초 · 번호 {', '.join(f'{m.NO:03d}' for m in mods) or '없음'}")
    print("문제 없음" if bad == 0 else f"문제 {bad}건")
    sys.exit(1 if bad else 0)
