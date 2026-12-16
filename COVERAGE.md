# MyBTP coverage list

Every screen of MyBTP, how closely it follows the real SAP screen, where its details come from, and which click-through test checks it. Details that had to be guessed are listed in [GUESSES.md](GUESSES.md).

**Status**
- **Matched**: rebuilt and compared side by side with real SAP screenshots (images in the project files, folder `sap-btp-dummy/compare/`, numbered as below).
- **From SAP Help**: rebuilt from SAP Help text only, because no public screenshot was found; the layout is partly guessed.
- **First cut**: an early, simpler version that has not been rebuilt yet.

**Sources used throughout:** SAP Help Portal deliverables (read through help.sap.com/http.svc), SAP tutorials (developers.sap.com), SAP Learning, and the real screenshots in the MyNotes books `sap-btp`, `sap-ai` and `sap-joule`.

Tests: `node tests/flows.js [filter]` (79 tests). The filter is any part of a test name below.

## BTP Cockpit: global account and directories

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| Shell, side navigation, Favorites & Recent, context switcher, header collapse | all cockpit pages | cockpit-shell.js, fiori.js | Matched | Navigate in the Cockpit; MyNotes sa-overview-general | 01 | cockpit frame |
| Global account home (edit home, cards) | #/cockpit/ga/home | cockpit-ga.js | Matched | MyNotes cockpit chapter | – | cockpit home |
| Account Explorer (tree, tiles, filters, export, create subaccount/directory, move, delete with force rule) | #/cockpit/ga/explorer | cockpit-ga.js | Matched | Account Explorer, Create a Subaccount, Delete a Subaccount; MyNotes acct-account-explorer | 02 | cockpit explorer |
| Directory overview and directory features | #/cockpit/dir/… | cockpit-ga.js, cockpit-shell.js | Matched | Managing Directories; MyNotes dir-managed-overview | 03 | cockpit explorer |
| Notifications, Settings, Switch Global Account, Legal Information | shell bar | cockpit-ga.js | From SAP Help | Navigate in the Cockpit | – | cockpit: notifications…, cockpit: switch global account… |
| Resource Providers | #/cockpit/ga/providers | cockpit-ga2.js | From SAP Help | Managing Resource Providers | – | cockpit resource providers |
| Boosters | #/cockpit/ga/boosters | cockpit-ga2.js | From SAP Help | Boosters | – | cockpit boosters (3 tests) |
| System Landscape: Systems, Formations, Consent Requests | #/cockpit/ga/systems … | cockpit-ga2.js | From SAP Help | Adding, Registering and Deregistering Systems | – | cockpit systems, cockpit consent |
| Entitlements (entity and service assignments, directory limits) | #/cockpit/ga/entity-assignments | cockpit-ent.js | Matched | Managing Entitlements and Quotas | – | cockpit entitlements (3 tests) |
| Costs and Usage, Budgets, Usage Analytics | #/cockpit/ga/costs, usage | cockpit-costs.js | Matched | Monitoring Usage and Consumption Costs | – | cockpit costs, cockpit usage analytics |
| Users, Role Collections (global account and directory) | #/cockpit/ga/users, rcs | cockpit-sec.js | Matched | Working with Role Collections; Add Members | – | cockpit security |
| Global account Trust Configuration (platform users) | #/cockpit/ga/trust | cockpit-sec.js | From SAP Help | Establish Trust … for Platform Users | – | cockpit security: global account trust |

## BTP Cockpit: subaccount

| Screen | Route (`#/cockpit/sa/<id>/…`) | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| Overview (general, environments, Cloud Foundry, Kyma) | overview | cockpit-shell.js | Matched | MyNotes sa-overview-general, sa-cloud-foundry-enabled | 01 | cockpit frame |
| Service Marketplace and New Instance or Subscription wizard | marketplace | cockpit-mkt.js | Matched | SAP Service Manager help | 105–107 | cockpit marketplace |
| Instances and Subscriptions (details column, service keys, bindings) | instances | cockpit-inst.js | Matched | SAP Service Manager help | 108–109 | cockpit instances and subscriptions |
| Cloud Foundry: Spaces, space pages, application pages (Dec 2025 redesign) | spaces, space/<name>/… | cockpit-cf.js | Matched | Cloud Foundry environment help | 110, 114 | cockpit cloud foundry |
| Cloud Foundry: Space Quotas and Quota Assignments | spacequotas | cockpit-cf.js | Matched | Managing Space Quota Plans | 111–113 | cockpit cloud foundry |
| Cloud Foundry: Org Members | orgmembers | cockpit-cf.js | From SAP Help | Add Org Members | – | cockpit cloud foundry |
| HTML5 Applications | html5 | cockpit-h5.js | From SAP Help | HTML5 Application Repository help | 115 | cockpit html5 applications |
| Destinations (new UI: create, import, service instance, check connection) | destinations | cockpit-dest.js | Matched | Connectivity: Managing Destinations | 116–119 | cockpit destinations |
| Destination Certificates and Destination Trust | destcerts, desttrust | cockpit-dcert.js | Matched | Connectivity: Manage Destination Certificates, Manage Trust | 120–122 | cockpit destination certificates and trust |
| Cloud Connectors | connectors | cockpit-cc.js | Matched | Connectivity: Cloud Connector Monitoring, Disconnect, Renew the Certificate | 123 | cockpit cloud connectors |
| Users, Role Collections | users, rcs, rc/<name> | cockpit-sec.js | Matched | Working with Role Collections | – | cockpit security |
| Roles (Create Role wizard, attributes, role detail) | roles, roles/<app>\|<role> | cockpit-roles.js | Matched | Building Roles and Role Collections for Applications; MyNotes sa-security-roles | 124–125 | cockpit roles |
| Trust Configuration (Establish Trust, SAML, metadata, detail) | trust, trust/<origin> | cockpit-trust.js | Matched | Trust and Federation with Identity Providers; MyNotes sa-trust-configuration, t29-01 | 126–127 | cockpit trust configuration |
| Encryption (SAP Key Management Service) | encryption | cockpit-settings.js | From SAP Help | SAP Key Management Service: Integration | – | cockpit settings and encryption |
| Settings (Trusted Domains, Token Validity, Signing Keys) | settings | cockpit-settings.js | Matched | Configure Trusted Domains, Configure Token Policy, Rotate Signing Keys; MyNotes sa-settings-token-validity | 128 | cockpit settings and encryption |
| Entitlements, Usage Analytics | entitlements, usage | cockpit-ent.js, cockpit-costs.js | Matched | Managing Entitlements; Usage Analytics | – | cockpit entitlements, cockpit usage analytics |

