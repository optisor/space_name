# Final-review fixes: solar rows

1. planSolar skip now holds only the panel on the new panel's -x side (the mast it stands over); `joined` still takes both sides. Three-panel test (A, pole wired along the row line, B snapped, C refused ON_WIRE) failed first, passes now.
2. `solarRow.step` 1 -> 0.7 (tuning comment updated); spec's 1 m ruling changed to 0.7 m with its reason. Tests: 0.8 m lower on +x refused, 0.6 m taken, 0.8 m higher at the -x end refused.
3. `Base.fromJSON` gives each multi-panel row its head's settings (matchRow per row). Test failed without the line, passes with it.

Tests: base.power.test.ts + solarRows.test.ts, 92 passed. `npx tsc --noEmit` clean.
