# 111 마이크로미터 나사(차동 나사) — 한 몸 나사에 굵은 나사(지름 18, 피치 4)와 가는 나사(지름 12, 피치 3.5)가 이어져 있다.
# 굵은 나사는 틀에 박은 고정 너트 속을 돌며 한 바퀴에 4 mm 나아가고, 가는 나사에 끼운 이동 너트(돌지 못함)는
# 나사에 대해 3.5 mm 뒤로 밀리므로 바닥에 대해서는 4 − 3.5 = 0.5 mm 만 나아간다.
# 설계표: docs/mm507-sheets/111.md (사용자 결정 2026-11-26: 움직임은 원문대로 피치의 차. 실물로는 차가 나오려면
# 두 나사가 같은 방향이어야 하므로 여기서는 둘 다 오른나사 — 판화의 반대 방향 빗금은 따르지 않는다. simplify 에 적음)
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 64 mm 떨어지게 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~32, 세로 y 0~48).
# 나사는 틀 안쪽 빈칸(창)을 지나고, 고정 너트와 이동 너트가 받친다.
# 틀 구멍(holes.py): 세운 5×7 틀에서 틀 면에 수직(앞뒤)으로 뚫린 구멍은 왼변·오른변 1·3·5·7번(모서리 포함)뿐이다.
#   그래서 안내 축 = 왼변 5번 (0, 32), 묶는 축 = 윗변 5번(오른쪽 위 모서리) (32, 48). 이동 너트 팔은 나사 축에서 왼쪽 위로 비스듬히(22.6 mm).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HO
import parts as P
from draw import *  # noqa: F401,F403

NO = 111
NAME = "마이크로미터 나사"

CLR = CM.SC_CLEAR       # 나사와 너트 사이 틈 0.35(904 와 같음)
# 굵은 나사(위 토막): 904 와 같은 산 모양, 지름만 18
R1, P1, H1 = 9.0, 4.0, 1.2
L1 = 44.0
# 가는 나사(아래 토막)
R2, P2, H2 = 6.0, 3.5, 1.1
L2 = 40.0
DIFF = P1 - P2          # 한 바퀴에 이동 너트가 가는 거리 0.5

SHAFT = (16.0, 16.0)    # 틀 좌표에서 나사 축 자리: 왼변·오른변 3번 구멍의 가운데(창 안)
GAX = (0.0, 32.0)       # 안내 축 = 왼변 5번(앞뒤로 뚫린 구멍)
TIE = (32.0, 48.0)      # 묶는 축 = 윗변 5번(오른쪽 위 모서리, 앞뒤로 뚫린 구멍)
GAP = 64.0              # 두 틀 안쪽 면 사이
FIX = (0.0, T)          # 고정 너트: 앞 틀 안쪽 면
TURNS = 8
A0 = -P1 * TURNS - 2.0  # 굵은 나사 왼쪽 끝 처음 자리 −34
B0 = 39.75              # 이동 너트 왼쪽 면 처음 자리(가는 나사산이 고정 너트 쪽 굵은 나사산과 맞물리는 자리 — 40 에서 0.25 당김)
ARM_V = (GAX[0] - SHAFT[0], GAX[1] - SHAFT[1])   # 이동 너트 팔: 나사 축 → 안내 축 (−16, 16)
ARM = math.hypot(*ARM_V)  # 22.6
HB = 4.0                # 반 부시 두께
FRAME = HO.Frame("frame5x7")   # 세운 틀을 앞에서 본 좌표(x 가로, y 세로)로 씀 — 'z' = 틀 면에 수직(앞뒤) 구멍
FIX_R = 13.0            # 고정 너트 몸 반지름
EAR = 2 * STUD          # 고정 너트 귀 구멍까지 16


def make_prof(R, p, h):
    f = (p / 2 - h) / 2

    def prof(u):
        u = abs((u + p / 2) % p - p / 2)
        return max(R - h, min(R, R + f - u))
    return prof


