# How the numbers are worked out

This page is for checking the [report](../README.md): what each score reads, where its levels come from, and what to trust less.

**The short version**

- Scripts do the counting, from GitHub's record of your merged pull requests.
- Your agent does the judging: which part of the product each pull request belongs to, which bet it serves and what kind of work it was. You check the list of parts and bets.
- Time is an estimate from commits, shown as shares.
- Every figure is about the team. Nobody is named.

**On this page**

- [What your team could ship](#what-your-team-could-ship)
- [How the scores work](#how-the-scores-work)
- [Each score in detail](#each-score-in-detail)
- [How the work is sorted](#how-the-work-is-sorted)
- [How time is counted](#how-time-is-counted)
- [How agents' work is counted](#how-agents-work-is-counted)
- [Your targets](#your-targets)
- [Changes over time](#changes-over-time)
- [Recommendations](#recommendations)
- [What to trust less](#what-to-trust-less)

## What your team could ship

The top of the report says how much more value the same team could ship, as "up to" a multiple of today's. It is an upper bound, not a forecast.

**What counts now** is pull requests with new work on your bets that needed no fix within three weeks. When a bet got more time than you planned, only the planned part counts, so extra work on one bet can't make up for another that got too little.

**What is possible** multiplies that by what each step could add:

| Step | What it assumes | Most it can add |
|---|---|---|
| Strategy: your bets | Your team's time follows the split you said you expect | Half as much again |
| Strategy: new work | New work gets at least 60% of builder time | Half as much again |
| Delivery | Each builder merges up to 40 a week by running more at once, and 95% of new work needs no fix | Twice as much |

Together, those limits put the highest multiple anyone can see at about 4.5×.

### Where the limits come from

- **Delivery can double at most.** [One company of 802 developers](https://arxiv.org/abs/2607.01904) needed about ten months to nearly do that.
- **40 a week** is the highest figure we found a team publish (Pulley, December 2026).
- **The limits on your bets and new work** are this report's own.

### What it assumes

- **Other work can wait, and reviews keep up.** When reviews are over their target, the headline says to speed them up.
- **Clearer plans let builders run more at once.** That is this report's reasoning, not something it measured.
- **Every bet you named counts the same,** including work that has to be done, such as a security audit.
- **Only merging more raises the total.** Strategy changes what your pull requests are about, so it leaves the total as it is. Each builder merging more is assumed to raise every kind of work by as much.
- **Work agents wrote alone counts today and is never multiplied,** because it took none of your builders' time.

### When the figure changes or is left out

| When | What you see |
|---|---|
| You named no bets | It counts all new work that needed no fix, and says "new work" and not "value", because nobody has said which work matters most |
| You named bets, but not how much time each should get | It counts the new work on them, and moving time between them adds nothing |
| Fewer than three people each built a third or more of full time | Running more at once is left out, because the gain would give away one person's pace. The figure can be lower than it should be |
| Under three pull requests a week count | No figure, because one or two more or fewer would change it too much |
| Nothing to gain | It says you already ship all this report can see. When a step couldn't be seen, there is no figure |
| No time went on any of your bets | No figure |
| You look at a single month | No figure |

With no figure for the whole 90 days, your agent tells you why, and the headline is the share of time on your bets, or on new work.

Figures under 10 keep a decimal. The multiple is worked out from the two figures printed beside it, so they always agree. The sums are in [scripts/value.mjs](../scripts/value.mjs).

## How the scores work

Each stage is scored **Poor, Fair, Room to grow or Exceptional**. Anything past Fair is Poor. New work and Plans ready to build have a range to be in instead, where the best score is **On target**, because more isn't always better. There is no total score.

| Stage | What it reads | Exceptional | Room to grow | Fair | Where the levels come from |
|---|---|---|---|---|---|
| New work | Share of builder time on new work | None | On target: 60 to 90% | 42 to 59%, or over 90% | LinearB, and this report's own |
| Plan quality | New work that started from a clear plan | 90% or more | 75% | 50% | This report's own |
| Plans ready to build | Weeks of planned work ready to start | None | On target: 0.5 to 2 weeks | 0.2 to 0.4 weeks, or over 2 | This report's own |
| Pull requests in a day | Pull requests each builder works on in a day | 7 or more | 4 | 2 | This report's own |
| Build speed | First commit to ready for review | Under 1 hour | 4 hours | 23 hours | LinearB |
| Test quality | New work that needed a fix within 3 weeks | 5% or less | 10% | 20% | This report's own |
| Review speed | Working hours from ready to merged, whoever reviews | Up to 7 | 14 | 27 | This report's own, added up from GitKraken's targets |
| Output | Everything merged in a week, for each builder | 20 or more | 2.4 | 1.5 | GitLab, DX |
| Rework, a row under Output | Code written that replaced or fixed code under 3 weeks old | Up to 2% | 5% | 7% | LinearB |

- **Company size.** Scores depend on your company's stage where the source gives a figure by size. The levels above are for an early startup. [benchmarks.json](../benchmarks.json) has the others.
- **Times are what 3 in 4 pull requests came in under,** not an average.
- **Close calls.** When a figure is within 5% of a line, the page says it is on the line, since a small change would move the label.
- **Start here** marks the action that could add the most to the headline, not the lowest score. When nothing is High or Medium, or the report has no headline, it marks the lowest score.
- **Finish before you start.** While reviews are over their target, speeding them up comes before more work at once. If they are Poor, or Fair and at least a quarter slower in the last period than the first, the report calls out the queue. If they are already back on target at half the wait or less, nothing is held back. More work also waits while Test quality is Poor. This order is this report's own reasoning. The closest study, of [802 developers at one company](https://arxiv.org/abs/2607.01904), found the cost of using more AI fell on code review.
- **Behind it,** in the report, says how each figure is worked out and what is left out.

### The picture at the top

- **The stream narrows where work is held up.** Plans ready to build, Pull requests in a day, Build speed and Review speed can narrow it. The further one is from its target, the narrower the stream gets there. It never widens again, because later stages only get what came through.
- **A colored box is a stage that narrows the stream:** pink for Poor, orange for Start here, yellow for the rest. A plain box isn't what holds work up, even when its score is low. Start here is always orange, even on a box that isn't narrow.
- **A colored bet on the left is one whose time is off what you expected:** pink when it got too much or too little, yellow when it is just off. Work that isn't on a bet is never colored, because the Strategy score doesn't count it.
- **When every stage is on target and each builder could still merge more,** the stream narrows at Pull requests in a day. That is where the headline says the rest comes from: running more at once. The most one builder can merge here is 40 a week, well above the targets, so a team can meet every target and still have room.
- **New work, Plan quality and Test quality never narrow it.** They are about what the work is and how good it is, not how much gets through. Too many ready plans don't narrow it either.
- **Solid blocks are what each builder merges now,** with the work that isn't on a bet at the bottom, as in the stream. **Outlined blocks are what each could add,** from the same figure as the headline. A report with no headline, or nothing to add, shows none.
- **The blocks are as tall as the end of the stream.** The end stands against the start as what each builder merges now stands against what they could. How much each stage narrows it on the way follows how far that stage is from its target, so a single step isn't a measure of output lost there.

## Each score in detail

### New work

The share of builder time spent on new work. It sits under Strategy beside your bets, because both say where the time went.

The range is 60 to 90%. LinearB sees teams struggle below that, and build up maintenance problems above it. The score can't tell a team with nothing planned from one that chose to fix things first.

New work is shown in two parts: what customers can use, and what's foundational, such as a design, a data model or an access check. Neither part is scored, because no source gives a good split, and a new product or a security push needs more groundwork.

### Plan quality

The share of new work that started from a clear plan. It works with GitHub alone.

1. **A script finds what was written before each project was built.** That can be a GitHub issue, a spec file in the repository or, when you let your agent read your tracker, the ticket it names. A project is all the pull requests that share one plan, ticket, issue or branch.
2. **Your agent reads it, and what sits above it.** It goes up to the epic, project or goal, because that is often where it says who the work is for and why. It also opens the spec the ticket links to.
3. **It asks up to six questions.** A clear plan misses at most one of those that apply to it, and each yes has to be words copied from the text:
   - Who is it for, and why?
   - Is there a result you can check?
   - What's out of scope?
   - What happens in the edge cases?
   - Is every decision settled?
   - Is there a design, where a screen needs one?

All but one follow published advice by GitHub, Basecamp and INVEST. Whether every decision is settled is this report's own.

<details>
<summary>What counts as a plan, and what doesn't</summary>

- **Where plans are found:** by a ticket's key or a link, in Linear, Jira, Shortcut, ClickUp, Asana, Trello, Notion, Confluence, Google Docs or GitHub.
- **It has to come first.** A ticket, issue, spec file or early pull request description counts when it was first written before the first commit. A description written once the code was done doesn't.
- **Work with no plan counts as not clear.**
- **A design is asked for only where it's needed:** when the work adds or changes something people see, and the words could be built in more than one way. Work with no screen loses nothing.
- **Any design counts, from any tool.** That includes Figma, Claude Design, v0, a sketch, a marked-up screenshot or an image attached to the ticket. A link is enough. Your agent doesn't open it, so you don't need to connect the design tool, and the report doesn't say how good the design is.
- **What's out of scope isn't asked of a small, exact change** that nobody would take further.
- **An open question counts as settled** when the plan says to build without the answer.
- **Which version is read.** GitHub issues and spec files are read as they stood before the first commit. A plan in another tracker is read as it is now, because most don't give out old versions, and your agent leaves out changes it can see were made later.
- **A plan nobody could open is left out,** not counted as missing. If that would leave fewer than 15 projects to read, the pull request's description stands in for the plan, and it can't miss any question. It isn't asked for a design, because its pictures show the finished work.
- **New work under 100 changed lines is left out.** It needs no written plan.
- **A decision record (an ADR) adds to a plan** when it was written before the build and the work changes it or names its number. It can answer what's out of scope, the edge cases, the decisions and the design. It can't say who the work is for, so a project with only a record has no plan. Records for platform work and upkeep aren't read, because only new work is held to a plan.
- **With over 60 projects of new work,** your agent reads 60 spread over the whole time, and the page says how far off that could be.
- **When few plans are found:** under half the projects, your agent asks where you keep them. Under one in ten, the score never leads the report.

</details>

If your agent can read your tracker, the page also shows how many questions people raised on each project while it was being built, and how long each had for planning. Neither changes the score. What your plans say stays in the run folder: the page holds only counts.

### Plans ready to build

How many weeks of planned work were ready to start, on average: the plans marked ready and not started, divided by the builds the team starts in a week.

- **The range is half a week to 2 weeks.** Under 0.2 weeks, about one working day, is Poor. So is over 4 weeks, because a plan that old describes a product that has moved on.
- **It needs a record from your tracker** of the day each plan was ready, for at least half of what was built since, and at least three full weeks. Without that, it isn't shown and nothing is marked down.
- **The lines are this report's own.** The nearest published guide we found for teams that build with agents is [Atomic Object's](https://atomicobject.com/agentic-engineering/definition). It keeps plans at least one iteration ahead, and runs two iterations a week. Older advice to keep two or three sprints ready assumes people write the code, so it isn't used.

### Pull requests in a day

How many pull requests each builder worked on in a day they committed, on average. Days off don't lower it.

- **A pull request counts on every day a builder or an agent committed to it,** so a long one counts more than once.
- **It can't say how many were being built at once.** Small ones done one after another count the same.
- **The levels are this report's own.** The nearest source is [a 2026 study](https://arxiv.org/abs/2609.33113) of 14 developers who run agents side by side. Most ran two to four at the same moment, which is not the same as in a day.

### Build speed

The time from first commit to ready for review. It counts every hour, nights and weekends included, because the work waits through them too, and so does the benchmark it is held to. The card about slow builds also gives the figure in working hours, which isn't scored.

Work before the first commit can't be seen, so the real build is longer.

### Test quality

The share of new work where a later fix or revert changed or removed at least five of its lines within three weeks.

Your agent reads each of those fixes, with the lines it replaced, and leaves out the ones that repaired nothing. In tests on four public projects, separate readers agreed on about 9 in 10 fixes, so a team close to a level can land on either side of it. The score can't see how you tested, only what came back.

- **Left out:** new work from the last three weeks, which hasn't had time to come back, and work that changed only documents, settings, pictures or tests.
- **Not seen:** a fix that only adds lines, so the real share is higher.
- **Later reports count new work at your first report's size**, as Output does. Splitting one change into five would otherwise leave one that needed a fix and four that didn't, and the share would fall with nothing better tested.
- **The levels are this report's own.** The nearest source is [DORA's 2025 survey](https://services.google.com/fh/files/misc/2025_state_of_ai_assisted_software_development.pdf), where 27% of people said up to 8% of their releases were unplanned bug fixes.

### Review speed

The working hours from ready to merged, and 3 in 4 pull requests came in under it. The rule is the same for every team and every pull request, whether a person, AI, both or nobody reviewed it. Working hours are 9 to 5 on weekdays, since nobody is expected to review at night.

Two panels under it explain the figure, and neither changes the score:

- **Where that time went:** AI review and fixes, waiting for a person, in review, or waiting to merge. The biggest part decides which action the report suggests.
- **Who reviewed it:** AI and a person, only a person, only AI, or nobody.

The score says nothing about how careful a review was, so a team that merges with little review can score well here. Read it beside Test quality. When code that is hard to get right merges with no approval, the report has a separate action for it.

<details>
<summary>When each part starts, and where the levels come from</summary>

- **The clock starts** when the pull request is opened, or last taken out of draft before its first review. Any later time in draft is taken off.
- **AI review and fixes** run until the author's last change after AI's first review and before a person was asked. With no AI review there is no such part.
- **Waiting for a person** runs from there to the first review by someone other than the author.
- **In review** runs from that review to the first approval, or to the last review when nobody approved.
- **Waiting to merge** starts at the last change after that. When no person reviewed, it is all the time after AI finished.
- **The levels are this report's own,** because we found no published ones for the whole wait in working hours. They add up targets for its steps. [GitKraken](https://www.gitkraken.com/blog/healthy-pr-lifecycle-time-benchmarks-targets-2026) aims for a first review within 4 working hours, ideally 2, approval within a working day of that, and merging within 2 hours, ideally 1. [Google](https://google.github.io/eng-practices/review/reviewer/speed.html) asks for a first answer within a working day. The rest are ours: 4 and 16 hours for approval, 8 for a first review that is only Fair.

| | First review | Approval | Merging | In all |
|---|---|---|---|---|
| Exceptional | 2 | 4 | 1 | 7 |
| Room to grow | 4 | 8 | 2 | 14 |
| Fair | 8 | 16 | 3 | 27 |

- **Working hours go by the clock most of the team's commits were made on,** so evening work and other time zones aren't seen. Public holidays count as working days.

</details>

### Output

Everything merged in a week, for each builder.

| Level | Merged per builder a week | Source |
|---|---|---|
| Fair starts at | 1.5 | [DX's median](https://getdx.com/uploads/ai-assisted-engineering-q1-impact-report.pdf) for developers who use no AI |
| Room to grow starts at | 2.4 | DX's median for developers who use AI every day |
| Exceptional starts at | 20 | What [GitLab](https://handbook.gitlab.com/handbook/engineering/devops/measuring-productivity/) sets for its modular services. It asks 5 to 10 of its main codebase |

DX counts each developer, and this counts full-time builders, so a team with people who build part time reads higher here.

The highest rates teams have published are shown to say how far others have got: 40 or more at [Pulley](https://www.lesswrong.com/posts/Lrrnm3iujc6hgRXsC/touring-pulley-s-software-factory), about 30 at Coinbase's [Base](https://unchainedcrypto.com/bases-weekly-pull-requests-per-engineer-are-up-tenfold-this-year-jesse-pollak-says/), and Grove's own 27.6, measured with this kit over 90 days to 27 December 2026. Grove's counts what agents wrote alone, about 1 in 20. The others don't say whether theirs do.

**Later reports check size.** Splitting the same work into more pull requests would raise this count without anything more being built. So your first report also saves how many lines a pull request of yours changed on average, and every later one counts two ways:

1. What merged.
2. How many pull requests the same lines would have made at your first report's average size.

Output, its score and the pull requests in the headline use the lower of the two. When they are 10% or more apart, the page underlines the count, and says why when you hover over it or tap it: "50 merged, equal to 10 in your first report". The same is under Output when you open it.

- **The first report is always the one compared with**, not the one before, so small steps can't add up unseen. New work on each bet goes by that bet's own average, once it has 10 or more pull requests.
- **One file adds up to 400 lines in 30 days**, however many pull requests touch it, so one huge file can't set the average. In three open-source projects we checked, that keeps 77% or more of the code.
- **Some lines aren't counted:** generated files, translation files, and files that only lost code that month. One pull request that clears out an old app would otherwise outweigh months of building.
- **Bigger pull requests don't raise it.** If yours grew, what merged is the lower count, and it stands.
- **Lines aren't effort.** A small fix can be as much work as a big change, so the page never says the team did less. A small team's average can also move by 15% or more by chance.
- **Other repositories start it again.** An average from one set of repositories says little about another.

With fewer than three people who each built a third or more of full time, the page gives no figure per builder, because it would be one or two people's own. Each month is held to the same rule on its own page.

### Rework

Of all the code the team wrote, the share that replaced or fixed code merged in the 21 days before, whether a fix, upkeep or new work replaced it. The report shows it for each part of the product and each bet.

Not every change to recent code is rework, so two kinds are left out:

- **Clean-up:** platform investment that tidies recent code.
- **Building on recent code:** new work that adds at least twice what it removes, which is the next step of the same build.

The report shows all four parts side by side, so nothing is hidden. We tested this against a hand reading of the biggest rewrites in one repository. About two thirds of what the figure counts was a changed decision, wrong code or a missed case. It was a third when every change to recent code counted.

The levels are from LinearB's benchmark, which counts every change to recent code, clean-up included, so they are a little generous here. In the section on where the rework is, a part or bet with under 1,000 changed lines or under 3% of builder time gets no flag.

## How the work is sorted

Every pull request is sorted three ways.

1. **Where it landed:** a part of the product, and a smaller area inside it. The agent proposes these from the pull requests, and you correct them.
2. **Why it was done:** a bet, or none. An area counts toward a bet when the strategy names it, when a must-do such as a security audit needs it, or when the bet couldn't work without it. The agent places every area, says why, and shows you the list to correct. The report says how much of the time rests on that judgement. Everything else shows as "Not on a bet".
3. **What kind of work it was:**

| Kind | What counts |
|---|---|
| New work | Builds or changes what the product does for the people who use it, including a feature's design document, the parts of it they cannot see yet, and work that makes the product more reliable or more secure for them |
| Platform investment | Work the team chose to do so that its own later work is faster or goes wrong less often, with the product doing the same as before: refactors, tests, build and deploy tooling, documents about how the team builds |
| Keeping the lights on | Work the team had to do to keep what is already shipped working: fixing defects, security and dependency updates, repairing data, unblocking a broken build. Shown in two parts: fixing defects, and updates and routine upkeep |
| Rework | A fix that mostly rewrites lines the team merged in the 21 days before: it removed at least 3 lines, and half or more were that recent. Counted from the code and not under keeping the lights on. On a bet's work, it counts toward that bet |

The four kinds are shares of builder time and add up to 100%. Rework also has the row under Output described above, which is a share of code instead.

**A big move or rebuild is settled as a whole.** Changing payments provider can take 30 pull requests. Read one at a time, each could pass for new work, upkeep or an investment. So the agent decides once how the whole job counts, shows you, and every step follows. Only fixes to what is already live count apart. We sorted one repository with two such jobs five times each way. New work came out between 42% and 68% without this step, and between 49% and 53% with it.

**Why these four kinds.** Work a team chose against work it was forced to do is the line most of the field draws. Engineering-analytics tools set "keeping the lights on" against productivity or technical investment. DORA's reports and ISO 14764 set reactive against proactive. Those tools measure rework from code too, over 14 to 30 days, each with its own rule. Ours is in [scripts/numbers.mjs](../scripts/numbers.mjs) and printed on the report.

## How time is counted

Time is read from the commits under each person's name, in **builder-days**:

- Each clock hour in which a person committed counts as an eighth of a builder-day, up to one day.
- The day is shared across the pull requests they committed to in it, by commits.
- Commits your agent makes under your name are yours. Commits it makes under its own name add no time.
- So a day with one small commit counts as an eighth of a day. A day of commits from morning to evening counts as one.

**It says how full a day was, not how long anyone worked.** Someone working with agents spends most of their time reading, deciding and reviewing, which leave no commit. That is why the report shows shares.

**How many builders you have** comes from the same days. Full time is the middle builder's days among the more active half of the team, leaving out anyone with under a tenth of the busiest person's days. Someone who builds for part of their week counts for that part, without anyone having to say so.

**Work counts in the period its pull request merged.** One that merged inside the 90 days counts whole, even when some of it was built earlier.

**What is left out:** roll-up pull requests, bots that update versions (including a company's own that make one small change over and over), and commits that were already on the main branch when the pull request merged.

**Reviewing is not added.** Someone who reviews has usually committed in the same hour, and that hour already counts. On two repositories, that was so for 59% and 71% of the reviews with written feedback. Counting the rest at five minutes each would have added 1% to 2% to builder time. GitHub doesn't show how long a review took, or whether an agent wrote it.

## How agents' work is counted

The same rule holds for every team, however much its agents do alone:

| | Counts in what merged | Counts in builder time |
|---|---|---|
| A person working with an agent | Yes | Yes, as the person's time |
| An agent, with no person committing | Yes, even when an agent or a bot merged it | No. Merging it is a moment's work |

- **What merged** means Output, Pull requests in a day and the pace the headline starts from. The charts mark the part agents wrote alone, and the page says what it was for, because a lot of agents' upkeep is not the same as a lot of new work.
- **Bets are scored on builder time,** with their share of merged pull requests beside it. A bet can look short of time because agents ship its work. When they wrote a quarter or more of it, its card says so.

**How agents are recognised.** By the names on commits. Many tools leave none, and one that commits under a person's name looks like that person. So your agent asks once whether anything else opens pull requests by itself, and moves what you name. When half or more of the pull requests name no agent, the page says it can't tell how many had one's help.

## Your targets

**The split across your bets.** When you gave one, the Strategy section shows what you expected beside each bet's share. Strategy as a whole reads "Off target" when any bet is too low or too high.

**The kinds of work.** New work's target is 60 to 90% of builder time, platform investment's is 10 to 20%, and keeping the lights on is 20% or less. They are the same at every company stage. They are ranges around the average split [LinearB reported](https://linearb.io/blog/engineering-benchmarks-2025-devex-developer-productivity) across about 3,000 companies, and the width of each range is this report's own. No source we found shows the split changing with size. You can set your own.

| Label | A bet, against the share you expected | A kind of work, against its target range |
|---|---|---|
| On target | Within 3 points, or 15% of it when that is more | Inside the range |
| Just off | Within 5 points, or 30% of it when that is more | Up to 5 points past it, or 30% of it when that is more |
| Too low or Too high | Past that | Past that |

A kind of work can also read "just off" when its share could land on either side of the target in a different few weeks. New work goes by the figure as printed, because it has a score too.

**Rework is held to its share of code,** not its time: 5% or less is on target, up to 7% is just off (8% at an established company), and more is too high.

[benchmarks.json](../benchmarks.json) holds every figure and its source, and is the one place to update them.

## Changes over time

**The bars.** Three small bars on each card show the measure in each 30 days, the latest one dark. The score stays the one for all 90 days.

**"Slipping" or "Improving"** shows when the last 30 days are at least a quarter worse or better than the first. A share also has to move by a few points: 20 for plan quality, 3 for test quality and 2 for rework. New work and Plans ready to build have a range to be in, so they show the bars and no word. Output is marked Improving only when the pull requests and the lines in them are both up by a quarter. When only the pull requests are, and they got smaller, the page says that instead.

**Pull requests in a day compares weeks instead:** the middle one of the last four with the middle one before them, so a busy fortnight doesn't set the bar. It leaves out the last week, or two where work takes longer to merge, because what was done then may still be open. Where too much takes over two weeks to merge, it gets no word.

**Other changes** are shown only when they are 5 points or more, or 3 points and at least a third of the share, and keep their direction after the team's weeks are resampled. A change in a bet can lead the report only when it also shows in the time the strategy, you or a project put there.

## Recommendations

They are one list, with the one to start with first and the rest by what they could add to the headline. Each says whether it is one for Product or for Engineering, and links back to the numbers it rests on.

**Most name a problem, not its cause,** because the numbers show what happened and seldom why. Each lists up to four things that could be behind it, and how to spot each. One is often that the team works this way on purpose, and then there is nothing to change.

**Four say what to do straight away,** because the numbers do show the cause: you gave no split, you named no bets, every step of a bet has shipped, or one missing answer keeps many plans from being clear.

**Two labels help you choose where to look:**

- **Look here first** marks a cause your own numbers point to, with the figures behind it. It is a place to look, not a verdict.
- **Already improving** says the problem is easing by itself, and is worth checking next month before doing more.

**Each has one prompt.** It tells your agent what the report found, the causes to check and what to report back, and to propose a change only if one is confirmed. It changes nothing until you say yes. The same prompt works for everybody, and uses Grove only where you plan there. Where Grove the product can help, the page says how.

### What each could add

**Each + counts the same thing as the total at the top of the report:** more pull requests a week of new work on your bets that need no fix. The line beside "What to do next" repeats where you are now and how far you could get.

- **It is a range.** One end is what the headline adds if this is all you change. The other is what it adds if everything else is on target too. The gains multiply, so the ranges don't add up to the headline.
- **High is a quarter or more of all the headline could add, and Medium is a tenth or more,** going by the middle of the range. Both lines are this report's own.
- **One gain is counted once.** Unclear plans, too few plans ready, slow reviews, slow builds and little in progress can all hold back how much each builder gets merged. The report measures that gap and can't split it between them. The lowest score carries it, plan quality goes first when scores are level, and the rest say **Helps the actions above**, with the one they help on their own page. More work at once can't carry it while something else has to come first. Time spent outside your strategy shares the gain of the bet it would move to, and fixes to one part share the gain of all fixes and upkeep.
- **Good hygiene** is worth fixing, but adds little new work: the total doesn't measure it, or that measure is already on target.
- **With no headline,** nothing gets an impact label, and the lowest scores go first.

It rests on everything the headline assumes, so it is what an action could add at most and not a forecast.

### How they are chosen

- **Every stage that is Poor or Fair has at least one,** and so does a part of the product over the rework target.
- **The headline and the actions agree.** When most of what the headline adds is each builder getting more merged, and every stage of delivery is on target, an action says so and has your agent find what holds the next one up.
- **A bet short of its split** is sized by the gap left in the last 30 days, or over the whole window if that is smaller.
- **The advice is the kit's, not the agent's.** [advice.json](../advice.json) holds the title, causes and prompts for each kind of finding, so two teams with the same problem get the same recommendation. The agent says what your data showed, and can swap in one cause of its own. The report won't build if it rewrites anything else.

<details>
<summary>When a cause is marked</summary>

The rules are in [scripts/causes.mjs](../scripts/causes.mjs), one for each cause the numbers can test. Each needs a minimum number of pull requests. Where the team has a usual level, the part has to stand out from it.

For example, a part gets a card for having more fixes than usual only when luck alone would do that less than 1 time in 100. Its bugs are marked as being in new code when at least 60% of its fixes rewrote code merged in the month before, and that is at least 1.5 times the team's own rate.

Some causes can never be marked, because pull requests don't show them: who leads a piece of work, what customers asked for, whether the strategy is out of date, and whether another company's product is behind the fixes.

</details>

### Habits for working with agents

Some actions are about how a team works around its coding agents, not about a score:

- Does AI review every pull request, and go first?
- Does a person approve the riskiest code?
- Does each change get a running copy?
- Do checks fail the build, and stay on?

Each has its own figure and goal, and shows only where the practice is missing. The goals are this report's own, because no source we found sets them. These actions carry no impact label, because nothing here measures what they would save, and they are never the one to start with. They read low where GitHub can't see something, such as an AI review run on somebody's own machine, or a running copy that leaves no link or check on the pull request. The rules are in [scripts/habits.mjs](../scripts/habits.mjs).

### Where the advice comes from

The steps follow how Grove fixed the same problems in its own team. Each recommendation has three things to read: one of Grove's [blog posts](https://grovehq.com/blog) and two from others.

## What to trust less

- **Which bet the work was for.** Two fresh runs on the same pull requests draw the parts of the product differently and can sort them under different bets. A later report starts from the last one's parts, so the two can be compared.
- **How each pull request was labelled.** Three batches of pull requests are labelled twice, and the report prints how often the two agreed on the kind of work and the part of the product. It doesn't check how the parts were drawn.
- **Rework, by about a point.** It rests on which pull requests are labelled clean-up or fixes.
- **Time, for some teams.** Someone who works all day and commits once counts as an eighth of that day. A team that squashes its work into one commit before pushing will read low.
- **Levels marked as this report's own.** They are our judgement, not a measured average.
- **Anything GitHub can't see:** planning, design, reviews on somebody's own machine, and work that never merged.
