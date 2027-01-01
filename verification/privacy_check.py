"""Real financial upload/paste, in-memory privacy and original-download checks."""
import json, pathlib, mimetypes, os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get("BASE_URL","http://company-story.test/")
DIST=pathlib.Path("dist").resolve()
def serve(route):
    path=urlparse(route.request.url).path
    asset=(DIST/(path.lstrip("/") or "index.html")).resolve()
    if DIST not in asset.parents or not asset.is_file(): route.fulfill(status=404,body="Not found");return
    route.fulfill(path=str(asset),content_type=mimetypes.guess_type(asset.name)[0] or "application/octet-stream")
results=[]
def check(label,value):
    assert value,label
    results.append(label);print("PASS",label)
def payload(company,id,rev,profit):
    return json.dumps({"company":company,"filings":[{"id":id,"form":"Accounts","filed":"2026-10-20","financial_year":"2025-26","unit":"lakhs","revenue":rev,"profit":profit}]},indent=2)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
    page=b.new_page(viewport={"width":1024,"height":850},accept_downloads=True)
    requests=[];errors=[];dialogs=[]
    page.on("request",lambda r:requests.append((r.method,r.url)))
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("dialog",lambda d:(dialogs.append(d.message),d.dismiss()))
    if "BASE_URL" not in os.environ:page.route(BASE+"**",serve)
    page.goto(BASE,wait_until="networkidle")
    before=len(requests)
    raw=payload("Private upload test","PRIVATE-UPLOAD",123.45,6.78)
    page.get_by_role("button",name="Load data",exact=True).click()
    page.get_by_label("Upload JSON file").set_input_files({"name":"sensitive-fixture.json","mimeType":"application/json","buffer":raw.encode()})
    expect(page.get_by_role("heading",name="Private upload test")).to_be_visible()
    check("Non-empty uploaded financial records parsed in browser",page.get_by_test_id("latest-revenue").inner_text()=="₹123.45 L" and page.get_by_test_id("latest-profit").inner_text()=="₹6.78 L")
    with page.expect_download() as dl:
        page.get_by_role("button",name="Download source JSON").click()
    download=dl.value
    check("Downloaded source is byte-for-byte the original uploaded JSON",pathlib.Path(download.path()).read_bytes()==raw.encode())
    text=payload("Private pasted test <img src=x onerror=alert(1)>","PRIVATE-PASTE",234.5,12.34)
    page.get_by_role("button",name="Load data",exact=True).click()
    page.get_by_label("Paste JSON").fill(text)
    page.get_by_role("button",name="Load report",exact=True).click()
    expect(page.get_by_role("heading",name="Private pasted test <img src=x onerror=alert(1)>")).to_be_visible()
    check("Non-empty pasted financial values update the report",page.get_by_test_id("latest-revenue").inner_text()=="₹234.50 L" and page.get_by_test_id("latest-profit").inner_text()=="₹12.34 L")
    check("User-controlled markup is rendered as text, not executed",page.locator("#company-title img").count()==0 and not dialogs)
    check("No network request after private financial replacements or local download",len(requests)==before)
    check("No local or session storage persistence",page.evaluate("localStorage.length===0 && sessionStorage.length===0"))
    check("No uncaught browser error during privacy flows",not errors)
    page.reload(wait_until="networkidle")
    check("Reload restores bundled sample rather than private data",page.get_by_role("heading",name="Tarangini Packaging Private Limited").is_visible())
    b.close()
pathlib.Path("verification/privacy-results.json").write_text(json.dumps(results,indent=2))
print("PASS:",len(results),"privacy and source-preservation checks")