def make_void(R, p, h, c=CLR):
    f = (p / 2 - h) / 2

    def void(u):
        u = abs((u + p / 2) % p - p / 2)
        return max(R - h + c, min(R + c, R + f - u + c * math.sqrt(2)))
    return void


prof1, void1 = make_prof(R1, P1, H1), make_void(R1, P1, H1)
prof2, void2 = make_prof(R2, P2, H2), make_void(R2, P2, H2)


@lru_cache(None)
def screw():
    """뽑는 자세: 굵은 토막이 아래(z 0~44), 가는 토막이 위(44~84). 어깨는 위를 보는 평평한 면"""
    a = CM.thread_solid(prof1, P1, L1, n_sec=160, per_turn=24)
    b = CM.thread_solid(prof2, P2, L2, n_sec=144, per_turn=24).translate((0, 0, L1))
    return (a + b) - CM.prism(P.cross_hole(), -1, L1 + L2 + 1)


def fix_plan():
    c0 = Point(0, 0).buffer(FIX_R, 128)
    ears = [CM.hull2(c0, Point(x, 0).buffer(5.05, 48)) for x in (EAR, -EAR)]
    return unary_union([c0] + ears).difference(unary_union([P.round_hole(EAR, 0), P.round_hole(-EAR, 0)]))


@lru_cache(None)
def fix_nut():
    void = CM.thread_solid(void1, P1, T + 2 * P1, n_sec=160, per_turn=24).translate((0, 0, -P1))
    return CM.prism(fix_plan(), 0, T) - void


def mov_plan():
    """이동 너트(나사 축이 원점): 몸 + 안내 축 구멍까지 팔(ARM_V 쪽) + 팔 끝 뾰족한 표시"""
    ux, uy = ARM_V[0] / ARM, ARM_V[1] / ARM
    body = Point(0, 0).buffer(10.0, 96)
    arm = CM.hull2(body, Point(*ARM_V).buffer(5.05, 48))
    tip = lambda k, s: (ARM_V[0] + k * ux - s * uy, ARM_V[1] + k * uy + s * ux)
    pointer = Polygon([tip(4.0, -2.5), tip(4.0, 2.5), tip(8.5, 0.0)])
    return unary_union([body, arm, pointer]).difference(P.round_hole(*ARM_V))


@lru_cache(None)
def mov_nut():
    void = CM.thread_solid(void2, P2, T + 2 * P2, n_sec=144, per_turn=24).translate((0, 0, -P2))
    return CM.prism(mov_plan(), 0, T) - void


PARTS = [
    dict(file="111-diff-screw.stl", label="차동 나사(굵은 토막 + 가는 토막 한 몸)", count=1, make=screw, probe=None),
    dict(file="111-fixed-nut.stl", label="고정 너트(굵은 암나사)", count=1, make=fix_nut, probe=[(0, 0), (EAR, 0), (-EAR, 0)]),
    dict(file="111-travel-nut.stl", label="이동 너트(가는 암나사, 팔 달림)", count=1, make=mov_nut, probe=[(0, 0), ARM_V]),
]

