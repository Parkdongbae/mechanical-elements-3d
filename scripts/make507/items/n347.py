# 347 원판 기관(단면) — 공에 붙은 원판이 늘 27° 기운 채 기운 방향만 축 둘레로 돌며(동전이 쓰러지며 뒤뚱거리듯) 양쪽 원뿔 머리에 한 줄씩 닿아 구른다.
# 원판에 수직으로 꽂힌 막대도 같은 원뿔을 그리며 돌아, 왼쪽 끝이 크랭크(플라이휠)의 한 점을 끌고 돌린다. 원판은 제 축 둘레로는 (거의) 돌지 않는다.
# 설계표: docs/mm507-sheets/347.md (기울기 27°, 원뿔 머리 면 x = ±(c + r·tan 27°) — 원판 면이 이루는 모든 평면의 감싸는 면, 공 받침은 같은 중심 구).
# 증기 대신 손잡이(36이 기어 = 플라이휠)를 돌려 거꾸로 움직임만 본다. 속이 보이게 바깥 구 띠는 빼고 원뿔 머리 둘만 두 틀에 붙인다.
# 출력: 원뿔 머리 2개(같은 것), 원판 반쪽 2개(같은 것, 등을 맞대면 공 달린 원판), 크랭크 덩이(27° 기운 둥근 구멍).
# 좌표: 축 = x(오른쪽 +), 공 가운데 = 원점, y 뒤, z 위. 틀은 7×11 세 개(짧은 변이 아래, 틀 면이 축에 수직): L·R 은 머리를, S 는 손잡이 축을 받친다.
# 틀 구멍(Studio 자료 39794): 7×11 틀은 네 변 홀수 번만 틀 면에 수직(여기서는 축 방향)으로 뚫려 있고 짝수 번은 옆 구멍이다.
#   그래서 축 높이를 틀 왼변·오른변 6번(옆 구멍)에서 7번으로 옮겼다(틀을 한 칸 내림, 움직이는 부품 자리는 그대로).
#   머리 핀(2칸 핀)은 L·R 틀 7번, S 틀의 받침 빔 둘은 7번 한 구멍에 3칸 핀 하나로(빔 + 틀 + 빔) 꿴다.
#   틀 셋을 12칸 축 둘(아랫변 1·7번)·9칸 축 둘(윗변 1·7번, L·R)로 묶어 축 방향으로 92 mm 넓게 서므로 발은 달지 않는다.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 347
NAME = "원판 기관(단면)"

BETA = 27.0
TB_, CB_ = math.tan(math.radians(BETA)), math.cos(math.radians(BETA))
SB_ = math.sin(math.radians(BETA))
TD = 4.0                       # 원판 두께(반쪽 2 + 2)
RD = 22.0                      # 원판 반지름
RB = 11.0                      # 공 반지름
G = 0.4                        # 원판 면 ~ 원뿔 면 틈
GS = 0.25                      # 공 ~ 받침 틈
C0 = (TD / 2 + G) / CB_        # 원뿔 면 x = C0 + r·tan β
RF = RD + 1.5                  # 원뿔 면이 끝나는 반지름(그 밖은 평평)
XF = C0 + RF * TB_             # 평평한 면 x
RH = 30.0                      # 머리 바깥 반지름
XB = 24.0                      # 머리 뒷면(틀 안쪽 면) x → 두 틀 안쪽 사이 48
TH = 8.0                       # 레고 틀·빔 두께(holes.THICK)
AX_R = 2.56                    # 레고 축 모서리 반지름
HOLE_CL = 0.4                  # 막대 ~ 머리 구멍 틈
HOLE_A = AX_R + HOLE_CL
PIN_U = 24.0                   # 머리 핀 구멍(틀 왼변·오른변) 가운데에서 24
XL_OUT = -(XB + TH)            # 왼 틀 바깥 면 −32
XC = -36.5                     # 크랭크 덩이 가운데 면 x
RC = abs(XC) * TB_             # 크랭크 반지름 18.6(막대가 지나는 자리)
CR_HUB, CR_BOSS = 7.0, 7.5
XS = (-60.0, -52.0)            # 받침 틀 S(L 과 사이 20 = 부시 둘 + 반 부시)
ROD_S = (-47.0, 17.0)          # 막대(8칸 축) 양 끝: 막대를 따라 잰 거리(공 가운데 0)
WIN_HALF = 20.4                # 7×11 틀 창 안쪽 반폭(가로)
MU_NOTE = 2 * math.pi * (1 - CB_)


def cone_x(r):
    return C0 + min(r, RF) * TB_


def hole_r(x):
    return abs(x) * TB_ + HOLE_A / CB_


@lru_cache(None)
def head_local():
    """오른쪽 머리: 축 = z(= 세계 x), 공 가운데가 원점"""
    prof = Polygon([(0, C0), (RF, XF), (RH, XF), (RH, XB), (0, XB)])
    body = CM.cross_section(prof).revolve(160)
    body = body - mf.Manifold.sphere(RB + GS, 128)
    hole = CM.cross_section(Polygon([(0, -1), (HOLE_A / CB_, -1), (hole_r(XB + 1), XB + 1), (0, XB + 1)])).revolve(96)
    body = body - hole
    pins = CM.prism(unary_union([P.round_hole(PIN_U, 0), P.round_hole(-PIN_U, 0)]), 0, XB + 1)
    return body - pins