## SAP AI Launchpad and SAP AI Core

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| Workspaces | #/launchpad/workspaces | lp-core.js | Matched | AI Launchpad help (deliverable 24857230) | 04 | launchpad workspaces |
| Generative AI hub: Model Library, model cards, leaderboard, chart | #/launchpad/models | lp-models.js | Matched | AI Launchpad help; MyNotes sap-ai | 05–07 | launchpad model library |
| Chat | #/launchpad/chat | lp-chat.js, fakellm.js | Matched | AI Launchpad help | 08–10 | launchpad chat |
| Prompt Editor | #/launchpad/prompt-editor | lp-prompts.js | Matched | AI Launchpad help | 11–14 | launchpad prompt editor |
| Prompt Management | #/launchpad/prompts | lp-prompts.js | Matched | AI Launchpad help | 15–18 | launchpad prompt management |
| Orchestration | #/launchpad/orchestration | lp-orch.js, lp-orch-run.js | Matched | AI Launchpad help | 19–24 | launchpad orchestration |
| Grounding Management | #/launchpad/grounding | lp-grounding.js | Matched | AI Launchpad help; Grounding API spec (SAP ai-sdk-js) | 25–29 | launchpad grounding |
| Optimizations (evaluation and prompt optimization) | #/launchpad/optimizations | lp-optim.js, lp-optim-wiz.js | Matched | AI Launchpad help; tutorial ai-core-genaihub-evaluation-comprehensive | 30–45 | launchpad optimizations |
| Administration | #/launchpad/admin | lp-admin.js | Matched | AI Launchpad help | 46–49 | launchpad administration |
| SAP AI Core Administration (Git repositories, applications, resource groups, secrets) | #/launchpad/git, apps, rgs, generic, os, docker | lp-aiadmin.js | Matched | AI Launchpad help | 50–55 | launchpad AI Core administration |
| ML Operations (scenarios, configurations, executions, deployments, schedules, metrics) | #/launchpad/ml, scenarios, executions, deployments, schedules, datasets, aimodels | lp-ml.js, lp-ml-wiz.js | Matched | AI Launchpad help | 56–62 | launchpad ML operations (2 tests) |
| SAP AI Core API console (presets incl. house price prediction on a server-pipeline deployment: /v2/predict, /v2/greet) | #/aicore | aicore.js | First cut | SAP AI Core API reference, tutorial ai-core-deploy | – | practice: ML Ops |

## SAP Build

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| Lobby and Create Project wizard | #/build/lobby | sb-core.js | Matched | SAP Build help (build-service-guide) | 63–65 | build lobby (2 tests) |
| Control Tower | #/build/control/… | sb-ct.js | Matched | SAP Build help | 66–69 | build control tower |
| Store | #/build/store | sb-store.js | Matched | Process Automation help | 72 | build store |
| Monitoring | #/build/monitoring | sb-mon.js | Matched | Process Automation help | 70–71 | build monitoring |
| Connectors: Actions, Events, Automation SDK | #/build/actions, events, sdk | sb-act.js | Matched | Process Automation help | 73–74 | build actions, build events and automation sdk |
| Process Automation project, process editor, forms, decisions, automations | #/build/project/<id>/… | sb-proc.js, sb-pe.js, sb-art.js | Matched | Process Automation help (deliverable 26314921) | 75–79 | build process |
| Joule Studio, classic edition (skills, agents, test) | #/build/project/<id>/… | sb-joule.js | Matched | Joule Studio classic help (38814696) | 80–84 | build joule |
| Business Application Studio (code projects from the SAP Build lobby open in the full IDE) | #/build/bas/<id> → #/bas/<space> | bas-core.js | Rebuilt | SAP Business Application Studio help | – | – |
| SAP Build Apps App Editor | #/build-apps/<id>/… | ba-core.js, ba-logic.js, ba-data.js | Matched | SAP Build Apps help (28107361) | 93–100 | build apps |