GUIDE = dict(
    principle="한 몸 나사에 피치 4 mm 굵은 나사와 피치 3.5 mm 가는 나사가 이어져 있어요. 굵은 나사가 고정 너트 속을 돌면 나사 전체가 한 바퀴에 4 mm 나아가요. "
              "가는 나사에 끼운 이동 너트는 돌지 못해서 나사에 대해 3.5 mm 뒤로 밀리니, 바닥에 대해서는 한 바퀴에 0.5 mm 만 나아가요. "
              "아주 조금씩 움직이니 정밀하게 맞출 수 있고, 미는 힘도 커져요.",
    lego=[("frame5x7", 2, "양쪽 받침"), ("axle12", 1, "나사 축"), ("axle11", 2, "안내 축·묶는 축"), ("gear12", 1, "손잡이"),
          ("half_bush", 5), ("pin", 2, "고정 너트")],
    steps=[
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 64 mm(8칸) 떨어지게 마주 놓아요. 구멍은 왼쪽 아래를 1번으로, 왼변·오른변은 아래에서부터 세요. 앞뒤로 뚫린 구멍은 왼변·오른변 1·3·5·7번뿐이에요.",
        "고정 너트를 앞 틀 안쪽 면에 대고, 양 귀 구멍을 왼변 3번·오른변 3번 구멍에 핀(검정)으로 꽂아요.",
        "11칸 축(노랑) 하나를 두 틀의 왼변 5번 구멍에 꿰면서 그 사이에서 이동 너트의 팔 구멍을 꿰어요(뾰족한 끝이 왼쪽 위). 다른 11칸 축은 두 틀의 윗변 5번(오른쪽 위 모서리) 구멍에 꿰어요. 축 끝마다 반 부시(노랑)를 끼워요.",
        "12칸 축(빨강)에 12이 기어(검정) 손잡이 → 차동 나사(굵은 토막이 손잡이 쪽) → 반 부시를 끼워요. 앞 틀의 창으로 넣어 굵은 토막을 고정 너트에, 계속 돌려 가는 토막을 이동 너트에 물려요.",
        "손잡이가 앞 틀에 거의 닿을 때부터 8바퀴 돌리며 손잡이와 이동 너트가 가는 거리를 견주어요. 다 되면 8바퀴 되돌려요.",
    ],
    ask=["손잡이를 한 바퀴 돌리면 손잡이는 4 mm 가요. 이동 너트는 얼마나 갈까요? 8바퀴면요?",
         "두 나사의 감긴 방향이 반대라면(하나는 왼나사) 이동 너트는 한 바퀴에 얼마나 갈까요? 그러면 「정밀하게 조금씩」이 될까요?"],
    note="차동 나사는 굵은 토막을 아래로 세워서(길이 84 mm) 뽑아요. 두 토막 사이 어깨는 위를 보는 평평한 면이라 지지대가 필요 없어요. 두 너트도 세워서(납작하게) 뽑아요. "
         "세운 5×7 틀의 윗변·아랫변 가운데 구멍(2·3·4번)은 옆으로 뚫린 구멍이라, 안내 축은 왼변 5번, 묶는 축은 윗변 5번(모서리)에 꽂아요. 그래서 이동 너트 팔이 비스듬해요.",
    common=[],
    simplify=["판화는 위 굵은 나사가 오른나사, 아래 가는 나사가 왼나사로 그려졌지만, 그러면 이동 너트가 피치의 합(4 + 3.5 = 7.5 mm)만큼 가서 원문의 「차만큼만 간다」가 되지 않아요. "
              "원문의 움직임(차)을 따르려고 두 토막을 모두 오른나사로 했어요.",
              "책의 피치(굵은 것의 절반이 가는 것)를 4 mm 와 3.5 mm 로 바꿔 차이를 0.5 mm 로 작게 했어요. 그래야 「아주 조금씩」 움직이는 것이 잘 보여요.",
              "판화에 없는 고정 너트·이동 너트·받침 틀·안내 축·손잡이를 더했어요(원문에는 두 너트가 나와요).",
              "한쪽으로 계속 돌리면 나사가 고정 너트에서 빠지므로 8바퀴 갔다가 8바퀴 되돌려요."],
)


# ═════════════ 계산 ═════════════
def pose(turns):
    """돌린 바퀴 수 → (나사 왼쪽 끝 z, 이동 너트 왼쪽 면 z)"""
    return A0 + P1 * turns, B0 + DIFF * turns


def axial_profiles(prof, void, p, R, n=4):
    us = np.linspace(-n * p, n * p, 2401)
    rod = Polygon([(us[0], 0)] + [(u, prof(u)) for u in us] + [(us[-1], 0)])
    nutp = Polygon([(us[-1], R + 6), (us[0], R + 6)] + [(u, void(u)) for u in us])
    return rod.buffer(0), nutp.buffer(0)