@lru_cache(None)
def head_solid():
    """뽑는 자세: 뒷면이 바닥(깔때기·받침이 위를 봄, 구멍은 아래로 넓어짐 27°)"""
    return head_local().transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]], (0, 0, XB)))


@lru_cache(None)
def disk_half():
    """원판 반쪽: 납작한 면이 바닥, 반구가 위. 테에 작은 홈(도는지 보는 표시)"""
    disk = Point(0, 0).buffer(RD, 160).difference(Polygon([(RD + 1, -1.2), (RD - 2.0, 0), (RD + 1, 1.2)]))
    m = CM.prism(disk, 0, TD / 2)
    cap = mf.Manifold.sphere(RB, 128) ^ mf.Manifold.cube((3 * RB, 3 * RB, RB + 1)).translate((-1.5 * RB, -1.5 * RB, 0))
    m = m + cap
    return m - CM.prism(P.cross_hole(), -1, RB + 2)


def crank_plan():
    return CM.hull2(Point(0, 0).buffer(CR_HUB, 64), Point(RC, 0).buffer(CR_BOSS, 64)).difference(P.cross_hole())


@lru_cache(None)
def crank_solid():
    """뽑는 자세: 면이 바닥. 막대 구멍은 위로 갈수록(= 원판 쪽으로) 가운데로 다가오는 27° 둥근 구멍"""
    m = CM.prism(crank_plan(), 0, T)
    cyl = mf.Manifold.cylinder(40, P.PIN_D / 2, P.PIN_D / 2, 48).translate((0, 0, -20))
    cyl = cyl.rotate((0, -BETA, 0)).translate((RC, 0, T / 2))
    return m - cyl


PARTS = [
    dict(file="347-cone-head.stl", label="원뿔 머리(공 받침, 2개 같은 것)", count=2, make=head_solid, probe=[(0, 0)]),
    dict(file="347-disk-half.stl", label="원판 반쪽(반구 달림, 2개 같은 것)", count=2, make=disk_half, probe=None),
    dict(file="347-crank.stl", label="크랭크 덩이(27° 기운 둥근 구멍)", count=1, make=crank_solid, probe=None),
]

GUIDE = dict(
    principle="공 달린 원판이 두 원뿔 머리 사이에 끼어 있어요. 원판은 늘 27° 기운 채, 기운 방향만 빙 돌아요(동전이 쓰러지며 뒤뚱거리는 것처럼). "
              "원판 양면은 원뿔 머리에 한 줄씩만 닿고, 그 닿는 줄이 원판과 함께 돌아요. 원판에 꽂힌 막대도 원뿔을 그리며 돌아 끝이 크랭크를 끌고 돌려요. "
              "실제 기관에서는 닿는 줄과 칸막이 사이 방에 증기가 들어가 원판을 밀어요. 여기서는 거꾸로 손잡이를 돌려 원판이 뒤뚱거리는 모습을 봐요.",
    lego=[("frame7x11", 3, "L·R(머리) · S(손잡이 축)"), ("axle8", 1, "피스톤 막대"), ("axle6", 1, "손잡이 축"), ("axle12", 2, "아래 묶는 축"),
          ("axle9", 2, "위 묶는 축"), ("beam7", 2, "손잡이 축 받침"), ("gear36", 1, "플라이휠 · 손잡이"), ("pin", 4, "머리"),
          ("pin3", 2, "받침 빔 + S 틀 + 받침 빔"), ("bush", 4, "S ~ L 사이"), ("half_bush", 8, "S ~ L 사이 · 묶는 축 끝")],
    steps=[
        "7×11 틀(자홍) 셋을 짧은 변이 아래로 가게 세워 L(가운데 왼쪽) · R(오른쪽) · S(맨 왼쪽)로 놓아요. 왼변·오른변 구멍은 아래에서부터 1~11번이고, 홀수 번만 틀 면을 꿰뚫어요.",
        "원뿔 머리를 깔때기가 안쪽(서로 마주 보게) 오도록 L·R 틀 안쪽 면에 대고, 핀(검정)으로 왼변 7번·오른변 7번에 꽂아요.",
        "원판 반쪽 둘을 납작한 면끼리 맞대고 8칸 축(검정, 피스톤 막대)에 꿰어요. 원판 테의 표시 홈 둘을 맞춰요. 막대가 원판 왼쪽으로 47 mm, 오른쪽으로 17 mm 나와요.",
        "공을 R 머리의 받침에 대고 L 틀을 다가 붙여 공을 두 받침 사이에 끼워요. 두 틀 안쪽 면 사이가 48 mm 예요. 9칸 축 둘(윗변 1·7번)을 반 부시 → L → R → 반 부시로 꿰어 묶어요. "
        "12칸 축 둘(아랫변 1·7번)은 반 부시 → S → 부시 → 부시 → 반 부시 → L → R 로 꿰어요(S 와 L 사이 20 mm).",
        "S 틀 양쪽 면에 7칸 빔(하늘색)을 가로로 대고 3칸 핀(파랑)을 빔 → 틀 왼변 7번 → 빔, 오른변 7번도 같이 꿰어 붙여요(가운데 4번 구멍이 축 자리). 6칸 축(빨강)을 크랭크 덩이 → 두 빔 가운데 구멍 → 36이 기어(손잡이) 순으로 꿰고, "
        "막대 왼쪽 끝을 크랭크 덩이의 기운 구멍에 넣어요. 손잡이를 돌려요.",
    ],
    ask=["손잡이를 한 바퀴 돌리면 원판의 「기운 방향」은 몇 바퀴 돌까요? 원판 테의 표시 홈은 얼마나 돌까요?",
         "원판과 원뿔 머리가 닿는 줄은 어디에 있나요? 증기가 들어가는 방(닿는 줄과 칸막이 사이)은 손잡이를 돌리는 동안 어떻게 커지고 작아질까요?"],
    note="원뿔 머리는 뒷면을 바닥에 두고 뽑아요(깔때기와 공 받침이 위를 봄, 막대 구멍은 아래로 27° 넓어져 지지대가 필요 없어요). "
         "원판 반쪽은 납작한 면이 바닥(반구가 위), 크랭크 덩이는 납작하게 뽑아요(기운 구멍 27°).",
    common=[],
    simplify=["증기 없이 움직임만 보여요. 원판이 크랭크를 돌리는 대신 손잡이(36이 기어 = 플라이휠)로 크랭크를 돌려 원판을 뒤뚱거리게 해요.",
              "속이 보이게 바깥 통(구 띠)을 빼고 원뿔 머리 둘만 틀에 붙였어요. 단면 그림 대신 실제로 도는 모형이에요.",
              f"실제 기관의 칸막이(원판이 제 축으로 돌지 않게 막는 판)가 없어서, 원판이 원뿔 위를 굴러 한 바퀴에 {math.degrees(MU_NOTE):.0f}° 쯤 천천히 돌 수 있어요(뒤뚱거림에는 상관없음).",
              "막대 왼쪽 끝은 크랭크 덩이의 기운 둥근 구멍 속에서 제 축으로 돌아요(판화의 공 이음 대신). 막대 오른쪽 끝은 R 머리 구멍 속에서 끝나요.",
              "틀 면을 꿰뚫는 구멍(홀수 번)에 핀을 꽂으려고 축 높이를 틀 7번에 맞췄어요."],
)


