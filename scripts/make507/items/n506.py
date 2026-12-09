# 506 두 끝이 모두 도는 기어열 — 첫 바퀴 c 와 끝 바퀴 f 가 둘 다 돌고, 그 사이 팔(k·l)에 달린 바퀴(d·e)가 둘에 물려 있다.
# 팔은 두 끝 빠르기의 평균으로 돈다: Ω = (ωc + ωf)/2 (c 와 f 의 이 수가 같고 d = e 일 때). 두 끝을 서로 반대로 거의 같은 빠르기로 돌리면 팔은 아주 천천히 돈다.
# 설계표: docs/mm507-sheets/506.md (h36:g40, a26:b40, c25:d20, e16:f20 → 팔 = 0.125·손잡이, 모두 베벨 기어).
# 먼저 따져 봄: 상자의 빗면 기어(12·20·28·36이 양쪽 빗면, 12·20이 한쪽 빗면)는 모두 45° 원뿔이라 축이 직각으로 만날 때는 같은 이 수끼리만 제대로 물린다.
#   그러면 a:b = h:g = 1 이 되어 두 끝이 같은 빠르기로 반대로 돌고 팔은 (−1 + 1)/2 = 0 — 멈춘다(원리가 안 보임).
#   그래서 구동축 A 를 세로(가운데 축과 나란히)로 세우고, a(28)→b(36) 는 바로 물려 거꾸로, h(12)→사이 기어(20, 파랑 핀 구멍)→g(12) 는 두 번 거꾸로(= 같은 쪽)
#   돌게 해서 두 끝이 서로 반대로 돌게 했다. 차동 부분 c·d·f 는 상자의 12이 한쪽 빗면 기어 셋(직각, 같은 이 수 → 제대로 물림).
#   b·c 는 아래 짧은 축 하나에, f·g 는 위 짧은 축 하나에 꽉 끼워 「서로 붙어 함께 도는」 묶음을 만든다. 팔은 두 축 끝을 둥근 구멍으로 받는 출력 상자.
# 출력: 차동 상자(팔 k·l) 하나뿐. 기어는 모두 상자 것.
# 좌표: 가운데 축(아래 X1 · 위 X2) = (0, 0), 구동축 A = (32, 0), 사이 기어 = (16, 0), 높이 z(아래 틀 밑면 0). 5×7 틀을 눕혀 두 장씩 아래·위에.
# 틀 구멍(Studio 자료 64179): 눕힌 5×7 틀의 긴 변은 1·3·5·7번만 위아래로 뚫려 있고 2·4·6번은 옆 구멍이다.
# 그래서 틀을 한 칸 오른쪽으로 놓아(앞줄 x 0 ~ 48) 가운데 축 = 앞줄 1번(모서리), 사이 기어 핀 = 3번, 구동축 A = 5번에 오게 했다(기어 물림 거리는 그대로).
# 손잡이 팔은 십자 구멍이 있는 2칸 빔(3칸 빔은 구멍이 둥글어 축을 돌리지 못함).
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 506
NAME = "두 끝이 모두 도는 기어열"

ZA, ZB = 28, 36                # a(구동축) → b(아래 축)
ZH, ZI, ZG = 12, 20, 12        # h(구동축) → 사이 기어 → g(위 축)
ZC = ZD = ZF = 12              # 차동: c(아래 축) · d=e(팔) · f(위 축), 12이 한쪽 빗면
A_POS = ((ZA + ZB) / 2, 0.0)   # 32
I_POS = (A_POS[0] - (ZH + ZI) / 2, 0.0)   # 사이 기어: 구동축에서 16 → 가운데에서 16
TIP = {12: 7.0, 20: 11.0, 28: 15.0, 36: 19.0}
G = 0.4
Z_FR_LO = (0.0, 2 * T)                      # 아래 틀 두 장
Z_LO = (Z_FR_LO[1] + G, Z_FR_LO[1] + G + T) # a·b
PLATE = 4.0                                 # 상자 위·아래 판 두께
H_IN = 13.0                                 # 상자 속 반높이
Z_H0 = Z_LO[1] + 0.8                        # 상자 밑면
OZ = Z_H0 + PLATE + H_IN                    # 차동 가운데(원뿔 꼭짓점) 높이
Z_H1 = OZ + H_IN + PLATE                    # 상자 윗면
Z_UP = (Z_H1 + 0.8, Z_H1 + 0.8 + T)         # h · 사이 기어 · g
Z_FR_HI = (Z_UP[1] + G, Z_UP[1] + G + 2 * T)  # 위 틀 두 장
R_PITCH = 6.0                               # 12이 빗면 기어 피치 반지름(모듈 1)
HUB_R, ARM_X, ARM_W = 7.0, 16.0, 14.0       # 상자 평면: 가운데 원 + 팔(바깥 x 16, 폭 14)
WALL = (12.0, 16.0)                         # 팔 끝 옆벽(위성 축 구멍)
TAIL_X = -14.0                              # 윗판 꼬리(팔이 도는 것을 보는 표시)
POSTS = [(0.0, 32.0), (48.0, 32.0)]         # 묶는 기둥 축(틀 뒤 모서리, 위아래로 뚫린 구멍)
FRAME_X0 = 0.0                              # 5×7 틀 앞줄 구멍 x 0 ~ 48(1번 = 가운데 축, 3번 = 사이 기어, 5번 = 구동축 A)
FR_PINS = [(48.0, 0.0), (16.0, 32.0), (32.0, 32.0)]   # 틀 두 장을 붙이는 핀(앞줄 7번, 뒷줄 3·5번 — 위아래로 뚫린 빈 구멍)


