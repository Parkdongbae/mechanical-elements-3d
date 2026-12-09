# -*- coding: utf-8 -*-
"""그림으로 보는 조립 단계 만들기: mNNN.py → public/mm507/make/steps/NNN/{NNN.ldr.zip, steps.json, step-01.webp …}

  python scripts/make507/steps/build_steps.py 031            # ldr·steps.json 만들고 그림까지 찍기
  python scripts/make507/steps/build_steps.py 031 --no-render
  python scripts/make507/steps/build_steps.py 031 --render-only   # 그림만 다시(VIEW·단계 view·FIT_SKIP 고친 것은 반영)
  python scripts/make507/steps/build_steps.py 031 --serve    # 그림 화면을 브라우저로 직접 보기(서버만 띄움, Ctrl+C 로 끔)

그림은 render.html(three.js LDrawLoader)을 머리 없는 크롬으로 열어 찍는다. 부품 모양은 Studio 2.0 의 LDraw 부품 자료를
그대로 읽는다(읽기만 함). 작은 서버를 이 스크립트 안에서 띄웠다가 다 찍으면 끈다.

파일 둘:
- 그림 찍기용 ldr(출력 부품 면을 그대로, 좌표 소수 셋째 자리) — 임시 폴더(%TEMP%/mm507-steps/NNN/NNN.ldr)에만 둔다.
- 내려받기용 NNN.ldr.zip(배포 폴더) — 좌표를 0.25 LDU(0.1 mm) 눈금으로, 압축해서 300 KB 를 넘으면 출력 부품의 꼭짓점을 모아 면 수를 줄인다.
그림은 PNG 로 받아 WebP(품질 82)로 저장한다.
"""
import argparse
import base64
import hashlib
import importlib
import io
import json
import math
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import zipfile
from collections import Counter
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PUBLIC = ROOT / 'public'
MAKE = PUBLIC / 'mm507' / 'make'
sys.path[:0] = [str(HERE), str(HERE.parent), str(HERE.parent / 'items')]

import ldraw as L  # noqa: E402
import holes as HO  # noqa: E402
import lego_colors as LC  # noqa: E402

CHROME = os.environ.get('CHROME', 'C:/Program Files/Google/Chrome/Application/chrome.exe')
W, H = 1200, 900
CACHE = pathlib.Path(tempfile.gettempdir()) / 'mm507-steps'
IMG_EXT = 'webp'
WEBP_Q = 82
ZIP_MAX = 300_000                         # 내려받기 zip 목표(바이트)
DL_STEP = 0.25                            # 내려받기용 좌표 눈금(LDU) = 0.1 mm
DL_CELLS = (None, 0.15, 0.25, 0.35, 0.5, 0.7, 1.0)   # 넘치면 차례로(꼭짓점 모으기 칸 mm)


def render_dir(no, out):
    """그림 찍기용 ldr 를 둘 임시 폴더(번호·결과 폴더마다 따로)"""
    p = f'{no:03d}'
    out = pathlib.Path(out).resolve()
    tag = p if out == (MAKE / 'steps' / p).resolve() else f'{p}-{hashlib.md5(str(out).encode()).hexdigest()[:8]}'
    d = CACHE / tag
    d.mkdir(parents=True, exist_ok=True)
    return d


def _names(part):
    """MESH·HOOK·FIT_SKIP 에서 이 부품을 가리킬 수 있는 이름들: 키, 출력 부품 이름, L.tag 이름표"""
    s = set()
    for k in ('key', 'name', 'tag'):
        if part.get(k):
            s.add(part[k])
    return s


def _pairs(M):
    """mNNN 의 MESH(물리는 기어 짝)·HOOK(고무줄·끈이 걸리는 핀) + 단계별 mesh=·hook= → 겹침 검사에서 뺄 이름 짝"""
    out = set()
    for src in [getattr(M, 'MESH', []), getattr(M, 'HOOK', [])] + [st.get('mesh', []) + st.get('hook', []) for st in M.STEPS]:
        for a, b, *_ in src:
            out.add(frozenset((a, b)))
    return out


