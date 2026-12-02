#!/usr/bin/env python3
"""Build server/data/dictionary.json.gz: compact offline EN-RU learner dictionary.

Sources (all openly licensed; downloaded by fetch_sources.sh into RAW_DIR):
  --freq       server/data/en-freq.tsv (30k lemmas, CC BY-SA 4.0 + ODbL)
  --ruwikt     kaikki-ruwikt-en.jsonl (Russian Wiktionary English entries, CC BY-SA 4.0)
  --enwikt     enwikt-compact.jsonl (English Wiktionary filtered entries, CC BY-SA 4.0)
  --ipa        ipa-en-us.txt (open-dict-data/ipa-dict en_US, MIT)
  --cefrj      cefrj-1.5.csv (CEFR-J Wordlist v1.5, Tono Lab, attribution)
  --octanove   octanove-c1c2-1.0.csv (Octanove C1/C2 profile, CC BY-SA 4.0)
  --tatoeba    tatoeba-en-ru-*.tsv.gz (Tatoeba EN-RU parallel sentences, CC BY 2.0)
  --lemmas     lemmatization-en.txt (Mechura, ODbL)
  --bad        LDNOOBW English list (CC BY 4.0)
  --packs-dir  server/data/packs (curated starter-*.json and irregular-verbs.json)
  --out        server/data/dictionary.json.gz
"""
import argparse, collections, csv, glob, gzip, json, os, re, sys

ap = argparse.ArgumentParser()
ap.add_argument('--freq', required=True)
ap.add_argument('--ruwikt', required=True)
ap.add_argument('--enwikt', required=True)
ap.add_argument('--ipa', required=True)
ap.add_argument('--cefrj', required=True)
ap.add_argument('--octanove', required=True)
ap.add_argument('--tatoeba', nargs='+', required=True)
ap.add_argument('--lemmas', required=True)
ap.add_argument('--bad', required=True)
ap.add_argument('--packs-dir', required=True)
ap.add_argument('--out', required=True)
a = ap.parse_args()

CORE_POS = (
    'noun', 'verb', 'adjective', 'adverb', 'phrasal_verb', 'idiom',
    'phrase', 'preposition', 'conjunction', 'pronoun', 'interjection', 'other',
)
POS_ORDER = {p: i for i, p in enumerate(CORE_POS)}
CEFR_ORDER = {'A1': 1, 'A2': 2, 'B1': 3, 'B2': 4, 'C1': 5, 'C2': 6}

SKIP_WIKT_POS = {
    'name', 'abbrev', 'suffix', 'prefix', 'infix', 'interfix',
    'circumfix', 'symbol', 'punct', 'character', 'num',
}

def map_pos(raw_pos, word, is_phrasal=False, is_idiom=False):
    p = (raw_pos or '').strip().lower()
    if p in SKIP_WIKT_POS:
        return None
    multi = ' ' in word.strip()
    if is_idiom:
        return 'idiom'
    if is_phrasal or (p == 'verb' and multi):
        return 'phrasal_verb'
    if p in ('noun',):
        return 'phrase' if multi and len(word.split()) > 2 else 'noun'
    if p in ('verb',):
        return 'verb'
    if p in ('adj', 'adjective'):
        return 'adjective'
    if p in ('adv', 'adverb', 'adv_phrase'):
        return 'phrase' if multi else 'adverb'
    if p in ('prep', 'preposition', 'prep_phrase', 'postp'):
        return 'phrase' if multi else 'preposition'
    if p in ('conj', 'conjunction'):
        return 'phrase' if multi else 'conjunction'
    if p in ('pron', 'pronoun'):
        return 'pronoun'
    if p in ('intj', 'interj', 'interjection', 'onomatopeia'):
        return 'interjection'
    if p in ('det', 'determiner', 'article', 'particle', 'contraction'):
        return 'other'
    if p in ('phrase', 'proverb'):
        return 'idiom' if len(word.split()) >= 3 else 'phrase'
    return None

def norm_key(term):
    t = re.sub(r'\s+', ' ', term.strip().lower())
    return t[3:] if t.startswith('to ') else t

def display_term(base, pos):
    b = re.sub(r'\s+', ' ', base.strip())
    if b.lower().startswith('to '):
        b = b[3:].strip()
    if pos in ('verb', 'phrasal_verb'):
        return f'to {b}'
    return b

