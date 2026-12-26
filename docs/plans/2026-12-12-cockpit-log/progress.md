# SDD ledger — plan: docs/plans/2026-12-12-cockpit.md

Spec: docs/design/cockpit.md — written by the controller while the user slept (user asked for the cockpit and said "continue working... all 5 points done by morning"); rulings are listed for the hand-over.
Ruling: the cockpit design was decided without the user (view from the seat, 5 screens, finite ship oxygen of 20 refills) — the user asked for it to be done overnight — cost if wrong: redo the parts they dislike
Ruling: work on main, push at the end

## Progress
Task 2: complete (c6b440e..9e685fe, 1 fix round)
Task 2: carry to Task 4: session fills ScreenState incl. shipAir.warnShare from T.cockpit.o2Warn
Task 1: complete (9e685fe..ef9f777, approved)
Task 1: minor (deferred): breathe over-drains one frame when the reserve runs out mid-dt; low-flag JSON round trip untested
Task 3: complete (ef9f777..4b0bd89, approved)
Task 3: minor (deferred): canvases not released on dispose; cabin boxes cast shadows (check on GPU); Screen.rect unused
Task 4: complete (4b0bd89..a03cb24, approved; pushed with the rest on 2026-12-13 at the user's request)
Task 4: minor (deferred): seatCamera allocates a Pose per frame aboard; look input applied while easing back (wobble); no session-level test of boarding/oxygen flow
Task 4: minor (deferred): frame median 17.6 ms vs 16.7 before — suspect the permanent cabin PointLight; re-measure
Task 4: frame check re-run idle on the moon: median 16.7 ms with and without the cabin PointLight (4 point lights at intensity 0 in the scene); the 17.6 ms was test load. Ruling: keep the permanent lamp — no measurable cost — cost if wrong: a light to remove later
