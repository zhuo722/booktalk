"""Verse keeps its lines, from the PDF's markdown to the reading view.

pymupdf4llm prints every line of a page as its own paragraph and adds a
further blank line where the page leaves space. Ingestion used to stitch all
lines back together by punctuation alone, so a poem came out as one run-on
sentence glued to the prose that introduced it.
"""

from __future__ import annotations

from app.index.store import Store
from app.ingest.markdown import _blocks_from_markdown
from app.services.openai_client import FakeAIClient

from tests.unit.test_chapter_openings import _seed

# Full-measure prose lines (~95 characters), as a justified page prints them.
PROSE = [
    "lessons, and began to repeat it, but her voice sounded hoarse and strange, and the words did",
    "not come the same as they used to do, so she stopped and thought about it for a long while:—",
]
STANZA = [
    "“How doth the little crocodile",
    "Improve his shining tail,",
    "And pour the waters of the Nile",
    "On every golden scale!",
]
AFTER = [
    "“I’m sure those are not the right words,” said poor Alice, and her eyes filled with tears again",
    "as she went on, “I must be Mabel after all, and I shall have to go and live in that poky house.”",
]


def _page(*groups):
    """One page of pymupdf4llm-style markdown: lines one blank line apart,
    groups two blank lines apart."""
    return "\n\n\n".join("\n\n".join(group) for group in groups)


def _blocks(text):
    return _blocks_from_markdown([(1, text)], set())


def test_a_stanza_set_off_by_space_keeps_its_lines():
    blocks = _blocks(_page(PROSE, STANZA, AFTER))

    texts = [b.text for b in blocks]
    assert "\n".join(STANZA) in texts
    # The prose before it still ends where it did, not on the poem.
    assert texts[0].endswith("for a long while:—")
    assert not any("crocodile" in t and "lessons" in t for t in texts)


def test_short_dialogue_paragraphs_are_not_verse():
    dialogue = [["“Who are you?”"], ["“I hardly know, sir.”"], ["“Explain yourself!”"]]
    blocks = _blocks(_page(PROSE, *dialogue, AFTER))

    assert not any("\n" in b.text for b in blocks)


def test_a_page_without_paragraph_spacing_never_reads_as_verse():
    # No vertical gaps at all: the whole page is one group of lines.
    blocks = _blocks("\n\n".join(PROSE + STANZA + AFTER))

    assert not any("\n" in b.text for b in blocks)


def test_a_stanza_comes_back_as_verse_in_the_chapter_text(
    store: Store, fake_ai: FakeAIClient
) -> None:
    title = "CHAPTER II. The Pool of Tears"
    prose = " ".join(PROSE)
    book_id = _seed(
        store,
        fake_ai,
        [(1, title)],
        [(1, title + "\n\n" + prose + "\n\n" + "\n".join(STANZA) + "\n\n" + " ".join(AFTER))],
    )
    paragraphs = store.get_chapter_text(book_id, 1)

    assert [p.verse for p in paragraphs] == [False, True, False]
    assert paragraphs[1].text == "\n".join(STANZA)
    # The opening on the book page stays one run of prose.
    assert "\n" not in store.get_chapter_openings(book_id)[1]
