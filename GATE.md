# The gate

Nothing reaches `main` except through a pull request on whose last commit both checks are green:

| Check | Set by | What it says |
|---|---|---|
| `gate` | GitHub, on every push to a pull request | only code files up to 1 MB, no secret or personal data in any new commit, tests pass |
| `second-ai-read` | the AI that did not build the change | it has read exactly this commit and has no open finding |

A later commit has neither check, so it has to be tested and read again. The same holds after `main` has moved on, because a branch must contain the current `main`.

These rules are enforced by the protection of `main` in the GitHub settings, not by the files in this repository. Only collaborators may open pull requests, also by setting: a stranger's pull request could bring its own workflow with a job called `second-ai-read`, and GitHub would accept it.

## For the builder

- Run `python3 gate/scan.py` after committing and before pushing. A pushed branch of a public repository is public at once; the gate at GitHub only keeps it out of `main`.
- The log is public, so a finding names only a commit, the number of the file and the line. The scan prints the command that shows the place on your own computer.
- Add the test command of the program to `test.sh`. It must fail when no test ran or a test was skipped.
- Small cases for tests are written in the test code. Reports, daily states and other data do not belong here. Files in Git LFS are refused, because the scan would only see the reference.
- Never set `second-ai-read` on your own change.

## For the reader

Read the whole difference to `main`. Changes to `.github/`, `gate/` and `test.sh` deserve the closest look: a pull request is checked by its own version of these files. Look for names and private figures too, the scanner only knows patterns.

Tests: `bash test.sh`, or `python gate/run_tests.py gate` without Bash. `PYTHON` names another interpreter, `GATE_TEST_FOLDER` another existing folder for the temporary files of the tests.

Write the findings as a comment on the pull request, then set the result on the full commit id that was read:

```
gh api repos/Karlryl/screener/statuses/FULL_COMMIT_ID -f context=second-ai-read -f state=success -f description="read by NAME, no open finding" -f target_url=LINK_TO_COMMENT
```

With open findings the state is `failure`.

## Into main

While the pull request is open and both checks are green, push the commit that was read:

```
git push origin FULL_COMMIT_ID:refs/heads/main
```

GitHub then marks the pull request as merged, and no new commit arises. The merge button is not used. `main` takes no merge commits and the repository allows no squashing, so the button could only replay the commits that were read, with their own messages, under new commit ids. It offers no message to write, but GitHub writes the committer anew (name, address and time, taken from the account of whoever presses it), and nobody has read that line.

A branch that needs the newer `main` is therefore rebased, not merged, and then tested and read again.

## What it cannot prevent

- Builder and reader use the same GitHub account. GitHub can therefore not tell who set `second-ai-read`, and whoever holds the account can change the protection. The check records a promise about one commit; it does not prove that the reading was done, or done well.
- GitHub cannot switch the merge button off completely. If it is used after all, the same content arrives in `main` under new commit ids and with a committer line that GitHub wrote and nobody read beforehand. So the account must keep its email address private (GitHub, Settings, Emails). The gate reads the new commits only after they are public.
- Titles and texts of pull requests, comments, names of branches and tags are public and are not scanned.

Proof only.
