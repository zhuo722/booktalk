"""The whole chapter, rebuilt from its chunks for the reading view.

Chunks are cut with zero overlap, so joining them in order gives the chapter
back — but as an extractor left it: the heading printed (often twice) on top,
paragraphs broken wherever a page ended, and layout dashes on lines of their
own. These tests pin what the reader gets instead.
"""

from __future__ import annotations

from app.index.store import Store
from app.services.openai_client import FakeAIClient

from tests.unit.test_chapter_openings import _seed

TITLE = "CHAPTER I. Down the Rabbit-Hole"
PROSE_1 = (
    "Alice was beginning to get very tired of sitting by her sister on the bank, "
    "and of having nothing to do: once or twice she had peeped into the book her "
    "sister was reading, but it had no pictures or conversations in it."
)
PROSE_2 = (
    "So she was considering in her own mind (as well as she could, for the hot "
    "day made her feel very sleepy and stupid), whether the pleasure of making a "
    "daisy-chain would be worth the trouble of getting up and picking the daisies."
)


def _text(store: Store, book_id: str, idx: int = 1):
    return store.get_chapter_text(book_id, idx)


def test_the_heading_comes_off_even_when_printed_twice(
    store: Store, fake_ai: FakeAIClient
) -> None:
    book_id = _seed(
        store,
        fake_ai,
        [(1, TITLE)],
        [(1, TITLE + "\n\nDown the Rabbit-Hole\n\n" + PROSE_1 + "\n\n" + PROSE_2)],
    )
    paragraphs = _text(store, book_id)

    assert [p.text for p in paragraphs] == [PROSE_1, PROSE_2]


def test_a_heading_on_the_same_line_as_the_prose_comes_off(
    store: Store, fake_ai: FakeAIClient
) -> None:
    book_id = _seed(
        store, fake_ai, [(1, TITLE)], [(1, TITLE + "\n\nDown the Rabbit-Hole " + PROSE_1)]
    )

    assert _text(store, book_id)[0].text == PROSE_1


def test_every_chunk_of_the_chapter_is_there_in_order(
    store: Store, fake_ai: FakeAIClient
) -> None:
    book_id = _seed(
        store,
        fake_ai,
        [(1, TITLE), (2, "CHAPTER II. The Pool of Tears")],
        [
            (1, TITLE + "\n\n" + PROSE_1),
            (1, PROSE_2),
            (2, "CHAPTER II. The Pool of Tears\n\n" + PROSE_2),
        ],
    )
    paragraphs = _text(store, book_id)

    assert [p.text for p in paragraphs] == [PROSE_1, PROSE_2]
    # Each paragraph knows its chunk, which is how a citation finds it.
    assert [p.runs[0].chunk_id for p in paragraphs] == [
        "{0}-c0".format(book_id),
        "{0}-c1".format(book_id),
    ]


def test_a_paragraph_broken_at_a_page_edge_is_joined_across_chunks(
    store: Store, fake_ai: FakeAIClient
) -> None:
    book_id = _seed(
        store,
        fake_ai,
        [(1, TITLE)],
        [
            (1, TITLE + "\n\n" + PROSE_1 + " The rabbit-hole went straight on like a tunnel for some way, and then dipped suddenly down, so suddenly that"),
            (1, "Alice had not a moment to think about stopping herself."),
        ],
    )
    paragraphs = _text(store, book_id)

    assert len(paragraphs) == 1
    assert paragraphs[0].text.endswith("so suddenly that Alice had not a moment to think about stopping herself.")
    assert [run.chunk_id for run in paragraphs[0].runs] == [
        "{0}-c0".format(book_id),
        "{0}-c1".format(book_id),
    ]


def test_a_lowercase_paragraph_continues_the_one_before(
    store: Store, fake_ai: FakeAIClient
) -> None:
    body = PROSE_1 + " “I incline to Cain’s heresy,”\n\nhe used to say quaintly."
    book_id = _seed(store, fake_ai, [(1, TITLE)], [(1, TITLE + "\n\n" + body)])

    paragraphs = _text(store, book_id)
    assert len(paragraphs) == 1
    assert paragraphs[0].text.endswith("heresy,” he used to say quaintly.")


def test_layout_dashes_and_title_pages_are_left_out(
    store: Store, fake_ai: FakeAIClient
) -> None:
    book_id = _seed(
        store,
        fake_ai,
        [(1, TITLE)],
        [
            (1, "Lewis Carroll\n\nPublic-domain text source: Project Gutenberg"),
            (1, TITLE + "\n\n" + PROSE_1 + "\n\n-\n\n-\n\n" + PROSE_2),
        ],
    )

    assert [p.text for p in _text(store, book_id)] == [PROSE_1, PROSE_2]


def test_chinese_runs_join_without_a_space(store: Store, fake_ai: FakeAIClient) -> None:
    head = "话说山东登州府东门外有一座大山，名叫蓬莱山。山上有个阁子，名叫蓬莱阁，这阁造得画栋飞云，珠帘卷雨，十分壮丽，西面看城中人户，"
    tail = "烟雨万家；东面看海上波涛，峥嵘千里。"
    book_id = _seed(store, fake_ai, [(1, "第一回")], [(1, "第一回\n\n" + head), (1, tail)])

    paragraphs = _text(store, book_id)
    assert [p.text for p in paragraphs] == [head + tail]


def test_an_unknown_chapter_has_no_text(store: Store, fake_ai: FakeAIClient) -> None:
    book_id = _seed(store, fake_ai, [(1, TITLE)], [(1, TITLE + "\n\n" + PROSE_1)])

    assert _text(store, book_id, 9) == []


def test_a_bare_numeral_label_is_not_mistaken_for_part_of_the_name(
    store: Store, fake_ai: FakeAIClient
) -> None:
    # The Time Machine prints "IX." over "The Morlocks" over the prose.
    title = "IX. The Morlocks"
    book_id = _seed(store, fake_ai, [(1, title)], [(1, "IX.\n\nThe Morlocks " + PROSE_1)])

    assert _text(store, book_id)[0].text == PROSE_1
    assert store.get_chapter_openings(book_id)[1].startswith("Alice was beginning")


def test_curly_and_straight_quotes_count_as_the_same_heading(
    store: Store, fake_ai: FakeAIClient
) -> None:
    # The outline says "Queen's", the printed page "Queen’s".
    title = "CHAPTER VIII. The Queen's Croquet-Ground"
    book_id = _seed(
        store, fake_ai, [(1, title)], [(1, title + "\n\nThe Queen’s Croquet-Ground " + PROSE_1)]
    )

    assert _text(store, book_id)[0].text == PROSE_1