## Joule

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| New Joule Studio (develop phases, catalogs) and Joule Work (conversations, spaces, try now) | #/joule-studio/develop/…, #/joule-studio/conversations … | jw-data.js, jw-dev.js, jw-work.js | Matched | MyNotes sap-joule images (t27, t28, joule-studio) | 85–92 | joule studio new |
| Joule chat panel (all products) | shell bar Joule button | joule.js | First cut | SAP Joule help | – | build joule |

## SAP Build Work Zone, standard edition

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| Site Manager, Content Manager, channels, settings | #/workzone/sites, #/workzone/content | wz-core.js | Matched | Work Zone help (23087135) | 104 | workzone |
| Site runtime (spaces/pages, App Finder, settings, My Inbox) | #/workzone/site/<id>/… | wz-site.js | Matched | Work Zone help | 101–103 | workzone |

## SAP Document AI (basic UI)

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| App frame (client, Change Client, user menu, languages, help, Built-In Support, settings: Change Instance, UI Settings) | #/document-ai/… | dai-core.js | Matched | SAP Document AI help (22004631); tutorial cp-aibus-dox-ui | 129 | document ai: client… |
| Documents list (search, sort, filter, delete, download results, import) | #/document-ai/documents | dai-docs.js | Matched | Upload Documents, Display Extraction Results; tutorial cp-aibus-dox-ui | 129 | document ai: upload… |
| Select Document (document type, schema, version, template, files/folder, fields) | #/document-ai/documents/upload | dai-docs.js | Matched | Upload Documents; tutorial cp-aibus-dox-ui | 130 | document ai: upload… |
| Extraction results (preview, boxes, confidence ranges, edit, assign field, line items, confirm, troubleshooting) | #/document-ai/documents/<id> | dai-docs.js | Matched | Edit Extraction Results, Confirm; Extracted Header Fields / Line Items | 131–133 | document ai: upload… |
| Schema Configuration (SAP schemas, create, copy, versions, fields, categories, activate, export/import) | #/document-ai/schemas/… | dai-schema.js | Matched | Schema Configuration pages; tutorial cp-aibus-dox-ui-schema | 134–137 | document ai: schema… |
| Templates (create, from a document, associated documents, extraction methods, fixed values, detection, export/import) | #/document-ai/templates/… | dai-schema.js | Matched | Template pages; tutorial cp-aibus-dox-ui-template | 138–140 | document ai: schema… |
| Service in the cockpit (plans, role collections, subscription, instance) | cockpit marketplace | data.js, dai-core.js | From SAP Help | Service Plans; Initial Setup | – | document ai: client… |

## SAP Document AI workspace (part 1)

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| Workspace switch, Permission Denied box with the workspace link, authorization policies | #/document-ai/workspace/… | dai-core.js, daw-core.js | Matched | Authorization Policies; tutorial cp-aibus-doc-ai-workspace | 141–142 | document ai workspace: authorization… |
| Shell (side navigation, schema shortcuts, Settings: Manage Configuration, Change Instance, Change Client; user menu: Theme, Language) and Overview tiles | #/document-ai/workspace/home | daw-core.js | Matched (Overview tiles partly guessed) | Overview, Manage Configuration | – | document ai workspace: authorization… |
| All Documents (variants, filter bar, quick filter, upload, retry, delete, copy, columns, export to spreadsheet) | #/document-ai/workspace/documents | daw-docs.js | Matched | All Documents; tutorial app.png | 143 | document ai workspace: overview… |
| Upload Documents (manual, Input fields, AI-determined type and generated schemas) | dialog | daw-docs.js | From SAP Help | Upload Documents Manually | – | document ai workspace: overview… / schemas… |
| Document details (preview, boxes, Annotation Panel, results groups and tables with table tools, aggregation, draft and saved version, confirm, reject, reopen, retry, download, export, change log, message logs) | #/document-ai/workspace/documents/<id> | daw-docs.js | From SAP Help | Document Details pages | – | document ai workspace: overview… |
| Schema Studio (current, user and generated schemas, edit entity tree, Extract, Save As, Compare, change document type) | details page side panel | daw-schema.js | From SAP Help | Schema Studio | – | document ai workspace: schemas… |
| Schemas (content and user schemas, enable, create, import, versions, entities with details panel, display entities, processing settings, configuration, automation, outbound channels, protection, limits) | #/document-ai/workspace/schemas/… | daw-schema.js, daw-content.js | From SAP Help | Schemas pages, Content Schemas, Technical Limits | – | document ai workspace: schemas… |

