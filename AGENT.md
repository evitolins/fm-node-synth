# Agent instructions for this project

## Node type design: prefer separate node types over combined "mode" nodes

When adding a new capability that resembles a variant of existing behavior (e.g. round vs. floor vs. ceil, or sine vs. square vs. triangle), default to **separate node types**, each with its own `NODE_TEMPLATES` entry — not one node type with an integer/enum `mode` param switching between variants.

Only combine variants into a single mode-selectable node when **both** of these hold:

1. **Dynamic switching is clearly useful.** There's a real reason a user would want to change the mode live (wired/modulated, or flipped during a session) rather than just picking the right node once from the toolbar.
2. **Inputs and outputs are the same across every variant.** If one variant needs a param or port the others don't (e.g. `duty` only applies to a square wave), combining forces awkward always-present-but-sometimes-meaningless params.

If either condition fails, keep them as distinct node types.

**Why:** a combined node hides its variants behind a param a user has to open the card to discover (toolbar buttons are self-explanatory; a `mode` field is not), and every param in this codebase automatically gets a wireable port dot — so a mode meant to be picked once at design time still ends up with a live-modulation input that's meaningless clutter for a discrete, rarely-changed choice.

**Example:** `round`/`floor`/`ceil` are three separate node types, not one "Round" node with `mode: 0|1|2` — nobody modulates "which rounding function" in real time, so condition 1 fails even though condition 2 (identical `in`/`out` shape) holds.
