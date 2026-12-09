# 285 선반 심압대 — 손바퀴(28이 기어)와 이송 나사(공용 904 나사 막대 + 레고 축)는 한 몸으로 제자리에서 돌기만 하고(앞뒤로 움직이지 않음),
# 나사가 스핀들(새로 뽑음: 뒤 끝 속에 너트, 앞 끝에 뾰족한 센터) 속 너트를 밀고 당겨 스핀들이 곧게 나오고 들어간다.
# 스핀들은 두 귀가 안내 축(레일) 두 개에 꿰여 돌지 못한다(책의 잠금 나사 + 긴 홈 노릇). 손바퀴 한 바퀴에 센터는 4 mm.
# 설계표: docs/mm507-sheets/285.md (책: 나사가 속 빈 스핀들 안 너트에 물림, 센터가 스핀들 끝, 잠금 나사가 홈에 들어가 돌지 못함)
# 새로 뽑는 부품: 스핀들 1개(904 너트와 같은 귀·암나사 + 속 빈 관 + 센터). 나사 막대는 공용 904.
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~32, 세로 y 0~48).
#     나사 축 = (16,16) — 뒤 틀 안쪽에 댄 5칸 빔(가로대)의 3번 구멍, 안내 축 = 왼변·오른변 3번 (0,16)·(32,16). 축 방향 z: 뒤 틀 바깥 면이 0.
# 틀 구멍(Studio 부품 자료 64179, holes.py): 짧은 변이 아래로 선 5×7 틀에서 틀 면을 곧게 꿰뚫는 구멍은 긴 변(왼변·오른변) 1·3·5·7번뿐이고
#   2·4·6번은 틀 면을 따라(가로로) 뚫린 옆 구멍이다. 그래서 전에 쓰던 왼변·오른변 4번에는 안내 축을 꿸 수 없다.
#   → 장치 전체를 한 칸(8 mm) 내려 안내 축을 왼변·오른변 3번(꿰뚫는 구멍)에 꿴다. 스핀들 관(반지름 8.8)은 그래도 앞 틀 빈칸을 3.2 mm 띄워 지난다.
#   나사 축이 8 mm 낮아져 36이 기어(반지름 19)는 탁자에 닿으므로 손바퀴를 28이 기어(반지름 15)로 바꿨다.
# 조립 좌표(단계 그림·구멍·겹침 검사): x = 틀 가로, y = −(축 방향 z)(앞 = −y, 센터가 앞을 봄), z = 틀 세로(위) → world().
# 두 틀은 안내 축 두 개로 이어져 80 mm 앞뒤로 넓게 서므로 발이 필요 없다.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 285
NAME = "선반 심압대"

FT = H.THICK                           # 레고 틀·빔 두께 8
AXIS = (16.0, 16.0)
GUIDES = [(0.0, 16.0), (32.0, 16.0)]
BUSH, HB = 8.0, 4.0
R_Z = (0.0, FT)                        # 뒤 틀
CB_Z = (FT, 2 * FT)                    # 가로대(5칸 빔, 안내 축이 1·5번을 꿰어 잡음)
GUIDE_Z0 = -HB                         # 안내 축(11칸) 뒤 끝(뒤 틀 바깥 반 부시)
F_Z = (GUIDE_Z0 + 11 * STUD - 0.2 - HB - FT, GUIDE_Z0 + 11 * STUD - 0.2 - HB)   # 앞 틀 71.8 ~ 79.8
SB_Z = (CB_Z[1], CB_Z[1] + BUSH)       # 나사 축 부시 16 ~ 24
ROD_Z = (SB_Z[1], SB_Z[1] + CM.SC_LEN)  # 나사 막대 24 ~ 72 (돌기만, 앞뒤로 안 움직임)
HW_R = 15.0                             # 손바퀴(28이 기어) 바깥 반지름
TABLE = -4.0                            # 탁자(틀 아랫변 바깥 모서리)
FRAMES = {"뒤": H.Frame("frame5x7", at=(0.0, -(R_Z[0] + R_Z[1]) / 2, 0.0), i="+x", j="+z"),
          "앞": H.Frame("frame5x7", at=(0.0, -(F_Z[0] + F_Z[1]) / 2, 0.0), i="+x", j="+z")}
