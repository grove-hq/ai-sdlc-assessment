# Writing the story

`digest.md` holds every number and the findings that hold up. `story.json` says which of them matter to this founder and what they could do about each. `page.mjs` checks it against the numbers and the strategy and prints what to fix.

The reader is a founder seeing this for the first time. They know their product and their strategy. They have never seen their team's time laid out like this. Tell them what they could not easily have seen for themselves and can act on this week.

The page writes its own headline, scores and pictures from the numbers. The story adds what the strategy says about each bet, the cards, and a few lines worth knowing. When no bets were named, read "With no bets" below first.

## Cards

A card is one finding and what to do about it. Closed, it shows its title, your reasoning, the finding's number and what that number is, which the page picks from the finding; the founder opens it for the steps. The page writes some cards itself, so start with "The cards the page writes" below. Write one for every other finding the founder could act on, starting with those that would change a decision:

- **Time no bet covers** (`loose`): one card for each part of the product that took most of it, with the part's id in `about`, such as `"about": "PAY"`. The figure is then that part's own.
- **Work outside the strategy** (`outside.…`): a finding for each of the biggest pieces, counting all of the piece's work, its fixes and upkeep included. Write a card for the biggest one only, and only where stopping is a real choice. When nearly all of a piece is fixes to something people already use, stopping isn't one: skip it and take the next. A piece with an `outside` card gets no `repeat` card: whether to keep it comes before how to plan it.
- **A bet away from the founder's ideal** (`ideal.…`): the share they said they want for it is too far from what it got. Each one needs a card on that bet, this or another finding about it (`thin`, `order`, `grew`, `shrank`), and `page.mjs` stops without it. The page prints the ideal, so leave it out of your words. When one bet got too much and another too little, that is one move: write the card on the short one and none on the other, and use a `decide` note to say where the time comes from.
- **A bet short of time** (`thin`, `order`; there is none for a bet that got the share the founder wants): the strategy ranks it, the time went elsewhere. A bet with no time yet is a card when the strategy dates its next step: plan that step. With no dated step, it goes in `look`.
- **How the time was shared out** (`spread`): when the founder gave no ideal split, a card for them to set the one they want.
- **Something that grew or shrank** (`grew.…`, `shrank.…`).
- **A piece that keeps being fixed** (`repeat.…`). The finding says how many of the fixes landed in the last 30 days; when the fixing has mostly stopped, it goes in `look`. When each fix closed a different gap that had always been there, such as after a security review, nothing keeps breaking, so leave the card out. Write one card, for the part whose fixes took the most time.
- **A kind of work off its target** (`invest`, `lights`): the page marks it as close, too low or too high for this company's stage. Each one marked needs a card, and `page.mjs` stops without it. New work has a range to be in, and more is not better, so never write that a team should do as much of it as it can. New work outside its range gets one card under `stage.ready`, which the page writes: below the range it is about the kind of work furthest over its own target, and above it about the upkeep that may be waiting. That card also covers that kind, so never write a `lights` or `invest` card beside it for the same kind.
- **Rework** (`rework`): scored from the code, `{{rewritten.share}}`: of all the code the team wrote, the share that replaced or fixed code merged in the three weeks before. The page writes this card when rework needs action (see “The cards the page writes”), and names the parts to start with. Write it yourself only to say more in `why`: what was being built there and why the rewriting matters, never the list of parts. Use the plain `rework` finding, so the card's figure is the one the score uses. The card asks why the biggest replacements happened, because some were planned steps and the numbers can't tell which. Never say that planning would have prevented them. `digest.md` lists what replaced what. Give a reason only where a title, a description or the founder gives one. Say it as the page does, "replaced recent code", and never "changed code rewrote recent code".
- **Keeping the lights on** (`lights`), also when it is taking time the bets, or new work, need. A `repeat` card already answers it, because that part is where the fixing goes, so write one or the other. Use `lights` when no part keeps being fixed. Say whether it is mostly fixing bugs or routine upkeep; `digest.md` has both.
- **Where pull requests wait** (`wait.review`, `wait.approve`, `wait.merge`): a card for the slowest when Review speed is Poor, Fair or the lowest score. The page writes a plain one if you don't. Where only AI reviews, use `stage.review` instead. Say how long and where, not why: the numbers show that a pull request waited and not what caused it.
- **More could merge** (`room`): the team merges far fewer pull requests per builder than the highest teams do. It is how much further the team could go, not a problem. Look for work the strategy names that nobody has started and that could run beside what is open, and write one card for each bet it belongs to, with the bet's id in `about`. Name the work in `fill`. It counts what merged, so never say the team delivers that many times less, and never say a lack of plans is the cause unless the data shows it.
- **More open, no more merged** (`pile`): each builder has more pull requests open at once than before, and merges no more of them.
- **Too big to review well** (`size`): the median pull request is over 400 lines, more than people review well at a time.