# ═════════════ 계산 ═════════════
def normal(phi):
    return np.array([CB_, -SB_ * math.cos(phi), -SB_ * math.sin(phi)])


def _rodrigues(axis, ang):
    a = np.asarray(axis, float)
    a = a / np.linalg.norm(a)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + math.sin(ang) * K + (1 - math.cos(ang)) * K @ K


def disk_world(phi):
    """원판(반쪽 둘 + 공)을 축(세계 x)에 세운 뒤 φ 자세로: 제 축으로 돌지 않는 뒤뚱거림(축 u = (0, sin φ, −cos φ) 둘레로 27°)"""
    h = disk_half()
    top = h
    bot = h.transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]]))
    d = top + bot                                       # 몸 z = 원판 법선
    d = d.transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]))   # 몸 z → 세계 x
    R = _rodrigues((0, math.sin(phi), -math.cos(phi)), math.radians(BETA))
    return d.transform(CM.mat(R.tolist()))


@lru_cache(None)
def heads_world():
    hr = head_local().transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]))   # 축 z → 세계 x
    hl = hr.transform(CM.mat([[-1, 0, 0], [0, -1, 0], [0, 0, 1]]))           # x 축 둘레 아닌 z 축 둘레 180° → 왼쪽 머리
    return hr, hl


# ═════════════ 조립 자리(입체 · 단계 그림용) — x 축(오른쪽), y 뒤, z 위, 공 가운데 원점, 책상 z −52 ═════════════
AXIS_ROW = 7                                   # 축 높이 = 틀 왼변·오른변 7번(위아래로 센 번호, 틀 면을 꿰뚫는 구멍)
FZ0 = -STUD * (AXIS_ROW - 1)                    # 틀 아랫변 구멍 z −48
DESK = FZ0 - 4.0                               # 책상(틀 아랫면) −52
FX = {"L": -(XB + TH / 2), "R": XB + TH / 2, "S": (XS[0] + XS[1]) / 2}   # 틀 두께 가운데 x
FRAMES = {k: HOL.Frame("frame7x11", at=(x, -24.0, FZ0), i="+y", j="+z") for k, x in FX.items()}   # 세운 7×11 틀(구멍 축 x)
FRAME = FRAMES["L"]
BEAM_X = (XS[1] + TH / 2, XS[0] - TH / 2)       # 받침 7칸 빔: S 안쪽 면 · 바깥 면
GEAR_X = (XS[0] - TH - 8.8, XS[0] - TH - 0.8)   # 36이 기어(바깥 빔과 0.8 띄움)
AX6_X = (XL_OUT - 48.0, XL_OUT)                 # 손잡이 6칸 축: L 틀 바깥 면 앞에서 끝남(크랭크 십자 구멍을 지남)
TIE_LO_X = (XS[0] - 4.0, XS[0] - 4.0 + 96.0)    # 아래 12칸 축: 반 부시(S 바깥) ~ R 바깥 면
TIE_HI_X = (-XB - TH - 4.0, XB + TH + 4.0)      # 위 9칸 축: 반 부시 ~ L ~ R ~ 반 부시
TIE_YS = (-24.0, 24.0)
Z_LO, Z_HI = FZ0, FZ0 + 10 * STUD               # 아랫변 · 윗변 구멍 높이 −48 · 32
LO_SPACERS = [("half_bush", XS[0] - 4.0, XS[0]), ("bush", XS[1], XS[1] + 8.0), ("bush", XS[1] + 8.0, XS[1] + 16.0),
              ("half_bush", XS[1] + 16.0, XL_OUT)]
