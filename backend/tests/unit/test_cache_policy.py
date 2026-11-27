"""The built frontend is served so that a deploy reaches returning visitors."""

from __future__ import annotations

import dataclasses

from fastapi.testclient import TestClient

from app.main import create_app


def test_the_page_revalidates_and_hashed_assets_are_immutable(settings, fake_ai, tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>t</title>")
    (dist / "assets" / "index-abc123.js").write_text("console.log(1)")
    app = create_app(settings=dataclasses.replace(settings, static_dir=dist), ai=fake_ai)

    with TestClient(app) as client:
        page = client.get("/")
        asset = client.get("/assets/index-abc123.js")
        api = client.get("/api/health")

    assert page.headers["cache-control"] == "no-cache"
    assert "immutable" in asset.headers["cache-control"]
    assert "cache-control" not in api.headers
