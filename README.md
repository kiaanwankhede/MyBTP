# MyBTP

**A clickable SAP BTP dummy interface for learning.**

A clickable, static imitation of SAP BTP screens, for learning when you have no real access.
Use it as a site: https://kiaanwankhede.github.io/MyBTP/ , or download the repository and double-click `index.html` (no server needed).
Companion to the study notes in [MyNotes](https://github.com/kiaanwankhede/MyNotes) (site: https://kiaanwankhede.github.io/MyNotes/).

**Nothing is real.** There is no backend: the data is made up, Joule and the models answer with canned rules,
and everything you create is saved only in your browser (localStorage). Use *Reset all dummy data* on the start page to start over.
The screens use SAP's open-source Fiori controls (see "How it is built"), but no SAP logos.

## What is in it

| Area | Screens |
|---|---|
| **Practice** | Every SAP tutorial for AI and Joule, done on the MyBTP screens, plus challenges that only name a goal. A panel shows the steps, and a step turns green when it is really done. "Show me" plays a tutorial step by step. Eleven learning paths, hints, step pictures, sync of your progress to a private repository of your own. |
| **BTP Cockpit** | Account Explorer, directories, subaccounts, Boosters, System Landscape, Entitlements, Service Marketplace, Instances and Subscriptions with service keys and bindings, Cloud Foundry (spaces, apps, routes, events, logs), HTML5 Applications, Destinations, Cloud Connectors, Users, Role Collections, Roles, Trust Configuration, Costs and Usage. |
| **SAP AI Launchpad** | Workspaces, Model Library (Catalog, Leaderboard, Chart, model cards with end dates), Grounding Management, Chat, Prompt Editor, Orchestration with all modules, Prompt Management, Optimizations (evaluation and prompt optimization), Administration, SAP AI Core Administration, ML Operations. |
| **SAP AI Core API, API client** | Get a token and call the REST API: configurations, deployments, orchestration, grounding, prompt registry, batch jobs, and the models directly. An API client opens Bruno collections. |
| **SAP Build** | Lobby, SAP Build Apps, Process Automation (processes, forms, decisions, automations), Joule Studio classic (skills and agents), Actions, Store, Monitoring, Control Tower. SAP Build Work Zone with a site and Joule in it. |
| **Joule, Joule Studio** | The Joule chat, and Joule Studio: describe an agent, let Joule write requirements, code and tests, deploy it, evaluate and monitor it. Workflows with n8n. |
| **SAP Business Application Studio** | Editor and terminal with a CAP runtime, `cds`, `cf`, `btp`, `npm`, `git` and Jupyter notebooks (Python runs in the browser). MDK projects with Cline. |
| **SAP HANA Cloud** | HANA Cloud Central, Database Explorer with SQL, vector engine, data lake. |
| **SAP Integration Suite** | Integration flows, monitoring, API Management, MCP servers with Developer Hub, Inspect, Analyze. |
| **SAP Document AI** | Workspace, schemas, templates, channels, REST API with its Swagger UI. |
| **Around it** | SAP Task Center, a practice company in SAP S/4HANA Cloud, GitHub, SAP Continuous Integration and Delivery, ABAP screens for the ISLM tutorials. |

The start page lists four learning paths that walk through these screens in a sensible order.

## Where the details come from

Mostly from the SAP chapters in [MyNotes](https://github.com/kiaanwankhede/MyNotes) (`books/sap-btp`, `books/sap-ai`, `books/sap-joule`), whose screenshots
and image descriptions record real menu names, dialog fields and dropdown values from class and SAP tutorials.
Gaps were filled from public SAP tutorials (developers.sap.com, learning.sap.com) and general knowledge.
Every blue learning note says whether it comes from your notes or is **partly guessed**; see [GUESSES.md](GUESSES.md) for the full list. Every screen, its SAP sources and its test are listed in [COVERAGE.md](COVERAGE.md).

## Files

- `index.html` – loads the scripts
- `styles.css` – layout and styles on top of the Fiori theme
- `js/core.js` – router, state, dialogs and helpers
- `js/data.js` – dummy data and the service and model catalogues
- `js/cockpit*.js`, `js/lp-*.js`, `js/aic-*.js`, `js/sb-*.js`, `js/jw-*.js`, `js/bas-*.js`, `js/hana-*.js`, `js/is-*.js`, `js/dai-*.js`, `js/dox-*.js` – the products (cockpit, AI Launchpad, AI Core, SAP Build, Joule Studio, Business Application Studio, HANA Cloud, Integration Suite, Document AI)
- `js/fakellm*.js` – the rules behind the answers of the practice model
- `js/pr-*.js` – the practice exercises, their checks and the "Show me" demos
- `tests/flows.js` – click-through tests (Playwright): `node tests/flows.js "<part of a test name>"`
- `js/app.js` – start page and boot
- `.github/workflows/pages.yml` – publishes the site on every push to `main`

Not affiliated with or endorsed by SAP. SAP product and service names are used only to describe what each screen imitates.

## How it is built

The screens use SAP's open-source [UI5 Web Components](https://ui5.github.io/webcomponents/) (Apache-2.0) with the Fiori "Horizon" theme, so the shell bar, side navigation, buttons, fields, tables and dialogs are the real Fiori controls. They are bundled once into `vendor/ui5.js` (`cd tools/ui5 && npm install && npm run build`). The app itself is plain JavaScript with no build step. The 72 font loads from the jsDelivr CDN.
