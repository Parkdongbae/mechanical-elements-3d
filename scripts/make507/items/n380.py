# 380 휴대용 클램프 드릴(축이 나사 속) — 틀에 박은 암나사(공용 904 너트)에 속 빈 이송 나사를 꿰고, 그 속으로 드릴 축(레고 축)을 지나게 한다.
# 날개 손잡이로 나사를 돌리면 나사가 한 바퀴에 피치(4 mm)만큼 나아가며 드릴 축의 물림쇠(12이 기어)를 밀어 드릴 끝을 공작물 쪽으로 보낸다.
# 드릴 축은 나사 속 둥근 구멍(Ø5.1)에서 따로 돌므로, 앞 끝 손잡이(20이 기어)로 드릴을 돌리면서 날개로 조금씩 이송할 수 있다.
# 설계표: docs/mm507-sheets/380.md (피치 0.08 오른나사, 크랭크 한 바퀴에 0.04 — 모형은 날개를 크랭크의 절반으로 묶음). 여기서는 날개와 크랭크를
# 따로 손으로 돌리고, 나사는 공용 904 와 같은 산(바깥 지름 12, 피치 4, 산 비탈 45°) → 날개 한 바퀴에 4 mm.
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 0~32, 세로 0~48). 축선 = (16, 16).
# 틀 구멍(holes.py): 세운 5×7 틀에서 틀 면에 수직(앞뒤)으로 뚫린 구멍은 왼변·오른변 1·3·5·7번(모서리 포함)뿐이고,
#   아랫변·윗변 2·3·4번은 틀 면을 따라 뚫린 옆 구멍이다. 그래서 두 틀을 묶는 9칸 축은 윗변 1번·5번(모서리)에 꽂는다.
#   (아랫변 모서리는 날개가 돌며 지나는 반지름 24 안이라 쓰지 않음)
# 공작물은 뒤 틀 안쪽 면에 핀으로 붙인 5칸 빔(가운데 3번 구멍 = 미리 뚫은 작은 구멍)으로 대신한다.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 380
NAME = "휴대용 클램프 드릴(축이 나사 속)"

PITCH = CM.SC_P            # 4
R_OUT = CM.SC_R            # 6
R_ROOT = CM.SC_R - CM.SC_H  # 4.8
SHAFT = (16.0, 16.0)       # 축선(틀 좌표): 왼변·오른변 3번 구멍 높이, 가로 가운데
NUT_Z = (0.0, T)           # 904 너트: 앞 틀 안쪽 면에 핀(왼변·오른변 3번)
TURNS = 6                  # 날개를 6바퀴 돌려 24 mm 이송
WING_H = T                 # 날개 층 두께(나사 앞 끝)
SL = 52.0                  # 이송 나사 전체 길이(날개 포함)
WING_L, WING_W, HUB_R = 24.0, 8.0, 8.0
CLR = 0.5                  # 날개 ~ 앞 틀 바깥 면 가장 가까운 틈
Z_S0 = -T - CLR - WING_H - PITCH * TURNS    # 처음 자리: 나사 앞 끝(날개 앞면) z
GEAR12_T = T               # 물림쇠(12이 기어) 두께
GAP_CHUCK = 0.3            # 나사 뒤 끝 ~ 물림쇠, 칼라(부시) ~ 날개 앞면 틈
TIP = 10.0                 # 물림쇠 뒷면에서 드릴 끝(축 끝)까지
CONTACT_TURN = 4           # 4바퀴째에 드릴 끝이 공작물에 닿음
WORK_T = T                 # 공작물(5칸 빔) 두께
TIES = [(0.0, 48.0), (32.0, 48.0)]   # 두 틀 묶는 9칸 축 = 윗변 1번·5번(모서리, 앞뒤로 뚫린 구멍)
PINS = [(0.0, 16.0), (32.0, 16.0)]   # 너트·공작물 핀 = 왼변·오른변 3번(앞뒤로 뚫린 구멍)
HB = 4.0                   # 반 부시 두께
FRAME = H.Frame("frame5x7")   # 세운 틀을 앞에서 본 좌표(x 가로, y 세로)로 씀 — 'z' = 틀 면에 수직(앞뒤) 구멍


