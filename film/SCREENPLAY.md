# AIRLOCK — product film

100 s · 16:9 · 30 fps · master 3840×2160, preview 1920×1080 · Remotion + Three.js (@remotion/three)

A film about Airlock as infrastructure for autonomous AI. Not about a hackathon, a customer or one app.
Every technical line below is checked against the real platform (see "Fact base"). On-screen text is English.
Voice-over is optional (the owner records it); EN lines + RU subtitles are in `subtitles.ru.srt` / `vo.en.txt`.

## Fact base (what the film may claim)

| Claim on screen | Where it is real |
| --- | --- |
| Apps are independent services with their own tools, UI, storage and jobs | Go SDK `agentsdk.New`, `RegisterJob`, `WebUI`, `AgentDB`, `Route` in `apps/*` |
| One assistant calls every app's tools | Airlock chat "Отвечает общий помощник Airlock" + app tools / MCP (`agentsdk.MCP`) |
| Every call runs under the user's grants | `AccessUser / AccessAdmin / AccessInternal`, caller ownership, `WithReadOnly` tools |
| Scheduled jobs work in the background | `agentsdk.RegisterJob` (morning brief, sync jobs) |
| Model slots: swap the model, keep the system; open weights, bring your own key | configured Airlock model slots, no hard-coded keys, BYOK gateway app |
| Sandboxed code execution | `js-executor` image, `run_js` |
| Shared, versioned file catalog | `platform.files`, versioned snapshots |
| Builds and ships apps from a commit; pinned images; self-hosted | `agent-builder` image, release images pinned by digest |

Do not claim: numbers of customers, benchmarks, "unlimited" anything technical, certifications.

## Visual language

- **Ground:** pure black `#000`. Depth comes from light, never from gradients of colour.
- **Light:** cool white `#EAF2FF` core, falloff to steel blue `#6F8FB8`. Bloom on everything emissive. The reference is `reference-ring.png`: a white light ring made of hundreds of thin orbit trails on black, with a soft reflection on an invisible floor.
- **One accent:** Airlock ember `#FF6A2B` (the logo colour). Appears only at the instant an action happens: a tool call, a job firing. Max one ember element on screen at a time.
- **The symbol:** the Ring = the airlock. Everything passes through it. It opens the film, becomes the portal into the architecture, and closes the film.
- **Type:** Inter Tight (600 headlines, 400 sub). Headlines 128 px @1080p, tracking −0.035em, white. Subs 36 px, `#8A94A6`. Max 6 words per headline. One line of text on screen at a time.
- **Text motion:** in = opacity 0→1 + blur 12px→0 + y 24px→0 over 22 frames, easing `cubic-bezier(0.16,1,0.3,1)`; out = opacity →0 + blur →8px over 14 frames. No bouncing, no typewriter.
- **Camera:** always moving, slowly (dolly, orbit, crane). Never a hard cut inside a scene; between scenes use light: the frame passes through the ring or through a flare to white-blue and back.
- **Real UI:** screenshots of the real Airlock stand only (`public/ui/`), shown as floating glass panes in 3D: rounded 28 px, 1 px white 12 % border, faint reflection, slight perspective tilt (rotY ±8°). Never redraw or invent UI.
- **Grain:** 3 % film grain overlay + gentle vignette over the whole film.

## Scenes

### 1 · Noise — 0:00–0:09 (frames 0–270)
Black. A single point of light breathes in the centre (frames 0–40). Then ~1 500 particles and ~40 faint glass chips drift chaotically through 3D space, crossing each other with no structure. On a few chips, tiny monospace labels: `model`, `tool`, `prompt`, `api_key`, `agent`, `dataset`, `cron`, `webhook`, `token`. Camera drifts forward slowly.
- f40 headline: **Models. Tools. Data. Agents.**
- f150 headline: **Powerful. And disconnected.**
- VO: "Every company now has models, tools, data and agents. Each one powerful. None of them working together."

### 2 · The Ring — 0:09–0:20 (frames 270–600)
The chaos acquires gravity: particles bend into orbits around the centre and condense into the Ring (as in the reference): one bright core ring plus 200–400 thin elliptical trails of slightly different radii and opacity, rotating slowly, tilted ~65° toward camera so it reads as an ellipse, with a soft reflection below. Big bloom swell at f420 when it locks.
- f440 wordmark **AIRLOCK** (Inter Tight 600, 180 px, tracking +0.32em, centred below ring).
- f500 sub: *The infrastructure for autonomous AI.*
- VO: "Airlock is the infrastructure that brings them together, and lets them act."

