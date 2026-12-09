# -*- coding: utf-8 -*-
"""그림으로 보는 조립 단계 만들기: mNNN.py → public/mm507/make/steps/NNN/{NNN.ldr, steps.json, step-01.png …}

  python scripts/make507/steps/build_steps.py 031            # ldr·steps.json 만들고 그림까지 찍기
  python scripts/make507/steps/build_steps.py 031 --no-render
  python scripts/make507/steps/build_steps.py 031 --serve    # 그림 화면을 브라우저로 직접 보기(서버만 띄움, Ctrl+C 로 끔)

그림은 render.html(three.js LDrawLoader)을 머리 없는 크롬으로 열어 찍는다. 부품 모양은 Studio 2.0 의 LDraw 부품 자료를
그대로 읽는다(읽기만 함). 작은 서버를 이 스크립트 안에서 띄웠다가 다 찍으면 끈다.
"""
import argparse
import base64
import importlib
import json
import os
import pathlib
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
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
import lego_colors as LC  # noqa: E402

CHROME = os.environ.get('CHROME', 'C:/Program Files/Google/Chrome/Application/chrome.exe')
W, H = 1200, 900


# ═════════════ 모델 → ldr ═════════════
def build(no):
    p = f'{no:03d}'
    M = importlib.import_module(f'm{p}')
    G = importlib.import_module(f'n{p}').GUIDE
    out = MAKE / 'steps' / p
    out.mkdir(parents=True, exist_ok=True)

    # 출력 부품 .dat
    dats, meshes = {}, {}
    for name, spec in M.PRINTS.items():
        t = time.time()
        mesh = spec['make']()
        meshes[name] = mesh
        dats[name] = L.mesh_to_dat(mesh, spec['dat'], spec['title'], edge_deg=spec.get('edge_deg', 30.0), edge=spec.get('edge'),
                                    lines=spec['lines']() if spec.get('lines') else ())
        print(f'  출력 부품 {name}: 삼각형 {len(mesh.faces)}개, {len(dats[name]) / 1e6:.2f} MB, {time.time() - t:.1f}초')

    # ldr 안의 글은 ASCII 로만(Studio 가 한글을 깨뜨릴 수 있음)
    lines = [f'0 FILE {p}.ldr', f'0 MM507 {p}', f'0 Name: {p}.ldr', '0 Author: make507 build_steps.py',
             '0 !LDRAW_ORG Unofficial_Model', '']
    used_print = []
    steps_json, idx, placed = [], 0, []
    for si, st in enumerate(M.STEPS, 1):
        if not st['add']:
            raise SystemExit(f'{si}단계에 새 부품이 없어요')
        ids, cnt, prints = [], Counter(), Counter()
        for part in st['add']:
            pos = L.to_ldu(part['pos'])
            if part['kind'] == 'lego':
                key = part['key']
                f = L.PART_FILE.get(key)
                if not f or not L.exists(f):
                    raise SystemExit(f'Studio 부품 자료에 없는 부품: {key} → {f}')
                lines.append(L.line1(L.color_of(key), pos, part['m'], f))
                cnt[key] += 1
            else:
                spec = M.PRINTS[part['name']]
                lines.append(L.line1(L.PRINT_COLOR, pos, part['m'], spec['dat']))
                prints[part['name']] += 1
                if part['name'] not in used_print:
                    used_print.append(part['name'])
            placed.append(dict(part, step=si))
            ids.append(idx)
            idx += 1
        lines.append('0 STEP')
        parts = [{'key': k, 'n': n} for k, n in cnt.items()] + \
                [{'print': M.PRINTS[k]['stl'], 'label': M.PRINTS[k]['label'], 'icon': M.PRINTS[k]['icon'], 'n': n} for k, n in prints.items()]
        steps_json.append({'img': f'step-{si:02d}.png', 'text': st['text'], 'parts': parts,
                           'view': st.get('view'), 'idx': ids})
    lines.append('0 NOFILE')
    for name in used_print:
        lines.append(f'0 FILE {M.PRINTS[name]["dat"]}')
        lines.append(dats[name].rstrip('\n'))
        lines.append('0 NOFILE')
    (out / f'{p}.ldr').write_text('\n'.join(lines) + '\n', encoding='ascii', newline='\r\n')

    # ── 검사 ──
    total = Counter()
    for s in steps_json:
        for q in s['parts']:
            if 'key' in q:
                total[q['key']] += q['n']
    want = Counter()
    for k, n, *_ in G['lego']:
        want[k] += n
    if total != want:
        raise SystemExit(f'준비물 개수가 GUIDE["lego"] 와 달라요: 단계 합 {dict(total)} / GUIDE {dict(want)}')
    warns = overlap_check(placed, M, meshes)
    for w in warns:
        print('  [겹침?]', w)

    data = {'no': no, 'ldr': f'{p}.ldr', 'size': [W, H], 'view': M.VIEW, 'count': idx,
            'steps': steps_json, 'after': list(getattr(M, 'AFTER', [])), 'warn': warns}
    (out / 'steps.json').write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'  {p}.ldr ({(out / f"{p}.ldr").stat().st_size / 1e6:.2f} MB), 단계 {len(steps_json)}개, 부품 {idx}개 → {out}')
    return out, data


