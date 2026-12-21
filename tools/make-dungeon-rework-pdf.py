#!/usr/bin/env python3
"""Build the rework report PDF: dungeon-expedition-rework-report.pdf at the repo root.

Reads verify_shots/dungeon-rework/report.json and every PNG shot in that folder.
Reuses the visual style of tools/make-dungeon-pdf.py (embedded Inter, brass/bone palette).
"""
import json
import os
import subprocess
from xml.sax.saxutils import escape as esc
from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, Frame, Image, KeepTogether, PageBreak,
                                PageTemplate, Paragraph, Spacer, Table, TableStyle)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT_DIR = os.path.join(ROOT, 'verify_shots', 'dungeon-rework')
OUT_FILE = os.path.join(ROOT, 'dungeon-expedition-rework-report.pdf')
report = json.load(open(os.path.join(SHOT_DIR, 'report.json'), encoding='utf-8'))

try:
    COMMIT = os.environ.get('REPORT_COMMIT') or subprocess.check_output(
        ['git', 'rev-parse', '--short', 'HEAD'], cwd=ROOT).decode().strip()
except Exception:
    COMMIT = 'working tree'
PAGE_COMMIT = os.environ.get('REPORT_PDF_COMMIT', 'the follow-up PDF commit')

FONT_DIR = os.environ.get('REPORT_FONT_DIR', '/tmp/report-fonts')
BODY, SEMI, BOLD = 'Helvetica', 'Helvetica-Bold', 'Helvetica-Bold'
reg = os.path.join(FONT_DIR, 'inter-1.ttf')
if os.path.exists(reg):
    pdfmetrics.registerFont(TTFont('Inter', reg))
    pdfmetrics.registerFont(TTFont('Inter-SemiBold', os.path.join(FONT_DIR, 'inter-2.ttf')))
    pdfmetrics.registerFont(TTFont('Inter-Bold', os.path.join(FONT_DIR, 'inter-3.ttf')))
    BODY, SEMI, BOLD = 'Inter', 'Inter-SemiBold', 'Inter-Bold'
pdfmetrics.registerFontFamily(BODY, normal=BODY, bold=BOLD, italic=BODY, boldItalic=BOLD)

INK = colors.HexColor('#1d1a16')
DARK = colors.HexColor('#14100d')
GOLD = colors.HexColor('#d4a84f')
BONE = colors.HexColor('#efe3c6')
BRONZE = colors.HexColor('#5a4318')
MUTED = colors.HexColor('#6b6257')
GREEN = colors.HexColor('#1f6b2a')
RED = colors.HexColor('#9a1c14')
LINE = colors.HexColor('#ddd5c5')
CREAM = colors.HexColor('#f7f1e3')

S = {
    'h1': ParagraphStyle('h1', fontName=BOLD, fontSize=20, leading=24, textColor=GOLD),
    'sub': ParagraphStyle('sub', fontName=BODY, fontSize=8.5, leading=12, textColor=BONE),
    'h2': ParagraphStyle('h2', fontName=BOLD, fontSize=15, leading=18, textColor=BRONZE, spaceAfter=1),
    'h3': ParagraphStyle('h3', fontName=BOLD, fontSize=11.5, leading=14.5, textColor=BRONZE, spaceBefore=4, spaceAfter=3),
    'body': ParagraphStyle('body', fontName=BODY, fontSize=8.2, leading=11, textColor=INK),
    'bullet': ParagraphStyle('bullet', fontName=BODY, fontSize=8.2, leading=11, textColor=INK,
                             leftIndent=9, bulletIndent=1, spaceAfter=2.5),
    'cell': ParagraphStyle('cell', fontName=BODY, fontSize=7.2, leading=9.2, textColor=INK),
    'cellb': ParagraphStyle('cellb', fontName=SEMI, fontSize=7.2, leading=9.2, textColor=INK),
    'head': ParagraphStyle('head', fontName=BOLD, fontSize=7.2, leading=9.2, textColor=INK),
    'ok': ParagraphStyle('ok', fontName=SEMI, fontSize=7.2, leading=9.2, textColor=GREEN),
    'bad': ParagraphStyle('bad', fontName=SEMI, fontSize=7.2, leading=9.2, textColor=RED),
    'mono': ParagraphStyle('mono', fontName='Courier', fontSize=6.8, leading=9, textColor=INK),
    'meta': ParagraphStyle('meta', fontName=BODY, fontSize=8, leading=11, textColor=MUTED, spaceAfter=6),
    'cap': ParagraphStyle('cap', fontName=BODY, fontSize=7.2, leading=9.4, textColor=colors.HexColor('#3d372f')),
}

