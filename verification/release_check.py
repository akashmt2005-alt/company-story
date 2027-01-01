"""Verify the bundled original fixture in a fresh, unauthenticated Chromium context.

BASE_URL must be the public production URL (trailing slash). No bypass tokens,
cookies, or authenticated Vercel fetches are used. A static local build can also
be tested by setting BASE_URL to a local preview server.
"""
import hashlib
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("BASE_URL", "https://company-story-zeta.vercel.app/")
SOURCE = Path("src/data/filings.json").read_bytes()
EXPECTED = "ba2e47f2f4185975d3f34483f1397baf8e0a6db06c57d84d1baddd862dadff1c"
assert hashlib.sha256(SOURCE).hexdigest() == EXPECTED

with sync_playwright() as playwright:
    options = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
    if os.environ.get("CHROMIUM_PATH"):
        options["executable_path"] = os.environ["CHROMIUM_PATH"]
    browser = playwright.chromium.launch(**options)
    page = browser.new_page(viewport={"width": 1440, "height": 1000}, accept_downloads=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    response = page.goto(BASE, wait_until="networkidle", timeout=60_000)
    assert response and response.status == 200, "Expected public HTTP 200"
    expect(page.get_by_role("heading", name="Tarangini Packaging Private Limited")).to_be_visible()
    expect(page.get_by_test_id("growth-warning")).to_contain_text("Growth affected by a flagged filing")
    public_data = page.request.get(BASE + "data/filings.json")
    assert public_data.status == 200 and public_data.body() == SOURCE
    with page.expect_download() as download:
        page.get_by_role("button", name="Download source JSON").click()
    assert Path(download.value.path()).read_bytes() == SOURCE
    expect(page.get_by_test_id("latest-revenue")).to_have_text("₹1,124.60 L")
    expect(page.get_by_test_id("latest-profit")).to_have_text("₹102.30 L")
    assert not errors, errors
    print(json.dumps({"url": BASE, "http": response.status, "fixture_sha256": EXPECTED,
                      "public_dataset_exact": True, "default_download_exact": True,
                      "latest_phase5_warning": True, "console_errors": errors}, indent=2))
    browser.close()