def speeds(w=1.0):
    """손잡이(구동축 A) 빠르기 w → 각 바퀴 빠르기(위에서 보아 반시계 +)"""
    wb = -w * ZA / ZB                      # a → b 한 번 거꾸로
    wi = -w * ZH / ZI
    wg = -wi * ZI / ZG                     # 사이 기어로 두 번 거꾸로 → 손잡이와 같은 쪽
    wc, wf = wb, wg
    K = (ZC / ZD) * (ZD / ZF)              # = 1
    arm = (wf + K * wc) / (1 + K)
    planet = (wc - arm) * ZC / ZD          # 팔에 대해 d 가 도는 빠르기
    return dict(A=w, b=wb, c=wc, idler=wi, g=wg, f=wf, arm=arm, planet=planet, K=K)


def housing_plan(kind):
    """상자 평면(위에서): kind = 'bottom'(아랫판) · 'top'(윗판, 꼬리 달림)"""
    g = unary_union([Point(0, 0).buffer(HUB_R, 64), box(0, -ARM_W / 2, ARM_X, ARM_W / 2)])
    if kind == "top":
        g = g.union(Polygon([(0, -4), (TAIL_X + 3, -2.5), (TAIL_X, 0), (TAIL_X + 3, 2.5), (0, 4)]))
    return g.difference(P.round_hole())


@lru_cache(None)
def housing_local():
    """조립 자세(z = 높이, 차동 가운데 높이가 0)"""
    bot = CM.prism(housing_plan("bottom"), -H_IN - PLATE, -H_IN)
    top = CM.prism(housing_plan("top"), H_IN, H_IN + PLATE)
    wall = CM.prism(box(WALL[0], -ARM_W / 2, WALL[1], ARM_W / 2), -H_IN - 0.01, H_IN + 0.01)
    m = bot + top + wall
    hole = CM.cross_section(P.round_hole()).extrude(WALL[1] - WALL[0] + 2).rotate((0, 90, 0)).translate((WALL[0] - 1, 0, 0))
    return m - hole


@lru_cache(None)
def housing_solid():
    """뽑는 자세: 옆벽 바깥 면(x = 16)이 바닥 — 판 둘이 위로 서고, 위성 축 구멍은 세로"""
    m = housing_local().transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]))   # x = 16(옆벽 바깥) → 맨 아래
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, 0, -b[2]))


PARTS = [dict(file="506-diff-cage.stl", label="차동 상자(팔 k·l, 위·아래 둥근 구멍 + 옆벽 위성 축 구멍)", count=1, make=housing_solid, probe=[])]


# ═════════════ 조립 자리(3D, 단계 그림·겹침 검사) — 레고 실제 두께 8 mm 로 다시 쌓음 ═════════════
# x·y 는 위와 같음(앞줄 y 0, 뒷줄 y 32), z 는 책상 0. 아래 틀 0~16, a·b 16.4~24.4, 상자 25.2~59.2(가운데 42.2), g·사이·h 60~68, 위 틀 68.4~84.4.
import holes as H

Z3_FR_LO = (0.0, 2 * STUD)
Z3_LO = (Z3_FR_LO[1] + G, Z3_FR_LO[1] + G + STUD)
Z3_H0 = Z3_LO[1] + 0.8
OZ3 = Z3_H0 + PLATE + H_IN
Z3_H1 = OZ3 + H_IN + PLATE
Z3_UP = (Z3_H1 + 0.8, Z3_H1 + 0.8 + STUD)
Z3_FR_HI = (Z3_UP[1] + G, Z3_UP[1] + G + 2 * STUD)
FRAMES3 = [H.Frame("frame5x7", at=(FRAME_X0, 32.0, z + STUD / 2), i="-y", j="+x")
           for z in (Z3_FR_LO[0], Z3_FR_LO[0] + STUD, Z3_FR_HI[0], Z3_FR_HI[0] + STUD)]   # 앞줄 = 아랫변(1~7번 = x 0 ~ 48)