def _walk(M):
    """단계 → [(단계 번호, 부품, 그림 화면 부품 수)] — 두 부품 한 벌(회전판·작은 바퀴)은 그림 화면에서 둘"""
    for si, st in enumerate(M.STEPS, 1):
        if not st['add']:
            raise SystemExit(f'{si}단계에 새 부품이 없어요')
        for part in st['add']:
            n = len(L.part_files(part['key'])) if part['kind'] == 'lego' and part['key'] in L.PART_FILE else 1
            yield si, part, n


def _layout(M):
    """단계별 부품 번호(idx)와 배율에서 뺄 부품 번호(nofit)"""
    skip = set(getattr(M, 'FIT_SKIP', []))
    idx, ids, nofit = 0, {}, []
    for si, part, n in _walk(M):
        r = list(range(idx, idx + n))
        ids.setdefault(si, []).extend(r)
        if part.get('fit') is False or (_names(part) & skip):
            nofit += r
        idx += n
    return ids, nofit, idx


# ═════════════ 모델 → ldr ═════════════
def build(no, out=None):
    p = f'{no:03d}'
    M = importlib.import_module(f'm{p}')
    G = importlib.import_module(f'n{p}').GUIDE
    out = pathlib.Path(out) if out else MAKE / 'steps' / p
    out.mkdir(parents=True, exist_ok=True)

    # 출력 부품 메시
    meshes = {}
    for name, spec in M.PRINTS.items():
        t = time.time()
        meshes[name] = spec['make']()
        print(f'  출력 부품 {name}: 삼각형 {len(meshes[name].faces)}개, {time.time() - t:.1f}초')

    # 본문(부품 줄) — 그림용·내려받기용이 같다. ldr 안의 글은 ASCII 로만(Studio 가 한글을 깨뜨릴 수 있음)
    body = [f'0 FILE {p}.ldr', f'0 MM507 {p}', f'0 Name: {p}.ldr', '0 Author: make507 build_steps.py',
            '0 !LDRAW_ORG Unofficial_Model', '']
    used_print, shapes = [], []              # shapes: (dat 이름, 메시)
    steps_json, placed = [], []
    ids, nofit, count = _layout(M)
    cur = 0
    cnt, prints = Counter(), Counter()
    for si, part, _ in _walk(M):
        if si != cur:
            if cur:
                body.append('0 STEP')
            cur = si
        pos = L.origin_ldu(part)
        if part['kind'] == 'lego':
            key = part['key']
            if key not in L.PART_FILE:
                raise SystemExit(f'Studio 부품 자료에 없는 부품: {key}' + (f' — {L.MISSING[key]}' if key in L.MISSING else
                                                                   ' (ldraw.py PART_FILE 에 없음 — 고치지 말고 보고)'))
            for f, col in L.part_files(key):
                if not L.exists(f):
                    raise SystemExit(f'Studio 부품 자료에 없는 부품: {key} → {f}')
                body.append(L.line1(col, pos, part['m'], f))
            cnt[(si, L.COUNT_AS.get(key, key))] += 1
        elif part['kind'] == 'print':
            spec = M.PRINTS[part['name']]
            body.append(L.line1(L.PRINT_COLOR, L.to_ldu(part['pos']), part['m'], spec['dat']))
            prints[(si, part['name'])] += 1
            if part['name'] not in used_print:
                used_print.append(part['name'])
        else:                                   # 고무줄·끈·추(L.band·L.band3d·L.band8·L.string·L.weight)
            kind = part.get('shape') or ("band" if part["key"] else "string")
            dat = f'mm507-{p}-{kind}-{len(shapes) + 1}.dat'
            shapes.append((dat, part['mesh'], part['color']))
            body.append(L.line1(part['color'], (0, 0, 0), np.eye(3), dat))
            if part['key']:
                cnt[(si, L.COUNT_AS.get(part['key'], part['key']))] += 1
        placed.append(dict(part, step=si))
    body.append('0 STEP')
    body.append('0 NOFILE')

    for si, st in enumerate(M.STEPS, 1):
        parts = [{'key': k, 'n': n} for (s, k), n in cnt.items() if s == si] + \
                [{'print': M.PRINTS[k]['stl'], 'label': M.PRINTS[k]['label'], 'icon': M.PRINTS[k]['icon'], 'n': n}
                 for (s, k), n in prints.items() if s == si]
        steps_json.append({'img': f'step-{si:02d}.{IMG_EXT}', 'text': st['text'], 'parts': parts,
                           'view': st.get('view'), 'idx': ids[si]})

    def assemble(**kw):
        lines = list(body)
        for name in used_print:
            spec = M.PRINTS[name]
            lines.append(f'0 FILE {spec["dat"]}')
            lines.append(L.mesh_to_dat(meshes[name], spec['dat'], spec['title'], edge_deg=spec.get('edge_deg', 30.0),
                                       edge=spec.get('edge'), lines=spec['lines']() if spec.get('lines') else (), **kw).rstrip('\n'))
            lines.append('0 NOFILE')
        for dat, mesh, col in shapes:
            lines.append(f'0 FILE {dat}')
            lines.append(L.mesh_to_dat(mesh, dat, 'MM507 band or string (drawn)', edge_deg=89.0,
                                       step=kw.get('step')).rstrip('\n'))
            if not kw:                          # 그림 찍기용에만 윤곽 껍질(흰 바탕에서 흰 고무줄·끈이 보이게)
                lines += L.tri_lines(L.outline_mesh(mesh), L.outline_color(col))
            lines.append('0 NOFILE')
        return '\r\n'.join(lines) + '\r\n'

    # 그림 찍기용(임시 폴더)
    rdir = render_dir(no, out)
    (rdir / f'{p}.ldr').write_text(assemble(), encoding='ascii', newline='')
    # 내려받기용 zip(배포 폴더)
    t = time.time()
    for cell in DL_CELLS:
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
            z.writestr(f'{p}.ldr', assemble(step=DL_STEP, cell=cell))
        if len(buf.getvalue()) <= ZIP_MAX or not used_print:
            break
    (out / f'{p}.ldr.zip').write_bytes(buf.getvalue())
    for old in [out / f'{p}.ldr'] + list(out.glob('step-*.png')):
        old.unlink(missing_ok=True)
    dl = {'bytes': len(buf.getvalue()), 'cell': cell}
    print(f'  내려받기 {p}.ldr.zip {dl["bytes"] / 1e3:.0f} KB (꼭짓점 모으기 {cell or "안 함"} mm, {time.time() - t:.1f}초)')

    # ── 검사 ──
    total, want = Counter(), Counter()
    for (s, k), n in cnt.items():
        total[k] += n
    for k, n, *_ in G['lego']:
        want[k] += n
    if total != want:
        raise SystemExit(f'준비물 개수가 GUIDE["lego"] 와 달라요: 단계 합 {dict(total)} / GUIDE {dict(want)}')
    warns = overlap_check(placed, M, meshes)
    for w in warns:
        print('  [겹침?]', w)

    data = {'no': no, 'ldr': f'{p}.ldr.zip', 'size': [W, H], 'view': M.VIEW, 'count': count, 'nofit': nofit,
            'steps': steps_json, 'after': list(getattr(M, 'AFTER', [])), 'warn': warns, 'download': dl}
    (out / 'steps.json').write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'  단계 {len(steps_json)}개, 부품 {count}개 → {out}')
    return out, data


