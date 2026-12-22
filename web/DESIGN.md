---
name: Mnemosyne
description: A calm, one-handed study tool where the card is the hero.
colors:
  paper: "#f4f6f9"
  card: "#ffffff"
  paper-shade: "#ebeff6"
  ink: "#151b26"
  ink-muted: "#5a6476"
  ink-faint: "#677183"
  cta: "#1c2434"
  accent: "#305fe5"
  again: "#c23532"
  hard: "#965b10"
  good: "#187449"
  easy: "#295ec2"
  night: "#11141c"
  night-card: "#181d28"
  night-shade: "#222938"
  night-ink: "#ebeef5"
  night-ink-muted: "#939db2"
  night-cta: "#eaeef7"
  night-accent: "#7aa2f7"
typography:
  vocab-word: { fontFamily: "var(--font-word): Sans | Serif | Rounded | Mono", fontSize: 35px, fontWeight: 650, lineHeight: 1.12, letterSpacing: -0.028em }
  vocab-answer: { fontFamily: "var(--font-word): Sans | Serif | Rounded | Mono", fontSize: 25px, fontWeight: 550, lineHeight: 1.28, letterSpacing: -0.016em }
  screen-title: { fontFamily: "SF Pro Display", fontSize: 30px, fontWeight: 700, lineHeight: 1.12, letterSpacing: -0.025em }
  question: { fontFamily: "SF Pro Display", fontSize: 20px, fontWeight: 600, lineHeight: 1.36, letterSpacing: -0.016em }
  body: { fontFamily: "system-ui (SF Pro)", fontSize: 17px, fontWeight: 400, lineHeight: 1.5 }
  pos-note: { fontFamily: "ui-serif (New York / Charter)", fontSize: 16px, fontStyle: italic, lineHeight: 1.45 }
  label-mono: { fontFamily: "ui-monospace (SF Mono)", fontSize: 11.5px, fontWeight: 600, lineHeight: 1.25 }
  code: { fontFamily: "ui-monospace (SF Mono)", fontSize: 13px, fontWeight: 400, lineHeight: 1.55 }
rounded:
  card: 16px
  button: 13px
  panel: 12px
  control: 8px
  chip: 5px
spacing:
  s1: 4px
  s2: 8px
  s3: 12px
  s4: 16px
  s5: 24px
  s6: 32px
---

# Design System: Mnemosyne

## Overview

**Creative North Star: "The index card on a quiet desk"**

Soft alabaster mist in the light theme, velvet midnight slate at night, and one crisp index card framed by a 1px hairline border that carries all the attention. Chrome recedes into calm neutrals, with numbers in monospace; primary solid buttons use deep ink (`--cta`), while a dedicated chromatic accent (`--accent` / `--mark`) brings clarity to active tabs, switches, cloze blanks, filters, progress bars, charts and heatmaps; semantic rating hues stay reserved for rating decisions and card states.

Four pure colour palettes live under Settings → Appearance (`?style=nordic|indigo|berry|mono`):
- **Nordic Slate** (default): Cool alabaster mist (`#f4f6f9` / `#11141c`), crisp white / slate card (`#ffffff` / `#181d28`), midnight primary CTAs (`#1c2434` / `#eaeef7`), and cornflower blue accent (`#305fe5` / `#7aa2f7`).
- **Paper & Indigo**: Warm ivory book page (`#f6f5f0` / `#131317`), neutral graphite at night, and editorial iris-indigo (`#4f46e5` / `#9690fb`).
- **Pearl & Berry**: Pearl paper (`#f7f4f5` / `#141216`) and raspberry-plum accent (`#b83560` / `#f085a8`).
- **Monochrome**: Gallery paper and pure carbon-obsidian (`#f5f5f4` / `#101012`) with carbon ink and brushed silver (`#27272a` / `#e4e4e8`) — zero colour outside semantic ratings.

Word typography is configured independently (`?font=sans|serif|rounded|mono`, stored in `localStorage.wordFont`, available in Telegram too): `--font-word` switches word cards, vocabulary test cards, word list headwords and the add-word headword input between native **Sans** (`SF Pro Display`), **Serif** (`New York` / `Charter`), **Rounded** (`SF Pro Rounded` / `ui-rounded`), and **Mono** (`SF Mono`).