# 1. Frequency ranks & bad-words filter
freq = {}
with open(a.freq, encoding='utf8') as fh:
    next(fh)
    for line in fh:
        p = line.strip().split('\t')
        if len(p) >= 2:
            freq[p[0].lower()] = int(p[1])

bad_words = set()
if os.path.exists(a.bad):
    with open(a.bad, encoding='utf8') as fh:
        for line in fh:
            w = line.strip().lower()
            if w:
                bad_words.add(w)

# 2. Lemmatization & irregular forms
form_to_lemmas = collections.defaultdict(list)
lemma_to_forms = collections.defaultdict(set)
with open(a.lemmas, encoding='utf-8-sig') as fh:
    for line in fh:
        p = line.rstrip('\r\n').split('\t')
        if len(p) != 2:
            continue
        lem, tok = p[0].strip().lower(), p[1].strip().lower()
        if lem and tok and lem != tok and re.match(r'^[a-z]+$', lem) and re.match(r'^[a-z]+$', tok):
            if lem in freq:
                form_to_lemmas[tok].append(lem)
                lemma_to_forms[lem].add(tok)

irr_path = os.path.join(a.packs_dir, 'irregular-verbs.json')
if os.path.exists(irr_path):
    irr = json.load(open(irr_path, encoding='utf8'))
    for item in irr.get('items', []):
        v = item['verb'].lower()
        for f in item.get('past', []) + item.get('participle', []):
            fl = f.strip().lower()
            if fl and fl != v:
                if v not in form_to_lemmas[fl]:
                    form_to_lemmas[fl].insert(0, v)
                lemma_to_forms[v].add(fl)

def regular_candidates(w):
    c = [w]
    def add(s):
        if len(s) >= 2 and s not in c:
            c.append(s)
    def undouble(s):
        return s[:-1] if len(s) >= 2 and s[-1] == s[-2] and s[-1] not in 'aeiou' else None
    if w.endswith('ies'): add(w[:-3] + 'y')
    if w.endswith('ied'): add(w[:-3] + 'y')
    if w.endswith('es'): add(w[:-2])
    if w.endswith('s') and not w.endswith('ss'): add(w[:-1])
    for suf in ('ed', 'ing', 'er', 'est'):
        if not w.endswith(suf):
            continue
        stem = w[:-len(suf)]
        add(stem)
        add(stem + 'e')
        u = undouble(stem)
        if u: add(u)
        if stem.endswith('i'): add(stem[:-1] + 'y')
    return c

irregular_forms = {}
for tok, lems in form_to_lemmas.items():
    uniq = sorted(set(lems), key=lambda l: freq.get(l, 999999))
    reg = set(regular_candidates(tok))
    extra = [l for l in uniq if l not in reg]
    if extra:
        irregular_forms[tok] = extra[:3]

# 3. CEFR-J + Octanove profile
CEFR_POS_MAP = {
    'noun': 'noun', 'verb': 'verb', 'adjective': 'adjective', 'adverb': 'adverb',
    'preposition': 'preposition', 'conjunction': 'conjunction', 'pronoun': 'pronoun',
    'interjection': 'interjection', 'determiner': 'other', 'number': 'other',
    'modal auxiliary': 'verb', 'be-verb': 'verb', 'do-verb': 'verb', 'have-verb': 'verb',
    'infinitive-to': 'other', 'phrasal verb': 'phrasal_verb',
}
cefr_by_key_pos = {}
cefr_by_key = {}
cefr_headwords = set()

for path in (a.cefrj, a.octanove):
    with open(path, encoding='utf8') as fh:
        for row in csv.DictReader(fh):
            lvl = (row.get('CEFR') or '').strip().upper()
            if lvl not in CEFR_ORDER:
                continue
            rpos = CEFR_POS_MAP.get((row.get('pos') or '').strip().lower())
            hw_raw = (row.get('headword') or '').strip()
            for part in hw_raw.split('/'):
                part = re.sub(r'\([^)]*\)', '', part).strip().lower()
                if not part or not re.match(r"^[a-z][a-z' -]*$", part):
                    continue
                cefr_headwords.add(part)
                if rpos:
                    prev = cefr_by_key_pos.get((part, rpos))
                    if not prev or CEFR_ORDER[lvl] < CEFR_ORDER[prev]:
                        cefr_by_key_pos[(part, rpos)] = lvl
                prev_any = cefr_by_key.get(part)
                if not prev_any or CEFR_ORDER[lvl] < CEFR_ORDER[prev_any]:
                    cefr_by_key[part] = lvl

