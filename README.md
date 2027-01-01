# Word Check

[Open the checker](https://drmaciver.github.io/word-checker/) on a phone or computer. Enter a spelling and tap **Check**. You can tap the word to replace it. Changing lists checks the same word again.

Use **Why this result?** for the exact file and line, the edition and any available change notes. **Compare lists** looks up the same spelling in all four. Tap any other result there to switch lists. In International English, open **Earlier word lists** under **Why this result?** to compare the spelling across six editions. A valid result only concerns the word itself. The app leaves placement, scoring and house rules to the players.

The [English tile table in section 13](https://www.hasbro.com/common/instruct/Scrabble.pdf#page=2) explains why some valid words require blanks. For example, PIZZA needs a blank for its second Z. PIZZAZZ would need three blanks, more than the two in one standard set. This affects 24 spellings across the four lists. Open **Why this result?** to see which letters run short.

## Add Word Check to your home screen

Open [Word Check](https://drmaciver.github.io/word-checker/) on the phone and tap **Install**. On a computer, the same button shows a QR code and a link to copy.

- **iPhone and iPad** • In Safari tap **Share** (sometimes under **•••**), then **Add to Home Screen**. Enable **Open as Web App** if shown and tap **Add**. If the action is missing, use **Edit Actions** in the share sheet. [Apple’s guide](https://support.apple.com/guide/iphone/iph42ab2f3a7/ios) shows the steps.
- **Android** • In Chrome, accept the install prompt if offered. You can also use **⋮ → Add to Home screen → Install**. Some browsers call this **Install app** or offer **Create shortcut**. A shortcut can open in a browser tab. [Browser installation options](https://web.dev/learn/pwa/installation) vary by device.

Open Word Check from the new icon once while connected. A home-screen app may have separate storage from the browser. For a trip, tap **Ready offline** beneath the checker and select **Save all lists and meanings** in that app.

## Choosing a list

| Setting | Edition | Words | Authority |
| --- | --- | ---: | --- |
| International English, the default | CSW24 | 280,887 | [Collins](https://collins.co.uk/products/9780008660727) and [WESPA](https://wespa.org/docs/WESPA_Initiation_Kit_2024.pdf) |
| North America | NWL2023 | 196,601 | [NASPA](https://www.scrabbleplayers.org/w/NWL2023) |
| School English | NSWL2023 | 195,747 | [NASPA School](https://www.scrabbleplayers.org/w/NSWL2023) |
| WGPO English | WOW24 | 195,383 | [WGPO](https://wordgameplayers.org/wgpo-official-words/) |

Use the full list on the [Collins checker](https://scrabble.collinsdictionary.com/check/) for a second opinion on CSW24. Its “Family friendly” filter is on by default. NASPA School is a separate US and Canadian list. It omits 854 spellings from NWL2023. Meanings in all modes come from an unfiltered glossary and stay closed until requested.

## Checking an entry

The only input to a verdict is exact membership in a named edition. Word Check trims surrounding whitespace and accepts 2–15 ASCII letters regardless of case. It preserves spelling differences and never infers a plural or accepts an anagram. When a file is unavailable or fails validation the checker withholds the verdict.

The app downloads one whole list on first use of that edition. On an unsuccessful School English check, opening **Why this result?** also checks the full NASPA list for comparison. The [public text archive](https://github.com/kamilmielnik/scrabble-dictionaries/tree/05610f809dd234e7002e49a9a8ebe4f45a969ba5/english) is pinned by commit and SHA-256 in `lexicons.js`. GitHub and jsDelivr serve the same bytes. Files use lowercase, alphabetical order and one spelling per line. The browser verifies size, hash, count and order before searching. The binary search returns a one-based physical line number, including the final line without a newline. An absent word has no line number.

The 2–15 letter spellings agree exactly with the forward dictionaries in the Woogles graphs for [CSW24](https://woogles.io/wasm/2026/CSW24.kwg), [NWL23](https://woogles.io/wasm/2026/NWL23.kwg) and [NSWL23](https://woogles.io/wasm/2026/NSWL23.kwg). WOW24 agrees line by line with [WGPO’s complete alphabetic list](https://wordgameplayers.org/wp-content/uploads/2024/03/FINAL-WOW24-Full-Alphabetical.txt) after case and newline conversion. Shared upstream sources are possible. The [New Zealand short lists](https://scrabble.org.nz/wp-content/uploads/2025/02/csw24-234s.pdf) also match every two-, three- and four-letter Collins spelling.

The [2024 supplement](https://wespa.org/docs/CSW24CompleteNewWords.pdf) accounts for 1,814 additions plus two reinstatements. The [committee’s explanation on page 30](https://wespa.org/docs/WESPA_Initiation_Kit_2024.pdf#page=30) identifies six removals and both returns. See also the [NASPA change report](https://docs.google.com/document/d/e/2PACX-1vT83Ecidk2zgyp3RJ7W2mQCL3aQlGdAR6MsOFq3Xe2adfnF-WBqv7i6Ocv___FZJCDU0ytvWItwhF-q/pub). The [comparison of 93 SOWPODS snapshots and subsets](research/README.md) explains how five distinct full sets circulated under the same name. Old files can explain a disagreement. They never override the selected list.

## Privacy and offline use

No accounts, analytics, advertising or server-side queries. Checked words stay in this tab. The browser saves the selected edition and downloaded files. Opening a source link may send the word to the linked website. Offline data is specific to the browser or home-screen app and may be evicted if storage runs low.

## Glossary and attribution

A short study glossary covers all 284,721 distinct spellings across the four lists. Each entry gives a meaning or a linked form with its base meaning. Some words have extra readings. All two-, three- and four-letter entries and all 1,816 Collins additions come with the page. Opening a longer word’s meaning can trigger a one-time download of the complete glossary. Selection and grammatical linking are partly automated. A different sense can explain why a word is playable. Glossary coverage never changes a verdict.

[English Wiktionary contributors](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), article and revision history linked for each entry, via [Kaikki](https://kaikki.org/dictionary/English/index.html) and [Wiktextract](https://aclanthology.org/2022.lrec-1.140/), English dump of 1 October 2026, extracted 30 October 2026. Senses are selected, shortened, reformatted, sometimes paraphrased and linked to inflections. Wiktionary text, adaptations and original study definitions are available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

WordNet 3.1 copyright 2011 Princeton University. All rights reserved. Some glosses omit examples or adjust wording. See the [full notice and disclaimer](assets/WordNet-3.1.txt). Other publications and word lists remain subject to their respective rights. This independent home reference has no affiliation with any publisher or association.

[DM Sans](assets/OFL-dm-sans.txt) and [Fraunces](assets/OFL-fraunces.txt) are bundled under the SIL Open Font License.

## Development

Static HTML, CSS and JavaScript. No build step. Serve this folder from HTTPS or localhost, for instance with `python3 -m http.server 8080 --bind 127.0.0.1`. GitHub Pages serves the root of the `gh-pages` branch. Releases update `main` and `gh-pages` together. Update the service worker’s shell version for each release. When the glossary changes, add the previous hashes to `oldNotes` and `oldPacks` in `sw.js` so existing offline downloads can be upgraded. An existing tab may keep the old version until all tabs on that page close.

The byte count and SHA-256 for `data/notes.json` are pinned in `notesMeta` in `lexicons.js`. These notes include the glossary size and SHA-256. Update those values if the files change. A broken or unavailable glossary cannot prevent a word check. Selecting **Save all lists and meanings** saves and verifies the complete set for offline use.

- Run `node tests/data.mjs` with Node 22 or later for exhaustive lookup, integrity, cross-list and glossary checks. An optional directory argument supplies local copies of the four pinned files.
- Run `node tests/history.mjs` to verify the six-file history comparison against each source file. An optional directory may contain `sowpods.txt`, `csw12.txt`, `csw15.txt`, `csw19.txt`, `csw22.txt` and `csw24.txt`.
- Install Python Playwright and Chromium, then run `python3 tests/browser.py` to exercise the app under the project subpath. Add `--fixtures DIRECTORY` to test offline recovery and deliberate corruption using local copies. Add `--url https://drmaciver.github.io/word-checker/ --quick` to check the deployed site.
- `python3 tests/install.py` checks Chromium’s manifest and installability diagnostics, the project URL and platform guides. It exercises simulated native prompt events without installing an app. It takes the same `--fixtures` and `--url` options. With Playwright WebKit installed, use `python3 tests/install.py --webkit` to check iPhone and iPad layouts and reopen the app after the local server shuts down. With `--url`, the WebKit test verifies that the service worker served the return visit. The optional `tests/install_assets.py` regenerates the launcher icons and verifies the QR code for the published URL.
- Run `python3 tests/upgrade.py` with the same browser setup and a full clone to check that a phone can reopen the app offline across a release, even after a failed update. This also accepts `--fixtures DIRECTORY`.
- `data/notes.json` holds references, change metadata, short meanings and offsets. `data/glossary.pack` contains independent gzip-compressed JSON blocks indexed by first letter. The client fetches the whole pack and decodes one block at a time. Each entry records part of speech, meaning, references, optional labels, base, relationship and form evidence, omitting empty trailing fields. Wiktionary pointers include article, extract line and sense ID. WordNet pointers identify part of speech and offset. Other references use the source key and optional page or line number in the notes file.