A card is about one bet or one part of the product, never two. Two bets to plan, or two parts that no bet covers, are two decisions, so they get a card each. Two parts with the same trouble, such as rework, are one: see "Never give the same advice twice" below.

`why` sits under the title. The figure is beside it, so it does not repeat them.

### The cards the page writes

`digest.md` lists the stages with a score for each: Poor, Fair, Room to grow or Exceptional. The page writes a plain card for each of these, and yours takes its place when you write one for the same finding:

- **Every stage that is Poor or Fair, and the stage marked "Lowest score" or "Next"**: `stage.ready` (too little of the time goes on new work, or too much), `stage.plan` (new work without a clear plan), `stage.par` (little going at once), `stage.build` (slow builds), `stage.test` (new work that needed a fix) and the slowest `wait.…`. Write one when you can say what was being built there or what the founder should look at first. Otherwise leave it.
- **Size**, when work over 400 lines waits at least twice as long, or needs a fix at least twice as often, as smaller work.
- **Rework**, when a part of the product is over the target in the last 30 days even without its one biggest replacement, and the team as a whole is over it then too.

### How the page orders them

The page groups the cards under the parts of its picture. You don't choose the group; it follows from the finding:

- **Strategy**: `loose`, `outside`, `spread`, `order`, `thin`, `ideal`, a bet that grew or shrank, `lights`, `invest`, `repeat` and any `claim`.
- **Each stage**: its own `stage.…` finding. `wait.…` and `pile` go under Review speed, `size` under Build speed, `room` with a bet under New work coming in and `room` alone under Pull requests in a day.
- **Rework**: `rework`.

The page marks "Start here" on the action with the highest impact label, and the lowest score settles a tie. Its group comes first, then Strategy, then the lowest scores. More agents at once goes last while review is Poor, because they would only add to the queue. The page writes the head of each group. For Strategy, with an ideal split, it says which bets need more time and where that time can come from: the bets over their ideal, and work on no bet when that is over too. A card about one of those bets leads that group, and after it the biggest come first: how much of the team's builder time each could shift. The first three groups are shown in full, each with its first card whole and the others as one line. Every later group is a line under "After that". So write the cards in any order, and aim for two to four of your own.

## The kit writes the advice

Every report gives the same advice for the same finding. The title, the ask under it, the causes, the steps and the "Done when" of each action are in `advice.json`, and the finding picks the action. You never write or reword them, and `page.mjs` stops if you try. You write what only this team's data can say:

- `why`, up to 25 words in one or two short sentences: the one thing that makes this worth doing. The figure and the target are beside it, so leave them out, and leave out anything the founder doesn't need to decide whether to open the card. Name two pieces of work at most. The numbers show what happened and not why, so never say what caused it.
- `fill`, the blanks in the action. `part` is the bet or the part of the product as it reads in the middle of a sentence, and has to be a name the report knows; left out, the report uses the full name. `work` is the thing to plan, up to 6 words, named the way you would to someone who has never read the strategy: "a map of the product", never a line from the strategy in quotation marks. `outcome` is what someone can do once it ships, up to 18 words, and finishes "Done when …".
- `started`, only on a card with `work`: `true` when a plan for that work is finished, or somebody is building it. Before you write the card, open the project, ticket or spec for it today, because it may have moved since the pull requests were labelled. A card that says to plan something already being built is the first thing its reader will notice. Read what the strategy says about when this bet gets its time too. If another bet comes first for now, say so in `why`.
- `notes`, optional: one sentence of up to 25 words, added after one of the action's steps, for something this team has to settle or cover that the standard step can't know: `"notes": { "decide": "Start with who can see whose calendar." }`. One note a card at most.
- `terms`: what the card cites and its reader may not know, each with a plain explanation of up to 35 words that the report shows on hover. `work` always needs one, and so does anything you put in quotation marks: `"terms": { "shared availability": { "means": "Everyone on a team sees when the others are free.", "quote": "Shared availability ships in June." } }`. Write the term the way the card says it, say what the thing is and not why it matters, and add the strategy line it comes from as `quote`, word for word, when there is one. Bets and parts of the product are explained by `areas.json`; a piece a card names needs its own `covers` there.
- `cause`, optional: one likely cause the pull requests point to, in place of the last usual one. Only give one that somebody could look up in the pull requests, the code or the tracker. It is the cause in a few words, what they would see if it were true, and the name of its drawing (`page.mjs` lists them as `PICTURES`).

