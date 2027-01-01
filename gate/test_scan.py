"""Every rule of the scanner is made red once. The planted texts are put together at run time,
so that this file does not trip the scanner itself."""
import os
import subprocess
import tempfile
import unittest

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
    "mail address": "someone" + "@" + "mail.invalid",
}


class ScanTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(folder.name)
        self.git("init", "-q", "-b", "main")
        self.commit({"app.py": "print('start')\n"})
        self.git("switch", "-q", "-c", "change")

    def git(self, *args, name="Karlryl", mail=NOREPLY):
        who = {f"GIT_{role}_{part}": value for role in ("AUTHOR", "COMMITTER")
               for part, value in (("NAME", name), ("EMAIL", mail))}
        subprocess.run(("git", *args), check=True, env={**os.environ, **who}, stdout=subprocess.DEVNULL)

    def commit(self, files, message="change", **who):
        for path, content in files.items():
            if content is None:
                os.remove(path)
            else:
                with open(path, "wb") as file:
                    file.write(content if isinstance(content, bytes) else content.encode())
        self.git("add", "-A")
        self.git("commit", "-q", "--allow-empty", "-m", message, **who)

    def findings(self):
        return scan.scan(main="main")

    def assert_only(self, start):
        found = self.findings()
        self.assertTrue(found, f"nothing found, expected: {start}")
        for finding in found:
            self.assertTrue(finding.startswith(start), finding)

    def test_clean_change_passes(self):
        self.commit({"app.py": "print('changed')\n", "notes.md": "Grüße, token count = 3\n"},
                    message="change\n\nCo-Authored-By: Claude <noreply@anthropic.com>")
        self.assertEqual(self.findings(), [])

    def test_every_pattern_is_covered(self):
        self.assertEqual(set(PLANTED), set(scan.PATTERNS) | {"mail address"})

    def test_planted_text_in_a_file(self):
        for rule, text in PLANTED.items():
            with self.subTest(rule):
                self.assertTrue(any(f.startswith(rule) for f in scan.scan_text(f"x\n{text}\n", "here")))

    def test_finding_does_not_repeat_the_secret(self):
        for text in PLANTED.values():
            self.assertNotIn(text, "".join(scan.scan_text(text, "here")))

    def test_secret_that_was_removed_again(self):
        self.commit({"app.py": PLANTED["secret written into code"]})
        self.commit({"app.py": "print('clean')\n"})
        self.assert_only("secret written into code")

    def test_secret_in_a_commit_message(self):
        self.commit({}, message=PLANTED["GitHub token"])
        self.assert_only("GitHub token")

    def test_private_author(self):
        self.commit({}, mail=PLANTED["mail address"])
        self.assertEqual(len(self.findings()), 2)
        self.commit({}, name="Some Person")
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
        self.git("update-index", "--add", "--cacheinfo", "120000,e69de29bb2d1d6434b8b29ae775ad8c2e48c5391,link.py")
        self.git("hash-object", "-w", "-t", "blob", os.devnull)
        self.git("commit", "-q", "-m", "link")
        self.assert_only("link or foreign repository")

    def test_missing_main_stops_the_scan(self):
        with self.assertRaises(subprocess.CalledProcessError):
            scan.scan(main="not-there")


if __name__ == "__main__":
    unittest.main()