# 4. General American IPA normalization & ipa-dict
VOWEL_GROUPS = re.compile(r'[aeiouɪʊɛɔæʌəɚɝɑɒ]+')

def clean_ipa(raw):
    if not raw:
        return None
    s = raw.strip().strip('/[]').strip()
    if not s:
        return None
    # Split alternatives separated by comma, semicolon, tilde or slash
    s = re.split(r'\s*(?:[,;~]|/\s+|\s+/)\s*', s)[0].strip().strip('/[]')
    # Strip tie bars and syllabic/non-syllabic diacritics (\u032f, \u0361, \u035c, \u0329)
    s = re.sub(r'([mnlr])\u0329', r'ə\1', s)
    s = s.replace('\u0329', '').replace('\u032f', '').replace('\u0361', '').replace('\u035c', '')
    # Normalize ASCII apostrophe used as primary stress mark in some Wiktionary entries ("'bæləns" -> "ˈbæləns")
    s = re.sub(r"(?:^|(?<=\s))'(?=[a-zɪʊɛɔæʌəɚɝɑɒθðʃʒŋɡ])", 'ˈ', s)
    s = s.replace('ɹ', 'r').replace('ɐ', 'ə').replace('ɫ', 'l').replace('.', '')
    s = re.sub(r'\(([əɪ])\)([lmnr])', r'\1\2', s)
    s = s.replace('(', '').replace(')', '')
    s = s.replace('ɜːr', 'ɝ').replace('ɜr', 'ɝ').replace('ər', 'ɚ')
    s = s.replace('iː', 'i').replace('uː', 'u').replace('ɑː', 'ɑ').replace('ɔː', 'ɔ')
    # Reject Southern-US monophthongized 'aː' where standard GA has 'aɪ'
    if 'aː' in s:
        return None
    s = re.sub(r'\s+', ' ', s).strip()
    # Drop primary stress mark on monosyllabic single words ("ˈfraʊn" -> "fraʊn")
    if ' ' not in s and s.startswith('ˈ') and 'ˌ' not in s and len(VOWEL_GROUPS.findall(s)) <= 1:
        s = s[1:]
    return s if 1 <= len(s) <= 80 else None

ipa_dict = {}
with open(a.ipa, encoding='utf8') as fh:
    for line in fh:
        if '\t' not in line:
            continue
        w, ipas = line.rstrip('\r\n').split('\t', 1)
        wl = w.strip().lower()
        if wl and wl not in ipa_dict:
            c = clean_ipa(ipas)
            if c:
                ipa_dict[wl] = c

UNSTRESSED_PARTICLES = {'to': 'tə', 'of': 'əv', 'a': 'ə', 'an': 'ən', 'the': 'ðə', 'for': 'fɚ'}

def compose_phrase_ipa(key):
    parts = key.split()
    if len(parts) < 2:
        return ipa_dict.get(key)
    out = []
    for i, p in enumerate(parts):
        if i > 0 and p in UNSTRESSED_PARTICLES:
            out.append(UNSTRESSED_PARTICLES[p])
            continue
        w_ipa = ipa_dict.get(p)
        if not w_ipa:
            return None
        out.append(w_ipa)
    return ' '.join(out)