def refresh(no, out, data):
    """--render-only: mNNN 의 VIEW·단계 view·FIT_SKIP·L.nofit 을 steps.json 에 다시 넣는다(부품·글은 그대로)"""
    M = importlib.import_module(f'm{no:03d}')
    if len(M.STEPS) != len(data['steps']):
        return None
    ids, nofit, count = _layout(M)
    if count != data['count']:
        return None
    data['view'] = M.VIEW
    data['nofit'] = nofit
    for s, st in zip(data['steps'], M.STEPS):
        s['view'] = st.get('view')
    (pathlib.Path(out) / 'steps.json').write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')
    return data


# ── 겹침 어림(PRD 6.2) ──
# 상자 부품끼리는 테두리 상자로 보되:
#   틀은 네 변 테두리 상자 넷(가운데 빈 곳은 비움), 구멍은 holes.py 표의 실제 방향,
#   기어는 이뿌리 원기둥(이끼리 물리는 것은 겹침이 아님), 빔은 구멍 칸마다 작은 상자(L·T·꺾인 빔의 빈 귀퉁이를 빼려고),
#   핀은 한쪽에 한 칸(7.8 mm)씩만 들어간다고 봄.
# 같은 축에 꿴 것, 축 부품이 다른 부품의 실제 구멍과 같은 축인 것, MESH·HOOK 으로 밝힌 짝은 뺀다.
# 고무줄·끈(L.band·L.string)은 검사하지 않는다. 고리 부품(부시·기어 …) ↔ 출력 부품은 입체로 본다.
AXIS_LOCAL = {k: 'XYZ'.index(a) for k, a in L.OWN_AXIS.items()}      # 축 하나로 정해지는 부품의 제 축
RING = {k for k, a in L.OWN_AXIS.items() if a == 'Z'}                  # 축에 꿰는 고리 부품(부시·기어·바퀴 …)
GEAR_Z = {'gear12': 12, 'gear12_bevel': 12, 'gear20': 20, 'gear20_bevel': 20, 'gear20_blue': 20, 'gear28': 28, 'gear36': 36}
PIN_STUDS = {'pin': 2, 'pin_free': 2, 'pin3': 3, 'pin3_free': 3, 'axle_pin': 2, 'axle_pin_free': 2, 'axle_pin3': 3,
             'pin3_bush': 3, 'pin3_bush_red': 3, 'joint_gray67': 3}
