# Product

<!-- impeccable:product-schema 1 -->

## Platform

web (mobile-first PWA, also opened as a Telegram Mini App; primary device is an iPhone)

## Name

The product is **Mnemosyne** (the Greek goddess of memory) everywhere a person sees it: page title, home-screen name, login, settings, the MCP server name in `claude mcp add … mnemosyne`, and the Telegram bot @mnemosyne_cards_bot. The codebase, packages (`@recall/*`), IndexedDB names and API paths keep the internal name `recall`.

## Users

The owner plus a few Telegram accounts the owner let in (they ask from the bot with one button; the owner taps Allow), each with a separate collection. Someone learning English vocabulary (Russian native), on an iPhone held in one hand, in short sessions through the day: in transit, in a queue, before sleep. Words met while reading get added on the same phone, by hand in the app or by messaging the bot. The owner left an earlier flashcard tool because using it was inconvenient, so every daily action has to take the fewest taps, the least waiting and the least thinking.

## Product Purpose

A personal English↔Russian vocabulary trainer on spaced repetition, plus question-and-answer cards (Java Core, Concurrency, Databases… for interview preparation) and grammar rules. Decks are big containers — English, Programming — holding cards of any type, with subjects as tags; one deck is reviewed at a time. The review screen is the product: open, reveal, rate, done, without thinking about the tool. Around it: adding a word in seconds (the offline dictionary or ✨ ChatGPT fills in translations, IPA, examples), dropping the odd card the bot or Claude added that isn't wanted, and seeing the vocabulary grow (an estimate of how many English words one knows).

## Positioning

