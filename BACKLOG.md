# backlog

*the garden's next seasons â€” kept, not promised*

This is the prioritized backlog after the v2 rewrite. Everything here fits the soul: soft, lowercase, private-first, one gardener and their guests. Within each tier, items are ordered by how much they deepen the reason this place exists.

---

## p0 â€” do next

### replies across time â€” [M] (emotional-depth)
From any old entry in the meadow, or from a resurfaced echo, write a short reply to your past self. The reply is stored as a new attachment kind on the original entry and renders as a second, smaller bloom entwined around the original flower's stem; the reveal card shows both voices as a quiet two-line correspondence with dates. Journals are monologues â€” this makes them a conversation with who you were, and "you, two years later, answered" is the deepest form of revisiting a feeling.

### tree rings â€” [M] (longevity-and-memory)
Extend the one-year echo to every year: a reading view that stacks all entries ever written on this calendar date as concentric rings, oldest at the center, with one translucent echo bloom per year behind the editor. The magic of a long journal is watching yourself rhyme across years; the current echo reaches back exactly one year, and this is where the ten-year payoff lives.

### words of your own â€” [M] (emotional-depth) â€” depends on: mood wheel
When none of the 64 wheel words fit, coin your own: name the feeling, place it on the wheel between two neighbors to derive its vector, optionally give it a one-line definition. It joins a personal lexicon permanently â€” searchable, plottable, set in a slightly different type style on reveal cards to mark it as yours. The most intimate act in a mood journal is naming a feeling no dictionary has, and a private vocabulary that grows with you is something no journal app offers.

### the folded leaf â€” [S] (emotional-depth) â€” depends on: tree of streaks
Rest becomes a first-class choice: one tap plants no flower but folds a small leaf on the streak tree, and the meadow shows a thin line â€” "a quiet day, chosen." Underneath, quiet grace: each month holds a few resting days that absorb missed days silently, so the tree sleeps instead of withering and no broken-chain graphic ever appears. A journal that punishes silence teaches guilt; a ten-year practice survives on gentleness.

### the shoebox â€” [M] (longevity-and-memory)
One click presses the whole garden into a single file: the SQLite db, every attachment original, a human-readable mirror (one markdown file per entry) and a garden.json manifest with seeds and DNA versions â€” and setup.mjs accepts the same file to restore a garden onto a fresh install, replaying migrations if the archive is older. The plan promises "data/ is the single thing to back up," but the gardener has no gentle way to actually hold it; a file you can carry on a USB stick is the deepest form of trust a private journal can offer.

### sun drops â€” [M] (emotional-depth)
Mark any entry as "a day to keep" â€” it distills into a small amber drop stored in the greenhouse. On a hard day, pour one over the garden: brief golden light, and two or three sentences from your own joyful entries drift across the sky like slow fireflies. Drops are never consumed. Joy captured is only half the gift; joy retrievable on the worst day is the other half, and your own past words are the most credible comfort that exists.

### the birthday exchange â€” [S] (emotional-depth) â€” depends on: time-capsule letters, anniversary event
Each garden anniversary, a paired ritual: the garden hands you the letter you wrote last year, and once you've read it, invites you to write next year's â€” reusing the letters infrastructure with an auto-set unlock date and a dedicated ceremony frame ("year three, sealed"). An annual rhythm of receiving-then-writing turns the time capsule into a tradition, the single strongest ritual a private journal can own.

### pressed lines â€” [M] (emotional-depth)
Select any sentence while rereading and "press" it, like a flower in a book. Pressed lines collect chronologically in a commonplace book kept in the greenhouse â€” only your own sentences, each linking back to its entry and flower. Sometimes one line carries the whole day, and a self-anthology of your truest sentences becomes the most rereadable page in the entire garden.

---

## p1 â€” soon

### the year letter â€” [L] (emotional-depth) â€” depends on: mailbox, observatory data
At year's end the garden writes the gardener a letter in its own voice â€” assembled from real data (most-worn words, the longest quiet, the week it rained inside and out, the day the tree grew a ring) using template prose in the app's lowercase register, extending the HaikuGenerator approach rather than an LLM. Delivered sealed to the mailbox on january 1st. Being witnessed is the deepest need a journal serves; "i watched you carry february" closes the loop â€” the place you tended writes back.

### sit with this memory â€” [M] (emotional-depth)
A rereading mode on any old entry: the garden dims to candlelight, and the atmosphere is restored to how it was â€” the entry's saved weather, its time-of-day palette, that season's ambient bed if audio is on â€” while the text reveals itself one paragraph at a time at reading pace, its flower glowing alongside. No timer, no progress bar; exit with a slow fade back to now. The meadow is for finding entries; this is for feeling them again.

