"""Heuristic source scan and production bundle inventory; not a vulnerability audit."""
from pathlib import Path
import json, hashlib, re
files=[p for p in Path("src").rglob("*") if p.is_file()]+[Path("index.html"),Path("vite.config.ts"),Path("package.json")]
patterns={
 "explicit network client": r"\b(?:fetch\s*\(|XMLHttpRequest|sendBeacon\s*\(|WebSocket\s*\()",
 "credential-like literal": r"(?i)(?:api[_-]?key|secret|password|access[_-]?token)\s*[:=]\s*[\"'][^\s\"']{8,}[\"']",
 "remote URL literal": r"https?://[^\s\"']+",
 "private key header": r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
 "durable browser storage access": r"\b(?:localStorage|sessionStorage|indexedDB)\b",
}
report={
 "scope":"Application source and configuration; heuristic review, not a dependency vulnerability scan.",
 "pattern_matches":{label:[str(p) for p in files if re.search(pattern,p.read_text())] for label,pattern in patterns.items()},
 "key_or_env_files":[str(p) for p in Path(".").glob("*") if p.name.startswith(".env") or p.suffix in (".pem",".key",".p12")],
 "original_json_sha256":hashlib.sha256(Path("src/data/filings.json").read_bytes()).hexdigest(),
 "runtime_dependencies":json.loads(Path("package.json").read_text())["dependencies"],
 "production_asset_sizes_bytes":{p.name:p.stat().st_size for p in Path("dist/assets").glob("*")},
}
Path("verification/engineering-review.json").write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
