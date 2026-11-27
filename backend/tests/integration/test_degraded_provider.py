"""When the speech/embedding provider fails, the answer still arrives.

The hosted demo runs chat on one provider and embeddings + TTS on another;
the second running out of credit must cost the voice and the dense leg, not
the answer.
"""

from __future__ import annotations

import httpx
import openai

from _support import (  # noqa: F401 - fixtures are used by injection
    ask,
    book_pdf,
    ingested_book,
    names,
)
from app.services.openai_client import (
    QUOTA_MESSAGE,
    FakeAIClient,
    describe_failure,
)


def _quota_error() -> openai.RateLimitError:
    request = httpx.Request("POST", "https://api.openai.com/v1/embeddings")
    body = {"error": {"message": "You have no credits remaining.", "type": "insufficient_quota", "code": "credit_balance_exhausted"}}
    response = httpx.Response(429, request=request, json=body)
    return openai.RateLimitError("Error code: 429", response=response, body=body)


class OutOfCredit(FakeAIClient):
    """Chat works (another provider); embeddings and speech are out of credit."""

    def embed(self, texts):
        raise _quota_error()

    def tts(self, text):
        raise _quota_error()


def test_an_exhausted_quota_is_described_not_dumped():
    message = describe_failure(_quota_error(), "fallback")
    assert message == QUOTA_MESSAGE
    assert "{" not in message


def test_the_answer_survives_a_dead_embedding_and_speech_provider(client, ingested_book):
    client.app.state.ai = OutOfCredit()

    events = ask(client, ingested_book, "When does the ferry leave?")
    kinds = names(events)

    assert "error" not in kinds, events
    assert kinds[-1] == "done"
    sources = dict(events)["sources"]["sources"]
    assert sources, "BM25 alone should still find passages"
    # Told once, before the answer ends, that the client must voice it.
    assert kinds.count("voice") == 1
    assert dict(events)["voice"]["server"] is False
    assert "audio" not in kinds