| Finding | The action | Blanks |
|---|---|---|
| `thin`, `room` with `about`, or a bet under its `ideal` or that `shrank`, when `fill` has `work` | Plan {work} now. With `"started": true`: Finish {work} | `work`, `outcome` |
| a bet under its `ideal` or anything that `shrank`, without `work` | Pick what comes next for {part} | `part`, `outcome` |
| `room` without `about`, `stage.par` | Clear what stops builders running two agents. When review is Poor: Add more agents once reviews keep up | none |
| `stage.ready` | Over the top of its range: Check that upkeep isn’t being put off. Under it, by what took the time. Fixes and upkeep furthest over their target: Bring fixes and upkeep down, starting with {part}. Platform work: Cap platform work, starting with {part}. Rework: Stop building the same thing twice in {part}. When nothing is 5 points or more over and the tracker shows plans piling up or running out: Start the plans that are already waiting, or Write the next plan before this build ends. When nothing is over: Decide if this split is right for you | none |
| `stage.plan` | Catch the new work that starts with no plan. When most of the work that lacked a clear plan did have one: Make every plan say {gap} | none |
| `stage.build` | Find what the slowest builds waited on. When at least 10% of pull requests are over 400 lines and take twice as long: Split the builds that take longest | none |
| `stage.review` | Find what holds work up once it’s ready. Only where AI is the only reviewer | none |
| `stage.test` | Have agents use each change before review. When under a third of the fixes came within a day: Find what would have caught the late fixes | none |
| `wait.review` | Let AI review the code before a person does. When AI already reviews 5% or more: Have AI review every pull request first. When it reviews 40% or more: Ask people to review the approach, not every line | none |
| `wait.…` or `stage.review`, when review scores well over the whole window and Poor or Fair in the last 30 days | The page writes this card itself, with the action for what is slowest there | none |
| `wait.approve` | Settle what reviews keep coming back to | none |
| `wait.merge` | Clear what approved work waits on | none |
| `pile` | Finish what’s open before starting more | none |
| `size` | Split the next big build. It names a part only where one clearly stands out, and the page picks it | none |
| `rework.…`, one part | Find out why code in {part} gets replaced | `part` |
| `rework` | Find out why code in {part} gets replaced, where the page picks the part | none |
| `lights`, with no `repeat` card | Stop the same bugs coming back | `part` |
| `repeat.…` | Find what keeps breaking in {part} | `part` |
| `invest`, too high | Keep only the platform work that clears a problem | none |
| `invest`, too low | Clear the bottleneck that slows builders most | none |
| `loose`, `outside.…` | Make {part} a bet, or stop | `part` |
| `loose` or `outside.…`, with `"paused": true` | Keep the pause on {part} | `part` |
| `order` | Decide if {part} should stay first | `part` |
| `grew.…`, a bet | Decide if {part} should get this much time | `part` |
| `grew.…`, a part of the product | Decide if {part} should keep growing | `part` |
| a bet over its `ideal` | Bring {part} back to the time you want it to get | `part` |
| `spread` | Choose how much time each bet should get | none |
| `spread`, with no bets | Choose your next three bets | none |

`"paused": true` is for work the strategy or the founder has already said is paused. A card that rests on a `claim` picks its action with `use`: `plan` (the usual one), `next`, `unplaced`, `paused`, `order` or `grew`.

**Check each card against what is already done or planned.** The pull requests show what merged, not what the team has finished or lined up. When their planning tool is connected here, look up each piece a card names before you write it (`guide/grove.md` says how for Grove). When the work has finished and the fixes have stopped, put it in `look`, or say so in `why`. When it is already planned, say that too, and use the `decide` note to point at the plan. With no such tool, go on: the prompt behind each button asks for the same check.

Every action runs in the same order: diagnose, one or two steps, done. When Grove has written about how it fixed the same thing, the card ends with a "Learn more" card that opens the post, marked "How Grove did it", also from `advice.json`. When the founder presses a button, the prompt sets the order: find out what is behind it by reading only, say what you found, propose one change, then wait. Write, plan and change nothing until they say yes, and when nothing needs to change, say that and stop. An action about planning stays about planning: how code is reviewed and how many agents run at once have actions of their own.