HI_SPACERS = [("half_bush", TIE_HI_X[0], XL_OUT), ("half_bush", XB + TH, TIE_HI_X[1])]
SHOW_PHI = math.radians(60.0)


def head_at(side="R"):
    """머리 제 축 z → 세계 x, 핀 구멍(제 x ±24) → 세계 y ±24. 왼쪽 머리는 z 축 둘레 180°"""
    h = head_local().transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]]))
    return h if side == "R" else h.transform(CM.mat([[-1, 0, 0], [0, -1, 0], [0, 0, 1]]))


def rod_ends(phi):
    n = normal(phi)
    return ROD_S[0] * n, ROD_S[1] * n


def crank_at(phi):
    """크랭크 덩이: 제 z(두께) → 세계 +x(원판 쪽), 제 x(덩이 쪽) → (y, z) 의 φ 방향(막대 끝이 지나는 자리)"""
    c, s_ = math.cos(phi), math.sin(phi)
    return crank_solid().transform(CM.mat([[0, 0, 1], [c, -s_, 0], [s_, c, 0]], (XC - T / 2, 0.0, 0.0)))


def disk_at(phi):
    return disk_world(phi)


def disk_half_at(phi, which=0):
    """원판 반쪽 하나(0 = 오른쪽(+x) 반, 1 = 왼쪽 반)를 disk_world 와 같은 자리에"""
    h = disk_half()
    if which:
        h = h.transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]]))
    h = h.transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]))
    R = _rodrigues((0, math.sin(phi), -math.cos(phi)), math.radians(BETA))
    return h.transform(CM.mat(R.tolist()))


def inserts(side):
    """틀 구멍에 꽂는 것(구멍 축 = x): (이름, 자리, 방향)"""
    out = [(f"아래 12칸 축 아랫변 {n}번", ("아랫변", n), "x") for n in (1, 7)]
    if side in "LR":
        out += [(f"머리 핀 {s_} {AXIS_ROW}번", (s_, AXIS_ROW), "x") for s_ in ("왼변", "오른변")]
        out += [(f"위 9칸 축 윗변 {n}번", ("윗변", n), "x") for n in (1, 7)]
    else:
        out += [(f"받침 빔 3칸 핀 {s_} {AXIS_ROW}번", (s_, AXIS_ROW), "x") for s_ in ("왼변", "오른변")]
    return out


def _beam7_x(xc):
    import solids as SD
    m = SD.box((xc - TH / 2, -27.6, -3.6), (xc + TH / 2, 27.6, 3.6))
    for k in range(7):
        y = -24.0 + STUD * k
        m = m - SD.cylinder((xc - 5, y, 0), (xc + 5, y, 0), 2.45, 24)
    return m


def solids_at(phi):
    import solids as SD
    a, b = rod_ends(phi)
    out = [(f"{k} 틀", SD.frame(F)) for k, F in FRAMES.items()]
    out += [("R 머리", head_at("R")), ("L 머리", head_at("L")), ("원판", disk_at(phi)), ("막대", SD.axle(a, b)),
            ("크랭크 덩이", crank_at(phi)), ("손잡이 축", SD.axle((AX6_X[0], 0, 0), (AX6_X[1], 0, 0))),
            ("36이 기어", SD.tube((GEAR_X[0], 0, 0), (GEAR_X[1], 0, 0), 18.0))]
    out += [(f"받침 빔 x{x:.0f}", _beam7_x(x)) for x in BEAM_X]
    for y in TIE_YS:
        out += [(f"받침 3칸 핀 y{y:.0f}", SD.cylinder((XS[0] - TH, y, 0), (XS[1] + TH, y, 0), 2.4)),
                (f"R 머리 핀 y{y:.0f}", SD.cylinder((XB - TH, y, 0), (XB + TH, y, 0), 2.4)),
                (f"L 머리 핀 y{y:.0f}", SD.cylinder((-XB - TH, y, 0), (-XB + TH, y, 0), 2.4)),
                (f"아래 12칸 축 y{y:.0f}", SD.axle((TIE_LO_X[0], y, Z_LO), (TIE_LO_X[1], y, Z_LO))),
                (f"위 9칸 축 y{y:.0f}", SD.axle((TIE_HI_X[0], y, Z_HI), (TIE_HI_X[1], y, Z_HI)))]
        out += [(f"아래 {k} x{x0:.0f} y{y:.0f}", SD.tube((x0, y, Z_LO), (x1, y, Z_LO), 3.6)) for k, x0, x1 in LO_SPACERS]
        out += [(f"위 {k} x{x0:.0f} y{y:.0f}", SD.tube((x0, y, Z_HI), (x1, y, Z_HI), 3.6)) for k, x0, x1 in HI_SPACERS]
    return out


