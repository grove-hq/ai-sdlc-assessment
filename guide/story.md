# Writing the story

`digest.md` holds every number and the findings that hold up. `story.json` says which of them matter to this founder and what they could do about each. `page.mjs` checks it against the numbers and the strategy and prints what to fix.

The reader is a founder seeing this for the first time. They know their product and their strategy. They have never seen their team's time laid out like this. Tell them what they could not easily have seen for themselves and can act on this week.

The page writes its own headline, scores and pictures from the numbers. The story adds what the strategy says about each bet, the cards, and a few lines worth knowing. When no bets were named, read "With no bets" below first.

## Cards

A card is one finding and what to do about it. Closed, it shows its title, your reasoning, the finding's number and what that number is, which the page picks from the finding; the founder opens it for the steps. The page writes some cards itself, so start with "The cards the page writes" below. Write one for every other finding the founder could act on, starting with those that would change a decision:

- **Time no bet covers** (`loose`): one card for each part of the product that took most of it, with the part's id in `about`, such as `"about": "PAY"`. The figure is then that part's own.
- **Work outside the strategy** (`outside.…`): a finding for each of the biggest pieces, counting all of the piece's work, its fixes and upkeep included. Only pieces that are mostly new work are listed, since upkeep and platform work have cards of their own. Write a card for the biggest one only, and only where stopping is a real choice. When nearly all of a piece is fixes to something people already use, stopping isn't one: skip it and take the next. A piece with an `outside` card gets no `repeat` card: whether to keep it comes before how to plan it.
- **A bet away from the founder's ideal** (`ideal.…`): the share they said they want for it is too far from what it got. Each one needs a card on that bet, this or another finding about it (`thin`, `order`, `grew`, `shrank`), and `page.mjs` stops without it. The page prints the ideal, so leave it out of your words. When one bet got too much and another too little, that is one move: write the card on the short one and none on the other.
- **A bet short of time** (`thin`, `order`; there is none for a bet that got the share the founder wants): the strategy ranks it, the time went elsewhere. A bet with no time yet is a card when the strategy dates its next step: plan that step. With no dated step, it goes in `look`.
- **How the time was shared out** (`spread`): when the founder gave no ideal split, a card for them to set the one they want.
- **Something that grew or shrank** (`grew.…`, `shrank.…`).
- **A piece that keeps being fixed** (`repeat.…`). The finding says how many of the fixes landed in the last 30 days; when the fixing has mostly stopped, it goes in `look`. When each fix closed a different gap that had always been there, such as after a security review, nothing keeps breaking, so leave the card out. Write one card, for the part whose fixes took the most time.
- **A kind of work off its target** (`invest`, `lights`): the page marks it as close, too low or too high for this company's stage. Each one marked needs a card, and `page.mjs` stops without it. New work has a range to be in, and more is not better, so never write that a team should do as much of it as it can. New work outside its range gets one card under `stage.ready`, which the page writes: below the range it is about the kind of work furthest over its own target, and above it about what may be waiting. That card also covers that kind, so never write a `lights` or `invest` card beside it for the same kind.
- **Rework** (`rework`): scored from the code, `{{rewritten.share}}`: of all the code the team wrote, the share that replaced or fixed code merged in the three weeks before. The page writes this card when rework needs action (see “The cards the page writes”), and names the parts to start with. Write it yourself only to say more in `why`: what was being built there and why the rewriting matters, never the list of parts. Use the plain `rework` finding, so the card's figure is the one the score uses. The card asks why the biggest replacements happened, because some were planned steps and the numbers can't tell which. Never say that planning would have prevented them. `digest.md` lists what replaced what. Give a reason only where a title, a description or the founder gives one. Say it as the page does, "replaced recent code", and never "changed code rewrote recent code".
- **Keeping the lights on** (`lights`), also when it is taking time the bets, or new work, need. A `repeat` card already answers it, because that part is where the fixing goes, so write one or the other. Use `lights` when no part keeps being fixed. Say whether it is mostly fixing bugs or routine upkeep; `digest.md` has both.
- **How long finished work takes to merge** (`stage.review`): a card when Review speed is Poor, Fair or the lowest score. The page writes a plain one if you don't, and picks its title from the part of the wait that took the most. Say how long and where, not why: the numbers show that a pull request waited and not what caused it.
- **More could merge** (`room`): the team merges far fewer pull requests per builder than the highest teams do. It is how much further the team could go, not a problem. Look for work the strategy names that nobody has started and that could run beside what is open, and write one card for each bet it belongs to, with the bet's id in `about`. Name the work in `fill`. It counts what merged, so never say the team delivers that many times less, and never say a lack of plans is the cause unless the data shows it.
- **More open, no more merged** (`pile`): each builder has more pull requests open at once than before, and merges no more of them.
- **Too big to review well** (`size`): the median pull request is over 400 lines, more than people review well at a time.

