#!/usr/bin/env python3
"""Expand server/data/packs/starter-{a1..c1}.json from the open CEFR-J / Octanove / Kaikki / Tatoeba backbone.

Preserves all existing items at indices 0..N-1 (so import_ref `pack:starter-<lvl>:<n>`
stays idempotent for existing accounts) and appends validated new entries ordered by
frequency rank up to each level's target size.
"""
import argparse, collections, csv, gzip, json, os, re, sys

ap = argparse.ArgumentParser()
ap.add_argument('--freq', required=True)
ap.add_argument('--dict', required=True)
ap.add_argument('--cefrj', required=True)
ap.add_argument('--octanove', required=True)
ap.add_argument('--tatoeba', nargs='+', required=True)
ap.add_argument('--lemmas', required=True)
ap.add_argument('--bad', required=True)
ap.add_argument('--packs-dir', required=True)
ap.add_argument('--per-level', type=int, default=550)
a = ap.parse_args()

LEVELS = [
    ('a1', 'A1', 'beginner (A1)'),
    ('a2', 'A2', 'elementary (A2)'),
    ('b1', 'B1', 'intermediate (B1)'),
    ('b2', 'B2', 'upper-intermediate (B2)'),
    ('c1', 'C1', 'advanced (C1)'),
]
CEFR_ORDER = {'A1': 1, 'A2': 2, 'B1': 3, 'B2': 4, 'C1': 5, 'C2': 6}
POS_MAP = {
    'noun': 'noun', 'verb': 'verb', 'adjective': 'adjective',
    'adverb': 'adverb', 'phrasal verb': 'phrasal_verb',
}

# Function words, numerals, calendar names, abbreviations, and jarring/sensitive topics excluded from starter packs.
SKIP_WORDS = {
    'the', 'a', 'an', 'be', 'have', 'do', 'will', 'would', 'can', 'could', 'shall', 'should', 'may', 'might', 'must', 'ought',
    'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his', 'its', 'our', 'their',
    'mine', 'yours', 'hers', 'ours', 'theirs', 'myself', 'yourself', 'himself', 'herself', 'itself', 'ourselves', 'themselves',
    'this', 'that', 'these', 'those', 'who', 'whom', 'whose', 'which', 'what', 'where', 'when', 'why', 'how',
    'in', 'on', 'at', 'to', 'for', 'with', 'by', 'from', 'of', 'about', 'into', 'up', 'out', 'if', 'or', 'and', 'but', 'so', 'not', 'no', 'yes',
    'as', 'than', 'then', 'there', 'here', 'now', 'just', 'very', 'too', 'also', 'only', 'even', 'still', 'well', 'much', 'many', 'more', 'most',
    'less', 'least', 'all', 'both', 'each', 'every', 'other', 'another', 'such', 'same', 'own', 'any', 'some', 'few', 'several', 'enough',
    'though', 'although', 'however', 'therefore', 'thus', 'hence', 'yet', 'already', 'ever', 'else', 'quite', 'rather', 'almost', 'nearly',
    'away', 'back', 'over', 'off', 'down', 'around', 'through', 'along', 'across', 'behind', 'beyond', 'within', 'without', 'among', 'between',
    'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
    'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety',
    'hundred', 'thousand', 'million', 'billion', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
    'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
    'mr', 'mrs', 'ms', 'miss', 'dr', 'st', 'ok', 'okay', 'hey', 'hi', 'hello', 'bye', 'goodbye', 'yeah', 'oh', 'ah', 'wow',
    'tv', 'cd', 'dvd', 'pc', 'id', 'ad', 'am', 'pm', 'uk', 'usa', 'us', 'eu', 'un', 'km', 'cm', 'mm', 'kg',
    'english', 'french', 'german', 'spanish', 'italian', 'russian', 'chinese', 'japanese', 'american', 'british', 'european', 'african', 'asian',
    'christian', 'muslim', 'jewish', 'catholic', 'god', 'jesus', 'christ', 'bible', 'church', 'mosque',
    'naked', 'sex', 'sexual', 'rape', 'suicide', 'murder', 'terrorist', 'terrorism', 'cancer', 'abortion', 'pregnant', 'pregnancy',
    'slave', 'slavery', 'drug', 'cocaine', 'heroin', 'alcohol', 'drunk', 'cigarette', 'gun', 'bullet', 'bomb', 'corpse', 'bloody',
}

