# **👾 MASTER IMPLEMENTATION SPECIFICATION**

> **Status:** 📘 REFERENCE — all five phases shipped: build system and PWA shell, design tokens, domain types and option pools, the prompt compiler, SQLite-on-OPFS persistence (in a worker — see the note on §2.4 below) with its localStorage fallback, the Zustand stores Phase 3 lists (since joined by others — see below), the full component tree and app assembly, and the verification pass. Kept here as the durable blueprint the implementation is held to, not as open work.
>
> The places where the implementation knowingly departs from the text below, each verified in a real browser unless the entry says how else it was checked:
>
> - **§2.4 / Task 1.3.4 — SQLite cannot run on the main thread.** The SAH-pool VFS needs `FileSystemFileHandle.prototype.createSyncAccessHandle`, which browsers expose only inside a worker, so the database lives in `src/db/sqliteWorker.ts` behind a message bridge rather than being opened in the page.
> - **The atlas calculator has no power-of-two check**, wherever the text below asks for one — the
>   file trees' "PO2 calculations" and "PO2 grid visualizer", Task 2.3's "PO2 compliance checks", and
>   §4.4's "PO2 VRAM status badge". Every canvas size §4.4 itself offers is a power of two, so the
>   check could not fail: it read "✓ Power of 2 compliant" for every configuration the app can reach,
>   and stated no VRAM. The size list is now the closed union the arithmetic is defined over, and the
>   badge's place is taken by the two answers it was standing in for — whether the studio's target
>   component size fits the cell this texture affords, and what the texture actually costs in
>   graphics memory.
> - **The grid visualiser is not interactive**, where §4.4 asks for an "interactive hover grid
>   visualizer". Hovering a cell reported its slot number, row and column, and the row and column half
>   of that is a promise this app cannot keep. The compiled prompt fixes the *order* — §9 asks for the
>   components "in the reading order fixed by section 4" — but never the grid's shape: it names no
>   dimensions anywhere, and where a companion component map is emitted at all, §10 has the model
>   report back the rows and columns it chose rather than being handed them. The calculator's own grid comes
>   from `ceil(sqrt(count × bias))`, so the readout invited a reader to look for part #12 at row 2,
>   column 4 of a sheet whose rows were never that wide. The drawing stays, because the shape of the
>   waste is the one thing the metric tiles cannot state; the hover readout is replaced by a
>   filled/empty count in the heading, which is text rather than a pointer-only affordance.
> - **§2.4 — `prompt_history` carries two more columns than the DDL here lists** (`subject_json`, `output_json`). Without them the drawer's "one-click restore" in §4.4 cannot exist: the compiled prompt is a one-way rendering of the studio state, so the state has to be stored alongside it. A row whose stored payloads are missing or unreadable restores to its category's defaults rather than being dropped, because the prompt text is still worth keeping.
> - **Task 1.3.2 — `registerType` is `'prompt'`, not `'autoUpdate'`** (issue #369). `autoUpdate` reloads every open tab the moment any tab installs a new build, and much of what a reader is doing is only on screen: the sheet in the Quantise tab, its palette lock and sprite names, and every undo history. A new build now waits until the reader starts it from a notice under the header, a tab that did not start it is told rather than reloaded, and the service worker keeps a superseded build's precache while a window that booted from it is still open.
> - **Task 2.2 — `gold` is `#d4af37`, not `#f59e0b`** (issue #441). The value the text below gives `gold` is the amber the map also gives `amber`, so the two words previewed as one colour, and `tan` shared `bronze`'s orange the same way. Every name in `COLOR_HEX_MAP` now paints a value of its own, which `src/constants/colors.test.ts` enforces: `gold` takes the metallic gold the option pools write beside “Legendary Gold”, and `tan` the pale brown CSS names. Checked by that test rather than in a browser.
> - **Tasks 2.2 and 2.3, and §4.3's `TargetModelSelector` — the target models are a different roster.** The text below names `GOOGLE_IMAGEN_3` and `DALLE_3`, with an Imagen 3 prefix and a DALL-E 3 prefix, and pins Midjourney at `--v 6.1 --style raw`. Neither Imagen nor DALL-E is a target. The roster in `TARGET_MODELS` (`src/constants/models.ts`) keeps Generic, ChatGPT (the text's “ChatGPT 5.6 Sol”, named for the surface since GPT-6 replaced it there on 7 October 2026), Midjourney and Stable Diffusion, and adds two Gemini image models (Nano Banana 3 and Nano Banana Pro), Seedream, Qwen-Image, two Flux targets (open weights and the BFL API) and GPT Image. Midjourney is pinned by `MIDJOURNEY_VERSION` (V9 since 22 December 2026) and is the one target that is not handed the specification: V9 reads 4,096 characters, so `midjourneyBrief` writes it a description of the sheet at that length, ended by its flags. Each entry that names a model is checked against its vendor's own documentation rather than in a browser, and the comments beside it cite the pages or record where a vendor publishes none — Generic names no model, and Stable Diffusion's weights have no vendor page, so its prompt syntax cites a front end's. Do not restore a target this text names and the roster dropped, or treat one it adds as unauthorised: the roster follows the generators a reader can use today.
>
> The app has since grown past this blueprint, and the places it has are recorded here so a reader is not left comparing the tree against a document that predates them. Four of them — the `quantise` view, reading images, the sheet splitter and the component budget — came off [baseline-prompt-new.md](baseline-prompt-new.md) §10's follow-up list rather than the phases above, and that list is now closed; the rest is growth §10 never anticipated either:
>
> - **A fifth view, `projects`**, and the container every saved preset now belongs to. This document's §2.4 stores a reader's own archetypes as one flat collection, which is right for a handful and unusable for somebody working on two games at once: a search is through both, and nothing says which preset was for which. A project is a name, a sentence and a **GUID that never changes**, in a `projects` table, and both saved collections carry a `project_id` referring to it — so a project can be renamed freely without any reference going stale. Three things follow that the phases above do not describe: saving moved off the Presets tab, which is now the built-in library alone, and into the Studio and the Quantise tab beside the configuration each of them saves; deleting a project deletes what is filed in it, in one transaction; and the two preset packs became one **library pack** carrying the projects and both collections together, because a preset naming a project the file does not hold describes a library that cannot be assembled. Every save is filed under the `Default` project until the reader chooses otherwise, and that project cannot be deleted.
> - **A fourth view, `quantise`**, alongside the studio, presets and architecture tabs this document describes — grid alignment and palette reduction applied to the image a model returned, in `src/components/quantise/` and `src/utils/`. Plan: [done/post-generation-quantisation.md](done/post-generation-quantisation.md).
> - **The app reads images**, which §2 of this document never contemplated: `src/hooks/useImageFile.ts` decodes a dropped, chosen or pasted file to `ImageData` in the tab. Nothing is uploaded, and the no-outbound-request rule is unchanged. Besides the quantiser, `IdentityPaletteCapture` in the studio uses it to read an accepted sheet's palette into the identity lock.
> - **A sheet splitter** (`SheetSplitModal`), turning one N-direction rig request into N single-direction runs sharing an identity lock — a third overlay beside the atlas calculator and history drawer.
> - **A component budget** on `OutputConfig`, reported when a sheet outgrows it — against the sheet the studio is configured to, and on each row of the split drawer, because the sheets of a series carry different parts of one inventory and only one of them may be over — and deliberately absent from the compiled prompt.
> - **A preset says what it is for.** `PresetArchetype` carries a `description` beside the five fields Task 2.1 lists — a sentence the card leads with, the search matches on, and the save panel lets a reader write. A built-in library that runs to scores of presets is not navigable by name and settings alone: neither says why you would reach for one. It is required on the type and empty only on a preset of the user's own, so `custom_presets` carries a matching `NOT NULL` column that §2.4's table does not describe.
> - **A machine to draw for, and a palette to draw it in** — two further `OutputConfig` fields this document never contemplated, in `src/constants/hardware/` and `src/constants/palettes/`. The first is the Output Configuration panel's template dropdown: choosing the Game Boy, the Mega Drive, the C64 or one of fifteen others writes the render settings that machine's artwork actually used, and puts its display, and whatever tile grid and sprite limits it had, into §2 of the prompt. The second makes palettes first-class — a fixed list of colours or a machine's bits-per-channel colour space — which the prompt states in full and the Quantise tab maps a returned sheet onto, superseding the `PALETTE_LIMIT` budget §2 of this document specifies wherever one is pinned. Its `CUSTOM` member is the reader's own colours rather than a machine's, carried on `OutputConfig.customPalette` and loaded from the three forms a palette leaves this app as — a swatch picture, a `.gpl` or a pasted hex list. Once loaded it behaves as a machine's list does everywhere, and a preset or a restored history row carries it, so the row recompiles the prompt it recorded.
> - **The artwork leaves as assets, not only as a picture.** The Quantise tab's download offers four formats where this document contemplates none: the sheet as an indexed PNG, an `.aseprite` document, a **sprite pack** — a ZIP holding the sheet, one PNG per piece the sheet resolved to, and a manifest — and that **manifest** on its own as JSON. The manifest states each sprite's rect and duplicate link in the written file's own pixels, and names the pieces from the prompt's own inventory: section 4 fixes the reading order, so the *n*th sprite is the *n*th component. Every inventory line therefore carries a `label` and, where its components are told apart by what they are rather than by where they sit, a `parts` list naming each of them (`src/types/components.ts`) — which `componentSlots` expands into one name per component, so a fifteen-piece character rig cuts out as `04-left-upper-arm.png` rather than `04-left-arm-1.png`. It states a pivot too, and says which it is: the bottom-centre default rather than a measurement, the anchor the reader named where they asked for a cell, or the centre of the tile square a placement sheet's piece was drawn against, and the sheet record carries the rig that was asked for so a consumer can tell whether that default is a starting point or a number to replace — together with the whole rig contract on the sheet that draws the rig’s pieces, wherever one was loaded, so an importer can refuse a pack drawn against a different rig, or against an older revision of one, rather than place every piece in the model’s own proportions and report nothing. The two describing formats also cut every sprite into a **fixed cell** rather than into its own bounding box, at that stated anchor, because a rig importer of cut-out pieces declares one slot size per piece and refuses artwork that does not match it (`src/types/spriteCell.ts`); the cell is a canvas the sprite's box is laid on rather than a wider cut of the sheet, and by default a sprite larger than it refuses the download rather than being resampled. A painted sheet — one read at a pixel grid of 1 — may instead take a **fit that resizes** (`SpriteFit`): every sprite scaled by one factor that makes a step of the sheet's grid one cell, for isolated marks, or each sprite's centred square resized to fill the cell, for full-bleed squares. The resample averages exactly the area each new pixel covers (`resampleArea`), runs on the quantised sheet so the palette is still chosen from the whole sheet at full size, and maps every resized pixel back onto the colours that sheet holds wherever a palette step decided them, so a sprite file holds no colour the sheet beside it does not; a sheet with a pixel scale above 1 is always placed as drawn. An icon set's overlay sheet takes a fourth fit, **Keep place** (`IN_PLACE`), and no other: its prompt lays one piece to a cell at its place on the icon (`SheetPlan.placement`), the tab reads the cells from the gaps between the pieces (`cellLattice`), joins the fragments of one cell into one piece and names each piece for its cell, and lays each piece's box against its cell's tile square, centred in the file and scaled onto its shorter side, or on a sheet with a pixel scale kept at its drawn size — the square measured from the veil and centred where the pieces drawn to the whole tile put the squares, or, for one of those pieces, its own box squared — so a corner badge leaves as a 128 × 128 file with the badge in its corner and a pivot at the tile's centre; a piece a sixteenth of the tile or less past its square or its file is kept, clipped at the file’s edge, and one further past either, or a sheet whose cells cannot be read, refuses the download by name. The manifest states each sprite's placement — the region cut from the sheet and the rectangle it is drawn into — and the fit beside the cell. The names are attached only where every inventory name is taken by exactly one piece, and the reader decides what a piece is: the Sprites panel lists every sprite the sheet broke into, and each can take an inventory name, be left out of the download, or be joined to another so the two are written as one piece. The preview labels each sprite with the name it will be written as, before any download. A count alone could not make that judgement — a sheet that drew the right arm before the left has the right number of pieces and the wrong name on both — so the manifest records which of the three routes named it: the reading order the prompt fixes, the cell a placement sheet's piece was found in, or the reader's own assignment.
> - **The prompt can be written against an engine's own rig.** `OutputConfig` carries a `rigContract` — a versioned JSON document an engine's rig tooling exports, loaded as a local file in the studio and read by `parseRigContract`. Where one is loaded on the sheet whose inventory *is* a rig, section 4 lists the engine's own piece names, section 5 states each piece's size within the assembled frame along with its joint end and pivot, and section 2's assembled size and the native grid come off the frame rather than off a size typed by hand. It is the first field in this document's §2.2 configuration that the reader does not compose: every other one is a choice between values this app offers, and this is a measurement another program published. Nothing is uploaded — the file is read in the tab, as an image is. A contract also reaches the configuration without a file: the built-in `Unsung Saviour — Character rig` preset ships a transcription of that game's exported document, so that preset compiles a prompt carrying the geometry, and so applying *it* does not silently clear a contract the reader had loaded — every other preset carries none and does clear one, which is what a preset replacing the whole configuration means. The shipped copy cannot know when its rig moved, so `isShippedRigContract` tells the two apart under the control and an export loaded over it wins. Plan: [done/rig-contract-import.md](done/rig-contract-import.md).
> - **A Settings dialog**, opened from the header's far right — another overlay §4.4 never lists. It holds the reader's preferences about the app itself rather than about a sheet: the accent colour, motion, the ambient backdrop and the view the app opens on. `useSettingsStore` keeps them in an `app_settings` table that §2.4's DDL does not describe, apart from `useUIStore`, because a preference outlives the tab and the shell state is meant to be forgotten with it.
> - **More stores than Phase 3 lists, one per concern.** Phase 3's stores are all still there, and the growth recorded here brought its own: projects, quantisation with its Auto tuning and its saved dials, the Sprites panel, sheet downloads, the library pack, each project's icon library, which collapsible sections are open, the settings, and the studio session — the category, subject and output configuration kept between visits in a `studio_session` table, so closing the tab no longer loses a configuration nobody saved. `src/stores/` is the list; the saved dials are the `quantise_presets` table, which §2.4 does not describe either.
> - **An icon set is a list the reader picks, drawn at most sixteen to a sheet.** ICON's sheet used to ask for twelve icons the generator chose, beside the overlay pieces. A subject of that category now carries an icon roster (`SubjectDefinition.icons`) ticked in the studio’s *Icons on this set* section and its icon catalogue dialog from a catalogue of game roles — each written once per family of world, so a minor healing consumable is a small red potion in a fantasy set and a stim-pack auto-injector in a cyberpunk one (`src/constants/iconCatalogue/`) — and the series is the roster cut as evenly as it allows into sheets of at most sixteen, then the overlay sheets drawn to match them — the overlay library and the reader's *Extra Overlay Pieces* cut as evenly into as many sheets of sixteen cells as they fill, each piece in its own cell at its place on the icon, inside a tile square section 2 states at one exact share of the cell on every sheet of the set (`TILE_SHARE`), every icon a named slot and so a named file in the sprite pack. A series is therefore a function of the subject as well as of the facings (`SeriesFor`), the roster travels inside `subject_json` on both storage backends, and ICON is drawn on a square canvas alone (`categoryAspectRatios.ts`). The roster also carries the set's look: a full-bleed square painted edge to edge with its own backdrop, for an interface that draws the frame, or the subject alone on the key colour. A full-bleed sheet declares its backdrop (`SheetPlan.backdrop`), and section 0 then hands the backdrop to the component and only the gutters between squares to the key. Every spell and ability belongs to one of eight damage schools (`DAMAGE_SCHOOL_DEFINITIONS`), and its inventory line closes on the school’s name in the subject’s world and its one colour by hex, held clear of every background key and of the other schools. Where the catalogue holds nothing a game needs, the reader writes an icon of their own — a role, a kind, a look in their own words — which joins the roster as a named slot at the end of its kind’s shelves and compiles exactly as a catalogue entry does, refused at intake where its text would break a section citation or its slot name another sprite already answers to (`checkCustomIcon`). Such an icon is one drawing, a toggle drawn in two states, or a family of two to eight variants of one design — a small, a standard and a large dose of one potion — written once with a name and an optional phrase per member, kept on one sheet, and named `<role>-<member>` per drawing ([done/icon-variant-families.md](done/icon-variant-families.md)). Each project keeps a library of those icons in a `custom_icon_entries` table that §2.4's DDL does not describe — on both backends, deleted with its project and carried by the library pack — so an icon written once is ticked again in the project's later sets; a set holds its own copy, so a saved preset or history entry keeps the prompt it had. The icon sets' presets state 128 × 128 px a component, and the Quantise tab's resizing fits are how a painted set drawn at 230 to 380 pixels a tile leaves at that size. Plan: [done/icon-catalogue.md](done/icon-catalogue.md).

## **Project: spriteGubbins — Vite \+ React \+ TypeScript \+ PWA \+ SQLite**

**Target AI Engine:** Claude Opus 5 / Claude Code / Cursor / Windsurf  
**Repository Architecture:** Production-Grade Modular PWA (Vite \+ React \+ TS)

## **📋 EXECUTIVE OVERVIEW & GOALS**

You are acting as a **principal software engineer** tasked with migrating **spriteGubbins** from a single-file HTML application (index.html) into a modular, production-ready Progressive Web Application (PWA) built with **Vite**, **React 18/19**, **TypeScript**, **Tailwind CSS**, **Zustand**, and browser-embedded **SQLite WASM** with Origin Private File System (OPFS) persistence.  
This document serves as your **Master Blueprint**. You must read and internalize this document, then execute the implementation sequentially across **Phase 1 through Phase 5**.

## **🛡️ CRITICAL ARCHITECTURAL GUARDRAILS & SYSTEM LAWS**

You must strictly adhere to the following principles throughout all phases:

### **1\. Structural & File Bounding Laws**

> * **NO Monolithic Files:** Target file length is **\< 150 lines**. Never create large multi-responsibility files.  
> * **NO God Objects / God Components:** Every UI component, utility function, custom hook, store, and type definition MUST reside in its own dedicated file.  
> * **Strict Separation of Concerns (SoC):**  
  * **Domain & Compiler Logic** ![][image1] src/utils/  
  * **State Management** ![][image1] src/stores/  
  * **Database Persistence** ![][image1] src/db/  
  * **UI Primitives** ![][image1] src/components/common/  
  * **Studio Panels** ![][image1] src/components/studio/  
  * **Modals** ![][image1] src/components/modals/

### **2\. Zero-Truncation & Completeness Mandate**

> * **NEVER** write // TODO: add remaining fields, /\* rest of options here \*/, or stubbed function bodies.  
> * All 5 category definitions (CHARACTER, CREATURE, OBJECT, ITEM, BUILDING), all field option arrays (80+ items), tooltips, and compiler rules MUST be completely migrated with 100% fidelity.

### **3\. Strict Adherence to YAGNI & DRY**

> * **YAGNI (You Aren't Gonna Need It):** Build only what is specified in this document. Do not invent speculative abstractions, unused wrapper hooks, factory functions, or unrequested features.  
> * **DRY (Don't Repeat Yourself):** Re-use atomic UI components (ComboBox, Tooltip, ColorSwatch, Badge) and share strict global TypeScript interfaces.

## **🚫 AI ANTI-PATTERN & JUNIOR-CODE BAN LIST**

You are explicitly forbidden from introducing the following AI-generated code flaws and junior anti-patterns:

> 1. **NO "State Mirroring" / Syncing Derived State via useEffect:**  
   * **WRONG:** Using useState \+ useEffect to calculate word counts, token estimates, or compiled prompts when source state changes.  
   * **RIGHT:** Derive values directly during render or wrap expensive calculations in useMemo. Never trigger unnecessary secondary re-renders.  
> 2. **NO "Trust Me" Type Casts or Lint Suppressors:**  
   * **WRONG:** Using as any, as unknown as Type, ts-ignore, eslint-disable, or @ts-nocheck to force code to pass compilation or linting.  
   * **RIGHT:** Write type-safe code using type guards, narrow union types, and valid interfaces. Fix underlying architectural issues rather than silencing the compiler.  
> 3. **NO Fire-and-Forget Async Logic:**  
   * **WRONG:** Using Array.prototype.forEach with async callbacks, or leaving promises floating without .catch() or try/catch in event handlers.  
   * **RIGHT:** Use for...of loops, Promise.all, or explicit async/await blocks with complete error handling.  
> 4. **NO Unhandled Side-Effects or Missing Cleanup:**  
   * **WRONG:** Registering window listeners, timers, or worker callbacks inside useEffect without returning cleanup/abort functions (causes memory leaks and double-invocation bugs in React 18/19 Strict Mode).  
   * **RIGHT:** Always return explicit cleanup functions and pass AbortSignal to asynchronous calls where applicable.  
> 5. **NO Unsafe Array Indexing (noUncheckedIndexedAccess Violation):**  
   * **WRONG:** Accessing array\[0\].property directly assuming the element always exists.  
   * **RIGHT:** Always handle potential undefined array bounds (e.g., array\[0\]?.property ?? fallback).  
> 6. **NO Prop-Drilling When Global Stores Exist:**  
   * **WRONG:** Passing state or dispatch handlers down through 3 or more component levels when Zustand stores are available.  
   * **RIGHT:** Components must consume Zustand state directly using atomic, fine-grained selectors (e.g., const category \= useSubjectStore(s \=\> s.category)).  
> 7. **NO "Abstraction Soup" / Premature Wrappers:**  
   * **WRONG:** Creating redundant custom hooks that merely wrap a single useState, or writing multi-layered factory functions for simple utility transforms.  
   * **RIGHT:** Keep utility functions pure, simple, and flat in src/utils/.  
> 8. **NO Hardcoded Magic Values:**  
   * **WRONG:** Scattering magic string identifiers or dimension values ("CORE\_DIRECTIONAL\_VARIANTS", \#060911, 2048\) throughout UI component files.  
   * **RIGHT:** Keep all constants in src/constants/ and import them cleanly.

## **🏗️ TARGET PROJECT DIRECTORY STRUCTURE**

You will construct the repository following this exact structure:  
spriteGubbins/  
├── public/  
│   ├── favicon.ico  
│   ├── icon-192.png  
│   └── icon-512.png  
├── index.html  
├── package.json  
├── tsconfig.json  
├── vite.config.ts  
├── tailwind.config.js  
├── postcss.config.js  
├── eslint.config.js  
└── src/  
    ├── main.tsx  
    ├── App.tsx  
    ├── index.css  
    ├── vite-env.d.ts  
    ├── types/  
    │   ├── subject.ts              \# Category & field interfaces  
    │   ├── output.ts               \# Output technical options & TargetModel types  
    │   ├── preset.ts               \# Archetype preset interfaces  
    │   ├── atlas.ts                \# Atlas grid & GPU VRAM metrics types  
    │   └── history.ts              \# SQLite prompt history log types  
    ├── constants/  
    │   ├── colors.ts               \# COLOR\_HEX\_MAP lookup table  
    │   ├── categories.ts           \# Full CATEGORY\_OPTIONS pool with all tooltips  
    │   ├── models.ts               \# TARGET\_MODELS config & prompt wrappers  
    │   └── presets.ts              \# PRESETS built-in defaults array  
    ├── utils/  
    │   ├── colorParser.ts          \# parseColorFromText helper  
    │   ├── atlasCalculator.ts      \# PO2 calculations, grid layout, JSON metadata  
    │   └── promptCompiler.ts       \# Modular prompt compiler (ChatGPT 5.6 Sol, MJ, SD, etc.)  
    ├── db/  
    │   ├── database.ts             \# SQLite WASM initialization & OPFS setup  
    │   └── schema.ts               \# DDL queries for prompt\_history & custom\_presets  
    ├── stores/  
    │   ├── useSubjectStore.ts      \# Category selection & field state store  
    │   ├── useOutputStore.ts       \# Technical output & target model store  
    │   ├── usePresetStore.ts       \# Built-in & SQLite custom preset store  
    │   ├── useHistoryStore.ts      \# SQLite prompt log history store  
    │   └── useUIStore.ts           \# Navigation tab, modals, toasts & PWA prompt store  
    └── components/  
        ├── common/  
        │   ├── ColorSwatch.tsx     \# Live hex/name visual color circle  
        │   ├── Tooltip.tsx         \# Accessible hover guidance tooltip  
        │   ├── ComboBox.tsx        \# Unfiltered combobox with chevron & swatches  
        │   ├── Badge.tsx           \# Status & tag badge component  
        │   └── Toast.tsx           \# Animated toast notification banner  
        ├── studio/  
        │   ├── CategorySelector.tsx\# Category tab/dropdown selection  
        │   ├── SubjectForm.tsx     \# Form rendering ComboBoxes for category fields  
        │   ├── OutputConfig.tsx    \# Resolution, outline, lighting & mode controls  
        │   ├── TargetModelSelector.tsx \# Target AI dropdown (Sol, MJ, SD, etc.)  
        │   └── PromptPreview.tsx   \# Realtime prompt box, word/token count, copy/download  
        ├── modals/  
        │   ├── AtlasCalculatorModal.tsx \# Interactive PO2 grid visualizer & JSON exporter  
        │   └── HistoryModal.tsx    \# SQLite prompt version history drawer  
        ├── tabs/  
        │   ├── PresetsTab.tsx      \# Grid of built-in & SQLite custom presets  
        │   └── SpecTab.tsx         \# Technical architecture documentation view  
        └── layout/  
            ├── Header.tsx          \# Logo, navigation, atlas calc CTA, copy prompt CTA  
            └── PWAInstallBanner.tsx\# Desktop/Mobile PWA native install CTA

## **📦 REQUIRED NODE DEPENDENCIES & TSCONFIG**

### **Dependencies**

> * react: ^18.3.0 (or ^19.0.0)  
> * react-dom: ^18.3.0 (or ^19.0.0)  
> * zustand: ^4.5.0  
> * @sqlite.org/sqlite-wasm: ^3.45.0  
> * lucide-react: ^0.350.0  
> * clsx: ^2.1.0  
> * tailwind-merge: ^2.2.0

### **Dev Dependencies**

> * vite: ^5.2.0  
> * @vitejs/plugin-react: ^4.2.0  
> * vite-plugin-pwa: ^0.19.0  
> * typescript: ^5.4.0  
> * @types/react: ^18.2.0  
> * @types/react-dom: ^18.2.0  
> * @types/node: ^20.11.0  
> * tailwindcss: ^3.4.0  
> * postcss: ^8.4.0  
> * autoprefixer: ^10.4.0  
> * eslint: ^9.0.0  
> * @eslint/js: ^9.0.0  
> * typescript-eslint: ^8.0.0  
> * globals: ^15.0.0  
> * eslint-plugin-react-hooks: ^4.6.0  
> * eslint-plugin-react-refresh: ^0.4.5

### **Strict Compiler Flags (tsconfig.json)**

{  
  "compilerOptions": {  
    "target": "ES2022",  
    "useDefineForClassFields": true,  
    "lib": \["ES2022", "DOM", "DOM.Iterable"\],  
    "module": "ESNext",  
    "skipLibCheck": true,  
    "moduleResolution": "bundler",  
    "allowImportingTsExtensions": true,  
    "resolveJsonModule": true,  
    "isolatedModules": true,  
    "noEmit": true,  
    "jsx": "react-jsx",  
    "strict": true,  
    "noUnusedLocals": true,  
    "noUnusedParameters": true,  
    "noFallthroughCasesInSwitch": true,  
    "noUncheckedIndexedAccess": true,  
    "exactOptionalPropertyTypes": true  
  },  
  "include": \["src"\]  
}

## **⚡ SEQUENTIAL EXECUTION ROADMAP**

Execute the following 5 phases sequentially. Complete each phase fully before moving to the next.

### **PHASE 1: Scaffold Environment, Build System, PWA Headers & Styling**

#### **Task 1.1: package.json**

Create package.json with all required dependencies, scripts (dev, build, lint, preview), and "type": "module".

#### **Task 1.2: tsconfig.json & vite-env.d.ts**

Configure strict TypeScript targeting ES2022 with strict: true, noUncheckedIndexedAccess: true, and exactOptionalPropertyTypes: true.

#### **Task 1.3: vite.config.ts**

Configure Vite with:

> 1. @vitejs/plugin-react  
> 2. VitePWA plugin:  
   * registerType: 'autoUpdate'  
   * Manifest: name: "spriteGubbins", short\_name: "Gubbins", theme\_color: "\#060911", background\_color: "\#060911", display: "standalone", icons (192x192, 512x512).  
> 3. **COOP/COEP Headers (CRITICAL FOR SQLITE WASM OPFS):**  
>    Configure server response headers in configureServer and configurePreviewServer:  
   * Cross-Origin-Opener-Policy: same-origin  
   * Cross-Origin-Embedder-Policy: require-corp  
> 4. **WASM Optimization:** Add @sqlite.org/sqlite-wasm to optimizeDeps.exclude.

#### **Task 1.4: Tailwind & PostCSS**

> 1. Create postcss.config.js with tailwindcss and autoprefixer.  
> 2. Create tailwind.config.js incorporating the custom dark palette (foundry-900: \#060911, foundry-800: \#0f172a, foundry-700: \#1e293b, neon, gold, emerald, rose accents) and JetBrains Mono/Inter font families.  
> 3. Create src/index.css containing @tailwind directives, .bg-grid-pattern, custom scrollbar rules, and keyframe animations (fadeIn, pulseGlow, floatOrb, shimmer).

#### **Task 1.5: ESLint 9 Flat Config (eslint.config.js)**

Create eslint.config.js using modern ESLint 9 Flat Config (typescript-eslint, eslint-plugin-react-hooks, globals.browser).

### **PHASE 2: Domain Types, Constants, Utilities & Browser SQLite WASM Layer**

#### **Task 2.1: Domain Type Interfaces (src/types/)**

> * subject.ts: SubjectCategory (CHARACTER | CREATURE | OBJECT | ITEM | BUILDING), FieldOption, SubjectDefinition (record of field keys to string values).  
> * output.ts: DirectionalMode, SurfaceDetail, ResolutionProfile, PaletteLimit, OutlineStyle, LightingModel, AspectRatio, TargetModelId, OutputConfig.  
> * preset.ts: PresetArchetype (id, name, category, subject, output, isCustom?).  
> * atlas.ts: AtlasConfig, AtlasMetrics, EngineMetadataJSON.  
> * history.ts: PromptHistoryLog (id, category, promptText, createdAt, wordCount, modelUsed).

#### **Task 2.2: Constants Pool (src/constants/)**

> * colors.ts: Export COLOR\_HEX\_MAP mapping 30+ color names to hex codes (cyan: \#06b6d4, gold: \#f59e0b, emerald: \#10b981, etc.).  
> * categories.ts: Export CATEGORY\_OPTIONS for all 5 categories (CHARACTER, CREATURE, OBJECT, ITEM, BUILDING). Include **ALL 16 fields per category**, complete option arrays, and detailed tooltips. Do NOT omit any field or option.  
> * models.ts: Export TARGET\_MODELS array with descriptions for GENERIC, CHATGPT\_5\_6\_SOL, MIDJOURNEY, STABLE\_DIFFUSION, GOOGLE\_IMAGEN\_3, DALLE\_3.  
> * presets.ts: Export built-in PRESETS array (Cyberpunk Katana, Sci-Fi Marine, Dungeon Knight, Creature Drone, Control Console, Ramen Kiosk).

#### **Task 2.3: Pure Utility Functions (src/utils/)**

> * colorParser.ts: parseColorFromText(text: string): string | null (parses direct \#HEX or maps name via COLOR\_HEX\_MAP).  
> * atlasCalculator.ts: Pure functions calculating cell sizes, usable bounds, PO2 compliance checks, grid dimensions (![][image2]), and JSON engine metadata formatting for Godot/Unity/PixiJS.  
> * promptCompiler.ts: Pure function generatePrompt(category, subject, output): string:  
  * Component count calculations (![][image3] parts \+ extra anatomy segments).  
  * Target model wrapping logic (ChatGPT 5.6 Sol reasoning contracts & verification flags, Midjourney flags \--v 6.1 \--style raw, Stable Diffusion negative prompt block, Imagen 3 prefix, DALL-E 3 prefix).

#### **Task 2.4: Browser SQLite WASM & OPFS Layer (src/db/)**

> * database.ts & schema.ts: Initialize @sqlite.org/sqlite-wasm.  
> * DDL Schema:  
  * Table prompt\_history: (id TEXT PRIMARY KEY, category TEXT, prompt\_text TEXT, created\_at INTEGER, word\_count INTEGER, model\_used TEXT)  
  * Table custom\_presets: (id TEXT PRIMARY KEY, name TEXT, category TEXT, subject\_json TEXT, output\_json TEXT, updated\_at INTEGER)  
> * Provide helper methods for insert, select, delete, and query with proper error handling and fallback to localStorage if WASM OPFS is blocked in specific browser environments.

### **PHASE 3: Zustand State Stores (src/stores/)**

Create 5 modular, independent Zustand stores:

> 1. useSubjectStore.ts:  
   * State: category: SubjectCategory, subject: SubjectDefinition.  
   * Actions: setCategory(cat), setField(key, value), randomizeSubject(), resetSubject().  
> 2. useOutputStore.ts:  
   * State: output: OutputConfig.  
   * Actions: setOutputField(key, value), setOutputConfig(config).  
> 3. usePresetStore.ts:  
   * State: customPresets: PresetArchetype\[\], isExporting: boolean.  
   * Actions: loadPreset(preset), saveCustomPreset(name), deleteCustomPreset(id), exportPresetsJSON(), importPresetsJSON(file).  
> 4. useHistoryStore.ts:  
   * State: historyLogs: PromptHistoryLog\[\], isLoading: boolean.  
   * Actions: addLog(log), fetchHistory(), clearHistory().  
> 5. useUIStore.ts:  
   * State: activeTab: 'studio' | 'presets' | 'spec', toastMessage: string | null, isAtlasModalOpen: boolean, isHistoryModalOpen: boolean, deferredPWAInstallPrompt: any.  
   * Actions: setActiveTab(tab), showToast(msg), toggleAtlasModal(), toggleHistoryModal(), setInstallPrompt(prompt).

### **PHASE 4: UI Components & Main Application Assembly**

Decompose the UI into clean, single-responsibility components (\<150 lines target per file):

#### **4.1 Common Primitives (src/components/common/)**

> * ColorSwatch.tsx: Visual circle rendering parsed color hex.  
> * Tooltip.tsx: Floating info guidance card with ⓘ hover trigger.  
> * ComboBox.tsx: Accessible input field with dropdown chevron displaying all preset options, live color swatches, and filtered/unfiltered typing support.  
> * Badge.tsx: Styled chip component for tags and status indicators.  
> * Toast.tsx: Animated floating toast banner.

#### **4.2 Layout Components (src/components/layout/)**

> * Header.tsx: Sticky navigation bar with logo badge, studio/presets/spec tab switchers, Atlas Calc trigger, History Drawer trigger, and Copy Prompt CTA.  
> * PWAInstallBanner.tsx: Native app installation prompt banner.

#### **4.3 Studio View Components (src/components/studio/)**

> * CategorySelector.tsx: Category selector with tooltips.  
> * SubjectForm.tsx: Form rendering ComboBoxes for category fields with 🎲 Randomise CTA.  
> * OutputConfig.tsx: Dropdown controls for Directional Coverage, Surface Detail, Resolution, Palette, Outline, Lighting, Aspect Ratio.  
> * TargetModelSelector.tsx: Target AI Model dropdown (ChatGPT 5.6 Sol, Midjourney v6.1, SD/Flux, Imagen 3, DALL-E 3, Generic).  
> * PromptPreview.tsx: Constrained scrollable prompt display box with real-time word count, token estimation, auto-sync badge, copy prompt CTA, and download .md CTA. (Derive counts during render or useMemo — NO useEffect state syncing\!).

#### **4.4 Modals (src/components/modals/)**

> * AtlasCalculatorModal.tsx: Interactive atlas resolution selector (![][image4] to ![][image5]), cell padding selector, PO2 VRAM status badge, interactive ![][image2] hover grid visualizer, and Copy Atlas Engine Spec JSON button.  
> * HistoryModal.tsx: Slide-over drawer displaying SQLite prompt history with search, model badges, timestamp formatting, and one-click restore.

#### **4.5 Navigation Views (src/components/tabs/)**

> * PresetsTab.tsx: Responsive grid of built-in and user custom presets, custom preset creator form, and JSON import/export CTAs.  
> * SpecTab.tsx: Interactive technical documentation view describing the architecture.

#### **4.6 Entry Assembly (src/App.tsx & src/main.tsx)**

> * App.tsx: Top-level composition assembling Header, PWA banner, active tab view, modals, and Toast. Registers PWA install event listener. Automatically logs generated prompts to SQLite when copied.  
> * main.tsx: React DOM root mounting with PWA service worker registration (virtual:pwa-register).

### **PHASE 5: Verification, Quality Audit, Linting & Build Test**

Execute the following verification commands to ensure zero errors:

> 1. **Type Check & Linting:**  
>    npm run lint

>    *Must complete with 0 ESLint errors and 0 TypeScript compiler errors.*  
> 2. **Production Build Slicing:**  
>    npm run build

>    *Must output optimized production bundle in dist/ with valid service worker manifest.*

## **🎯 BEGIN EXECUTION**

Read Phase 1 through Phase 5, then start Phase 1\. Build out the files systematically, adhering strictly to all architectural guardrails and anti-pattern bans.

### The prompt template has been superseded

The template specified in Phase 2 of this document is **v1**. It has been replaced, after Phases 1–4
shipped, by a v2 that the code now emits. The compiler architecture, the subject keys and the
category set are unchanged; the compiled template text, the parameter set and the model wrappers
are not.

- **[baseline-prompt-new.md](baseline-prompt-new.md)** — the v2 template, the reasoning for each
  change, and the three Unsung Saviour presets. Kept as reference.
- **[done/prompt-template-v2-integration.md](done/prompt-template-v2-integration.md)** — the change
  that landed it. Its status log records the two places the implementation once departed from the
  template document, and entry (5) records how both were closed: the tile count and the removal of
  the `CUSTOM` direction set. Implementation and template document now agree.

**Where this document and v2 disagree about the prompt, v2 is what ships.** In particular v2
deliberately reverses the `|| 'DEFINED'` fallback described here — a cleared field now omits its line
entirely — and it deletes `FULL_DIRECTIONAL_POSE_LIBRARY`, whose 111 components no model delivers in
one generation.

[image1]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABUAAAAYCAYAAAAVibZIAAAAV0lEQVR4XmNgGAWjYPiCDHQBaoAyIBZDF6QUKAJxM7ogNQAoCFzQBZEByNZJZODNQHySgYphDAoCkMFUC1tuIF4IpakGAhgIhCc5AORKqgOqheMoGG4AAAd3DuEo/FF3AAAAAElFTkSuQmCC>

[image2]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGgAAAAaCAYAAABb9hlrAAACpklEQVR4Xu2Wy40UMRBA+86ZvRMAdwLgsEcS4E4EJEAGZLAxEAVRQT/tPKa2VHa7R1oxgnqSNTN2uVw/l2fbmqZpmubf4t0+3uTJ5u/zYx+/LoMkNXfI1338zJPN/cAt+pYnm/vgYXtub5/ywo0ctUneOc78r8Dhj/v4sNUPPeusvb98j7Bv9v4c6c4gS8usYP/3bXxWxrM9l30jO2Y+si/qkSjH2qhIWUM3OrLuKTrMQMGXfTy9kLjOoZzBW8OnzN4f5NircchlJyuqJN2SHOSxn3PR9/nyyXxk5qO2MGJs0E9hKkeL5zcJjmAvT4BFyvcsU4LDHBgD4T8yYY25GFScRMa50fvDejSY6prdtExM0tnkAEG38m3B2oTNMvPx7XZNZi5E9WoTn1WCiDH6QJnRTXsBB8ZAAxvJMmiAv0XjbQWjA1lnzUAZrDOYpLPJAc6FHFhsVdeRj4/b1WZvoWS9UNmJHuaJh23wsIsY2KryharKBgCOm6BcRRGMYD/rDPRVcjO85TM7jxjdcFjxEUhgTmSlN7dOYM4Y5OdhiNXt1asw8xkCplNVFUUoBCrG/pwdmhHbWmx3Z5jdcFjxEew2UullrrIRP7QfnbN4/cEE5X4JHARVAjXM+VhF0dHqvcHA1QRVb84tSZrdcFjxEbAl+lfFLz4PwBrJiEnEnqUE2X5yZaEUQwxQNMp2E4OkI7l62BcfXj75nXt9RZUcOZskq3bEio9AYTEvvlH6o80RZDg7JhE9vo2H+JePDSjjAL4bVAKksazzPVcba8yz15sH6FbevUu9d3uWr5Ij6FlJNGDX7Nau+AjI2S2IEfIM5oxdtpl4oC/H9zRkOCuPsFa1QmF99K/kSPdrQ5BGtkWOfBTkoj/oP9q3qrtpmqZpmqZpmtfjN4p2umaCsLOGAAAAAElFTkSuQmCC>

[image3]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFoAAAAZCAYAAACxZDnAAAACZ0lEQVR4Xu2Yy1HEMAyGfefOnQK4UwAF0AB3KqABOqADaqAKqoJ8ZH4Qwg9FkMyw+Jvx7Kwfkv1b0SpbymQymUwmkw/OlnaztIel3S7t8uvwO4xdl3XMtwszbyvYvPOdC+dl7b8v6574/hPY55XvdKADvkZEbH0DkR7L50IEfy3fHdLXalxCBg72Ulb/FsTHJntjDmIzb+vhsMM5nkr9TMAF0i8fzKsRsdUFByy0h5CAiiIOjAOM20bEsTnEyICY+PFCP5fVrvwTQcyjfwuIo9YSR0Ljg330hB7Z6iKhiWQhoZUSuAQ7LthYLc1EwCabbQlt/UtoxM+g9SNxekKLqK0qNsdywz566PNRi/ApZ2W1JXFrQjNuc7KiiKDIEBVnd6EFB+RxJnJ6P3BKJVmUf6EmtAXBuXT8+cuOEhXnEKHJtzjiULU0YWEeUZZBKUP0hKZfe8qmKIiKc4jQgkgjoluPqRxlosumDNETWih1ZC83Ks6hQoOqgVpkqwzKgF0fmRGhQaVXL6W1iIqzq9As8Iv43hKgVvdGUSqwDT+yScSqbvY1s+b6vUaIirOb0FpEs5Gmks+/saki6QmNnS1pxdvTJfsDq+SzF0B02+qkRVSc3YTWm5l/s/N1rJCTltB6q/T2enh78mHTli05dYnsjb5IGouKs5vQQIRwAKKXxSrv/KMLctISkjWMjzYLmmebNs8ne1Jao7Sj+XpfedvnfWGfDtt8oPhxNWs3aqsLUaKyi8/eo08eHT2um5w3wIf+X2gJCaPxk0UvPUfxG5f6J+GH9KgIU8T/O4jm7EtFhlqdP5lMJqfAG/CX1SX38sczAAAAAElFTkSuQmCC>

[image4]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADUAAAAZCAYAAACRiGY9AAAB0klEQVR4Xu2WwU3EMBBFfefOfQvgTgEUQAPctwIaoAM6oAaq2KrAT8lHs5+xE8QmUiR/abSJPbb/nxlPtpSBgYGBlThVe55/wV21x3msBebufXAG4y/V3uffh+vpfcChX2aXMgmLgOC52meZfDKyBAYxrGX+rUy+T9FpD3A4IiCDQTzLAqIgy3xLFILx8zH8sz03A+QQsxaQbolSplXKQP4udlPcUhRZpOS4l0IUxTjrMJW3nmMgNB6NtWTbx1Iw+VHttUzieO5FtScqg+6VyLM/75QlczQdjCsAB0Fc5Ito7qaqgXkPxA84jEWqedTzHg+I+IsoDsXX9xLRGGkEZ2WKMPnCkfdmhgQ5R4h4Fom1othXFeBQpB2QJ2MRcFMWu9lZQu9yrxVFaWWCQEsUY1kwlcXWfr9AND06/xXF4ZGALriwJMorB1HKos+lYJOWKP8AgyVRdED/2NII4lhLFDwgH0HW8EUMcyRhEVmd9hb3REE8fshljHmmvFEg3AOpxqAxNR4C1wUbczCOEFYr9Q6j0nCLJepz0SIkinvHekoV4Z5NmbLqHLLrcQWigVOWgVsjEiX6e5y5OaKow0NdEFGUePevzlHAnfEm4k1qYOCo+AaUN5kISSYdNAAAAABJRU5ErkJggg==>

[image5]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAD8AAAAZCAYAAACGqvb0AAACRklEQVR4Xu2WzU0DQQxG586dOwVwpwAKoAHuVEADdEAH1EAVVAX7WD3FOPbuSoggJftJVmDGY3/+TcbYsWPHjgvE1SQPk7xM8jTJ7c/rI6B7nQ8D7sfBVqWX/aH/L4DI65gJEDTyNmZyEY9jJvo+yeeoE4Qt3j6P+f5uzPpRN/vDLvZ4c3IQJEFFUC0IQVRAkmDQ7YKnktxFmDBBkOhF25zx7uQdQBVy8AAyN/lwHCqVgycYzrEXQUBRn3v+j53FXfX2z2El+bQaVJj2rdAF3wXgOe8AyUAnJja/5c6xoQsR/uYsdgznjiqizeqsBAY+xuyc9qQimVxEFzz6VfCQNrkd8BkTxFjIyc50iXIuNxOprj7cS3wu+f1GTACSZzKiCx7gLM43sLNyUgR+eEOn5R3Du7x40YNr1DXB6rJDNu0PNzQPEZOQyYil4CVhZQyMs26bc1756vy4Q3JSSDLcedf5OgIVsd0AXVAtJdGREu4LbNBBJiT6ENivAgedH/cDtjOwxV312+II1VeagHzVqh2pDp0+FcyBx1bt3hl8VV3nf3XOgUuqCr5rn44UcFnGzGMj7wG6IduGSzzr/Lgc80w7597jYxVkP7eks5odg44UcFyceZMbiXBGdewsBX+Rh37i6MXlGOH4CL8VVtsfMhh09hEM5cwaWJZI2J+znPnLbqudnFCDJxCqyv/ytFPVie8diyir4BHGIFuNwVaQbSrxWzuxw7DD52olzwVL43XWIGBaneDpInfIRSAvw01fXTt27FjEFz82v6w5QcmUAAAAAElFTkSuQmCC>