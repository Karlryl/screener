"""Every rule of the scanner is made red once. The planted texts are put together at run time,
so that this file does not trip the scanner itself. No message of a test repeats a planted text."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import uuid

import scan

NOREPLY = "1+someone@users.noreply.github.com"
PLANTED = {
    "private key": "-----BEGIN " + "PRIVATE KEY-----",
    "GitHub token": "ghp" + "_" + "x" * 36,
    "AWS key": "AKIA" + "X" * 16,
    "Google key": "AI" + "za" + "x" * 35,
    "AI service key": "sk" + "-" + "x" * 30,
    "web token": "ey" + "J" + "x" * 12 + "." + "x" * 12 + "." + "x",
    "password in address": "https://someone" + ":" + "invalid" + "@host/",
    "secret written into code": "password = " + "'" + "made-up-and-invalid" + "'",
    "private Windows path": "C:" + "\\Users\\" + "someone",
    "private home path": "/ho" + "me/someone",
    "bank account": "DE00" + " 0000" * 4 + " 00",
    "Git LFS pointer": "oid " + "sha256:" + "0" * 64,
    "mail address": "someone" + "@" + "mail.invalid",
}


def remove_anyway(function, path, _):
    os.chmod(path, 0o700)  # git writes its objects read-only, Windows does not delete such files
    function(path)


def new_folder(test):
    """Not tempfile.mkdtemp: on Windows its folders are closed to a sandboxed reader, who runs as the same user
    with fewer rights. GATE_TEST_FOLDER names another place when the usual one is not writable."""
    folder = os.path.join(os.path.abspath(os.environ.get("GATE_TEST_FOLDER") or tempfile.gettempdir()),
                          "gate-" + uuid.uuid4().hex)
    os.mkdir(folder)
    test.addCleanup(shutil.rmtree, folder, onexc=remove_anyway)
    return folder


def run(script, *args):
    """Start a script of the gate as the workflow does. Returns exit code and everything that would be in the log."""
    script = os.path.join(os.path.dirname(os.path.abspath(scan.__file__)), script)
    done = subprocess.run((sys.executable, "-B", script, *args), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    return done.returncode, done.stdout.decode("utf-8", "replace")


class ScanTest(unittest.TestCase):
    def setUp(self):
        folder = new_folder(self)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(folder)
        self.git("init", "-q", "-b", "main")
        self.git("config", "core.autocrlf", "false")
        self.commit({"app.py": "print('start')\n"})
        self.git("update-ref", "refs/remotes/origin/main", "HEAD")
        self.git("switch", "-q", "-c", "change")

    def git(self, *args, name="Karlryl", mail=NOREPLY, **options):
        who = {f"GIT_{role}_{part}": value for role in ("AUTHOR", "COMMITTER")
               for part, value in (("NAME", name), ("EMAIL", mail))}
        return subprocess.run(("git", *args), check=True, env={**os.environ, **who},
                              stdout=subprocess.PIPE, **options).stdout.decode().strip()

    def commit(self, files, message="change", **who):
        for path, content in files.items():
            if content is None:
                os.remove(path)
            else:
                with open(path, "wb") as file:
                    file.write(content if isinstance(content, bytes) else content.encode())
        self.git("add", "-A")
        self.git("commit", "-q", "--allow-empty", "-m", message, **who)

    def commit_names(self, names):
        """Commit empty files whose names this computer could perhaps not store."""
        empty = self.git("hash-object", "-w", "--stdin", input=b"")
        for name in names:
            self.git("-c", "core.protectNTFS=false", "update-index", "--add", "--cacheinfo", "100644", empty, name)
        self.git("-c", "core.protectNTFS=false", "commit", "-q", "-m", "names")

    def findings(self):
        return scan.scan()

    def assert_only(self, rule):
        rules = {finding.split(":")[0] for finding in self.findings()}
        self.assertEqual(rules, {rule})

    def assert_found_but_not_printed(self, planted):
        code, log = run("scan.py")
        self.assertEqual(code, 1)
        for rule, text in planted.items():
            self.assertTrue(f"::error::{rule}: " in log, f"not found: {rule}")
            self.assertFalse(text in log or repr(text)[1:-1] in log, f"printed into the log: {rule}")

    def test_clean_change_passes(self):
        self.commit({"app.py": "print('changed')\n", "notes.md": "Grüße, token count = 3\n"},
                    message="change\n\nCo-Authored-By: Claude <noreply@anthropic.com>")
        self.assertEqual(self.findings(), [])
        code, log = run("scan.py")
        self.assertEqual(code, 0)
        self.assertIn("gate: 0 findings", log)

    def test_every_pattern_is_covered(self):
        self.assertEqual(set(PLANTED), set(scan.PATTERNS) | {"mail address"})

    def test_planted_text_alone(self):
        for rule, text in PLANTED.items():
            with self.subTest(rule):
                self.assertTrue(any(f.startswith(rule) for f in scan.scan_text(f"x\n{text}\n", "here")))

    def test_log_does_not_repeat_file_content(self):
        self.commit({"app.py": "\n".join(PLANTED.values())})
        self.assert_found_but_not_printed(PLANTED)

    def test_log_does_not_repeat_a_commit_message(self):
        self.commit({}, message="change\n\n" + "\n".join(PLANTED.values()))
        self.assert_found_but_not_printed(PLANTED)

    def test_log_does_not_repeat_an_author_name(self):
        self.commit({}, name=" ".join(PLANTED.values()))
        self.assert_found_but_not_printed(PLANTED)

    def test_log_does_not_repeat_an_author_address(self):
        self.commit({}, mail=" ".join(PLANTED.values()) + "@users.noreply.github.com")
        self.assert_found_but_not_printed(PLANTED)

    def test_log_does_not_repeat_a_file_name(self):
        # git cannot store "//" in a name. The ending makes a second rule report the same file.
        planted = {rule: text for rule, text in PLANTED.items() if "//" not in text}
        self.commit_names(f"x {text}.csv" for text in planted.values())
        self.assert_found_but_not_printed({**planted, "not a code file": planted["GitHub token"]})

    def test_place_leads_to_the_file(self):
        self.commit({"a.py": "", "b.csv": ""})
        place = self.findings()[0].split(": ")[1]
        self.assertEqual(place, f"file 3 of commit {self.git('rev-parse', '--short=10', 'HEAD')}")
        self.assertEqual(self.git("ls-tree", "-r", "--name-only", "HEAD").splitlines()[3 - 1], "b.csv")

    def test_secret_in_an_allowed_address(self):
        for host in ("users.noreply.github.com", "example.com"):
            with self.subTest(host):
                self.commit({}, mail=PLANTED["GitHub token"] + "@" + host)
                self.assert_only("GitHub token")

    def test_secret_in_another_field_of_a_commit(self):
        raw = self.git("cat-file", "commit", "HEAD").replace("\n\n", "\nnote " + PLANTED["GitHub token"] + "\n\n", 1)
        self.git("update-ref", "HEAD", self.git("hash-object", "-t", "commit", "-w", "--stdin", input=raw.encode()))
        self.assert_only("GitHub token")

    def test_large_file_storage(self):
        self.commit({"file.py": "version https://git-lfs.github.com/spec/v1\n"
                                + PLANTED["Git LFS pointer"] + "\nsize 100000000\n"})
        self.assert_only("Git LFS pointer")

    def test_push_to_main_reads_the_new_commits(self):
        self.commit({}, message=PLANTED["GitHub token"])
        self.git("update-ref", "refs/remotes/origin/main", "HEAD")
        self.assertEqual(run("scan.py", "main")[0], 1)

    def test_secret_that_was_removed_again(self):
        self.commit({"app.py": PLANTED["secret written into code"]})
        self.commit({"app.py": "print('clean')\n"})
        self.assert_only("secret written into code")

    def test_private_author(self):
        rule = "author or committer is not a known public name with a noreply address"
        self.commit({}, name="Some Person")
        self.assert_only(rule)
        self.assertEqual(len(self.findings()), 2)
        self.commit({}, mail="")
        self.assertEqual(len(self.findings()), 4)

    def test_data_file(self):
        self.commit({"prices.csv": "a,b\n1,2\n"})
        self.assert_only("not a code file")

    def test_data_file_that_was_removed_again(self):
        self.commit({"prices.csv": "a,b\n1,2\n"})
        self.commit({"prices.csv": None})
        self.assert_only("not a code file")

    def test_large_file(self):
        self.commit({"big.py": "#" * scan.MAX_BYTES})
        self.assertEqual(self.findings(), [])
        self.commit({"big.py": "#" * (scan.MAX_BYTES + 1)})
        self.assert_only("larger than 1 MB")

    def test_binary_content_behind_a_code_name(self):
        self.commit({"zero.py": b"\0\1\2"})
        self.assert_only("not readable as text")
        self.commit({"zero.py": b"\xff\xfe\xfa"})
        self.assertEqual(len(self.findings()), 2)

    def test_link(self):
        target = self.git("hash-object", "-w", "--stdin", input=b"")
        self.git("update-index", "--add", "--cacheinfo", "120000", target, "link.py")
        self.git("commit", "-q", "-m", "link")
        self.assert_only("link or foreign repository instead of a file")

    def test_error_stops_the_scan_without_details(self):
        code, log = run("scan.py", "not-there")
        self.assertEqual(code, 2)
        self.assertEqual(log.split(), "::error::gate: stopped by an error (CalledProcessError)".split())


class RunTestsTest(unittest.TestCase):
    HEAD = "import unittest\nclass T(unittest.TestCase):\n"
    GOOD = "    def test_good(self): pass\n"
    SKIPPED = "    @unittest.skip('x')\n    def test_skipped(self): pass\n"

    def code(self, content):
        folder = new_folder(self)
        if content:
            with open(os.path.join(folder, "test_made_up.py"), "w", encoding="utf-8") as file:
                file.write(content)
        return run("run_tests.py", folder)[0]

    def test_only_tests_that_ran_and_passed_are_green(self):
        self.assertEqual(self.code(self.HEAD + self.GOOD), 0)
        for name, content in {
            "no file": None, "no test": "x = 1\n", "all skipped": self.HEAD + self.SKIPPED,
            "one skipped": self.HEAD + self.GOOD + self.SKIPPED,
            "one failed": self.HEAD + self.GOOD + "    def test_bad(self): self.fail()\n",
            "broken file": "import not_there_at_all\n",
        }.items():
            with self.subTest(name):
                self.assertEqual(self.code(content), 1)


if __name__ == "__main__":
    unittest.main()