# 5. Russian translation cleaning
BAD_GLOSS_MARK = re.compile(
    r'\b(устар\.|арх\.|обсц\.|вульг\.|бран\.|груб\.|табуир\.|диал\.|рег\.|истор\.|прост\.)',
    re.I,
)
ABBR_PREFIX = re.compile(r'^(?:(?:[а-яё-]{1,10}\.|в разн\. знач\.|гл\. обр\.|т\. е\.|и т\. п\.|только мн\.|обычно|часто|преим\.)[,;\s]*)+', re.I)
META_START = re.compile(
    r'^(?:действие|свойство|состояние|качество|значение|признак)\s+по\s+значению|'
    r'^(?:то же, что|см\.|ср\.|сокр\. от|аббр\. от|прич\.|дееприч\.|гл\.|сущ\.|прил\.|нареч\.|'
    r'прош\. вр\.|наст\. вр\.|мн\. ч\. от|ж\. р\. к|уменьш\.|ласк\.|увелич\.|'
    r'связанный с|относящийся к|принадлежащий|характерный для|основанный на|имеющий форму)',
    re.I,
)
ARCHAIC_RU = re.compile(r'[ѣіѳѵѢІѲѴ]|ъ(?=$|[^а-яё])', re.I)
CYRILLIC = re.compile(r'[а-яА-ЯёЁ]')
LATIN = re.compile(r'[a-zA-Z]')
SUBORDINATE = re.compile(r'^(?:что|как|который|которая|которое|которые|где|когда|чтобы|если|или|а также|то есть)\b', re.I)

def split_outside_parens(s, sep):
    out, buf, depth = [], [], 0
    for ch in s:
        if ch == '(':
            depth += 1
            buf.append(ch)
        elif ch == ')' and depth > 0:
            depth -= 1
            buf.append(ch)
        elif ch == sep and depth == 0:
            out.append(''.join(buf))
            buf = []
        else:
            buf.append(ch)
    out.append(''.join(buf))
    return out

def clean_ru_piece(raw):
    s = raw.replace('\u0301', '').replace('\u00a0', ' ').strip()
    s = re.sub(r'\s+', ' ', s)
    if not s or ARCHAIC_RU.search(s):
        return None
    # Reject entries wrapped wholly in parentheses like "(английская фамилия)"
    if s.startswith('(') and s.endswith(')'):
        return None
    s = ABBR_PREFIX.sub('', s).strip(' ,;:-—·.')
    if ' — ' in s:
        s = s.split(' — ', 1)[0].strip()
    if ': ' in s:
        s = s.split(': ', 1)[0].strip()
    s = re.sub(r'\[[^\]]*\]', '', s).strip()
    # Drop parenthetical aspectual duplicates like "бросать (бросить)" or wiki register tags
    s = re.sub(r'\((?:[^)]*(?:устар|брит|амер|разг|книжн|перен|досл|букв|спец|прост|табу|фамили|имя)[^)]*)\)', '', s, flags=re.I).strip()
    s = re.sub(r'^([а-яёА-ЯЁ-]+)\s+\([а-яёА-ЯЁ-]+(?:ть|ться|ти|чь)\)$', r'\1', s)
    s = ABBR_PREFIX.sub('', s).strip(' ,;:-—·.')
    s = re.sub(r'\(\s*\)', '', s)
    s = re.sub(r'\s+', ' ', s).strip(' ,;:-—·.')
    if not s or (s.startswith('(') and s.endswith(')')) or s.count('(') != s.count(')'):
        return None
    if not CYRILLIC.search(s) or LATIN.search(s):
        return None
    if META_START.search(s):
        return None
    if len(s) > 44 or len(s.split()) > 5:
        return None
    if any(ch in s for ch in ('«', '»', '"', '?', '!', '/', '\\', '=', '<', '>')):
        return None
    return s

def extract_ru_glosses(gloss):
    if not gloss or BAD_GLOSS_MARK.search(gloss):
        return []
    res = []
    for semi in split_outside_parens(gloss, ';'):
        semi = ABBR_PREFIX.sub('', semi.strip())
        parts = [p.strip() for p in split_outside_parens(semi, ',')]
        if len(parts) > 1 and all(1 <= len(p.split()) <= 4 and not SUBORDINATE.match(p) for p in parts):
            cands = parts
        else:
            cands = [semi]
        for c in cands:
            cleaned = clean_ru_piece(c)
            if cleaned:
                res.append(cleaned)
    return res

# 6. Load Kaikki enwiktionary FIRST (so we know phrasal_verb keys when loading ruwiktionary)
enwikt_data = collections.defaultdict(lambda: {'tr_sense': [], 'tr_top': [], 'ipa_us': None, 'ipa_any': None, 'alt': []})
phrasal_keys = set()
PHRASAL_PARTICLES = {'up', 'out', 'off', 'on', 'in', 'down', 'away', 'back', 'over', 'through', 'into', 'after', 'around', 'along', 'about', 'apart', 'aside', 'by', 'forward', 'for', 'with', 'of', 'from', 'to'}

