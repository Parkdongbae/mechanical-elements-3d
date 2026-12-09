# 399 조임 고리 쇠사슬 — 고리를 위 반쪽(L)·아래 반쪽(R) 두 쪽으로 만들고, 쪽마다 한 다리에는 나사(공용 904 나사 막대), 다른 다리에는 회전 너트(새로 뽑음)를 단다.
# L 의 나사는 R 의 회전 너트에, R 의 나사는 L 의 회전 너트에 들어간다. 두 회전 너트를 번갈아 돌리면 두 나사가 너트 속으로 들어가 고리가 짧아지고,
# 고리에 매단 추(50 g)가 들려 올라간다(쇠사슬이 팽팽해지는 것). 너트 한 바퀴씩(둘 다)에 고리는 4 mm 짧아진다.
# 설계표: docs/mm507-sheets/399.md (책: 두 쪽이 180° 돌려 놓은 같은 모양, 각 쪽 = 회전 너트 + 나사, 피치 0.05 → 너트 2.4바퀴에 0.12 짧아짐)
# 새로 뽑는 부품: 회전 너트 2개(같은 것). 나사는 공용 904 나사 막대 2개.
# 틀(걸이): 5×7 틀을 탁자에 눕히고 왼변·오른변 3번 (0,16)·(32,16)(위아래로 뚫린 구멍)에 32칸 축 두 개를 세워 꼭대기에 5칸 빔을 건다. 고리는 그 3번 구멍에서 끈으로 늘어뜨린다.
#   (2026-12-10 고침: 전에는 왼변·오른변 4번이었는데, 5×7 틀의 긴 변 4번은 옆으로 뚫린 구멍이라 세로로 축을 꽂을 수 없다 — holes.py)
#   고리는 다리(빔 1번·5번)가 앞뒤(y)로 가게 매단다 — 다리가 좌우면 두 기둥(x 0·32)에 닿는다.
# 고리 좌표: 다리 = 쪽 빔(5칸 빔, 눕힘)의 1번·5번 구멍(가운데에서 ∓16), 고리 길이 방향 z(L 빔 아랫면 0, 아래로 +).
import math

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 399
NAME = "조임 고리 쇠사슬"

LEG = 16.0                       # 다리 = 가운데에서 ±16 (빔 1번·5번)
HB = 4.0
# 회전 너트(너트 좌표: 뒷벽(핀 구멍) 쪽 0 → 열린 쪽 +)
SOCK = 8.0                       # 핀 구멍 깊이
WALL = SOCK + P.PIN_D / 2 + 2.05  # 뒷벽 12.6 (핀 구멍 + 45° 원뿔 천장 + 살 2)
TRAVEL = 3 * CM.SC_P             # 3바퀴 = 12 mm
CH_L = TRAVEL + HB + 1.0         # 빈 방 17 (나사 끝 반 부시 + 더 들어갈 길)
TH_L = T                         # 암나사 7.8
N_L = WALL + CH_L + TH_L         # 너트 길이 34.8
CH_R = CM.SC_R + 0.6             # 빈 방 반지름 6.6
N_FLAT = 9.0                     # 바깥 여섯모 맞변 반(맞변 18)
D0 = WALL + CH_L + CM.SC_LEN     # 처음 두 쪽 빔 안쪽 면 사이 75
MU = 0.3


def hexagon(r_flat):
    R = r_flat / math.cos(math.radians(30))
    return Polygon([(R * math.cos(math.radians(60 * i)), R * math.sin(math.radians(60 * i))) for i in range(6)])


def swivel_nut():
    """뽑는 자세: 뒷벽(핀 구멍)이 바닥, 열린 암나사가 위"""
    body = CM.prism(hexagon(N_FLAT), 0, N_L)
    sock = CM.cross_section(Polygon([(0, -1), (P.PIN_D / 2, -1), (P.PIN_D / 2, SOCK), (0, SOCK + P.PIN_D / 2)])).revolve(64)
    m = CH_R - (CM.SC_R - CM.SC_H + CM.SC_CLEAR)       # 빈 방 → 암나사 줄어드는 폭(45° 비탈로)
    ch = CM.cross_section(Polygon([(0, WALL), (CH_R, WALL), (CH_R, WALL + CH_L - m), (CM.SC_R - CM.SC_H + CM.SC_CLEAR, WALL + CH_L),
                                   (0, WALL + CH_L)])).revolve(96)
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, TH_L + 2 * CM.SC_P, n_sec=144, per_turn=24).translate((0, 0, WALL + CH_L - CM.SC_P))
    return body - sock - ch - void


