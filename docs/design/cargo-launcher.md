# The cargo launcher and the lander's autopilot

Two upgrades from the station. The answers on the storyboard (docs/storyboards/answers/cargo-launcher.json): a tower;
the pods wait in orbit; it shoots whatever the belt brings; one size; the lander's autopilot flies with you aboard;
it is bought for each shuttle.

## The launcher

- A machine from the station (`launcher`), built like the others: a 5 × 5 m foot and a tower of magnet rings 18 m tall.
  It needs open sky over it. It stands square on the belts' grid, so that belts meet its foot.
- **Feeding.** Any belt whose end points into its foot feeds it, from any side. It takes blocks and ore alike. A fork
  counts it as a store: what the builder lacks still goes to the builder first, then High priority first, then the
  nearest.
- **The pod.** 10 t. It goes when nothing more fits, or a while after the last thing came. A launch takes 1 kWh a tonne,
  at up to 20 kW; with less power it only takes longer. More launchers send more.
- **Orbit.** A pod circles the world it came from. When the mothership is there she takes in what her hold has room for;
  the rest waits, for as long as it takes. A journey keeps this for each world (`orbit`), numbered as her stores are.
- While you are away a base is run through when you come back down to it (flight design, part 3), so what it shot in that
  time shows up then.
- Taking a launcher down lets what is in its pod go beside it; moving it keeps the pod.

## The lander's autopilot

- A part of a shuttle with one step, bought in the workshop for each one.
- P flies fast, O saves fuel; any flying key gives the ship back. Only with somebody aboard.
- On the ground it takes off and flies to the mothership. On the way down it lands on the place chosen, on the base's
  mark when one is there, or on the nearest flat clear ground when the place is steep or taken. In the air with no place
  chosen it goes up. It stays 30 m over everything on the way, then comes straight down.
- It lets go when the ship is down or away. It will not start with a bent leg or without the fuel to get away.
- It holds the same keys you do: nothing about the ship changes, and a ship it cannot save it cannot save.
