# Pull request review benchmark — methodology

How to compare Himoa's GitHub review with another automated reviewer, such as
CodeRabbit, on real pull requests. This is a method, not a result: **no
comparison has been run**, and no claim about relative quality is made
anywhere in this repository until one has been.

The method scores outcomes, not volume. A reviewer that posts more comments is
not better, and one that posts nothing on a clean change is not worse.

## Corpus

- **Source.** Merged pull requests from repositories you own and can share
  results about, spread across the risk tiers: copy and test-only changes,
  business logic, endpoint and validation changes, and authentication,
  authorization, migration and money changes.
- **Size.** At least 30 pull requests, with at least 10 at High tier or above.
  Below that, differences are noise.
- **Ground truth.** For each pull request, the defects later found in it: a
  fix commit referencing it, a reverted change, an incident, or a defect a
  maintainer confirms on reading. Record each as `{pr, path, lines, severity,
  description, source}` *before* running either reviewer, so neither result
  can shape the answer key.
- **Seeded defects (optional).** Copies of clean pull requests with one known
  defect introduced. Seeding measures recall on defect types you choose. Report
  it separately from the natural corpus, never pooled with it.
- **Clean controls.** At least five pull requests with no known defect, to
  measure noise.

Replay each pull request onto a fresh fork, at its original head and base, so
both reviewers see the same diff with no earlier comments.

## Running

- **Same diffs.** Both reviewers run on the same replayed pull requests, with
  their default configuration plus whatever each documents as the recommended
  setup.
- **Record per pull request:**
  - every comment each reviewer posted;
  - wall-clock time;
  - cost: Himoa's from the provider's usage report for the dedicated key, the
    other reviewer's from its plan cost per review;
  - for Himoa, the `status`, `tier` and counts outputs.
- **Security findings.** Himoa publishes only a count. To score them, a
  maintainer runs `/himoa:gate-review <PR URL>` locally on the same head and
  records those findings privately. Score them separately, and never publish
  them in a shared result.

## Scoring

A **grader** is a person who did not configure either reviewer. Graders score
each comment blind to which reviewer wrote it, after the formatting has been
normalised.

**Scored per comment:**

| Label | Meaning |
|---|---|
| **True defect** | Matches a ground-truth defect, or the grader confirms a real defect not in the key (then added to the key for both reviewers) |
| **Valid, minor** | Correct, but a style or preference point with no behavioural effect |
| **False positive** | Wrong: the code does not behave as the comment says |
| **Noise** | Correct but not actionable, a restatement of the diff, or a duplicate |

**Reported per reviewer:**

- **Recall:** ground-truth defects found ÷ ground-truth defects. Report it
  overall and for High and Critical defects.
- **Precision:** true defects ÷ comments posted.
- **False positives** and **noise**, per pull request.
- **Clean-control noise:** comments on the clean controls. Zero is the target.
- **Cost and time:** median and 90th percentile per pull request, by tier.
- **Incomplete runs:** for Himoa, how often it reported incomplete, and why.
  An incomplete run is scored on what it published and is never counted as a
  clean pass.

**Report uncertainty.** With a corpus this size, give the counts, not only the
percentages, and a 95% interval for recall and precision (a Wilson interval is
adequate). A difference whose intervals overlap is not a finding.

## What not to conclude

- **One corpus does not generalise.** Name the repositories' languages, sizes
  and domains with the result.
- **Do not let "found more" stand for better.** Recall without precision
  rewards noise.
- **Security findings are scored separately.** Himoa withholds them by design,
  so its published comments understate what it found. That is a disclosure
  choice, not a recall gap.