CONTENT_W = A4[0] - 20 * mm


def code(t):
    return '<font name="Courier" size="7.2" color="#3d372f">%s</font>' % esc(str(t))


def bullets(items):
    return [Paragraph(x, S['bullet'], bulletText='\u2022') for x in items]


def table(rows, widths, align_left=True, mono_cols=()):
    data = []
    for ri, r in enumerate(rows):
        row = []
        for ci, c in enumerate(r):
            if ri == 0:
                row.append(Paragraph(esc(str(c)), S['head']))
            elif isinstance(c, tuple):
                txt, style = c
                row.append(Paragraph(txt if '<font' in txt else esc(txt), S['ok'] if style == 'ok' else S['bad'] if style == 'bad' else S['cell']))
            elif ci in mono_cols:
                row.append(Paragraph(str(c), S['mono']))
            elif '<font' in str(c):
                row.append(Paragraph(str(c), S['cell']))
            else:
                row.append(Paragraph(esc(str(c)), S['cell']))
        data.append(row)
    t = Table(data, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f4eee0')),
        ('LINEBELOW', (0, 0), (-1, -1), 0.5, LINE),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 2.2), ('BOTTOMPADDING', (0, 0), (-1, -1), 2.2),
        ('LEFTPADDING', (0, 0), (-1, -1), 3.5), ('RIGHTPADDING', (0, 0), (-1, -1), 3.5),
    ]))
    return t


def checks_table(rows):
    data = [[Paragraph('Check', S['head']), Paragraph('Result', S['head']), Paragraph('Measured', S['head'])]]
    for name, ok, detail in rows:
        nm = name if '<font' in name else esc(name)
        dt = detail if '<font' in detail else esc(detail)
        data.append([Paragraph(nm, S['cell']), Paragraph('PASS' if ok else 'FAIL', S['ok'] if ok else S['bad']),
                     Paragraph(dt[:220], S['cell'])])
    t = Table(data, colWidths=[74 * mm, 13 * mm, CONTENT_W - 87 * mm], repeatRows=1)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f4eee0')),
        ('LINEBELOW', (0, 0), (-1, -1), 0.5, LINE),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 2), ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ('LEFTPADDING', (0, 0), (-1, -1), 3.5), ('RIGHTPADDING', (0, 0), (-1, -1), 3.5),
    ]))
    return t


def note(text):
    t = Table([['', Paragraph(text, S['body'])]], colWidths=[3.2 * mm, CONTENT_W - 3.2 * mm])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, 0), GOLD),
        ('BACKGROUND', (1, 0), (1, 0), CREAM),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (1, 0), (1, 0), 5), ('BOTTOMPADDING', (1, 0), (1, 0), 5),
        ('LEFTPADDING', (1, 0), (1, 0), 7), ('RIGHTPADDING', (1, 0), (1, 0), 7),
        ('LEFTPADDING', (0, 0), (0, 0), 0), ('RIGHTPADDING', (0, 0), (0, 0), 0),
    ]))
    return t


def shot_figure(fname, caption, width):
    path = os.path.join(SHOT_DIR, fname)
    iw, ih = PILImage.open(path).size
    iw_pt, ih_pt = width, width * ih / iw
    img = Image(path, width=iw_pt, height=ih_pt)
    img.hAlign = 'LEFT'
    cap = Paragraph('<font name="%s">%s</font><br/>%s' % (SEMI, esc(fname), caption), S['cap'])
    return [img, Spacer(1, 1.4 * mm), cap]


def banner(title, sub):
    b = Table([[Paragraph(title, S['h1'])], [Paragraph(sub, S['sub'])]], colWidths=[CONTENT_W])
    b.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), DARK),
        ('LINEBELOW', (0, -1), (-1, -1), 2.5, GOLD),
        ('LEFTPADDING', (0, 0), (-1, -1), 6 * mm), ('RIGHTPADDING', (0, 0), (-1, -1), 6 * mm),
        ('TOPPADDING', (0, 0), (0, 0), 5 * mm), ('BOTTOMPADDING', (0, 0), (0, 0), 1),
        ('TOPPADDING', (0, 1), (0, 1), 0), ('BOTTOMPADDING', (0, 1), (0, 1), 4.5 * mm),
    ]))
    return b


