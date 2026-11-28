# Public-domain example books

The PDFs in `books/` are real, complete public-domain works prepared for
BookTalk. The wording is not abridged or rewritten; the build script only drops
Project Gutenberg's distribution wrapper, lays out the text, and adds PDF
chapter bookmarks so BookTalk can detect structure.

| Work | Author | Source |
|---|---|---|
| *Alice's Adventures in Wonderland* (1865) | Lewis Carroll | [Project Gutenberg #11](https://www.gutenberg.org/ebooks/11) |
| *The Strange Case of Dr. Jekyll and Mr. Hyde* (1886) | Robert Louis Stevenson | [Project Gutenberg #43](https://www.gutenberg.org/ebooks/43) |
| *The Time Machine* (1895) | H. G. Wells | [Project Gutenberg #35](https://www.gutenberg.org/ebooks/35) |
| *Peter Pan* (1911) | J. M. Barrie | [Project Gutenberg #16](https://www.gutenberg.org/ebooks/16) |
| *A Christmas Carol* (1843) | Charles Dickens | [Project Gutenberg #46](https://www.gutenberg.org/ebooks/46) |

All five works are public domain in the USA. Check the copyright law that applies
in your jurisdiction before redistributing files.

Regenerate (download the source files listed in the script first):

```bash
backend/.venv/bin/python scripts/build_public_domain_examples.py
# or just some of them, by source file stem
backend/.venv/bin/python scripts/build_public_domain_examples.py --only peter_pan
```

A rebuilt PDF is byte-different (reportlab stamps the build time), so it no
longer matches the indexed copy in `deploy/seed/`: re-ingest it and run
`python3 scripts/make_demo_seed.py` afterwards.