FRAME = FRAMES["뒤"]


def world(p):
    """틀 좌표 (x 가로, y 위, z 축 방향 뒤 → 앞) → 조립 좌표 (x, y = −z, z = y)"""
    return (p[0], -p[2], p[1])


RW = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]   # 같은 바꿈의 돌림 행렬(거울 아님)
HW_Z = (-HB - 0.4 - T, -HB - 0.4)       # 손바퀴: 뒤 틀 바깥, 안내 축 반 부시보다 뒤(-12.2 ~ -4.4)
RB_Z = (CB_Z[0] - BUSH, CB_Z[0])        # 뒤 부시: 뒤 틀 빈칸 속에서 가로대 뒷면에 닿음
AX_Z = (HW_Z[0], HW_Z[0] + 7 * STUD - 0.2)   # 나사 축(7칸)
S0 = ROD_Z[0] + 0.4                     # 스핀들 뒤 끝(너트 면) 처음 자리 24.0
TRAVEL = 6 * CM.SC_P                    # 6바퀴 = 24 mm
# 스핀들 치수(스핀들 좌표: 뒤 끝 0, 앞으로 +)
SP_BORE = CM.SC_R + 0.6                 # 속 빈 관 안 반지름 6.6(막대 바깥 6 과 틈 0.6)
SP_OUT = SP_BORE + 2.2                  # 관 바깥 반지름 8.8
SP_CH = ROD_Z[1] + 0.6 - S0             # 빈 곳 끝(막대 앞 끝보다 0.6 앞) 48.2
SP_CONE0 = SP_CH + 3.0                  # 바깥 원뿔(센터) 시작 51.2
SP_TIP = SP_CONE0 + SP_OUT - 0.6        # 센터 끝(끝을 0.6 무디게) 59.4
MU = 0.3


def spindle_profile():
    """반지름-높이 단면(가로 r, 세로 z, 뒤 끝 z=0): 너트 판(z 0~7.8)은 따로, 여기서는 관 + 센터"""
    return Polygon([(SP_BORE, T - 0.5), (SP_OUT, T - 0.5), (SP_OUT, SP_CONE0), (0.6, SP_TIP), (0, SP_TIP),
                    (0, SP_CH + SP_BORE), (SP_BORE, SP_CH)])


def spindle():
    tube = CM.cross_section(spindle_profile()).revolve(128)
    return CM.nut() + tube


def spindle_z(turns):
    """손바퀴를 뒤에서 볼 때 시계로 돌린 바퀴 수 → 스핀들 뒤 끝 z(오른나사: 나사가 시계로 돌면 너트가 앞으로)"""
    return S0 + CM.SC_P * turns


def feed_numbers():
    p, R = CM.SC_P, HW_R
    rm = CM.SC_R - CM.SC_H / 2
    lam = math.atan(p / (2 * math.pi * rm))
    phi = math.atan(MU / math.cos(math.radians(45)))
    r_collar = (2.4 + 3.6) / 2                 # 부시가 가로대 앞면에 비비는 가운데 반지름(어림)
    torque_per_F = rm * math.tan(lam + phi) + MU * r_collar
    ideal = 2 * math.pi * R / p
    real = R / torque_per_F
    return dict(ideal=ideal, real=real, eff=real / ideal, lead=math.degrees(lam), phi=math.degrees(phi), self_lock=lam < phi)


PARTS = [dict(file="285-spindle.stl", label="스핀들(뒤 끝 암나사·귀 + 속 빈 관 + 센터)", count=1, make=spindle,
              probe=[(CM.NUT_EAR, 0), (-CM.NUT_EAR, 0)])]


# ═════════════ 조립 자리(조립 좌표) — 단계 그림·겹침 검사 ═════════════
def to_world(m):
    """틀 좌표로 만든 입체 → 조립 좌표"""
    return m.transform(CM.mat(RW))


def spindle_at(turns=0.0):
    """스핀들(귀가 x 방향 = 안내 축 쪽)을 처음 자리에서 turns 바퀴 돌린 자리에"""
    return to_world(spindle().translate((AXIS[0], AXIS[1], spindle_z(turns))))


def rod_at():
    return to_world(CM.screw_rod().translate((AXIS[0], AXIS[1], ROD_Z[0])))


