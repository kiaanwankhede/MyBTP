# What is guessed

The dummy follows your SAP notes where they show a screen. Everything below was not shown in full there, so it is
reconstructed from public SAP tutorials or general knowledge and may differ from the real product.

## Whole areas
- **SAP Build Apps editor**: the top tabs (UI CANVAS, DATA, AUTH, THEME, LAUNCH), the Core component list, the Properties/Style panel, the logic canvas and its flow-function groups, and the build service options. Your notes have no screenshots of this editor.
- **SAP Build Process Automation process editor**: trigger types (Form, API, Event), the "what happens next" options for processes, and the step side panels. Your notes show the Joule skill version of this editor, not the process one.
- **SAP Build Work Zone Site Manager**: the Content Manager editor fields (Properties, Navigation, Visualization), Content Explorer and Channel Manager fields, site settings and the site runtime layout. Only the four tool names and "Create Site" are confirmed.
- **Joule Studio (new)**: the overall layout matches your notes (Create a new solution, Create Agent dialog, Solution Progress, Design/Code, testing overview), but the generated files, chat steps and the Manage/Deploy tabs are invented. "Spaces" is a placeholder.
- **AI Core API console**: this is not an SAP screen at all. AI Core has no UI; the console imitates the REST API. Paths follow the public AI API, but responses are simplified.

## Details
- **Cockpit frame (Dec 2026 rebuild)**: the context bar, page header, anchor bar, pictograms and overview facts follow real cockpit screenshots in your notes. Guessed: the layout of **Favorites & Recent** (no screenshot), the entries under **What's New** (they describe real cockpit features, but the dates are made up), the **Give Feedback** dialog (the real one is a survey), the entries of the **Help** menu, the **Kyma Environment** facts on the subaccount overview, and the extra facts (Description, Labels, Parent, Directory Features) added to the overview pages.
- **Cockpit**: Kyma enable dialog, Space Quotas, Org Members, HTML5 Applications, Cloud Connectors, Usage Analytics, Budgets list columns, Consent Requests list, Resource Providers fields for AWS and GCP, booster wizard steps.
- **Role collection names** for AI Launchpad (`ailaunchpad_*`), SAP Build Apps (`BuildAppsAdmin`, `BuildAppsDeveloper`) and Joule (`Joule Administrator`, `Joule User`) are from memory of SAP docs and may be out of date.
- **Service catalogue**: plan names are real where your notes list them; some plans (for example SAP Document AI `blocks_of_100`) and all quotas are illustrative.
- **Model Library**: model names follow the generative AI hub naming style, but the list, context sizes, benchmark scores, refusal rates and costs are made up. Check the real library: models change often.
- **Orchestration**: module order and names follow SAP docs; filter threshold values (`ALLOW_SAFE` … `ALLOW_ALL`) and masking entity names are close to the API but simplified. Whether every model needs its own deployment when used through orchestration is simplified: the dummy only needs the orchestration deployment.
- **Optimizations**: metrics list and job results are invented.
- **AI Launchpad Administration → User Data**: content is guessed.
- **Joule Studio classic**: the agent's MCP Servers tab fields, the Data Type editor (not simulated), Release/Deploy dialogs beyond "version + notes" and "Choose an Environment".
- **Control Tower**: only Environments, Destinations, Joule Assistants and Document Grounding are simulated; the other tiles show a placeholder.
- **Joule answers** are keyword rules, not a model. In the cockpit it can list subaccounts, show entitlements and add a user with a role collection (your notes show that flow).