with open(a.enwikt, encoding='utf8') as fh:
    for line in fh:
        d = json.loads(line)
        w = (d.get('w') or '').strip()
        if w != w.lower() and not w.lower().startswith('i '):
            continue
        wl = norm_key(w)
        if not wl or wl in bad_words:
            continue
        pos = map_pos(d.get('pos'), wl, is_phrasal=d.get('phrasal', False), is_idiom=d.get('idiom', False))
        if not pos:
            continue
        if pos == 'verb' and ' ' not in wl and wl.endswith(('ed', 'ing')) and wl in form_to_lemmas:
            continue
        senses_all = d.get('senses', [])
        if senses_all and all(
            any(p in (s.get('g') or '').lower() for p in ('past tense of', 'past participle of', 'present participle of', 'gerund of', 'plural of', 'third-person singular'))
            for s in senses_all
        ):
            continue
        if pos == 'phrasal_verb':
            phrasal_keys.add(wl)
        rec = enwikt_data[(wl, pos)]
        for ipa in d.get('us_ipa', []):
            c = clean_ipa(ipa)
            if c and not rec['ipa_us']:
                rec['ipa_us'] = c
        for ipa in d.get('ipa', []):
            c = clean_ipa(ipa)
            if c and not rec['ipa_any']:
                rec['ipa_any'] = c
        for s in d.get('senses', []):
            for rw in s.get('ru', []):
                c = clean_ru_piece(rw)
                if c:
                    rec['tr_sense'].append(c)
        for t in d.get('ru', []):
            c = clean_ru_piece(t.get('w', ''))
            if c:
                rec['tr_top'].append(c)
        for alt in d.get('alt', []):
            al = norm_key(alt)
            if al and al != wl and al not in rec['alt']:
                rec['alt'].append(al)

ruwikt_data = collections.defaultdict(lambda: {'tr': [], 'ipa_us': None, 'ipa_any': None, 'ex': []})
with open(a.ruwikt, encoding='utf8') as fh:
    for line in fh:
        d = json.loads(line)
        w = (d.get('word') or '').strip()
        wl = norm_key(w)
        if not wl or wl in bad_words or not re.match(r"^[a-z][a-z' -]{0,45}[a-z]$|^[a-z]$", wl):
            continue
        pos = map_pos(d.get('pos'), wl)
        if not pos:
            continue
        if pos == 'verb' and ' ' not in wl and wl.endswith(('ed', 'ing')) and wl in form_to_lemmas:
            continue
        # Unify ruwiktionary "phrase" with phrasal_verb when enwiktionary (or verb+particle pattern) marks it phrasal_verb
        if pos in ('phrase', 'idiom') and wl in phrasal_keys:
            pos = 'phrasal_verb'
        rec = ruwikt_data[(wl, pos)]
        for snd in (d.get('sounds') or []):
            ipa = snd.get('ipa')
            if not ipa:
                continue
            rtags = ' '.join(snd.get('raw_tags') or [])
            audio = snd.get('audio') or ''
            c = clean_ipa(ipa)
            if not c:
                continue
            if 'США' in rtags or 'us' in audio.lower():
                if not rec['ipa_us']:
                    rec['ipa_us'] = c
            elif 'Великобритания' not in rtags and 'Австралия' not in rtags:
                if not rec['ipa_any']:
                    rec['ipa_any'] = c
        for s in (d.get('senses') or []):
            if 'no-gloss' in (s.get('tags') or []):
                continue
            for g in (s.get('glosses') or []):
                for tr in extract_ru_glosses(g):
                    rec['tr'].append(tr)
            for ex in (s.get('examples') or []):
                et = (ex.get('text') or '').strip()
                er = (ex.get('translation') or '').replace('\u0301', '').strip()
                if et and er and 15 <= len(et) <= 100 and 10 <= len(er) <= 120 and CYRILLIC.search(er):
                    if not any(ch in et for ch in ('[', ']', '…', '...')):
                        rec['ex'].append((et, er))

