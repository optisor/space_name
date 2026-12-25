# The council's laws

Asked for with the station's rooms on 2026-12-25: "it needs something to do with rights,prices etc... like regulation in
real contries". The pictures and the questions are in [the storyboard](../storyboards/council-mockup.html), the answers in
`answers/council.json`.

## What was chosen

| Question | Answer |
|---|---|
| What the council rules on | Money, licences and safety |
| Your say in it | You earn rights: a visitor reads, a resident (2 stars) votes, a citizen (4 stars) may propose |
| How laws change | Announced first, voted on, then in force |
| Breaking a law | You can try, and may be caught |
| How much it bites | It hurts |

## How it works

`game/laws.ts` holds the rules, `game/lawScreen.ts` the board and the corner of the bar, `TUNING.laws` the numbers.

- **A turn is an hour of the journey's clock.** One law is before the council in each turn. At its end the seven councillors
  decide, and it is in force at once or falls. Each councillor is for, against or not sure; those not sure go with your vote,
  and vote by themselves without one. You see how all seven stand.
- **The same journey always gets the same laws.** They follow from the journey's start, the turn, your votes and your
  proposals (facts `law.from`, `vote.<turn>`, `bill.<turn>`), so nothing else is saved. An older journey begins with a
  sales tax of 10% on its first day with the laws.
- **At most four laws and the tax** are in force, and only one for each ore. A law lasts 4 to 9 turns; the tax until another.

| Law | What it does |
|---|---|
| Sales tax | 10 to 30% of each sale at the trader. The prices shown have it off already |
| Price cap | The trader pays at most 70% of the day's price for an ore, without tax. The price stays there until your own sales bring it lower |
| Support | 30% on top of an ore's price |
| Limit | At most 60, 20 or 4 t of an ore by its rarity, while the law lasts |
| Licence | An ore is bought only from those with a licence: 2,000 or 6,000 cr, yours for good |
| Nobody hurt goes down | A landing with somebody hurt: 1,500 cr |
| Spare air | A landing without a spare breathing pack aboard: 1,500 cr |
| End of a law | One in force ends at once |

- **Breaking a trade law.** Somebody in grey stands in the corner of the bar and buys what the law keeps from the trader, for
  60% of the price: what has no licence, and what is left when the limit is used up. The station watch sees one deal in four.
  Then the load is gone, the fine is half its worth (200 cr at least), and the corner is empty until the turn after next. A
  fine never takes more than you have.
- **Breaking a duty.** Back at the station your log is read every second time.
- **Hearing of it.** The board in the council's room, "The council's laws" in the quick list, the trader's screen, what is new
  when you arrive, and Mara, Viktor, Nia and Hal in the street. Before you go down, the mothership's screen names the duties.

## Rulings

- Contracts are paid by those who post them, so no tax or limit touches them.
- The licence is bought at the trader or at the board, and kept when the law ends and comes again.
- Laws only name ores of the store; blocks and equipment are free of them.