A card is about one bet or one part of the product, never two. Two bets to plan, or two parts that no bet covers, are two decisions, so they get a card each. Two parts with the same trouble, such as rework, are one: see "Never give the same advice twice" below.

`why` sits under the title. The figure is beside it, so it does not repeat them.

When `why` on a `repeat` card names a fault, give the day it was last fixed, as `{{fixed.<pull request>}}`: `{{fixed.412}}` becomes the day that fix merged. Say a fault "keeps coming back" only if it was fixed in the last two weeks of the report. Leave out one that has been quiet for longer, or say when it stopped.

### The cards the page writes

`digest.md` lists the stages with a score for each: Poor, Fair, Room to grow or Exceptional. The page writes a plain card for each of these, and yours takes its place when you write one for the same finding:

- **Every stage that is Poor or Fair, and the stage marked "Lowest score" or "Next"**: `stage.ready` (too little of the time goes on new work, or too much), `stage.plan` (new work without a clear plan), `stage.par` (little going at once), `stage.build` (slow builds), `stage.test` (new work that needed a fix) and `stage.review` (finished work slow to merge). Write one when you can say what was being built there or what the founder should look at first. Otherwise leave it.
- **Size**, when work over 400 lines waits at least twice as long for a first review, or needs at least half as many fixes again for the same number of lines.
- **Each builder getting more merged**, when that is part of what the headline adds and no other action covers it. When builders have at least a quarter fewer things going in a typical recent week than in the weeks before, it says so instead. It is sized by its share of what the headline adds.
- **Review that is slowing down**, when merging took at least a quarter longer in the last 30 days than in the first 30, even if it is still on target. Not while it is Exceptional.
- **Rework**, when a part of the product is over the target in the last 30 days even without its one biggest replacement, and the team as a whole is over it then too.

### How the page orders them

The biggest gains come first, and you don't set them. The page reruns the headline with one thing on target at a time, and prints what each action could add: "High · +10 to 20 a week" is that many more pull requests of new work on the bets. "Start here" goes on the action that could add the most. Several actions can be behind one gain, so one carries the figure and the others come under "Helps the actions above" and say which one they help. What the headline doesn't measure comes under "Good hygiene", plans nobody could find come under "Worth checking", and habits worth adding come last. With no headline, no action gets an impact label and the lowest scores go first. Finish before you start: while Review speed is over its target, the action on reviews comes before more work at once, which is never the place to start. The same goes while Test quality is Poor. Between two delivery actions as big as each other, the one closest to merged goes first.

Each card says who can act on it: Product, for a choice about what to build or plan, or Engineering, for one that needs somebody who works in the code. When you hand the report over, point a founder who doesn't write code to the Product ones, and say who the others are for.

The top of the page shows the first three, or all of them when there are four or fewer. So write the cards in any order, and aim for two to four of your own.

## The kit writes the advice

Every report gives the same advice for the same finding. The title, the ask under it, the causes, the prompt and the "Done when" of each card are in `advice.json`, and the finding picks the card. You never write or reword them, and `page.mjs` stops if you try. You write what only this team's data can say:

- `why`, up to 25 words in one or two short sentences: the one thing that makes this worth doing. The figure and the target are beside it, so leave them out, and leave out anything the founder doesn't need to decide whether to open the card. Name two pieces of work at most. The numbers show what happened and not why, so never say what caused it.
- `fill`, only for `part`: the bet or the part of the product as it reads in the middle of a sentence. It has to be a name the report knows. Left out, the report uses the full name. The page fills every other blank from the numbers.
- `terms`: what the card cites and its reader may not know, each with a plain explanation of up to 35 words that the report shows on hover. Anything you put in quotation marks needs one: `"terms": { "shared availability": { "means": "Everyone on a team sees when the others are free.", "quote": "Shared availability ships in June." } }`. Write the term the way the card says it, say what the thing is and not why it matters, and add the strategy line it comes from as `quote`, word for word, when there is one. Bets and parts of the product are explained by `areas.json`; a piece a card names needs its own `covers` there.
- `cause`, optional: one likely cause the pull requests point to, in place of the last usual one. Only give one that somebody could look up in the pull requests, the code or the tracker. It is the cause in a few words, what they would see if it were true, and the name of its drawing (`page.mjs` lists them as `PICTURES`).

| Finding | The card |
|---|---|
| a bet under its `ideal`, `thin`, or `room` with `about` | A bet: {part} got less time than you wanted. A must-do: {part} got less time than you wanted. No ideal given: {part} got little time. Every step in `fit` is done: Choose what comes next for {part} |
| a bet that `shrank`, with no ideal given | {part} gets less time than it did |
| a bet over its `ideal` | {part} got more time than you wanted |
| `order`, only with no ideal given | {part} got less time than a bet you ranked below it |
| `grew.…` | A bet with no ideal given: {part} takes much more time than it did. A part of the product: {part} takes much more time than it did |
| `loose`, `outside.…` | {part} took {share}% of the time and isn’t in your strategy. It has almost stopped: Work on {part} seems to have stopped. With `"paused"`: Work on {part} went on after you paused it |
| `spread` | With bets: Choose how much time each bet should get. With no bets: Name the bets to compare this with |
| `repeat.…` | More fixes than usual in {part}. The fixes have mostly stopped: Check that {part} stays settled |
| `rework`, `rework.…` | New code in {part} is soon replaced |
| `lights` | Fixes and upkeep take more time than usual |
| `invest` | Too high: Platform work takes more time than usual. Too low: Little time goes on platform work |
| `stage.ready` | Fixes and upkeep furthest over their target: Fixes and upkeep take more time than usual. Platform work: Platform work takes more time than usual. Rework: New code in {part} is soon replaced. Nothing else over its target: New work gets less time than usual for a company your size. Over the top of the range: Almost all the time goes on new work |
| `stage.plan` | One missing answer explains many of the unclear plans: Make every plan say {gap}. No single one does: Many plans leave something out. Most of what lacked a clear plan had none we could find: Some new work has no plan we could find. Plans were opened for under half: We couldn’t find a plan for most new work |
| `stage.stock` | Too few: Few plans are ready to build. Too many, in two of the last three weeks: More plans are ready than you can build soon |
| `stage.par`, `room` without `about` | Little is in progress at once. Review is Poor, or Fair and getting slower: Reviews are slow, and little is in progress at once |
| `stage.build` | A quarter of builds take over {hours} hours to be ready. Big ones take twice as long: Big changes take far longer to build |
| `stage.test` | New work often needs a fix after it merges |
| `stage.review`, when most of the wait was for a person's first review | Finished work waits for a first review |
| `stage.review`, when most of it was between the first review and approval | Reviews take a while to reach approval |
| `stage.review`, when most of it was after approval | Approved work waits to merge |
| `stage.review`, when most of it was AI's review or work nobody approved | Finished work is slow to merge |
| `stage.review`, on target and at least a quarter slower than it was | Finished work takes longer to merge |
| `pile` | More pull requests are sitting open |
| `size` | Half of pull requests are over {median} lines |
| a `claim` | The work on {part} may not match your strategy |