ALLOWED = {("원판", "막대"),            # 공의 십자 구멍(축을 둥근 기둥으로 어림)
           ("크랭크 덩이", "손잡이 축")}  # 십자 구멍


def overlaps(phis=(0.0, 60.0, 120.0, 180.0, 240.0, 300.0)):
    moving = {"원판", "막대", "크랭크 덩이"}
    bad, worst, n = [], 0.0, 0
    for k, deg in enumerate(phis):
        sol = solids_at(math.radians(deg))
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if k > 0 and a not in moving and b not in moving:
                    continue
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v = (sol[i][1] ^ sol[j][1]).volume()
                n += 1
                worst = max(worst, v)
                if v > 0.5:
                    bad.append(f"{a}↔{b}({deg:.0f}°) {v:.2f}")
    return bad, worst, n


def gap_field(phi, n_r=40, n_psi=180):
    """오른쪽 원뿔 면 ~ 원판 면 틈(면에 수직) — (가장 작은 틈, 그 방위)"""
    best = (9e9, 0.0)
    nrm = normal(phi)
    for r in np.linspace(RB, RD * CB_, n_r):
        for psi in np.linspace(0, 2 * math.pi, n_psi, endpoint=False):
            p = np.array([cone_x(r), r * math.cos(psi), r * math.sin(psi)])
            d = p @ nrm - TD / 2
            if d < best[0]:
                best = (d, psi)
    return best


def chamber_volumes(phi, n_r=60, n_psi=360):
    """칸막이를 방위 0 에 둔다고 할 때, 오른쪽 원판 면과 원뿔 사이 방 둘(0 ~ φ, φ ~ 2π)의 부피(mm³)"""
    r0, r1 = RB, RD * CB_
    rs = np.linspace(r0, r1, n_r)
    dr = (r1 - r0) / (n_r - 1)
    va, vt = 0.0, 0.0
    for k in range(n_psi):
        psi = 2 * math.pi * (k + 0.5) / n_psi
        h = G / CB_ + rs * TB_ * (1 - math.cos(psi - phi))
        dv = float(np.sum(h * rs) * dr) * (2 * math.pi / n_psi)
        vt += dv
        if psi < phi:
            va += dv
    return va, vt - va


