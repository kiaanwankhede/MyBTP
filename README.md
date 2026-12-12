# MyBTP

**A clickable SAP BTP dummy interface for learning.**

A clickable, static imitation of SAP BTP screens, for learning when you have no real access.
Use it as a site: https://kiaanwankhede.github.io/MyBTP/ , or download the repository and double-click `index.html` (no server needed).
Companion to the study notes in [MyNotes](https://github.com/kiaanwankhede/MyNotes) (site: https://kiaanwankhede.github.io/MyNotes/).

**Nothing is real.** There is no backend: the data is made up, Joule and the models answer with canned rules,
and everything you create is saved only in your browser (localStorage). Use *Reset all dummy data* on the start page to start over.
It uses a neutral look on purpose: no SAP logos, colours or fonts.

## What is in it

| Area | Screens |
|---|---|
| **BTP Cockpit** | Account Explorer (tree and tiles), create subaccount / directory, Resource Providers, Boosters (the generative AI hub booster really sets things up), System Landscape (Systems, Formations, Consent Requests), Entity and Service Assignments, global account Users / Role Collections / Trust, Usage and Budgets. Subaccount: Overview (General, Cloud Foundry, Kyma), Service Marketplace, service detail, New Instance or Subscription wizard, Instances and Subscriptions (with "need at least the Viewer role" error until you assign a role collection), instance detail with service keys and bindings, Cloud Foundry spaces and Deploy Application, HTML5 Applications, Destinations (with Check Connection), Cloud Connectors, Users, Role Collections, Roles, Trust Configuration (Establish Trust wizard, role collection mappings), Settings (token validity), Entitlements editor with Add Service Plans, Usage Analytics. Joule panel that can list subaccounts and add users with a Confirm Action card. |
| **SAP AI Launchpad** | Workspaces (connections from a service key, resource groups), Model Library (Catalog / Leaderboard / Chart), Grounding Management (data repositories), Chat, Prompt Editor (message blocks, variables, save template with versions), Orchestration (modules, Advanced switch, filtering, masking, grounding, translation, test run with module trace), Prompt Management, Optimizations, Administration (rate limit requests). SAP AI Core Administration (Git repositories, applications, Docker / object store / generic secrets, resource groups). ML Operations (scenarios, configurations wizard, deployments with UNKNOWN → PENDING → RUNNING, datasets and the rest). |
| **SAP AI Core API console** | Get a token, then call `/v2/lm/scenarios`, configurations, deployments, `/chat/completions`, orchestration `/v2/completion`, resource groups and prompt templates. Shares data with AI Launchpad. Shows the curl and Python equivalent. |
| **SAP Build** | Lobby with Create Project wizard (Application, Automated Process, Joule Agent and Skill, Business Site), project overview with Release and Deploy (Choose an Environment), process editor, SAP Build Apps editor (UI CANVAS, DATA, AUTH, THEME, LAUNCH, logic canvas, preview), Joule Studio classic skill editor (trigger, skill inputs/outputs, Call Action, Send Message, test panel with key steps) and agent editor (Expertise and Instructions, Model Settings, MCP Servers, Tools, Agent Output), Actions (from an OData destination, add actions, test, release, publish), Store, Monitoring, Control Tower (Environments, Destinations, Joule Assistants, Document Grounding). |
| **SAP Build Work Zone** | Site Directory, site settings (enable Joule), Content Manager (apps, catalogs, groups, roles), Content Explorer, Channel Manager, and the site itself with tiles and Joule. |
| **Joule / Joule Studio (new)** | Joule chat page; new Joule Studio: Agent / n8n Workflow (coming soon) / Extension, Create Agent with Quick Create, Solution Progress (intent → requirements → specification → artifacts → test → deploy), Design and Code views, Try now. |

The start page lists four learning paths that walk through these screens in a sensible order.

## Where the details come from

Mostly from the SAP chapters in [MyNotes](https://github.com/kiaanwankhede/MyNotes) (`books/sap-btp`, `books/sap-ai`, `books/sap-joule`), whose screenshots
and image descriptions record real menu names, dialog fields and dropdown values from class and SAP tutorials.
Gaps were filled from public SAP tutorials (developers.sap.com, learning.sap.com) and general knowledge.
Every blue learning note says whether it comes from your notes or is **partly guessed**; see [GUESSES.md](GUESSES.md) for the full list. Every screen, its SAP sources and its test are listed in [COVERAGE.md](COVERAGE.md).

## Files

- `index.html` – loads the scripts
- `styles.css` – neutral styling
- `js/core.js` – router, state, dialogs and helpers
- `js/data.js` – dummy data and the service and model catalogues
- `js/cockpit.js`, `js/launchpad.js`, `js/aicore.js`, `js/build.js`, `js/workzone.js`, `js/joule.js` – one file per product
- `js/app.js` – start page and boot
- `.github/workflows/pages.yml` – publishes the site on every push to `main`

Not affiliated with or endorsed by SAP. SAP product and service names are used only to describe what each screen imitates.

## How it is built

The screens use SAP's open-source [UI5 Web Components](https://ui5.github.io/webcomponents/) (Apache-2.0) with the Fiori "Horizon" theme, so the shell bar, side navigation, buttons, fields, tables and dialogs are the real Fiori controls. They are bundled once into `vendor/ui5.js` (`cd tools/ui5 && npm install && npm run build`). The app itself is plain JavaScript with no build step. The 72 font loads from the jsDelivr CDN.
