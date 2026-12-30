# What a run costs, and why

A run uses your own agent's tokens. The [README](../README.md#what-it-costs-to-run) has the figures. This page says where they come from and how to bring them down.

Two words used below: **labelling** is sorting each pull request by part of the product, bet and kind of work. A **helper** is a second agent that yours starts to do some of it.

## What makes a run bigger

| What | How much it adds |
|---|---|
| **Your agent's own set-up** | About 50,000 to 165,000 tokens each time a conversation starts, for its instructions, tools and connected apps. Every helper it starts loads them again, which is why each figure is a range. |
| **How much you merged** | About 300 tokens to label each pull request: its title, the start of its description and the files it changed most. |
| **How you plan** | Your agent reads up to 60 plans from a tracker, with what sits above each. Short tickets add little. Long specs can add several hundred thousand tokens. |

The only code your agent reads is the lines a later fix replaced, and the changes around them, to tell whether that fix repaired something. The guides and the report itself cost about the same at any size.

## How to use less

- **Turn off apps and tools this run doesn't need.** They load again with every helper.
- **Let your agent use helpers and a cheaper model for the labelling.** If it can't, it does the labelling itself, and the run costs more.
- **Change a finished report instead of running it again.** A change downloads and labels nothing.

The kit does its part too. Scripts do the counting, and each helper gets about four files to label. In tests, one file each cost over twice as much, and the labels agreed as closely as two readings of the same file do.

## How we measured it

- **The runs:** public repositories with 91 to 1,221 pull requests, in the Claude app. Claude Opus ran the assessment and Claude Sonnet did the labelling. Other agents and models will differ.
- **The prices:** Claude's list prices in December 2026. On a subscription, a run counts toward your plan's limits instead.
- **The sum:** the figures add up the measured cost of each step. As a check, one complete run on 431 pull requests, by an agent with a large set-up and no plans read, used 1.0 million new tokens and $5.37. The sum for that run gives 1.1 million and $5.60.

**New tokens** are ones a model reads or writes for the first time. Your agent also sends the conversation so far again with every step. That adds millions more at a small part of the price, and the dollar figures include them.
