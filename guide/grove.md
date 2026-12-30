# Teams that plan in Grove

Read this when the strategy is in Grove, or the founder says you may read their projects there. No other part of the kit needs Grove.

Use the `grove` command or the Grove connector, whichever you have. The commands are below, and the connector has a tool for each. With neither, ask the founder for the bets as `guide/bets.md` says.

## The strategy

`grove file list strategy` lists the workspace's strategy documents. Save the ones that say what the team is betting on, usually `product-strategy.md` and `product-vision.md`, as `strategy.md`, one after the other and word for word. `grove file read strategy/product-strategy.md` prints one. If none of them names a bet, ask the founder.

## Project tags

A pull request planned in Grove carries its project's id, such as `P-042`, so `tickets.txt` lists the projects worth looking up. `grove project show P-042` prints a project's name and feature. In `tracker.tsv` the name is the title and the feature is the epic.

For Plan quality, `plans.mjs` lists the projects to read. Save each as `tracker-plans/P-042.md`: the description from `grove project show P-042`, then what `grove project view P-042` prints. Of its threads, keep only those raised before the build began (`grove thread show <id>` gives the day). When the log's first change to the plan comes after the build began, with nothing about the plan before it, put `Written: ` and that entry's time on the first line instead. Save the feature it belongs to as `tracker-plans/P-042.above.md`: the description from `grove feature show <slug>`, then the Opportunity and Solution from `grove feature view <slug>`, what its Scope says is left out, and the purpose in `about.md` when there is one. `grove log list P-042` shows whether the plan changed after the build began: if it did, put `Edited: YYYY-MM-DD` on the first line.

For `plans.tsv`, the day is when the project was created, and the questions are the threads people opened on its plan after its first commit. Leave out threads an agent raised by itself, such as Grove's own plan checks, because they say nothing about how clear the plan was to the person building it.

The last two columns come from the project log, which has kept plan changes since late November 2026. Fill them for every project in `grove project list --all`, not only the ones in `tickets.txt`. `grove log list P-042` prints one project's log.

- **The day it was ready** is on the line "moved the plan from Drafting to Ready". Use the last such line, unless the build had already begun by then: then use the first. A project whose plan is Ready now, or was when its build began, and has no such line was ready before the log started, so write the first day the log shows any plan change, or the day the project was created if that is later. Leave it blank for a plan that is still a draft.
- **The day it stopped waiting** is the first line after that which says the plan moved back to Drafting, the delivery moved to Building, or the project moved to Paused or Done. Go by the order of the lines, since a plan is often drafted and marked ready on the same day. Ignore a pause that was lifted before the build began. If the list says one of those is true now and no line gives the day, and no pull request names the project, leave both days blank.

Go by the plan's state, not the project's. Writing a plan moves its project to In progress, so most plans that are ready and waiting are in projects that say In progress.

`--ignore grove` hides every Grove tag, to read the team as one that does not plan in Grove.

## The report in Grove

Build it with `page.mjs --short`, and save it in the Scratchpad of a feature called "AI SDLC assessment" (or "Software factory audit", its name until December 2026, when that feature is already there), as two visuals titled "AI SDLC assessment" and "Pull requests behind the report":

`grove artifact create "AI SDLC assessment" --kind visual --name "AI SDLC assessment" --from-file <folder>/report.html`

Create the feature with `grove feature create` when it isn't there yet. For a later report, put its month in both titles. Offer this once the founder has the report in front of them, and do it when they say yes.

## Putting a card into Grove

Set `"tool": "Grove"` in `story.json`. Put a card into Grove when the founder presses its button or asks for it, and show them the exact words before you write anything there.

- **Its `Decide` step becomes a change to the strategy**, when it says the strategy should change. Write what they decided into the section it changes, show it beside what is there now, and save it with `grove file write strategy/product-strategy.md --section "<heading>" --from-file <file>`.
- **Its `Plan` or `Build` step becomes new work.** The report can't tell how big that is, so look at what is there with `grove feature list` and `grove project list`, then say which it is and why: part of something already planned, one new project, or a new feature with several projects in it. Set it up once they agree. A new feature is `grove feature create "<name>" --description "<the problem>"`. A project is `grove project create --feature <slug> --short-name "<name>" --long-name "<what it delivers>"`. Then add the card to it with `grove artifact create P-042 --kind document --name "Why this work" --from-file <file>`: the finding, the reasoning, the steps, what done looks like, and links to the pull requests behind it.

## In Grove's own agent

Paste this into Grove's agent, in a workspace that has the repository connected:

```text
Run an AI SDLC assessment on my team: how much we ship toward our strategy, how much more we could ship with the team we have, and what to change first. Use the last 90 days.

Repositories: OWNER/NAME
Strategy: in Grove

Clone https://github.com/grove-hq/ai-sdlc-assessment into /root/ai-sdlc-assessment/kit and follow its guide/run.md, with /root/ai-sdlc-assessment as the run folder. Change nothing in my repositories.
```

If that is where you are running:

- The strategy documents are the files under `strategy/`.
- A labeller is an explore lookup, which can't write files.
- A command that can run past a minute goes in the background (`nohup … > its.log 2>&1 &`). Its log's last line says when it has finished.
- In place of step 9's pages, save the report as "The report in Grove" says, and link both visuals. Asking for the report was the yes for this.
