#!/usr/bin/env python3
"""Stream-filter Kaikki's English Wiktionary JSONL down to recall's target vocabulary.

Reads JSONL from stdin, keeps entries matching en-freq.tsv, CEFR-J / Octanove,
their UK/US spelling counterparts, or 2-4 word phrasal verbs / idioms built
from top-5k lemmas that carry Russian translations. Writes compact JSONL.
"""
import argparse, csv, json, re, sys

ap = argparse.ArgumentParser()
ap.add_argument('--freq', required=True)
ap.add_argument('--cefr', nargs='+', required=True)
ap.add_argument('--out', required=True)
a = ap.parse_args()

keep = set()
top5k = set()
with open(a.freq, encoding='utf8') as fh:
    next(fh)
    for line in fh:
        p = line.strip().split('\t')
        if len(p) >= 2:
            wl = p[0].lower()
            keep.add(wl)
            if int(p[1]) <= 5000:
                top5k.add(wl)

for path in a.cefr:
    with open(path, encoding='utf8') as fh:
        for row in csv.DictReader(fh):
            hw = (row.get('headword') or '').strip().lower()
            for part in hw.split('/'):
                part = re.sub(r'\([^)]*\)', '', part).strip()
                if part:
                    keep.add(part)

uk_extra = set()
for w in list(keep):
    if 'or' in w: uk_extra.add(w.replace('or', 'our'))
    if 'ize' in w: uk_extra.add(w.replace('ize', 'ise'))
    if 'iza' in w: uk_extra.add(w.replace('iza', 'isa'))
    if 'yze' in w: uk_extra.add(w.replace('yze', 'yse'))
    if w.endswith('er') and len(w) > 4: uk_extra.add(w[:-2] + 're')
    if w.endswith('se') and len(w) > 4: uk_extra.add(w[:-2] + 'ce')
    if w.endswith('og') and len(w) > 4: uk_extra.add(w + 'ue')
keep |= uk_extra

ACCENT = '\u0301'
WORD_RE = re.compile(r"^[a-z][a-z' -]{0,45}[a-z]$|^[a-z]$")

kept = 0
with open(a.out, 'w', encoding='utf8', newline='\n') as out:
    for raw in sys.stdin:
        try:
            d = json.loads(raw)
        except Exception:
            continue
        w = (d.get('word') or '').strip()
        wl = w.lower().removeprefix('to ').strip()
        if not wl or not WORD_RE.match(wl):
            continue
        in_keep = wl in keep or w.lower() in keep
        if not in_keep:
            parts = wl.replace('-', ' ').split()
            if not (2 <= len(parts) <= 4 and all(p in top5k for p in parts)):
                continue
        ru_top = [
            {'w': t['word'].replace(ACCENT, '').strip(), 's': t.get('sense') or ''}
            for t in (d.get('translations') or [])
            if t.get('code') == 'ru' and t.get('word')
        ]
        senses_out = []
        alt_of = []
        for s in (d.get('senses') or []):
            s_tags = s.get('tags') or []
            for alt in (s.get('alt_of') or []) + (s.get('form_of') or []):
                aw = (alt.get('word') or '').strip() if isinstance(alt, dict) else ''
                if aw:
                    alt_of.append(aw)
            if any(x in s_tags for x in ('obsolete', 'archaic', 'dated', 'rare', 'historical', 'dialectal')):
                continue
            s_ru = [t['word'].replace(ACCENT, '').strip() for t in (s.get('translations') or []) if t.get('code') == 'ru' and t.get('word')]
            glosses = s.get('glosses') or []
            if glosses or s_ru:
                senses_out.append({
                    'g': glosses[0][:160] if glosses else '',
                    'ru': s_ru,
                    'tags': [x for x in s_tags if x in ('idiomatic', 'informal', 'colloquial', 'figuratively', 'transitive', 'intransitive', 'uncountable', 'plural-only')],
                })
        if not in_keep and not ru_top and not any(s['ru'] for s in senses_out):
            continue
        us_ipa, any_ipa = [], []
        for snd in (d.get('sounds') or []):
            ipa = snd.get('ipa')
            if not ipa:
                continue
            stags = snd.get('tags') or []
            rtags = snd.get('raw_tags') or []
            joined = ' '.join(stags + rtags)
            if 'US' in stags or 'General-American' in stags or 'US' in joined or 'American' in joined:
                us_ipa.append(ipa)
            elif 'UK' not in stags and 'Received-Pronunciation' not in stags and 'Australia' not in joined:
                any_ipa.append(ipa)
        cats = ' '.join((c.get('name') or '' if isinstance(c, dict) else str(c)) for c in (d.get('categories') or [])).lower()
        ht = ' '.join((h.get('expansion') or '' if isinstance(h, dict) else str(h)) for h in (d.get('head_templates') or [])).lower()
        out.write(json.dumps({
            'w': w,
            'pos': d.get('pos') or '',
            'phrasal': 'phrasal verb' in cats or 'phrasal verb' in ht,
            'idiom': 'english idioms' in cats,
            'us_ipa': us_ipa[:3],
            'ipa': any_ipa[:2],
            'ru': ru_top,
            'senses': senses_out[:8],
            'alt': list(dict.fromkeys(alt_of))[:4],
        }, ensure_ascii=False) + '\n')
        kept += 1

print(f'kept {kept} English Wiktionary entries -> {a.out}', file=sys.stderr)
