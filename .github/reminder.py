"""Daily digest. Never write event text or mail credentials to the runner log."""
import json
import os
import re
import smtplib
import ssl
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from urllib.request import Request, urlopen

SLOTS = ("上午", "下午", "晚上")
SITE = "https://sylvinne.github.io/lab-calendar/"
API = "https://api.github.com/repos/Sylvinne/lab-calendar/issues"


def issues():
    page = 1
    while True:
        req = Request(f"{API}?creator=Sylvinne&state=open&per_page=100&page={page}",
                      headers={"Authorization": "Bearer " + os.environ["GH_TOKEN"]})
        with urlopen(req, timeout=20) as response:
            batch = json.load(response)
        yield from batch
        if len(batch) < 100:
            break
        page += 1


def digest(day, local, posts):
    groups = {slot: {} for slot in SLOTS}
    for slot, record in zip(SLOTS, local.get(day, [])):
        if record["text"].strip():
            groups[slot][record["text"].strip()] = record["help"]
    for post in posts:
        if "pull_request" in post or post["user"]["login"] != "Sylvinne":
            continue
        match = re.fullmatch(r"【(实验|展示)】(\d{4}-\d\d-\d\d) (上午|下午|晚上) (.+)", post["title"])
        if not match or match[2] != day:
            continue
        text = (post.get("body") or "").split("<!-- signup -->")[0].strip() or match[4]
        groups[match[3]][text] = match[1] == "实验" and not post.get("locked")
    parts = []
    for slot, entries in groups.items():
        if entries:
            parts.append(slot + "\n" + "\n".join(
                "• " + ("【需要人手】" if help_needed else "") + text
                for text, help_needed in entries.items()))
    return "\n\n".join(parts)


def send(address, code, subject, content):
    msg = EmailMessage()
    msg["From"] = msg["To"] = address
    msg["Subject"] = subject
    msg.set_content(content)
    with smtplib.SMTP_SSL("smtp.qq.com", 465, timeout=30,
                          context=ssl.create_default_context()) as client:
        client.login(address, code)
        client.send_message(msg)


def main():
    day = datetime.now(timezone(timedelta(hours=8))).date().isoformat()
    if os.getenv("TEST_ONLY") == "true":
        subject, body = "实验日历 · 测试邮件", "邮件提醒已连接。"
    else:
        plans = json.loads(os.getenv("PRIVATE_PLANS") or "{}")
        body = digest(day, plans, issues())
        if not body:
            print("No plans today. No email sent.")
            return
        subject = "实验日历 · " + day + " 今日安排"
    address = os.getenv("MAIL_QQ", "").strip()
    code = os.getenv("QQ_SMTP_CODE", "").strip()
    if not address or not code:
        raise SystemExit("Set MAIL_QQ and QQ_SMTP_CODE in Actions secrets.")
    send(address, code, subject, subject + "\n\n" + body + "\n\n查看日历 " + SITE)
    print("Mail accepted by SMTP server.")


if __name__ == "__main__":
    try:
        main()
    except smtplib.SMTPAuthenticationError:
        raise SystemExit("QQ SMTP authentication failed. Check QQ_SMTP_CODE.")
    except Exception as error:
        raise SystemExit("Reminder failed: " + type(error).__name__) from None