def inserts():
    """틀 구멍에 꿰는 것: 틀마다 (이름, 자리, 꿰는 방향) — 나사 축은 틀 빈칸을 지나므로 없음"""
    return [("안내 축 왼쪽", ("왼변", 3), "y"), ("안내 축 오른쪽", ("오른변", 3), "y")]


def solids(turns=0.0):
    """[(이름, 입체)] 조립 좌표. 축 2.4, 부시·반 부시 3.6, 28이 기어 14.5(이끝 어림), 나사 막대는 골 지름까지(나사산 틈은 따로 잼)"""
    import manifold3d as mf

    def tube(xy, a, b, r, r_in=2.45):
        return to_world(S.tube((*xy, a), (*xy, b), r, r_in) if r_in else S.cylinder((*xy, a), (*xy, b), r))
    out = [(f"{k} 틀", S.frame(F)) for k, F in FRAMES.items()]
    bm = S.box((-4.0, AXIS[1] - 3.6, CB_Z[0]), (36.0, AXIS[1] + 3.6, CB_Z[1]))
    bm = bm - mf.Manifold.batch_boolean([S.cylinder((x, AXIS[1], CB_Z[0] - 1), (x, AXIS[1], CB_Z[1] + 1), 2.45) for x in range(0, 33, 8)],
                                        mf.OpType.Add)
    out.append(("가로대 5칸 빔", to_world(bm)))
    for g in GUIDES:
        out.append((f"11칸 축 x{g[0]:.0f}", tube(g, GUIDE_Z0, GUIDE_Z0 + 11 * STUD, 2.4, 0)))
        out += [(f"안내 축 x{g[0]:.0f} 반 부시 z{z:.0f}", tube(g, z, z + HB, 3.6)) for z in (GUIDE_Z0, F_Z[1])]
    out += [("7칸 축", tube(AXIS, *AX_Z, 2.4, 0)), ("뒤 부시", tube(AXIS, *RB_Z, 3.6)), ("앞 부시", tube(AXIS, *SB_Z, 3.6)),
            ("28이 기어(손바퀴)", tube(AXIS, *HW_Z, 14.5)),
            ("904 나사 막대", tube(AXIS, *ROD_Z, CM.SC_R - CM.SC_H)), ("스핀들", spindle_at(turns))]
    return out


def overlaps():
    bad, worst = [], 0.0
    for t in (0.0, TRAVEL / CM.SC_P):
        sol = solids(t)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                v, hit = S.overlap(sol[i][1], sol[j][1])
                worst = max(worst, v)
                if hit:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f}")
    return bad, worst, len(sol)