### amber â€” [M] (longevity-and-memory)
Every save also writes an append-only plaintext markdown copy and a small PNG of the flower into data/amber/YYYY/ â€” never read by the app, never migrated, never deleted. Because copies append rather than overwrite, every edit quietly preserves the earlier words too. SQLite and the app may not outlive the gardener's patience, but plain text and PNG will outlive us all; fifty years from now the journal is still readable with any file browser.

### the garden writes back â€” [S] (longevity-and-memory)
Opt-in slow mail: once a month, the mailbox receives one entry from your past â€” at least a year old, weighted toward starred and never-revisited ones â€” presented as "a letter from you, three years ago" with its flower pressed at the top. Old entries only stay alive if something brings them back; deliberate, monthly, and quiet is the opposite of an algorithmic feed.

### planting without signal â€” [M] (engine-and-platform)
Extend the PWA beyond the cached shell: a full entry (text, mood words, doodle, gratitude) composed offline is stored in IndexedDB and planted automatically on reconnect, while the garden shows a pale waiting seed at the spot where the flower will open. Feelings don't wait for wifi â€” a plane or a dead zone is exactly when journaling happens, and the waiting seed keeps the ritual's payoff intact.

### the unsent drawer â€” [M] (emotional-depth) â€” depends on: mailbox
Letters addressed to people â€” living, estranged, or gone â€” that will never be delivered, kept in a locked drawer in the mailbox apart from time capsules. Each can later be released: a ceremony where the letter folds into a petal and drifts off-screen, after which it is sealed forever or composted. Unsent letters are one of the oldest therapeutic writing forms, and no journal app gives them a home, let alone a way to let them go.

### under the leaf â€” [M] (guests-and-bonds)
A per-entry toggle that veils an entry from guests (and optionally the companion): the flower still grows in everyone's view, but its reveal card shows only the flower, its name, and date â€” no text, no attachments. An entries.visibility column checked wherever reveal data is served. Privacy per memory, not per garden: every flower stays visible in the world while some pages of the journal stay folded shut.

### feeling anniversaries â€” [S] (emotional-depth) â€” depends on: memory echoes
Rarer anniversaries of feeling, shown at most once per visit as a single soft line near the editor: "it has been a year since you last felt electric," "three hundred days since hollow." First times count too â€” a tiny "the first time you named this" marker on the reveal card, and the wheel faintly shimmering words never yet chosen. Distance from a feeling is itself news; a year without "hollow" is a milestone no streak counter can express.

### the garden mails itself â€” [M] (engine-and-platform) â€” depends on: the shoebox
A scheduled job builds the shoebox archive nightly, encrypts it with AES-GCM under a passphrase-derived key, and drops it to a configured destination â€” local folder, WebDAV, or S3-compatible bucket â€” keeping the last N and rotating silently. The about page shows only "last pressed: 3 days ago." A single-owner self-hosted journal dies with one dead disk; off-site copies that even the bucket owner can't read remove the scariest failure mode without breaking the private-first promise.

### the moon keeps its phases â€” [M] (living-world)
A small moon in the night sky with its true current phase (a 20-line calculation, no API), rising and setting plausibly. Full-moon nights bathe the garden in a silvered tint and brighten the pond; new-moon nights are the darkest of the month with the densest starfield. Night gains a monthly rhythm on top of the daily one â€” a calendar felt rather than displayed.

### the soil is healthy â€” [S] (engine-and-platform)
On server start and weekly, run PRAGMA integrity_check, sweep for orphaned or missing attachment files, and record disk usage; surface one soft line in /about â€” "the soil is healthy Â· 412 flowers Â· 1.2 gb of memories." Once a year, a note in the mailbox â€” "shall we check the roots?" â€” additionally verifies the latest backup restores cleanly and reports in plain words. Silent corruption is how journals die years later, and untested backups are hopes, not backups.

### the hundred-year promise â€” [S] (longevity-and-memory)
A section on /about that documents, in the app's soft voice, exactly where every byte lives, what formats are used, how to back up, and how to leave â€” reading like a letter, not documentation: "everything you've grown lives in one folder. here is how to carry it." Data longevity is half engineering, half a promise stated out loud; making the guarantee legible turns a decade of accumulated entries into calm instead of anxiety.

---

## p2 â€” someday, gladly

### this feels like that night â€” [L] (engine-and-platform)
On-device embeddings (MiniLM via transformers.js in a worker) computed per entry and stored locally give the echo system a second sense: besides "one year ago today," it can surface "this feels like a night in march" â€” a semantically kindred old entry blooming translucently, plus one "kindred flower" link on reveal cards. Date-based echoes catch anniversaries; feeling-based echoes catch patterns, and seeing you've survived this exact feeling before is the deepest thing a journal can do â€” done locally, so it stays honest.

