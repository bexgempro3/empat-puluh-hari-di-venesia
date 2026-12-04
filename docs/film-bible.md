# Film Bible — *Empat Puluh Hari di Venesia*

## 1. Core Identity & Premise
* **Title:** *Empat Puluh Hari di Venesia*
* **Subtitle / Genre:** Historical Atmospheric 3D Cinema Short (Medieval Real History, 1347–1448)
* **Language:** Bahasa Indonesia (conversational, evocative documentary cinema narration + understated subtitles)
* **Logline:** When plague-stricken merchant ships drift out of the sea fog into 14th-century Italy, fear gives birth to the haunting beak-masked physician—and to a radical forty-day harbor rule in Venice (*quaranta giorni*) that quietly invents modern quarantine.
* **Emotional Arc:**
  * **Act 1 (Hook & Arrival — Scenes 1–2):** Eerie wonder and creeping dread as a tattered merchant cog drifts through lagoon fog.
  * **Act 2 (Silence & Miasma — Scenes 3–5):** Intimate nocturnal suspense as deserted Venetian alleys meet the silhouetted Plague Doctor raising his glowing brass lantern.
  * **Act 3 (Quaranta Giorni & Dawn Climax — Scenes 6–8):** Quiet human ingenuity turning fear into endurance—culminating in a pre-climax hush followed by golden Adriatic sunrise fracturing the mist.

---

## 2. Format & Technical Standards
* **Resolution:** `1920x1080` with theatrical **`2.39:1` letterbox bars** (`138px` top & bottom; active cinema frame `1920x804`).
* **Frame Rate:** `24 fps` locked (authentic cinema cadence).
* **Target Runtime:** ~95–110 seconds (audio-first exact duration derived from measured Gemini 3.8 TTS WAV).
* **Typography:**
  * Display / Title Cards: `Cormorant Garamond` (loaded via `@remotion/google-fonts/CormorantGaramond`).
  * Subtitles & Metadata: `Plus Jakarta Sans` (loaded via `@remotion/google-fonts/PlusJakartaSans`), clean lower-frame placement with subtle dark legibility scrim, never colliding with hero silhouettes.
* **Render Pipeline:** Single Master `<ThreeCanvas dpr={1}>` optimized for GitHub Actions headless rendering (`--gl=swiftshader` / `--gl=angle`), memoized procedural PBR textures, single DI film color-grade + Bloom pass, zero per-frame allocations.

---

## 3. Look-Dev, Color Script & Lighting Philosophy
* **Aesthetic:** Tactile chiaroscuro historical realism — weathered Venetian Istrian limestone, damp terracotta stucco, tarred oak ship timbers, dark reflective canal water, oiled dark leather, brushed antique brass, and thick drifting sea mist.
* **Color Script (60 / 30 / 10 + Act Progression):**
  * **Act 1 (Night Sea Fog):** 60% deep lagoon slate (`#131D28`), 30% tarred oak & wet stone (`#383B40`), 10% warm ship-lantern amber (`#F2A84B`).
  * **Act 2 (Venetian Canal Nocturne):** 60% brooding midnight teal-charcoal (`#0E1720`), 30% weathered ochre plaster & mossy limestone (`#6D5040` / `#55544E`), 10% glowing handheld brass lantern (`#FFB356`) + subtle crimson wax seal (`#962422`).
  * **Act 3 (Quaranta Giorni -> Adriatic Dawn):** Transition from cold pre-dawn slate (`#1A2636`) to breaking Adriatic gold (`#F0AD60` horizon, `#6E8EA8` upper sky) with warm gilded rim separation across water, stone arches, and anchored ships.
* **Value Hierarchy & Motivated Lighting:**
  * Every frame obeys 0.5s greyscale readability: dark cloaked silhouette backlit by volumetric lagoon fog & streetlamps, or warm brass-lantern pools carving the hero face/beak against dark shadow.
  * All lights physically motivated: handheld brass lantern, iron quay bracket lamps, ship deck lanterns, and breaking Adriatic sun.
  * Surface realism: every material blends procedural `<canvas>` albedo mottling, roughness breakup (wet sheen vs dry mortar), bump micro-relief, and ground/waterline moss patina (`0.0m–0.45m`).