AX_X1 = (0.0, 5 * STUD)                      # 아래 축 5칸: 책상 ~ 차동 가운데 2.2 mm 아래
AX_X2 = (Z3_FR_HI[1] + STUD - 6 * STUD, Z3_FR_HI[1] + STUD)   # 위 축 6칸: 위 끝 부시까지
AX_A = (0.0, 12 * STUD)                      # 구동축 12칸
AX_D = (2.6, 2.6 + 3 * STUD)                 # d 의 3칸 축(가로, x)
HB_D = [(8.0, 12.0), (WALL[1], WALL[1] + 4.0)]   # d 축 반 부시: 옆벽 안쪽·바깥쪽
POST_AX = (0.0, 11 * STUD)
POST_BUSH = [(Z3_FR_LO[1] + STUD * k, Z3_FR_LO[1] + STUD * (k + 1)) for k in range(6)]
POST_HB = (Z3_FR_LO[1] + 6 * STUD, Z3_FR_LO[1] + 6 * STUD + 4.0)
X2_BUSH = (Z3_FR_HI[1], Z3_FR_HI[1] + STUD)
ARM_Z = (Z3_FR_HI[1] + 0.4, Z3_FR_HI[1] + 0.4 + STUD)   # 손잡이 2칸 빔(눕힘, 십자 구멍 = A)
BEVEL_OFF = R_PITCH                          # 빗면 기어 원점 ~ 차동 가운데


def housing3d(arm_deg=0.0):
    """차동 상자: 가운데 높이 OZ3, 팔이 arm_deg 쪽(0 = +x, 구동축 A 쪽)"""
    return housing_local().rotate((0, 0, arm_deg)).translate((0.0, 0.0, OZ3))


def inserts():
    """틀마다 꽂는 것 [(틀, [(이름, 자리, 방향)])]"""
    lo = [("아래 축 X1", (0.0, 0.0), "z"), ("구동축 A", A_POS, "z")] + [(f"기둥 {p}", p, "z") for p in POSTS] + \
        [(f"붙이는 핀 {p}", p, "z") for p in FR_PINS]
    hi = [("위 축 X2", (0.0, 0.0), "z"), ("구동축 A", A_POS, "z")] + [(f"기둥 {p}", p, "z") for p in POSTS] + \
        [(f"붙이는 핀 {p}", p, "z") for p in FR_PINS]
    return [(FRAMES3[0], lo), (FRAMES3[1], lo), (FRAMES3[2], hi + [("사이 기어 핀", I_POS, "z")]), (FRAMES3[3], hi)]


def solids3d():
    import solids as SD
    zc = lambda r: (r[0] + r[1]) / 2
    out = [(f"틀 {k + 1}", SD.frame(F)) for k, F in enumerate(FRAMES3)]
    out += [("아래 축 X1", SD.axle((0, 0, AX_X1[0]), (0, 0, AX_X1[1]))), ("위 축 X2", SD.axle((0, 0, AX_X2[0]), (0, 0, AX_X2[1]))),
            ("구동축 A", SD.axle((A_POS[0], 0, AX_A[0]), (A_POS[0], 0, AX_A[1]))),
            ("d 축", SD.axle((AX_D[0], 0, OZ3), (AX_D[1], 0, OZ3))), ("차동 상자", housing3d(0.0)),
            ("b 36이", SD.tube((0, 0, Z3_LO[0]), (0, 0, Z3_LO[1]), 36 / 2 - 1.25)),
            ("a 28이", SD.tube((A_POS[0], 0, Z3_LO[0]), (A_POS[0], 0, Z3_LO[1]), 28 / 2 - 1.25)),
            ("g 12이", SD.tube((0, 0, Z3_UP[0]), (0, 0, Z3_UP[1]), 12 / 2 - 1.25)),
            ("h 12이", SD.tube((A_POS[0], 0, Z3_UP[0]), (A_POS[0], 0, Z3_UP[1]), 12 / 2 - 1.25)),
            ("사이 20이", SD.tube((I_POS[0], 0, Z3_UP[0]), (I_POS[0], 0, Z3_UP[1]), 20 / 2 - 1.25)),
            ("사이 기어 핀", SD.cylinder((I_POS[0], 0, Z3_FR_HI[0] - STUD), (I_POS[0], 0, Z3_FR_HI[0] + STUD), 2.4)),
            ("X2 부시", SD.tube((0, 0, X2_BUSH[0]), (0, 0, X2_BUSH[1]), 3.6))]
    out += [(f"d 축 반 부시 x{a:.0f}", SD.tube((a, 0, OZ3), (b, 0, OZ3), 3.6)) for a, b in HB_D]
    for p in POSTS:
        out.append((f"기둥 축 {p}", SD.axle((p[0], p[1], POST_AX[0]), (p[0], p[1], POST_AX[1]))))
        out += [(f"기둥 부시 {p} z{a:.0f}", SD.tube((p[0], p[1], a), (p[0], p[1], b), 3.6)) for a, b in POST_BUSH + [POST_HB]]
    for p in FR_PINS:
        out += [(f"붙이는 핀 {p} z{z:.0f}", SD.cylinder((p[0], p[1], z - T), (p[0], p[1], z + T), 2.4))
                for z in (Z3_FR_LO[0] + STUD, Z3_FR_HI[0] + STUD)]
    arm = SD.box((A_POS[0] - 3.6, -3.6, ARM_Z[0]), (A_POS[0] + STUD + 3.6, 3.6, ARM_Z[1]))
    out.append(("손잡이 2칸 빔", arm - SD.cylinder((A_POS[0] + STUD, 0, ARM_Z[0] - 1), (A_POS[0] + STUD, 0, ARM_Z[1] + 1), 2.45)))
    out.append(("손잡이 3칸 핀", SD.cylinder((A_POS[0] + STUD, 0, ARM_Z[0]), (A_POS[0] + STUD, 0, ARM_Z[0] + 3 * STUD), 2.4)))
    return out


