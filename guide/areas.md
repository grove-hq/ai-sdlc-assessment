# Areas, pieces and bets

The report sorts every pull request two ways, and the two stay separate. An **area** is where the work landed: a part of the product. A **bet** is why it was done: something the strategy says the team is betting on, read the way `guide/bets.md` says. One area can serve several bets, and one bet can run through several areas.

## Areas and pieces, from the pull requests

Read `sample.txt`. Name the areas the way the founder would list the parts of their product to a new hire, plus one area for platform and tooling work that belongs to no part.

Give each area its **pieces**: the separately recognisable things the team built or kept running there, each one something the founder would know by name. The report later speaks about pieces ("this was fixed seven times", "this could not be tied to a bet"), so a piece is about the size of something the team would plan as one piece of work. In a scheduling product, an area "Booking" might hold the pieces "Availability sync", "Booking page" and "Reminders".

## A later report starts from the last one

When `previous/areas.json` is in the run folder, begin with a copy of it and not with a blank page. Two reports can only be read against each other when a part of the product means the same thing in both, and two fresh readings of the same pull requests draw the parts differently.

- Keep every area and piece, with its id and its name. One with no work this time stays, and simply shows none.
- Keep each piece's bet and its `from` or `because`, while the bet is still in the strategy. Where the bets changed, place the pieces again under the new ones.
- Read `sample.txt` for what is new. Add a piece, or an area, only for work that fits none of the old ones, and place it as below.
- Rename, split or merge a part only when the founder asks.
- Keep each of its `jobs` that still has work, with the same `kind`.

In the question to the founder, mark the new pieces "new" and say in one line that the rest is as it was in the last report. `numbers.mjs` prints `PARTS` when an earlier part has gone missing.

## Place every piece

Work out yourself which bet each piece serves. A strategy names few pieces outright, so most of this is judgement, and it is your job and not the founder's: they check a finished list. Read a few of the piece's pull requests when its name doesn't tell you what the work was for. All of a piece's work goes where the piece goes, its fixes and upkeep included. Take the first that fits:

1. **The strategy names it**, or names what it does. Give it that `bet`, and copy the strategy's words into `from`, word for word. Only what it says about its bets counts, not a passing mention elsewhere. When it ties the piece to two bets, take the one whose own first steps name it.
2. **A must-do needs it.** Count what that kind of must-do always takes, whether or not the strategy lists it. A security audit takes access checks, keeping customers' data apart, updates for known vulnerabilities, backups, deleting a customer's data, and checks on what gets merged.
3. **A bet can't work without it.** Read what the strategy says the bet is for and how the team will know it worked. The piece serves the bet when that promise runs through it: a step people take on the way to it, the part it runs on, or what the team uses to see and improve how well it does. Test it by asking what breaks first: if this piece stopped working, would this bet's promise fail before any other's? When it serves several, take the one whose promise fails first. A page that shows a bet's work belongs to the bet when the change was about that work, and not when it was about how the page looks or gets around.
4. **None of these.** Its `bet` is `OUTSIDE`. This is where billing, setup, general looks and layout, analytics and tidying up usually go, unless a bet is about them. Being useful to everything is not serving a bet.

For 2, 3 and 4, say why in `because`, up to 20 words, in place of `from`. When a piece really did serve different bets at different times, its `bet` is `MIXED`, and labellers decide it one pull request at a time. Use that for a few pieces at most.

Pull requests that share a project or ticket are kept together afterwards: when at least 60% of a project's time went to one bet, or outside the strategy, all of it goes there.

**When placing by project is on** (`"projects": true` in `ideal.json`), a project is placed by what it was for, and not by the pieces it touched. A piece of the product can serve more than one bet, and a project has one purpose. `digest.md` lists each project the pull requests name, with where its time sits now. Read its name in the tracker, if they said yes to it, and a few of its pull requests, decide which bet it was for, and write `g12<tab>BET` in `overrides.tsv`, or `OUTSIDE` when it serves none. The whole project then counts there. Leave out a project that already sits where it belongs. Group ids change when `prepare.mjs` runs again, so write these lines after its last run. The setting helps only when most pull requests name a project or ticket, which is why it is off unless the founder asks for it.

Place each piece by what it was for, never by what it does to the total. Don't stretch a bet to cover more, and when 3 and 4 are close, choose `OUTSIDE`. The report says how much of the time sits on a bet because you judged it so.

## Settle the big jobs before anyone labels

A few jobs run over many pull requests and end with the product doing much what it did before: moving to another payments provider, a new version of a service, a rebuilt query engine, a new framework. Read one row at a time, each step can look like new work, upkeep or an investment, so one job can move the whole report. Settle its kind once, here, for all of its rows.