# ── 겹침 어림(PRD 6.2): 상자 부품끼리는 테두리 상자(같은 축에 꿴 것은 뺌), 고리 부품 ↔ 출력 부품은 입체로 ──
AXIS_LOCAL = {'pin': 0, 'axle2': 0, 'axle3': 0, 'axle4': 0, 'axle5': 0, 'axle6': 0, 'axle7': 0, 'axle8': 0, 'axle9': 0, 'axle11': 0, 'axle12': 0,
              'bush': 2, 'half_bush': 2, 'gear12': 2}
RING = {'bush', 'half_bush', 'gear12'}


def _world(part):
    """상자 부품의 테두리 상자(틀 좌표 mm)와 축(점, 방향)"""
    lo, hi = L.part_bbox(L.PART_FILE[part['key']])
    corners = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
    pos = np.array(L.to_ldu(part['pos']))
    wl = corners @ part['m'].T + pos
    mm = wl @ L.A * L.LDU          # A 는 직교 → 역행렬 = 전치
    ax = None
    if part['key'] in AXIS_LOCAL:
        d = part['m'][:, AXIS_LOCAL[part['key']]] @ L.A
        ax = (np.array(part['pos']), d / np.linalg.norm(d))
    return mm.min(0), mm.max(0), ax


def _coaxial(a, b):
    if a is None or b is None:
        return False
    (pa, da), (pb, db) = a, b
    if abs(abs(da @ db) - 1) > 1e-6:
        return False
    v = pb - pa
    return np.linalg.norm(v - (v @ da) * da) < 0.5


def _holes_mm(part):
    """부품의 구멍들(Studio 부품 자료의 구멍 기본 도형)을 틀 좌표 mm 의 (점, 방향)으로"""
    pos = np.array(L.to_ldu(part['pos']))
    out = []
    for c, d in L.holes(L.PART_FILE[part['key']]):
        out.append(((part['m'] @ c + pos) @ L.A * L.LDU, (part['m'] @ d) @ L.A))
    return out


def _in_hole(ax, part):
    """축 부품(ax)이 part 의 실제 구멍 하나와 같은 축에 있으면 True — 틀의 「아랫변 3번」처럼 구멍 방향이 다른 곳을 잡아낸다"""
    return ax is not None and any(_coaxial(ax, h) for h in _holes_mm(part))


def overlap_check(placed, M, meshes):
    import manifold3d as mf
    warns = []
    lego = [(q, *_world(q)) for q in placed if q['kind'] == 'lego']
    for i in range(len(lego)):
        for j in range(i + 1, len(lego)):
            a, alo, ahi, aax = lego[i]
            b, blo, bhi, bax = lego[j]
            d = np.minimum(ahi, bhi) - np.maximum(alo, blo) - 0.15
            if (d <= 0).any() or _coaxial(aax, bax):
                continue
            if _in_hole(bax, a) or _in_hole(aax, b):
                continue
            why = ''
            if a['key'].startswith('frame') or b['key'].startswith('frame'):
                why = ' — 틀의 그 자리에는 이 방향 구멍이 없음'
            warns.append(f"{a['key']}({a['step']}단계, {tuple(round(v, 1) for v in a['pos'])}) ↔ "
                         f"{b['key']}({b['step']}단계, {tuple(round(v, 1) for v in b['pos'])}) 테두리 상자 겹침 {d.round(1).tolist()} mm{why}")
    mans = {k: mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, np.float32), tri_verts=np.asarray(m.faces, np.uint32)))
            for k, m in meshes.items()}
    for q, lo, hi, ax in lego:
        if q['key'] not in RING:
            continue
        p0, d = ax
        ext = (hi - lo)
        length = float(ext @ np.abs(d)) - 0.3
        r = float(max(ext[np.abs(d) < 0.5])) / 2 * 0.95
        cyl = mf.Manifold.cylinder(length, r, r, 48) - mf.Manifold.cylinder(length, 2.6, 2.6, 24)
        cyl = cyl.translate((0, 0, -length / 2))
        u = np.cross(d, [1.0, 0, 0] if abs(d[0]) < 0.9 else [0, 1.0, 0])
        u /= np.linalg.norm(u)
        v = np.cross(d, u)
        R = np.column_stack([u, v, d])      # z → d
        cyl = cyl.transform([[*R[i], p0[i]] for i in range(3)])
        for k, man in mans.items():
            v = (cyl ^ man).volume()
            if v > 0.5:
                warns.append(f"{q['key']}({q['step']}단계) ↔ 출력 부품 {k} 겹침 {v:.1f} mm³")
    return warns