### does it still ache â€” [M] (emotional-depth) â€” depends on: memory echoes
When an on-this-day echo appears, an optional one-tap question: "does it still feel this way?" â€” softer / the same / sharper. Answers accumulate on the old entry, and a memory revisited as "softer" several times lets its flower's colors gently mellow â€” a visible record of healing. Never shown for entries marked as grief. Feelings have second lives, and letting the garden show healing as color is emotional depth no app has attempted.

### the compost â€” [M] (emotional-depth)
A special entry mode for things you need to let go of: write it, choose "give it to the soil," and after a short burial ceremony the text is irreversibly discarded server-side â€” only the date, mood vector, and a small patch of richer, darker earth remain, lending nearby flowers a subtle warmth. Some feelings need to be expressed and then released, not archived; making deletion a ceremony instead of a failure honors that.

### remembrance days â€” [M] (emotional-depth)
Private remembrance dates â€” a person, a loss, a before-and-after day. Each year on that date the garden dims for a few minutes at dusk, a single white flower opens in a quiet corner, and the editor offers one soft optional prompt: "you don't have to write. you can just be here." No journal app handles grief on its own terms; marking loss without demanding content is the gentlest thing the garden can do.

### walk a feeling â€” [M] (emotional-depth)
Choose one mood word and the camera takes a slow guided walk through every flower ever planted with it, oldest to newest, pausing at each with title and a one-line excerpt, ending on a single line: "wistful, seven times, across three years." Seeing one feeling's whole history as a physical path through your garden is a form of self-understanding no timeline list can give.

### voice notes remember their words â€” [L] (engine-and-platform)
Local transcription of voice notes â€” whisper wasm in a worker (or whisper.cpp server-side behind an env flag), run once after upload with overnight backfill â€” stores the transcript in attachment meta, indexes it into the existing FTS5 table, and shows it as faint toggleable text under the waveform. Voice notes are currently sealed to search, and audio formats rot; a whispered 3am note should still be findable and readable in 2036.

### old growth â€” [L] (engine-and-platform)
An import pipeline (owner-only settings page plus CLI) for Day One JSON, Journey, Diarium, and plain folders of dated markdown: each old entry maps date, text, and photos to a seeded FlowerDNA and plants backdated, arriving already at full bloom with the aged look â€” lean, deep colors â€” so the garden visibly has history the day you move in. Migration should feel like transplanting, not starting over.

### wintering â€” [M] (living-world) â€” depends on: living flowers
During real winter, mature flowers enter dormancy rather than perpetual bloom: petals fold slightly inward, colors deepen and desaturate a step, and on clear cold dawns a seeded frost rim traces each silhouette until mid-morning. Every flower fully reopens with spring â€” nothing is ever lost or penalized. A lifecycle stage beyond growth that honors rest: the garden models the gardener's own winters, quieter, not worse.

### the tree keeps the seasons â€” [M] (living-world) â€” depends on: tree of streaks
The streak tree follows the real calendar: pale buds in spring, full canopy in summer, amber leaves that detach and drift across the whole garden in autumn, bare branches holding snow in winter â€” with foliage color nodding to the month's dominant mood palette. The tree is the garden's oldest living witness; letting it visibly cycle makes long-term journaling legible as time passing rather than a counter going up.

### companion hybrids â€” [S] (guests-and-bonds)
Extend the existing 48h cross-pollination so it can occur between an owner flower and a companion flower, producing a hybrid carrying one palette gene from each and a distinct twin-stem marker named on the reveal card â€” mostly a relaxation of the author check plus one DNA marker. The rarest flowers in the garden become the ones two people made without meaning to.

### folded notes under stones â€” [M] (guests-and-bonds)
On a flower's reveal card, a guest can tuck one phrase chosen from a curated list of about twelve gentle sentences ("this one stayed with me," "thank you for keeping this"); it appears to the owner as a small folded paper under a stone near that flower, with the same anonymity and one-per-ip rules as dew. Later, postcard stamps can carry the flower's deep link so a mailed postcard can be answered with dew or a note â€” never a reply. One notch warmer than dew, still zero-identity and un-gameable: kindness enforced by vocabulary, not moderation.

### reading lamp mode â€” [M] (craft-and-design)
A small lamp toggle on any opened entry expands it into a full-page typographic view: single 65ch measure, drop cap, hanging punctuation, old-style figures, the entry's flower as a faint watermark, everything else dimming as if a lamp switched on over one page. Ships with a handcrafted @media print stylesheet â€” grayscale stipple flowers, no chrome, a small folio footer ("hikari.garden â€” kept, not posted"). Long entries â€” the hard days, the letters â€” deserve book-grade typography, and ctrl+p is the oldest export there is.

---

## p3 â€” wild dreams