TOL = 0.25            # 이만큼 겹친 것은 봐줌(틀 두께 8 ↔ 출력 부품 7.8 의 차이 0.2 포함)


def root_r(key):
    """기어 이뿌리 반지름 mm(레고 기어 모듈 1: 피치 지름 = 이 수 mm, 이뿌리 = 피치 − 1.25)"""
    return GEAR_Z[key] / 2 - 1.25


def _ld2mm(pts):
    return np.asarray(pts) @ L.A * L.LDU          # A 는 직교 → 역행렬 = 전치


def _aabb(corners_mm):
    c = np.asarray(corners_mm)
    return c.min(0), c.max(0)


def _box_corners(lo, hi):
    return np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])


def frame_of(part):
    """놓인 틀 부품 → holes.Frame(제 X = 짧은 변 i, 제 Z = 긴 변 j)"""
    key = part['key']
    nx, ny = HO.size(key)
    u = L.A.T @ part['m'][:, 0]
    v = L.A.T @ part['m'][:, 2]
    c = np.asarray(part['pos'], float)
    at = c - HO.STUD * ((nx - 1) / 2 * u + (ny - 1) / 2 * v)
    return HO.Frame(key, at=at, i=u, j=v)


def _axis(part):
    if part['key'] in AXIS_LOCAL:
        d = part['m'][:, AXIS_LOCAL[part['key']]] @ L.A
        return np.array(part['pos'], float), d / np.linalg.norm(d)
    return None