**The kit marks the likelier cause itself, and you never do.** `scripts/causes.mjs` tests the causes the team's own numbers can say something about, and `digest.md` lists what it found under "What the data says about the causes". A cause that passes its test goes first on the card, marked "More likely", with one sentence of the team's figures. One the numbers rule out is left off. Where no test passes, nothing is marked, and that is the right answer: a mark is a place to look first, never a verdict. Don't write "the cause is" anywhere, and don't blame planning unless a marked cause says so. "The bugs are in new code" says where the bugs are, not why: the fixes may correct code that didn't do what was planned, or add cases nobody planned for, and only reading them tells which.

The numbers can't show who leads a piece of work, what customers asked for, whether the strategy is out of date, or whether another company's product is behind the fixes. Those causes stay as possibilities, each with what you would see if it were true. When you read the pull requests and find one of them plainly holds, say what you saw in `why`, or give it as the card's own `cause`.

A cause marked "Already improving" means the finding is easing by itself: the fixes to that part have mostly stopped, the bet is already catching up, or the work outside the strategy has ended. Prefer a finding that is not easing for the card, and put this one in `look`. When you do write the card, the page asks for less: a part that has settled gets "Check that it stays settled", and work that has stopped gets "Say whether it is finished or paused". Both are low impact.

Never give the same advice twice: `page.mjs` takes one `repeat` card, one `rework` card, and never `repeat` beside `lights`. Two cards that end in the same plan are one card. When the strategy and the founder's answers disagree about a bet, settle that in a `decide` note on the card that plans it. When no action fits a finding, put it in `look`, and never bend another action to fit. When you know which planning tool the team uses, name it in `tool`.

The report adds two ways to do each card under its steps, "With Grove" and "Without Grove", also from `advice.json`. Each has one button that sends you a prompt: what the report found, the pull requests to read first, how to check each cause, one proposal, and what to do once the founder agrees. Where Grove the product does nothing about a finding, only the second is there. Leave targets out too: the card already gives the one it is judged against.

The strategy can show things the numbers alone don't: a step it dates that no pull request has started, a commitment at risk, shipped work it says the team would not do. Write these as cards with `claim` in place of `finding`, the action in `use`, the strategy line they rest on in `quote`, and the pull requests that show it in `prs`. The claim is the sentence the closed card shows.

Findings that are true but small, or that the founder can't act on yet, go in `look`: up to four, one short sentence each. What `digest.md` lists as too noisy to call stays out.

## What the page says by itself

The headline says how much value the same team could ship, as "up to" a multiple of today's, and how many of the pull requests it merges each week are new work on its bets. A bar under it shows what strategy, planning and delivery could each add. With no bets it says new work and not value, and the bar asks for the bets in place of a gain from strategy. It is there only when at least three pull requests a week count. Without that, the headline is the share of builder time that went on the bets, beside what the founder expected, or on new work when no bets were named, and what the action to start with is about. Keep the "up to" whenever you repeat it: it is the most the team could ship, never a forecast or a promise. Under it, one picture runs from strategy to planning, delivery and output, with a score for each. You write none of that, and `story.json` has no `headline` or `facts`; an older one that does is still read, and they are left out.

What you say has to agree with it. Read "The stages" in `digest.md` before you write, and never call something good for balance. A bet's figures by period can't go on a card when `digest.md` marks its change "rests on your sorting": the move shows only in pieces you placed by judgement, and another run could place them differently. Use the bet's share over the whole time there, and put the change in `look`.

The page gives no figure per builder when fewer than three people each built a third or more of full time, because it is then one or two people's own. It scores no review time when someone else approved under half of what merged, or too few to read. `digest.md` says what it leaves out. Keep that out of the cards and `look` too.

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
    { "claim": "Shared availability is due in June and nothing has merged toward it.", "quote": "Shared availability ships in June.", "use": "plan",
      "fill": { "work": "shared availability", "outcome": "one team can book everyone's free time in one place" },
      "why": "Team calendars got {{col.CAL.p3}} of the last 30 days.", "prs": [],
      "notes": { "decide": "Start with who can see whose calendar." },
      "terms": { "shared availability": { "means": "Everyone on a team sees when the others are free, and can book them together.", "quote": "Shared availability ships in June." } } }
  ],
  "look": [ "Booking took {{area.BOOK.share}} of builder time, the most of any part of the product." ]
}
```