## SAP Document AI workspace (part 2)

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| Channels (inbound mail and outbound HTTP, create wizard with authentication, targets, parameters; activate with 2FA, deactivate, edit, lock, delete with destination; execution history; fetch and notification runtime) | #/document-ai/workspace/channels/… | daw-chan.js | From SAP Help | Channels pages (Create, Inbound/Outbound, Authentication, Execution History) | – | document ai workspace: channels |
| Workflow expression language (keywords, operators, templates, SAP utility classes) | – | daw-wfx.js | From SAP Help | Workflow Expressions, Utility Classes | – | document ai workspace: expressions… |
| Workflows (Basic and Extension, canvas with 9 node types, For Each loop, conditions, node panels with validation, parameters, activate, execute, executions list and timeline, After Prediction and Validation extensions) | #/document-ai/workspace/workflows/… | daw-wf.js, daw-wfx.js | Matched | Workflows pages; canvas images from SAP Help | 144 | document ai workspace: workflows… |
| Transports (export wizard, history, Manage Import into the second instance via SAP Cloud Transport Management) | #/document-ai/workspace/transports | daw-tr.js | From SAP Help | Transports pages | – | document ai workspace: transports… |
| Reference Data (entities, attributes, records, CSV import with template, export) | #/document-ai/workspace/refdata/… | daw-tr.js | From SAP Help | Reference Data pages | – | document ai workspace: transports… |

## SAP Integration Suite (part 1)

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| Home (carousel, Recent, Monitoring tiles, capability tiles, Resources; Help, Get Support, News, About) | #/integration-suite | is-core.js | Matched | Integration Suite help; tutorial cp-starter-isuite-onboard-subscribe | 145 | integration suite: activate… |
| Activate / Manage Capabilities wizard (capabilities, environment, message queues, API options, summary) and role collection assignment | #/integration-suite | is-core.js | Matched | Activating and Managing Capabilities | 146 | integration suite: activate… |
| Discover integrations (search, package detail tabs, Copy to Design) | #/integration-suite/discover/integrations | is-design.js | From SAP Help | Discover pages; tutorial btp-integration-suite-design-guidelines | – | integration suite: activate… |
| Design: packages list, create/import, package editor (Header, Overview, Artifacts, Documents, Tags), export, versions | #/integration-suite/design/integrations/… | is-design.js | Matched | Creating an Integration Package; tutorial cp-starter-integration-cpi-design-iflow | 147 | integration suite: package… |
| Artifacts: add integration flow (create/upload), value mapping editor, script collection editor, configure, deploy, download, copy, delete, version history | …/<package>/artifacts | is-design.js | From SAP Help | Cloud Integration development pages | – | integration suite: package… |
| Integration flow editor (palette with all step groups, canvas, sender/receiver, 26 adapters with their tabs, property sheet, router branches, externalized parameters, Problems, Deployment Status, Design Guidelines, deploy) | …/art/<artifact> | is-iflow.js, is-cat.js | Matched | Cloud Integration help (steps, adapters); tutorials with screenshots | 148 | integration suite: iflow editor… |

## SAP Integration Suite (part 2a: runtime and Monitor)

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| Runtime: deployed integration flows process messages (steps, expressions, router, splitters, local processes, data stores, variables, number ranges, JMS queues, ProcessDirect, timers, exception subprocess, receivers with credential / Cloud Connector / known hosts checks) | – | is-run.js | From SAP Help | Message Status, Simple Expression Language, step pages | – | integration suite monitor… |
| Monitor overview (tile sections, edit/add tiles), Message Status Overview | #/integration-suite/monitor/integrations, …/overview | is-mon.js | Matched | Monitor, Monitor Message Status Overview | 149 | integration suite monitor: send… |
| Monitor Message Processing (filters, Filters dialog, table settings, paging, details: Status, Properties, Logs with run steps and trace, Attachments, Artifact Details) | …/messages | is-mon.js | Matched | Monitor Message Processing, Message Processing Log | 150, 151 | integration suite monitor: send… |
| Manage Integration Content (endpoints, restart, undeploy, download, log level with 10-minute trace) and HTTP client (learning tool) | …/content | is-mon.js | From SAP Help | Manage Integration Content, Setting Log Levels | – | integration suite monitor… |
| Security Material (7 types, edit, delete, where-used, authorize), Keystore (current, backup, key history; create, add, rename, update, downloads, back up, restore, delete), PGP Keys, Access Policies, JDBC Material, User Roles, Connectivity Tests (9 kinds) | …/security, keystore, pgp, access, jdbc, roles, connectivity | is-sec.js | From SAP Help | Manage Security pages | – | integration suite monitor: trace… |
| Data Stores, Variables, Message Queues, Number Ranges, System Log Files, Message Locks, Designtime Artifact Locks | …/datastores, variables, queues, numberranges, logs, msglocks, artlocks | is-store.js | From SAP Help | Manage Stores, Access Logs, Manage Locks pages | – | integration suite monitor: trace… |
| Integration flow simulation (start and end point on sequence flows, simulation input, simulation response, message content per flow) | editor | is-iflow.js | From SAP Help | Simulation of an Integration Flow | – | integration suite: iflow simulation… |

## SAP HANA Cloud: Cloud Central, Database Explorer, vector engine

