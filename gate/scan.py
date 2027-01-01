"""Gate: code only, no secrets, no personal data.

Looks at every file of every commit that is not in main yet, not only at the last state:
what was added and removed again would still be public. Also checks commit messages and authors.
Findings name rule and place, never the matched text, because the log is public.
Unknown means red. Run it before pushing: python3 gate/scan.py
"""
import re
import subprocess
import sys

MAX_BYTES = 1_000_000

# Everything else is red. A new kind of code file is added here in a reviewed change.
CODE_ENDINGS = (
    ".py", ".js", ".mjs", ".cjs", ".ts", ".jsx", ".tsx", ".css", ".html", ".sql",
    ".go", ".rs", ".sh", ".ps1", ".toml", ".yml", ".yaml", ".md",
)
CODE_NAMES = (
    ".gitignore", ".gitattributes", "LICENSE",
    "package.json", "package-lock.json", "tsconfig.json", "requirements.txt", "Cargo.lock", "go.mod", "go.sum",
)

# A person's real name in the author field would be public for ever, so only these are let through.
AUTHOR_NAMES = ("Karlryl", "GitHub", "Claude", "Codex")
MAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}")
PUBLIC_MAIL = re.compile(
    r"(?:[\w.+-]+(?:\[bot\])?@users\.noreply\.github\.com|noreply@(?:github|anthropic|openai)\.com|[\w.+-]+@example\.(?:com|org))"
)

PATTERNS = {
    "private key": r"-----BEGIN [A-Z ]*PRIVATE KEY",
    "GitHub token": r"\b(?:gh[a-z]_|github_pat_)\w{20,}",
    "AWS key": r"\bAKIA[0-9A-Z]{16}\b",
    "Google key": r"\bAIza[\w-]{30,}",
    "AI service key": r"\bsk-[\w-]{20,}",
    "web token": r"\beyJ[\w-]{10,}\.[\w-]{10,}\.",
    "password in address": r"://[^/\s:@]+:[^/\s@]+@",
    "secret written into code": r"(?i)(?:password|passwd|secret|token|api_?-?key)[\"']?\s*[:=]\s*[\"'][^\"'\s]{8,}[\"']",
    "private Windows path": r"(?i)\b[a-z]:[\\/]+users[\\/]+\w",
    "private home path": r"(?<![\w.])/(?:home|Users)/\w",
    "bank account": r"\b[A-Z]{2}\d{2}(?: ?\d{4}){4} ?\d{2}\b",
}
PATTERNS = {name: re.compile(pattern) for name, pattern in PATTERNS.items()}


def git(*args):
    return subprocess.run(("git", *args), check=True, stdout=subprocess.PIPE).stdout


def scan_text(text, place):
    for number, line in enumerate(text.splitlines(), 1):
        for name, pattern in PATTERNS.items():
            if pattern.search(line):
                yield f"{name}: {place}, line {number}"
        if any(not PUBLIC_MAIL.fullmatch(mail) for mail in MAIL.findall(line)):
            yield f"mail address: {place}, line {number}"


def scan_file(mode, kind, blob, size, path, place):
    if kind != "blob" or mode not in ("100644", "100755"):
        yield f"link or foreign repository instead of a file: {place}"
        return
    if not path.endswith(CODE_ENDINGS) and path.rsplit("/", 1)[-1] not in CODE_NAMES:
        yield f"not a code file: {place}"
    if int(size) > MAX_BYTES:
        yield f"larger than 1 MB: {place}"
        return
    content = git("cat-file", "blob", blob)
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        text = "\0"
    if "\0" in text:
        yield f"not readable as text: {place}"
        return
    yield from scan_text(text, place)


def scan(main="origin/main", head="HEAD"):
    if git("rev-parse", "--is-shallow-repository").strip() != b"false":
        raise SystemExit("gate: history is incomplete, cannot check it")
    head = git("rev-parse", "--verify", f"{head}^{{commit}}").decode().strip()
    new = git("rev-list", head, f"^{main}").decode().split()
    findings, seen = [], set()

    for commit in new:
        for role, form in (("author", "%an%n%ae"), ("committer", "%cn%n%ce")):
            name, mail = git("show", "-s", f"--format={form}", commit).decode("utf-8", "replace").splitlines()
            if name not in AUTHOR_NAMES or not PUBLIC_MAIL.fullmatch(mail):
                findings.append(f"{role} is not a known public name with a noreply address: commit {commit[:10]}")
        message = git("show", "-s", "--format=%B", commit).decode("utf-8", "replace")
        findings += scan_text(message, f"message of commit {commit[:10]}")

    # The last state is always checked completely, even if nothing is new.
    for commit in dict.fromkeys([head, *new]):
        for entry in git("ls-tree", "-r", "-z", "-l", commit).split(b"\0")[:-1]:
            if entry in seen:
                continue
            seen.add(entry)
            facts, path = entry.split(b"\t", 1)
            mode, kind, blob, size = facts.decode().split()
            path = path.decode("utf-8", "replace")
            place = f"{path!r} in commit {commit[:10]}"
            findings += scan_text(path, f"file name {place}")
            findings += scan_file(mode, kind, blob, size, path, place)

    print(f"gate: checked {len(seen)} file versions and {len(new)} new commits up to {head}")
    return findings


if __name__ == "__main__":
    problems = scan()
    for problem in problems:
        print(f"::error::{problem}")
    print(f"gate: {len(problems)} findings")
    sys.exit(1 if problems else 0)