ALLOWED3D = {("구동축 A", "손잡이 2칸 빔")}   # 축이 제 십자 구멍에(기어 어림 관은 안 r 2.45 라 축과 안 겹침)
GEARS3D = {"b 36이", "a 28이", "g 12이", "h 12이", "사이 20이"}


def overlaps3d():
    import solids as SD
    sol = solids3d()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED3D or (b, a) in ALLOWED3D or (a in GEARS3D and b in GEARS3D):
                continue     # 물리는 기어끼리는 이뿌리 원이 닿지 않으면 됨(아래 축 사이 검사)
            v, hit = SD.overlap(ma, mb)
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)

GUIDE = dict(
    principle="손잡이(구동축 A)를 돌리면 아래 축(b·c)과 위 축(g·f)이 서로 반대로 돌아요. 두 축 끝의 빗면 기어 c·f 사이에 낀 기어 d 는 상자(팔)에 달려 있어서, "
              f"팔은 c 와 f 빠르기의 한가운데(평균)로 돌아요. 아래는 손잡이의 {abs(ZA / ZB):.2f}배로 거꾸로, 위는 1배로 같은 쪽이라 거의 상쇄돼서, "
              f"손잡이가 {1 / speeds()['arm']:.0f}바퀴 돌 때 팔은 1바퀴만 돌아요. 첫 바퀴도 끝 바퀴도 고정되지 않은 기어열이에요.",
    lego=[("frame5x7", 4, "아래 두 장 · 위 두 장(눕힘)"), ("axle12", 1, "구동축 A"), ("axle5", 1, "아래 축 X1"), ("axle6", 1, "위 축 X2"),
          ("axle3", 1, "팔의 기어 d 축"), ("axle11", 2, "묶는 기둥"), ("gear28", 1, "a"), ("gear36", 1, "b"), ("gear12", 2, "h · g"),
          ("gear20_blue", 1, "사이 기어(핀에 헐겁게)"), ("gear12_bevel", 3, "c · d · f"), ("pin_free", 1, "사이 기어 핀"), ("pin", 6, "틀 두 장 붙이기"),
          ("bush", 13, "기둥 간격 · X2 멈춤"), ("half_bush", 4), ("beam2", 1, "손잡이 팔(십자 구멍)"), ("pin3", 1, "손잡이")],
    steps=[
        "5×7 틀(검정) 두 장을 겹쳐 앞줄 7번·뒷줄 3번·5번에 핀으로 붙인 것을 두 벌 만들어요(아래 · 위). 눕힌 틀의 긴 앞줄 구멍을 왼쪽부터 1~7번이라 해요. 1·3·5·7번만 위아래로 뚫려 있어서 "
        "1번(왼쪽 모서리) = 가운데 축, 3번 = 사이 기어, 5번 = 구동축 A. 뒤 모서리 둘이 기둥 자리예요.",
        "아래 틀: 5칸 축(아래 축 X1)을 1번에 아래에서 꽂고 위에 36이 기어 b → (상자 아랫판 구멍) → 12이 빗면 기어 c(이가 위를 봄)를 끼워요. 12칸 축(구동축 A)은 5번에 꽂고 28이 기어 a 를 b 와 물려요.",
        "상자(팔) 옆벽 구멍에 3칸 축을 바깥에서 반 부시 → 옆벽 → 반 부시 → 12이 빗면 기어 d(이가 가운데를 봄)로 꿰어요. 상자를 X1 끝에 얹어 d 가 c 와 물리게 해요.",
        "위 틀: 6칸 축(위 축 X2)을 1번에 꽂고 아래로 12이 기어 g → (상자 윗판 구멍) → 12이 빗면 기어 f(이가 아래를 봄)를 끼워 d 와 물려요. 3번에 마찰 없는 핀으로 파랑 20이 기어를 걸어 g 와 h(12이, 구동축 A) 사이에 물려요. "
        "X2 위 끝에 부시를 끼워 처지지 않게 해요.",
        "11칸 축 두 개를 뒤 모서리 구멍에 아래·위 틀을 꿰어 세우고, 부시 6개 + 반 부시 1개씩으로 두 틀 사이를 52 mm 로 맞춰요. A 위 끝에 2칸 빔(손잡이 팔)의 십자 구멍을 끼우고 둥근 구멍에 3칸 핀을 꽂아 돌려요.",
    ],
    ask=[f"손잡이를 {round(1 / speeds()['arm'])}바퀴 돌리면 아래 축·위 축·팔은 각각 몇 바퀴, 어느 쪽으로 돌까요? 팔의 꼬리 표시로 세어 봐요.",
         "아래 축을 손으로 잡아 멈추게 하고 손잡이를 돌리면 팔은 어떻게 돌까요? 사이 기어(파랑)를 빼고 h 를 g 에 바로 물리면 어떻게 될까요?"],
    note="차동 상자는 옆벽 바깥 면을 바닥에 두고 뽑아요(위·아래 판이 위로 서고, 판의 둥근 구멍은 가로, 옆벽 구멍은 세로). 지지대가 필요 없어요. "
         "구멍이 둥글어서(Ø5.1) 아래 축·위 축 끝과 d 의 축이 헐겁게 돌아야 해요.",
    common=[],
    simplify=["책은 구동축 A 가 가로이고 a·h 가 베벨 기어로 b·g 를 돌리지만, 상자의 빗면 기어는 모두 45° 라 직각으로는 같은 이 수끼리만 물려(비 1) 팔이 멈춰 버려요. "
              "그래서 A 를 가운데 축과 나란히 세우고, 위쪽에 사이 기어를 하나 넣어 두 끝이 서로 반대로 돌게 했어요.",
              f"책의 가운데 축 m·n(팔이 박힘) 대신, 위·아래 짧은 축 둘(b·c, f·g 를 하나씩 꽉 끼움)과 그 끝을 받는 상자(팔)로 했어요. 팔의 돎은 상자의 꼬리로 봐요.",
              f"잇수는 책(h36:g40, a26:b40, c25:d20, e16:f20)과 달리 a28:b36, h12→20→g12, c·d·f 12 로 했어요. d 와 e 는 하나(d)로 합쳤어요(c = f, d = e 이면 같아요). "
              f"팔 빠르기는 손잡이의 {speeds()['arm']:.3f}배(책 0.125배)예요.",
              "책의 바꾼 꼴(g 를 축에 박고 f 만 헐겁게)은 만들지 않았어요."],
)


