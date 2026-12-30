# Options

## Place work by project

Add "place work by project" and the report counts each project your pull requests name as a whole, toward the bet the project was for. It is off unless you ask, because many teams' pull requests name no project. When most of yours do, the agent offers it as it hands over the report.

## Tickets and tags

Your agent works out which trackers your pull requests point to, such as Grove, Linear or Jira, and asks before it opens any. If you say no, it goes by GitHub alone. You can also name one in the prompt, or point it to notes or a planning document, and it won't ask about those.

Links to Linear, Jira, Shortcut, Asana, ClickUp and Trello, ticket keys, GitHub issues, labels and milestones are read from the pull requests when they are there, as evidence of why the work was done. Nothing depends on them.

To read the team as if a tool's tags were not there, add a line such as `Ignore tags from: linear` to the prompt. It takes `linear`, `jira`, `shortcut`, `asana`, `clickup`, `trello`, `grove`, `issues` and `keys`, separated by commas.

## Changing something in the report

Buttons in the report copy a prompt that asks your agent for a change: the company's stage, your ideal split, the target for a kind of work, whether work is placed by its project, and work that sits under the wrong bet, part of the product or kind. The agent talks it through with you, rebuilds the report with its recommendations, and updates it where you already have it. Nothing is downloaded or labelled again, so it takes a few minutes and not a whole run.

## Acting on a recommendation

Each recommendation is a card: a finding, and the steps for acting on it. Open one, press **Copy prompt** and paste it to your agent, in the conversation you started from or a new one. The agent takes you through its steps, and answers there. It shows you the words first, and once you agree it saves them where they belong:

- **What you decide** goes into the strategy you named in the prompt.
- **The plan** goes where you said you plan projects, or into a file if your agent isn't connected to it.

Anyone you share the report with can copy its prompts too, and paste them to their own agent. When the agent can't publish a page, it runs the report on your own computer, at an address no other computer can reach. There the button says **Send to my agent**, and sends the prompt straight to the conversation.

## If you plan in Grove

Write `in Grove` for the strategy, and say yes when the agent asks to read your projects there. It then reads your bets from the workspace, uses project tags as evidence, saves the report in a feature's Scratchpad, and can turn a recommendation into new work or a change to the strategy. [guide/grove.md](../guide/grove.md) has all of it, and nothing else in the kit needs Grove.

## Files

- `guide/`: what the agent reads. `run` is the nine steps, and `bets`, `areas`, `labelling`, `plans`, `story` and `grove` each cover one part of them.
- `scripts/`: `fetch`, `prepare`, `rework`, `reviews`, `practices`, `numbers`, `plans`, `page`, `serve`, each run as `node scripts/<name>.mjs --run <folder>`. `bundle` packs the kit into one page for a sandbox that can't clone it.
- `templates/`: the report, and the page of pull requests behind it. Both use the fonts on the reader's computer and fetch nothing. To use your own typeface, add a `templates/fonts.css`: it goes inside each page after the page's own styles, so it can embed the font and set `--title` and `--font`.