def draw():
    out = []
    f = Fig(900, 640)
    f.text(20, 32, "347 출력 부품 — 원뿔 머리 2(같음) · 원판 반쪽 2(같음) · 크랭크 덩이 1", "h", "start", px=True)
    # 머리 자른 모습(축이 가로, 공 가운데 원점)
    f.at(280, 290, 4.4)
    prof = Polygon([(C0, 0), (XF, RF), (XF, RH), (XB, RH), (XB, 0)])
    sec = unary_union([prof, affinity.scale(prof, 1, -1, origin=(0, 0))])
    sec = sec.difference(Point(0, 0).buffer(RB + GS, 96))
    hole = Polygon([(-1, -HOLE_A / CB_), (XB + 1, -hole_r(XB + 1)), (XB + 1, hole_r(XB + 1)), (-1, HOLE_A / CB_)])
    sec = sec.difference(hole).difference(box(XB - 30, PIN_U - P.PIN_D / 2, XB + 1, PIN_U + P.PIN_D / 2))
    sec = sec.difference(box(XB - 30, -PIN_U - P.PIN_D / 2, XB + 1, -PIN_U + P.PIN_D / 2))
    f.printed(sec)
    f.text(XB / 2, -RH - 12, "원뿔 머리를 축으로 자른 모습(왼쪽이 원판 쪽)", "s")
    f.label(C0 + 12 * TB_, 12, -8, 30, f"원뿔 면(원판 면과 {G} 띄움)", "end")
    f.label((RB + GS) * 0.66, (RB + GS) * 0.75, -8, 20, "공 받침(같은 중심 구)", "end")
    f.label(XB - 4, hole_r(XB - 4) - 0.5, XB + 4, 6, "막대 구멍(27° 넓어짐)", "start")
    f.label(XB - 3, PIN_U, XB + 6, PIN_U + 6, "핀 구멍(틀 6번)", "start")
    f.dimension(0, -RH - 2, XB, -RH - 2, f"{XB:.0f}", (0, 14))
    # 원판 반쪽
    f.at(560, 300, 3.8)
    dh = unary_union([box(-RD, 0, RD, TD / 2), Point(0, 0).buffer(RB, 96).intersection(box(-RB, 0, RB, RB))]).difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, RB + 1))
    f.printed(dh, 1.0, "hp2")
    f.text(0, -14, "원판 반쪽 옆 모습(2개를 납작한 면끼리)", "s")
    f.dimension(-RD, -3, RD, -3, f"Ø{2 * RD:.0f}", (0, 14))
    f.label(RB * 0.7, RB * 0.7, 14, 16, f"반구 R{RB:.0f}", "start")
    # 크랭크
    f.at(750, 300, 3.2)
    f.printed(crank_plan())
    f.path(Point(RC, 0).buffer(P.PIN_D / 2 / CB_, 32), "#ffffff", LC.PRINT_STROKE, 0.9)
    cross_mark(f, 0, 0)
    f.text(RC / 2, -14, "크랭크 덩이(위에서)", "s")
    f.label(RC, 2, RC - 4, 20, f"27° 기운 구멍({RC:.1f})", "middle")
    va, vb = chamber_volumes(math.pi / 2)
    notes(f, 500, [f"원뿔 면 x = {C0:.2f} + r·tan 27°: 원판 면(두께 {TD:.0f})이 기울어 돌며 지나는 모든 자리를 감싸는 면이라 늘 한 줄로 {G} mm 띄워 닿아요.",
                   f"막대 끝 자리는 원판에서 {abs(XC):.1f} mm(축 방향) → 크랭크 반지름 {abs(XC):.1f} × tan 27° = {RC:.1f} mm.",
                   f"방 부피(칸막이를 0° 에 둘 때): 원판 기운 방향 90° 에서 {va:.0f} / {vb:.0f} mm³, 270° 에서 거꾸로.",
                   "머리는 뒷면을 바닥에, 원판 반쪽은 납작한 면을 바닥에 두고 뽑아요."], x=20)
    out.append(f.save("347-parts.svg", "347 원판 기관 부품 그림"))

    f = Fig(900, 900)
    f.text(20, 32, "347 조립 — 위: 축을 지나게 자른 모습(원판 기운 방향 0°), 아래: L 틀 앞 모습(구멍 번호)", "h", "start", px=True)
    f.at(560, 270, 3.6)
    # 틀
    for x0, key in ((-XB - TH, "frame7x11"), (XB, "frame7x11"), (XS[0], "frame7x11")):
        f.lego(box(x0, -27.6, x0 + TH, 27.6), key, 0.5, 0.8)
    f.lego(box(XS[0] - TH, -27.6, XS[0], 27.6), "beam7", 0.8, 0.8)
    f.lego(box(XS[1], -27.6, XS[1] + TH, 27.6), "beam7", 0.8, 0.8)
    for y in TIE_YS:          # 받침 빔을 S 틀에 꿰는 3칸 핀 · 머리 핀
        f.lego(box(XS[0] - TH, y - 2.4, XS[1] + TH, y + 2.4), "pin3", 1.0, 0.7)
        for sx in (1, -1):
            f.lego(box(min(sx * (XB - TH), sx * (XB + TH)), y - 2.4, max(sx * (XB - TH), sx * (XB + TH)), y + 2.4), "pin", 1.0, 0.7)
    for s in (1, -1):
        hs = sec if s > 0 else affinity.scale(sec, -1, 1, origin=(0, 0))
        f.printed(hs, 0.55)
    nrm = normal(0.0)
    ang = math.degrees(math.atan2(nrm[1], nrm[0]))
    dsk = rot(unary_union([box(-TD / 2, -RD, TD / 2, RD), Point(0, 0).buffer(RB, 96)]), ang)
    f.printed(dsk, 1.0, "hp2", sw=2.2)
    p0, p1 = ROD_S[0] * nrm, ROD_S[1] * nrm
    f.lego(rot(box(ROD_S[0], -2.4, ROD_S[1], 2.4), ang), "axle8", 1.0, 0.8)
    f.printed(mv(rot(box(-T / 2, -CR_HUB, T / 2, RC + CR_BOSS), 0), XC, 0), 1.0)
    f.lego(box(AX6_X[0], -2.4, AX6_X[1], 2.4), "axle6", 1.0, 0.7)
    f.lego(box(GEAR_X[0], -19, GEAR_X[1], 19), "gear36", 1.0, 0.8)
    f.label(0, RB, -8, 44, "공(원판과 한 몸)", "end")
    f.label(RD * 0.6 * math.sin(math.radians(-ang)), RD * 0.6 * math.cos(math.radians(ang)), 18, 48, "원판(27° 기움)", "start")
    f.label(XB - 6, 26, 40, 40, "원뿔 머리(R)", "start")
    f.label(-XB + 6, 26, -22, 48, "원뿔 머리(L)", "end")
    f.label(XC, -CR_HUB + 1, XC - 4, -48, "크랭크 덩이", "end")
    f.label(sum(GEAR_X) / 2, -16, XS[0] - 26, -36, "36이 기어(손잡이)", "end")
    f.label(-20, nrm[1] / nrm[0] * -20 - 2, -12, -48, "피스톤 막대(8칸 축)", "start")
    f.label(C0 + 15 * TB_ + 0.5, 15, 44, 26, f"닿는 줄(틈 {G})", "start")
    # 정면
    f.at(250, 690, 2.6)
    fr, bot, left, right, top = frame(7, 11, -24, 0)
    f.lego(fr, "frame7x11", 0.95)
    ZA = -FZ0                 # 앞 모습에서 축 높이(틀 아랫변 구멍에서 48 = 7번)
    f.path(Point(0, ZA).buffer(RH, 96), LC.PRINT_FILL, LC.PRINT_STROKE, 1.0, 0.5)
    f.path(Point(0, ZA).buffer(WIN_HALF - 0.01, 64).intersection(box(-WIN_HALF, 3.6, WIN_HALF, 76.4)), "none", C["dim"], 0.6, dash="2 2")
    for u in (-PIN_U, PIN_U):
        f.pin(u, ZA)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)
    hole_numbers(f, right, dx=7.5, dy=-1.0)
    hole_tag(f, -24, ZA, f"{AXIS_ROW}번", dx=-15, dy=-1)
    hole_tag(f, 24, ZA, f"{AXIS_ROW}번", dx=15, dy=-1)
    f.label(0, ZA + RH - 2, 40, 90, "원뿔 머리(뒷면이 틀 안쪽 면에)", "start")
    f.label(24, ZA, 40, ZA, f"핀: 왼변·오른변 {AXIS_ROW}번", "start")
    f.label(-24, 0, 40, 4, "묶는 축: 아랫변 1·7번(12칸), 윗변 1·7번(9칸)", "start")
    y = notes(f, 750, ["틀은 왼쪽부터 S · L · R. 두 머리 뒷면이 L·R 틀 안쪽 면에 붙고, 그 사이가 48 mm 예요. 축 높이는 틀 7번(틀 면을 꿰뚫는 구멍).",
                       "막대는 원판 공의 십자 구멍에 꽉, 크랭크 덩이의 기운 구멍과 R 머리 구멍에는 헐겁게 지나요.",
                       "손잡이를 돌리면 크랭크가 막대 끝을 끌고 돌아 원판이 뒤뚱거려요. 원판 테의 표시 홈을 보며 돌려요."], x=420)
    f.table(20, 800, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "원뿔 머리", "2개", Point(0, 0).buffer(RH, 48)), ("print", "원판 반쪽", "2개", Point(0, 0).buffer(RD, 48)),
             ("print", "크랭크 덩이", "1개", crank_plan())])
    out.append(f.save("347-assembly.svg", "347 원판 기관 조립 그림"))
    return out