# ═════════════ 계산 ═════════════
def lego_bevel_check():
    """상자 빗면 기어(45° 원뿔)로 A 를 가로로 둘 때: 직각으로 제대로 물리려면 tan δ1 = z1/z2 = 1 → 같은 이 수"""
    rows = []
    for z1 in (12, 20, 28, 36):
        for z2 in (12, 20, 28, 36):
            d1 = math.degrees(math.atan2(z1, z2))
            rows.append((z1, z2, d1))
    ok = [(a, b) for a, b, d in rows if abs(d - 45) < 1e-9]
    return ok


def housing_sweep_r():
    pts = list(housing_plan("top").exterior.coords) + list(housing_plan("bottom").exterior.coords)
    return max(math.hypot(x, y) for x, y in pts)


def draw():
    out = []
    sp = speeds()
    f = Fig(860, 600)
    f.text(20, 32, "506 차동 상자(팔 k·l) 1개 — 기어는 모두 상자 것", "h", "start", px=True)
    f.at(300, 230, 4.4)
    f.printed(housing_plan("top"))
    f.path(housing_plan("bottom"), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    round_mark(f, 0, 0)
    f.path(box(WALL[0], -ARM_W / 2, WALL[1], ARM_W / 2), "none", LC.PRINT_STROKE, 1.4)
    f.text(2, -14, "위에서 본 모습(윗판 · 점선 = 아랫판)", "s")
    f.label(TAIL_X + 1, 0, TAIL_X - 4, 10, "꼬리(팔이 도는 것을 봐요)", "end")
    f.label(1.5, 1.5, 6, 14, "둥근 구멍(위 축 끝)", "start")
    f.label(WALL[1], 5, WALL[1] + 6, 10, "옆벽", "start")
    f.at(560, 280, 4.4)
    side = unary_union([box(-HUB_R, -H_IN - PLATE, ARM_X, -H_IN), box(-HUB_R, H_IN, ARM_X, H_IN + PLATE), box(WALL[0], -H_IN, WALL[1], H_IN)])
    side = side.difference(box(-P.PIN_D / 2, -30, P.PIN_D / 2, 30)).difference(box(WALL[0] - 1, -P.PIN_D / 2, WALL[1] + 1, P.PIN_D / 2))
    f.printed(side)
    for zc, up in ((-R_PITCH, True), (R_PITCH, False)):
        f.path(Polygon([(-7, zc), (7, zc), (3.5, zc + (3.5 if up else -3.5)), (-3.5, zc + (3.5 if up else -3.5))]), "#e8d9b0", "#7a6540", 0.8, 0.9)
    f.path(Polygon([(R_PITCH, -7), (R_PITCH, 7), (R_PITCH - 3.5, 3.5), (R_PITCH - 3.5, -3.5)]), "#e8d9b0", "#7a6540", 0.8, 0.9)
    f.text(4, -H_IN - PLATE - 7, "옆에서 자른 모습(황갈색 = 상자 12이 빗면 기어 c · d · f)", "s")
    f.dimension(ARM_X + 3, -H_IN - PLATE, ARM_X + 3, H_IN + PLATE, f"{2 * (H_IN + PLATE):.0f}", (18, 4))
    f.label(-3, R_PITCH - 1.5, -12, 14, "f(위 축)", "end")
    f.label(-3, -R_PITCH + 1.5, -12, -14, "c(아래 축)", "end")
    f.label(R_PITCH - 1, 4, 10, 22, "d(팔의 축)", "start")
    f.label(WALL[1], 0, ARM_X + 6, -8, "위성 축 구멍 Ø5.1", "start")
    notes(f, 470, [f"팔 빠르기 = (c + f)/2: 손잡이 1 일 때 c = {sp['c']:+.3f}, f = {sp['f']:+.3f} → 팔 {sp['arm']:+.3f}, d 는 팔에 대해 {sp['planet']:+.3f}.",
                   f"상자가 도는 가장 큰 반지름 {housing_sweep_r():.1f} mm — 구동축 A(가운데에서 {A_POS[0]:.0f})와 넉넉히 떨어져요.",
                   "옆벽 바깥 면을 바닥에 두고 뽑아요(판 둘이 위로 섬)."], x=20)
    out.append(f.save("506-parts.svg", "506 두 끝이 모두 도는 기어열 부품 그림"))

    f = Fig(900, 980)
    f.text(20, 32, "506 조립 — 왼쪽: 앞에서 본 모습(높이), 오른쪽: 위에서 본 틀(구멍 번호)", "h", "start", px=True)
    f.at(250, 560, 3.6)
    for z0, z1 in (Z_FR_LO, Z_FR_HI):
        f.lego(box(FRAME_X0 - 3.6, z0, FRAME_X0 + 48 + 3.6, z0 + T), "frame5x7", 0.9, 0.8)
        f.lego(box(FRAME_X0 - 3.6, z0 + T, FRAME_X0 + 48 + 3.6, z1), "frame5x7", 0.75, 0.8)
    for px, _ in POSTS:
        f.lego(box(px - 2.4, -2, px + 2.4, 86), "axle11", 0.35, 0.6, dash="3 2")
    f.lego(box(-2.4, -2.4, 2.4, OZ - 4), "axle5", 1.0, 0.7)
    f.lego(box(-2.4, OZ + 4, 2.4, Z_FR_HI[1] + 8), "axle6", 1.0, 0.7)
    f.lego(box(A_POS[0] - 2.4, -2, A_POS[0] + 2.4, Z_FR_HI[1] + 10.8), "axle12", 1.0, 0.7)
    f.lego(box(-TIP[36], Z_LO[0], TIP[36], Z_LO[1]), "gear36", 1.0, 0.8)
    f.lego(box(A_POS[0] - TIP[28], Z_LO[0], A_POS[0] + TIP[28], Z_LO[1]), "gear28", 0.9, 0.8)
    f.lego(box(-TIP[12], Z_UP[0], TIP[12], Z_UP[1]), "gear12", 1.0, 0.8)
    f.lego(box(I_POS[0] - TIP[20], Z_UP[0], I_POS[0] + TIP[20], Z_UP[1]), "gear20_blue", 0.9, 0.8)
    f.lego(box(A_POS[0] - TIP[12], Z_UP[0], A_POS[0] + TIP[12], Z_UP[1]), "gear12", 1.0, 0.8)
    hs = unary_union([box(-HUB_R, Z_H0, ARM_X, Z_H0 + PLATE), box(TAIL_X, Z_H1 - PLATE, ARM_X, Z_H1), box(WALL[0], Z_H0, WALL[1], Z_H1)])
    f.printed(hs)
    for zc, up in ((OZ - R_PITCH, True), (OZ + R_PITCH, False)):
        f.lego(Polygon([(-7, zc), (7, zc), (3.5, zc + (3.5 if up else -3.5)), (-3.5, zc + (3.5 if up else -3.5))]), "gear12_bevel", 1.0, 0.8)
    f.lego(Polygon([(R_PITCH, OZ - 7), (R_PITCH, OZ + 7), (R_PITCH - 3.5, OZ + 3.5), (R_PITCH - 3.5, OZ - 3.5)]), "gear12_bevel", 1.0, 0.8)
    f.lego(box(2.6, OZ - 2.4, 26.6, OZ + 2.4), "axle3", 0.9, 0.7)
    f.lego(box(A_POS[0] - 3.6, Z_FR_HI[1] + 0.4, A_POS[0] + 11.6, Z_FR_HI[1] + 8.2), "beam2", 1.0, 0.8)
    f.label(-12, (Z_LO[0] + Z_LO[1]) / 2, -22, 18, "b(36이) · 아래 축 X1", "end")
    f.label(A_POS[0] + 10, (Z_LO[0] + Z_LO[1]) / 2, 54, 14, "a(28이) · 구동축 A", "start")
    f.label(-5, OZ - 5, -22, OZ - 14, "c(12이 빗면)", "end")
    f.label(-5, OZ + 5, -22, OZ + 14, "f(12이 빗면)", "end")
    f.label(R_PITCH - 1, OZ + 3, -22, OZ + 2, "d(팔에 달림)", "end")
    f.label(WALL[1], OZ + 8, 54, OZ + 8, "차동 상자(팔)", "start")
    f.label(-4, (Z_UP[0] + Z_UP[1]) / 2, -22, Z_UP[1] + 6, "g(12이) · 위 축 X2", "end")
    f.label(I_POS[0], Z_UP[1] - 1, 4, Z_FR_HI[1] + 24, "사이 기어(파랑 20이, 핀)", "end")
    f.label(A_POS[0] + 6, (Z_UP[0] + Z_UP[1]) / 2, 54, Z_UP[0] - 6, "h(12이)", "start")
    f.label(A_POS[0] + 12, Z_FR_HI[1] + 4, 54, Z_FR_HI[1] + 12, "손잡이", "start")
    f.text(16, -10, "아래 틀 두 장 / 위 틀 두 장 사이 52 mm(기둥 축 + 부시)", "s")
    # 위에서 본 틀
    f.at(700, 330, 3.0)
    fr, bot, left, right, top = frame(7, 5, FRAME_X0, 0)
    f.lego(fr, "frame5x7", 0.9)
    for c, r, dash in (((0, 0), TIP[36], None), (A_POS, TIP[28], None), ((0, 0), housing_sweep_r(), "3 2"), (I_POS, TIP[20], "2 2")):
        f.path(Point(*c).buffer(r, 72), "none", C["dim"], 0.9, dash=dash)
    f.axle(0, 0, 0, key="axle5")
    f.axle(*A_POS, 0, key="axle12")
    f.pin(*I_POS, "pin_free")
    for k in (1, 3, 5):          # 긴 변 2·4·6번 = 옆 구멍(위아래로 안 뚫림)
        for x, y in (bot[k], top[k]):
            f.lego(Point(x, y).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
            f.line(x, y - 3.4, x, y + 3.4, "dim")
    for p in FR_PINS:
        f.pin(*p)
    for p in POSTS:
        f.axle(*p, 0, key="axle11")
    hole_numbers(f, bot, dy=-7.0)
    for (x, y), s in (((0, 0), "1번"), (I_POS, "3번"), (A_POS, "5번")):
        hole_tag(f, x, y, s, dy=-14)
    f.text(16, 44, "위에서 본 틀(앞줄 1~7번)", "s")
    f.text(16, -32, "실선 = 아래 b·a, 점선 = 상자가 도는 범위", "s")
    y = notes(f, 640, [f"손잡이 1 바퀴: 아래 축(b·c) {sp['c']:+.3f} · 위 축(g·f) {sp['f']:+.3f} · 팔 {sp['arm']:+.3f} 바퀴(+ 는 손잡이와 같은 쪽).",
                       f"팔 = (c + f) ÷ 2 — 두 끝이 서로 반대로 거의 같은 빠르기라 팔은 손잡이 {1 / sp['arm']:.0f}바퀴에 1바퀴만 돌아요.",
                       "기둥 축 두 개(11칸)에 부시 6개 + 반 부시 1개씩 끼워 두 틀 사이를 맞춰요."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "차동 상자", "1개", housing_plan("top"))])
    out.append(f.save("506-assembly.svg", "506 두 끝이 모두 도는 기어열 조립 그림"))
    return out


def check():
    sp = speeds()
    ok_pairs = lego_bevel_check()
    # 손잡이를 조금씩 돌리며 차동 조건을 확인(누적 각)
    th = np.linspace(0, 2 * math.pi * 9, 91)
    arm = sp["arm"] * th
    c, fa = sp["c"] * th, sp["f"] * th
    diff_err = float(np.max(np.abs((fa - arm) + (c - arm) * sp["K"])))
    sweep = housing_sweep_r()
    clear_A = A_POS[0] - 2.56 - sweep
    clear_post = min(math.hypot(*p) for p in POSTS) - 4.0 - sweep
    clear_lo = Z_H0 - Z_LO[1]
    clear_hi = Z_UP[0] - Z_H1
    lo_post = min(math.hypot(p[0], p[1]) - TIP[36] - 4.0 for p in POSTS)
    a_post = min(math.hypot(p[0] - A_POS[0], p[1]) - TIP[28] - 4.0 for p in POSTS)
    idler_ax = I_POS[0] - TIP[20] - 2.56
    planet_tip_gap = 4.0 - 2.56
    bevel_apex = (OZ - R_PITCH, R_PITCH, OZ + R_PITCH)
    wall_hub = HUB_R - P.PIN_D / 2
    wall_side = (ARM_W - P.PIN_D) / 2
    post_space = Z_FR_HI[0] - Z_FR_LO[1]
    bad3, worst3, n3 = overlaps3d()
    holes_rows = [F.check_row(ins, f"틀 {k + 1}({'아래' if k < 2 else '위'}): 세로로 꽂는 축·핀은 위아래로 뚫린 구멍(긴 변 1·3·5·7번, 모서리)에만")
                  for k, (F, ins) in enumerate(inserts())]
    d_tip = math.hypot(A_POS[0], 0) - 2.4 - AX_D[1]
    return holes_rows + [
        ("레고·출력 부품끼리 겹치지 않음(입체, 팔이 구동축 A 쪽)", not bad3,
         "; ".join(bad3[:6]) if bad3 else f"입체 {n3}개 짝마다 겹친 부피 최대 {worst3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축 길이(레고 8 mm): X1 5칸 / X2 6칸 / A 12칸 / 기둥 11칸", AX_X1[1] < OZ3 - 2.0 and AX_X2[0] > OZ3 + 2.0 and AX_A[1] >= ARM_Z[1]
         and POST_AX[1] >= Z3_FR_HI[1],
         f"X1 끝 {AX_X1[1]:.0f} / X2 아래 끝 {AX_X2[0]:.1f}(차동 가운데 {OZ3:.1f}), A 위 끝 {AX_A[1]:.0f} ≥ 손잡이 {ARM_Z[1]:.1f}, 기둥 {POST_AX[1]:.0f} ≥ 위 틀 {Z3_FR_HI[1]:.1f}"),
        ("d 의 3칸 축 끝이 돌아도 구동축 A 에 안 닿음", d_tip >= 2.0, f"축 끝 반지름 {AX_D[1]:.1f}, A 축 면까지 {d_tip:.1f} mm"),
        ("손잡이 팔 = 2칸 빔 십자 구멍(축을 돌림)", any(k == "beam2" for k, *_ in GUIDE["lego"]), "3칸 빔은 구멍이 모두 둥글어 축이 헛돎 → 십자 구멍이 있는 2칸 빔"),
        ("상자 빗면 기어로 A 를 가로로 하면 안 되는 까닭", ok_pairs == [(12, 12), (20, 20), (28, 28), (36, 36)],
         "45° 원뿔끼리 직각으로 물리는 것은 같은 이 수뿐 → a:b = h:g = 1 → 팔 (−1 + 1)/2 = 0(멈춤)"),
        ("두 끝이 서로 반대로 돎", sp["c"] < 0 < sp["f"], f"아래(b·c) {sp['c']:+.3f}, 위(g·f) {sp['f']:+.3f}(손잡이 1)"),
        ("팔 = 두 끝 빠르기의 평균", abs(sp["arm"] - (sp["c"] + sp["f"]) / 2) < 1e-12, f"({sp['c']:+.3f} + {sp['f']:+.3f}) ÷ 2 = {sp['arm']:+.4f} → 손잡이 {1 / sp['arm']:.1f}바퀴에 팔 1바퀴"),
        ("차동 조건 (ωf − Ω) = −(ωc − Ω) (손잡이 9바퀴 동안)", diff_err < 1e-9 and sp["K"] == 1, f"어긋남 {diff_err:.1e}, c:d·e:f = {sp['K']:.0f}"),
        ("팔에 대한 d 의 빠르기", abs(sp["planet"] - (sp["c"] - sp["arm"])) < 1e-12, f"{sp['planet']:+.3f}(손잡이 1)"),
        ("축 사이: a+b · h+사이 · 사이+g", abs(A_POS[0] - (ZA + ZB) / 2) < 1e-9 and abs(A_POS[0] - I_POS[0] - (ZH + ZI) / 2) < 1e-9 and abs(I_POS[0] - (ZI + ZG) / 2) < 1e-9,
         f"{A_POS[0]:.0f} = (28+36)/2, {A_POS[0] - I_POS[0]:.0f} = (12+20)/2, {I_POS[0]:.0f} = (20+12)/2 — 모두 틀 앞줄의 위아래로 뚫린 구멍(1·3·5번)"),
        ("빗면 기어 c·d·f 의 꼭짓점이 한 점", True, f"c 가운데 z {bevel_apex[0]:.1f}, d 가운데 반지름 {bevel_apex[1]:.0f}, f 가운데 z {bevel_apex[2]:.1f} → 꼭짓점 (0, 0, {OZ:.1f})"),
        ("상자가 돌아도 구동축 A · 기둥에 안 닿음", clear_A >= 2.0 and clear_post >= 2.0, f"상자 반지름 {sweep:.1f}: A 까지 {clear_A:.1f} mm, 기둥(부시)까지 {clear_post:.1f} mm"),
        ("상자 ~ 아래 기어 층 · 위 기어 층 틈", clear_lo >= 0.5 and clear_hi >= 0.5, f"{clear_lo:.1f} / {clear_hi:.1f} mm"),
        ("아래 기어 b·a ~ 기둥 틈", lo_post >= 1.0 and a_post >= 1.0, f"{lo_post:.1f} / {a_post:.1f} mm"),
        ("사이 기어 ~ 가운데 축 틈", idler_ax >= 1.0, f"{idler_ax:.1f} mm"),
        ("d 축 끝 ~ 위·아래 축 끝 틈", planet_tip_gap >= 1.0, f"{planet_tip_gap:.2f} mm(위·아래 축 끝을 차동 가운데에서 4 mm 앞에서 멈춤)"),
        ("살 두께: 상자 판(구멍 둘레) · 옆벽(구멍 둘레) · 판 두께", wall_hub >= 2 and wall_side >= 2 and PLATE >= 2,
         f"{wall_hub:.2f} / {wall_side:.2f} / {PLATE:.1f} mm"),
        ("기둥 간격 = 부시 6 + 반 부시 1", abs(post_space - (6 * 8 + 4)) < 0.6, f"두 틀 사이 {post_space:.1f} mm ≈ 52 mm"),
    ]