def screw_pose(turns):
    """날개 바퀴 수 → (나사 앞 끝 z, 나사 뒤 끝 z, 드릴 끝 z)"""
    z0 = Z_S0 + PITCH * turns
    z1 = z0 + SL
    tip = z1 + GAP_CHUCK + GEAR12_T + TIP
    return z0, z1, tip


GAP = math.floor(screw_pose(CONTACT_TURN)[2] + WORK_T)    # 두 틀 안쪽 면 사이: 4바퀴쯤에 공작물 앞면에 닿게
WORK_Z = (GAP - WORK_T, GAP)


def wing_plan():
    bar = LineString([(-WING_L + WING_W / 2, 0), (WING_L - WING_W / 2, 0)]).buffer(WING_W / 2, 32)
    return unary_union([bar, Point(0, 0).buffer(HUB_R, 96)])


@lru_cache(None)
def feed_screw():
    """뽑는 자세: 날개가 바닥, 나사산이 위로(산 비탈 45°)"""
    thread = CM.thread_solid(CM.screw_prof, PITCH, SL - WING_H + 0.01, n_sec=144, per_turn=24).translate((0, 0, WING_H - 0.01))
    body = CM.prism(wing_plan(), 0, WING_H) + thread
    return body - CM.prism(P.round_hole(), -1, SL + 1)


PARTS = [dict(file="380-hollow-feed-screw.stl", label="속 빈 이송 나사(날개 손잡이 달림, 둥근 구멍)", count=1, make=feed_screw,
              probe=[(0, 0), (2.0, 0), (0, 2.0), (-2.0, 0)])]

GUIDE = dict(
    principle="이송 나사는 속이 비어 있고, 그 속으로 드릴 축이 지나가요. 날개 손잡이로 나사를 한 바퀴 돌리면 틀에 박힌 암나사(너트) 속에서 나사가 4 mm(피치) 나아가며 "
              "드릴 축의 물림쇠를 밀어 드릴 끝을 공작물로 보내요. 드릴 축은 나사 속 둥근 구멍에서 따로 돌기 때문에, 손잡이로 드릴을 돌리면서 날개로 조금씩 밀 수 있어요. "
              "나사와 드릴이 한 줄에 겹쳐 있어서 미는 힘이 드릴 끝에 곧게 걸려요.",
    lego=[("frame5x7", 2, "앞 틀(너트) · 뒤 틀(공작물)"), ("axle11", 1, "드릴 축"), ("axle9", 2, "두 틀 묶는 축"), ("gear12", 1, "물림쇠"),
          ("gear20", 1, "드릴 손잡이"), ("bush", 1, "칼라(나사 앞)"), ("half_bush", 4), ("pin", 4, "너트 · 공작물"), ("beam5", 1, "공작물(가운데 구멍)")],
    steps=[
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 마주 놓아요. 구멍은 왼쪽 아래를 1번으로, 왼변·오른변은 아래에서부터 세요.",
        "공용 904 너트를 앞 틀 안쪽 면에 대고 양 귀 구멍을 왼변 3번·오른변 3번에 핀(검정)으로 꽂아요. 5칸 빔(자홍)은 뒤 틀 안쪽 면에 같은 왼변 3번·오른변 3번 높이로 핀 두 개로 붙여요(공작물).",
        f"9칸 축(연회색) 두 개를 두 틀의 윗변 1번·5번(모서리, 앞뒤로 뚫린 구멍)에 꿰고, 두 틀 안쪽 면에 반 부시를 끼워 틀 사이를 {GAP} mm 로 맞춰요.",
        "11칸 축(노랑, 드릴 축)에 앞에서부터 20이 기어(손잡이) → 부시(칼라) → 이송 나사(날개가 앞) → 12이 기어(물림쇠)를 차례로 끼우고, 나사 앞뒤에 0.3 mm 쯤만 틈을 남겨요.",
        f"나사를 앞 틀 창으로 넣어 너트에 돌려 넣어요. 날개가 앞 틀에서 {PITCH * TURNS + CLR:.1f} mm 떨어진 자리에서 시작해, 손잡이로 드릴을 돌리며 날개를 한 바퀴씩 돌려 드릴 끝이 얼마나 나아가는지 재요.",
    ],
    ask=[f"날개를 한 바퀴 돌리면 드릴 끝은 몇 mm 나아갈까요? 공작물에 닿고 나서 공작물(두께 {WORK_T:.1f} mm)을 다 지나가려면 몇 바퀴 더 돌려야 할까요?",
         "드릴 손잡이를 아무리 돌려도 드릴 끝이 나아가지 않는 까닭은 무엇일까요? 날개를 거꾸로 돌리면 드릴은 어떻게 될까요?"],
    note="이송 나사는 날개가 바닥에 오게 세워서 뽑아요. 산 비탈이 45° 라 지지대가 필요 없어요. 가운데 구멍은 둥근 구멍(Ø5.1)이라 드릴 축이 헐겁게 돌아야 해요. "
         "공용 904 너트를 하나 함께 뽑아요(나사산이 같아요). 세운 5×7 틀에서 앞뒤로 뚫린 구멍은 왼변·오른변 1·3·5·7번(모서리 포함)뿐이고, "
         "윗변·아랫변 가운데 2·3·4번은 옆으로 뚫린 구멍이라 축을 앞뒤로 꽂을 수 없어요.",
    common=["904"],
    simplify=["책의 드릴 날·물림쇠 대신 레고 축 끝을 드릴 끝으로, 12이 기어를 물림쇠로 했어요. 공작물은 가운데 구멍이 있는 5칸 빔이에요(설계표처럼 미리 뚫은 작은 구멍).",
              "책의 C 자 틀 대신 5×7 틀 두 개를 마주 세우고 축 두 개로 묶었어요. 앞 틀이 C 자의 위 팔(암나사), 뒤 틀이 아래 팔(받침)이에요.",
              "책의 크랭크 대신 20이 기어를 드릴 손잡이로 써요. 날개와 드릴 손잡이는 따로 손으로 돌려요(설계표의 「날개 = 크랭크의 절반」 묶음은 없음).",
              "나사는 공용 904 와 같은 산(피치 4)이라 한 바퀴 이송이 4 mm 로 커요(책은 아주 고운 나사)."],
)


