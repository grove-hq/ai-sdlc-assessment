# Options

- [Act on a recommendation](#act-on-a-recommendation)
- [Change something in the report](#change-something-in-the-report)
- [Choose what your agent reads](#choose-what-your-agent-reads)
- [Place work by project](#place-work-by-project)
- [Plan in Grove](#plan-in-grove)
- [Get the report as a file](#get-the-report-as-a-file)
- [Use your own fonts](#use-your-own-fonts)
- [What's in this repository](#whats-in-this-repository)

## Act on a recommendation

1. Open the recommendation and press **Copy prompt**.
2. Paste it to your agent, in the conversation you started from or a new one.
3. The agent takes you through the steps and answers there. It shows you the words before it saves anything.

Once you agree, it saves them where they belong:

- **What you decide** goes into the strategy you named in the prompt.
- **The plan** goes where you said you plan projects, or into a file if your agent isn't connected to it.

Anyone you share the report with can copy its prompts and paste them to their own agent.

## Change something in the report

Buttons in the report copy a prompt that asks your agent for a change. You can change:

- your company's stage
- the split you expect across your bets
- the target for a kind of work
- whether work is placed by its project
- work that sits under the wrong bet, part of the product or kind

The agent talks it through with you, rebuilds the report with its recommendations, and updates it where you already have it. Nothing is downloaded or labelled again, so it takes a few minutes and not a whole run.

## Choose what your agent reads

**Trackers.** Your agent works out which ones your pull requests point to, such as Grove, Linear or Jira, and asks before it opens any. If you say no, it goes by GitHub alone.

**Anything else.** Name a tracker, some notes or a planning document in the prompt, and it reads those without asking.

**Tags already in your pull requests.** Links to Linear, Jira, Shortcut, Asana, ClickUp and Trello, ticket keys, GitHub issues, labels and milestones are read when they are there, as evidence of why the work was done. Nothing depends on them.

To read the team as if a tool's tags were not there, add a line to the prompt:

```text
Ignore tags from: linear
```

It takes `linear`, `jira`, `shortcut`, `asana`, `clickup`, `trello`, `grove`, `issues` and `keys`, separated by commas.

## Place work by project

Add "place work by project" to the prompt. The report then takes each project your pull requests name as a whole, and counts it toward the bet it was for.

It is off unless you ask, because many teams' pull requests name no project. When most of yours do, the agent offers it as it hands over the report.

## Plan in Grove

Write `in Grove` for the strategy, and say yes when the agent asks to read your projects there. It then:

- reads your bets from the workspace
- uses project tags as evidence of what the work was for
- saves the report in a feature's Scratchpad
- can turn a recommendation into new work or a change to the strategy

[guide/grove.md](../guide/grove.md) has all of it. Nothing else in the kit needs Grove.

## Get the report as a file

Add a line to the prompt, and nothing goes online:

```text
Report: as a file
```

An agent that can't publish a page can also show the report on your own computer, at an address no other computer can reach. There the button says **Send to my agent**, and sends the prompt straight to the conversation.

## Use your own fonts

The report uses the fonts on the reader's computer and downloads nothing. To use your own typeface, add a `templates/fonts.css`. It goes inside each page after the page's own styles, so it can embed the font and set `--title` and `--font`.

## What's in this repository

| Folder | What it holds |
|---|---|
| `guide/` | What the agent reads. `run` has the nine steps, and `bets`, `areas`, `labelling`, `plans`, `story` and `grove` each cover one part of them. |
| `scripts/` | What does the counting: `fetch`, `prepare`, `rework`, `reviews`, `practices`, `numbers`, `plans`, `page` and `serve`. Each runs as `node scripts/<name>.mjs --run <folder>`. `bundle` packs the kit into one page, for a sandbox that can't clone it. |
| `templates/` | The report, and the page of pull requests behind it. |
| `docs/` | These pages. |
