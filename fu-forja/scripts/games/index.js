import { Chart } from "./chart.js";
import { Circuit } from "./circuit.js";
import { Dual } from "./dual.js";
import { Duel } from "./duel.js";
import { Matrix } from "./matrix.js";
import { Orbit } from "./orbit.js";
import { Prune } from "./prune.js";
import { Ring } from "./ring.js";
import { Seals } from "./seals.js";
import { Sigil } from "./sigil.js";
import { Thermal } from "./thermal.js";
import { Wave } from "./wave.js";

export const GAMES = Object.freeze({
  ring: Ring,
  thermal: Thermal,
  seals: Seals,
  duel: Duel,
  orbit: Orbit,
  dual: Dual,
  sigil: Sigil,
  wave: Wave,
  prune: Prune,
  circuit: Circuit,
  matrix: Matrix,
  chart: Chart
});