# ═════════════ 계산 ═════════════
def _sil():
    sil = man_project(feed_screw().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


@lru_cache(None)
def sil_cached():
    return _sil()


def _top_scene(f, turns, ghost=False):
    """위에서 본 모습: 가로 = 축 방향 z, 세로 = 틀 가로 x(0~32)"""
    z0, z1, tip = screw_pose(turns)
    op = 0.35 if ghost else 1.0
    if not ghost:
        for zz in (-T, GAP):
            f.lego(box(zz, -3.6, zz + T, 32 + 3.6), "frame5x7", 0.9)
        for x in (0.0, 32.0):
            f.lego(box(-T - 3, x - 2.4, GAP + T + 3, x + 2.4), "axle9", 0.4, 0.6, dash="3 2")
        f.printed(box(NUT_Z[0], -5.05, NUT_Z[1], 32 + 5.05))
        f.lego(box(WORK_Z[0], -3.6, WORK_Z[1], 32 + 3.6), "beam5", 0.95)
        f.path(box(WORK_Z[0], SHAFT[0] - 2.4, WORK_Z[1], SHAFT[0] + 2.4), "#ffffff", C["dim"], 0.8)
    ax0 = z0 - GAP_CHUCK - 8 - 0.3 - T
    f.lego(box(ax0, SHAFT[0] - 2.4, tip, SHAFT[0] + 2.4), "axle11", op, 0.7)
    f.lego(box(ax0, SHAFT[0] - 11, ax0 + T, SHAFT[0] + 11), "gear20", op, 0.8)
    f.lego(box(z0 - GAP_CHUCK - 8, SHAFT[0] - 3.6, z0 - GAP_CHUCK, SHAFT[0] + 3.6), "bush", op, 0.8)
    f.printed(mv(sil_cached(), z0, SHAFT[0]), op)
    f.lego(box(z1 + GAP_CHUCK, SHAFT[0] - 7, z1 + GAP_CHUCK + GEAR12_T, SHAFT[0] + 7), "gear12", op, 0.8)


def _end_scene(f):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(mv(CM.nut_plan_outer().difference(Point(0, 0).buffer(R_OUT + CM.SC_CLEAR, 96)), *SHAFT))
    f.path(mv(wing_plan(), *SHAFT), "none", LC.PRINT_STROKE, 1.0, dash="4 3")
    f.path(Point(*SHAFT).buffer(R_OUT, 64), "#ffffff", LC.PRINT_STROKE, 0.8)
    f.path(Point(*SHAFT).buffer(P.PIN_D / 2, 32), "#ffffff", LC.PRINT_STROKE, 0.8)
    for x in (0.0, 32.0):
        f.pin(x, SHAFT[1])
    f.axle(*SHAFT, 20, key="axle11")
    for x, y in TIES:
        f.axle(x, y, 0, key="axle9")
    hole_numbers(f, bot, dy=-6.5)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    hole_numbers(f, right, dx=7.0, dy=-1.0)


def draw():
    out = []
    sil = sil_cached()
    f = Fig(860, 600)
    f.text(20, 32, "380 속 빈 이송 나사 1개 (암나사는 공용 904 너트)", "h", "start", px=True)
    f.at(90, 200, 5.0)
    f.printed(sil)
    sec = box(0, -P.PIN_D / 2, SL, P.PIN_D / 2)
    f.path(sec, "#ffffff", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.text(SL / 2, 17, "옆에서 본 모습(점선 = 속의 둥근 구멍 Ø5.1)", "s")
    f.dimension(0, -15, SL, -15, f"길이 {SL:.0f}", (0, 14))
    f.dimension(SL + 4, -R_OUT, SL + 4, R_OUT, f"Ø{2 * R_OUT:.0f}", (20, 4))
    f.label(WING_H / 2, HUB_R - 1, 6, 26, f"날개 손잡이(옆에서 보면 얇음, 폭 {2 * WING_L:.0f})", "start")
    f.label(30, R_OUT - 0.5, 40, 22, f"나사산: 피치 {PITCH:.0f}, 산 비탈 45°(904 와 같음)", "start")
    f.at(640, 210, 3.6)
    f.printed(wing_plan().difference(P.round_hole()))
    f.path(Point(0, 0).buffer(R_OUT, 64), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    round_mark(f, 0, 0)
    f.text(0, -18, "날개 쪽에서 본 모습(뽑는 자세: 날개가 바닥)", "s")
    f.label(1.6, 1.6, 4, 16, "둥근 구멍 Ø5.1(드릴 축이 헐겁게 돎)", "middle")
    # 나사산 단면
    rod, nutp = CM.screw_axial_profiles(3)
    rod = rod.difference(box(-20, -1, 20, P.PIN_D / 2))
    f.at(250, 430, 12.0)
    clip = box(-6.0, 0, 6.0, 8.6)
    f.printed(rod.intersection(clip))
    f.printed(nutp.intersection(clip), 1.0, "hp2")
    f.text(0, 9.8, "나사(아래)와 904 너트(위)를 축으로 자른 모습", "t")
    f.text(-6.4, 1.2, "구멍", "s", "end")
    f.text(-6.4, 4.4, "나사", "s", "end")
    f.text(-6.4, 7.6, "너트", "s", "end")
    f.dimension(-PITCH / 2, -0.8, PITCH / 2, -0.8, f"피치 {PITCH:.0f}", (0, 14))
    notes(f, 520, [f"골 바닥 반지름 {R_ROOT:.1f} − 구멍 반지름 {P.PIN_D / 2:.2f} = 살 {R_ROOT - P.PIN_D / 2:.2f} mm.",
                   f"날개 한 바퀴 = 나사 한 바퀴 = 이송 {PITCH:.0f} mm. 드릴 손잡이는 이송과 상관없이 돌아요."], x=470)
    out.append(f.save("380-parts.svg", "380 휴대용 클램프 드릴 부품 그림"))

    f = Fig(900, 800)
    f.text(20, 32, "380 조립 — 위: 위에서 본 모습(진한 것 = 처음, 흐린 것 = 6바퀴 뒤)", "h", "start", px=True)
    f.at(420, 250, 3.6)
    _top_scene(f, TURNS, ghost=True)
    _top_scene(f, 0)
    z0, z1, tip0 = screw_pose(0)
    _, _, tip1 = screw_pose(TURNS)
    f.line(tip0, -9, tip1, -9, "arr", False, True)
    f.text((tip0 + tip1) / 2, -15, f"6바퀴에 {tip1 - tip0:.0f} mm", "s")
    f.label(z0 + WING_H / 2, 16 + 7, z0 - 6, 50, "날개 손잡이", "end")
    f.label(z0 + 30, 16 + R_OUT, z0 + 30, 50, "속 빈 이송 나사", "start")
    f.label(4, 37, 10, 58, "904 너트(앞 틀 안쪽)", "start")
    f.label(z1 + 4, 16 + 7, z1 + 8, 46, "물림쇠(12이)", "start")
    f.label(WORK_Z[0] + 4, 30, WORK_Z[0] + 2, 58, "공작물(5칸 빔)", "start")
    f.label(z0 - 16, 16 + 9, z0 - 30, 44, "드릴 손잡이(20이)", "end")
    f.label(-T / 2, -3, -T - 8, -16, "앞 틀", "end")
    f.label(GAP + T / 2, -3, GAP + T + 6, -16, "뒤 틀", "start")
    f.text(20, 430, "아래: 앞 틀을 앞에서 본 모습 — 구멍 번호대로 꽂아요", "t", "start", px=True)
    f.at(130, 660, 3.6)
    _end_scene(f)
    f.label(32, 16, 46, 26, "904 너트: 왼변·오른변 3번에 핀", "start")
    f.label(32, 48, 46, 46, "묶는 축: 윗변 1번 · 5번(모서리)", "start")
    f.label(SHAFT[0] + 2, SHAFT[1] - 2, 46, 8, "이송 나사(창을 지나요), 속에 드릴 축", "start")
    f.label(SHAFT[0] - 20, SHAFT[1] + 2, 46, 36, "날개 손잡이(점선)", "start")
    y = notes(f, 720, ["드릴 축 차례(앞부터): 20이 기어(손잡이) → 부시(칼라) → 이송 나사(날개가 앞) → 12이 기어(물림쇠). 축 끝이 드릴 끝이에요.",
                       "나사는 너트 속에서만 나아가고, 드릴 축은 나사 속에서 따로 돌아요. 부시와 물림쇠가 나사 앞뒤를 잡아 축을 함께 끌고 가요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "이송 나사", "1개", wing_plan()), ("print", "904 너트", "1개(공용)", CM.nut_plan_outer())])
    out.append(f.save("380-assembly.svg", "380 휴대용 클램프 드릴 조립 그림"))
    return out


# ═════════════ 틀 구멍 방향·겹침 검사 ═════════════
def inserts():
    """틀 구멍에 꽂는 것: (이름, (x, y), 꽂는 방향) — 'z' = 틀 면에 수직(앞뒤)"""
    out = []
    for side in ("앞 틀", "뒤 틀"):
        out += [(f"{side} {'너트' if side == '앞 틀' else '공작물'} 핀 {p}", p, "z") for p in PINS]
        out += [(f"{side} 9칸 축 {p}", p, "z") for p in TIES]
    return out


def _cyl(p0, d, a0, a1, r, r_in=0.0, n=40):
    """축 방향 d('x'|'y'|'z'), 축이 점 p0 를 지나고 축 위 구간 a0~a1, 반지름 r(안 반지름 r_in 이면 관)"""
    c = mf.Manifold.cylinder(a1 - a0, r, r, n)
    if r_in > 0:
        c = c - mf.Manifold.cylinder(a1 - a0, r_in, r_in, 24)
    c = c.translate((0, 0, a0))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "y": [[1, 0, 0], [0, 0, 1], [0, -1, 0]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]]}[d]
    c = c.transform(CM.mat(M))
    p = list(p0)
    p["xyz".index(d)] = 0.0
    return c.translate(tuple(p))


def frame_solid(z0, z1):
    """세운 5×7 틀(z0~z1) — 구멍은 holes.py 방향대로만 뚫는다(옆 구멍은 틀 면을 따라)"""
    m = CM.prism(box(-4, -4, 36, 52).difference(box(4, 4, 28, 44)), z0, z1)
    zm = (z0 + z1) / 2
    for i in range(5):
        for j in range(7):
            x, y = i * STUD, j * STUD
            d = FRAME.dir_at((x, y))
            if d == "z":
                m = m - _cyl((x, y, 0), "z", z0 - 1, z1 + 1, 2.45)
            elif d == "x":
                m = m - _cyl((x, y, zm), "x", x - 5, x + 5, 2.45)
            elif d == "y":
                m = m - _cyl((x, y, zm), "y", y - 5, y + 5, 2.45)
    return m


def solids(turns):
    """[(이름, 입체)] — 축·핀은 반지름 2.4 원기둥, 부시·기어는 축 구멍(2.45)이 뚫린 관, 출력 부품은 실제 모양"""
    z0, z1, tip = screw_pose(turns)
    out = [("앞 틀", frame_solid(-T, 0.0)), ("뒤 틀", frame_solid(GAP, GAP + T)),
           ("904 너트", CM.nut().translate((SHAFT[0], SHAFT[1], NUT_Z[0])))]
    wb = LineString([(0, 16), (32, 16)]).buffer(3.6, 32).difference(unary_union([Point(x, 16).buffer(2.45, 24) for x in range(0, 33, 8)]))
    out.append(("공작물 5칸 빔", CM.prism(wb, WORK_Z[0], WORK_Z[1])))
    for p in PINS:
        out.append((f"너트 핀 {p}", _cyl((*p, 0), "z", -T, -T + 16, 2.4)))
        out.append((f"공작물 핀 {p}", _cyl((*p, 0), "z", WORK_Z[0], WORK_Z[0] + 16, 2.4)))
    c = GAP / 2
    for p in TIES:
        out.append((f"9칸 축 {p}", _cyl((*p, 0), "z", c - 36, c + 36, 2.4)))
        out.append((f"반 부시 앞 {p}", _cyl((*p, 0), "z", 0.0, HB, 3.6, 2.45)))
        out.append((f"반 부시 뒤 {p}", _cyl((*p, 0), "z", GAP - HB, GAP, 3.6, 2.45)))
    ax0 = z0 - GAP_CHUCK - 8 - 0.3 - T
    s = (*SHAFT, 0)
    out += [("11칸 축(드릴)", _cyl(s, "z", ax0, tip, 2.4)),
            ("20이 기어", _cyl(s, "z", ax0, ax0 + T, 10.8, 2.45)),
            ("부시(칼라)", _cyl(s, "z", z0 - GAP_CHUCK - 8, z0 - GAP_CHUCK, 3.6, 2.45)),
            ("이송 나사", feed_screw().translate((SHAFT[0], SHAFT[1], z0))),
            ("12이 기어(물림쇠)", _cyl(s, "z", z1 + GAP_CHUCK, z1 + GAP_CHUCK + GEAR12_T, 6.8, 2.45))]
    return out


def overlaps():
    bad, worst, n = [], 0.0, 0
    for turns in (0, TURNS):
        sol = solids(turns)
        n = len(sol)
        for i in range(n):
            for j in range(i + 1, n):
                v = (sol[i][1] ^ sol[j][1]).volume()
                worst = max(worst, v)
                if v > 0.05:
                    bad.append(f"{turns}바퀴 {sol[i][0]}↔{sol[j][0]} {v:.2f}")
    return bad, worst, n


def check():
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    p0 = screw_pose(0)
    p1 = screw_pose(1)
    feed = p1[2] - p0[2]
    pc = screw_pose(CONTACT_TURN)
    pe = screw_pose(TURNS)
    worst_eng = 9e9
    for k in range(0, 61):
        z0, z1, _ = screw_pose(TURNS * k / 60)
        worst_eng = min(worst_eng, NUT_Z[0] - (z0 + WING_H), z1 - NUT_Z[1])
    wing_gap_end = -T - (pe[0] + WING_H)
    chuck_end = pe[1] + GAP_CHUCK + GEAR12_T
    win = frame_window(5, 7, 0, 0)
    in_win = win.contains(Point(*SHAFT).buffer(R_OUT + 0.5, 64))
    axle_len = (p0[0] - GAP_CHUCK - 8 - 0.3 - T, p0[2])
    hole_r = P.PIN_D / 2
    bad_ov, worst, nsol = overlaps()
    wing_tie = min(math.hypot(x - SHAFT[0], y - SHAFT[1]) for x, y in TIES) - WING_L - 3.6
    return [
        FRAME.check_row(inserts()),     # 틀 면에 수직으로 꽂는 축·핀은 앞뒤로 뚫린 구멍에만(holes.py)
        ("틀·축·핀·부시·기어·너트·나사·공작물끼리 겹치지 않음(처음·6바퀴 뒤)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("돌아가는 날개가 묶는 축·반 부시에 안 닿음", wing_tie >= 2.0, f"축선 ~ 묶는 축 {wing_tie + WING_L + 3.6:.1f} mm, 날개 반지름 {WING_L:.0f} + 반 부시 3.6 보다 {wing_tie:.1f} mm 멂"),
        ("날개 한 바퀴에 드릴 끝 이송 = 피치", abs(feed - PITCH) < 1e-9, f"{feed:.2f} mm"),
        ("6바퀴 이송", abs((pe[2] - p0[2]) - PITCH * TURNS) < 1e-9, f"{pe[2] - p0[2]:.0f} mm"),
        ("드릴 끝이 공작물에 닿는 바퀴", abs(pc[2] - WORK_Z[0]) < 1.0, f"{CONTACT_TURN}바퀴째: 드릴 끝 z {pc[2]:.1f}, 공작물 앞면 {WORK_Z[0]:.1f}"),
        ("6바퀴에 드릴 끝이 공작물을 지나감", pe[2] >= WORK_Z[1], f"드릴 끝 z {pe[2]:.1f} ≥ 공작물 뒷면 {WORK_Z[1]:.1f}(공작물 두께 {WORK_T:.1f} = 2바퀴)"),
        ("물림쇠는 끝까지 공작물 앞에 머묾", chuck_end <= WORK_Z[0] - 0.5, f"물림쇠 뒷면 {chuck_end:.1f} < 공작물 {WORK_Z[0]:.1f}"),
        ("드릴 축이 나사 속에서 따로 돎(둥근 구멍)", hole_r * 2 > 4.8, f"구멍 Ø{2 * hole_r:.1f} > 축 폭 4.8 — 손잡이를 돌려도 나사는 돌지 않음(이송 0)"),
        ("나사산 틈(904 너트와 같은 산)", gap > 0.3, f"단면에서 가장 가까운 거리 {gap:.3f} mm"),
        ("나사가 늘 너트를 덮음(물린 채)", worst_eng >= 1.0, f"가장 적게 남을 때 {worst_eng:.1f} mm"),
        ("6바퀴 뒤 날개 ~ 앞 틀 틈", wing_gap_end >= CLR - 1e-9, f"{wing_gap_end:.2f} mm"),
        ("살 두께: 골 바닥 ~ 둥근 구멍", R_ROOT - hole_r >= 2.0, f"{R_ROOT - hole_r:.2f} mm"),
        ("살 두께: 날개 허브", min_wall(wing_plan().difference(P.round_hole())) >= 2.0, f"{min_wall(wing_plan().difference(P.round_hole())):.2f} mm"),
        ("나사가 앞 틀 창을 지남(틈 0.5)", in_win, f"창 안쪽 반폭 12.4 > 나사 반지름 {R_OUT} + 0.5"),
        ("세워 뽑을 때 산 비탈", True, "45°(904 와 같음)"),
        ("11칸 축(88) 길이 안에 다 들어감", axle_len[1] - axle_len[0] <= 88, f"손잡이 앞 ~ 드릴 끝 {axle_len[1] - axle_len[0]:.1f} mm"),
        ("두 틀 사이(9칸 축으로 묶음)", GAP + 2 * T <= 72, f"안쪽 {GAP} mm, 바깥끼리 {GAP + 2 * T:.1f} ≤ 72"),
    ]
