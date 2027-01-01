"""Gate: code only, no secrets, no personal data.

Looks at every file of every commit that is not in main yet, not only at the last state:
what was added and removed again would still be public. Also checks the whole text of the commits
themselves: authors, messages and every other field.
The log is public. So a place is only a commit, a number and a line, never a file name or the matched text.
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

LOOK_UP = """gate: to see a place, run one of these on your own computer
  file N of commit ID:       git ls-tree -r --name-only ID | sed -n Np
  text of commit ID, line N: git cat-file commit ID | sed -n Np"""

# A person's real name in the author field would be public for ever, so only these are let through.
AUTHOR_NAMES = ("Karlryl", "GitHub", "Claude", "Codex")
MAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}")
PUBLIC_MAIL = re.compile(
    r"(?:[\w.+-]+(?:\[bot\])?@users\.noreply\.github\.com|noreply@(?:github|anthropic|openai)\.com|[\w.+-]+@example\.(?:com|org))"
)

PERSON = re.compile(r"(.*) <(.*)> \d+ [+-]\d+")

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
    # The file itself would lie in another store that this scan does not see.
    "Git LFS pointer": r"\boid sha256:\w{64}",
}
PATTERNS = {name: re.compile(pattern) for name, pattern in PATTERNS.items()}


def git(*args):
    # What git says about an error can contain file names, so it is not shown.
    return subprocess.run(("git", *args), check=True, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL).stdout


def scan_bytes(content, place):
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        text = "\0"
    if "\0" in text:
        yield f"not readable as text: {place}"
        return
    yield from scan_text(text, place)


def scan_text(text, place):
    for number, line in enumerate(text.splitlines(), 1):
        for name, pattern in PATTERNS.items():
            if pattern.search(line):
                yield f"{name}: {place}, line {number}"
        if any(not PUBLIC_MAIL.fullmatch(mail) for mail in MAIL.findall(line)):
            yield f"mail address: {place}, line {number}"


def scan_commit(raw, place):
    fields = raw.partition(b"\n\n")[0].decode("utf-8", "replace").split("\n")
    for role in ("author", "committer"):
        people = [field.removeprefix(role + " ") for field in fields if field.startswith(role + " ")]
        person = PERSON.fullmatch(people[0]) if len(people) == 1 else None
        if not person or person[1] not in AUTHOR_NAMES or not PUBLIC_MAIL.fullmatch(person[2]):
            yield f"author or committer is not a known public name with a noreply address: {role} of {place}"
    yield from scan_bytes(raw, f"text of {place}")


def scan_file(mode, kind, blob, size, path, place):
    yield from scan_bytes(path, f"name of {place}")
    if kind != "blob" or mode not in ("100644", "100755"):
        yield f"link or foreign repository instead of a file: {place}"
        return
    name = path.decode("utf-8", "replace")
    if not name.endswith(CODE_ENDINGS) and name.rsplit("/", 1)[-1] not in CODE_NAMES:
        yield f"not a code file: {place}"
    if int(size) > MAX_BYTES:
        yield f"larger than 1 MB: {place}"
        return
    yield from scan_bytes(git("cat-file", "blob", blob), place)


def scan(main="origin/main", head="HEAD"):
    if git("rev-parse", "--is-shallow-repository").strip() != b"false":
        raise SystemExit("gate: history is incomplete, cannot check it")
    head = git("rev-parse", "--verify", f"{head}^{{commit}}").decode().strip()
    new = git("rev-list", head, f"^{main}").decode().split()
    findings, seen = [], set()

    for commit in new:
        findings += scan_commit(git("cat-file", "commit", commit), f"commit {commit[:10]}")

    # The last state is always checked completely, even if nothing is new.
    for commit in dict.fromkeys([head, *new]):
        for number, entry in enumerate(git("ls-tree", "-r", "-z", "-l", commit).split(b"\0")[:-1], 1):
            if entry in seen:
                continue
            seen.add(entry)
            facts, path = entry.split(b"\t", 1)
            findings += scan_file(*facts.decode().split(), path, f"file {number} of commit {commit[:10]}")

    print(f"gate: checked {len(seen)} file versions and {len(new)} new commits up to {head}")
    return findings


def main():
    try:
        problems = scan(*sys.argv[1:2])
    except Exception as error:  # the full report could repeat what was being read
        print(f"::error::gate: stopped by an error ({type(error).__name__})")
        return 2
    for problem in problems:
        print(f"::error::{problem}")
    if problems:
        print(LOOK_UP)
    print(f"gate: {len(problems)} findings")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
