# What a run uses, and why

The figures in the README come from test runs on public repositories with 91 to 1,221 pull requests. Claude Opus ran the assessment and Claude Sonnet did the labelling, in the Claude app. The dollar figures are Claude's list prices in December 2026. On a subscription, a run counts toward your plan's limits instead. Other agents and models will differ.

The figures are worked out from the measured cost of each step. As a check, one complete run on 431 pull requests, by an agent with a large set-up, used 1.0 million new tokens and $5.37 with no plans read. The same sum for that run gives 1.1 million and $5.60.

"New tokens" are ones a model reads or writes for the first time. Your agent also sends the conversation so far again with every step. That adds millions more, at a small part of the price, and the dollar figures include them.

## What makes it bigger

- **Your agent's own set-up.** Every conversation starts by loading the agent's instructions, tools and connected apps, and so does every helper it starts. The smallest we measured was about 50,000 tokens and the largest about 165,000, which is why each figure is a range. To use less, turn off apps and tools this run doesn't need.
- **How much you merged.** Each pull request adds about 300 tokens to label: its title, the start of its description and the files it changed most. The only code your agent reads is the lines a later fix replaced, and the changes around them, to tell whether that fix repaired something.
- **How you plan.** With plans in a tracker, your agent reads up to 60 of them, with what sits above each. Short tickets add little. Long specs can add several hundred thousand tokens.

The guides, the digest and the report cost about the same at any size.

## What the kit does about it

Scripts do the counting. The labelling goes to a cheaper model, with about four files to each helper, because one file each cost over twice as much in tests, and the labels agreed as closely as two readings of the same file do. Changing something in a finished report downloads and labels nothing again.

If your agent can't use helpers or a cheaper model, it does the labelling itself, and a run costs more.