**Most cards name a problem and not its cause.** The numbers show what happened. They seldom show why, and "this is how the team means to work" is often the answer. So a card says what the report saw, gives a few things that could be behind it, and has the founder's agent find out. It proposes a change only once it has confirmed a cause. Only four name what to do, because there the numbers do show it: `plangap`, `split`, `nobets` and `next`. Never write a card's `why` as if the cause were known.

`"paused": "2026-05-04"` is for work the strategy or the founder has said is paused, with the day they said it. The page counts only what merged after that day. Without a day, leave it out.

**Check each card against what is already done or planned.** The pull requests show what merged, not what the team has finished or lined up. When they said yes to their planning tool and it is connected here, look up each piece a card names before you write it (`guide/grove.md` says how for Grove). When the work has finished and the fixes have stopped, put it in `look`, or say so in `why`. When it is already planned, say that too. With no such tool, go on: the prompt behind each button asks for the same check.

When Grove has written about how it fixed the same thing, a card that says what to do ends with a "Learn more" card that opens the post, marked "How Grove did it". When the founder presses a button, the prompt sets the order: check each cause by reading only, say what you found, propose one change if a cause is confirmed, then wait. Write, plan and change nothing until they say yes, and when nothing needs to change, say that and stop. An action about planning stays about planning: how code is reviewed and how many agents run at once have actions of their own.

**The kit marks the likelier cause itself, and you never do.** `scripts/causes.mjs` tests the causes the team's own numbers can say something about, and `digest.md` lists what it found under "What the data says about the causes". A cause that passes its test goes first on the card, marked "Look here first" ("More likely" where the card says what to do), with one sentence of the team's figures. One the numbers rule out is left off. Where no test passes, nothing is marked, and that is the right answer: a mark is a place to look first, never a verdict. Don't write "the cause is" anywhere, and don't blame planning unless a marked cause says so. "The bugs are in new code" says where the bugs are, not why: the fixes may correct code that didn't do what was planned, or add cases nobody planned for, and only reading them tells which.

The numbers can't show who leads a piece of work, what customers asked for, whether the strategy is out of date, or whether another company's product is behind the fixes. Those causes stay as possibilities, each with what you would see if it were true. When you read the pull requests and find one of them plainly holds, say what you saw in `why`, or give it as the card's own `cause`.

A cause marked "Already improving" means the finding is easing by itself: the fixes to that part have mostly stopped, the bet is already catching up, or the work outside the strategy has ended. Prefer a finding that is not easing for the card, and put this one in `look`. When you do write the card, the page asks for less: a part that has settled only needs a check that it stays so, and work that has stopped only needs someone to say whether it is finished. Both are low impact.

Never give the same advice twice: `page.mjs` takes one `repeat` card, one `rework` card, and never `repeat` beside `lights`. Two cards that end in the same plan are one card. When no action fits a finding, put it in `look`, and never bend another action to fit. When you know which planning tool the team uses, name it in `tool`.

The report adds one prompt to each card, also from `advice.json`, with one button that copies it for you: what the report found, the pull requests to read first, how to check each cause, one proposal, and what to do once the founder agrees. It is the same prompt for everybody, and says what to do where the team plans in Grove. Where Grove the product does something about a finding, the card has a "Where Grove helps" line as well. Leave targets out too: the card already gives the one it is judged against.

The strategy can show things the numbers alone don't: a step it dates that no pull request has started, a commitment at risk, shipped work it says the team would not do. Write these as cards with `claim` in place of `finding`, the strategy line they rest on in `quote`, and the pull requests that show it in `prs`. The claim is the sentence the closed card shows.

Findings that are true but small, or that the founder can't act on yet, go in `look`: up to four, one short sentence each. What `digest.md` lists as too noisy to call stays out.

## What the page says by itself