**Key characteristics**

- The card is the only elevated surface on the review screen, framed by a crisp 1px border (`--border`); panels, stat tiles, chips and grouped lists are flat 1px-bordered surfaces.
- Three native zero-latency families (SF Pro, New York `ui-serif`, SF Mono `ui-monospace`): 100% offline with full Latin, Cyrillic and IPA coverage.
- Rating colours are semantic and fixed across themes; inside Telegram, `themeParams` override `--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--accent-text`, `--link` (and `--cta` follows `--accent`).
- Motion is short, ease-out and interruptible; nothing plays on app load.

## Colors

Restrained: warm (or studio-cool) neutrals, deep `--cta` ink for primary solid actions, and one chromatic `--accent` per visual style; the rating hues are reserved strictly for ratings, swipe feedback and card states.

### Primary & Editorial Accent
- **CTA ink** (`--cta` / `--cta-text`): primary buttons (`.btn.primary`), the Cards FAB, Check / Next in typed review and VocabTest's Know button. In Telegram it follows `button_color`.
- **Chromatic accent** (`--accent`, aliased by `--mark` and `--link`): active tab, switches, steppers, focus rings, cloze blanks, active filter chips, progress fills, CEFR badges, line charts and activity heatmaps.
- **Accent soft & ring** (`--accent-soft`, 12–16% accent over the card colour; `--accent-ring`, 26–32% accent): fills and borders behind cloze marks, active chips and selection. Derived with `color-mix`, so they follow any style or Telegram theme.

### Rating semantics
- **Again** #c23532 / #f28b88 on `color-mix` 10% (light) / 14% (dark) over `--surface`
- **Hard** #965b10 / #e7ba6c on `color-mix` 10% (light) / 14% (dark) over `--surface`
- **Good** #187449 / #6fd49e on `color-mix` 10% (light) / 14% (dark) over `--surface`
- **Easy** #295ec2 / #86b3f7 on `color-mix` 10% (light) / 14% (dark) over `--surface`

