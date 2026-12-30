# AI SDLC assessment

> [!WARNING]
> **This is a private beta. Please don't use it yet unless we invited you.** We're trying it with a small group first. The numbers and advice can be wrong and will change, so don't base decisions on them.

See the most your team could ship with the team you have. This free AI software development lifecycle (SDLC) assessment reads your last 90 days of merged pull requests, holds them against your strategy, and shows what to change first. Your coding agent runs it from one prompt.

![The top of an assessment: you could ship up to 4.4 times the value with the team you have. Strategy shows the most it could add, and so do planning and delivery together. Below is a picture of the work flowing from strategy to planning, delivery and output, each with a score and one number. Every stage is named, and the bar for plan quality is orange, marked Start here](docs/report.jpg)

*The company in this sample is made up.*

## Run it

Open your coding agent in a clone of your repository, fill in the two lines and paste:

```text
Run an AI SDLC assessment on my team: how much we ship toward our strategy, how much more we could ship with the team we have, and what to change first. Use the last 90 days.

Repositories: OWNER/NAME
Strategy: A FILE OR LINK, OR "ask me"

Clone https://github.com/grove-hq/ai-sdlc-assessment into ./ai-sdlc-assessment/kit and follow its guide/run.md, with ./ai-sdlc-assessment as the run folder. Change nothing in my repositories unless I agree to it.
```

- **Repositories:** one or several, separated by commas.
- **Strategy:** any document that says what the team is betting on. With "ask me", your agent asks for three to five bets. With no bets at all, you still get everything else.

You need Node 18 or later, git, and GitHub's command line signed in with read access to the repositories (`gh auth login`). It is tested in Claude Code. Any agent that can run commands should manage it.

Your agent has up to four main questions: what you're betting on, how you'd like to split the team's time, whether it may read your tracker, and whether it sorted your product under the right bets. "Go" is a complete answer to the last one. It asks once more if your split and your strategy's dates disagree, or if it can't find most of your plans.

### What a run uses

Your agent does the reading, so a run uses your tokens. How many depends on how much your team merged, and on how much your agent loads before it starts, such as connected tools and apps:

| Pull requests in 90 days | New tokens | At Claude's list prices |
|---|---|---|
| 100 | 0.5 to 1.1 million | $3 to $5 |
| 400 | 0.7 to 1.4 million | $4 to $7 |
| 800 | 1.0 to 2.0 million | $5 to $8 |
| 1,200 | 1.3 to 2.5 million | $6 to $10 |

Long plans in a tracker add to it. Your agent tells you the figure for your own repository before the biggest step, so you can stop there. [How this was measured](docs/cost.md).

## What you get

One page. It opens with what your team could ship: how many of your pull requests a week are new work on your bets, how many could be, and where the difference comes from. Then it follows the work:

- **Strategy:** how much time each bet got, beside what you expected, and how much went on new work.
- **Planning:** how much new work started from a clear plan, and whether enough plans are ready to build.
- **Delivery:** how fast work is built and reviewed, and how much needed a fix.
- **Output:** what merged, and how much recent code was replaced.
- **What to do next:** one list, in order. Each has a prompt, and most have your agent look for the cause first. It proposes a change only if it finds one, and waits for your yes.

What your team could ship is an upper bound, not a forecast. It counts pull requests, not what they were worth to customers.

It never names a builder. Builder time is an estimate from commits, so read it as shares, not a timesheet.

## What leaves your computer

- **The scripts talk only to GitHub.** They read your pull requests, the issues those name and your code. They change nothing, in GitHub or in your clone. Everything they save stays in `ai-sdlc-assessment/`, which hides itself from git.
- **Your agent reads the titles, descriptions and file names** of your pull requests, the code that later fixes changed, the plans and specs in your repositories, and your strategy. It finds which tracker you use, such as Grove, Linear or Jira, and asks before it reads any of it. Any other context is up to you too. All of it goes to whichever model it runs on.
- **Nothing is sent to Grove, the company,** to track what you do with the assessment. If you click one of the report's links to grovehq.com, the address says you came from an assessment, and nothing about you or your team.
- **In Claude, the report is a private page** until you share it. For a file on your computer and nothing online, add `Report: as a file` to the prompt.

## Go further

- [How the numbers are worked out](docs/method.md): every score, rule and source, and what to trust less.
- [benchmarks.json](benchmarks.json): the levels each score is held to, and where they come from.
- [Options](docs/options.md): changing the report, placing work by project, ignoring a tool's tags, planning in Grove, and your own fonts.

Something wrong or confusing? [Open an issue](https://github.com/grove-hq/ai-sdlc-assessment/issues). Issues are public, so leave out anything private from your report.

Apache-2.0. Made by [Grove](https://grovehq.com).