---

## 4. Character Model Sheet — *Il Medico* (Plague Doctor)
* **Height:** `1.78m` (strict metric lock in `src/data/design-tokens.ts`, bottom-centered `y = 0` at boot soles).
* **Proportions:** Semi-realistic `1:6.8` heroic cinematic silhouette.
* **Iconic Silhouette Hooks:**
  1. Wide-brimmed matte oiled-leather Venetian physician hat (`radius 0.28m`) tilted slightly forward.
  2. Curved stitched leather **beak mask** (`0.21m` projection) with dorsal stitched ridge, subtle nostril vents, and recessed **brass-rimmed round glass goggles** (`MeshPhysicalMaterial` `clearcoat: 1`, `roughness: 0.05` with dark internal iris/shadow cavity + sharp specular catchlight!).
  3. High hooded dark-canvas mantle + heavy layered waxed-leather ankle coat (`#1E1C1B` with subtle worn brown edge patina `#3B2E26` and hem skirt trailing with deterministic secondary follow-through lag).
  4. Right hand carries swinging **Brass Oil Lantern** (`BrassLantern.tsx`, warm flickering flame + motivated point light); left hand grips **Capped Oak Physician's Cane** (`PhysicianCane.tsx`, brass hourglass finial) tapping in sync with distance-driven stride phase.
* **Rigging Hierarchy:** `Root -> Pelvis -> Torso (breathing) -> Neck -> Head (gaze-led turns) + Mantle/CoatSkirt (lagged follow-through) + L/R Shoulder -> UpperArm -> Forearm -> GlovedHand + L/R Hip -> Thigh -> Shin -> LeatherBoot`.

---

## 5. Persistent World Location Sheet — *Laguna e Canale di Venezia*
Built ONCE in `src/assets/worlds/VeniceLagoonWorld.tsx` with fixed coordinates so every cut preserves geographic continuity:
* **Water Plane (`y = 0`):** Custom animated GLSL dark Venetian canal/lagoon water (`160m x 160m`) with multi-octave ripples, Fresnel sky reflection, and warm lantern reflection pools.
* **Canal Channel:** Runs North–South along `X = -4.2m .. +4.2m` from the Venetian alley (`Z = +26m`) out into the open lagoon (`Z < -6m`).
* **Ponte di Pietra (Arched Stone Bridge):** Spans the canal at `Z = +4.0m`, apex height `y = 2.65m`, Istrian stone parapets, carved keystone, weathered steps leading down to both quays (`y = 0.85m`).
* **East & West Venetian Quays (`Fondamenta`):** Stone embankments at `y = 0.85m` (`X = +4.2..+12m` and `X = -12..-4.2m`, `Z = -5..+28m`) with cobblestone wet-puddle shader, mooring rings, wooden crates/spice barrels, shuttered Venetian Gothic palazzi (pointed ogee arches, weathered terracotta/ochre stucco, dark damp waterline patina), and wrought-iron quay lantern posts.
* **Quarantine Quay Post & Wax-Sealed Decree:** Mounted on the East Quay stone archway at `(4.55, 1.55, -2.2)` — wooden harbor placard `"XL · QUARANTA GIORNI"` with hung parchment scroll & crimson wax seal illuminated by an overhead iron quay lantern.
* **Moored Medieval Cog Ships (`Z = -18m` hero ship, plus 2 sister ships at `Z = -34m, X = -14m` and `Z = -40m, X = +16m`):** Anchored in the open lagoon surrounded by clustered wooden Venetian *bricole* mooring pilings and glowing deck lanterns.
* **Far Vista (`Z = -70m .. -95m`):** Distant Venetian lagoon skyline silhouette (Campanile bell tower, basilica domes, harbor bastions) dissolving gently into sea mist.
* **4-Layer Atmospheric Life:** Enclosing GLSL sky dome (night mist -> Adriatic dawn), distant skyline, grounded architecture/water, and deterministic `InstancedMesh` sea fog wisps, nocturnal drizzle / dawn golden dust motes, and swaying banners.