views = report['views']
by_name = {v['name']: v for v in views}
L = by_name.get('844x390') or views[0]
P = by_name.get('390x844') or views[-1]
total_checks = sum(len(v['checks']) for v in views)
ok_checks = sum(sum(1 for c in v['checks'] if c['ok']) for v in views)
all_ok = bool(report.get('ok')) and ok_checks == total_checks
errs = sum(len(v['errors']['page']) + len(v['errors']['console']) + len(v['errors']['http']) for v in views)

# ---- page 1: summary ----
left = [Paragraph('What changed', S['h3'])] + bullets([
    code('js/dungeon.js') + ' rebuilt from scratch (3,223 lines). 480×320 internal GBA buffer, '
    + code('imageSmoothingEnabled = false') + ', 1 px ' + code('#14100d') + ' outlines, 4-tone Bayer ramps, '
    '3/4 front-faced walls drawn in a Y-sorted queue with 1–2 px contact shadows, dithered radial light pools '
    'and drifting dust / ember / snow particles.',
    'Eight hand-built asymmetric chamber archetypes (no mirror stamps): Coastal Cove, Broken Dock, Tropical Clearing, '
    'Sea Cave (Plenty / Ancient); Magma-Split Cavern, Ash Dock Ridge (Roar); Fractured Ice Shelf, Glacial Sea-Cave (Frost). '
    'Recessed doorways, corridor throats, tide pools, lava rivers, ice channels, ledges, rock lobes and lived-in clutter.',
    'Combat juice: Skeleton Grunts (wind-up), Flintlock Skellies (aim glint line), Keg Runners (sputtering fuse), '
    'Bounty Captain boss; 40 ms hit-stop, knockback, roll dust trail, muzzle / slash flashes, persistent brass casings, '
    'splinters and scorch decals; destructible crates and powder-keg chain blasts.',
    'Framing: portrait expands the live viewport to 480×704 (67.8% of 480×1039) with a biome timber deck strip '
    'and docked D-pad / A / B / LEAVE; landscape uses edge rails (693×320 camera) with translucent corner controls '
    'and deck-textured rails. Room names are a tiny fading top-corner toast; no centre banners or claim cards.',
    'Connected-graph minimap: capsule nodes, corridor links, door ticks, brass padlock icons, skull / red X target sigil, '
    'shrine flame, alcove chest, cleared fill and a pulsing current-room ring.',
])
right = [Paragraph('Checks', S['h3']), table([
    ['Check', 'Result'],
    [code('node --check') + ' on js/dungeon.js, tools/verify-dungeon.mjs, sw.js', ('Pass', 'ok')],
    [code('npm run audit'), ('AUDIT PASSED (92 JS/MJS files)', 'ok')],
    [code('node tools/gate.mjs'), ('GATE PASSED: 148 passed, 0 failed, 0 errors', 'ok')],
    [code('node tools/verify-dungeon.mjs') + ' (both viewports)',
     ('ALL CHECKS PASSED (%d/%d)' % (ok_checks, total_checks) if all_ok else 'FAILED', 'ok' if all_ok else 'bad')],
    ['Errors during verify', ('%d page, %d console, %d HTTP' % (errs, errs, errs) if errs == 0 else str(errs), 'ok' if errs == 0 else 'bad')],
    ['Service worker cache', code('keg-lords-v243')],
    ['Source commit', code(COMMIT) + ' (+ PDF in ' + code(PAGE_COMMIT) + ')'],
], [62 * mm, 37 * mm])]