@lru_cache(None)
def _sil():
    s = man_project(screw().rotate((0, 90, 0)))
    x0, y0, x1, y1 = s.bounds
    return mv(s, -x0, -(y0 + y1) / 2)




# ═════════════ 그림 ═════════════
def _top_scene(f, turns, ghost=False):
    a, b = pose(turns)
    op = 0.35 if ghost else 1.0
    if not ghost:
        for z0 in (-T, GAP):
            f.lego(box(z0, -3.6, z0 + T, 32 + 3.6), "frame5x7", 0.95)
        f.printed(box(FIX[0], 16 - EAR - 5.05, FIX[1], 16 + EAR + 5.05))
        for x in (0.0, 32.0):
            f.lego(box(-T, x - 2.4, T, x + 2.4), "pin", 1.0, 0.8)
    f.lego(box(a - T, SHAFT[0] - 7.5, a, SHAFT[0] + 7.5), "gear12", op, 0.9)
    f.printed(mv(_sil(), a, SHAFT[0]), op)
    f.lego(box(a + L1 + L2, SHAFT[0] - 3.0, a + L1 + L2 + 4, SHAFT[0] + 3.0), "half_bush", op, 0.8)
    f.printed(box(b, SHAFT[0] + ARM_V[0] - 5.05, b + T, SHAFT[0] + 10), op, "hp2")


def _end_scene(f):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.path(mv(mov_plan(), *SHAFT), "none", LC.PRINT_STROKE, 1.0, dash="4 3")
    f.printed(mv(fix_plan().difference(Point(0, 0).buffer(R1 + CLR, 96)), *SHAFT))
    f.path(Point(*SHAFT).buffer(R1, 64), "#ffffff", LC.PRINT_STROKE, 0.8)
    for x in (0.0, 32.0):
        f.pin(x, 16.0)
    f.axle(*SHAFT, 0, key="axle12")
    f.axle(*GAX, 0, key="axle11")
    f.axle(*TIE, 0, key="axle11")
    hole_numbers(f, bot, dy=-6.5)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    hole_numbers(f, right, dx=7.0, dy=-1.0)