Each text colour holds ≥4.8:1 on its surface-blended fill across every palette. New / learning / review counts reuse easy / again / good (Anki's convention).

### Neutral
- **Paper** (`--bg`, #f4f6f9 / #11141c in Nordic Slate): app background, matches `theme-color` and the manifest.
- **Card** (`--surface`, #ffffff / #181d28 in Nordic Slate): cards, bordered panels, stat tiles, grouped lists, tab bar.
- **Paper shade** (`--surface-2`, #ebeff6 / #222938 in Nordic Slate): secondary buttons, search fields, segmented track, skeletons.
- **Ink / muted / faint** (`--text`, `--muted`, `--faint`): body, secondary text (≥5:1), tertiary metadata only. Faint is the quietest a text gets and still holds 4.5:1 on paper and card in every palette; nothing is made quieter with `opacity`.
- **Thumb** (`--thumb`, the card colour; at night 15% ink over the shade): the raised segment of a segmented control, lighter than its track in both themes.
- **Borders** (`--border` 11% ink, `--border-strong` 18% ink): crisp 1px framing on cards, panels, tiles, filter chips and inset list separators.

### Named Rules
**The One Elevation Rule.** Only the study card (and the Show answer button that belongs to it) casts a shadow on the review screen. Lists and panels are flat tonal surfaces.

**The Meaning-Only Colour Rule.** Rating hues never decorate. If it's green, it means Good.

## Typography

**Font:** the system stack (`-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, …`); mono is `ui-monospace` (SF Mono). No webfont: SF Pro covers Latin, Cyrillic and the IPA glyphs used in pronunciations (ˌ ˈ ə ɒ ʊ ð θ ː), costs nothing offline and follows the platform.

### Hierarchy
- **Vocab word** (650, 35px, 1.12, −0.028em, balanced; 29px for a Russian prompt and the English answer to it): the front of a word card, centred, in the word font.
- **Vocab answer** (550, 25px, 1.28, balanced): the translation.
- **Pronunciation** (400, 16px, muted, +0.01em): `/IPA/` in the system font, which draws every IPA glyph, under the English word.
- **Screen title** (700, 30px, −0.025em): iOS large-title role on top-level screens; 22px on pushed screens.
- **Question** (600, 19px, 1.38): the front of a Q&A card; also question rows in the Cards tab.
- **Body** (400, 17px, 1.5, `text-wrap: pretty`): answers, cloze prose (1.55).
- **Secondary** (400, 15px): extra, list subtitles, tables.
- **Label** (500, 13px): counts, section labels, card context, exercise instructions (14px). Sentence case in the system font: no uppercase eyebrows, and mono only for numbers.
- **Code** (SF Mono 13px / 1.55 in blocks, 0.84em inline).

### Named Rules
**The No-Jump Rule.** A revealed answer is added below the question; the question never moves. One component draws every study card (`CardFrame`): the space above the question is a share of the card's own height (18% for a word, 12% for a Russian prompt, 10% for an exercise, 7% for a question) that never gives way, and the action row keeps its 64px whatever it holds. A long answer scrolls, only as far as it takes to show the answer.

## Identity

The name is **Mnemosyne**. The icon is the app's own object: a white index card on the ink-blue field with a second card fanned behind it, and a round-stroked monogram M in the card, legible at 60px. `public/icons/icon.svg` is the source; PNGs (192, 512, maskable 512 with the art inside the 80% safe zone, full-bleed 180px apple-touch-icon) are rendered from it with `sips`.

## Layout

Phone-first single column. 16px side gutters plus safe-area insets (12px on the review screen so the card is as wide as possible). On anything wider than a phone the column stops at 640px and stays centred (`--col`, through the side paddings `--side-l` / `--side-r`, so scrollbars keep to the window's edge); from 900px the tab bar becomes an 88px rail on the left. Spacing steps 4 · 8 · 12 · 16 · 24 · 32. Review screen: one unified 44px top bar (deck switcher on the left; the offline pill, compact semantic counts `new · learning · due`, filter icon button and `+` on the right; a tap on the pill or the counts says in a toast what they mean), an active filter-chips strip rendered only when a filter is set, 2px progress while a card is shown, the card filling the rest, then the action row (64px buttons) directly above the tab bar, which sits on the home-indicator inset. The add screens and the editors share one shape (`.editor`): the form scrolls, and its one primary action stays in a 1px-bordered bar at the foot, saying where the card goes ("Add to English", "Add “bleak” to English" for a Russian word); in an editor it is the primary Save once something has changed, a plain Done until then.

Code blocks and tables bleed 10px into the card padding and scroll sideways on their own; the card scrolls vertically.

## Elevation & Depth

Flat 1px-bordered tonal layering everywhere except the study card.

- **Card** (`--shadow`: `0 1px 2px` + `0 10px 28px -8px`, warm-tinted in light, deeper with subtle top inset highlight in dark): the study card, Show answer, Handbook summary sheet and VocabTest card.
- **Lift** (`--shadow-lift`): pressed/dragged study card, bottom sheets, FAB and toast.

## Shapes

Default radii: card 16px (`--radius`), action and rating buttons 13px (`--radius-btn`), panels and grouped lists 12px (`--radius-m`), compact controls and filter chips 8px (`--radius-s`), metadata chips 5px, pills fully round. Separators are 1px `--border` hairlines.

## Components

- **Rating bar:** four equal 64px buttons (`--radius-btn`), tinted fill + crisp 1px semantic border (Good slightly stronger) + centred same-hue label, monospace tabular interval underneath, and a small arrow of the swipe it stands for (12px icon, 60%) in the top-right corner. The rating a typed answer suggests has a 2px ring, and its corner shows the Enter that takes it. Press: scale 0.95 with a deeper fill. While a swipe is in progress, the button it would commit lights up (scale 1.04, deeper fill). The bar and the swipe pill share one set of interval labels (FSRS fuzz depends on the moment, so they're computed once per card).
- **Show answer:** full-width 64px card-coloured button with a crisp `--border-strong` border, the card's shadow + subtle bottom lip, and a `Space` keycap badge on desktop pointer devices.
- **Card corner:** once the answer shows, two faint 44px targets at the card's top-right, level with the context row — ⋯ (20px dots) and the 18px pencil (the row keeps 94px clear, so nothing shifts on reveal); pressed, accent on accent-soft. The pencil opens the editor; Back returns to the same revealed card with the fix applied. ⋯ opens a small card-coloured menu under it (`--radius-m`, 1px border, soft shadow) with "Read the theory" (grammar cards) and an again-coloured × "Drop".
- **Pronunciation pill:** the speaker (18px) and the `/IPA/` in one quiet pill, 30px with a 44px hit area: tapping the transcription says the word; pressed, accent on accent-soft. It never flips the card or takes the keyboard from a typed answer. Where there is no voice at all, just the transcription.
- **Session summary:** top bar hides the zero counts and progress line; a bordered `.hero-card` groups the animated check, heading, "Next round" / "Tomorrow: 5 reviews · 1 left from today" status lines, the card's ↶ in its own corner, a 4-cell bordered stat strip (reviewed · again · new · min: monospace tabular numerals over 12px labels), and a 7-day study strip labelled with weekday initials (`S M T W T F S`, accent for days studied, today highlighted); below it, "N you missed" as a grouped list, calm action rows (what the filter leaves out, Go over them once more / Practice hard cards, +5 new cards today, other decks with work, Add), and a Check for more button.
- **Practice:** the pushed screen's header, a muted line "Doesn't change the schedule", the same card, and 64px `--radius-btn` buttons (Again in the again tint, Got it in the good tint) matching the review bar's border and typography, each with the arrow of its swipe (← / →) in the corner. The swipes, the peek and the throw are the review's, with two answers: right or up is Got it, left or down Again; the pill has no interval. The next card lies under the top one in its stacked pose.
- **No waiting screen:** when only cards that aren't showable yet are left (learning steps, the minimum gap), the session ends on the summary as above, with its "next round" line; nothing to wait in front of and no way to pull a card early (no "Show now"). Learning cards come back as a round: once 10 are showable at once. The minutes tick every 15 s, and if the app stays open the round simply opens when it's ready.
- **Handbook:** bordered search field, topics as grouped rows with a level chip, section labels per group, "My rules" last; a topic page is the summary on a 1px-bordered, shadowed card panel, a primary "Practice this", then theory cards as rows that open in place.
- **Card back (words):** the main translation, the others muted under it, one example on a quiet inset (4% ink, 12px radius, the word in bold, its translation muted), then a disclosure ("+2 examples · note ▾") that opens the rest in place. On a Russian prompt the sentence is already there: its blank is filled in where it is and the translation joins it, so there is no second example below.
- **Typed answer:** one row above the divider: a verdict pill (Correct, Almost, Not quite, Didn't know) and what was typed with the wrong letters struck. The missed letters light up green in the answer itself; something else entirely isn't compared letter by letter. When the closest accepted answer isn't the big one, the row names it after an arrow.
- **First run:** a collection with no words yet gets "Add your first words" instead: an accent-soft disc with the sparkle, one primary "Add a word" button and a bordered row for the Telegram bot.
- **Cloze marks:** the front's blank is an accent-soft pill with a 1px accent ring and "…" (inline, so punctuation stays attached); revealed, the word itself, accent on accent-soft, in its place.
- **Wikilinks:** `[[x|alias]]` on a fact renders as the alias in muted italic, not as a link.
- **Context row:** one 48px line, cut rather than wrapped, 13px muted: the direction (`EN → RU`) on words, `Q&A` on facts or the rule's title on exercises (600) · the first tag by its last part (`Books/Wuthering Heights` → Wuthering Heights) and "+N" for the rest · New pill.
- **Exercise card:** under the context row one 3px segment per item across the card (accent now, good / again once answered), a 14px instruction, then the sentence. The summary lists the items with check / cross icons and the rule under its full title.
- **Fact card:** the question in the Question style, left-aligned, 7% down; the answer is body text under the divider. Code blocks: SF Mono 13px on `--code-bg` with 1px border, scrolling sideways; inline code 0.84em on `--code-bg`.
- **Cards tab:** the list starts as high as it can. One row holds the large `--font-display` title and the deck switcher; the next, sticky, the search field and a 44px filter button (accent on accent-soft while a filter is on); then 30px bordered type pills with counts (All · Words · Q&A · Grammar; selected one accent on accent-soft), the filter's chips while there are any, and one quiet 13px line: "55 cards" or "12 of 55 cards" at the left, the sort at the right. Word rows set headwords in `--font-word` with italic serif part-of-speech labels over the translation; question rows use `--font-display` two-line titles over one muted 13px line (a rule's "Grammar · 8 exercises", then the tags' last parts); state marks at the right. Under the Grammar pill a bordered Grammar handbook row leads the list. A search orders the list by "Best match" and puts what the other decks have under it: an "In Programming" label, up to three of the same rows, and an accent "All 8 in Programming". When searching a language deck without narrowing filters, matches from the built-in dictionary not yet in the deck appear in a "Dictionary" group below (term, /IPA/, pos, CEFR, translations, faint example, and a 34px accent-soft "Add" pill with a 44px hit area). The `--cta` FAB floats above the tab bar, over the end of the column in a wide window; four tabs: Review · Cards · Progress · Settings.
- **Progress tab:** what changes from day to day comes first, all on 1px-bordered panels. The vocabulary headline (46px `--font-display`, "+5 in 30 days" beside its caption, a CEFR badge and a 6px bar toward the next level), with the test and "How it's counted" as rows under it; Activity (the streak in a line, the heatmap); Decks (a 4px bar for the share known, "25 today" and a chevron at the right: the row opens its reviews); Words in the app (words · known · mastered as 24px `--font-display` numbers over 13px labels, then the growth chart); By direction; By frequency; the ladder; Tests.
- **Charts:** they stretch to the column while strokes, dots and labels keep their size (the plot is an SVG, the labels are text). One series, one hue: `--accent`, with `--accent-soft` under a line. The heatmap has a column per week, Monday on top, months named over the week they start in, four steps of the accent, and a ring round today; its cells are square on a phone and only grow sideways in a wide column.
- **By direction (table):** a column per direction with a stacked bar of its cards at the top, a row per card state led by its state mark (so the marks are the bar's legend), and "Remembered" last. A direction that is off is faint and says so.
- **Ladder:** 44px rungs on one line through their dots (filled up to you, rings above), the label, the number at the right; "You" is a rung of its own on `--accent-soft`.
- **Disclosure row:** a list row with a chevron at the right, down when closed and up when open (in a tree it leads the row and turns from right to down); open, its label is 600 and what it opened sits under it in the same group: rows with their hairlines, or a few 14px muted lines without one. While closed it says something: a muted line under the label, or the value at the right.
- **Form fields:** a 13px/600 muted label over every control, what to put there after it in faint regular ("Pronunciation IPA, General American"), 14px between fields. A field of several controls (translations, an example with its translation) is one box, and the box takes the focus ring. What serves a field sits inside it: the speaker in Pronunciation, ✕ in an example. A translation is a chip on the shade (the main one 600 on accent-soft); tapped, it takes an accent ring, arrows and a pencil, which turns it into a field as wide as the box. A placeholder fits whole on a 320px screen.
- **Fact editor:** titled by what the card is, Question or Grammar rule. An Edit · Preview mini segment (30px) beside the Answer label; the preview is the card's Markdown on a card-coloured panel. A duplicate question shows as a hard-tinted strip under the field with Open.
- **Card in an editor:** the state mark, then the direction ("EN → RU" and a muted "recognise") or, for a question's only card, the state itself; under it "Known · due in 8d" and "Recall 95% · stability 13d · 2 lapses" in 13px muted; then the last 14 ratings as 6px bars in the rating's colour, taller the better it was. Suspend / Resume at the right.
- **Exercise pool:** rows in one group: the sentence, and under it the right answer in the good colour (after a struck-through mistake in the again colour) with the other options muted. A row opens to why, "Leave out of reviews" and a two-tap Delete; one left out stays, all in faint. The last row opens the form for a new one, where the right option is a tap on what was just typed.
- **State mark:** how well a card is known, told by shape first and colour second, 13px: a ring is new, a half-filled circle learning, a full one known, three quarters of one fading, a dash suspended or switched off. The Cards tab's rows have one per card (EN → RU, RU → EN); the State row of its filter names them, so it is the legend too. The editors put it before the state in words.
- **Deck switcher (Review, Cards):** a compact bordered "English ▾" (15.5/650, a 14px chevron that turns), 36px tall with a 44px hit area; it opens a small popover under it (card surface, 12px radius, soft shadow, 160ms pop; from the right edge when the switcher sits there) with 44px rows: a check for the current deck, the name, and new · learning · due in their colours (Review) or how many cards it holds (Cards). A single deck shows just its name.
- **Filter chips (Review, Cards):** what the filter lets through, one line under the header that scrolls sideways to the edges of the screen: accent-soft 30px chips with the value and a ✕ (44px hit areas), a Clear chip on the surface when more than one. A tap on a chip opens the filter; without a filter there is no line, only the filter button.
- **Card undo:** ↶ at the card's top-left, 17px in a 44px target, faint, only while there is something to undo; the context row moves over for it.
- **What to review (sheet):** the deck and today's count for the draft, then labelled rows of 40px bordered chips (Cards, collapsible Tags section, and for words Part of speech, Level, Direction) with counts; selected chips accent-filled. Nothing selected in a row means all of it; picks in a row add up (any of them), the row's other chips stay; tags narrow. Clear · Cancel · Done.
- **Filter cards (sheet):** the Cards tab's filter in the same chips: State (each with its mark), while words are listed Part of speech and Level, the tag tree, and Status as a segmented control (Active · Dropped · Both). One pick per row. The list behind follows every tap, so there is nothing to save: Clear, and "Show 12 cards" to close.
- **Tag tree:** rows of 44px on a 1px-bordered surface panel (`--radius-m`), indented 22px per level; a chevron (rotates 90° open) before a tag with children; a 22px rounded box — accent with a white check when on, accent-soft with a dash when mixed, a `--border-strong` ring when off; the count in tabular mono at the right. Case variants (`"the guardian"` and `"The Guardian"`) fold into one canonical row; lists with more than six root tags collapse behind "Show N more" (keeping picked tags visible), and a "Find a tag" field sits above the tree when there are many tags. On cards and in lists a tag reads by its last part ("Articles & nouns").
- **Sheets:** the handle and title drag the sheet down (the content too when it is at its top); it resists upward pulls; let go past 30% or with a downward flick it leaves on the throw curve (flicked back up, it stays; held still before letting go, no flick), otherwise it springs back on the drawer curve; the scrim fades with the distance. The buttons of a filter sheet sit in a foot of its own, over a hairline, in sight however long the tag tree is.
- **Add type switch:** a segmented control at the top of the add screens, Word · Question · Grammar rule (Word only in a deck with languages), 40px segments; it replaces the screen in place and is remembered.
- **Editors' foot:** Drop (or Restore) and Delete side by side, then one faint line saying what each does.
- **Grouped list rows:** 52px min, inset hairlines, pressed state is the shade fill (not opacity). The parts are shared classes: `.grow` for the text, `.sub` for a 13px muted line under it, `.value` for a muted value at the end (cut, never wrapped), `.row.col` for a control under its text.
- **Buttons:** primary = `--cta` fill, disabled a shade fill with faint text; secondary = paper shade; danger = again-coloured text. Press = scale 0.97.
- **Search field:** a 44px shaded field with the icon inside and, once something is typed, a ✕ (44px target) at the end, the same one everywhere (`SearchBox.svelte`); focused, the card colour with the accent ring.
- **Segmented control, stepper, switch:** iOS shapes; one segmented control (`.seg`, 40px segments), the selected segment is `--thumb` with a soft shadow; a switch is a grey you can see on any panel when off and the accent (never a rating hue) with an `--accent-text` thumb when on. Targets are at least 40px; small pills keep their look with a 44px hit area.
- **Tables (Markdown):** like code blocks, they bleed 10px and scroll sideways; header cells on paper shade, hairline rows.
- **Empty / error states:** a 40px line icon, a bold one-line title, one sentence that teaches the place, and the next action.
- **Loading:** skeleton blocks in the shape of the content (pulse 1.1s), never a centred spinner.
- **Toast:** ink pill at the top safe area, drops in 16px and leaves the same way. "Updated" after the app has updated itself.
- **First-run wizard** (a new account, instead of the tabs): one short screen per step on the paper background, no card and no shadow. A 48px top row: Back (accent chevron, only once there is a step behind) · five 6px step dots (accent up to the current one) · a muted "Skip" (not on the last step). The screen's 28/700 heading, a muted line or two, then grouped rows as in Settings: the test as a row with a chevron, the levels as 52px radio rows ("A1  Beginner", a 600 tabular level, an accent check on the chosen one, "Your test result" in accent under the one the test gave), packs as checkbox rows with the tag tree's 22px box. New cards a day is the Settings segmented control at 44px. The primary action sits at the foot as a full-width accent button (Get started · Continue · Start learning). Each step fades up 6px in 240ms (reduced motion: a fade); no mascots, illustrations or carousels — the only marks are an accent-soft disc with an icon on the first and last steps.
- **Gesture coach** (once, on the first review card after the wizard): the card is covered by a paper-coloured scrim at 82%, centred: "Tap the card to flip it" in the Question style, the four directions in a 2 × 2 grid of 17/500 labels with accent arrows (→ Good, ← Hard, ↓ Again, ↑ Easy), and one muted line. It fades in over 240ms, takes no touches, and is gone at the first tap, press or rating.
- **Settings tab:** short enough to scan, the daily things on top: Decks, Sound, Reminders, Appearance, then what is set once (Scheduling, Connect Claude), and the account at the foot. A deck is a panel folded into its name and "55 cards · 10 new a day", 10px apart; the only deck comes open. New deck and Packs share the panel under them; starter words are compact rows at the end of Packs ("**A1** Beginner · 900 words", Add / Added). A destructive row is again-coloured text at the end of its panel; armed, it is tinted and asks ("Delete 55 cards and their history?").

## Motion

Curves: `--ease-out` cubic-bezier(0.23, 1, 0.32, 1) for entrances and presses; `--ease-drawer` cubic-bezier(0.32, 0.72, 0, 1) for things let go of (swipe snap-back, pushed screens). Durations: press 140ms, fast 180ms, base 240ms, slow 320ms. Only `transform` and `opacity` animate (plus colour fades).

- **Reveal** (hundreds a day): the answer rises 5px and fades in over 180ms; the divider draws out from the centre; a blank is filled in where it is.
- **Next card:** already drawn under the top card (see The stack); once on top it steps up from where its preview was, at once, 240ms `--ease-out` (from its place: nothing moves). Without a preview (the first card, after an undo or a deck switch) it rises from the stacked pose.
- **Press:** a finger down on the card lifts it — scale 1.02, translateY −2px over 120ms `--ease-out` — and a pre-rendered deeper shadow layer (`--shadow-lift`) fades in over it; box-shadow itself never animates. Let go without a drag: back in 160ms on the drawer curve. A drag starts from the lifted pose and eases into its own (scale → 1 sideways, → 0.985 vertically, in between on a diagonal, the 2px rise → 0, all by the threshold), so there is no jump. No haptic on press: the tap already reveals. A press on a button inside the card (the word aloud, Note) is the button's: no lift, and holding it doesn't show the answer; dragged from there, the card goes, so the thumb finds no dead spots.
- **Peek and throw** (plain word and fact cards): on a card not revealed yet, a drag past 8px or a hold of 150ms reveals it under the finger — the same reveal, played at 110ms — and the card keeps following the finger. Past the threshold it rates as usual; released near the centre it stays revealed. Nothing arms until the answer has been visible 300ms: no haptic, no pill, no direction label before that, and a throw that early springs back (revealed). Typed answers and exercise cards keep tap-to-reveal only.
- **Swipe (after reveal):** right = Good, left = Hard, down = Again, up = Easy. No axis lock: past 12px the card follows the finger 1:1 in 2D until it lets go, and the rating is the dominant direction of where it ends up (a drag that starts down and ends right is Good). It tilts 0.06°/px of horizontal offset (max 8°) around a point 10% below the card when grabbed in its lower half (above it when grabbed high) and lifts toward scale 0.985 with its vertical progress — a diagonal does both. A wash of the dominant direction's colour grows from the edge it leaves by, and a pill in that colour shows the rating and its interval with a bar filling to that axis's commit threshold (28% of the width / 18% of the height, max 110px). Crossing it ticks the haptic and pops the pill; it disarms only under 85% of the threshold (swinging to another direction arms afresh), and let go while armed it commits (what the pill shows is what happens). A flick needs the finger still moving in its last 80 ms: a drag held before letting go only counts its distance. Released short, the card settles back in clamp(180 + 0.8·|d|, 200, 320)ms on the drawer curve (a new touch continues from where it is). Committed, it is **thrown** the way it was rated (the other axis keeps its offset): off the stage + 40px in clamp(2·D/v, 160, 260)ms on `--ease-throw` `cubic-bezier(0.3, 0.6, 0.5, 1)` (its starting slope 2 matches the release speed v, at least 1.2px/ms), the tilt carrying on to 1.4×, opacity kept at 1. The rating is recorded at the start of the throw.
- **Rating buttons throw too**, the way their swipe would (Good →, Hard ←, Again ↓, Easy ↑ — the arrow sits in each button's corner), from rest at 1.6px/ms, with a 0.1 wash of the rating's colour gone by 200ms.
- **The stack:** under the card, the next card itself, fully readable (its front: context row and prompt; an exercise or typed card's first screen, inert), 5px down at scale 0.97, opacity 1. While the top card is dragged it eases up to its place in proportion to the drag (0 → threshold: 5px → 0, 0.97 → 1), through one transform on one element; on a spring-back it returns with the top card (240ms drawer curve). The card after it is only the faint hairline edge (10px down, 0.94). When the next card isn't known (waiting cards, the last card), the edges stand in as before: card-coloured with a hairline, no shadow (5px / 10px down, 0.97 / 0.94), two with three or more left, one with two, none on the last.
- **Tap exercises:** a tap answers. Right: good fill and ring, a check drawing itself (200ms), on to the next item after 450ms. Wrong: again fill with one nudge (0, −4, 4, −2, 0px over 240ms), the right row's check, and the verdict rising 24px with Continue. When the card's content scrolls, vertical drags scroll it; a vertical swipe only starts at an edge moving outward (down from the top, up from the bottom), so scrolling into an edge never rates; and only once the content has been still for 700ms and 500ms after a flick that found it at its end, so flicking on past the end of a long answer doesn't either, however many times. That is decided once, when the finger leaves the 12px slop: a scroll stays a scroll, a card drag stays free in 2D. A small legend (← Hard · → Good · ↓ Again · ↑ Easy) sits at the card's foot for the first five swipes, in its own 34px strip: the card's content scrolls above it, never under it.
- **Screens:** pushed screens slide in 28px from the right, popped ones from the left, 320ms drawer curve. Tab switches are instant.
- **Session end:** the check draws itself once (420ms), the app's one celebratory moment.
- **Reduced motion:** the drag still follows the finger; a commit fades the card out (120ms) over the next one, already in its place; snap-back is 120ms linear; the wrong-answer nudge and the strip's travel go (colours still change); the press lift keeps only its shadow fade, and the next card sits still in its stacked pose.
- **Haptics:** arming a swipe `selectionChanged`; a rating `light` (Again `rigid`); right / wrong answers `success` / `error`; Undo `soft`; Delete `medium`; deck and segment switches `selectionChanged`; the session's end `success`, once.
- **Reduced motion:** `--rise`, `--shrink` and `--push` go to zero, so every entrance becomes a plain fade; the check appears without drawing.

## Do's and Don'ts

- Do keep the question where it is when the answer appears.
- Do take colour from tokens; in Telegram, `themeParams` override `--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--accent-text`, `--link` and everything derived follows.
- Don't add a second typeface, uppercase eyebrows, gradient text or decorative motion.
- Don't animate the rating bar or tab switches; they're too frequent.
- Don't use rating colours outside rating meaning.