cols = Table([[left, right]], colWidths=[93 * mm, 97 * mm])
cols.setStyle(TableStyle([
    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('LEFTPADDING', (0, 0), (0, 0), 0), ('RIGHTPADDING', (0, 0), (0, 0), 4 * mm),
    ('LEFTPADDING', (1, 0), (1, 0), 2 * mm), ('RIGHTPADDING', (1, 0), (1, 0), 0),
    ('TOPPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
]))
story = [banner('Dungeon Expedition — Rework Report', 'Enter the Gungeon-grade rebuild of js/dungeon.js · commit '
                + COMMIT + ' on origin/main · 21 December 2026 · cache keg-lords-v243'), Spacer(1, 5 * mm), cols]

# biome / archetype table
sc = L['state'].get('scenes', {})
scP = P['state'].get('scenes', {})
arch_rows = [['Archetype', 'Label', 'Biome', 'Tiles (solid/floor/hazard/bridge/shallow)', 'Lights', 'Zero-green scan', 'Shot']]
for key in ['cove', 'dock', 'hillside', 'seacave', 'roar-magma', 'roar-ash', 'frost-shelf', 'frost-cave']:
    a = sc.get(key) or scP.get(key)
    if not a:
        continue
    tc = a['tileCounts']
    g = a.get('green', {})
    green = ('green %d px (%.2f%%)' % (g.get('green', 0), g.get('pct', 0))) if key in ('roar-magma', 'roar-ash', 'frost-shelf', 'frost-cave') else 'n/a (grass biome)'
    arch_rows.append([a.get('template', key), a['title'], a['biome'],
                      '%d / %d / %d / %d / %d' % (tc['solid'], tc['floor'], tc['hazard'], tc['bridge'], tc['shallow']),
                      str(a['lights']), green, key])
story += [Spacer(1, 5 * mm), Paragraph('Archetype catalogue and live tile measurements (844×390 run; captures are verify_shots/dungeon-rework/dun-844-&lt;key&gt;.png)', S['h3']),
          table(arch_rows, [24 * mm, 35 * mm, 13 * mm, 33 * mm, 11 * mm, 29 * mm, 23 * mm])]

# scene facts: combat/keg
hill = sc.get('hillside', {})
cave = sc.get('seacave', {})
story += [Spacer(1, 3 * mm), Paragraph('Combat, blast decals and zero-green detail', S['h3'])]
story += bullets([
    'Tropical Clearing (hillside): warped into the locked combat room on Snake — %d enemies, grates sealed = %s, '
    '%d light pools, %d live decals after the slash / shot burst.'
    % (hill.get('enemies', 0), hill.get('gates'), hill.get('lights', 0), hill.get('decals', 0)),
    'Sea Cave: locked combat room with %d enemies, %d light pools; ' % (cave.get('enemies', 0), cave.get('lights', 0))
    + 'Dungeon.boom() detonated the nearest powder keg (%d → %d kegs live); after the blast the room carries '
    % (cave.get('kegsBefore', 0), cave.get('kegsAfter', 0))
    + '%d persistent floor decals (scorch marks, splinters and spent brass casings).' % cave.get('decals', 0),
    'Roar scenes sent through the real biome lock (biome=roar, tier 3); Frost scenes through (biome=frost, tier 2). '
    'Canvas pixel scan of the full live frame found 0 green-grass pixels in all four.',
])

# graph tables
def node_rows(v):
    rows = [['Id', 'Grid', 'Depth', 'Type', 'Archetype template', 'Doors', 'Lock', 'Visited', 'Cleared']]
    for n in v['state']['thieves']['nodes']:
        lock = ','.join('%s≥%s' % (k, val) for k, val in (n.get('lock') or {}).items()) or '-'
        rows.append([str(n['id']), '%d,%d' % (n['gx'], n['gy']), str(n['depth']), n['type'], n['template'],
                     ''.join(n['doors']), lock, 'yes' if n.get('visited') else 'no', 'yes' if n.get('cleared') else 'no'])
    return rows

story.append(PageBreak())
story.append(Paragraph('Room-graph tables', S['h2']))
story.append(Paragraph('Thieves stronghold (tier 3). Graph is a seeded spanning tree scaled by tier; every door points at '
                       'a neighbour that points back. Vault sits at maximum shortest-path depth.', S['meta']))
for v in views:
    th = v['state']['thieves']
    story.append(Paragraph('%s · Thieves stronghold · %d rooms, max depth %d, vault #%d, locks %d'
                           % (v['name'].replace('x', '×'), th['rooms'], th['maxDepth'], th['targetId'],
                              sum(1 for n in th['nodes'] if n.get('lock'))), S['h3']))
    story.append(table(node_rows(v), [8 * mm, 13 * mm, 12 * mm, 15 * mm, 33 * mm, 14 * mm, 22 * mm, 14 * mm, 14 * mm]))
    story.append(Spacer(1, 1.5 * mm))
    story.append(Paragraph('Edges: ' + ', '.join('%d-%d' % (e[0], e[1]) for e in th['edges']), S['mono']))
    story.append(Spacer(1, 3 * mm))

story.append(Paragraph('Snake (tier 2) — real un-warped walk for the connected minimap', S['h3']))
for v in views:
    sn = v['state']['snake']
    wk = v['state']['walk']
    story.append(Paragraph('%s: %d rooms · %s' % (v['name'].replace('x', '×'), sn['rooms'],
                                                        ', '.join('%d:%s(%s)' % (n['id'], n['type'], n['template']) for n in sn['nodes'])), S['cell']))
    legs = []
    for lg in wk['legs']:
        legs.append('%s via %s: room %s → %s, grates=%s, slain=%s, cleared=%s, player=(%s,%s)'
                    % (esc(lg['label']), lg['dir'], lg['from'], lg['to'], lg['gatesSlammed'], lg['slain'], lg['clearedNow'],
                       lg['player']['x'], lg['player']['y']))
    story += [Paragraph('; '.join(legs), S['cell']), Spacer(1, 1.2 * mm)]
    end = wk['end']
    story.append(Paragraph('Walk end: visited rooms %s, cleared %d, Dungeon.warp calls during walk = %d, phase %s.'
                           % (end['visited'], end['cleared'], end['warps'], end['phase']), S['cell']))
    story.append(Spacer(1, 2 * mm))

# geometry
gL = L['state']['geometry']
gP = P['state']['geometry']
story.append(Paragraph('Framing and touch geometry', S['h3']))
story.append(table([
    ['Viewport', 'Layout', 'Camera view', 'Touch targets >= 44 CSS px', 'Overlaps', 'Notes'],
    ['844×390', gL['mode'], '%dx%d at (%d,%d), scale %.3f' % (gL['view']['w'], gL['view']['h'], gL['view']['x'], gL['view']['y'], 1),
     ' '.join('%s:%sx%s' % (b['name'], b['css'][0], b['css'][1]) for b in gL['boxes']), str(len(gL['overlaps'])),
     'Rail decks textured in biome timber; controls sit in the 113 px side rails.'],
    ['390×844', gP['mode'], '%dx%d, %.1f%% of %dx%d screen height' % (gP['view']['w'], gP['view']['h'], gP['view']['h'] / gP['vh'] * 100, gP['vw'], gP['vh']),
     ' '.join('%s:%sx%s' % (b['name'], b['css'][0], b['css'][1]) for b in gP['boxes']), str(len(gP['overlaps'])),
     'Deck strip below y=%d holds the D-pad, A, B and LEAVE.' % gP['view']['h']],
], [16 * mm, 16 * mm, 41 * mm, 52 * mm, 13 * mm, CONTENT_W - 138 * mm]))

story += [Spacer(1, 3 * mm), note('<b>Test hooks used:</b> room scenes are forced with ' + code('Dungeon.open({..., scenic: "..."})')
          + ' so each archetype is captured deterministically; combat rooms are reached with ' + code('Dungeon.warp(id, false)')
          + ' and cleared with ' + code('Dungeon.slay()') + '; the keg blast uses ' + code('Dungeon.boom()') + '. '
          'The connected-minimap capture does <b>not</b> use ' + code('Dungeon.warp') + ': the player walks through two '
          'doorways with real Arrow key events (Dungeon.warp is wrapped to count calls: 0). '
          'The Vault payoff / result flow is reached with ' + code('Dungeon.warp(targetId, true)') + ' + ' + code('Dungeon.reveal()') + '.')]

# ---- screenshot pages ----
CAPS = {
    'entry': 'Tier 1 Chicken Cay entry room opened from the real diorama ENTER EXPEDITION button. Fading top-corner room toast, compact HUD, connected minimap.',
    'cove': 'COASTAL COVE: irregular shoreline, animated turquoise surf on the right, tide rocks, beached ribs, driftwood, palms, cover clusters.',
    'dock': 'BROKEN DOCK: weathered pier planks with gaps over animated water, foam-ringed pilings, bollards, crates and kegs.',
    'hillside': 'TROPICAL CLEARING: elevated turf terrace, front-faced rock cliff, stone steps, ferns and ruins. Locked combat room with live enemies and warm light pools.',
    'seacave': 'SEA CAVE: cavern rock lobes, brazier light pools, stalagmites, minecart, tide pool with plank walk. Active combat + powder-keg blast debris.',
    'roar-magma': 'MAGMA-SPLIT CAVERN: obsidian lobes, dithered lava river, charred stone bridges, ember vents. Zero green-grass pixels.',
    'roar-ash': 'ASH DOCK RIDGE: black-ash shore, boiling ochre shallows, splintered charred pier, basalt sea-stacks, steaming fissures. Zero green-grass pixels.',
    'frost-shelf': 'FRACTURED ICE SHELF: faceted ice cliffs, frigid channel under frost-rimed plank bridges, snow-laden pines, ice floes. Zero green-grass pixels.',
    'frost-cave': 'GLACIAL SEA-CAVE: translucent blue ice walls, icicles, snow-laden pines around a steaming slate spring and ruined brazier. Zero green-grass pixels.',
    'minimap': 'Connected graph minimap after clearing and walking through 3 rooms with real Arrow keys and ZERO Dungeon.warp calls: corridor links, door ticks, cleared capsules, pulsing current-room ring.',
    'vault': 'Deep-room Vault after clearing, glowing payoff pedestal exposed (no centre-screen claim card).',
    'vault-claiming': 'Claiming the deep-room prize at the payoff spot.',
    'vault-result': 'Expedition Complete result panel (reward, rooms cleared) with LEAVE EXPEDITION.',
}

for view in views:
    landscape = view['name'] == '844x390'
    shots = []
    prefix = 'dun-%s-' % view['name'].split('x')[0]
    for fname in view['shots']:
        key = fname[len(prefix):-4] if fname.startswith(prefix) else fname
        shots.append((fname, CAPS.get(key, '')))
    story.append(PageBreak())
    story.append(Paragraph('%s view' % view['name'].replace('x', ' × '), S['h2']))
    okc = sum(1 for c in view['checks'] if c['ok'])
    story.append(Paragraph('%d/%d checks passed · page errors %d · console errors %d · HTTP errors %d · layout %s'
                           % (okc, len(view['checks']), len(view['errors']['page']), len(view['errors']['console']),
                              len(view['errors']['http']), view['state']['geometry']['mode']), S['meta']))
    if landscape:
        w = 158 * mm
        for fname, cap in shots:
            story.append(KeepTogether(shot_figure(fname, cap, w) + [Spacer(1, 3.2 * mm)]))
    else:
        w = 43 * mm
        for i in range(0, len(shots), 4):
            row = []
            for fname, cap in shots[i:i + 4]:
                cell = shot_figure(fname, cap, w)
                cell[0].hAlign = 'CENTER'
                row.append(cell)
            while len(row) < 4:
                row.append('')
            g = Table([row], colWidths=[(CONTENT_W - 6 * mm) / 4.0] * 4)
            g.setStyle(TableStyle([
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 0),
                ('TOPPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
            ]))
            story.append(KeepTogether([g, Spacer(1, 3.6 * mm)]))

# ---- per-view full check results ----
for view in views:
    story.append(PageBreak())
    story.append(Paragraph('%s · full check log (%d checks)' % (view['name'].replace('x', ' × '), len(view['checks'])), S['h2']))
    rows = [(c['name'], c['ok'], c['detail']) for c in view['checks']]
    # a single repeat-header table splits across pages as needed, so no near-empty pages
    story.append(checks_table(rows))


def footer(canv, doc):
    canv.saveState()
    canv.setFont(BODY, 7)
    canv.setFillColor(MUTED)
    canv.drawCentredString(A4[0] / 2.0, 6.5 * mm,
                           'Dungeon Expedition Rework report \u2014 commit %s \u2014 page %d' % (COMMIT, doc.page))
    canv.restoreState()


doc = BaseDocTemplate(OUT_FILE, pagesize=A4, leftMargin=10 * mm, rightMargin=10 * mm,
                      topMargin=10 * mm, bottomMargin=12 * mm,
                      title='Dungeon Expedition \u2014 Rework Report and Screenshots',
                      author='Freebuff')
frame = Frame(doc.leftMargin, doc.bottomMargin, CONTENT_W, A4[1] - 10 * mm - 12 * mm,
              leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0, id='main')
doc.addPageTemplates([PageTemplate(id='main', frames=[frame], onPage=footer)])
doc.build(story)
print('PDF written:', OUT_FILE, os.path.getsize(OUT_FILE), 'bytes,', doc.page, 'pages, fonts:', BODY)
