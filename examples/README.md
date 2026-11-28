# Public-domain example books

The PDFs in `books/` are real, complete public-domain works prepared for
BookTalk. The wording is not abridged or rewritten; the build script only drops
Project Gutenberg's distribution wrapper, lays out the text, and adds PDF
chapter bookmarks so BookTalk can detect structure.

| Work | Author | Source |
|---|---|---|
| *Alice's Adventures in Wonderland* (1865) | Lewis Carroll | [Project Gutenberg #11](https://www.gutenberg.org/ebooks/11) |
| *The Strange Case of Dr. Jekyll and Mr. Hyde* (1886) | Robert Louis Stevenson | [Project Gutenberg #43](https://www.gutenberg.org/ebooks/43) |

Both works are public domain in the USA. Check the copyright law that applies
in your jurisdiction before redistributing files.

Regenerate (download the source files listed in the script first):

```bash
backend/.venv/bin/python scripts/build_public_domain_examples.py
```