def norm_base(term):
    t = re.sub(r'\s+', ' ', term.strip().lower())
    return t[3:] if t.startswith('to ') else t

freq = {}
with open(a.freq, encoding='utf8') as fh:
    next(fh)
    for line in fh:
        p = line.strip().split('\t')
        if len(p) >= 2:
            freq[p[0].lower()] = int(p[1])

bad_words = set(SKIP_WORDS)
if os.path.exists(a.bad):
    with open(a.bad, encoding='utf8') as fh:
        for line in fh:
            w = line.strip().lower()
            if w:
                bad_words.add(w)

# Load irregular & regular forms for English matching
lemma_forms = collections.defaultdict(set)
with open(a.lemmas, encoding='utf-8-sig') as fh:
    for line in fh:
        p = line.rstrip('\r\n').split('\t')
        if len(p) == 2:
            lem, tok = p[0].strip().lower(), p[1].strip().lower()
            if lem in freq and re.match(r'^[a-z]+$', tok):
                lemma_forms[lem].add(tok)

irr_path = os.path.join(a.packs_dir, 'irregular-verbs.json')
irr_verbs = collections.defaultdict(set)
if os.path.exists(irr_path):
    for it in json.load(open(irr_path, encoding='utf8')).get('items', []):
        v = it['verb'].lower()
        for f in it.get('past', []) + it.get('participle', []):
            head = f.strip().lower().split()[0]
            if head:
                irr_verbs[v].add(head)

def pos_inflections(w, pos):
    """POS-accurate English surface forms (all guaranteed to match core.blankTerm)."""
    if pos == 'noun':
        out = {w, f'{w}s', f'{w}es'}
        if re.search(r'[^aeiou]y$', w):
            out.add(f'{w[:-1]}ies')
        return out
    if pos == 'adjective':
        out = {w, f'{w}er', f'{w}est'}
        if re.search(r'[^aeiou]y$', w):
            out.update({f'{w[:-1]}ier', f'{w[:-1]}iest'})
        if w.endswith('e'):
            out.update({f'{w}r', f'{w}st'})
        if re.search(r'[^aeiou][aeiou][^aeiouwxy]$', w):
            d = w + w[-1]
            out.update({f'{d}er', f'{d}est'})
        return out
    if pos == 'adverb':
        return {w}
    # verb / phrasal_verb
    out = {w, f'{w}s', f'{w}es', f'{w}d', f'{w}ed', f'{w}ing'}
    if re.search(r'[^aeiou]y$', w):
        stem = w[:-1]
        out.update({f'{stem}ies', f'{stem}ied'})
    if w.endswith('e'):
        out.add(f'{w[:-1]}ing')
    if re.search(r'[^aeiou][aeiou][^aeiouwxy]$', w):
        d = w + w[-1]
        out.update({f'{d}ed', f'{d}ing'})
    if w in irr_verbs:
        out |= irr_verbs[w]
    return out

# Load existing starter packs (keep only the original curated items before any generated tail so re-runs are idempotent)
ORIGINAL_COUNTS = {'A1': 199, 'A2': 187, 'B1': 181, 'B2': 199, 'C1': 184}
packs = {}
used_bases = set()
used_keys = set()
used_prompts = set()

for slug, lvl, _ in LEVELS:
    path = os.path.join(a.packs_dir, f'starter-{slug}.json')
    pdata = json.load(open(path, encoding='utf8'))
    pdata['items'] = pdata['items'][:ORIGINAL_COUNTS[lvl]]
    packs[lvl] = (path, pdata)
    for it in pdata['items']:
        b = norm_base(it['term'])
        used_bases.add(b)
        used_keys.add(f"{b}|{it['pos']}")
        used_prompts.add(f"{it['pos']}|{it['translations'][0].lower()}")