### sealed at rest â€” [XL] (engine-and-platform)
Opt-in encryption of the intimate payloads â€” entry text, letters, voice notes, doodles, gratitude lines â€” under an argon2id passphrase-derived key held only in the session, while mood vectors, seeds, dates, and DNA stay plaintext so the garden still renders and flowers still grow without unlocking. Reading any words prompts a once-per-session soft unlock. It splits the garden into what it looks like and what it means â€” the app's guest/gardener boundary, expressed in cryptography.

### the standalone garden â€” [L] (longevity-and-memory) â€” depends on: the shoebox
The export zip includes a single self-contained viewer.html: no server, no network â€” it reads the bundled garden.json and attachments to render a read-only meadow and a simple canvas garden, flowers redrawn from their seeds via a bundled port of the DNA renderer. Double-click it in 2040 and the garden opens. True longevity means surviving the death of the app, the server, and the framework; a file that blooms anywhere a browser exists is the strongest guarantee possible.

### if the garden outlives me â€” [L] (longevity-and-memory)
A memorial provision in settings: the gardener writes instructions and sets a separate keeper passphrase whose holder can only place the garden into memorial mode â€” permanently read-only, perpetual gentle dusk, sealed letters honored until their dates, a final owner-written note shown once at the gate. No editing, no deleting, ever. A journal kept for decades will eventually be someone's inheritance; letting the gardener decide how it is held afterward is the most private-first feature imaginable.

### volume one â€” [XL] (longevity-and-memory)
The year renders to a print-ready book, generated fully offline server-side: cover bearing the year's rarest flower, entries typeset in the reading face with drop caps, flower sprites as pressed-flower plates, doodles as margin sketches, haiku section dividers, a climate appendix, folio numbers, a colophon. A printed annual volume is the ultimate longevity format and the most loving artifact a journal can produce â€” the garden, on a shelf, forever, the ultimate anti-feed object.

### sister gardens â€” [XL] (guests-and-bonds)
Two hikari instances pair by exchanging signed URLs (env-configured, mutual opt-in) and weekly send each other only an abstract climate â€” average mood vector, bloom count, current season â€” never text or entries; the sister garden appears as a distant hill whose tiny sky renders their weather. A round moon gate in the hedge shows their single most recent unveiled flower, and the owner can mail one flower's DNA seed â€” numbers only â€” to grow in the other garden's gifted-seed bed. Federation as weather, not content: exactly as social as hikari should ever get.

### a second garden â€” [L] (engine-and-platform)
Multi-garden as separate SQLite files (data/gardens/*.db) with shared code and per-garden theme seed: the owner names plots â€” a grief garden, a travel garden â€” and walks between them through a gate at the edge of the world, the camera panning past the fence as worlds crossfade. Each plot can take its own passphrase. Some feelings deserve their own soil, and keeping plots as whole separate worlds preserves one-garden intimacy inside each.

### weather you can feel â€” [L] (engine-and-platform)
The engine's first real fragment shaders, quality-gated to high tier and fully disabled under reduced motion: low ground fog at dawn that flowers poke through, heat shimmer on summer noons, refraction streaks during rain â€” and the pond upgraded from faked star dots to a true reflection of nearby flowers via RenderTexture with a ripple-displacement shader that reacts to rain and a passing cursor. Weather stops being particles on top of the scene and becomes air the garden sits inside, and every later visual dream rides on this infrastructure.

### pressed into film â€” [L] (engine-and-platform)
Deterministic replay rendered offscreen and encoded via WebCodecs: from the observatory, "press this year into film" â€” a downloadable minute of flowers blooming one after another across the seasons, the date whispered in a corner; from any reveal card, a six-second loop of that single flower growing from bud to full bloom. The timelapse already lives behind a debug flag; a moving picture the gardener can keep, or quietly send to one person, is the film sibling of postcards.

---

*editor's notes â€” notable merges: "the shoebox" absorbs "seed vault"; "the folded leaf" absorbs "resting soil"; "feeling anniversaries" absorbs "first blooms"; "amber" quietly covers "pentimento"; "the soil is healthy" absorbs "the annual checkup"; both "sit with this memory" drafts became one; "wintering" absorbs "frost on the petals"; "reading lamp mode" absorbs the print stylesheet; "volume one" absorbs the yearbook-export almanac; "sister gardens" absorbs "the moon gate" and "a seed in the mail"; "pressed into film" fuses "the year, in a minute" with "a bloom you can keep"; "weather you can feel" absorbs "the pond learns to reflect". Killed with respect: everything already shipped in v2, the on-device mood-suggestion model (even local, a model reading drafts bends the wheel's honest friction), duplicate cairns, and roughly fifty delights that lost on impact-per-effort â€” many will return when their season comes.*