### 3 · Through the Ring: the stack — 0:20–0:42 (frames 600–1260)
Camera pushes through the centre of the ring (light rushes past, short white-blue flare). On the other side: five large horizontal glass planes stacked vertically in space, 60 units apart, each with a thin glowing edge. Camera cranes up from the bottom plane to the top one, ~4 s per plane; as each plane is reached its label fades in at left and its contents light up:
1. **Models** — sub *Any model. Open weights. Your keys.* Plane content: three slot sockets; a glowing cube slides out of one socket and a new one slides in (model swap).
2. **Runtime** — sub *Sandboxed code. Scheduled jobs. Versioned files.* Content: small isolated cells (cubes inside wireframe boxes), a clock-ring ticking, stacked file sheets.
3. **Apps** — sub *Each app: its own tools, UI and data.* Content: 9 small glass tiles in a grid, each with a dot light.
4. **Assistant** — sub *One conversation. Every tool.* Content: a single bright node above the app grid with thin light lines down to every tile.
5. **Grants** — sub *Every action, under your permissions.* Content: a fine hexagonal light mesh spanning the plane like a membrane; light lines from the assistant pass *through* it.
At f1180 camera pulls back to show the whole stack at once, lines pulsing bottom→top.
- VO: "Models you choose. A runtime that isolates code and runs jobs on schedule. Apps that bring their own tools and data. One assistant that can use all of them. And a permission layer that every single action passes through."

### 4 · Real product — 0:42–1:02 (frames 1260–1860)
The top plane tilts toward camera and becomes the real Airlock workspace screenshot (`workspace.png`) as a floating glass pane.
- f1290 headline: **One workspace.** sub *Every app, one place.* Camera glides across the app cards.
- f1440 the chat screenshot (`chat.png`) slides in at left, workspace recedes right. Headline: **Ask in plain words.** sub *The assistant picks the app and the tool.* An ember pulse travels from the chat input along a light line to an app card.
- f1590 a third pane (`app.png`, a real app UI) comes forward. Headline: **Apps with real interfaces.** 
- f1740 the three panes arrange in a slow arc around camera, light lines connect them.
- VO: "Your team sees one workspace. You ask in plain language. The assistant chooses the right app and calls it, and every app keeps its own interface."

### 5 · Autonomy — 1:02–1:20 (frames 1860–2400)
Night. The panes dim to silhouettes. A thin circular clock-ring (like the Ring, smaller) ticks; at f1920 it fires (ember flash). A chain of light runs across black space through four glass nodes labelled in small caps: `JOB 03:00` → `READ SOURCES` → `WRITE SNAPSHOT` → `DRAFT TASK`. The last node holds at a glowing **Approve** pill; a soft white cursor-less pulse "approves" it, the chain turns white.
- f1900 headline: **It works while you sleep.**
- f2160 headline: **It asks before it acts.**
- VO: "Scheduled jobs gather what changed overnight. The agent prepares the work. And nothing irreversible happens without a person saying yes."

### 6 · Infrastructure — 1:20–1:32 (frames 2400–2760)
Camera rises above a dark plane with a constellation of nodes (servers) linked by fine light lines, slowly rotating. Each beat a short headline, 3 s each:
- **Swap the model. Keep the system.** (one node's core changes colour/brightness)
- **Pinned. Containerized. Self-hosted.** (nodes snap into neat rows, each with a small lock-ring)
- **Your hardware. Your data.** (a boundary ring of light encloses all nodes)
- VO: "Change the model without rewriting anything. Every release pinned, every service in a container, running on your own hardware."

### 7 · Finale — 1:32–1:40 (frames 2760–3000)
All nodes, lines and planes are pulled into the centre and spin up into the Ring again, brighter than in scene 2. Bloom peak at f2830, then calm.
- f2850 **AIRLOCK**
- f2900 sub: *One infrastructure. Unlimited intelligence.*
- Hold, fade to black over last 30 frames.
- VO: "Airlock. One infrastructure. Unlimited intelligence."