# Load dictionary entries first so we know dictionary sense-rank order per base word
dct = json.load(gzip.open(a.dict, 'rt', encoding='utf8'))
dict_map = {}
dict_pos_rank = {}
for idx, row in enumerate(dct['entries']):
    term, pos, tr, ipa, cefr = row[:5]
    base = norm_base(term)
    if (base, pos) not in dict_map:
        dict_map[(base, pos)] = (term, tr, ipa, cefr)
        dict_pos_rank[(base, pos)] = idx

# Load CEFR-J + Octanove primary POS per base word (tie-breaking same CEFR level by dictionary evidence order)
base_cefr = {}
for path in (a.cefrj, a.octanove):
    with open(path, encoding='utf8') as fh:
        for row in csv.DictReader(fh):
            lvl = (row.get('CEFR') or '').strip().upper()
            pos = POS_MAP.get((row.get('pos') or '').strip().lower())
            if lvl not in CEFR_ORDER or not pos:
                continue
            for hw in (row.get('headword') or '').split('/'):
                hw = re.sub(r'\([^)]*\)', '', hw).strip().lower()
                if not re.match(r'^[a-z]{3,22}(?: [a-z]{2,12})?$', hw):
                    continue
                cand_score = (CEFR_ORDER[lvl], dict_pos_rank.get((hw, pos), 999999))
                prev = base_cefr.get(hw)
                if not prev or cand_score < prev[0]:
                    base_cefr[hw] = (cand_score, lvl, pos)

base_cefr = {hw: (lvl, pos) for hw, (_, lvl, pos) in base_cefr.items()}

# Also allow high-value C1 words from dictionary (rank 4200..9500) that have C1/C2 in dictionary
for (base, pos), (_, _, _, cefr) in list(dict_map.items()):
    if base not in base_cefr and ' ' not in base and pos in ('noun', 'verb', 'adjective', 'adverb'):
        rk = freq.get(base)
        if rk and 4200 <= rk <= 9500 and cefr in ('C1', 'C2') and len(base) >= 4:
            base_cefr[base] = ('C1', pos)
    elif base in base_cefr and base_cefr[base][0] == 'C2':
        rk = freq.get(base)
        if rk and rk <= 11000:
            base_cefr[base] = ('C1', base_cefr[base][1])

# Load clean Tatoeba sentences
WORD_TOK = re.compile(r"[A-Za-z']+")
PROPER_SKIP = re.compile(r'\b(?:Tom|Mary|Sami|Layla|Fadil|Dan|Linda|John|Bob|Alice|Jack|Jim|Bill|Mike| Nancy|Jane|Boston|Chicago|Texas|Australia|Japan|Japanese|Tokyo|Jesus|God|Christmas| Reagan|Obama|Bush|Chomsky)\b')
CYR = re.compile(r'[а-яА-ЯёЁ]')
LAT = re.compile(r'[a-zA-Z]')
BAD_EX_RE = re.compile(r'\b(?:' + '|'.join(re.escape(w) for w in list(bad_words)[:500] if len(w) >= 4 and w.isalpha()) + r')\b', re.I)