# 7. Index clean Tatoeba EN-RU sentences with light POS cues
WORD_TOK = re.compile(r"[A-Za-z']+")
TOM_MARY = re.compile(r'\b(?:Tom|Mary|Sami|Layla|Fadil|Dan|Linda|John|Boston|Australia)\b')
BAD_EX_RE = re.compile(r'\b(?:' + '|'.join(re.escape(w) for w in list(bad_words)[:400] if len(w) >= 4 and w.isalpha()) + r')\b', re.I)

NOUN_PREV = {'a', 'an', 'the', 'my', 'your', 'his', 'her', 'our', 'their', 'this', 'that', 'these', 'those', 'every', 'no', 'some', 'any', 'good', 'new', 'big', 'small', 'old'}
VERB_PREV = {'to', 'i', 'you', 'we', 'they', 'he', 'she', 'can', 'cannot', "can't", 'will', "won't", 'would', 'could', 'should', 'must', 'may', 'might', "don't", "didn't", "doesn't", 'please', 'never', 'always', 'often'}
ADJ_PREV = {'is', 'are', 'was', 'were', 'be', 'been', 'am', 'very', 'quite', 'so', 'too', 'really', 'pretty', 'seem', 'seems', 'seemed', 'look', 'looks', 'looked', 'feel', 'feels', 'felt', 'become', 'became'}

tatoeba_any = {}         # lemma -> (score, en, ru)
tatoeba_pos = {}         # (lemma, pos) -> (score, en, ru)
tatoeba_phrase = {}      # phrase_key -> (score, en, ru)
target_phrases = {k for (k, _) in (set(enwikt_data.keys()) | set(ruwikt_data.keys())) if ' ' in k}
phrases_by_first = collections.defaultdict(list)
for pk in target_phrases:
    fw = pk.split()[0]
    phrases_by_first[fw].append((pk, pk.split()))

seen_en = set()
for tpath in a.tatoeba:
    if not os.path.exists(tpath):
        continue
    with gzip.open(tpath, 'rt', encoding='utf8') as fh:
        for line in fh:
            cols = line.rstrip('\r\n').split('\t')
            if len(cols) < 2:
                continue
            en, ru = None, None
            for col in cols:
                col = col.strip()
                if not col:
                    continue
                if en is None and LATIN.search(col) and not CYRILLIC.search(col):
                    en = col
                elif ru is None and CYRILLIC.search(col) and not LATIN.search(col):
                    ru = col
            if not en or not ru or en in seen_en:
                continue
            if not (18 <= len(en) <= 90 and 10 <= len(ru) <= 110):
                continue
            if not en[0].isupper() or en[-1] not in '.?!':
                continue
            wcount = len(en.split())
            if not (4 <= wcount <= 13):
                continue
            if BAD_EX_RE.search(en):
                continue
            seen_en.add(en)
            base_score = (10 if TOM_MARY.search(en) else 0) + abs(wcount - 7)
            raw_toks = [t.lower().strip("'") for t in WORD_TOK.findall(en)]
            tok_lemmas = []
            for tok in raw_toks:
                lems = {tok}
                for reg in regular_candidates(tok):
                    if reg in freq:
                        lems.add(reg)
                for irr in form_to_lemmas.get(tok, ()):
                    lems.add(irr)
                tok_lemmas.append((tok, lems))

            for idx, (tok, lems) in enumerate(tok_lemmas):
                if len(tok) < 2:
                    continue
                prev_tok = tok_lemmas[idx - 1][0] if idx > 0 else ''
                for lem in lems:
                    prev_best = tatoeba_any.get(lem)
                    if prev_best is None or base_score < prev_best[0]:
                        tatoeba_any[lem] = (base_score, en, ru)
                    # Light POS matching
                    if prev_tok in VERB_PREV or (tok != lem and tok.endswith(('ed', 'ing'))):
                        k = (lem, 'verb')
                        if k not in tatoeba_pos or base_score < tatoeba_pos[k][0]:
                            tatoeba_pos[k] = (base_score, en, ru)
                    if prev_tok in NOUN_PREV or (tok != lem and tok.endswith('s') and prev_tok not in {'he', 'she', 'it'}):
                        k = (lem, 'noun')
                        if k not in tatoeba_pos or base_score < tatoeba_pos[k][0]:
                            tatoeba_pos[k] = (base_score, en, ru)
                    if prev_tok in ADJ_PREV:
                        k = (lem, 'adjective')
                        if k not in tatoeba_pos or base_score < tatoeba_pos[k][0]:
                            tatoeba_pos[k] = (base_score, en, ru)
                # Phrase check starting at idx
                for lem in lems:
                    if lem in phrases_by_first:
                        for pk, pwords in phrases_by_first[lem]:
                            n = len(pwords)
                            if idx + n <= len(tok_lemmas) and all(pwords[j] in tok_lemmas[idx + j][1] for j in range(1, n)):
                                prev_p = tatoeba_phrase.get(pk)
                                if prev_p is None or base_score < prev_p[0]:
                                    tatoeba_phrase[pk] = (base_score, en, ru)