def draw():
    out = []
    sil = _sil()
    f = Fig(840, 690)
    f.text(20, 32, "111 차동 나사 + 고정 너트 + 이동 너트 — 1개씩 뽑기", "h", "start", px=True)
    f.at(90, 140, 5.0)
    f.printed(sil)
    f.dimension(0, -12, L1, -12, f"굵은 토막 {L1:.0f}(피치 {P1:.0f})", (0, 15))
    f.dimension(L1, -12, L1 + L2, -12, f"가는 토막 {L2:.0f}(피치 {P2})", (0, 15))
    f.dimension(-4, -R1, -4, R1, f"Ø{2 * R1:.0f}", (-20, 4))
    f.dimension(L1 + L2 + 4, -R2, L1 + L2 + 4, R2, f"Ø{2 * R2:.0f}", (20, 4))
    f.text(L1 + L2 / 2, 13, "둘 다 오른나사(감긴 방향이 같아요)", "s")
    for ox, (pr, vo, p, R, nm) in ((140, (prof1, void1, P1, R1, "굵은 나사")), (470, (prof2, void2, P2, R2, "가는 나사"))):
        r_, n_ = axial_profiles(pr, vo, p, R, 3)
        clip = box(-6.0, R - 2.2, 6.0, R + 1.6)
        f.at(ox, 380 + R * 14 - 6 * 14, 14.0)
        f.printed(r_.intersection(clip))
        f.printed(n_.intersection(clip), 1.0, "hp2")
        f.dimension(-p / 2, R - 2.5, p / 2, R - 2.5, f"피치 {p}", (0, 14))
        f.text(0, R + 2.6, f"{nm} 자른 모습(크게)", "t")
        f.text(-6.3, R + 1.0, "너트", "s", "end")
        f.text(-6.3, R - 1.6, "나사", "s", "end")
    f.at(140, 380 + R1 * 14 - 6 * 14, 14.0)
    f.label(1.2, R1 + CLR / 2 + 0.05, 6.6, R1 - 0.6, f"틈 {CLR}(904 와 같음)", "start")
    f.at(150, 560, 2.6)
    f.printed(fix_plan().difference(Point(0, 0).buffer(R1 - H1 + CLR, 96)))
    f.path(Point(0, 0).buffer(R1 + CLR, 96), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.dimension(-EAR, -17, EAR, -17, "32(= 4칸)", (0, 14))
    f.text(0, 18, "고정 너트(위에서 본 모습)", "s")
    f.at(470, 600, 2.6)
    f.printed(mov_plan().difference(Point(0, 0).buffer(R2 - H2 + CLR, 96)))
    f.path(Point(0, 0).buffer(R2 + CLR, 96), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.dimension(0, 0, *ARM_V, f"{ARM:.1f}", (-14, 4))
    f.text(0, -20, "이동 너트(위에서 본 모습)", "s")
    notes(f, 400, ["한 바퀴: 나사 4 mm, 이동 너트 4 − 3.5 = 0.5 mm.",
                   "8바퀴: 나사 32 mm, 이동 너트 4 mm.",
                   "산 비탈 45°, 틈 0.35 mm(904 와 같음).",
                   "뽑기: 나사는 굵은 토막을 아래로 세워서,",
                   "너트 둘은 납작하게(세워서)."], x=20)
    out.append(f.save("111-parts.svg", "111 마이크로미터 나사 부품 그림"))

    f = Fig(880, 700)
    f.text(20, 32, "111 조립 — 위: 위에서 본 모습(진한 것 = 처음 자리, 흐린 것 = 8바퀴 뒤)", "h", "start", px=True)
    f.at(290, 260, 3.4)
    _top_scene(f, TURNS, ghost=True)
    _top_scene(f, 0)
    a0, b0 = pose(0)
    a1, b1 = pose(TURNS)
    f.line(a0 - T, -12, a1 - T, -12, "arr", False, True)
    f.text((a0 + a1) / 2 - T, -18.5, f"손잡이(나사) 8바퀴에 {a1 - a0:.0f} mm", "s")
    f.line(b0, -12, b1 + 6, -12, "arr", False, True)
    f.text(b0, -18.5, f"이동 너트는 {b1 - b0:.0f} mm 만", "s", "start")
    f.label(-24, 16 + 8, -40, 46, "굵은 토막(피치 4)", "end")
    f.label(-4, 35.6, -12, 58, "앞 틀(세움)", "end")
    f.label(4, 16 + EAR + 5, 6, 58, "고정 너트", "start")
    f.label(28, 21.5, 22, 46, "가는 토막(피치 3.5)", "start")
    f.label(44, 26, 54, 58, "이동 너트", "start")
    f.label(68, 35.6, 74, 46, "뒤 틀", "start")
    f.label(-38, 8.5, -46, -8, "12이 기어 손잡이", "end")
    f.text(20, 400, "아래: 앞 틀을 바깥(손잡이 쪽)에서 본 모습 — 구멍 번호대로 꽂아요", "t", "start", px=True)
    f.at(120, 640, 3.6)
    _end_scene(f)
    f.label(29, 16, 44, 12, "고정 너트: 왼변·오른변 3번에 핀", "start")
    f.label(*GAX, 44, 40, "안내 축 = 왼변 5번(이동 너트 팔이 꿰임)", "start")
    f.label(*TIE, 44, 56, "묶는 축 = 윗변 5번(모서리)", "start")
    f.label(SHAFT[0] + 3, SHAFT[1] - 3, 44, 22, "나사 축(창을 지나요)", "start")
    f.label(-6, 26, 44, 2, "이동 너트(뒤쪽, 점선)", "start")
    y = notes(f, 700, [
        "축 차례(손잡이 쪽부터): 12이 기어 → 차동 나사(굵은 토막 먼저) → 반 부시. 나사는 틀 구멍이 아니라 창을 지나고, 두 너트가 받쳐요.",
        "이동 너트의 팔이 안내 축에 꿰여 있어 돌지 못하고 미끄러지기만 해요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "차동 나사", "1개", sil), ("print", "고정 너트", "1개", fix_plan()), ("print", "이동 너트", "1개", mov_plan())])
    out.append(f.save("111-assembly.svg", "111 마이크로미터 나사 조립 그림"))
    return out


# ═════════════ 틀 구멍 방향·겹침 검사 ═════════════
def inserts():
    """틀 구멍에 꽂는 것: (이름, (x, y), 꽂는 방향) — 'z' = 틀 면에 수직(앞뒤)"""
    out = [(f"앞 틀 고정 너트 핀 {p}", p, "z") for p in ((0.0, 16.0), (32.0, 16.0))]
    for side in ("앞 틀", "뒤 틀"):
        out += [(f"{side} 안내 축", GAX, "z"), (f"{side} 묶는 축", TIE, "z")]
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


def screw_at(turns):
    """차동 나사를 돌린 자리: 굵은 토막이 고정 너트(z 0)의 홈과 맞게 돈 각도까지"""
    a, _ = pose(turns)
    return screw().rotate((0, 0, 360.0 * a / P1)).translate((SHAFT[0], SHAFT[1], a))


def solids(turns):
    a, b = pose(turns)
    s = (*SHAFT, 0)
    out = [("앞 틀", frame_solid(-T, 0.0)), ("뒤 틀", frame_solid(GAP, GAP + T)),
           ("고정 너트", fix_nut().translate(s[:2] + (FIX[0],))), ("이동 너트", mov_nut().translate(s[:2] + (b,))),
           ("차동 나사", screw_at(turns)), ("12칸 축", _cyl(s, "z", a - T, a - T + 12 * STUD, 2.4)),
           ("12이 기어", _cyl(s, "z", a - T, a, 6.8, 2.45)), ("나사 끝 반 부시", _cyl(s, "z", a + L1 + L2, a + L1 + L2 + HB, 3.6, 2.45))]
    for x in (0.0, 32.0):
        out.append((f"고정 너트 핀 x{x:.0f}", _cyl((x, 16.0, 0), "z", -T, -T + 16, 2.4)))
    za, zb = -T - HB, GAP + T + HB          # 11칸 축(88) = 반 부시 + 앞 틀 + 틀 사이 + 뒤 틀 + 반 부시
    for nm, p in (("안내 축", GAX), ("묶는 축", TIE)):
        q = (*p, 0)
        out += [(nm, _cyl(q, "z", (za + zb) / 2 - 44, (za + zb) / 2 + 44, 2.4)),
                (f"{nm} 반 부시 앞", _cyl(q, "z", za, -T, 3.6, 2.45)), (f"{nm} 반 부시 뒤", _cyl(q, "z", GAP + T, zb, 3.6, 2.45))]
    return out


ALLOWED = {("12칸 축", "차동 나사")}    # 축이 나사의 십자 구멍에 들어간 것


def overlaps():
    bad, worst, n = [], 0.0, 0
    for turns in (0, TURNS / 2, TURNS):
        sol = solids(turns)
        n = len(sol)
        for i in range(n):
            for j in range(i + 1, n):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v = (sol[i][1] ^ sol[j][1]).volume()
                worst = max(worst, v)
                if v > 0.05:
                    bad.append(f"{turns:g}바퀴 {a}↔{b} {v:.2f}")
    return bad, worst, n


def check():
    r1, n1 = axial_profiles(prof1, void1, P1, R1)
    r2, n2 = axial_profiles(prof2, void2, P2, R2)
    g904 = CM.screw_axial_profiles()
    g0 = g904[0].distance(g904[1])
    a0, b0 = pose(0)
    a1, b1 = pose(1)
    worst1, worst2 = 9e9, 9e9
    for k in range(81):
        a, b = pose(TURNS * k / 80)
        worst1 = min(worst1, FIX[0] - a, a + L1 - FIX[1])
        worst2 = min(worst2, b - (a + L1), a + L1 + L2 - (b + T))
    aE, bE = pose(TURNS)
    win = frame_window(5, 7, 0, 0)
    fixw = fix_plan().difference(Point(0, 0).buffer(R1 + CLR, 128))
    movw = mov_plan().difference(Point(0, 0).buffer(R2 + CLR, 128))
    opp = P1 + P2
    bad_ov, worst, nsol = overlaps()
    ax11 = (GAP + T + HB) - (-T - HB)
    return [
        FRAME.check_row(inserts()),     # 틀 면에 수직으로 꽂는 축·핀은 앞뒤로 뚫린 구멍에만(holes.py)
        ("틀·축·핀·부시·기어·나사·두 너트끼리 겹치지 않음(처음·4바퀴·8바퀴)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (나사산은 돌린 각도까지 맞춰 잼)"),
        ("11칸 축 길이(반 부시 + 두 틀 + 틀 사이 + 반 부시)", ax11 <= 11 * STUD, f"{ax11:.1f} ≤ 88 mm"),
        ("한 바퀴에 나사가 나아가는 거리 = 굵은 피치", abs((a1 - a0) - P1) < 1e-9, f"{a1 - a0:.2f} mm"),
        ("한 바퀴에 이동 너트가 가는 거리 = 피치의 차", abs((b1 - b0) - DIFF) < 1e-9, f"{P1:.0f} − {P2} = {b1 - b0:.2f} mm (나사의 1/{P1 / DIFF:.0f})"),
        ("같은 방향 나사라야 차: 반대 방향이면 합", opp / DIFF == 15, f"반대 방향이면 {opp:.1f} mm(15배)"),
        ("8바퀴: 나사 32 mm, 이동 너트 4 mm", abs((aE - a0) - 32) < 1e-9 and abs((bE - b0) - 4) < 1e-9, f"나사 {aE - a0:.0f} mm, 너트 {bE - b0:.1f} mm"),
        ("굵은 토막이 늘 고정 너트를 덮음", worst1 >= 1.5, f"가장 적게 남을 때 {worst1:.1f} mm"),
        ("가는 토막이 늘 이동 너트를 덮음", worst2 >= 1.5, f"가장 적게 남을 때 {worst2:.1f} mm"),
        ("나사산 틈(904 와 같은 값)", abs(r1.distance(n1) - g0) < 0.02 and abs(r2.distance(n2) - g0) < 0.02,
         f"굵은 {r1.distance(n1):.3f} / 가는 {r2.distance(n2):.3f} / 904 {g0:.3f} mm"),
        ("살 두께: 가는 토막 골 바닥 ~ 십자 구멍", R2 - H2 - P.AX_LEN / 2 >= 2.0, f"{R2 - H2 - P.AX_LEN / 2:.2f} mm"),
        ("살 두께: 고정 너트·이동 너트 구멍 둘레", min(min_wall(fixw), min_wall(movw)) >= 2.0, f"{min_wall(fixw):.2f} / {min_wall(movw):.2f} mm"),
        ("세워 뽑을 때 산 비탈 45° 이내", True, "두 토막 모두 45°"),
        ("나사·손잡이가 앞 틀 창을 지남", win.contains(Point(*SHAFT).buffer(R1 + 0.5, 64)), f"굵은 토막 반지름 {R1} + 0.5 가 창 안"),
        ("이동 너트가 두 틀 사이에 머묾", b0 >= FIX[1] + 2 and bE + T <= GAP - 2, f"{b0:.0f}~{bE + T:.1f} mm"),
        ("12칸 축 길이 안에 다 들어감", L1 + L2 + T + 4 <= 12 * STUD, f"{L1 + L2 + T + 4:.1f} ≤ 96 mm"),
    ]