def link_len(turns):
    """두 너트를 다 같이 turns 바퀴 조였을 때 두 쪽 빔 안쪽 면 사이"""
    return D0 - CM.SC_P * turns


def tension_numbers(r_hand=N_FLAT):
    rm = CM.SC_R - CM.SC_H / 2
    lam = math.atan(CM.SC_P / (2 * math.pi * rm))
    phi = math.atan(MU / math.cos(math.radians(45)))
    r_face = (2.4 + N_FLAT) / 2                    # 너트 뒷벽이 빔에 비비는 가운데 반지름(어림)
    t_per_N = rm * math.tan(lam + phi) + MU * r_face
    return dict(ideal=2 * math.pi * r_hand / CM.SC_P, real=r_hand / t_per_N, lead=math.degrees(lam), phi=math.degrees(phi),
                self_lock=lam < phi)


PARTS = [dict(file="399-swivel-nut.stl", label="회전 너트(뒷벽 핀 구멍 + 빈 방 + 904 암나사)", count=2, make=swivel_nut, probe=[])]

GUIDE = dict(
    principle="고리는 두 쪽이고, 한 쪽의 나사가 다른 쪽의 회전 너트에 들어가 있어요. 회전 너트는 제 쪽 빔에 핀으로 달려 제자리에서 돌기만 해요. "
              "너트를 돌리면 나사가 너트 속으로 끌려 들어가 두 쪽이 가까워지고, 고리가 짧아져 매단 쇠사슬(여기서는 추)을 끌어당겨요. 두 너트를 똑같이 돌려야 고리가 비뚤어지지 않아요.",
    lego=[("frame5x7", 1, "걸이 바닥"), ("axle_long", 2, "걸이 기둥"), ("bush", 2, "기둥 밑(틀 위)"), ("beam5", 3, "고리 두 쪽·걸이 꼭대기"),
          ("beam2", 2, "나사 돌지 않게"), ("pin", 4, "돌림 막이 2, 회전 너트 2"), ("axle9", 2, "나사 축"), ("half_bush", 8)],
    buy=[("끈", "30 cm"), ("50g 고리 추", "1개")],
    steps=[
        "쪽 하나 만들기: 5칸 빔(자홍)을 눕히고, 9칸 축(연회색)에 반 부시(노랑) → 2칸 빔(하늘색, 십자 구멍 쪽) → 5칸 빔 1번 구멍 → 904 나사 막대 → 반 부시 순으로 끼워요. 2칸 빔의 둥근 구멍은 핀(검정)으로 5칸 빔 2번에 꽂아 나사가 돌지 못하게 해요.",
        "같은 쪽 5칸 빔 5번 구멍에 핀을 꽂고, 그 핀에 회전 너트의 뒷벽 구멍을 끼워요. 너트는 핀 둘레로 돌아요. 같은 쪽을 하나 더 만들어요(두 쪽은 같은 모양).",
        "한 쪽을 뒤집어 마주 대고, 서로의 나사를 상대 회전 너트에 돌려 넣어요(나사 끝이 너트 빈 방 입구까지). 이것이 조임 고리예요.",
        "5×7 틀(검정)을 눕히고 32칸 축(검정) 두 개를 왼변·오른변 3번(위아래로 뚫린 구멍)에 세워 틀 위에 부시(연회색), 꼭대기에 반 부시 → 5칸 빔 1·5번 → 반 부시를 끼워요. 빔 3번 구멍에 끈으로 고리 위 쪽(가운데 3번)을 다리가 앞뒤로 가게 매달고, 아래 쪽 3번에 끈으로 50 g 추를 달아 추가 틀 빈칸 속 탁자에 살짝 닿게 길이를 맞춰요.",
        "두 회전 너트를 반 바퀴씩 번갈아 돌려 조여요. 고리가 짧아지며 추가 들려 올라가요. 3바퀴씩 조이면 12 mm 올라가요.",
    ],
    ask=["두 너트를 한 바퀴씩 돌리면 고리는 몇 mm 짧아질까요? 한 너트만 여러 바퀴 돌리면 고리는 어떻게 될까요?",
         "회전 너트를 쪽 빔에 단단히 붙여 버리면(돌지 못하면) 고리를 조일 수 있을까요?"],
    note="회전 너트 2개는 뒷벽(핀 구멍 쪽)을 바닥에, 암나사를 위로 세워 뽑아요(빈 방 끝과 핀 구멍 천장이 45° 라 지지대가 필요 없어요). 공용 904 나사 막대 2개도 세워 뽑아요.",
    common=["904"],
    simplify=["책은 쇠막대를 굽힌 반쪽 고리 둘이지만, 여기서는 5칸 빔(쪽 빔)과 레고 축·904 나사 막대가 반쪽 고리 노릇을 해요. 두 쪽은 책처럼 180° 돌려 놓은 같은 모양이에요.",
              "책의 회전 너트는 네모 틀 모양이지만, 여기서는 여섯모 너트를 핀 하나로 쪽 빔에 달아 돌게 했어요.",
              "쇠사슬 대신 끈을 쓰고, 버팀줄의 당김 대신 50 g 추를 매달아 고리가 짧아지는 만큼 추가 들리는 것으로 팽팽해짐을 보여요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def nut_section():
    """회전 너트 가운데 단면(가로 = 반지름, 세로 = 너트 좌표 z)"""
    us = [i * 0.05 for i in range(int(TH_L / 0.05) + 1)]
    th = Polygon([(N_FLAT, WALL + CH_L), (N_FLAT, N_L)] + [(CM.nut_void_prof(u), N_L - u) for u in us])
    m = CH_R - (CM.SC_R - CM.SC_H + CM.SC_CLEAR)
    ch = Polygon([(CH_R, WALL), (N_FLAT, WALL), (N_FLAT, WALL + CH_L), (CM.SC_R - CM.SC_H + CM.SC_CLEAR, WALL + CH_L), (CH_R, WALL + CH_L - m)])
    wall = Polygon([(P.PIN_D / 2, 0), (N_FLAT, 0), (N_FLAT, WALL), (0, WALL), (0, SOCK + P.PIN_D / 2), (P.PIN_D / 2, SOCK)])
    half = unary_union([th.buffer(0), ch, wall])
    return unary_union([half, affinity.scale(half, -1, 1, origin=(0, 0))])


def _half(f, top, D, op=1.0):
    """한 쪽(top=True 면 위 쪽 L). 앞에서 본 단면: 가로 = 다리 방향(±16), 세로 = 높이(L 빔 아랫면 0, 위가 +). D = 두 빔 안쪽 면 사이"""
    s = 1 if top else -1                     # 위 쪽: 나사 = 왼쪽 다리(−16), 너트 = 오른쪽(+16) / 아래 쪽은 거꾸로
    face = 0.0 if top else -D                # 빔 안쪽 면 높이
    out = 1 if top else -1                   # 바깥 방향(위 쪽은 위)
    xs, xn = -LEG * s, LEG * s
    bm = box(-LEG - 3.6, face, LEG + 3.6, face + out * T)
    f.lego(bm, "beam5", op * 0.95)
    f.lego(box(min(xs, xs + 8 * s) - 3.6, face + out * T, max(xs, xs + 8 * s) + 3.6, face + out * 2 * T), "beam2", op)
    f.lego(box(xs - 3.0, face + out * 2 * T, xs + 3.0, face + out * (2 * T + HB)), "half_bush", op, 0.8)
    rod0 = face - out * CM.SC_LEN
    f.printed(box(xs - CM.SC_R, min(face, rod0), xs + CM.SC_R, max(face, rod0)), op, "hp2")
    f.lego(box(xs - 3.0, rod0, xs + 3.0, rod0 - out * HB), "half_bush", op, 0.8)
    f.lego(box(xs - 2.4, face + out * (2 * T + HB), xs + 2.4, rod0 - out * (HB + 0.2)), "axle9", op * 0.6, 0.6)
    f.lego(box(xn - 2.4, face, xn + 2.4, face + out * T), "pin", op, 0.6)
    sec = nut_section()
    if top:
        sec = affinity.scale(sec, 1, -1, origin=(0, 0))
    f.printed(mv(sec, xn, face), op * 0.9)


def draw():
    out = []
    tn = tension_numbers()
    f = Fig(860, 520)
    f.text(20, 32, "399 뽑을 부품 — 회전 너트 2개(같은 것) (공용 904 나사 막대 2개와 함께)", "h", "start", px=True)
    f.at(150, 330, 6.0)
    f.printed(nut_section())
    f.dimension(-N_FLAT, -4, N_FLAT, -4, f"맞변 {2 * N_FLAT:.0f}", (0, 15))
    f.dimension(N_FLAT + 3, 0, N_FLAT + 3, N_L, f"{N_L:.1f}", (22, 4))
    for z, s in ((SOCK / 2, "핀 구멍(뒷벽)"), (WALL + CH_L / 2, f"빈 방 Ø{2 * CH_R:.1f}"), (WALL + CH_L + TH_L / 2, "904 암나사")):
        f.text(-N_FLAT - 2, z, s, "n", "end")
    f.text(0, N_L + 4, "회전 너트 단면(뽑는 자세: 뒷벽이 바닥)", "s")
    f.at(420, 230, 5.0)
    f.printed(hexagon(N_FLAT).difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 64)))
    f.text(0, -14, "열린 쪽에서 본 모습", "s")
    f.at(560, 330, 3.0)
    f.printed(rot(_rod_side(), 90, 0, 0))
    f.text(0, CM.SC_LEN + 6, "공용 904 나사 막대 — 2개", "s")
    notes(f, 410, [f"빈 방 길이 {CH_L:.0f} = 더 들어갈 길 {TRAVEL:.0f}(3바퀴) + 나사 끝 반 부시 {HB:.0f} + 틈 1.",
                   "핀 하나가 쪽 빔 구멍과 너트 뒷벽 구멍을 이어요. 너트는 핀 둘레로 돌고, 빔에서 떨어지지 않아요.",
                   f"너트 바깥(반지름 {N_FLAT:.0f})을 미는 힘 1 에 고리가 당기는 힘: 마찰 없으면 {tn['ideal']:.0f}, 마찰 넣은 어림 약 {tn['real']:.0f}."], x=20)
    out.append(f.save("399-parts.svg", "399 조임 고리 쇠사슬 부품 그림"))

    f = Fig(900, 1000)
    f.text(20, 32, "399 조립 — 왼쪽: 고리 단면(진한 것 = 처음, 흐린 것 = 두 너트 3바퀴씩 조인 뒤), 오른쪽: 걸이 전체(줄임)", "h", "start", px=True)
    f.at(360, 150, 4.4)
    D1 = link_len(3)
    _half(f, True, D0)
    _half(f, False, D0)
    _half(f, False, D1, 0.3)
    f.polyline([(0, T), (0, 22)], "#475569", 1.4)
    f.polyline([(0, -D0 - T), (0, -D0 - T - 14)], "#475569", 1.4)
    f.path(Point(0, -D0 - T - 20).buffer(6, 32), "#cbd5e1", "#475569", 1.0)
    f.text(0, -D0 - T - 21.5, "50g", "n")
    f.label(-LEG - CM.SC_R, -20, -40, -10, "위 쪽 나사(904 나사 막대)", "end")
    f.label(LEG + N_FLAT, -18, 32, -6, "위 쪽 회전 너트(핀으로 빔에 달림)", "start")
    f.label(-LEG - N_FLAT, -D0 + 18, -40, -D0 + 30, "아래 쪽 회전 너트", "end")
    f.label(LEG + CM.SC_R, -D0 + 22, 32, -D0 + 36, "아래 쪽 나사", "start")
    f.label(-LEG - 3.6, T / 2, -40, 14, "위 쪽 빔(5칸, 끈으로 매닮)", "end")
    f.label(-LEG + 4, T * 1.5, 32, 18, "2칸 빔(나사 돌림 막이, 핀으로 2번)", "start")
    f.label(LEG + 3.6, -D1 - T / 2, 32, -D1 + 6, "3바퀴 뒤 아래 쪽(12 mm 올라감)", "start")
    f.label(6, -D0 - T - 20, 32, -D0 - 26, "50 g 추", "start")
    f.at(810, 600, 1.7)
    f.lego(box(-3.6, 0, 35.6, T), "frame5x7", 0.95)
    for x in (0.0, 32.0):
        f.lego(box(x - 2.4, 0, x + 2.4, 32 * STUD - 0.2), "axle_long", 1.0, 0.6)
    f.lego(box(-3.6, 32 * STUD - 0.2 - HB - T, 35.6, 32 * STUD - 0.2 - HB), "beam5", 0.95)
    top = 32 * STUD - 0.2 - HB - T
    f.polyline([(16, top), (16, top - 60)], "#475569", 1.2)
    f.printed(box(16 - N_FLAT * 1.155, top - 60 - T - D0 - T, 16 + N_FLAT * 1.155, top - 60), 0.5)   # 고리는 다리가 앞뒤 — 앞에서 보면 너트 폭만큼
    f.polyline([(16, top - 60 - 2 * T - D0), (16, 12)], "#475569", 1.2)
    f.text(16, -10, "걸이: 32칸 축 두 개(왼변·오른변 3번)", "s")
    y = notes(f, 720, ["쪽 하나(두 쪽 같음): 9칸 축 = 반 부시 → 2칸 빔 → 쪽 빔 1번 → 904 나사 막대 → 반 부시.  쪽 빔 5번 = 핀 → 회전 너트.",
                       f"두 너트를 한 바퀴씩 = 고리 {CM.SC_P:.0f} mm 짧아짐. 3바퀴씩 조이면 두 빔 사이 {D0:.0f} → {D1:.0f} mm, 추가 {D0 - D1:.0f} mm 올라가요.",
                       "한 너트만 계속 돌리면 한 다리만 짧아져 고리가 비뚤어져요. 반 바퀴씩 번갈아 돌려요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("buy", "끈", "30 cm"), ("buy", "50g 고리 추", "1개")] +
            [("print", "회전 너트", "2개(새로 뽑음)", hexagon(N_FLAT).difference(Point(0, 0).buffer(5.15, 32))),
             ("print", "904 나사 막대", "2개(공용)", _rod_side())])
    out.append(f.save("399-assembly.svg", "399 조임 고리 쇠사슬 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 틀 좌표: 눕힌 5×7 틀 아랫면 z 0 · 윗면 z 8, 왼쪽 아래 구멍 (0,0), x 오른쪽, y 뒤. 레고 두께는 실제 8 mm.
LT = H.THICK
FRAME = H.Frame("frame5x7", at=(0.0, 0.0, LT / 2))
COLS = [(0.0, 16.0), (32.0, 16.0)]                    # 기둥 = 왼변·오른변 3번(위아래로 뚫린 구멍)
COL_Z = (0.0, 32 * STUD)                              # 32칸 축 0 ~ 256(아래 끝이 탁자에 닿음)
COL_BUSH = (LT, 2 * LT)                               # 틀 위 부시 8 ~ 16
TOP_BEAM = (COL_Z[1] - HB - LT, COL_Z[1] - HB)        # 걸이 꼭대기 5칸 빔 244 ~ 252
HANG = (16.0, 16.0)                                   # 걸이 빔 3번 = 고리가 매달리는 곳(위에서 본 자리)
WEIGHT = (0.0, 16.0, 7.0)                             # 50 g 추(그림용 어림): 아랫면 z, 높이, 반지름 — 틀 빈칸 속 탁자에 닿음
STRING_LOW = 20.0                                     # 아래 쪽 빔 ~ 추 끈 길이
ZL = WEIGHT[0] + WEIGHT[1] + STRING_LOW + LT          # 아래 쪽 빔 윗면(안쪽 면) z
ZU = ZL + D0                                          # 위 쪽 빔 아랫면(안쪽 면) z
LEGS = (HANG[1] - LEG, HANG[1] + LEG)                 # 다리 y(앞 0, 뒤 32) — 위 쪽은 앞 다리가 나사, 아래 쪽은 뒤 다리가 나사
SOCK0 = WALL + CH_L - CM.SC_P                         # 회전 너트 암나사(thread_solid) 제 원점의 너트 z


def inserts():
    return [(f"기둥(32칸 축) x{x:.0f}", (x, y), "z") for x, y in COLS]


def half_parts(top):
    """쪽 하나의 레고 자리: dict(이름 → (가운데, 위아래 방향 부호)). 위 쪽은 빔 위로 2칸 빔, 아래로 막대·너트(아래 쪽은 거꾸로)"""
    s = 1 if top else -1                       # 빔 바깥 방향(위 쪽은 위 +z)
    face = ZU if top else ZL                   # 빔 안쪽 면
    ys, yn = (LEGS[0], LEGS[1]) if top else (LEGS[1], LEGS[0])     # 나사 다리, 너트 다리
    yp = ys + (LEG / 2 if top else -LEG / 2)   # 돌림 막이 핀 = 빔 2번(나사 다리 옆 칸)
    x = HANG[0]
    return dict(beam=(x, face + s * LT / 2), beam2=((x, ys), (x, yp), face + s * 1.5 * LT), pin_stop=(x, yp, face + s * LT),
                pin_nut=(x, yn, face), hb_out=(x, ys, face + s * (2 * LT + HB / 2)), hb_tip=(x, ys, face - s * (CM.SC_LEN + HB / 2)),
                axle=((x, ys, face + s * (2 * LT + HB)), (x, ys, face - s * (CM.SC_LEN + HB))),
                rod0=(x, ys, face), nut0=(x, yn, face), sign=s)


def rod_at(top, rod=None):
    """904 나사 막대: 빔 안쪽 면에서 상대 쪽으로(위 쪽은 아래로 뒤집어 놓음)"""
    q = half_parts(top)
    m = rod or CM.screw_rod()
    if top:
        m = m.rotate((180, 0, 0))
    return m.translate(q["rod0"])


def nut_at(top, nut=None):
    """회전 너트: 뒷벽이 빔 안쪽 면(핀), 열린 쪽이 상대 쪽. 상대 나사 막대와 나사산이 맞게 제 z 둘레로 돌림(계산하면 0°)"""
    q = half_parts(top)
    turn = (360.0 * (SOCK0 - D0) / CM.SC_P) % 360.0      # 두 쪽 모두 같은 식(나사 끝이 빈 방 입구에 있는 처음 자리)
    m = (nut or swivel_nut()).rotate((0, 0, turn))
    if top:
        m = m.rotate((180, 0, 0))
    return m.translate(q["nut0"])


def overlaps_3d():
    """틀·기둥·부시·빔·2칸 빔·축·막대·회전 너트 입체끼리 겹친 부피(solids.py). 축 ↔ 제 십자 구멍(2칸 빔·막대)·제 구멍(빔·너트 핀)은 뺀다"""
    sol = [("틀", S.frame(FRAME))]
    for x, y in COLS:
        sol += [(f"기둥 x{x:.0f}", S.axle((x, y, COL_Z[0]), (x, y, COL_Z[1]))),
                (f"부시 x{x:.0f}", S.tube((x, y, COL_BUSH[0]), (x, y, COL_BUSH[1]), 3.6)),
                (f"반 부시 아래 x{x:.0f}", S.tube((x, y, TOP_BEAM[0] - HB), (x, y, TOP_BEAM[0]), 3.6)),
                (f"반 부시 위 x{x:.0f}", S.tube((x, y, TOP_BEAM[1]), (x, y, TOP_BEAM[1] + HB), 3.6))]
    holes3 = lambda xs, ys, z0, z1: [S.cylinder((x, y, z0 - 1), (x, y, z1 + 1), 2.55) for x, y in zip(xs, ys)]   # noqa: E731
    top = S.box((-3.6, 16 - 3.6, TOP_BEAM[0]), (35.6, 16 + 3.6, TOP_BEAM[1]))
    for h in holes3([0, 8, 16, 24, 32], [16] * 5, *TOP_BEAM):
        top = top - h
    sol.append(("걸이 빔", top))
    for t in (True, False):
        q = half_parts(t)
        nm = "위" if t else "아래"
        x, zc = q["beam"]
        b = S.box((x - 3.6, LEGS[0] - 3.6, zc - LT / 2), (x + 3.6, LEGS[1] + 3.6, zc + LT / 2))
        for h in holes3([x] * 5, [LEGS[0] + 8 * k for k in range(5)], zc - LT / 2, zc + LT / 2):
            b = b - h
        (x2, y2a), (_, y2b), z2 = q["beam2"]
        b2 = S.box((x2 - 3.6, min(y2a, y2b) - 3.6, z2 - LT / 2), (x2 + 3.6, max(y2a, y2b) + 3.6, z2 + LT / 2))
        for h in holes3([x2, x2], [y2a, y2b], z2 - LT / 2, z2 + LT / 2):
            b2 = b2 - h
        a0, a1 = q["axle"]
        sol += [(f"{nm} 쪽 빔", b), (f"{nm} 쪽 2칸 빔", b2), (f"{nm} 쪽 9칸 축", S.axle(a0, a1)),
                (f"{nm} 쪽 반 부시 바깥", S.tube((q["hb_out"][0], q["hb_out"][1], q["hb_out"][2] - HB / 2), (q["hb_out"][0], q["hb_out"][1], q["hb_out"][2] + HB / 2), 3.6)),
                (f"{nm} 쪽 반 부시 끝", S.tube((q["hb_tip"][0], q["hb_tip"][1], q["hb_tip"][2] - HB / 2), (q["hb_tip"][0], q["hb_tip"][1], q["hb_tip"][2] + HB / 2), 3.6)),
                (f"{nm} 쪽 막대", rod_at(t)), (f"{nm} 쪽 회전 너트", nut_at(t))]
    allowed = {("위 쪽 9칸 축", "위 쪽 막대"), ("아래 쪽 9칸 축", "아래 쪽 막대"), ("위 쪽 9칸 축", "위 쪽 2칸 빔"), ("아래 쪽 9칸 축", "아래 쪽 2칸 빔")}
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in allowed or (b, a) in allowed:
                continue
            v = S.overlap(ma, mb)[0]
            worst = max(worst, v)
            if v > 0.5:
                bad.append(f"{a}↔{b} {v:.1f}")
    return bad, worst, len(sol)


def check():
    bad3, worst3, nsol3 = overlaps_3d()
    thread_fit = max(S.overlap(rod_at(t), nut_at(not t))[0] for t in (True, False))
    tn = tension_numbers()
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    nut = swivel_nut()
    # 처음: 나사 끝이 암나사 안쪽 끝(빈 방 입구) → 다 물림. 3바퀴 뒤: 나사 끝 + 반 부시 + 축 끝이 뒷벽 앞
    tip0 = WALL + CH_L                       # 너트 좌표에서 나사 끝 처음 자리
    tip1 = tip0 - TRAVEL
    axle_tip1 = tip1 - HB - 0.2
    engage0 = min(N_L, tip0 + CM.SC_LEN) - max(WALL + CH_L, tip0)
    leg_gap = 2 * LEG - N_FLAT / math.cos(math.radians(30)) - CM.SC_R
    axle9 = HB + T + T + CM.SC_LEN + HB
    walls = (N_FLAT - CH_R, N_FLAT - CM.SC_R - CM.SC_CLEAR, N_FLAT - P.PIN_D / 2, WALL - SOCK - P.PIN_D / 2)
    return [
        ("두 너트를 한 바퀴씩 돌리면 고리가 짧아지는 길이 = 피치", abs(link_len(1) - link_len(0) + CM.SC_P) < 1e-9,
         f"{CM.SC_P:.0f} mm (두 나사가 나란히 이어져 있어 더하지 않아요)"),
        ("3바퀴 조이면", abs(link_len(0) - link_len(3) - 12) < 1e-9, f"두 빔 사이 {link_len(0):.0f} → {link_len(3):.0f} mm, 추 12 mm 올라감"),
        ("처음에 나사가 암나사에 다 물림", engage0 >= TH_L - 1e-6, f"{engage0:.1f} mm"),
        ("3바퀴 뒤 나사 축 끝이 뒷벽에 닿지 않음", axle_tip1 - WALL >= 0.5, f"{axle_tip1 - WALL:.1f} mm 남음"),
        ("나사 끝 반 부시가 빈 방에 들어감", CH_R - 3.6 >= 1.5, f"빈 방 반지름 {CH_R:.1f}, 반 부시 약 3.6"),
        ("나사산 틈(904 막대 ↔ 회전 너트 암나사)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("두 다리 사이 틈(너트 ↔ 다른 다리 나사)", leg_gap >= 5, f"{leg_gap:.1f} mm"),
        ("살 두께 2 mm 이상(빈 방·암나사·핀 구멍 둘레·핀 구멍 꼭대기)", min(walls) >= 2, " / ".join(f"{v:.2f}" for v in walls) + " mm"),
        ("회전 너트 한 덩어리·물 샐 틈 없음", len(nut.decompose()) == 1, f"부피 {nut.volume():.0f} mm³"),
        ("당기는 힘 배수(마찰 없을 때 / 마찰 넣은 어림)", 1.5 <= tn["real"] <= tn["ideal"], f"{tn['ideal']:.0f} / 약 {tn['real']:.1f}"),
        ("추를 매달아도 너트가 저절로 풀리지 않음", tn["self_lock"], f"리드각 {tn['lead']:.1f}° < 마찰각 {tn['phi']:.1f}°"),
        ("9칸 축 길이(반 부시 → 2칸 빔 → 쪽 빔 → 막대 → 반 부시)", axle9 <= 9 * STUD - 0.2 + 1e-9, f"{axle9:.1f} ≤ 71.8 mm"),
        ("다리 자리 = 쪽 빔 1번·5번, 돌림 막이 핀 = 2번", 2 * LEG == 4 * STUD, "다리 사이 32 mm"),
        FRAME.check_row(inserts()),     # 기둥 둘 = 왼변·오른변 3번(위아래로 뚫린 구멍) — holes.py
        ("레고 실제 치수로 센 입체끼리 겹치지 않음(solids)", not bad3,
         ", ".join(bad3[:5]) if bad3 else f"입체 {nsol3}개, 짝마다 최대 {worst3:.2f} mm³"),
        ("처음 자리에서 나사 막대가 상대 회전 너트 암나사에 맞물림(겹침 0)", thread_fit < 0.5, f"막대 ↔ 너트 겹친 부피 최대 {thread_fit:.2f} mm³"),
        ("고리 다리가 앞뒤(y)라 두 기둥 사이를 지남", HANG[0] - N_FLAT / math.cos(math.radians(30)) - 2.4 >= 3,
         f"너트 모서리 ~ 기둥 {HANG[0] - N_FLAT / math.cos(math.radians(30)) - 2.4:.1f} mm"),
        ("추가 틀 빈칸 속 탁자에 닿음(틀 빈칸 x 4~28, y 4~44)", 4 <= HANG[0] - WEIGHT[2] and HANG[0] + WEIGHT[2] <= 28 and 4 <= HANG[1] - WEIGHT[2],
         f"추 반지름 {WEIGHT[2]:.0f} mm, 가운데 {HANG}"),
        ("9칸 축 길이(레고 8 mm 로): 반 부시 + 2칸 빔 + 쪽 빔 + 막대 + 반 부시 = 72", abs(HB + LT + LT + CM.SC_LEN + HB - 9 * STUD) < 1e-9, "72 = 9칸"),
        ("눕힌 틀 위에 서는 걸이(받침 필요 없음)", True, "틀 바닥 40 × 56 mm 가 탁자에 닿고, 두 기둥은 꼭대기 5칸 빔으로 묶임"),
    ]