# 8. Curated starter packs (highest priority)
curated = {}
for ppath in sorted(glob.glob(os.path.join(a.packs_dir, 'starter-*.json'))):
    pdata = json.load(open(ppath, encoding='utf8'))
    for it in pdata.get('items', []):
        pos = it['pos']
        key = norm_key(it['term'])
        ex0 = (it.get('examples') or [None])[0]
        curated[(key, pos)] = {
            'term': display_term(key, pos),
            'pos': pos,
            'translations': it['translations'][:5],
            'ipa': clean_ipa(it.get('ipa')) or it.get('ipa'),
            'cefr': it.get('cefr'),
            'ex': (ex0['text'], ex0.get('translation')) if ex0 else None,
            'note': it.get('note'),
        }

# 9. Merge candidate (key, pos) entries
def merge_translations(en_sense, en_top, ru_gloss):
    top_en = {x.lower() for x in (en_sense[:3] if en_sense else en_top[:3])}
    ru_set = {x.lower() for x in ru_gloss[:4]}
    primary_both = top_en & ru_set
    ordered = []
    seen = set()
    def push(items, filt=None):
        for x in items:
            xl = x.lower().replace('ё', 'е')
            if xl in seen:
                continue
            if filt is not None and x.lower() not in filt:
                continue
            seen.add(xl)
            ordered.append(x)
    # 1) Consensus among primary senses, then Sense 1 of enwiktionary, then ruwiktionary, then rest
    push(en_sense[:3], filt=primary_both)
    push(ru_gloss[:4], filt=primary_both)
    push(en_sense[:2])
    push(ru_gloss[:2])
    push(en_sense)
    push(ru_gloss)
    push(en_top)
    return ordered[:4]

def rank_of_key(key):
    parts = [p for p in re.split(r"[\s-]+", key) if p]
    if not parts:
        return None
    if len(parts) == 1 and key in freq:
        return freq[key]
    ranks = []
    for p in parts:
        r = freq.get(p)
        if r is None:
            for cand in regular_candidates(p):
                if cand in freq:
                    r = freq[cand]
                    break
        if r is None:
            return None
        ranks.append(r)
    return max(ranks)

def infer_cefr(key, pos, r):
    c = cefr_by_key_pos.get((key, pos)) or cefr_by_key.get(key)
    if c:
        return c
    if ' ' not in key and r is not None:
        if r <= 800: return 'A1'
        if r <= 1800: return 'A2'
        if r <= 3300: return 'B1'
        if r <= 5800: return 'B2'
        if r <= 10500: return 'C1'
        if r <= 18000: return 'C2'
    return None

all_keys = set(curated.keys()) | set(ruwikt_data.keys()) | set(enwikt_data.keys())

# Keys whose pronunciation genuinely depends on POS (heteronyms like record, abuse, live, close, use).
ipas_per_key = collections.defaultdict(set)
for (k, _), rec in enwikt_data.items():
    if rec['ipa_us']:
        ipas_per_key[k].add(rec['ipa_us'])
for (k, _), rec in ruwikt_data.items():
    if rec['ipa_us']:
        ipas_per_key[k].add(rec['ipa_us'])
heteronym_keys = {k for k, s in ipas_per_key.items() if len(s) > 1}