| Screen / feature | Route | File | Status | Sources |
|---|---|---|---|---|
| HANA Cloud Central: All Instances (filters, list), details (Overview, Connections, Configuration, Version), Manage Configuration (memory, NLP, script server, JSON store, allowed connections, Cloud Connector), Open menu, Copy SQL Endpoint, Stop/Start/Delete, Create Instance wizard | #/hana-cloud/instances | hana-hcc.js | Matched (compare 152) | SAP HANA Cloud administration help; MyNotes screenshot rag-hana-sql-endpoint.png |
| Database Explorer: instances (add, credentials, menu), catalog folders, object list with search and schema, SQL console (Run, Run Statement, Run Line, Prepare Statement, Explain Plan, import, download, examples, Statement Library), Result/Messages/History with the real message format, vector cell viewer, CSV | #/hana-dbx | hana-dbx.js | Matched (compare 153-154) | SAP HANA Database Explorer help (deliverable sap-hana-database-explorer); tutorials hana-dbx-overview, hana-dbx-create-schema |
| Table definition (Columns, Indexes, Properties, Runtime Information, Generate SELECT/CREATE), Open Data with filter, remote source details with Test Connection, vector index details | #/hana-dbx | hana-dbx.js | From SAP Help | same |
| SQL engine with the vector engine: REAL_VECTOR/HALF_VECTOR, TO_REAL_VECTOR, COSINE_SIMILARITY, L2DISTANCE, VECTOR_EMBEDDING (NLP or remote source), CREATE_VECTOR_EMBEDDINGS, CROSS_ENCODE, HNSW vector index, NLP views, PSE + remote source "sapgenaihub", GET_REMOTE_SOURCE_AI_MODELS, AI_TEXT_COMPLETION | SQL console | hana-sql.js, embed.js | From SAP Help | Vector Engine Guide; AI development guide; Data Access Guide "Create a Generative AI Hub Remote Source"; SQL reference |
| X.509 service key for SAP AI Core (credential-type x509: certificate, key, certurl) | cockpit instances | cockpit-inst.js | From SAP Help | SAP AI Core service key docs |

| SAP Business Application Studio: Dev Space Manager (list, start/stop, edit, delete, download, Create Dev Space with 6 types, predefined and additional extensions) | #/bas/manager | bas-core.js | From SAP Help | SAP Business Application Studio help (deliverable sap-business-application-studio) |
| IDE: application menu, command palette, activity bar (Explorer, Search, Source Control, Run Configurations, Extensions, Cloud Foundry, Guide Center), Get Started page, Template Wizard (CAP Project, Basic MTA), editor with save and live CDS problems, .http Send Request, preview tab, terminals | #/bas/<space> | bas-core.js, bas-guide.js | Matched (compare 155) | same; tutorial ai-core-orchestration-consumption |
| Terminal: bash basics, npm, cds (init, add hana/xsuaa/mta/sample/data/http, watch with --profile hybrid, build, deploy, bind, env, compile), cf CLI with MultiApps (login incl. --sso, target, apps, services, service keys, deploy, logs, env, start/stop), mbt build, git, curl | terminal | bas-term.js, bas-run.js | From SAP/CAP docs | capire (cap.cloud.sap), cf CLI help, Cloud MTA Build Tool docs |
| CAP runtime: CDS parser (entities, aspects, associations, services, projections, functions, actions), OData V4 (query options, CRUD, $metadata), handlers in JS with @sap/cds facade, SAP Cloud SDK for AI (orchestration, foundation models) calling the simulated AI Core deployments | preview / curl | bas-cap.js | From SAP/CAP docs | capire; SAP Cloud SDK for AI docs (v2) |
| Deploy to Cloud Foundry: MTA services (HDI container on HANA Cloud, XSUAA, existing aicore), apps and routes in the cockpit, HDI deploy of tables and CSV data, XSUAA token flow, protected app | cf deploy | bas-run.js | From SAP Help | CAP deployment guide; SAP BTP Cloud Foundry docs |

| RAG part 1: guide "Store documents as vectors in SAP HANA Cloud and search them"; CAP apps read and write the HDI container in hybrid and deployed mode (connect to db > hana), cds.Vector → REAL_VECTOR, cosine_similarity / to_real_vector in CQL columns and tagged where, cds.run with SQL text, fs in handlers, OrchestrationEmbeddingClient (SAP Cloud SDK for AI), SQLite without vector functions | #/bas/<space> (Guide Center) | bas-cap.js, bas-run.js, bas-guide.js | From SAP/CAP docs | capire Vector Embeddings guide; SAP Cloud SDK for AI orchestration embedding docs |
| RAG part 2: guide "Answer questions from your documents (RAG) and deploy"; ask() puts the HANA chunks into an orchestration prompt template ({{?context}}) and returns answer + sources, "I don't know" without context; askGrounded() with buildDocumentGroundingConfig retrieves from the Grounding Management data repositories (resource group grounding); complex OData return types; HDI deployer keeps unchanged tables and data | #/bas/<space> (Guide Center) | bas-cap.js, bas-run.js, bas-guide.js | From SAP docs | SAP Cloud SDK for AI orchestration docs (templating, grounding); CAP deployment guide |

## Not built yet

- SAP Integration Suite part 2b (API Management, Settings, Inspect).
- Business Application Studio: Java runtime, Fiori generator, debugger, Storyboard and graphical CDS modeler, SQL console tab.
- Database Explorer: the statement help side panel (Statement/Syntax, Tables and Views), groups, SQL debugger, graph viewer; HANA Cloud Central: alerts, plugins, data products, usage monitoring pages.
- The on-premise Cloud Connector administration UI (to connect a new Cloud Connector yourself).
- Practice: phases 4 to 8 (about 61 challenges, the other tutorials). CodeJam part 8 (currency subagent with an MCP server) is not built.