def _boxes(part):
    """부품을 어림한 상자들(틀 좌표 mm 의 (lo, hi) 목록)"""
    key = part['key']
    pos = L.origin_ldu(part)
    if key in HO.FRAMES:
        F = frame_of(part)
        nx, ny, s, T = F.nx, F.ny, HO.STUD, HO.THICK
        X, Y = (nx - 1) * s, (ny - 1) * s
        if HO.FRAMES[key].get('rim_only'):
            rims = [((-s / 2, -s / 2), (X + s / 2, Y + s / 2))]
        else:
            rims = [((-s / 2, -s / 2), (s / 2, Y + s / 2)), ((X - s / 2, -s / 2), (X + s / 2, Y + s / 2)),
                    ((-s / 2, -s / 2), (X + s / 2, s / 2)), ((-s / 2, Y - s / 2), (X + s / 2, Y + s / 2))]
        out = []
        for (x0, y0), (x1, y1) in rims:
            out.append(_aabb([F.world(q) for q in _box_corners((x0, y0, -T), (x1, y1, 0))]))
        return out
    if key in GEAR_Z:
        c, d = _axis(part)
        lo, hi = L.part_bbox(L.main_file(key))
        h = float(hi[2] - lo[2]) * L.LDU / 2
        r = root_r(key)
        e = h * np.abs(d) + r * np.sqrt(np.clip(1 - d ** 2, 0, 1))
        return [(c - e, c + e)]
    bb = [L.part_bbox(f) for f, _ in L.part_files(key)]
    lo, hi = np.min([b[0] for b in bb], axis=0), np.max([b[1] for b in bb], axis=0)
    if key in PIN_STUDS:                                   # 핀: 한쪽에 한 칸(7.8)씩
        half = PIN_STUDS[key] * 7.8 / 2 / L.LDU
        lo, hi = lo.copy(), hi.copy()
        lo[0], hi[0] = max(lo[0], -half), min(hi[0], half)
    if key.startswith(('beam', 'tbeam', 'lbeam', 'bent')) and key != 'beam_tri':
        cells = {(round(c[0] / 5) * 5, round(c[2] / 5) * 5) for c, d in L.holes(L.main_file(key)) if abs(d[1]) > 0.9}
        if cells:
            out = []
            for X, Z in cells:
                q = _box_corners((X - 9, lo[1], Z - 9), (X + 9, hi[1], Z + 9))
                out.append(_aabb(_ld2mm(q @ part['m'].T + pos)))
            return out
    return [_aabb(_ld2mm(_box_corners(lo, hi) @ part['m'].T + pos))]


def _coaxial(a, b):
    if a is None or b is None:
        return False
    (pa, da), (pb, db) = a, b
    if abs(abs(da @ db) - 1) > 1e-6:
        return False
    v = pb - pa
    return np.linalg.norm(v - (v @ da) * da) < 0.5


def _holes_mm(part):
    """부품의 구멍들을 틀 좌표 mm 의 (점, 방향)으로 — 틀은 holes.py 표, 다른 부품은 Studio 부품 자료의 구멍 기본 도형"""
    if part['key'] in HO.FRAMES:
        return frame_of(part).holes_all()
    pos = L.origin_ldu(part)
    out = []
    for f, _ in L.part_files(part['key']):
        for c, d in L.holes(f):
            out.append(((part['m'] @ c + pos) @ L.A * L.LDU, (part['m'] @ d) @ L.A))
    return out


def _in_hole(ax, part):
    """축 부품(ax)이 part 의 실제 구멍 하나와 같은 축에 있으면 True — 틀의 「아랫변 3번」처럼 구멍 방향이 다른 곳을 잡아낸다"""
    return ax is not None and any(_coaxial(ax, h) for h in _holes_mm(part))


def _skip(a, b, pairs):
    """a·b 가 MESH·HOOK 에 밝힌 짝이면 True (짝의 두 이름이 같으면 같은 이름끼리)"""
    na, nb = _names(a), _names(b)
    for pr in pairs:
        x, y = (tuple(pr) * 2)[:2] if len(pr) == 1 else tuple(pr)
        if (x in na and y in nb) or (y in na and x in nb):
            return True
    return False


def _short(part):
    return f"{part.get('tag') or part['key']}({part['step']}단계, {tuple(round(v, 1) for v in part['pos'])})"