entries = []
for (key, pos) in all_keys:
    if key in bad_words or len(key) > 50:
        continue
    if len(key) == 1 and key not in ('a', 'i'):
        continue
    r = rank_of_key(key)
    in_core = (key in freq) or (key in cefr_headwords) or ((key, pos) in curated)
    if not in_core:
        if pos not in ('phrasal_verb', 'idiom', 'phrase') or (r is not None and r > 5000):
            continue

    if (key, pos) in curated:
        c = curated[(key, pos)]
        tr = c['translations']
        ipa = c['ipa'] or ipa_dict.get(key) or compose_phrase_ipa(key)
        cefr = c['cefr'] or infer_cefr(key, pos, r)
        ex = c['ex']
        note = c['note']
    else:
        en_rec = enwikt_data.get((key, pos))
        ru_rec = ruwikt_data.get((key, pos))
        en_sense = list(en_rec['tr_sense']) if en_rec else []
        en_top = list(en_rec['tr_top']) if en_rec else []
        ru_tr = list(ru_rec['tr']) if ru_rec else []
        if not (en_sense or en_top or ru_tr) and en_rec and en_rec['alt']:
            for alt in en_rec['alt']:
                ae = enwikt_data.get((alt, pos))
                ar = ruwikt_data.get((alt, pos))
                if ae:
                    en_sense.extend(ae['tr_sense'])
                    en_top.extend(ae['tr_top'])
                if ar:
                    ru_tr.extend(ar['tr'])
                if en_sense or en_top or ru_tr:
                    break
        tr = merge_translations(en_sense, en_top, ru_tr)
        if not tr:
            continue
        if not in_core and pos != 'phrasal_verb' and len(en_sense) == 0 and len(ru_tr) == 0:
            continue
        if ' ' not in key and key not in heteronym_keys and key in ipa_dict:
            ipa = ipa_dict[key]
        else:
            ipa = (
                (en_rec and en_rec['ipa_us'])
                or (ru_rec and ru_rec['ipa_us'])
                or (ipa_dict.get(key) if ' ' not in key else None)
                or (en_rec and en_rec['ipa_any'])
                or (ru_rec and ru_rec['ipa_any'])
                or (compose_phrase_ipa(key) if ' ' in key else None)
            )
        cefr = infer_cefr(key, pos, r)
        if not cefr and en_rec and en_rec['alt']:
            for alt in en_rec['alt']:
                cefr = cefr_by_key_pos.get((alt, pos)) or cefr_by_key.get(alt)
                if cefr:
                    break
        ex = None
        if ' ' in key:
            if key in tatoeba_phrase:
                _, et, er = tatoeba_phrase[key]
                ex = (et, er)
            elif ru_rec and ru_rec['ex']:
                ex = ru_rec['ex'][0]
        else:
            hit = tatoeba_pos.get((key, pos)) or tatoeba_any.get(key)
            if hit:
                _, et, er = hit
                ex = (et, er)
            elif ru_rec and ru_rec['ex']:
                ex = ru_rec['ex'][0]
        note = None

    term = display_term(key, pos)
    sort_rank = r if r is not None else 50000
    tr_evidence = len(enwikt_data[(key, pos)]['tr_sense']) * 3 + len(ruwikt_data[(key, pos)]['tr']) + (20 if (key, pos) in curated else 0)
    entries.append((sort_rank, key, -tr_evidence, POS_ORDER.get(pos, 99), term, pos, tr, ipa, cefr, ex, note))

entries.sort(key=lambda x: (x[0], x[1], x[2], x[3]))

compact_entries = []
for _, _, _, _, term, pos, tr, ipa, cefr, ex, note in entries:
    row = [term, pos, tr, ipa, cefr]
    if ex or note:
        row.append(ex[0] if ex else None)
        row.append(ex[1] if ex else None)
    if note:
        row.append(note)
    while row and row[-1] is None and len(row) > 5:
        row.pop()
    compact_entries.append(row)

payload = {
    'version': 1,
    'entries': compact_entries,
    'forms': {k: irregular_forms[k] for k in sorted(irregular_forms)},
}

raw_json = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).encode('utf8')
os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
with gzip.GzipFile(filename='', mode='wb', fileobj=open(a.out, 'wb'), compresslevel=9, mtime=0) as gz:
    gz.write(raw_json)

print(
    f'wrote {len(compact_entries)} entries, {len(irregular_forms)} irregular forms -> {a.out} '
    f'({len(raw_json)/1024:.0f} KB raw, {os.path.getsize(a.out)/1024:.0f} KB gz)',
    file=sys.stderr,
)
