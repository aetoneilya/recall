#!/bin/sh
# Download the raw inputs into a scratch dir (NOT into the repo). Network needed; the server never runs this.
# usage: fetch_sources.sh /path/to/empty/raw-dir      (behind a corporate proxy the env -u ... below bypasses it)
set -e
RAW="${1:?raw dir}"; HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$RAW"/wf "$RAW"/lem "$RAW"/hs "$RAW"/bad "$RAW"/prev "$RAW"/nat "$RAW"/dict
get() { env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy curl -sSL --compressed -m 300 -A "Mozilla/5.0" -o "$1" "$2"; }
get "$RAW/wf/wordfreq-3.1.1-py3-none-any.whl" https://files.pythonhosted.org/packages/24/61/62835c475d69872d30689f284497853fe33fe1d6dd18f57346d13305861d/wordfreq-3.1.1-py3-none-any.whl
# only the data file is extracted from the wheel; no code from it is executed
mkdir -p "$RAW/wf-x" && unzip -oq "$RAW/wf/wordfreq-3.1.1-py3-none-any.whl" 'wordfreq/data/large_en.msgpack.gz' 'wordfreq-3.1.1.dist-info/*' -d "$RAW/wf-x"
get "$RAW/lem/lemmatization-en.txt" https://raw.githubusercontent.com/michmech/lemmatization-lists/master/lemmatization-en.txt
for f in index.dic index.aff license; do get "$RAW/hs/$f" https://raw.githubusercontent.com/wooorm/dictionaries/main/dictionaries/en/$f; done
get "$RAW/bad/en" https://raw.githubusercontent.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words/master/en
get "$RAW/prev/esm2.xlsx" "https://static-content.springer.com/esm/art%3A10.3758%2Fs13428-018-1077-9/MediaObjects/13428_2018_1077_MOESM2_ESM.xlsx"
for n in first second third fourth fifth sixth seventh eighth ninth tenth; do   # validation only, not redistributed
  get "$RAW/nat/headwords-$n-thousand.pdf" "https://www.wgtn.ac.nz/lals/resources/paul-nations-resources/vocabulary-lists/bnccoca-headword-lists/headwords-$n-thousand.pdf"
done
# Open dictionary & CEFR sources (CC BY-SA 4.0 / MIT / CC BY 2.0):
get "$RAW/dict/cefrj-1.5.csv" "https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/cefrj-vocabulary-profile-1.5.csv"
get "$RAW/dict/octanove-c1c2-1.0.csv" "https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/octanove-vocabulary-profile-c1c2-1.0.csv"
get "$RAW/dict/ipa-en-us.txt" "https://raw.githubusercontent.com/open-dict-data/ipa-dict/master/data/en_US.txt"
get "$RAW/dict/tatoeba-en-ru-train.tsv.gz" "https://huggingface.co/datasets/sentence-transformers/parallel-sentences/resolve/main/Tatoeba/Tatoeba-en-ru-train.tsv.gz"
get "$RAW/dict/tatoeba-en-ru-dev.tsv.gz" "https://huggingface.co/datasets/sentence-transformers/parallel-sentences/resolve/main/Tatoeba/Tatoeba-en-ru-dev.tsv.gz"
get "$RAW/dict/kaikki-ruwikt-en.jsonl" "https://kaikki.org/ruwiktionary/%D0%90%D0%BD%D0%B3%D0%BB%D0%B8%D0%B9%D1%81%D0%BA%D0%B8%D0%B9/kaikki.org-dictionary-%D0%90%D0%BD%D0%B3%D0%BB%D0%B8%D0%B9%D1%81%D0%BA%D0%B8%D0%B9.jsonl"
env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy curl -sSL --compressed -m 600 -A "Mozilla/5.0" \
  "https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl" \
  | python3 -I "$HERE/extract_enwikt.py" --freq "$HERE/../en-freq.tsv" --cefr "$RAW/dict/cefrj-1.5.csv" "$RAW/dict/octanove-c1c2-1.0.csv" --out "$RAW/dict/enwikt-compact.jsonl"
