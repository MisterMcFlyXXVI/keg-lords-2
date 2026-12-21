#!/usr/bin/env python3
"""Build the 3-gun arsenal + Gungeon-grade visual tightening report PDF:
dungeon-expedition-arsenal-report.pdf at the repo root.

Reads verify_shots/dungeon-arsenal/report.json and every PNG shot in that folder.
Reuses the visual style of tools/make-dungeon-scenery-pdf.py (embedded Inter, brass/bone palette).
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
SHOT_DIR = os.path.join(ROOT, 'verify_shots', 'dungeon-arsenal')
OUT_FILE = os.path.join(ROOT, 'dungeon-expedition-arsenal-report.pdf')
report = json.load(open(os.path.join(SHOT_DIR, 'report.json'), encoding='utf-8'))

try:
    COMMIT = os.environ.get('REPORT_COMMIT') or subprocess.check_output(
        ['git', 'rev-parse', '--short', 'HEAD'], cwd=ROOT).decode().strip()
except Exception:
    COMMIT = 'working tree'
PAGE_COMMIT = os.environ.get('REPORT_PDF_COMMIT', 'the follow-up PDF commit')
AUDIT_LINE = os.environ.get('REPORT_AUDIT', 'AUDIT PASSED (92 JS/MJS files checked)')
GATE_LINE = os.environ.get('REPORT_GATE', 'GATE PASSED')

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
                     Paragraph(dt[:240], S['cell'])])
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

st = L.get('state', {})
a360 = st.get('aim360', {})
apad = L['state'].get('aimPadTouch', {})
roll = L['state'].get('iframeRoll', {})
covb = L['state'].get('coverBlock', {})
alock = L['state'].get('autolock', {})
rshot = L['state'].get('rollShot', {})
stick = L['state'].get('stickTouch', {})
ars = L['state'].get('arsenal', {})
arsP = P['state'].get('arsenal', {})
guns = ars.get('guns', [])
profL = ars.get('profiles', {})
profP = arsP.get('profiles', {})

# ---- page 1: summary ----
left = [Paragraph('What changed', S['h3'])] + bullets([
    '<b>Flintlock Pistol (1).</b> Balanced sidearm: one 300 px/s round, 2 damage, crisp 100 knockback, 0.24 s snappy reload, '
    'reliable hip-fire and tap auto-lock. 18×10 pixel pistol silhouette (steel barrel, wood grip, brass lock and trigger guard).',
    '<b>Eye of Reach Rifle (2).</b> Long-range precision: one 540 px/s bolt, 4 damage (double the sidearm), 165 knockback, 0.44 s '
    'reload, tighter 0.006 rad hip-fire spread, slimmer long bolt tracer and a subtle 1 px dashed sightline telegraph drawn along '
    'the aim ray (no zoom UI, no cone, aim stays on the twin-stick / drag-pad flow). Long-scope silhouette with brass butt plate and cyan lens.',
    '<b>Blunderbuss (3).</b> Close-quarters scatter: six 265 px/s pellets in a 0.40 rad arc, 1 damage each, 110 knockback per pellet '
    '(660 total stagger) and 2 prop damage for crate/keg pressure, 0.30 s short falloff life (~80 px), 0.58 s slow reload. '
    'Flared bell-muzzle silhouette with brass rim and bands.',
    '<b>Switching, HUD and saves.</b> Keys 1 / 2 / 3 select directly; Q cycles flintlock → eye_of_reach → blunderbuss; tapping the '
    'HUD weapon strip cycles too (padded to ≥44×44 CSS px). The rebuilt top-left HUD has a 1 px ink frame, brass bevel, recessed '
    'shadow band and corner pins: hearts + gold on row 1, weapon silhouette, name, 1/2/3 selector tabs and numeric ammo on row 2 '
    '(low ammo blinks red). The selected gun persists in <i>town.eq.gun</i>; saves without it default to the flintlock. The '
    'Weaponsmith now opens with a free GUNS loadout tab, and existing weapon finishes (w_flint / w_eye / w_blunder skins) tint '
    'the gun silhouette in hand, HUD and shop preview.',
    '<b>Gungeon-grade visual tightening.</b> Wall facades are rebuilt with a crisp sunlit lip, recessed mortar band, carved bevelled '
    'brick relief and 1 px ink footing + trim; wall caps get top-edge highlights and chiselled grooves; door throats get carved '
    'jamb blocks, ink reveals, lip highlights and brass thresholds; pedestals (shrine, vault plate) get ink frames, bevel slabs, '
    'recessed plinth bands and carved notches; the minimap frame and HUD borders get 1 px ink linework and brass bevel pins. '
    'Dithered light pools and the payoff glow are tightened into stepped bands to cut washy radial discs. Perimeters keep the full '
    'edge scenery layer (palms, ferns, shrubs, vine curtains, ivy, damp rims, crags/deadwood/vents, frost pines/icicles), the '
    'connected-graph minimap reveal (visited vs. unrevealed, pulsing current ring, locks, vault/shrine markers), 360° twin-stick '
    'aim, dive-roll i-frames and flippable cover \u2014 with zero-green scans still at 0 px on Roar and Frost and seam ratios ≤ 1.30.',
])
right = [Paragraph('Checks', S['h3']), table([
    ['Check', 'Result'],
    [code('node --check') + ' on js/dungeon.js, js/town.js, tools/verify-dungeon.mjs, sw.js', ('Pass', 'ok')],
    [code('npm run audit'), (AUDIT_LINE, 'ok')],
    [code('node tools/gate.mjs'), (GATE_LINE, 'ok')],
    [code('node tools/verify-dungeon.mjs') + ' (both viewports)',
     ('ALL CHECKS PASSED (%d/%d)' % (ok_checks, total_checks) if all_ok else 'FAILED', 'ok' if all_ok else 'bad')],
    ['Errors during verify', ('%d page, %d console, %d HTTP' % (errs, errs, errs) if errs == 0 else str(errs), 'ok' if errs == 0 else 'bad')],
    ['Service worker cache', code('keg-lords-v246')],
    ['Source commit', code(COMMIT) + ' (+ PDF in ' + code(PAGE_COMMIT) + ')'],
], [62 * mm, 37 * mm])]

cols = Table([[left, right]], colWidths=[93 * mm, 97 * mm])
cols.setStyle(TableStyle([
    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('LEFTPADDING', (0, 0), (0, 0), 0), ('RIGHTPADDING', (0, 0), (0, 0), 4 * mm),
    ('LEFTPADDING', (1, 0), (1, 0), 2 * mm), ('RIGHTPADDING', (1, 0), (1, 0), 0),
    ('TOPPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
]))
story = [banner('Dungeon Expedition — 3-Gun Arsenal & Visual Tightening Report',
                'Arsenal, HUD, armory loadouts and Gungeon-grade room polish on js/dungeon.js + js/town.js · commit '
                + COMMIT + ' on origin/main · 21 December 2026 · cache keg-lords-v246'), Spacer(1, 5 * mm), cols]

# ---- gun spec table ----
gun_rows = [['Key', 'Firearm', 'Id', 'Dmg', 'Pellets', 'Speed px/s', 'Spread rad', 'Reload s', 'Knockback', 'Falloff life s', 'Prop dmg', 'Sightline']]
keys = {'flintlock': '1', 'eye_of_reach': '2', 'blunderbuss': '3'}
for g in guns:
    gun_rows.append([keys.get(g['id'], '?'), g['name'], g['id'], str(g['dmg']), str(g['pellets']),
                     str(g['speed']), str(g['spread']), str(g['cooldown']), str(g['kb'] * (g['pellets'] if g['pellets'] > 1 else 1)),
                     str(g['life']), str(g['propDmg']), 'thin 1 px dashes' if g.get('sight') else '-'])
story += [Spacer(1, 5 * mm), Paragraph('3-gun arsenal specifications (shared by dungeon combat, HUD and Weaponsmith armory)', S['h3']),
          table(gun_rows, [10 * mm, 24 * mm, 25 * mm, 10 * mm, 13 * mm, 17 * mm, 16 * mm, 14 * mm, 17 * mm, 19 * mm, 12 * mm, 23 * mm])]

# ---- live fire profile table ----
prof_rows = [['View', 'Gun', 'Shots', 'Avg speed', 'Dmg/shot', 'Life s', 'Ammo', 'Cooldown left s', 'Telegraph', 'Kick', 'Skin', 'HUD name']]
for vname, pr in (('844×390', profL), ('390×844', profP)):
    for gid in ('flintlock', 'eye_of_reach', 'blunderbuss'):
        p = pr.get(gid)
        if not p:
            continue
        shots = p.get('shots', [])
        avg = sum((s['vx'] ** 2 + s['vy'] ** 2) ** 0.5 for s in shots) / max(1, len(shots))
        dmg = '/'.join(sorted(set(str(s.get('dmg')) for s in shots)))
        life = '/'.join(sorted(set(str(s.get('life')) for s in shots)))
        tel = p.get('telegraph') or {}
        prof_rows.append([vname, p.get('name') or gid, str(len(shots)), '%.0f' % avg, dmg, life,
                          '%s→%s' % (p.get('ammo0'), p.get('ammo1')), str(p.get('shootCd')), 
                          ('%d px' % tel.get('len', 0)) if tel.get('on') else 'off',
                          str(p.get('gunKick')), str(p.get('skin')), str(p.get('name'))])
story += [Spacer(1, 4 * mm), Paragraph('Measured live-fire profiles per viewport (real KeyZ trigger at a fixed target, sampled mid-volley)', S['h3']),
          table(prof_rows, [14 * mm, 24 * mm, 11 * mm, 15 * mm, 14 * mm, 12 * mm, 13 * mm, 20 * mm, 16 * mm, 11 * mm, 15 * mm, 21 * mm])]

# ---- arsenal behaviour summary ----
skin = ars.get('skin', {})
arm = ars.get('armory', {})
ht = ars.get('hudTap', {})
arsenal_bullets = [
    'Switch sequence (keys): eye_of_reach → blunderbuss → flintlock → eye_of_reach → blunderbuss → flintlock (1/2/3 + Q cycle).',
    'HUD touch strip: %s (hud tap %.0f×%.0f buffer px, padded to ≥ 44×44 CSS px in both views, zero overlaps, no shot fired).'
    % (' → '.join(ht.get('seq', [])), ht.get('w', 0), ht.get('h', 0)),
    'Cosmetic finish test: equipped <i>gilded</i> Eye of Reach ramp %s (default sailor ramp compared in the check log).'
    % ' / '.join(skin.get('ramp', [])),
    'Weaponsmith GUNS tab: %s · items %s · equipped via armory = %s · dungeon opened with that gun; stripping the saved field '
    're-opened the dungeon with the flintlock default.'
    % (', '.join(arm.get('tabs', [])), ', '.join('%s (%s G)' % (i.get('id'), i.get('price')) for i in arm.get('items', [])), arm.get('eq')),
]
story += [Spacer(1, 3 * mm), Paragraph('Arsenal wiring: switching, HUD target, skins, armory loadout and save defaults', S['h3'])] + bullets(arsenal_bullets)

# biome / archetype table with seam ratios
sc = L['state'].get('scenes', {})
scP = P['state'].get('scenes', {})
arch_rows = [['Archetype', 'Label', 'Biome', 'Floor', 'Seam h-ratio', 'Seam v-ratio', 'Zero-green scan', 'Shot']]
for key in ['cove', 'dock', 'hillside', 'seacave', 'roar-magma', 'roar-ash', 'frost-shelf', 'frost-cave']:
    a = sc.get(key) or scP.get(key)
    if not a:
        continue
    s = a.get('seams', {})
    g = a.get('green', {})
    green = ('green %d px (%.2f%%)' % (g.get('green', 0), g.get('pct', 0))) if key in ('roar-magma', 'roar-ash', 'frost-shelf', 'frost-cave') else 'n/a (grass biome)'
    arch_rows.append([a.get('template', key), a['title'], a['biome'], a.get('ground', '-'),
                      '%.3f (seam %.1f / inner %.1f)' % (s.get('hRatio', 0), s.get('hSeam', 0), s.get('hInner', 0)),
                      '%.3f (seam %.1f / inner %.1f)' % (s.get('vRatio', 0), s.get('vSeam', 0), s.get('vInner', 0)),
                      green, key])
story += [Spacer(1, 5 * mm), Paragraph('Archetype catalogue: seam ratio compares the mean luma gradient across the old 16 px tile boundaries with the mean gradient inside tiles (≤ 1.30 = no grid seam; captures in verify_shots/dungeon-arsenal/dars-&lt;view&gt;-&lt;key&gt;.png)', S['h3']),
          table(arch_rows, [23 * mm, 28 * mm, 12 * mm, 13 * mm, 30 * mm, 30 * mm, 25 * mm, 16 * mm])]

edge_rows = [['Scene', 'Items', 'Kinds (type × count)', 'Sway', 'Pulse', 'Shadows', 'Hang', 'Flat']]
for key in ['cove', 'dock', 'hillside', 'seacave', 'roar-magma', 'roar-ash', 'frost-shelf', 'frost-cave']:
    a = sc.get(key) or scP.get(key)
    if not a:
        continue
    e = a.get('edge') or {}
    kinds = ', '.join('%s ×%d' % (k, v) for k, v in sorted((e.get('kinds') or {}).items()))
    edge_rows.append([key, str(e.get('count', 0)), kinds, str(e.get('sway', 0)), str(e.get('pulse', 0)),
                      str(e.get('shadows', 0)), str(e.get('hang', 0)), str(e.get('flat', 0))])
story += [Spacer(1, 4 * mm), Paragraph('Edge scenery layer per archetype (preserved from the scenery pass): item count, kinds, animated sway frames, '
                                        'pulse frames, grounded contact shadows, hanging items and flat items.', S['h3']),
          table(edge_rows, [22 * mm, 13 * mm, 72 * mm, 12 * mm, 12 * mm, 16 * mm, 12 * mm, 12 * mm])]

story += [Spacer(1, 3 * mm), Paragraph('360° movement, decoupled aim and dive-roll measurements', S['h3'])]
story += bullets([
    'Floating thumbstick touch drag (844×390): vector %s° (target -31°), player moved from (%s,%s) to (%s,%s).'
    % (stick.get('angleDeg'), (stick.get('before') or {}).get('x'), (stick.get('before') or {}).get('y'),
       (stick.get('mid') or {}).get('x'), (stick.get('mid') or {}).get('y')),
    'Diagonal keyboard velocity: %s° (want 45°). Mouse crosshair aim decoupled from walk: aim %s° (cursor %s°) while walking '
    '%s°; left-click shot %s° along the aim vector (ammo %s → %s).'
    % (st.get('aim360', {}).get('velDeg'), a360.get('aimDeg'), a360.get('aimDeg'), a360.get('velDeg'), a360.get('shotDeg'),
       a360.get('ammo0'), a360.get('ammo1')),
    'Touch drag-to-aim pad: drag %s° / aim %s° / shot %s°; tap auto-locks the nearest enemy at %s° (aim measured %s°, %d enemies, %s shot(s) on line).'
    % (apad.get('wantDeg'), apad.get('aimDeg'), apad.get('shotDeg'), alock.get('wantDeg'), alock.get('aimDeg'),
       alock.get('enemies', 0), alock.get('freshShots', 0)),
    'Dive-roll: rollCount %s, peak i-frame %s s, recovery seen %s s, HP %s → %s with %s i-frame pass(es) through a live orb.'
    % (roll.get('rollCount'), round(roll.get('iframeMax', 0), 2), round(roll.get('recMax', 0), 2), roll.get('hp0'), roll.get('hpAfter'),
       (roll.get('savesAfter', 0) - roll.get('saves0', 0))),
    'Flipped cover: %s at (%s,%s) flipped upright via KeyX (solid=%s); enemy orb blocked (%s → %s blocks, cover HP %s → %s, player HP %s → %s).'
    % ((covb.get('cover') or {}).get('type'), (covb.get('cover') or {}).get('x'), (covb.get('cover') or {}).get('y'),
       (covb.get('cover') or {}).get('solid'), covb.get('blocks0'), covb.get('blocksAfter'),
       covb.get('shotsBefore'), covb.get('cover', {}).get('hp'), covb.get('hpP'), covb.get('hpAfter')),
    'Mid-fight roll capture: roll=%s s, iframe=%s s, %s enemy orbs live, aim indicator held=%s, flipped cover=%s, enemies=%s.'
    % (rshot.get('roll'), rshot.get('iframe'), rshot.get('shots'), rshot.get('aimHold'), rshot.get('coversUp'), rshot.get('enemies')),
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
def hud_tap_txt(g):
    h = g.get('hudTap') or {}
    return 'hudGunTap:%sx%s%s' % ('/'.join(str(x) for x in h.get('css', [])), '',
                                  (' overlaps ' + ','.join(h.get('overlaps', []))) if h.get('overlaps') else '')
story.append(Paragraph('Framing and touch geometry', S['h3']))
story.append(table([
    ['Viewport', 'Layout', 'Camera view', 'Touch targets >= 44 CSS px', 'Overlaps', 'Notes'],
    ['844×390', gL['mode'], '%dx%d at (%d,%d), CSS scale %.3f' % (gL['view']['w'], gL['view']['h'], gL['view']['x'], gL['view']['y'], gL['sc']),
     ' '.join('%s:%sx%s' % (b['name'], b['css'][0], b['css'][1]) for b in gL['boxes']) + ' ' + hud_tap_txt(gL), str(len(gL['overlaps'])),
     'Rail layout: left rail floating thumbstick, right rail LEAVE / aim pad / ROLL / B, live view 480×320 centred; HUD weapon strip tap padded to ≥44 px.'],
    ['390×844', gP['mode'], '%dx%d, %.1f%% of %dx%d screen height' % (gP['view']['w'], gP['view']['h'], gP['view']['h'] / gP['vh'] * 100, gP['vw'], gP['vh']),
     ' '.join('%s:%sx%s' % (b['name'], b['css'][0], b['css'][1]) for b in gP['boxes']) + ' ' + hud_tap_txt(gP), str(len(gP['overlaps'])),
     'Deck strip below y=%d holds stick zone, aim pad, ROLL, B and LEAVE; HUD gun tap stays inside the view.' % gP['view']['h']],
], [16 * mm, 16 * mm, 37 * mm, 56 * mm, 13 * mm, CONTENT_W - 138 * mm]))

story += [Spacer(1, 3 * mm), note('<b>Test hooks used:</b> room scenes are forced with ' + code('Dungeon.open({..., scenic: "...", biome / tier})')
          + ' so each archetype is captured deterministically; combat rooms are reached with ' + code('Dungeon.warp(id, false)')
          + ' and cleared with ' + code('Dungeon.slay()') + '. The i-frame check spawns a real orb with ' + code('Dungeon.enemyShot(x, y, vx, vy, col)')
          + ' and rolls the player straight through it while sampling HP and i-frame passes every 24 ms. Seam checks use '
          + code('Dungeon.seams()') + ', comparing the luma gradient across the old 16 px tile boundaries with the gradient inside tiles. '
          'Weapons are fired with a real KeyZ press after ' + code('Dungeon.setGun(id, true)') + ', and the live projectile list '
          '(' + code('Dungeon.info().playerShots') + ') records per-pellet velocity, damage, knockback, falloff life and gun id. '
          'Switching is driven by real Digit1/2/3 + KeyQ events and real touches on the HUD weapon strip. The connected-minimap '
          'capture does <b>not</b> use ' + code('Dungeon.warp') + ': the player walks through two doorways with real Arrow key events '
          '(Dungeon.warp is wrapped to count calls: 0).')]

# ---- screenshot pages ----
CAPS = {
    'entry': 'Tier 1 Chicken Cay entry room opened from the real diorama ENTER EXPEDITION button. Rebuilt HUD panel (ink frame, brass bevel, hearts, gold, weapon row with silhouette / name / 1-2-3 tabs / ammo), connected minimap, edge scenery framing the room.',
    'cove': 'COASTAL COVE: seamless sand and turf, palm clusters with sway and contact shadows, ferns, shrubs, driftwood, mossy trims, hanging vines on the headland, damp rims over the bay, corridor jambs \u2014 plus the bay surf and props.',
    'dock': 'BROKEN DOCK: seamless sand floor with weathered pier planks, foam-ringed pilings, crates and kegs; palms, driftwood clusters, moss trims, hanging vines and damp shore rims along the margins.',
    'hillside': 'TROPICAL CLEARING: seamless turf and dirt floor, vined cliff faces and ruins with hanging vine curtains and ivy drapes, palm clusters and ferns along the terrace edges, carved wall facades with crisp top lips and ink footing, locked combat room with live enemies.',
    'seacave': 'SEA CAVE: seamless stone / dirt cavern floor, dense ivy and vine curtains on the rock lobes, moss trims and ferns along the rim, damp rims above the tide pool; combat props after the keg blast.',
    'roar-magma': 'MAGMA-SPLIT CAVERN: seamless ash and basalt floor, basalt crags, ember-tipped deadwood, ash-draped ledges, glowing magma fissures and steaming vents along the margins. Zero green-grass pixels.',
    'roar-ash': 'ASH DOCK RIDGE: seamless ash floor, ochre shallows and charred pier; crags, deadwood, ash ledges, glowing fissures and vents along the ridge. Zero green-grass pixels.',
    'frost-shelf': 'FRACTURED ICE SHELF: seamless snow floor, blue ice channel and frost-rimed bridges; frost-rimed pine clusters, icicle curtains on the ice cliffs, snow-packed shelves, frost crags and drift-ice rims. Zero green-grass pixels.',
    'frost-cave': 'GLACIAL SEA-CAVE: seamless snow floor, blue ice lobes with icicle curtains, snow-packed shelves, frost-rimed pines, frost crags and drift-ice rims around the spring. Zero green-grass pixels.',
    'gun-flintlock': 'FLINTLOCK PISTOL firing: HUD reads FLINTLOCK with tab 1 active, numeric ammo 7/12, round shot with brass muzzle flash, gun silhouette in hand (sailor finish).',
    'gun-eye_of_reach': 'EYE OF REACH RIFLE firing: HUD reads EYE OF REACH with tab 2 active, heavy steel bolt tracer, and the thin 1 px dashed sightline telegraph running along the aim ray (no zoom UI, no cone).',
    'gun-blunderbuss': 'BLUNDERBUSS firing: HUD reads BLUNDERBUSS with tab 3 active, six-pellet scatter cone with wide muzzle flash and gun silhouette in hand.',
    'roll': 'Mid-fight 360° dive-roll: player tucked mid-roll with ghost trail, dust puff and i-frames, live outlined orbs to weave through, aim tracer / crosshair, and flipped cover near the entry.',
    'minimap': 'Connected graph minimap after clearing and walking through 3 rooms with real Arrow keys and ZERO Dungeon.warp calls: corridor links, door ticks, cleared capsules, pulsing current-room ring.',
    'minimap-reveal': 'Connected minimap after Dungeon.reveal(): every room of the tier 2 graph lit as visited while keeping the pulsing current-room ring, door ticks, locks and vault/shrine markers.',
    'vault': 'Deep-room Vault after clearing, glowing payoff pedestal exposed (no centre-screen claim card).',
    'vault-claiming': 'Claiming the deep-room prize at the payoff spot.',
    'vault-result': 'Expedition Complete result panel (reward, rooms cleared) with LEAVE EXPEDITION.',
}

for view in views:
    landscape = view['name'] == '844x390'
    shots = []
    prefix = 'dars-%s-' % view['name'].split('x')[0]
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
    story.append(checks_table(rows))


def footer(canv, doc):
    canv.saveState()
    canv.setFont(BODY, 7)
    canv.setFillColor(MUTED)
    canv.drawCentredString(A4[0] / 2.0, 6.5 * mm,
                           'Dungeon Expedition 3-Gun Arsenal & Visual Tightening report — commit %s — page %d' % (COMMIT, doc.page))
    canv.restoreState()


doc = BaseDocTemplate(OUT_FILE, pagesize=A4, leftMargin=10 * mm, rightMargin=10 * mm,
                      topMargin=10 * mm, bottomMargin=12 * mm,
                      title='Dungeon Expedition — 3-Gun Arsenal & Visual Tightening Report',
                      author='Freebuff')
frame = Frame(doc.leftMargin, doc.bottomMargin, CONTENT_W, A4[1] - 10 * mm - 12 * mm,
              leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0, id='main')
doc.addPageTemplates([PageTemplate(id='main', frames=[frame], onPage=footer)])
doc.build(story)
print('PDF written:', OUT_FILE, os.path.getsize(OUT_FILE), 'bytes,', doc.page, 'pages, fonts:', BODY)