Look for every move, migration, replacement or rebuild with five pull requests or more. `sample.txt` holds only 120 titles spread over the time, so search the titles in `batches/` as well. Read a few of its pull requests, the first and the last included. List it under `jobs` in `areas.json`, with an `id` in short capitals, what `rows` belong to it, and the `kind` of the first line that fits what the whole job is for:

1. `keep`: something outside the team forced it, and a pull request or the founder says so. The old service is closing, support ends, a contract or a law changed.
2. `new`: when it ends, the people who use the product can do something they couldn't, or it is faster, more reliable or more secure for them, and a pull request says which. An aim it states counts, even when that part isn't built yet.
3. `invest`: neither. The team chose it, and people can do the same things as before.

Write what you read in `because`, up to 20 words. A feature built for the first time is not a job here, however many steps it takes. Replacing a part that already works is one, even when the new part opens the way to a feature. Most teams have none to three, and then `jobs` is an empty list.

## One question to the founder

Show the whole list once, already placed, so that "go" is a complete answer:

- Each bet and must-do as a heading, with one plain sentence on what counts toward it, in your words. The founder should not have to ask what a bet means here.
- Under it its pieces, numbered straight through the whole list, each with a few words on what it is and why it is there. Put the ones you are least sure of last in each group and mark them "not sure".
- **Outside the strategy** as the last heading, the same way.
- **Big jobs**, only when you listed some: each with how it will count and why, such as "Move to the new payments provider: counts as platform investment, because nothing in the pull requests says it was forced."

**When a bet has no pieces, or next to none,** say so under its heading and ask: "I found nothing for this here. Is it built in a repository I haven't read?" If it is, add that repository and start again from `fetch.mjs`, because without it the report would say nobody works on that bet. When you can't read it, leave the bet out of `areas.json` and `ideal.json`, scale the other shares up so they add to 100, and tell the founder you did, now and when you hand over the report.

**Agents that work alone** come last, in one line. `prepare.mjs` printed how many pull requests they wrote. Ask: "I found 68 pull requests that agents wrote alone. They count in what merged, and add nothing to anyone's time. Does anything else open pull requests by itself, maybe under someone's name?" When there were none, say so and ask the same. If they name one, find its login, or the start of the branch names it always uses, and run `prepare.mjs` again with `--agents` and all of them, a branch ending in a slash: `--agents acme-builder,nightly/`. Use every option you gave it the first time too. Do this before anyone labels.

Then ask one thing: "Reply go, or tell me what to move, such as: 4 to Team calendars, 9 outside." With no bets, show the areas and their pieces. Don't ask about pieces one at a time, or bet by bet. When they ask what something means, answer it and show the list again only if it changed.

From then on use their names for things. A piece they move has `"from": "founder"` in place of `because`. One they left where you put it keeps its `because`.

## areas.json

```json
{
  "bets": [
    { "id": "ONB", "name": "Self-serve onboarding", "says": "New accounts reach their first booking without a call.",
      "covers": "Sign-up without sales, importing existing bookings from a spreadsheet, a guided first booking, the emails that bring a new account back." },
    { "id": "SOC2", "name": "SOC 2", "says": "Type I report by the end of June.", "gate": true,
      "covers": "Access reviews, audit logging, encryption at rest, the evidence the auditor asks for." }
  ],
  "areas": [
    { "id": "BOOK", "name": "Booking", "covers": "Booking page, availability, reminders",
      "pieces": [ { "id": "SYNC", "name": "Availability sync", "bet": "ONB", "because": "A new account can't take a first booking until its calendar is read.", "covers": "Keeps each person's free time right by reading the calendars they already use." }, { "id": "PAGE", "name": "Booking page", "bet": "OUTSIDE", "because": "It was restyled for accounts that already book." } ] },
    { "id": "SIGN", "name": "Sign-up and import", "covers": "Creating an account, importing bookings",
      "pieces": [ { "id": "IMPORT", "name": "Spreadsheet import", "bet": "ONB", "from": "importing existing bookings from a spreadsheet" } ] }
  ],
  "jobs": [
    { "id": "CALAPI", "name": "Move to the new calendar API", "rows": "Anything that builds, switches to or cleans up after the new calendar API.", "kind": "keep", "because": "The old API stops working in March." }
  ]
}
```

A piece can have `covers` too: what it is, in one sentence, for someone who has never seen the product. It is what the report shows when a reader points at the piece's name, so every piece a card names needs one, and `page.mjs` lists those without it. Write them while writing the story.

With no bets, `bets` is an empty list and no piece has one. With bets, every piece has one of them, `OUTSIDE` or `MIXED`, and `numbers.mjs` stops at a piece without. Ids are short capitals. A labeller can always answer `OTHER` for a piece, so the lists need no catch-all.

A bet, an area or a piece can also have `"also": ["app shell"]`, other words the story uses for it. They matter only to the report, which explains the name wherever it appears, so add them while writing the story.