## Practice (js/pr-*.js)

| Screen | Route | Code | Status | Sources | Compare | Test |
|---|---|---|---|---|---|---|
| Practice catalog (skill areas, all 120 SAP tutorials for AI and Joule, status filters), item pages, side panel with step checks, Sync and Backup (GitHub mybtp.json, export, import) | #/practice, #/practice/area/<id>, #/practice/item/<slug>, #/practice/sync | pr-cat.js, pr-core.js, pr-sync.js | MyBTP's own (no SAP screen) | developers.sap.com tutorials (sitemap) | 156 | practice: |
| Phase 1 tutorials: 4 setup, 8 orchestration and prompt registry, 4 evaluation and prompt optimization | side panel on the real screens | pr-items-ai.js | MyBTP's own | the 16 tutorials of the same slug (AI Launchpad tabs) | 157 | practice: |
| Joule challenges S1 to S10 (skills) and A1 to A10 (agents) from MyNotes "SAP Joule" chapters 17 and 18 | side panel on Joule Studio classic, Connectors › Actions, Control Tower | pr-items-joule.js | MyBTP's own | MyNotes practice-joule-skills, practice-joule-agents | 158-160 | practice: joule |
| Phase 2 batch 1: Joule Studio classic tutorials (environment setup, action create and filter, skill create and process, agent create), Joule Studio CodeJam parts 0-7, 9, 10, Joule Work financial closing advisor | side panel on Joule Studio classic, Connectors › Actions, Control Tower, cockpit Destinations, lobby Import, Joule Work Conversations | pr-items-joule-tut.js | MyBTP's own | the 17 tutorials of the same slug | 161-163 | practice: joule studio tutorials |
| Phase 2 batch 2: Prompt LLMs in the generative AI hub, ML Ops Hello World, house price with live data, predictions, metrics, Azure object store | side panel on AI Launchpad (Prompt Editor, Chat, ML Operations, SAP AI Core Administration) and the API console | pr-items-mlops.js | MyBTP's own | the 6 tutorials of the same slug | 164-165 | practice: ML Ops |
| Phase 2 batch 3: SAP Document AI tutorials (free tier and trial setup, basic UI subscription, workspace access, machine learning in the basic UI, schemas and templates for purchase orders and custom documents, generative AI for custom and standard documents) with downloadable sample files; custom documents now include power of attorney, delivery note with material numbers, résumé, birth certificate (Chinese) and work contract (German) | side panel on the cockpit and the Document AI basic UI and workspace | pr-items-docai.js, dai-core.js | MyBTP's own | the 12 tutorials of the same slug | 166 | practice: Document AI |
| Phase 2 batch 4: SAP Build Process Automation with Document AI (spa-dox-create-process, -create-automation, -create-decision, -forms, -run-process): Document Template artifact (Add a Document Template wizard, schema and template in SAP Document AI of AI-Dev, Open Template Editor), Document Information Extraction SDK activities, automation test with Extract Data (Template), process runtime (automation job on the Desktop Agent, decision, approval and form tasks in My Inbox with Approve/Reject branches), form link of a deployed trigger, Duplicate with a name, My Inbox in the SAP Build shell bar | side panel on SAP Build, SAP Document AI, My Inbox | pr-items-spadox.js, sb-doxt.js, sb-prun.js | MyBTP's own | the 5 tutorials on developers.sap.com; SDK reference help.sap.com/doc/ef04046d675e4c13aca8b0ff9d85d2a8 (dox module) | 169–171 | practice: Process Automation with Document AI |
| Practice back ends of the tutorials: GTT read and write services (shipments, delayed list, carrier update), maintenance fulfillment CAP service (orders, components, stock, purchase orders, reservations), Carrier Selection Guide document analysis, downloadable destination and .mtar files | Connectors › Actions (GTTReadService, GTTShipment), Joule test mode, Control Tower › Document Grounding | sb-pbk.js | built from the CodeJam and the agent tutorial | joule-studio-codejam-*, joulestudio-agent-create | - | practice: joule studio tutorials |
| Practice S/4HANA Cloud and SuccessFactors backend: material stock, purchase requisition create, production and maintenance orders, AP open items cube, time account balances, supplier lead time MCP server, 11 destinations in sa-build | Connectors › Actions (OData Destinations, Business Accelerator Hub), Joule test mode and chat | sb-s4.js, sb-act.js, sb-joule.js (agent runtime) | built from the API names on SAP Business Accelerator Hub | API_MATERIAL_STOCK_SRV, API_PURCHASEREQ_PROCESS_SRV, API_PRODUCTION_ORDER_2_SRV, API_MAINTENANCEORDER, API_OPLACCTGDOCITEMCUBE_SRV, SuccessFactors EmpTimeAccountBalance | - | practice: joule, build actions |
| Phase 3: API Client in the style of Bruno (collections, folders, requests with params, headers, auth, JSON/form bodies, pre- and post-response scripts with bru/res, asserts; environments filled from an SAP AI Core service key; import and export of Bruno JSON such as SAP's Bruno_config.json; MyBTP sample collection) | #/api-client | apic.js, aic-api.js | MyBTP's own client, SAP's REST API | SAP AI Core API reference, SAP's Bruno collection of "Grounding in SAP AI Core" | 172 | api client: |
| Phase 3: Jupyter notebooks in Business Application Studio (.ipynb, kernel picker, cells, Run All, Restart, Variables, markdown, pip / %pip / !pip, Upload in the Explorer) with Python 3.14 in the browser (Pyodide) and simulated SDKs: sap-ai-sdk-gen / generative-ai-hub-sdk (proxy, native OpenAI, LangChain, orchestration v1 and v2, document grounding, prompt registry), ai-core-sdk, ai-api-client-sdk, hdbcli, hana-ml, LangChain, LangGraph, tiktoken; pandas and numpy are real | #/bas/<space> | bas-nb.js, py-sdk.js (tools/pysdk) | Pyodide + MyBTP stand-ins | PyPI pages of the SDKs, SAP tutorials' notebooks | 173 | bas: jupyter |
| Phase 3 practice paths: Python in ai-core-setup, orchestration consumption v1/v2, optional modules v1/v2, grounding v1/v2; Bruno in grounding and grounding-jd; new tutorial ai-core-genai-hana-vector (RAG with hdbcli and COSINE_SIMILARITY); challenge "LangGraph agent with tools on the generative AI hub"; sample files cv.txt, support-request.txt, GRAPH_DOCU_2503.csv | practice panel on BAS and the API Client | pr-items-code.js | MyBTP's own | the tutorials of the same slugs | 174 | practice: HANA RAG |
| Phase 3: JavaScript in Business Application Studio: `node file.js`, `npx tsx` / `npx ts-node` for TypeScript (compiled in the browser with Sucrase), `node file.ts` refused like Node 22, a Deno 2.5.6 (TypeScript) Jupyter kernel with top-level await and names shared across cells, .env read by dotenv; stand-ins of the SAP Cloud SDK for AI (@sap-ai-sdk/ai-api, orchestration, document-grounding, foundation-models) and Node built-ins (fs, fs/promises, path, util, os, events, process); JavaScript practice paths for orchestration consumption v1/v2, optional modules v1/v2 and grounding v2 | #/bas/<space> | bas-js.js, vendor/sucrase.js, bas-nb.js, bas-term.js | MyBTP stand-ins with the SDK's class and function names | npm pages of @sap-ai-sdk/*, SAP Cloud SDK for AI docs, the tutorials' JavaScript tabs | 175 | bas: deno notebook |
| Phase 3: evaluation and prompt optimization from code: AI Core REST for /v2/lm/dataset/files (PUT upload), /v2/lm/artifacts, /v2/lm/executions (genai-evaluations and genai-optimizations run as AI Launchpad Optimizations jobs), /v2/lm/metrics (tagFilters child-of), /v2/lm/evaluationMetrics, /v2/registry/v2/orchestrationConfigs, object store secrets GET/PATCH/DELETE; a practice object store (bucket genai-practice-bucket) with boto3 and botocore stand-ins (upload_file, download_file, list_objects_v2 paginator, get_object), results.db as a real SQLite file (run, configuration, submission, submission_result, evaluation_result), sample datasets medicalqna_dataset.csv, emanual.csv, facility-train.json; API Client body mode File / Binary and sample folders 09_evaluation, 10_prompt_optimization; Python paths for the evaluation quickstart, comprehensive evaluation, evaluation with grounding and prompt optimization, Bruno paths for the quickstart, comprehensive and prompt optimization | #/bas/<space>, #/api-client | aic-api.js, lp-optim.js, bas-nb.js, apic.js, tools/pysdk (boto3, botocore, json2html), pr-items-code.js | SAP's notebook code and Bruno collections of the 4 tutorials | developers.sap.com tutorials ai-core-genaihub-evaluation, -evaluation-comprehensive, -evaluation-with-grounding, -prompt-optimization; SAP AI Core API reference | 176-177 | practice: evaluation |
| Phase 4 batch 1 (multimodal): js/pr-items-p4.js with ai-core-gpt4o-consumption (paths curl in the BAS terminal, API Client folder 11_multimodal_gpt4o, Python SDK) and ai-core-genaihub-multimodal-usage (SAP's Streamlit chatbot). New runtime: Streamlit in BAS (js/bas-st.js, tools/pysdk/streamlit, streamlit_mic_recorder), Gemini generateContent route and GenerativeModel, image/audio/video understanding (js/fakellm-media.js), git clone of SAP-samples/aicore-genai-samples (js/bas-git-samples.js), binary files in the dev space, curl to SAP AI Core from the terminal, Markdown tables in chat answers. |
| Phase 4 batch 2 (own models with Ollama): ai-core-custom-llm and ai-core-custom-slm (paths API Client folder 12_ollama and Python). New: docker CLI in the BAS terminal (login, build reading the Dockerfile, push, images, tag; js/ollama.js), serving template ollama in folder ollama of the practice repository, Docker registry secrets keep their auths and decide whether the pod can pull the image (DEAD with ImagePullBackOff/ErrImagePull otherwise), Ollama API behind the deployment URL (/v1/api/pull, tags, show, ps, generate, chat, delete, version and /v1/chat/completions; JSON mode, streaming NDJSON, models gone after stop). |
| Phase 4 batch 3 (prompt optimization for tool calling): prompt-optimization-tool-calling, prompt-optimization-tool-calling-response-formatting, prompt-optimization-custom-metric (paths Python with SAP's notebook code, Bruno = API Client folder 13_prompt_optimization_tools). New: practice dataset BFCL_v3_parallel_multiple_10tools.json (js/bfcl.js) plus the four ready-made files, optimization configs with trainDataset/testDataset/customMetricId (custom metric or JSON_Match), the optimizer writes a tool-calling system prompt (tool list, JSON format learned from the first golden), the model answers base prompt in prose / optimized prompt in JSON tool calls / json_schema exactly, ResponseFormatJsonSchema, execution.get_logs, pydantic loaded from Pyodide. |
| Phase 4 batch 4 (observability, batch consumption): ai-core-genaihub-inference-observability and ai-core-genaihub-batch-consumption (path Bruno with SAP's own collections). New: js/apic-bru.js opens Bruno folders (classic .bru and OpenCollection .yml) with "Open Collection (Bruno folder)"; js/apic-sap-cols.js bundles SAP's two collections; js/aic-obs.js serves /v2/observability (inferences, feedback, labels, delete requests; recording via the persistence-mode headers, ai-inference-id response header, full mode to S3) and /v2/llm-batch-service/v1/batches (validation errors of the tutorial, clock-based statuses, output.jsonl and error.jsonl in the object store, cancel, delete). API Client sample folder 14_batch_consumption. Test "practice: inference observability". Images 182-184. |
| Phase 4 batch 5a (SAP RPT-1): ai-core-genaihub-sap-rpt-model-usage (paths Python notebook, Deno notebook, Bruno with SAP's own collection). New: js/rpt.js serves /predict, /predict_parquet for deployments of sap-rpt-1-small/-large (request validation, regression value + interval, classification label + confidence, metadata), js/rpt-data.js holds SAP's payment-delay dataset, practice/sap-rpt/ the xlsx and parquet files; gen_ai_hub.proxy.native.sap (RPTClient, RPTRequest...), @sap-ai-sdk/rpt (predictWithoutSchema, predictWithSchema, predictParquet), npm:xlsx and @sap-cloud-sdk/resilience stand-ins, Deno.stat; openpyxl, et_xmlfile and tabulate wheels bundled in js/py-wheels.js (installed with micropip); API Client multipart form bodies with file parts. Test "practice: SAP RPT-1". Images 185-187. |
| Phase 4 batch 5b (tabular AI, Prior Labs): ai-core-tabular-ai-orchestration (paths Bruno with SAP's TabularAI collection, Python notebook) and ai-core-prior-labs-langgraph (path Python agent in BAS). New: HANA Cloud Central data lake genai-practice-hdl (Data Lake, Files) with Overview/Files/Configuration, file upload and Manage Configuration (trusts, authorizations by subject pattern and roles; js/tab-ai.js HDL); Context Registry /v2/admin/tcr (data destinations, tabular artifacts, scenario configurations, statuses, 401 with AI Core's subject DN until authorized, delete, cleanup); scenario tabular-orchestration with /predict over the used-cars sample (js/tab-cars.js), context selection strategies random/heuristic/auto/none, numRows limits per sap-rpt-1.5 model, topK; executable prior-labs with tabpfn-3.5-plus (x_train/y_train/x_test, mean/preds/probas); litellm and langchain_litellm stand-ins (sap/<model> through the orchestration deployment), orchestration tool loops answer from tool results. Test "practice: tabular AI orchestration". Images 188-190. |
| Phase 6 batch 1 (Joule Studio additions): joulestudio-document-grounding (S3 object store + aws CLI in BAS, Control Tower destinations imported from SAP's JSON, document analysis indexing .docx/.txt/.md/.html, Documents tool in a Joule agent), joule-studio-codejam-8-subagent-mcp (MCP server destination cap-mcp-convert-currency with tool discovery, currency subagent, table output), ai-skills-library (new product #/skills with 193 skills from the public catalog, search/filters/detail/install methods, Register a New Skill, `npx skills add` and `npx @sap/skill-install` in BAS, git remote/push to a GitHub repo). Test "practice: joule document grounding...". Images 191-194. |
| Phase 6 batch 2 (intent-based Joule Studio agents): joule-studio-hr-onboarding-assistant, joule-studio-fi-collection-workbench, joule-studio-cx-agent-create, joule-studio-fi-collection-assistant, joule-studio-scm-equipment-assistant. New: js/pr-items-intent.js (PR.intentTut: create → intent → requirement → specification → solution → testing → try, checked from jw-sol/jw-try events), js/jw-data2.js (profiles AI Sales Assistant, AR Collection Email, Equipment Troubleshooting Agent with their own simulated data and answers), "How can I use / test this?" answers for every generated agent, typed answers to clarifying questions, Try now emits events. Test "practice: joule studio intent agents". Image 195. |
