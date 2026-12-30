# How the numbers are worked out

The rules behind the [report](../README.md): what each score reads, how pull requests are sorted, how time is counted, and where every level comes from.

## What your team could ship

The top of the report says how much value the same team could ship, as "up to" a multiple of today's. It is an upper bound, not a forecast. [scripts/value.mjs](../scripts/value.mjs) works it out.

**What counts now** is pull requests with new work on your bets that needed no fix within three weeks. When a bet got more time than you planned, only the planned part of its work counts, so extra work on one bet can't make up for another that was starved.

**What is possible** multiplies that by what each step could add:

| Step | What it assumes | Most it can add |
|---|---|---|
| Strategy: your bets | Your team's time follows the split you said you expect | Half as much again |
| Strategy: new work | New work gets at least 60% of builder time | Half as much again |
| Delivery | Each builder merges up to 40 a week by running more at once, and 95% of new work needs no fix | Twice as much |

- **The headline gives both totals.** Strategy changes what your pull requests are about, so the total stays the same. Only each builder merging more raises it, and it is assumed to raise every kind of work by as much.
- **Every bet you named counts the same,** including work that has to be done, such as a security audit. The box names the one furthest short of the time you planned.
- **Work agents wrote alone counts today and is never multiplied,** because it took none of your builders' time.
- **Delivery can double at most,** which [one company of 802 developers](https://arxiv.org/abs/2607.01904) needed about ten months to nearly do. The limits on your bets and new work are this report's own. Together they put the highest multiple anyone can see at about 4.5×, give or take the rounding. 40 a week is the highest figure we found a team publish (Pulley, December 2026).
- **It assumes other work can wait and reviews keep up.** That clearer plans let builders run more at once is this report's reasoning, not something it measured.
- **With under three pull requests a week of new work on your bets,** there is no figure, because one or two more or fewer would change it too much. Your agent tells you when that happens, and the rest of the report is the same.
- **With fewer than three steady builders**, running more at once is left out, because the gain would give away one person's pace. The figure is then lower than it could be.
- **Figures under 10 keep a decimal,** and the multiple is worked out from the two figures printed beside it, so they always agree.
- **With no bets,** it counts all new work that needed no fix, and says new work and not value, because nobody has said which work matters most. Your bets add nothing until you name them. When you named bets and not how much time each should get, it counts the new work on them, and moving time between them adds nothing.
- **It is left out** when fewer than three pull requests a week count, or when it finds nothing to gain and could not see every step. The headline is then the share of time on your bets or on new work. The same goes for a single month.

## The stages and their scores

Each stage is scored Poor, Fair, Room to grow or Exceptional. There is no total. "Start here" marks the action that would change the most: High impact before Medium. When two are level, the one with the lowest score comes first. Scores depend on your company's stage where the source gives a figure by company size.

Three small bars on each card show the measure in each 30 days, the latest one dark. A card says "Slipping" or "Improving" when the last 30 days are at least a quarter worse or better than the first. PRs worked compares weeks instead: the middle one of the last four with the middle one before them, so a busy fortnight doesn't set the bar. It leaves out the last week, or two where work takes longer to merge, because what was done then may still be open. Where too much takes over two weeks to merge, it gets no word. A share also has to move by a few points: 20 for plan quality, 3 for test quality and 2 for rework. The score itself stays the one for all 90 days. New work and ready plans have a range to be in, so they show the bars and no word.

| Stage | What it reads | Exceptional | Room to grow | Fair | Where the levels come from |
|---|---|---|---|---|---|
| New work | Builder time spent on new work | None | 60 to 90%, called On target | 42 to 59%, or over 90% | LinearB, and this report's own |
| Plan quality | New work that started from a clear plan | 90% or more | 75% | 50% | This report's own |
| Plans ready to build, only where the tracker keeps the day a plan was ready | Weeks of planned work ready to start | None | 0.5 to 2 weeks, called On target | 0.2 to 0.4 weeks, or over 2 | This report's own |
| Pull requests in a day | Pull requests each builder works on in a day | 7 or more | 4 | 2 | This report's own |
| Build speed | First commit to ready for review | Under 1 hour | 4 hours | 23 hours | LinearB |
| Test quality | New work that needed a fix within 3 weeks | 5% or less | 10% | 20% | This report's own |
| Review speed | The slowest of a person's first review, approval and merging | 2 working hours for a first review | 4 | 8 | Targets from GitKraken and Google |
| Output | Everything merged in a week, for each builder | 20 or more | 2.4 | 1.5 | GitLab, DX |
| Rework, a row under Output | Code written that replaced or fixed code under 3 weeks old | Under 3% | 5% | 7% | LinearB |

Anything past Fair is Poor. The hours are for a company of up to 200 people, and [benchmarks.json](../benchmarks.json) has the others.

**New work** is the share of builder time spent on new work. It sits under Strategy beside your bets, because both say where the time went. With no bets named, it is the score of that first section. It has a range to be in, 60 to 90%, because more isn't better: LinearB sees teams struggle below that and build up maintenance problems above it. It can't tell a team with nothing planned from one that chose to fix things first.

Inside it, new work is shown in two parts: what customers can use, and what's foundational, such as a design, a data model or an access check. Neither is scored, because no source gives a good split, and a new product or a security push needs more groundwork.

**Plans ready to build** is how many weeks of planned work were ready to start, on average: the plans marked ready and not started, divided by the builds the team starts in a week. It is a measure only where your tracker keeps the day each plan was ready, for at least half of what was built since and at least three full weeks. Without that record it isn't shown and nothing is marked down. It has a range to be in, half a week to 2 weeks. Under a day of plans is Poor, and so is over 4 weeks, because a plan that old describes a product that has moved on. The lines are this report's own. The nearest published guide we found for teams that build with agents is [Atomic Object's](https://atomicobject.com/agentic-engineering/definition), which keeps plans at least one iteration ahead and runs two iterations a week. Older advice to keep two or three sprints ready assumes people write the code, so it isn't used.

**Plan quality** needs only GitHub. A script finds what was written before each project of new work was built (a project is all the pull requests that share one plan, ticket, issue or branch): a GitHub issue, a spec file in the repository, or the ticket it names when you let your agent read your tracker. Your agent then asks five questions of each: who it's for and why, a result you can check, what’s out of scope, what happens in the edge cases, and whether every decision is settled. Plans are found by a ticket's key or by a link, in Linear, Jira, Shortcut, ClickUp, Asana, Trello, Notion, Confluence, Google Docs or GitHub. Your agent then goes up from each to the epic, project or goal above it, because that is often where it says who the work is for and why, and opens the spec it links to. A plan nobody could open is left out, not counted as missing. When a plan is found for under half the projects, your agent asks where you keep them. Under one in ten, the score never leads the report. Each yes has to be words copied from the text, and a clear plan answers at least four. Four of the questions follow published advice by GitHub, Basecamp and INVEST. The fifth, whether every decision is settled, is this report's own.

- **Work with no plan counts as not clear.** That includes work described only on its finished pull request, because that was written after the build.
- **A decision record** (an ADR) adds to a plan when it was written before the build and the work changes it or names its number. It can answer what's out of scope, the edge cases and the decisions. It can't say who the work is for or what they get, so a project with only a record has no plan. Records for platform work and upkeep aren't read, because only new work is held to a plan.
- **A ticket nobody can open** is stood in for by the pull request's description, which then has to answer all five.
- **New work under 100 changed lines** is left out. It needs no written plan.
- **With over 60 projects of new work**, your agent reads 60 spread over the whole time, and the page says how far off that could be.

If you let your agent read your tracker, the page also shows how many questions people raised on each project while it was being built, and how long each had for planning. Neither changes the score. What your plans say stays in the run folder: the page holds only counts.

**Test quality** counts new work where a later fix changed at least five of its lines within three weeks. Your agent reads each of those fixes and leaves out the ones that repaired nothing. It sees the lines each one replaced, and goes by one written rule. In tests on four public projects, separate readers agreed on about 9 in 10 fixes. A team close to a level can still land on either side of it. It can't see how you tested, only what came back.

**Review speed** depends on who reviews. The page always shows the whole way from first commit to merged, split into its steps, and works out which of these the team is:

- **AI and people, or people only.** The score is the step for a person that is furthest behind its target, in working hours, 9 to 5 on weekdays, since nobody is expected to review at night. The levels are recommended targets, because we found no source that measures many companies in working hours. An AI reviewer's own time is shown and not scored. Nor is the time the author spends answering it: the wait for a person starts at the author's last change after AI's first review and before a person was asked. With no AI review, it starts when the pull request is ready. In the same way, the wait to merge starts at the last change after approval.
- **AI only.** The score is the time from ready to merged, held to LinearB's levels for a first review and counting every hour. AI's own answer isn't scored, because it comes in minutes and says nothing about when the work moves on. No person checks the work, so the page says to read it beside Test quality.
- **No review.** There is nothing to score. The page still shows how long work takes to merge.

A team that is none of these, such as one where people review a third of the work, gets no score, and the page shows who reviews what.

When a figure is within 5% of a line, the page says it is on the line, since a small change would move the label.

All other hours include nights and weekends. That covers Build speed and the picture of where the time goes, because the work waits through them too. The card about slow builds also gives the figure in working hours, which isn't scored, since the benchmark it would be held to counts nights. Each time is what 3 in 4 pull requests came in under, not an average. Working hours go by the clock most of the team's commits were made on, so evening work and other time zones aren't seen.

In the report, Behind it says how each figure is worked out: the sum, then what goes into it and what is left out.

## How the work is sorted

Every pull request is sorted three ways.

**Where it landed**: a part of the product, and a piece inside it. The agent proposes these from the pull requests and you correct them.

**Why it was done**: a bet, or none. A piece counts toward a bet when the strategy names it, when a must-do such as a security audit needs it, or when the bet couldn't work without it. The agent places every piece, says why, and shows you the list to correct. The report says how much of the time rests on that judgement. Time on no bet is shown by the kind of work it was.

**What kind of work it was**:

| Kind | What counts |
|---|---|
| New work | Builds or changes what the product does for the people who use it, including a feature's design document, the parts of it they cannot see yet, and work that makes the product more reliable or more secure for them. |
| Platform investment | Work the team chose to do so that its own later work is faster or goes wrong less often, with the product doing the same as before. |
| Keeping the lights on | Work the team had to do to keep what is already shipped working. Shown in two parts: fixing defects, and updates and routine upkeep. |
| Rework | A fix that mostly rewrites lines the team merged in the 21 days before, whoever wrote them. Counted from the code, and kept out of keeping the lights on. |

A big move or rebuild is settled as a whole. Changing payments provider can take 30 pull requests, and read one at a time, each step can pass for new work, upkeep or an investment. So the agent decides once how the whole job counts, shows you with the parts of the product, and every step follows. Only fixes to what is already live count apart. In a test on one repository with two such jobs, new work came out between 42% and 68% over five sortings without this step, and between 49% and 53% over five sortings with it.

Chosen against forced is the line most of the field draws: "keeping the lights on" against productivity or technical investment in the engineering-analytics tools, reactive against proactive in DORA's reports and in ISO 14764. Rework is measured from code by those tools too, over windows of 14 to 30 days, each with its own rule. Ours is in [scripts/numbers.mjs](../scripts/numbers.mjs) and printed on the report.

The four kinds are shares of builder time and add up to 100%. Rework also has a row of its own under Output, scored in code: of all the code the team wrote, the share that replaced or fixed code merged in the 21 days before. The row shows it for each part of the product and each bet.

Not every change to recent code is rework, so two kinds are left out. Clean-up is platform investment that tidies recent code. Work that builds on recent code is new work that adds at least twice what it removes, which is the next step of the same build. The report shows all four parts side by side, so nothing is hidden. Tested against a hand reading of the biggest rewrites in one repository, about two thirds of what the figure counts was a changed decision, wrong code or a missed case, against a third when every change to recent code counted.

The levels are from LinearB's benchmark, which counts every change to recent code, clean-up included, so they are a little generous here. Which pull requests are clean-up or fixes rests on the labels, so two runs can differ by about a point. The figure needs no tracker. With one, the report names which project replaced which. Without one, it names the pull requests.

## How time is counted

Time is read from the commits under each person's name. Each clock hour in which a person committed counts as an eighth of a builder-day, up to one day, and the day is shared across the pull requests they committed to in it, by commits. So a day with one small commit counts as an eighth of a day, and a day of commits from morning to evening counts as one.

The hours say how full a day was, not how long anyone worked. A person working with agents spends most of their time reading, deciding and reviewing, which leave no commit. What they did between commits is not seen, so this is an estimate to read as shares, not a timesheet. The report says so too. Someone who works all day and commits once counts as an eighth of that day, so a team that squashes its work into one commit before pushing will read low.

The report is about the team. It counts the people who built and never names one. People are weighted by the builder-days they put in: full time is set by the more active half of the team, leaving out anyone with under a tenth of the busiest person's days, so someone who builds for part of their week, or for an hour here and there, counts for that part without anyone having to say so.

Work counts in the period its pull request merged. A pull request that merged inside the 90 days counts whole, even when some of it was built earlier.

A person working with an agent counts as the person's days. A pull request an agent wrote with no person committing takes none of anyone's builder time: merging it is a moment's work. It still counts as merged, even when an agent or a bot merged it. Roll-up pull requests are left out, as are bots that update versions, including a company's own that make one small change over and over, and so are commits that were already on the main branch when the pull request merged.

The same rule holds for every team, however much its agents do alone:

- **What merged counts everything.** Output, Pull requests in a day and the pace the headline starts from include the work agents wrote alone. The charts mark that part, and the page says what it was for, because a lot of agents' upkeep is not the same as a lot of new work. The headline still counts only new work on your bets.
- **Builder time counts people only.** Each bet is scored on its share of builder time, with its share of merged pull requests beside it. A bet can look short of time because agents ship its work, so when they wrote a quarter or more of it, its card says so.

Agents are recognised by the names on commits. Many tools leave none, and one that commits under a person's name looks like that person. So your agent asks once whether anything else opens pull requests by itself, and moves what you name. When half or more of the pull requests name no agent, the page says it can't tell how many had one's help.

**Reviewing is not added to builder time.** Someone who reviews has usually committed in the same hour, and that hour already counts. On two repositories, 59% and 71% of the reviews with written feedback fell in such an hour. Counting the rest at five minutes each would have added 1% to 2% to builder time. GitHub shows when a review was posted and not how long it took, or whether an agent wrote it, so the report leaves it out.

A change over time is shown only when it keeps its direction after the team's weeks are resampled. Three batches of pull requests are labelled twice, and the report prints how often the two labellers agreed on the kind of work and the part of the product. That checks the labelling inside one report. It does not check how the parts of the product were drawn or which bet each was sorted under, and two fresh runs on the same pull requests draw those differently. So a later report starts from the last one's parts, and a change in a bet can lead the report only when it also shows in the time the strategy, you or a project put there. In the section on where the rework is, a part with under 3% of builder time gets no flag.

Merges per builder are held against published figures. Room to grow starts at [DX's median](https://getdx.com/uploads/ai-assisted-engineering-q1-impact-report.pdf) for developers who use AI every day (2.4 a week), and Fair at its median for those who use none (1.5). Exceptional, 20 a week, is what [GitLab](https://handbook.gitlab.com/handbook/engineering/devops/measuring-productivity/) sets for its modular services. The highest rates teams have published are there to show how far others have got: 40 or more at [Pulley](https://www.lesswrong.com/posts/Lrrnm3iujc6hgRXsC/touring-pulley-s-software-factory), about 30 at Coinbase's [Base](https://unchainedcrypto.com/bases-weekly-pull-requests-per-engineer-are-up-tenfold-this-year-jesse-pollak-says/), and Grove's own 27.6, measured with this kit over 90 days to 27 December 2026. Grove's counts what agents wrote alone, about 1 in 20. The others don't say whether theirs do. With fewer than three people who each built a third or more of full time, the page gives no figure per builder, because it would be one or two people's own.

Each kind of work has a target, the same at every company stage. The targets are ranges around the average split [LinearB reported](https://linearb.io/blog/engineering-benchmarks-2025-devex-developer-productivity) across about 3,000 companies, and the width of each range is this report's own. No source we found shows the split changing with size. A share up to 5 points past its target, or 30% of the target when that is more, reads "Just off". Past that it reads "Too low" or "Too high". You can set your own targets. [benchmarks.json](../benchmarks.json) holds every figure and its source, and is the one place to update them.

## Your ideal split

When you gave one, the Strategy section shows what you expected beside each bet's share and says whether it is on target, close, too low or too high. "On target" is within 3 points of your number, or 15% of it when that is more. "Just off" is within 5 points, or 30%. Past that it reads "Too low" or "Too high", and a recommendation says what to do. Strategy as a whole reads "Off target" when any bet does.

## Recommendations

They are one list, and the one to start with is first. The rest follow by impact, the biggest first, and each says whether it is one for Product or for Engineering. Each section of the page shows its own as well, beside the number it is about. Every stage that is Poor or Fair has at least one action, and so does a part of the product over the rework target. The first three are shown, with a button for the rest. Each links back to the numbers it rests on.

The headline and the actions have to agree. When most of what the headline adds is each builder getting more merged, and every stage of delivery is on target, an action says so and has your agent find what holds the next one up. It is sized by its share of what the headline adds. A bet short of its split is sized by the gap that is left in the last 30 days, or over the whole window if that is smaller, even when it is already closing.

Most of them name a problem and not its cause, because the numbers show what happened and seldom why. Open one and it says what the report saw, then up to four things that could be behind it and how to spot each. One of those is often that the team works this way on purpose, and then there is nothing to change. Four say what to do straight away, because there the numbers do show it: you gave no split, you named no bets, every step of a bet has shipped, or one missing answer keeps many plans from being clear. Where your own numbers point to one of them, the report puts it first and marks it "Look here first", with the figures behind it. That is a place to look first, not a verdict. Where the numbers don't point anywhere, nothing is marked. A cause marked "Already improving" says the problem is easing by itself, and it is worth checking next month before doing more. A part that has settled, or work outside the strategy that has stopped, gets an action that asks only for that check. There is one prompt for everybody, with one button, and it uses Grove only where you plan there. Where Grove the product can help, the page says how. The button copies a prompt for your agent: what the report found, the causes to check, what to report back, and to propose a change only if one of them is confirmed. It changes nothing until you say yes. Where the report runs on your own computer, the button sends the prompt to the agent instead.

The rules for marking a cause are in `scripts/causes.mjs`, one for each cause the numbers can test. Each needs a minimum number of pull requests, and where the team has a usual level, the part has to stand out from it. For example, a part gets a card for having more fixes than usual only when luck alone would give it that many less than 1 time in 100. Its bugs are marked as being in new code when at least 60% of its fixes rewrote code merged in the month before, and that is at least 1.5 times the team's own rate. Some causes can never be marked, because pull requests don't show them: who leads a piece of work, what customers asked for, whether the strategy is out of date, and whether another company's product is behind the fixes.

The advice is the kit's, not the agent's. `advice.json` holds the title, causes and prompts for each kind of finding, so two teams with the same problem get the same recommendation. The page fills in the figures, and the agent says what your data showed. It can swap in one cause of its own. The report won't build if it rewrites anything else, or if two recommendations give the same advice.

Some actions are about how a team works around its coding agents, not about a score: whether AI reviews every pull request and goes first, whether a person approves the riskiest code, whether each change gets a running copy, and whether checks fail the build and stay on. Each has its own figure and goal, and shows only where the practice is missing. The goals, and the level at which each action shows, are this report's own: no source we found sets them. These actions carry no impact label, because nothing here measures what they would save, and they are never the one to start with. `scripts/habits.mjs` holds the rules, and they read low where GitHub can't see something: an AI review run on somebody's own machine, or a running copy that left no deployment, check or link on the pull request.

The steps follow how Grove fixed the same problems in its own team. Where one of its [blog posts](https://grovehq.com/blog) shows it, the action links to that part of the post. Actions about dividing time between bets have no post behind them yet, and say nothing about Grove.