Words come from three places: typed into the app with autofill, sent to the Telegram bot (a word, a list, a sentence or a photo of a page), or proposed by Claude through the MCP server. Everything added is studied at once (within the deck's new cards per day); Claude's cards carry a `claude` tag, nothing more. A card you don't want is dropped: never shown again, and not proposed again. Scheduling is FSRS (`@recall/core`), works offline, and syncs to one SQLite database on a VPS.

## Operating Context

- Content: a word or phrase (`term`, part of speech, translations, General American IPA, up to five examples with translations, a usage note in Russian, tags such as the source book or article). Two cards per word: EN → RU (recognise) and RU → EN (recall, optionally typed).
- Q&A cards: a question and a Markdown answer (lists, bold, inline and block code, Obsidian `[[wikilinks]]`), one card each, imported from the Obsidian Decks plugin or written in the app, in any deck, tagged by subject. Words only go into a deck with languages.
- Review is per deck: a switcher picks the deck (remembered), and "What to review" narrows it — card types, tags, and for words part of speech, level and direction — with live counts; cards outside wait and use no new-card budget, and when what fits is done the session's end offers the rest.
- Imported words (from the Obsidian Decks plugin) can have `other` as part of speech and older IPA.
- Used as an installed PWA (standalone, safe areas, no browser chrome) and inside Telegram, which supplies `themeParams`, a native BackButton, haptics and closing confirmation.
- Often offline or on a bad connection: today's queue, the cards and progress are cached on the device (per account); ratings, added words and edits queue locally and upload later.

## Capabilities and Constraints

- Review: tap or Space to reveal; four ratings (Again, Hard, Good, Easy) labelled with the next interval; after reveal, swipe right = Good, left = Hard, down = Again, up = Easy; keys 1–4; undo. Typed answers per deck (RU → EN, or both) with a verdict, the missed letters lit up in the answer, and a suggested rating. A RU → EN card's sentence has the word blanked out; the answer fills it in where it is. The pencil on a revealed card edits the word (or the fact) and comes back to the same card; ⋯ next to it drops the card. The deck switcher shows what each deck has left today; facts never ask for typed answers.
- Pronunciation: tapping the transcription (a speaker beside it) says the word in American English (P on a keyboard) with an OpenAI voice; a word heard once is kept on the device, and offline or without a key the device's own voice says it, on review and practice cards and in the word's fields when adding or editing. A RU → EN card offers it only with the answer. Settings → Sound → "Say the word on reveal" does it by itself; it is per device, off by default, and says the voice is an AI one. With neither voice the speaker and the setting aren't shown.
- A card rated comes back only after 10 other cards, or 5 minutes (a repeat right after itself teaches next to nothing). With fewer than 10 other cards left the session simply ends, never a waiting screen. After that, learning cards come back in rounds, not one by one: the next round opens once 10 of them are ready at once — "Next round: 12 cards in ~25 min", and if the app stays open it opens by itself. Fewer than 10 left for the day wait for tomorrow ("Tomorrow: 12 reviews · 4 left from today"), where they come first; the bot doesn't remind about them either. Reviews and new cards do not wait for a batch (+5 new, Check for more), but grammar still needs its spacing gap.
- Grammar appears at most once per ten rated cards: at least nine non-grammar cards between rules or theory cards tagged Grammar (including its subtags), across new cards and repeats. A rule's three exercises count as one card. The gap survives reloads, deck switches and study days, undo restores it, and waiting alone does not shorten it. If other cards run out, remaining grammar waits until more non-grammar cards are rated, including under a grammar-only review filter; the summary explains that grammar needs other reviews. Separate practice runs keep their usual order.
- The end of a session is never a dead end: what was done (reviewed, again, new, minutes), tomorrow's reviews, this week's study days, the cards missed, then a practice run of the hard cards (it doesn't touch the schedule), +5 new cards for today, another deck that still has work, or adding cards.
- Practice runs (from the session end, or a handbook topic's Practice this) use the same cards and swipes, with two answers: right is Got it, left is Again, which brings the card back a few later; nothing is scheduled or logged. A new account with no words sees "Add your first words" and the bot.
- First run: a new account gets a short wizard instead of the tabs — what the app is, the level (the 3-minute vocabulary test, a pick from A1 to C1, or "not sure"), the starter words for that level (preselected) plus the next level, irregular verbs and the grammar handbook as options, new cards a day (5 / 10 / 20), done. Every step can be skipped. On the first card a one-time hint shows tap-to-flip and the four swipes; the first gesture both works and dismisses it.
- Add word: one field (English word or Russian translation), instant lookup from the built-in EN↔RU dictionary (~35k entries) with an optional `Ask ChatGPT` upgrade, automatic ChatGPT autofill for anything outside the dictionary or with a context sentence, Enter or the button adds (even before the draft has arrived: it's added as soon as it does) and the field is ready for the next word; for a Russian word the button says which English one it will add, and the others are a tap away, marked if already known; a translation is reordered or retyped in place; an optional sentence where the word was met picks the sense and becomes the first example; the last tags are remembered; duplicates are caught inline.
- Tags nest with "/" (Grammar/Articles & nouns, Books/<title>): filters show them as a collapsible tree where a parent takes everything under it (and case variants fold into one), a study card shows its first tag by its last part ("Wuthering Heights") and how many more it has, and a deck's tags can be renamed (the subtree follows, same names merge) or removed in Settings.
- Cards tab: one deck's cards of every type (the same switcher), cached on the device: instant search with the best match first and what the other decks have under it, type chips (All · Words · Q&A · Grammar), sort, and a filter sheet — state, tags, status (dropped cards can be found and restored), for words part of speech and level — whose picks stay in sight as removable chips; how many cards fit is always shown, and each card's state by a small mark; in an English deck, searching also checks the built-in EN↔RU dictionary and shows words not yet in the deck with one-tap Add. "+" picks what to add: a word, a question, or a grammar rule (then its exercises). Word editor with both cards' state; Save returns to where the card was opened from, a review included; the card editor has a Markdown preview, moves a card to another deck, suspends it, shows its state and history, drops or deletes it with Undo, and catches a duplicate question as you type; under it, the card's exercises: why each answer is right, leaving one out of reviews, adding one by hand. Edits and drops made offline wait on the device.
- Packs: ready-made cards shipped with the app, added with one tap in Settings → Packs, into the deck you pick (irregular verbs → English). Starter words: one set of common words per level (A1 … C1, ~550 words per level, ~2,750 total), added as words into the English deck tagged Starter/<level>, words already there skipped. The first is "Irregular verbs" (171 verbs, most frequent first): the verb and translation, then the past and participle with an example. Irregular verbs among the owner's own words show their forms ("began · begun") on the revealed card.
- Grammar handbook: a public pack of grammar topics (a cheat sheet, theory cards and fifteen exercises each, plus two written tasks), added into a deck; a reading view by group with levels and search (from the deck's Grammar cards), each topic with Practice this; the owner's own rules show under "My rules". "Write a sentence" items are graded by ChatGPT online (corrected sentence + a short explanation in Russian), can be skipped, and are left out offline.
- Grammar practice: a rule (from the owner's notes) is a card whose every review is three fresh exercises from its pool, answered with one thumb and no keyboard: choose the right word for the gap (2–4 big options), or tap the mistake in a sentence and pick its replacement. Feedback is instant (green / red, the right form filled in, one line on why). The rating follows the score (3/3 Good, 2/3 Hard, else Again) and is one tap; "Bad item" takes an exercise out of the pool (a second tap puts it back). Older typed exercises still work until a rule has enough tap ones. You add exercises in the rule's editor, Claude can too (MCP), and the server tops pools up via OpenAI when an API key is configured.
- Claude can make cards from the owner's notes (MCP `add_facts`, the subject as a tag); they are studied at once, tagged `claude`.
- Progress: the vocabulary estimate and the way to the next level first, then the streak with a 26-week calendar, each deck (known of its cards, what's left today; a tap opens its reviews), the words in the app (known, mastered, growth), each direction's cards by state with the share remembered, coverage by frequency, and the estimate next to learners' and native speakers'. A 3-minute vocabulary test; "How it's counted" explains the numbers.
- Settings: what's studied daily first, a folded panel per deck (name, new cards a day, tags, and for a deck with languages directions and typed answers; decks are created, renamed, merged into another and deleted there; packs under them); sound; reminders; appearance (theme, four colour palettes and a separate word font); scheduling and one-time setup (Claude connector, tokens) folded away; the account and sync at the end.
- Updates install themselves: a new version applies at the next moment nothing is in progress and says "Updated".
- UI strings are English; card content is English and Russian (Cyrillic) plus IPA glyphs.
- No new runtime dependencies without a clear reason; the app shell is precached by a service worker, so any font must be precached and cover Cyrillic and IPA.
- Scheduling always goes through `@recall/core`; the web app never reimplements FSRS.

## Product Principles

1. The card is the hero; everything else gets out of its way.
2. One thumb reaches every action on the review screen.
3. Nothing the owner reads moves unless it has to: the question stays put when the answer appears.
4. Feedback is immediate and quiet: haptics and short motion, never waiting on choreography.
5. Offline is normal, not an error.
6. Nothing reversible asks for confirmation; it happens at once with Undo. Every screen paints from the device first and refreshes behind.

## Accessibility & Inclusion

Respect `prefers-reduced-motion` (keep fades, drop travel), keep text contrast at WCAG AA, 44 pt minimum touch targets, light and dark themes.