def overlap_check(placed, M, meshes):
    import manifold3d as mf
    warns = []
    pairs = _pairs(M)
    lego = [(q, _boxes(q), _axis(q)) for q in placed if q['kind'] == 'lego']
    for i in range(len(lego)):
        for j in range(i + 1, len(lego)):
            a, abx, aax = lego[i]
            b, bbx, bax = lego[j]
            best = None
            for alo, ahi in abx:
                for blo, bhi in bbx:
                    d = np.minimum(ahi, bhi) - np.maximum(alo, blo)
                    if (d > TOL).all() and (best is None or d.min() > best.min()):
                        best = d
            if best is None or _coaxial(aax, bax) or _skip(a, b, pairs):
                continue
            if _in_hole(bax, a) or _in_hole(aax, b):
                continue
            why = ''
            if a['key'] in HO.FRAMES or b['key'] in HO.FRAMES:
                why = ' — 틀의 그 자리에는 이 방향 구멍이 없음'
            elif a['key'] in GEAR_Z and b['key'] in GEAR_Z:
                why = ' — 두 기어의 이뿌리 원이 겹침(물리는 짝이면 MESH 에 적기)'
            warns.append(f"{_short(a)} ↔ {_short(b)} 겹침 {best.round(1).tolist()} mm{why}")
    # 고리 부품 ↔ 출력 부품: 입체로
    inst = []
    for q in placed:
        if q['kind'] != 'print':
            continue
        m = meshes[q['name']]
        if 'R' in q:
            m = m.copy()
            T4 = np.eye(4)
            T4[:3, :3], T4[:3, 3] = q['R'], q['pos']
            m.apply_transform(T4)
        inst.append((q, mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, np.float32),
                                            tri_verts=np.asarray(m.faces, np.uint32)))))
    for q, bxs, ax in lego:
        if q['key'] not in RING:
            continue
        p0, d = ax
        lo, hi = L.part_bbox(L.main_file(q['key']))
        length = float(hi[2] - lo[2]) * L.LDU - 0.3
        r = root_r(q['key']) if q['key'] in GEAR_Z else float(max(hi[0] - lo[0], hi[1] - lo[1])) * L.LDU / 2 * 0.95
        cyl = mf.Manifold.cylinder(length, r, r, 48) - mf.Manifold.cylinder(length, 2.6, 2.6, 24)
        cyl = cyl.translate((0, 0, -length / 2))
        u = np.cross(d, [1.0, 0, 0] if abs(d[0]) < 0.9 else [0, 1.0, 0])
        u /= np.linalg.norm(u)
        v = np.cross(d, u)
        R = np.column_stack([u, v, d])      # z → d
        cyl = cyl.transform([[*R[i], p0[i]] for i in range(3)])
        for pq, man in inst:
            if _skip(q, pq, pairs):
                continue
            vol = (cyl ^ man).volume()
            if vol > 0.5:
                warns.append(f"{_short(q)} ↔ 출력 부품 {pq['name']}({pq['step']}단계) 겹침 {vol:.1f} mm³")
    return warns


# ═════════════ 그림 찍기 ═════════════
_SEARCH = ('parts/', 'p/', 'UnOfficial/parts/', 'UnOfficial/p/')
_missing_logged = set()


def _gen_prim(bare):
    """Studio 자료에 없는 원뿔·고리 기본 도형(예: 48/11-48con28.dat)을 LDraw 규칙대로 만든다. 못 만들면 None"""
    m = re.fullmatch(r'(48/)?(\d+)-(\d+)(con|ring)(\d+)\.dat', bare)
    if not m:
        return None
    segs = 48 if m.group(1) else 16
    nseg = round(segs * int(m.group(2)) / int(m.group(3)))
    N = int(m.group(5))
    out = [f'0 Generated {m.group(4)} primitive {bare} (make507 build_steps.py)', f'0 Name: {bare}', '0 BFC CERTIFY CCW']

    def pt(r, y, k):
        a = 2 * math.pi * k / segs
        return f'{r * math.cos(a):.6g} {y} {r * math.sin(a):.6g}'
    for k in range(nseg):
        if m.group(4) == 'con':
            out.append(f'4 16 {pt(N + 1, 0, k)} {pt(N, 1, k)} {pt(N, 1, k + 1)} {pt(N + 1, 0, k + 1)}')
        else:
            out.append(f'4 16 {pt(N, 0, k)} {pt(N + 1, 0, k)} {pt(N + 1, 0, k + 1)} {pt(N, 0, k + 1)}')
    return '\n'.join(out) + '\n'


