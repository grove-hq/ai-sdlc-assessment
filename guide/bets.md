# Before the numbers

Settle three things with the founder before they see any number: how far along the company is, what they are betting on, and the split they want.

## The company's stage

Every score and target depends on it, so it is never left out: `early` (seed or Series A), `growth` (Series B or C) or `established` (Series D or later, or public).

Guess it first from what you already have: the strategy, the repository's README, and what you know about the company. Then have the founder check it in the first message you send them, with your reason: "I'm treating you as an early startup (seed or Series A), because your strategy talks about closing the seed round. Tell me if that's wrong." When nothing points either way, ask them which of the three it is. An open-source project or a team with no funding is `early` when it is small: say that is what you are using, and don't ask it about funding rounds. If they don't answer, go on with your guess and tell them so when you hand over the report.

Save it in `<folder>/ideal.json` straight away, with or without bets:

```json
{ "stage": "early" }
```

When the inputs ask to place work by project, add `"projects": true` to the same file. It is off unless they ask. `guide/areas.md` says what it does.

# The bets

A **bet** is something the team has chosen to put its time behind. The report holds the last 90 days against the bets, so they come first.

## Where they come from

Save the strategy as `<folder>/strategy.md`, from the first of these that fits:

- **A document the inputs name.** Save it whole, in its own words.
- **Grove**, when the inputs say the strategy is there. `guide/grove.md` says how to read it.
- **The founder.** Ask all of this in one message, and say that rough notes are fine:
  1. What are the three to five things the team is betting on right now, most important first?
  2. What belongs to each: the features, steps and dates, and the outcome it should reach?
  3. What has to happen whatever the bets are, such as a compliance deadline or a migration?

  Write the answers up as one page in the shape below, in the founder's words, adding nothing they did not say. Tell them where the page is: it is theirs to keep and correct, and the next report can start from it.

If they can't name any, or would rather not, go on without. Say that the report will show what kind of work the time went on, and not how much of it went on a bet. Don't work the bets out from the pull requests. `strategy.md` is then not needed, and `bets` in `areas.json` stays empty.

```markdown
# Strategy, May 2026

## What we are betting on

1. **Self-serve onboarding.** New accounts reach their first booking without a call. That means sign-up without sales, importing existing bookings from a spreadsheet, a guided first booking, and the emails that bring a new account back.
2. **Team calendars.** Whole teams schedule in one place. Shared availability ships in June.

## What has to happen anyway

**SOC 2.** Type I report by the end of June: access reviews, audit logging, encryption at rest and the evidence the auditor asks for.
```

## Check they are still true

Before you ask for the split, look at the repository's releases and tags, and what merged most recently. When a bet has a date or a version, see whether it has already shipped. If it has, say so in the same message as the split and ask what the bet is now: "v5 went out on 8 December. Is the bet now getting people to move over?" A bet that is already done makes every action about it wrong. When a bet changes after they gave the split, ask whether its share still holds.

## The split the founder wants

The report holds each bet against the share of time the founder says it should get. Ask once, as soon as the bets are known, wherever they came from, and before the founder has seen any number from this run. A figure given after seeing the real one is not a benchmark. Ask in one message, with the bets and must-dos listed by name:

  Ideally, what share of the team's builder time would go to each of these, and to everything that is not on a bet? Rough numbers that add up to about 100 are fine.

Don't also ask what share they think went on their bets overall. The report adds their answers up for that.

When they give the bets a share and leave out a must-do, ask about it in one line with the sorting in step 4, and go on without if they don't say.

Add the answers to `<folder>/ideal.json`, by the bets' names as `areas.json` will have them, must-dos included:

```json
{ "stage": "early", "bets": { "Self-serve onboarding": 35, "Team calendars": 25, "SOC 2": 20 }, "none": 20 }
```

`none` is work on no bet. Leave out whatever they skip. Never fill in a number they did not give, from the strategy or from the results: without one, the report shows that bet's share with nothing to hold it against. When the numbers don't add up to about 100, ask them which to change.

When the strategy itself gives a share for a bet, show it in the question for them to confirm.

Before you save the split, hold it against the strategy's own dates and order for the days this report covers. Only a date or an order the strategy states counts, not a feeling that it differs. When they disagree, ask once, in one message, before any number is shown: "Your strategy leaves Team calendars until the spring, and you gave it 25%. Is 25% what you wanted over these 90 days, or where you want to get to?" Save the share they want for these 90 days. If they keep it, go on and don't ask again. Never change it yourself.

## Reading them

Take from `strategy.md`, for `areas.json`:

- **Bets.** What the strategy says the team is betting on or putting first, in the strategy's own order. Each gets a short id, the name the founder uses for it, the sentence that states it, word for word (`says`), and what the strategy says belongs to it: the steps, features and outcomes it names (`covers`). You decide from `covers` which pieces belong to the bet, and labellers decide from it for the pieces marked `MIXED`, so write what the strategy says, as fully as it says it, how the team will know it worked included.
- **Must-dos.** Work the strategy says has to happen whatever the bets are. These are bets with `"gate": true`.

When a strategy holds both long-range bets and what the team is putting first now, take what it puts first now. One with no section called bets still has priorities; use those.