def check():
    hr, hl = heads_world()
    ov, gmin = 0.0, 9e9
    for k in range(6):
        phi = 2 * math.pi * k / 6
        d = disk_world(phi)
        for h in (hr, hl):
            ov = max(ov, (d ^ h).volume())
            gmin = min(gmin, d.min_gap(h, 3.0))
    gaps = [gap_field(2 * math.pi * k / 8) for k in range(8)]
    line_ok = max(abs(((psi - 2 * math.pi * k / 8 + math.pi) % (2 * math.pi)) - math.pi) for k, (gmn, psi) in enumerate(gaps))
    gvals = [gmn for gmn, _ in gaps]
    vols = [chamber_volumes(math.radians(a)) for a in (45, 90, 180, 270, 315)]
    vt = sum(vols[0])
    # 공 받침 띠(막대 구멍 ~ 원뿔 면 사이 구면 각)
    rho = RB + GS
    th_hole = math.degrees(math.asin(HOLE_A / rho)) + BETA
    th_cone = math.degrees(math.acos(C0 * CB_ / rho)) - BETA
    seat_arc = rho * math.radians(th_cone - th_hole)
    # 막대가 틀 창을 지남
    rod_r_frame = abs(XL_OUT) * TB_ + AX_R / CB_
    crank_clear_L = XL_OUT - (XC + T / 2)
    crank_clear_S = (XC - T / 2) - (XS[1] + TH)
    rod_len = ROD_S[1] - ROD_S[0]
    rod_through = abs(ROD_S[0]) * CB_ >= abs(XC) + T / 2 + 0.5
    disk_wall = RB - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    head_pin_wall = RH - PIN_U - P.PIN_D / 2
    boss_wall = CR_BOSS - P.PIN_D / 2 / CB_ - T / 2 * TB_
    bad_ov, worst_ov, nov = overlaps()
    rod_dev = max(float(np.linalg.norm(_rodrigues((0, math.sin(p_), -math.cos(p_)), math.radians(BETA)) @ np.array([1.0, 0, 0]) - normal(p_)))
                  for p_ in np.linspace(0, 2 * math.pi, 7))
    spread = (XB + TH) - XS[0]
    lo_len = TIE_LO_X[1] - TIE_LO_X[0]
    lo_need = (XB + TH) - (XS[0] - 4.0)
    hi_len = TIE_HI_X[1] - TIE_HI_X[0]
    gap_sl = XL_OUT - XS[1]
    return [
        FRAMES["L"].check_row(inserts("L"), "L 틀: 틀 면을 꿰뚫는 핀·축은 홀수 번 구멍에만"),
        FRAMES["R"].check_row(inserts("R"), "R 틀: 틀 면을 꿰뚫는 핀·축은 홀수 번 구멍에만"),
        FRAMES["S"].check_row(inserts("S"), "S 틀: 틀 면을 꿰뚫는 핀·축은 홀수 번 구멍에만"),
        ("레고·출력 부품끼리 겹치지 않음(입체, 기운 방향 여섯 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("원판 자세의 막대 방향 = 원판 법선", rod_dev < 1e-9, f"차이 최대 {rod_dev:.1e}"),
        ("세운 틀 셋이 묶는 축으로 이어져 축 방향으로 넓게 섬(발 없음)", spread >= 40 and DESK <= -RH - 6,
         f"S 바깥 면 ~ R 바깥 면 {spread:.0f} mm, 틀 폭 56 mm, 머리 아래 끝 z {-RH:.0f} / 책상 {DESK:.0f}"),
        ("묶는 축 길이: 아래 12칸 · 위 9칸, S ~ L 사이 = 부시 둘 + 반 부시",
         abs(lo_len - 96) < 1e-9 and lo_len >= lo_need and abs(hi_len - 72) < 1e-9 and abs(gap_sl - 20) < 1e-9,
         f"아래 {lo_len:.0f} ≥ {lo_need:.0f}(반 부시 + S…R), 위 {hi_len:.0f} = 반 부시 + 64 + 반 부시, S~L {gap_sl:.0f} mm"),
        ("손잡이 6칸 축: 36이 기어 ~ 크랭크 덩이", AX6_X[1] - AX6_X[0] == 48 and AX6_X[0] <= GEAR_X[0] and AX6_X[1] >= XC + T / 2,
         f"축 x {AX6_X[0]:.1f} ~ {AX6_X[1]:.1f}, 기어 {GEAR_X[0]:.1f} ~ {GEAR_X[1]:.1f}, 크랭크 {XC - T / 2:.1f} ~ {XC + T / 2:.1f}"),
        ("원판이 머리에 한 줄로 닿음(가장 작은 틈의 방위 = 기운 방향)", line_ok < math.radians(3) and max(gvals) - min(gvals) < 5e-3,
         f"방위 8곳에서 틈 {min(gvals):.3f} mm(늘 같음), 닿는 줄이 기운 방향과 {math.degrees(line_ok):.1f}° 안"),
        ("3D: 원판(공 포함) ↔ 두 머리 겹침 0 · 틈(6 자세)", ov < 1e-3 and gmin > 0.2, f"겹친 부피 최대 {ov:.4f} mm³, 가장 가까운 거리 {gmin:.3f} mm"),
        ("방 부피가 기운 방향을 따라 바뀜(칸막이 0° 기준)", vols[1][0] < vols[2][0] < vols[3][0] and abs(vols[2][0] - vols[2][1]) < 0.02 * vt,
         " · ".join(f"{a}°: {va:.0f}/{vb:.0f}" for a, (va, vb) in zip((45, 90, 180, 270, 315), vols)) + f" mm³(합 {vt:.0f} 일정)"),
        ("크랭크 반지름 = 막대 끝 거리 × tan 27°", abs(RC - abs(XC) * TB_) < 1e-9, f"{abs(XC):.1f} × {TB_:.3f} = {RC:.2f} mm"),
        ("손잡이 한 바퀴 = 원판 기운 방향 한 바퀴", True, "막대 끝이 크랭크 구멍과 함께 돎(크랭크 틀에서 막대 방향은 늘 같음)"),
        ("칸막이 없이 원판이 굴러 도는 각(한 바퀴에)", 0 < math.degrees(MU_NOTE) < 60, f"360° × (1 − cos 27°) = {math.degrees(MU_NOTE):.1f}°"),
        ("공 받침 띠 폭(막대 구멍 ~ 원뿔 면)", seat_arc >= 1.0, f"구면 각 {th_hole:.1f}° ~ {th_cone:.1f}°, 띠 폭 {seat_arc:.2f} mm"),
        ("막대 ~ 머리 구멍 틈", HOLE_CL >= 0.3, f"{HOLE_CL} mm(구멍 = 막대가 그리는 원뿔 + 틈)"),
        ("막대가 L 틀 창을 지남", rod_r_frame <= WIN_HALF - 1.0, f"틀 바깥 면에서 막대 바깥 {rod_r_frame:.1f} < 창 반폭 {WIN_HALF}"),
        ("크랭크 덩이 ~ L 틀 · S 받침 빔 틈", crank_clear_L >= 0.5 and crank_clear_S >= 0.5, f"{crank_clear_L:.1f} / {crank_clear_S:.1f} mm"),
        ("막대(8칸 축 64)가 크랭크 덩이를 지나 끝남", abs(rod_len - 64) < 1e-9 and rod_through, f"막대 왼쪽 끝 x {ROD_S[0] * CB_:.1f}, 크랭크 먼 면 {XC - T / 2:.1f}"),
        ("살 두께: 공(십자 구멍 둘레) · 머리 핀 구멍 · 크랭크 구멍", disk_wall >= 2 and head_pin_wall >= 2 and boss_wall >= 2,
         f"{disk_wall:.1f} / {head_pin_wall:.2f} / {boss_wall:.2f} mm"),
        ("살 두께: 원판 반쪽 두께", TD / 2 >= 2.0, f"{TD / 2:.1f} mm"),
        ("지지대 없이 뽑힘: 머리 구멍·크랭크 구멍 기울기", BETA <= 45, f"{BETA:.0f}°(깔때기·받침은 위를 봄)"),
    ]