# ═════════════ 그림 찍기 ═════════════
class Handler(SimpleHTTPRequestHandler):
    out_dir = None
    done = None
    log = []

    def log_message(self, *a):
        pass

    def translate_path(self, path):
        path = unquote(urlparse(path).path)
        if path.startswith('/ldraw/'):
            return str(L.LDRAW / path[len('/ldraw/'):])
        if path.startswith('/node_modules/'):
            return str(ROOT / path.lstrip('/'))
        if path.startswith('/steps-tool/'):
            return str(HERE / path[len('/steps-tool/'):])
        return str(PUBLIC / path.lstrip('/'))

    def do_POST(self):
        u = urlparse(self.path)
        n = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(n)
        if u.path == '/save':
            name = parse_qs(u.query).get('name', [''])[0]
            if not re.fullmatch(r'step-\d\d\.png', name):
                self.send_error(400)
                return
            b64 = body.decode().split(',', 1)[1]
            (self.out_dir / name).write_bytes(base64.b64decode(b64))
            print('  찍음', name)
        elif u.path == '/log':
            msg = body.decode('utf-8', 'replace')
            Handler.log.append(msg)
            print('  [화면]', msg)
        elif u.path == '/done':
            Handler.done.set()
        self.send_response(204)
        self.end_headers()


def _port():
    s = socket.socket()
    s.bind(('127.0.0.1', 0))
    p = s.getsockname()[1]
    s.close()
    return p


def serve(out_dir):
    Handler.out_dir = out_dir
    Handler.done = threading.Event()
    port = _port()
    srv = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, port


def render(no, out_dir, timeout=240):
    p = f'{no:03d}'
    for f in out_dir.glob('step-*.png'):
        f.unlink()
    srv, port = serve(out_dir)
    prof = tempfile.mkdtemp(prefix='mm507-chrome-')
    url = f'http://127.0.0.1:{port}/steps-tool/render.html?no={p}&save=1' + os.environ.get('STEPS_QS', '')
    cmd = [CHROME, '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
           f'--user-data-dir={prof}', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
           f'--window-size={W},{H}', '--hide-scrollbars', url]
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        ok = Handler.done.wait(timeout)
    finally:
        if os.name == 'nt':
            subprocess.run(['taskkill', '/PID', str(proc.pid), '/T', '/F'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            proc.kill()
        proc.wait(10)
        srv.shutdown()
        srv.server_close()
        time.sleep(0.5)
        shutil.rmtree(prof, ignore_errors=True)
    if not ok:
        raise SystemExit(f'그림 찍기가 {timeout}초 안에 끝나지 않았어요')
    if any(m.startswith('오류') for m in Handler.log):
        raise SystemExit('그림 화면에서 오류가 났어요(위 [화면] 줄 참고)')
    n = len(list(out_dir.glob('step-*.png')))
    print(f'  그림 {n}장')
    return n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('no', type=int)
    ap.add_argument('--no-render', action='store_true')
    ap.add_argument('--serve', action='store_true')
    ap.add_argument('--render-only', action='store_true', help='ldr·steps.json 은 그대로 두고 그림만 다시 찍기')
    a = ap.parse_args()
    if a.serve:
        out = MAKE / 'steps' / f'{a.no:03d}'
        srv, port = serve(out)
        print(f'http://127.0.0.1:{port}/steps-tool/render.html?no={a.no:03d}&step=1  (Ctrl+C 로 끔)')
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            srv.shutdown()
        return
    if a.render_only:
        out = MAKE / 'steps' / f'{a.no:03d}'
        data = json.loads((out / 'steps.json').read_text(encoding='utf-8'))
    else:
        out, data = build(a.no)
    if a.render_only or not a.no_render:
        n = render(a.no, out)
        if n != len(data['steps']):
            raise SystemExit(f'그림 수 {n} ≠ 단계 수 {len(data["steps"])}')


if __name__ == '__main__':
    main()