def _ldraw_path(rel):
    """/ldraw/… → Studio 부품 자료 파일. LDrawLoader 는 parts/·p/ 만 찾으므로, 없으면 UnOfficial/·p/48/ 에서도 찾는다
    (7×11 틀 39794 처럼 Studio 가 UnOfficial 에만 둔 부품, 11×19 판 39369 처럼 48/ 없이 부르는 원기둥).
    어디에도 없는 하위 파일은 원뿔·고리 기본 도형이면 만들어 주고, 아니면 빈 파일을 준다(부품 하나가 통째로 안 그려지는 것보다 나음)."""
    if rel.lower() == 'ldconfig.ldr':
        f = CACHE / 'LDConfig.ldr'
        src = L.LDRAW / 'LDConfig.ldr'
        if not f.exists() or f.stat().st_mtime < src.stat().st_mtime:
            CACHE.mkdir(parents=True, exist_ok=True)
            f.write_text(src.read_text(encoding='utf-8', errors='replace') + '\n' + '\n'.join(L.EXTRA_COLOURS) + '\n',
                         encoding='utf-8')
        return f
    f = L.LDRAW / rel
    if f.exists():
        return f
    low = rel.replace('\\', '/').lower()
    pre = next((x for x in ('parts/', 'p/', 'models/') if low.startswith(x)), None)
    if pre is None:
        return f
    bare = low[len(pre):]
    # 화면이 'parts/parts/s/…'·'p/parts/s/…' 처럼 앞말을 두 번 붙여 묻기도 함 → 앞말을 모두 떼고 찾는다
    while True:
        nxt = next((x for x in ('parts/', 'p/', 'models/', 'unofficial/parts/', 'unofficial/p/') if bare.startswith(x)), None)
        if nxt is None:
            break
        bare = bare[len(nxt):]
    alt = [s + bare for s in _SEARCH]
    if not bare.startswith('48/'):
        alt += ['p/48/' + bare, 'UnOfficial/p/48/' + bare]
    for a in alt:
        g = L.LDRAW / a
        if g.exists():
            return g
    gen = CACHE / 'gen' / bare.replace('/', '__')
    if not gen.exists():
        gen.parent.mkdir(parents=True, exist_ok=True)
        txt = _gen_prim(bare)
        gen.write_text(txt if txt else f'0 missing {bare} (empty, make507 build_steps.py)\n', encoding='ascii')
    if bare not in _missing_logged:
        _missing_logged.add(bare)
        print(f'  [자료에 없음] {rel} → {"만든 기본 도형" if _gen_prim(bare) else "빈 파일"}')
    return gen


def make_handler(no, out_dir, rdir):
    """서버 하나에 딸린 처리기(실행마다 따로 — 상태를 클래스끼리 나누지 않음)"""
    p = f'{no:03d}'
    steps_url = f'/mm507/make/steps/{p}/'

    class Handler(SimpleHTTPRequestHandler):
        done = threading.Event()
        log = []

        def log_message(self, *a):
            pass

        def translate_path(self, path):
            path = unquote(urlparse(path).path)
            if path.startswith('/ldraw/'):
                return str(_ldraw_path(path[len('/ldraw/'):]))
            if path.startswith('/node_modules/'):
                return str(ROOT / path.lstrip('/'))
            if path.startswith('/steps-tool/'):
                return str(HERE / path[len('/steps-tool/'):])
            if path == steps_url + f'{p}.ldr':          # 그림 찍기용 ldr 는 임시 폴더에서
                return str(rdir / f'{p}.ldr')
            if path.startswith(steps_url):              # 이 번호의 steps.json·그림은 출력 폴더(--out)에서
                return str(out_dir / path[len(steps_url):])
            return str(PUBLIC / path.lstrip('/'))

        def do_POST(self):
            u = urlparse(self.path)
            n = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(n)
            if u.path == '/save':
                name = parse_qs(u.query).get('name', [''])[0]
                if not re.fullmatch(r'step-\d\d\.(png|webp)', name):
                    self.send_error(400)
                    return
                raw = base64.b64decode(body.decode().split(',', 1)[1])
                save_img(raw, out_dir / name)
                print('  찍음', name)
            elif u.path == '/log':
                msg = body.decode('utf-8', 'replace')
                Handler.log.append(msg)
                print('  [화면]', msg)
            elif u.path == '/done':
                Handler.done.set()
            self.send_response(204)
            self.end_headers()

    return Handler


def save_img(png_bytes, path):
    """화면이 보낸 PNG → WebP(품질 82). PIL 의 WebP 가 없으면 색 수를 줄인 PNG 로(확장자도 .png)"""
    from PIL import Image, features
    im = Image.open(io.BytesIO(png_bytes)).convert('RGB')
    if path.suffix == '.webp' and features.check('webp'):
        im.save(path, 'WEBP', quality=WEBP_Q, method=6)
    else:
        im.quantize(256, method=Image.Quantize.MEDIANCUT).save(path.with_suffix('.png'), optimize=True)


