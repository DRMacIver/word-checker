# Which SOWPODS file?

A search for SOWPODS turns up several different word lists. **Word Check uses [Collins 2024](https://collins.co.uk/products/9780008660727) for International English.** “Why this result?” → “Earlier word lists” shows older answers for comparison. The [source register](sowpods.tsv) gives file URLs, archive members, commit evidence, counts and three checksums for each observation.

## What the files contain

This sample has 93 observations from 90 downloads. Of these, 86 appear to be full files, one is an edited derivative, five are length subsets and one is a fragment. The full files contain 25 distinct byte streams after extraction. After capitalisation, sorting, length checks and deduplication, they contain five distinct sets of words.

| Set in the register | Full files | Distinct spellings | In CSW24 only | In this set only |
| --- | ---: | ---: | ---: | ---: |
| [EARLY, ISC credit in 2005][H05] | 2 | 216,553 | 65,152 | 818 |
| [OSWI, 2006][H06] | 2 | 246,691 | 34,919 | 723 |
| [APR07, including Norvig][NOR] | 66 | 267,751 | 13,759 | 623 |
| [FRACKS, one extra word][S54] | 15 | 267,752 | 13,758 | 623 |
| [CSW21 under an older name][S55] | 1 | 279,077 | 1,816 | 6 |

The last two columns compare each row directly to [the CSW24 transcription][C24]. The 86 full files share 215,663 spellings and contain 280,100 between them. Including partial and edited files brings the union to 280,114. Of those, 1,038 are absent from CSW24. A further 1,811 spellings in CSW24 occur in none of the 93 observations. Copies can have a common source, so a vote among files would be misleading.

## Evidence of lineage

- The [WESPA account on p. 31][KIT] and [NASPA history][CSW] explain the merger of British and North American sources and the transition to Collins.
- The earliest [archived input in this sample][H05] is from 21 June 2005. Its [README][README05] credits the Internet Scrabble Club. [Another copy][S15] contains the same set with two duplicate lines. The [October 2006 version][SOA] has the same words through nine letters and different longer words. A [rename commit][RENAME] connects the old filename to OSWI.
- The [16 March 2007 draft][B20] preceded the [30 April revision][B19]. That revision removes RECOLOUR and three inflections, corrects the list by removing URIBILINOGEN and its plural, and adds ERUCIC. The correctly spelt UROBILINOGEN was already present. The resulting set matches [Peter Norvig’s file][NOR] exactly. Its [index][NIDX] gives 267,750. Counting words includes an unterminated last line, ZZZS, and gives 267,751.
- The [2 June 2007 change][B16] removes just PHOCOMELIES. That smaller set matches [archived CSW07][C07]. PHOCOMELIES returns in [CSW12][C12]. This accounts for the difference between 2,808 gains over Norvig and 2,809 over archived CSW07.
- [A 2010 RWords copy][S14] has the April set. A [2016 programming exercise][LEARN] links to Norvig. Fifteen observations, including [two][P00] [packages][P10], match Norvig byte for byte. A [2017 project][S70] explicitly credits [the matching source][S71]. Identical words alone establish shared content. The direction of copying usually remains unknown.
- The FRACKS set has one additional spelling relative to April. [A 2017 compressed copy][S59] and [a 2023 text copy][S54] have identical payloads with a Word Game Dictionary banner. The [download retrieved here][WGD] ends after 1,048,576 bytes. Its 94,252 complete records match the beginning of that text after newline conversion. The broken last record was excluded. FRACKS appears in [CSW15][C15].
- [Two consecutive][S73] [revisions][S57] of a list for another game in July 2015 illustrate the risk of using the union. The author appended 18 calendar names. MARCH, MAY and AUGUST were already present. Of the other 15, only NOVEMBER appears in CSW24, as the [code word for N][NOV]. JANUARY remains absent.
- A [2025 project][S55] credits [CSW21][C21] despite the filename. The 279,077 entries match exactly. It accounts for many of the newer spellings in the sample.

## How to check

The [TSV register](sowpods.tsv) includes five extra historical comparison records and one excluded course word bank. Exclude rows marked `comparator` and `quarantine` when counting the 93 observations. Dates refer to a recorded revision or package release. They may reflect a move or reformat. Different commits of the same project count separately. Missing words in a partial file give no evidence against those words.

- `file_sha256` hashes the original download. `payload_sha256` hashes the extracted member, decompressed text or exported database keys. The `decoder` field identifies special handling such as CSV, quoted arrays, database keys and lines with definitions.
- `sha256` hashes the sorted distinct uppercase ASCII words, two to fifteen letters, with a single LF after every word including the last. The counts retain repeats, long entries and skipped line numbers separately.
- The checker’s history table uses the unmodified alphabetical [Norvig][NOR], [2012][C12], [2015][C15], [2019][C19], [2021][C21] and [2024][C24] transcriptions. The file named csw22.txt contains the 2021 revision. Only changed positions and removals are needed to work back from a current position to the exact line in each older file.
- Run `node tests/history.mjs` from the repository root to compare every calculated line and every absence to the six files. The script checks the expected hashes first.

The sample covers public copies located by 1 January 2027. Its date and scope matter. New mirrors or editions can appear at any time.

[B16]: https://github.com/scrabblewords/scrabblewords/commit/0cc12e847fb1a204003a290b73bc551b52817ef3
[B19]: https://github.com/scrabblewords/scrabblewords/commit/e907e39a88de9b5001cbf4268a6e645012f5964f
[B20]: https://github.com/scrabblewords/scrabblewords/commit/5c0a908658b68470f90b53e2b25bae636af1f73c
[C07]: https://github.com/scrabblewords/scrabblewords/commit/6823834775573050cd84a756c1889788e29810a3
[C12]: https://raw.githubusercontent.com/kamilmielnik/scrabble-dictionaries/05610f809dd234e7002e49a9a8ebe4f45a969ba5/english/csw12.txt
[C15]: https://raw.githubusercontent.com/kamilmielnik/scrabble-dictionaries/05610f809dd234e7002e49a9a8ebe4f45a969ba5/english/csw15.txt
[C19]: https://raw.githubusercontent.com/kamilmielnik/scrabble-dictionaries/05610f809dd234e7002e49a9a8ebe4f45a969ba5/english/csw19.txt
[C21]: https://raw.githubusercontent.com/kamilmielnik/scrabble-dictionaries/05610f809dd234e7002e49a9a8ebe4f45a969ba5/english/csw22.txt
[C24]: https://raw.githubusercontent.com/kamilmielnik/scrabble-dictionaries/05610f809dd234e7002e49a9a8ebe4f45a969ba5/english/csw24.txt
[CSW]: https://www.scrabbleplayers.org/w/Collins_Scrabble_Words
[H05]: https://github.com/scrabblewords/scrabblewords/commit/ebc2f23c793981e14a0edfc225a2be48ccdd18e6
[H06]: https://github.com/scrabblewords/scrabblewords/commit/58052199ccdfa5b3967e080e8b95a9467aed27c0
[KIT]: https://wespa.org/docs/WESPA_Initiation_Kit_2024.pdf#page=31
[LEARN]: https://www.practicepython.org/exercise/2016/09/24/30-pick-word.html
[NIDX]: https://norvig.com/ngrams/
[NOR]: https://norvig.com/ngrams/sowpods.txt
[NOV]: https://github.com/scrabblewords/scrabblewords/blob/1170d075c02cb534aa0874c8edb246fc7343da58/words/British/CSW21.txt#L159706
[P00]: https://registry.npmjs.org/sowpods/-/sowpods-1.0.0.tgz
[P10]: https://registry.npmjs.org/sowpods/-/sowpods-1.1.0.tgz
[README05]: https://raw.githubusercontent.com/scrabblewords/scrabblewords/ebc2f23c793981e14a0edfc225a2be48ccdd18e6/words/README
[RENAME]: https://github.com/scrabblewords/scrabblewords/commit/d625bc7398026af3db0024d62e8d449c9892335e
[S14]: https://github.com/robintw/RWords/commit/1626d975d82754a89801bfc271aa8b8c08107db1
[S15]: https://raw.githubusercontent.com/davidmoten/sowpods/f2f3d2a401734273da991560e7f4fa6e9b1f30c4/src/main/resources/sowpods.txt
[S54]: https://raw.githubusercontent.com/GoesToEleven/golang-spellcheck/afbc1ab31470a8e53e59a6843a8831ee47005bbc/01-gather-words/files/sowpods.txt
[S55]: https://github.com/danvk/hybrid-boggle/blob/2e3b032e022ea08758ff40765f6e58af95523cc6/wordlists/README.md
[S57]: https://github.com/tom-sherman/alphabear-solver/commit/5bb6206d48b9d862f668241fb7b4a30b6c9b0c69
[S59]: https://raw.githubusercontent.com/shgalus/skrabulec/d6848fb99dccee425e7ff4b3c0171f9292e517d7/lib/sowpods.txt.gz
[S70]: https://github.com/yusuf-musleh/scrabble-wordscore-api/blob/b39f4531f047ee6d1b52d03d0b79945d7d53b436/README.md
[S71]: https://raw.githubusercontent.com/jmlewis/valett/c4616673bc76c705433c351b8a1b4acf2ff4334e/scrabble/sowpods.txt
[S73]: https://github.com/tom-sherman/alphabear-solver/commit/e59b89e416a17de3357eb478ed4a18c4a5885ae8
[SOA]: https://github.com/scrabblewords/scrabblewords/commit/580e5b036ec53d9ffd7add80c8bd540ea2295e04
[WGD]: https://www.wordgamedictionary.com/sowpods/download/sowpods.txt