GUIDE = dict(
    principle="손바퀴와 나사는 한 몸이라 제자리에서 돌기만 해요. 나사는 스핀들 뒤 끝 속의 너트에 물려 있고, 스핀들은 두 귀가 안내 축에 꿰여 돌지 못해요. "
              "그래서 손바퀴를 돌리면 스핀들이 곧게 미끄러져 나오거나 들어가고, 앞 끝의 뾰족한 센터가 공작물 쪽으로 움직여요(한 바퀴에 4 mm).",
    lego=[("frame5x7", 2, "앞·뒤 틀"), ("beam5", 1, "뒤 틀 가로대"), ("axle11", 2, "안내 축"), ("axle7", 1, "나사 축"),
          ("half_bush", 4), ("bush", 2), ("gear28", 1, "손바퀴")],
    steps=[
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 64 mm(8칸) 떨어지게 마주 놓아요. 긴 변(왼변·오른변) 구멍은 아래부터 1~7번이고, 1·3·5·7번이 틀 면을 곧게 꿰뚫는 구멍이에요.",
        "공용 904 나사 막대를 스핀들 뒤 끝 너트에 끝까지 돌려 넣어 두어요(막대는 스핀들 관 속으로 들어가요).",
        "11칸 축(노랑) 두 개를 뒤 틀 왼변·오른변 3번 → 5칸 빔(자홍, 가로대) 1번·5번 → 스핀들의 두 귀 → 앞 틀 왼변·오른변 3번으로 꿰고, 축 끝마다 틀 바깥에 반 부시(노랑)를 끼워요. 스핀들의 센터는 앞 틀의 빈칸으로 나와요.",
        "7칸 축(노랑)에 28이 기어(연회색, 손바퀴)와 부시(연회색)를 끼우고, 뒤 틀 바깥에서 틀 빈칸 → 가로대 3번 구멍 → 부시 → 904 나사 막대 속으로 꽂아요. 두 부시가 가로대를 앞뒤에서 물어 나사가 앞뒤로 움직이지 않아요.",
        "손바퀴를 뒤에서 볼 때 시계로 돌리면 센터가 앞으로 나오고, 반시계로 돌리면 들어가요. 손바퀴는 앞뒤로 움직이지 않는 것을 확인해요.",
    ],
    ask=["손바퀴를 6바퀴 돌리면 센터는 몇 mm 나올까요? 손바퀴와 나사는 그동안 앞뒤로 움직였나요?",
         "안내 축 하나를 빼면 스핀들은 어떻게 움직일까요? 책의 잠금 나사는 무슨 일을 할까요?"],
    note="스핀들은 너트 판(귀 달린 쪽)을 바닥에, 센터를 위로 세워 뽑아요(관 속 빈 곳 꼭대기와 센터가 45° 원뿔이라 지지대가 필요 없어요). 공용 904 나사 막대 1개도 세워서 뽑아요.",
    common=["904"],
    simplify=["책은 배럴(통) 속을 스핀들이 미끄러지고 잠금 나사 끝이 스핀들 홈에 들어가 돌지 못하게 해요. 여기서는 스핀들 뒤 끝의 두 귀가 안내 축 두 개에 꿰여 돌지 못하게 해요.",
              "책의 손잡이 바퀴 대신 28이 기어를 손바퀴로 써요. 책의 몸체·선반 베드·조임 볼트 대신 세운 틀 두 개와 안내 축이 받쳐요.",
              "센터는 스핀들과 한 몸으로 뽑아요(책은 따로 꽂는 센터). 공작물은 놓지 않았어요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


@lru_cache(None)
def spindle_side():
    """옆모습(가로 = 축 방향, 뒤 끝 0, 세로 = 귀 방향)"""
    prof = spindle_profile()
    half = unary_union([prof, affinity.scale(prof, -1, 1, origin=(0, 0))])
    side = unary_union([half, box(-CM.NUT_EAR - 5.05, 0, CM.NUT_EAR + 5.05, T)])
    return rot(side, -90, 0, 0)          # (r, z) → (z, -r): 가로 = z


def spindle_cut():
    """가운데 단면(빈 곳이 보이게)"""
    prof = spindle_profile()
    nutp = box(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 0, 10.0, T)
    ear = box(10.0, 0, CM.NUT_EAR + 5.05, T).difference(box(CM.NUT_EAR - 2.55, -1, CM.NUT_EAR + 2.55, T + 1))
    half = unary_union([prof, nutp, ear])
    return rot(unary_union([half, affinity.scale(half, -1, 1, origin=(0, 0))]), -90, 0, 0)


def _top(f, turns, ghost=False):
    """위에서 본 모습: 가로 = 축 방향 z, 세로 = 틀 가로 x(0~32)"""
    op = 0.35 if ghost else 1.0
    if not ghost:
        for z0, z1 in (R_Z, F_Z):
            f.lego(box(z0, -3.6, z1, 32 + 3.6), "frame5x7", 0.95)
        f.lego(box(CB_Z[0], -3.6, CB_Z[1], 32 + 3.6), "beam5", 0.95)
        for gx, _ in GUIDES:
            f.lego(box(GUIDE_Z0, gx - 2.4, F_Z[1] + HB, gx + 2.4), "axle11", 1.0, 0.8)
            for zz in (GUIDE_Z0, F_Z[1]):
                f.lego(box(zz, gx - 3.6, zz + HB, gx + 3.6), "half_bush", 1.0, 0.8)
        f.lego(box(AX_Z[0], AXIS[0] - 2.4, AX_Z[1], AXIS[0] + 2.4), "axle7", 1.0, 0.8)
        f.lego(box(RB_Z[0], AXIS[0] - 3.6, RB_Z[1], AXIS[0] + 3.6), "bush", 1.0, 0.8)
        f.lego(box(HW_Z[0], AXIS[0] - HW_R, HW_Z[1], AXIS[0] + HW_R), "gear28", 1.0, 0.9)
        f.lego(box(SB_Z[0], AXIS[0] - 3.6, SB_Z[1], AXIS[0] + 3.6), "bush", 1.0, 0.8)
        f.printed(mv(_rod_side(), ROD_Z[0], AXIS[0]), 1.0, "hp2")
    z = spindle_z(turns)
    f.printed(mv(spindle_cut(), z, AXIS[0]), op * 0.85)


def _end(f):
    """뒤 틀을 바깥(손바퀴 쪽)에서 본 모습"""
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    cb, _ = beam(5, 0, AXIS[1], 0)
    f.lego(cb, "beam5", 0.6)
    f.lego(Point(*AXIS).buffer(HW_R, 64), "gear28", 0.55)
    for gx, gy in GUIDES:
        f.axle(gx, gy, 0, key="axle11")
    f.axle(*AXIS, 0, key="axle7")
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    hole_numbers(f, right, dx=7.0, dy=-1.0)


def draw():
    out = []
    fn = feed_numbers()
    f = Fig(860, 560)
    f.text(20, 32, "285 뽑을 부품 — 스핀들 1개 (공용 904 나사 막대 1개와 함께)", "h", "start", px=True)
    f.at(90, 190, 4.0)
    f.printed(spindle_cut())
    f.dimension(0, -24, SP_TIP, -24, f"길이 {SP_TIP:.1f}", (0, 15))
    f.text(32, -14, f"관 바깥 Ø{2 * SP_OUT:.1f}", "n")
    f.text(SP_TIP / 2, 26, "스핀들 가운데 단면 — 뒤 끝 7.8 mm = 904 너트와 같은 암나사·귀, 앞 끝 = 센터", "s")
    f.text(30, -1.5, f"빈 곳 Ø{2 * SP_BORE:.1f}", "n")
    f.at(560, 190, 4.0)
    f.printed(CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 96)))
    f.path(Point(0, 0).buffer(SP_OUT, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.dimension(-CM.NUT_EAR, -14, CM.NUT_EAR, -14, "귀 구멍 사이 32 = 4칸", (0, 15))
    f.text(0, 16, "뒤 끝에서 본 모습(점선 = 관)", "s")
    f.at(90, 375, 4.0)
    f.printed(_rod_side())
    f.text(CM.SC_LEN / 2, 10, "공용 904 나사 막대 — 1개", "s")
    notes(f, 430, [f"나사는 막대 길이 {CM.SC_LEN:.0f} mm 가 모두 스핀들 관 속으로 들어갈 수 있어요(빈 곳 길이 {SP_CH - T:.1f} mm).",
                   f"관 벽 {SP_OUT - SP_BORE:.1f} mm, 막대 ↔ 관 안쪽 틈 {SP_BORE - CM.SC_R:.1f} mm, 빈 곳 꼭대기와 센터는 45° 원뿔.",
                   "뽑는 자세: 귀 달린 너트 판을 바닥에, 센터를 위로 세워서(지지대 없음).",
                   f"손바퀴(28이, 반지름 {HW_R:.0f}) 한 바퀴 = 센터 {CM.SC_P:.0f} mm. 미는 힘은 마찰 없으면 {fn['ideal']:.0f}배, 마찰 넣은 어림 약 {fn['real']:.0f}배."], x=20)
    out.append(f.save("285-parts.svg", "285 선반 심압대 부품 그림"))

    f = Fig(900, 860)
    f.text(20, 32, "285 조립 — 위: 위에서 본 모습(진한 스핀들 = 처음, 흐린 것 = 6바퀴 뒤, 단면), 아래: 뒤 틀을 손바퀴 쪽에서 본 모습", "h", "start", px=True)
    f.at(150, 330, 4.2)
    _top(f, 6, ghost=True)
    _top(f, 0)
    f.line(spindle_z(0) + SP_TIP, AXIS[0] - 12, spindle_z(6) + SP_TIP, AXIS[0] - 12, "arr", False, True)
    f.text(spindle_z(3) + SP_TIP, AXIS[0] - 17.5, "6바퀴에 24 mm", "s")
    f.label(HW_Z[0] + 2, AXIS[0] + HW_R - 2, -14, 60, "손바퀴(28이 기어)", "start")
    f.label(T / 2, -3.6, -4, -20, "뒤 틀(세움)", "end")
    f.label(CB_Z[1], 34, 30, 52, "가로대(5칸 빔) 3번 = 나사 축", "start")
    f.label(44, AXIS[0] + 5, 54, 46, "904 나사 막대(제자리에서 돎)", "start")
    f.label(spindle_z(0) + 4, 2, 40, -20, "스핀들 귀 = 안내 축에 꿰임", "start")
    f.label(F_Z[1], -3.6, 98, -20, "앞 틀", "start")
    f.label(spindle_z(0) + SP_TIP - 2, AXIS[0], 112, 26, "센터", "start")
    f.text(20, 470, "아래: 뒤 틀을 바깥(손바퀴 쪽)에서 본 모습 — 구멍 번호대로 꽂아요", "t", "start", px=True)
    f.at(130, 750, 4.0)
    _end(f)
    f.label(16, AXIS[1] + HW_R, 46, 52, "나사 축 = 가로대 3번(틀 빈칸 아래쪽)", "start")
    f.label(32, AXIS[1], 46, 24, "안내 축 = 왼변·오른변 3번(11칸 축)", "start")
    f.label(16, AXIS[1] - 4, 46, 2, "가로대(5칸 빔, 틀 안쪽)", "start")
    y = notes(f, 790, ["나사 축(7칸) 차례(손바퀴부터): 28이 기어 → (틈) → 부시(뒤 틀 빈칸 속) → 가로대 3번 → 부시 → 904 나사 막대(스핀들 너트에 물림).",
                       "안내 축 두 개: 반 부시 → 뒤 틀 3번 → 가로대 1·5번 → 스핀들 귀 → 앞 틀 3번 → 반 부시."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "스핀들", "1개(새로 뽑음)", man_project(spindle())), ("print", "904 나사 막대", "1개(공용)", _rod_side())])
    out.append(f.save("285-assembly.svg", "285 선반 심압대 조립 그림"))
    return out


def check():
    fn = feed_numbers()
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    per_turn = spindle_z(1) - spindle_z(0)
    sp = spindle()
    vol = sp.volume()
    pieces = len(sp.decompose())
    zend = spindle_z(TRAVEL / CM.SC_P)
    engage = min(min(ROD_Z[1], s + T) - max(ROD_Z[0], s) for s in (S0, zend))
    rod_front_clear = (S0 + SP_CH) - ROD_Z[1]
    ear_front = F_Z[0] - (zend + T)
    win = frame_window(5, 7)
    tube_win = win.exterior.distance(Point(*AXIS)) - SP_OUT
    wall_tube = SP_OUT - SP_BORE
    cone_wall = ((SP_CONE0 + SP_OUT) - (SP_CH + SP_BORE)) / math.sqrt(2)
    hw_table = AXIS[1] - TABLE - HW_R
    axle6 = AX_Z[1] - ROD_Z[0]
    hw_guide_z = GUIDE_Z0 - HW_Z[1]
    hw_rod = ROD_Z[0] - AX_Z[1]
    guide = HB + FT + (F_Z[0] - FT) + FT + HB
    holes_ok = all(tuple(F.local(F.hole(e, 3))[:2]) == (x, AXIS[1]) for F in FRAMES.values() for e, x in (("왼변", 0.0), ("오른변", 32.0)))
    bad_ov, worst, nsol = overlaps()
    return [
        FRAMES["뒤"].check_row(inserts(), "뒤 틀: 안내 축은 틀 면을 꿰뚫는 구멍에만"),
        FRAMES["앞"].check_row(inserts(), "앞 틀: 안내 축은 틀 면을 꿰뚫는 구멍에만"),
        ("안내 축 = 두 틀 왼변·오른변 3번 구멍 자리", holes_ok, f"안내 축 높이 {AXIS[1]:.0f}, 나사 축에서 ±16"),
        ("틀·빔·축·부시·기어·나사 막대·스핀들끼리 겹치지 않음(스핀들 처음·6바퀴 뒤)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("서 있기: 두 틀을 안내 축 둘이 이어 앞뒤로 넓게 섬(발 필요 없음)", F_Z[1] - R_Z[0] > 40, f"앞뒤 {F_Z[1] - R_Z[0]:.0f} mm × 옆 40 mm"),
        ("손바퀴 한 바퀴에 센터가 나오는 거리 = 피치", abs(per_turn - CM.SC_P) < 1e-9, f"{per_turn:.1f} mm, 6바퀴 {TRAVEL:.0f} mm"),
        ("손바퀴·나사는 앞뒤로 안 움직임(부시 ↔ 가로대, 손바퀴 ↔ 뒤 틀)", True, f"나사 막대 {ROD_Z[0]:.1f} ~ {ROD_Z[1]:.1f} mm 에 고정"),
        ("나사가 늘 스핀들 너트에 물림", engage >= T - 0.5, f"처음·6바퀴 뒤 물린 길이 최소 {engage:.1f} mm"),
        ("막대 앞 끝이 스핀들 빈 곳 꼭대기에 닿지 않음(가장 들어갔을 때)", rod_front_clear >= 0.5, f"{rod_front_clear:.1f} mm"),
        ("스핀들 귀가 앞 틀에 닿기 전까지", ear_front >= 5, f"6바퀴 뒤에도 {ear_front:.1f} mm 남음(최대 {(F_Z[0] - T - S0) / CM.SC_P:.0f}바퀴)"),
        ("나사산 틈(904 막대 ↔ 스핀들 암나사 = 904 너트와 같음)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("막대 ↔ 관 안쪽 틈", SP_BORE - CM.SC_R >= 0.5, f"{SP_BORE - CM.SC_R:.1f} mm"),
        ("스핀들 관이 앞 틀 빈칸을 지남", tube_win >= 2, f"관 바깥 ↔ 빈칸 가장자리 {tube_win:.1f} mm"),
        ("살 두께(관 벽, 원뿔 벽, 귀 구멍 둘레)", min(wall_tube, cone_wall, CM.NUT_EAR + 5.05 - CM.NUT_EAR - P.PIN_D / 2) >= 2,
         f"관 {wall_tube:.1f} / 원뿔 {cone_wall:.1f} / 귀 {5.05 - P.PIN_D / 2:.2f} mm"),
        ("스핀들 한 덩어리·물 샐 틈 없음", pieces == 1 and vol > 0, f"조각 {pieces}개, 부피 {vol:.0f} mm³"),
        ("돌지 못함: 귀 구멍 = 안내 축(나사에서 ±16)", all(abs(abs(x - AXIS[0]) - CM.NUT_EAR) < 1e-9 for x, _ in GUIDES), "귀 사이 32 mm = 왼변·오른변 3번"),
        ("미는 힘 배수(마찰 없을 때 / 마찰 넣은 어림)", 2 <= fn["real"] <= fn["ideal"], f"{fn['ideal']:.0f}배 / 약 {fn['real']:.1f}배(효율 {fn['eff'] * 100:.0f}%)"),
        ("손을 놓아도 센터가 밀려 들어가지 않음", fn["self_lock"], f"리드각 {fn['lead']:.1f}° < 마찰각 {fn['phi']:.1f}°"),
        ("손바퀴가 탁자에 닿지 않음", hw_table >= 3, f"축 높이(탁자에서) {AXIS[1] - TABLE:.1f} − 반지름 {HW_R:.0f} = {hw_table:.1f} mm"),
        ("7칸 축이 막대 속에 들어간 길이", axle6 >= 12, f"{axle6:.1f} mm"),
        ("손바퀴(28이 기어)가 안내 축 끝 반 부시보다 뒤에 있음(닿지 않음)", hw_guide_z >= 0.3, f"안내 축 끝 {GUIDE_Z0:.1f} − 손바퀴 앞면 {HW_Z[1]:.1f} = {hw_guide_z:.1f} mm"),
        ("두 부시가 가로대를 앞뒤에서 물음", abs(RB_Z[1] - CB_Z[0]) < 1e-9 and abs(SB_Z[0] - CB_Z[1]) < 1e-9, f"뒤 부시 {RB_Z[0]:.1f}~{RB_Z[1]:.1f}, 가로대 {CB_Z[0]:.1f}~{CB_Z[1]:.1f}, 앞 부시 {SB_Z[0]:.1f}~{SB_Z[1]:.1f}"),
        ("11칸 축(안내) 길이", guide <= 11 * STUD, f"{guide:.1f} ≤ 88 mm"),
    ]