sents_by_tok = collections.defaultdict(list)
seen_en = set()
for tpath in a.tatoeba:
    if not os.path.exists(tpath):
        continue
    with gzip.open(tpath, 'rt', encoding='utf8') as fh:
        for line in fh:
            cols = line.rstrip('\r\n').split('\t')
            en = next((c.strip() for c in cols if LAT.search(c) and not CYR.search(c)), None)
            ru = next((c.strip() for c in cols if CYR.search(c) and not LAT.search(c)), None)
            if not en or not ru or en in seen_en:
                continue
            if not (20 <= len(en) <= 82 and 12 <= len(ru) <= 105):
                continue
            if not en[0].isupper() or en[-1] not in '.?!':
                continue
            if PROPER_SKIP.search(en) or BAD_EX_RE.search(en):
                continue
            if any(ch in en for ch in ('"', '«', '»', ';', ':')) or any(ch in ru for ch in ('[', ']')):
                continue
            # Reject sentences containing capitalized proper nouns mid-sentence (other than "I")
            mid_words = re.findall(r"[A-Za-z']+", en)[1:]
            if any(w[0].isupper() and w != 'I' for w in mid_words):
                continue
            wc = len(en.split())
            if not (4 <= wc <= 11):
                continue
            seen_en.add(en)
            ru_norm = re.sub(r'\s+-\s+', ' — ', ru)
            for tok in {t.lower().strip("'") for t in WORD_TOK.findall(en)}:
                if len(tok) >= 2 and len(sents_by_tok[tok]) < 80:
                    sents_by_tok[tok].append((abs(wc - 6), en, ru_norm))

PHRASAL_PARTICLES = {'up', 'out', 'off', 'down', 'away', 'back', 'over', 'through'}
NOUN_DET = {'a', 'an', 'the', 'my', 'your', 'his', 'her', 'our', 'their', 'this', 'that', 'no', 'some', 'any', 'every'}
NOUN_FORBID_PREV = {
    'to', 'can', 'cannot', "can't", 'will', "won't", 'would', "wouldn't", 'could', "couldn't",
    'should', "shouldn't", 'must', 'may', 'might', "don't", "didn't", "doesn't", "let's",
    'not', 'never', 'always', 'often', 'usually', 'please',
}

def tr_stems(t):
    clean = re.sub(r'\([^)]*\)', '', t.lower().replace('ё', 'е')).strip()
    out = []
    for w in re.findall(r'[а-яе]{3,}', clean):
        n = 5 if len(w) >= 7 else 4 if len(w) >= 5 else 3
        out.append(w[:n])
    return out

def pick_example_and_order_tr(base, pos, tr_list):
    is_multi = ' ' in base
    parts = base.split()
    first = parts[0]
    forms = pos_inflections(first, 'verb' if is_multi else pos)
    cand_sents = []
    for f in forms:
        cand_sents.extend(sents_by_tok.get(f, []))
    if not cand_sents:
        return None, None
    cand_sents.sort(key=lambda x: x[0])

    if is_multi:
        rest_re = r'[\s-]+'.join(re.escape(p) for p in parts[1:])
        blank_re = re.compile(rf"(?<![\w'])(?:{'|'.join(re.escape(f) for f in sorted(forms, key=len, reverse=True))})[\s-]+{rest_re}(?![\w])", re.I)
    else:
        blank_re = re.compile(rf"(?<![\w'])(?:{'|'.join(re.escape(f) for f in sorted(forms, key=len, reverse=True))})(?![\w])", re.I)

    for _, en, ru in cand_sents:
        hits = blank_re.findall(en)
        if len(hits) != 1:
            continue
        if not is_multi:
            toks = [t.lower().strip("'") for t in WORD_TOK.findall(en)]
            matched_word = hits[0].lower()
            try:
                idx = toks.index(matched_word)
            except ValueError:
                idx = -1
            prev_w = toks[idx - 1] if idx > 0 else ''
            next_w = toks[idx + 1] if idx >= 0 and idx + 1 < len(toks) else ''
            if pos == 'verb' and (next_w in PHRASAL_PARTICLES or prev_w in NOUN_DET):
                continue
            if pos == 'adjective' and prev_w in NOUN_DET and next_w in {'is', 'was', 'are', 'were', 'has', 'had', 'gave', 'said', 'told', 'made', 'took', 'came', 'went'}:
                continue
            if pos == 'noun' and prev_w in NOUN_FORBID_PREV:
                continue

        ru_fold = ru.lower().replace('ё', 'е')
        for idx, t in enumerate(tr_list):
            stems = tr_stems(t)
            if stems and any(st in ru_fold for st in stems):
                if f'{pos}|{t.lower()}' not in used_prompts:
                    t_collapse = re.sub(r'([а-яе])\1+', r'\1', t.lower().replace('ё', 'е'))
                    rest = [
                        x for i, x in enumerate(tr_list)
                        if i != idx and re.sub(r'([а-яе])\1+', r'\1', x.lower().replace('ё', 'е')) != t_collapse
                    ]
                    reordered = [t] + rest
                    return reordered[:2], {'text': en, 'translation': ru}
    return None, None

