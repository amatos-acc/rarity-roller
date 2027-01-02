# Effects: from pictures to physics

Goal: the rarer effects stop parading separate drawn figures (hippocamps, gods, dinosaurs,
mummies...) across the screen. Instead they lean on light, motion and physics, with one or two
hero moments per tier where thousands of glowing particles briefly *form* a figure (a hippocamp of
sea foam, Pegasus of starlight), hold it, then scatter. Less is more.

Decisions (user, 2027-01-01):
- Direction: mix. Mostly abstract physics, plus 1-2 particle-silhouette hero moments per tier.
- Tiers (29): Mythic, Transcendent, Immortal, Infinite, Zenith; Primordial, Titanic, Legendary,
  Exalted, Relic; Celestial, Ethereal, Arcane, Enchanted, Fabled; and all 14 bad tiers, Bleak
  to Oblivion. Kept as they are: Storied, Heroic (they are meant to look drawn) and the one-prop
  gag tiers (Noted to Epic, Bland to Dud).
- Lengths stay the same, so sound.js timings and Tier.effectMillis() do not change.
- Mythic is built first as the sample. Nothing else changes until the user approves it.

## Stages

0. **Physics engine** (`static/physics.js`): one canvas per layer, real particles with velocity
   and forces (gravity, drag, wind, attractors, vortices, a curl-noise flow field, springs to
   target points), additive light, motion trails, shockwaves that push particles, branching
   lightning. Shape sources: a figure's silhouette sampled from its art.js drawing (drawn
   off-screen, never shown), text, and curves. Cleared by clearFx() like everything else.
1. **Mythic sample**: same six acts and timings, no standalone pictures. Show the user; tune.
2. **Top**: Transcendent, Immortal, Infinite, Zenith (Zenith keeps its painted mountain world;
   only the pasted-on figures go).
3. **Upper middle**: Primordial, Titanic, Legendary, Exalted, Relic.
4. ~~**Middle**: Celestial, Ethereal, Arcane, Enchanted, Fabled.~~ Dropped (user, 2027-01-01).
5. ~~**Bad tiers, part 1**: Bleak, Dismal, Grim, Doomed, Haunted, Cursed, Abyssal.~~ Dropped.
6. ~~**Bad tiers, part 2**: Forsaken, Shattered, Wretched, Plagued, Damned, Blighted, Oblivion.~~ Dropped.
7. **Clean-up**: delete art.js pictures and effects.css rules nothing uses any more; update the
   Details tab's effect notes and the README.

Each stage: build, check every changed tier in the ?effects preview on the test server (port
8099, in-memory database), show the user, commit only when asked.

Stage 3 hero moments (particle figures): Relic, a sand sphinx and a gold-dust mask; Exalted,
wings of light and a laurel crown; Legendary, a sword of light and a gold crown (the drawn dragon stays, user's choice);
Titanic, none (user removed the giant and kept the drawn columns and boulders); Primordial, a plesiosaur of light and a sauropod at dawn. Painted
scenery stays (desert, tomb hall, hills and castle, tablet, sea and volcanoes); figures and props
went. Exalted keeps its painted rose window and drifting painted feathers (user's choice). Lesson: particle figures need contrast. Give them dark outlines on pale, pale on dark, or a
dark halo, and keep them out from behind the card.

Stages 4-6 were dropped by the user on 2027-01-01: those tiers keep their drawn effects, so the
clean-up in Stage 7 must only delete drawings and CSS that no tier uses any more.

## Change of direction (user, 2027-01-01): drawn figures again

After seeing the particle figures, the user asked for every figure in Relic and the tiers above it
to be a detailed storybook drawing (as detailed as Zenith's painted golden eagle), to match the
lower tiers. The physics stays for what moves: sand, fire, sparks, dust, smoke, lightning, rain
of gold. Done tier by tier, each checked in the preview and committed when the user asks:

- A. Relic: sphinx, cartouches, winged scarab, gold mask.
- B. Exalted: harp, wings, laurel. Legendary: shield, swords of light, crown, ring of shields, stone.
- C. Titanic: far mountain range, chains. Primordial: Earth and Moon, jellyfish, ammonites,
  plesiosaur, ferns, dinosaurs, pterosaurs.
- D. Immortal: phoenix, heart of fire, firebird serpent. Mythic: hippocamp, star lion, wings,
  Pegasus, halo.
- E. Transcendent: whale, tree of light, serpent dragon, lotus, mandala, ring, spirit deer.

All five steps were built and committed on 2027-01-01 (3b673d4, 16bd0ab, 689e0b9, e8346cf).

## Stage 7: clean-up (done)

- art.js: 175 drawings that no effect used any more were deleted (the old picture versions of
  the figures, the particle silhouettes and older duplicates), and two helpers nothing called.
- effects.css: 577 rules and keyframes for classes nothing uses were deleted. Class names built in
  code (the flame frames f0 to f2, the voodoo doll's pins p0 to p2) were kept.
- The Details tab's effect notes for Relic up to Zenith and the README describe the effects as
  they are now.
- physics.js keeps fromSvg (tracing a drawing into particles) although no effect uses it now, as
  part of the engine.