The headline says how much value the same team could ship, as "up to" a multiple of today's, and how many of the pull requests it merges each week are new work on its bets. A bar under it shows what strategy, planning and delivery could each add. With no bets it says new work and not value, and the bar asks for the bets in place of a gain from strategy. It is there only when at least three pull requests a week count. Without that, the headline is the share of builder time that went on the bets, beside what the founder expected, or on new work when no bets were named, and what the action to start with is about. Keep the "up to" whenever you repeat it: it is the most the team could ship, never a forecast or a promise. Under it, one picture runs from strategy to planning, delivery and output, with a score for each. You write none of that, and `story.json` has no `headline` or `facts`; an older one that does is still read, and they are left out.

What you say has to agree with it. Read "The stages" in `digest.md` before you write, and never call something good for balance. A bet's figures by period can't go on a card when `digest.md` marks its change "rests on your sorting": the move shows only in pieces you placed by judgement, and another run could place them differently. Use the bet's share over the whole time there, and put the change in `look`.

The page gives no figure per builder when fewer than three people each built a third or more of full time, because it is then one or two people's own. `digest.md` says what it leaves out. Keep that out of the cards and `look` too.

A count on its own tells the founder nothing, so a card leads with a share or a rate: `{{piece.AREA.PIECE.fixes.share}}` of a piece's pull requests were fixes, where a bare count of fixes would mean nothing to them.

Say how long finished work waited, never why, and never that people were slow.

## Bets against the strategy

`fit` has an entry for each bet and must-do: the sentence that states it (`says`, word for word from `strategy.md`) and the next steps the strategy names for it. A step is `done` when it shipped in this window, `open` when pull requests toward it are landing, `todo` when nothing has merged toward it.

## With no bets

`digest.md` then has nothing about bets, and the report shows the parts of the product against the four kinds of work. The rest of this page holds, with these changes:

- The page's headline opens with the share of new work.
- `spread` is about what to bet on. The biggest pieces are what the team bet on in practice, so its action asks the founder which of them they would choose again. Name the biggest in `why`.
- Leave out `fit`, and any card with a `claim`: there is no strategy for them to rest on. Say what a finding costs the team, never that it is off strategy.

## Wording

- Read every card aloud before you build the page. Someone who has never seen the report must know, from the card alone, what is wrong, what to do and how they will know it worked.
- Use the words Grove's posts use: a feature is split into projects, a project has one product lead, a plan or spec has outcomes, rules and screens, and an agent guesses at whatever the plan leaves open. Say "fixing bugs", not "defects". Don't say whether an action is a project or a feature: the report can't tell how big it is. Say what to plan, or "what you build here next".
- Numbers are placeholders such as `{{col.NONE.share}}`; `digest.md` lists them. A finding marked `likely` is "about".
- Use the founder's names for bets, areas and pieces. The report puts a tooltip on every one it finds in a sentence, saying what it covers. When a sentence reads better with other words for one, such as "the app shell" for "App shell and navigation", add those words to its `also` list in `areas.json`, so they get the tooltip too. Read the finished page for any bet or part of the product left without one. Ticket ids and the ids in `areas.json` stay out.
- The kinds of work go by the names `digest.md` gives them, which the report defines for the reader.
- The report is about the team. It never names or singles out a person.

## Shape

```json
{
  "tool": "Linear",
  "fit": [
    { "bet": "ONB", "says": "New accounts reach their first booking without a call.",
      "steps": [ { "text": "Import from a spreadsheet", "state": "done" }, { "text": "Guided first booking", "state": "open" } ] }
  ],
  "cards": [
    { "finding": "loose", "about": "PAY", "fill": { "part": "payments" },
      "why": "The time went on refunds, invoices and a second processor, and your strategy does not mention payments." },
    { "finding": "ideal.CAL", "fill": { "part": "Team calendars" },
      "why": "“Shared availability” is due in June, and nothing has merged toward it.",
      "terms": { "shared availability": { "means": "Everyone on a team sees when the others are free, and can book them together.", "quote": "Shared availability ships in June." } } }
  ],
  "look": [ "Booking took {{area.BOOK.share}} of builder time, the most of any part of the product." ]
}
```