def serve(no, out_dir):
    """빈 포트를 운영체제가 골라 주게(포트 0) 서버를 띄운다 — 여러 번호를 동시에 돌려도 포트가 겹치지 않음"""
    H_ = make_handler(no, pathlib.Path(out_dir), render_dir(no, out_dir))
    srv = ThreadingHTTPServer(('127.0.0.1', 0), H_)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1], H_


def render(no, out_dir, timeout=300):
    p = f'{no:03d}'
    out_dir = pathlib.Path(out_dir)
    for f in list(out_dir.glob('step-*.png')) + list(out_dir.glob('step-*.webp')):
        f.unlink()
    if not (render_dir(no, out_dir) / f'{p}.ldr').exists():
        raise SystemExit('그림 찍기용 ldr 가 임시 폴더에 없어요 — --render-only 없이 다시 돌려 주세요')
    srv, port, H_ = serve(no, out_dir)
    prof = tempfile.mkdtemp(prefix=f'mm507-chrome-{p}-')      # 실행마다 새 임시 프로필(다른 크롬과 섞이지 않음)
    url = f'http://127.0.0.1:{port}/steps-tool/render.html?no={p}&save=1' + os.environ.get('STEPS_QS', '')
    cmd = [CHROME, '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
           f'--user-data-dir={prof}', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
           f'--window-size={W},{H}', '--hide-scrollbars', url]
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        ok = H_.done.wait(timeout)
    finally:
        # 자기가 띄운 크롬(과 그 자식 프로세스)만 끈다 — PID 로 나무째. 다른 크롬은 건드리지 않음
        if os.name == 'nt':
            subprocess.run(['taskkill', '/PID', str(proc.pid), '/T', '/F'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            proc.kill()
        try:
            proc.wait(10)
        except subprocess.TimeoutExpired:
            pass
        srv.shutdown()
        srv.server_close()
        for _ in range(10):                   # 크롬이 프로필 파일을 놓을 때까지 조금 기다렸다 지움
            time.sleep(0.5)
            shutil.rmtree(prof, ignore_errors=True)
            if not os.path.exists(prof):
                break
    if not ok:
        raise SystemExit(f'그림 찍기가 {timeout}초 안에 끝나지 않았어요')
    if any(m.startswith('오류') for m in H_.log):
        raise SystemExit('그림 화면에서 오류가 났어요(위 [화면] 줄 참고)')
    n = len(list(out_dir.glob('step-*.webp')) + list(out_dir.glob('step-*.png')))
    print(f'  그림 {n}장')
    return n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('no', type=int)
    ap.add_argument('--no-render', action='store_true')
    ap.add_argument('--serve', action='store_true')
    ap.add_argument('--render-only', action='store_true', help='부품·글은 그대로 두고 그림만 다시 찍기(VIEW·view·FIT_SKIP 은 다시 읽음)')
    ap.add_argument('--out', help='결과 폴더(기본 public/mm507/make/steps/NNN) — 시험으로 다른 곳에 만들 때')
    a = ap.parse_args()
    out = pathlib.Path(a.out).resolve() if a.out else MAKE / 'steps' / f'{a.no:03d}'
    if a.serve:
        srv, port, _ = serve(a.no, out)
        print(f'http://127.0.0.1:{port}/steps-tool/render.html?no={a.no:03d}&step=1  (Ctrl+C 로 끔)')
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            srv.shutdown()
        return
    data = None
    if a.render_only and (out / 'steps.json').exists() and (render_dir(a.no, out) / f'{a.no:03d}.ldr').exists():
        data = refresh(a.no, out, json.loads((out / 'steps.json').read_text(encoding='utf-8')))
        if data is None:
            print('  단계·부품이 바뀌어 처음부터 다시 만들어요')
    if data is None:
        out, data = build(a.no, out)
    if a.render_only or not a.no_render:
        n = render(a.no, out)
        if n != len(data['steps']):
            raise SystemExit(f'그림 수 {n} ≠ 단계 수 {len(data["steps"])}')


if __name__ == '__main__':
    main()