---

## 6. Voice & Soundscape Direction
* **Voice:** Gemini 3.8 TTS (`Gacrux`, warm unhurried Indonesian storyteller) generated in **1 single continuous API call** (`narration.wav`).
* **Stem 2 (Bespoke Diegetic Foley, 48 kHz stereo Python DSP):**
  * Gentle lagoon water lapping against stone piers & wooden ship hulls
  * Creaking medieval ship oak timbers & snapping canvas sails in fog wind
  * Distant solemn bronze Venetian bell toll (modal harmonic synthesis)
  * Leather boots & oak physician cane tapping wet cobblestones (synced to walk steps)
  * Warm oil-lantern metallic swing & soft hearth-wick flutter
  * Rustling parchment / wax seal accent
  * Morning harbor breeze & gentle gulls/distant dawn chime
* **Stem 4 (Ambient Bed & Frame-Locked Emotional Score):**
  * Continuous stereo lagoon night wind + soft water room tone (EQ-carved `800Hz–2.5kHz` for effortless narration clarity, auto-ducked smoothly around `SPEECH_WINDOWS`).
  * Original frame-locked **chamber cello + bowed strings + soft felt-harp/lute motif** in D Dorian / D Minor -> **0.7s pre-climax musical dropout** right before `"karantina"` -> warm D Major dawn orchestral bloom!

---

## 7. Beat-by-Beat Shot List
1. **Scene 01 (`scene-01-opening`, ~3.5s, pure visual):** Low `24mm` glide over dark rippling lagoon water as fog parts to reveal a glowing ship bow lantern; title *"EMPAT PULUH HARI DI VENESIA"* fades gently in Cormorant Garamond.
2. **Scene 02 (`scene-02-arrival`, ~15s):** Sweeping `26mm` crane orbit around the battered medieval Cog Ship anchored at the foggy lagoon entrance; tattered sail billowing, hull creaking, distant Venetian bell tower faintly glowing.
3. **Scene 03 (`scene-03-silence`, ~15s):** Foreground wipe past stone arch into the rain-slicked Venetian canal alley (`35mm` slow tracking dolly); shuttered palazzi windows, abandoned barrels, golden lamp reflections shivering in wet cobblestones.
4. **Scene 04 (`scene-04-miasma-reveal`, ~15s):** Low `50mm` push-in along the wet quay toward the arched stone bridge; volumetric fog backlights the Plague Doctor stepping forward with steady planted gait, swinging brass lantern and tapping oak cane.
5. **Scene 05 (`scene-05-beak-closeup`, ~16s):** Intimate `85mm` telephoto arc around the Plague Doctor pausing by the stone bridge parapet; he lifts his brass lantern slightly—warm amber light sculpts the stitched leather beak mask and gleams crisply across his round glass goggles.
6. **Scene 06 (`scene-06-quaranta`, ~16s):** Starts tight (`60mm`) on the quay `"XL · QUARANTA GIORNI"` wooden placard & crimson wax-sealed scroll under a flickering iron lamp, then cranes smoothly back and left (`32mm`) across the misty lagoon revealing three quarantined ships held at anchor behind wooden *bricole* pilings.
7. **Scene 07 (`scene-07-dawn-climax`, ~15s):** Over-the-shoulder sweeping crane (`30mm`) rising behind the Plague Doctor atop the stone bridge overlooking the moored ships. On the pre-climax hush, dark clouds part and warm golden Adriatic dawn floods across the water, arches, and ships right as *"karantina"* lands with full string resolution.
8. **Scene 08 (`scene-08-outro`, ~4.5s, pure visual):** Majestic bookend pull-back (`28mm`) over the calm golden canal; the doctor lowers his lantern peacefully as sunrise warms the city; clean end card fades in over quiet lagoon water and distant dawn bell.
