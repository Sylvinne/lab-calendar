"""Only publish fields displayed in the public calendar."""
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from reminder import issues

events = []
for item in issues():
    if item.get("pull_request") or item["user"]["login"] != "Sylvinne" or item["state"] != "open":
        continue
    if not re.fullmatch(r"【(实验|展示)】\d{4}-\d\d-\d\d (上午|下午|晚上) .+", item["title"]):
        continue
    events.append({
        "number": item["number"], "title": item["title"],
        "body": (item.get("body") or "").split("<!-- signup -->")[0].strip(),
        "locked": item["locked"], "count": item["reactions"]["+1"]
    })
payload = {"updated": datetime.now(timezone.utc).isoformat(), "events": events}
Path("site/events.json").write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
print("Published event count:", len(events))
