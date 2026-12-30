# AI SDLC assessment

> [!WARNING]
> **This is a private beta. Please don't use it yet unless we invited you.** We're trying it with a small group first. The numbers and advice can be wrong and will change, so don't base decisions on them.

See the most your team could ship with the team you have. This free AI software development lifecycle (SDLC) assessment reads your last 90 days of merged pull requests, holds them against your strategy, and shows what to change first. Your coding agent runs it from one prompt.

Your **bets** are the few things your strategy says matter most right now, such as self-serve onboarding or a security review. A **pull request** is one change to the code, and **new work** builds or improves what your customers use, instead of fixing or maintaining it.

![The top of an assessment: you could ship up to 4.4 times the value with the team you have. Strategy shows the most it could add, and so do planning and delivery together. Below is a picture of the work flowing from strategy to planning, delivery and output, each with a score and one number. Every stage is named. One bet, Team calendars, is pink because it got too little time. The flow narrows at two yellow boxes, ready plans and build, and ends in blocks for what each builder merges now, with outlined blocks above them for what each could add. The bar for plan quality is orange, marked Start here](docs/report.jpg)

*The company in this sample is made up.*

## What you get

One page. It opens with what your team could ship: how many of your pull requests a week are new work on your bets, how many could be, and where the difference comes from. Then it follows the work:

| Section | What it tells you |
|---|---|
| **Strategy** | How much time each bet got, beside what you expected, and how much time went on new work |
| **Planning** | How much new work started from a clear plan, and whether enough plans are ready to build |
| **Delivery** | How fast work is built and reviewed, and how much of it needed a fix |
| **Output** | How much merged, and how much recent code was replaced |
| **What to do next** | One list, in order, each with a prompt for your agent |

Most of those prompts have your agent look for the cause first. It proposes a change only if it finds one, and waits for your yes.

Three things to know when you read it:

- **What your team could ship is an upper bound, not a forecast.** It counts pull requests, not what they were worth to customers.
- **Time is an estimate from commits.** Read it as shares, not as a timesheet.
- **It never names a builder.** Every figure is for the team.

## Run it

**1. Check you have what it needs.** Node 18 or later, git, and GitHub's command line, signed in with read access to your repositories (`gh auth login`). We test it in Claude Code. Any coding agent that can run commands should manage it.

**2. Open your coding agent in a clone of your repository,** fill in the two lines and paste:

```text
Run an AI SDLC assessment on my team: how much we ship toward our strategy, how much more we could ship with the team we have, and what to change first. Use the last 90 days.

Repositories: OWNER/NAME
Strategy: A FILE OR LINK, OR "ask me"

Clone https://github.com/grove-hq/ai-sdlc-assessment into ./ai-sdlc-assessment/kit and follow its guide/run.md, with ./ai-sdlc-assessment as the run folder. Change nothing in my repositories unless I agree to it.
```

- **Repositories:** one or several, separated by commas.
- **Strategy:** any document that says what the team is betting on. With "ask me", your agent asks for three to five bets. With no bets at all, you still get everything else.

**3. Answer its questions.** There are up to four main ones:

- What are you betting on?
- How would you like the team's time split across those bets?
- May it read your tracker, such as Grove, Linear or Jira?
- Did it sort the parts of your product under the right bets? "Go" is a complete answer to this one.

It asks once more if your split and your strategy's dates disagree, or if it can't find most of your plans.

## What it costs to run

The assessment is free, but your agent does the reading, so a run uses your tokens. How many depends on how much your team merged, and on what your agent loads before it starts, such as connected tools and apps:

| Pull requests in 90 days | New tokens | At Claude's list prices |
|---|---|---|
| 100 | 0.5 to 1.1 million | $3 to $5 |
| 400 | 0.7 to 1.4 million | $4 to $7 |
| 800 | 1.0 to 2.0 million | $5 to $8 |
| 1,200 | 1.3 to 2.5 million | $6 to $10 |

Long plans in a tracker add to this. Before the biggest step, your agent tells you the figure for your own repository, so you can stop there. [How we measured this](docs/cost.md).

## What leaves your computer

- **The scripts talk only to GitHub.** They read your pull requests, the issues those name, and your code. They change nothing in GitHub or in your clone. Everything they save stays in `ai-sdlc-assessment/`, a folder that hides itself from git.
- **Your agent reads your work, and sends what it reads to the model it runs on.** That covers the titles, descriptions and file names of your pull requests, the code that later fixes changed, the plans and specs in your repositories, and your strategy.
- **Your tracker is up to you.** Your agent works out which one you use and asks before it reads any of it. Any other context you give it is your choice too. What it reads there goes to the same model.
- **Nothing is sent to Grove, the company,** to track what you do with the assessment. If you click a link in the report to grovehq.com, the address says you came from an assessment, and nothing about you or your team.
- **In Claude, the report is a private page** until you share it. To get a file on your computer and nothing online, add `Report: as a file` to the prompt.

## Go further

- [How the numbers are worked out](docs/method.md): every score, where its levels come from, and what to trust less.
- [Options](docs/options.md): act on a recommendation, change the report, place work by project, plan in Grove, or use your own fonts.
- [benchmarks.json](benchmarks.json): the levels each score is held to, with their sources.

Something wrong or confusing? [Open an issue](https://github.com/grove-hq/ai-sdlc-assessment/issues). Issues are public, so leave out anything private from your report.

Apache-2.0. Made by [Grove](https://grovehq.com).