added_by_level = {l: [] for _, l, _ in LEVELS}

# Sort candidates by frequency rank ascending within each level
candidates = []
for base, (lvl, pos) in base_cefr.items():
    if lvl not in added_by_level or base in bad_words or base in used_bases:
        continue
    if (base, pos) not in dict_map:
        continue
    if pos == 'verb' and ' ' not in base and base.endswith(('ed', 'ing')):
        continue
    rk = freq.get(base) if ' ' not in base else max((freq.get(p, 50000) for p in base.split()), default=50000)
    if rk is None or rk > 25000:
        continue
    # Keep level-appropriate frequency bounds so A1 doesn't pull obscure rank-15000 words and C1 doesn't pull rank-200 words
    bounds = {
        'A1': (1, 2200),
        'A2': (1, 3800),
        'B1': (150, 6000),
        'B2': (400, 9500),
        'C1': (1500, 18000),
    }[lvl]
    if not (bounds[0] <= rk <= bounds[1]):
        continue
    candidates.append((rk, base, lvl, pos))

candidates.sort()

for rk, base, lvl, pos in candidates:
    _, pdata = packs[lvl]
    if len(pdata['items']) + len(added_by_level[lvl]) >= a.per_level:
        continue
    if base in used_bases or f'{base}|{pos}' in used_keys:
        continue
    term, raw_tr, ipa, _ = dict_map[(base, pos)]
    if not ipa or not raw_tr:
        continue
    clean_trs = [t for t in raw_tr if '(' not in t and ')' not in t and len(t) <= 32]
    if not clean_trs:
        continue
    reordered_tr, ex = pick_example_and_order_tr(base, pos, clean_trs)
    if not reordered_tr or not ex:
        continue
    prompt = f'{pos}|{reordered_tr[0].lower()}'
    if prompt in used_prompts:
        continue
    used_bases.add(base)
    used_keys.add(f'{base}|{pos}')
    used_prompts.add(prompt)
    added_by_level[lvl].append({
        'term': term,
        'pos': pos,
        'translations': reordered_tr,
        'ipa': ipa,
        'examples': [ex],
        'cefr': lvl,
        'note': None,
        'rank': rk,
    })

total_words = 0
for slug, lvl, label in LEVELS:
    path, pdata = packs[lvl]
    new_items = added_by_level[lvl]
    new_items.sort(key=lambda x: (x['rank'] or 999999, x['term']))
    pdata['items'].extend(new_items)
    n = len(pdata['items'])
    total_words += n
    pdata['description'] = f'{n} useful {label} English words, most frequent first: translation, IPA, an example and usage notes.'
    with open(path, 'w', encoding='utf8', newline='\n') as fh:
        fh.write('{\n')
        fh.write(f'  "id": {json.dumps(pdata["id"])},\n')
        fh.write(f'  "name": {json.dumps(pdata["name"])},\n')
        fh.write(f'  "description": {json.dumps(pdata["description"])},\n')
        fh.write(f'  "kind": {json.dumps(pdata["kind"])},\n')
        fh.write(f'  "format": {json.dumps(pdata["format"])},\n')
        fh.write(f'  "level": {json.dumps(pdata["level"])},\n')
        fh.write('  "items": [\n')
        for idx, it in enumerate(pdata['items']):
            comma = ',' if idx + 1 < n else ''
            fh.write('    ' + json.dumps(it, ensure_ascii=False, separators=(',', ':')) + comma + '\n')
        fh.write('  ]\n}\n')
    print(f'starter-{slug}: +{len(new_items)} -> {n} words', file=sys.stderr)

print(f'total starter words across A1..C1: {total_words}', file=sys.stderr)
