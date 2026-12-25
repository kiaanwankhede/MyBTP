/* The commands of a terminal for the practice model: what a developer on SAP BTP types (cf, cds, mbt, btp, npm, git, pip, docker, kubectl …).
   "What does cf push do?", "Explain: cds deploy --to hana", "What does -k mean in cf push?", "npm install && npm start".
   Own words. A row is 'usage | what it does | options | note | example': <name> in the usage is a place from PLACE, options are separated
   by ' ; ' and look like '-m,--memory <512M> text', where <512M> is a sample of the value. Loads after fakellm-vs.js. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.TERMS) return;
  const F = FakeLLM;

  // the places in a usage: [what stands there, a sample]
  const PLACE = {
    app: ['the name of the app', 'my-app'], app2: ['the app that is called', 'my-api'], newname: ['the new name', 'my-new-app'], space: ['the name of the space', 'dev'], org: ['the name of the org', 'my-org'],
    endpoint: ['the address of the API endpoint', 'https://api.cf.us10-001.hana.ondemand.com'], instance: ['the name of the service instance', 'my-hana'], offering: ['the service, as the marketplace calls it', 'xsuaa'], plan: ['the service plan', 'application'],
    newinstance: ['the name that the new instance gets', 'my-xsuaa'], key: ['the name of the service key', 'my-key'], variable: ['the name of the variable', 'LOG_LEVEL'], value: ['its value', 'debug'], domain: ['the domain of the address', 'cfapps.us10-001.hana.ondemand.com'],
    mtar: ['the MTA archive, the result of `mbt build`', 'mta_archives/my-app_1.0.0.mtar'], mta: ['the ID of the MTA', 'my-app'], plugin: ['the plug-in', 'multiapps'], user: ['the user', 'asha@example.com'], role: ['the role', 'SpaceDeveloper'], path: ['the path of the request', '/v3/apps'],
    project: ['the name of the project and of its folder', 'my-project'], features: ['the features, separated by commas', 'hana,xsuaa,mta'], service: ['the service', 'CatalogService'], cdsservice: ['the entry in `cds.requires` that gets the credentials', 'db'],
    model: ['the CDS file or folder', 'srv'], edmx: ['the file with the description of the API', 'API_BUSINESS_PARTNER.edmx'], setting: ['the part of the settings', 'requires.db'], apiname: ['the external service', 'API_BUSINESS_PARTNER'],
    object: ['the kind of object, as group/object', 'accounts/subaccount'], id: ['the ID or the name of the object', '<ID>'], package: ['the package', 'dotenv'], pypackage: ['the package', 'sap-ai-sdk-gen'], script: ['the name of the script in `package.json`', 'build'], tool: ['the tool', 'cds'],
    jsfile: ['the program', 'app.js'], tsfile: ['the program', 'app.ts'], pyfile: ['the program', 'main.py'], pyapp: ['the file and the name of the app object in it', 'main:app'], testfile: ['the file or folder with the tests', 'test_main.py'], venv: ['the folder for the environment', '.venv'],
    url: ['the address of the repository', 'https://github.com/acme/my-app.git'], web: ['the address', 'https://api.example.com/orders'], folder: ['the folder', 'my-folder'], file: ['the file', 'README.md'], files: ['the files, a dot means everything in this folder', '.'], target: ['the new place or name', 'backup.txt'],
    branch: ['the name of the branch', 'my-feature'], remote: ['the short name of the remote repository', 'origin'], commit: ['the commit', 'a1b2c3d'], tag: ['the name of the tag', 'v1.0.0'], gitsetting: ['the setting', 'user.name'],
    context: ['the folder whose files Docker may use, a dot means this folder', '.'], image: ['the image', 'my-app:1.0'], container: ['the name or the ID of the container', 'my-app'], command: ['the command that runs there', 'sh'], registry: ['the registry', 'ghcr.io'],
    kind: ['the kind of object', 'pods'], name: ['the name', 'my-app'], release: ['the name of the release', 'my-app'], chart: ['the chart, a folder or a package', './chart'], deployment: ['what is meant, as kind/name', 'deployment/my-app'], ports: ['the port on your computer and the port in the cluster', '8080:80'],
    llm: ['the model', 'llama3.2'], text: ['the text that is searched', 'ERROR'], words: ['this text', '"ready"'], old: ['the file or the folder', 'old.txt'], assign: ['name and value of the variable', 'LOG_LEVEL=debug'], rights: ['the rights', '+x'], host: ['the computer', 'server.example.com'], process: ['the number of the process', '4711'], check: ['the kind of check', 'http'], newimage: ['the new name', 'ghcr.io/acme/my-app:1.0'], jqfilter: ['what you want to have from the JSON', "'.value[0]'"], server: ['the program of the MCP server', 'server.py'], archive: ['the archive', 'files.tar.gz'],
  };
  // features of `cds add`
  const FEATURE = { hana: 'the settings for SAP HANA Cloud in production', xsuaa: 'sign-in and roles with XSUAA, with the file `xs-security.json`', mta: 'the file `mta.yaml`, the plan for building and deploying', approuter: 'the approuter, which takes care of the login in front of the app', data: 'CSV files for the first rows of each entity, in `db/data/`', http: 'files with sample requests in `test/http/`', handler: 'files with the frame of your handlers', sample: 'the bookshop sample with a user interface', 'tiny-sample': 'a very small sample without a user interface', typescript: 'the settings for TypeScript', typer: 'types for your entities, so the editor can complete names', sqlite: 'the database SQLite for tests', postgres: 'the settings for PostgreSQL', helm: 'the files for Kyma and other Kubernetes clusters', kyma: 'the files for Kyma', containerize: 'the build plan for container images', pipeline: 'a pipeline that builds and deploys', ias: 'sign-in with SAP Cloud Identity Services', ams: 'authorizations of SAP Cloud Identity Services', multitenancy: 'the settings for several customers (tenants) in one app', extensibility: 'extensions by customers', toggles: 'feature toggles', connectivity: 'access to systems in your own network', destination: 'the destination service', 'html5-repo': 'the storage for the files of the user interface', portal: 'a launchpad of your own', 'application-logging': 'the service for logs', 'audit-logging': 'the log of who has read or changed personal data', notifications: 'notifications in SAP Build Work Zone', attachments: 'files that belong to an entity', lint: 'rules that check the model', kafka: 'messages with Kafka', 'enterprise-messaging': 'messages with SAP Event Mesh', 'file-based-messaging': 'messages through a file, for tests', 'local-messaging': 'messages inside one process', 'redis-messaging': 'messages with Redis', esm: 'modern modules (`import`) in Node.js', completion: 'completion of the commands in your terminal' };

  /* ---------- the commands, by tool: [name, how its help is called, rows] ---------- */
  const TOOLS = {
    cf: ['Cloud Foundry', c => `cf help ${c}`, [
      'cf login | signs you in to Cloud Foundry and lets you choose the org and the space in which you work. | --sso signs you in with a one-time passcode from the browser instead of the password ; -a <https://api.cf.us10-001.hana.ondemand.com> the API endpoint of your subaccount ; -o <my-org> the org ; -s <dev> the space ; -u <asha@example.com> the user ; -p <…> the password. Better leave it out, it stays in the history of the terminal ; --sso-passcode <…> the passcode itself, for scripts ; --origin <sap.ids> the identity provider | The API endpoint stands in the cockpit on the overview page of the subaccount. With `--sso` the terminal shows a link: copy the passcode there and paste it. You do not see it while you paste. | cf login -a https://api.cf.us10-001.hana.ondemand.com --sso',
      'cf logout | signs you out and removes the stored token from your computer.',
      'cf api <endpoint> | shows to which landscape the cf CLI sends its commands, or sets another one. | | The address stands in the cockpit on the overview page of the subaccount.',
      'cf target | shows to which org and space your commands go, or changes them. | -o <my-org> the org ; -s <dev> the space | Look here first when an app or a service seems to be missing: mostly you are in another space. | cf target -o my-org -s dev',
      'cf orgs | lists the orgs that you may use.',
      'cf spaces | lists the spaces of your org.',
      'cf create-space <space> | creates a space in your org. | -o <my-org> another org | You need the role Org Manager for it.',
      'cf apps | lists the apps of the space with their state, the running instances and the addresses (routes).',
      'cf app <app> | shows one app in detail: the state of every instance, its processor time, memory and disk, and since when it runs. | | `crashed` or `starting` for a long time? Then `cf logs <app> --recent` tells you why.',
      'cf push <app> | uploads the files of this folder to Cloud Foundry. A buildpack turns them into something that can run, then the app starts and gets a web address. | -f,--manifest <manifest.yml> the file with the settings of the app. Without it `manifest.yml` in this folder counts ; -m,--memory <512M> memory of each instance ; -k,--disk <1G> disk space of each instance ; -i,--instances <2> how many instances run ; -p,--path <dist> the folder or file that is uploaded ; -b,--buildpack <python_buildpack> the buildpack. Without it Cloud Foundry finds the right one by the files ; -c,--start-command <"node server.js"> the command that starts the app ; --no-start only uploads, for example because you want to bind services first ; --no-route gives the app no address, for example for a worker ; --random-route makes up an address, so that it is still free ; --strategy <rolling> replaces the instances one after the other, so the app stays reachable ; -t,--app-start-timeout <180> how many seconds the start may take ; -u,--health-check-type <http> how the platform checks the app: port, http or process ; -s,--stack <cflinuxfs4> the operating system below the app ; --var <name=value> a value for a variable `((name))` in the manifest ; --vars-file <vars.yml> a file with values for the variables of the manifest ; -o,--docker-image <my-registry/my-app:1.0> starts a container image instead of files ; --no-manifest ignores `manifest.yml` | Folders such as `node_modules` and `.venv` and files with secrets belong into `.cfignore`, then they stay on your computer. A project with `mta.yaml` is deployed with `mbt build` and `cf deploy` instead. | cf push my-app -m 512M',
      'cf start <app> | starts an app that was stopped.',
      'cf stop <app> | stops an app. Its files, its address and its services stay, and it needs no memory any more. | | `cf start <app>` brings it back.',
      'cf restart <app> | stops an app and starts it again from the version that is already built. New values of variables and new bindings are read at the start. | --strategy <rolling> replaces the instances one after the other, so the app stays reachable | It uploads nothing: for changed files take `cf push`.',
      'cf restage <app> | builds an app again from the files that you uploaded last, and starts it. | --strategy <rolling> replaces the instances one after the other, so the app stays reachable | You need it when the buildpack has to see a change, for example a new variable for the build or a newer version of the buildpack. After `cf set-env` and `cf bind-service` it is the safe choice, although `cf restart` is often enough. It uploads nothing: for changed files take `cf push`.',
      'cf delete <app> | deletes an app and its files. | -r also deletes its addresses (routes) ; -f does not ask | Service instances and their data stay. There is no way back except a new `cf push`.',
      'cf rename <app> <newname> | gives an app another name. Its address stays the same.',
      'cf scale <app> | changes how many instances an app has and how much memory and disk each one gets. Without options it shows the present values. | -i <3> number of instances ; -m <1G> memory of each instance ; -k <2G> disk space of each instance ; -f does not ask before the restart | More instances start beside the others. Other memory or disk space needs a restart. The next `cf push` takes the values of the manifest again. | cf scale my-app -i 3',
      'cf logs <app> | shows the messages of an app and of the platform while they arrive. **Ctrl+C** ends it. | --recent shows the last messages and comes back | `[APP/…]` are lines of your program, `[STG/…]` of the build, `[RTR/…]` the requests. The storage is small, so read the lines soon after the error. | cf logs my-app --recent',
      'cf events <app> | shows what happened to an app and who did it: started, stopped, crashed, scaled, updated. | | A crash has the reason beside it, for example `exited with status 137` when the memory was not enough.',
      'cf env <app> | shows the environment variables of an app: the credentials of its services in `VCAP_SERVICES`, facts about the app in `VCAP_APPLICATION` and your own ones. | | The output contains passwords, so do not paste it into a chat or a ticket.',
      'cf set-env <app> <variable> <value> | sets an environment variable of an app. | | The app sees it after the next start: `cf restage <app>`. Passwords do not belong here, because everybody in the space can read them with `cf env`.',
      'cf unset-env <app> <variable> | removes an environment variable of an app. | | The change counts after the next start.',
      'cf ssh <app> | opens a shell inside the container of an app, so that you can look at its files and processes. | -c <"ls -l"> runs one command there and comes back ; -i <1> the number of the instance ; -L <8080:localhost:8080> makes a port of the container reachable on your computer ; -N opens only this tunnel and no shell | What you change there is gone after the next start. If it is refused: `cf enable-ssh <app>`, then `cf restart <app>`.',
      'cf enable-ssh <app> | allows `cf ssh` for an app. It counts after a restart.',
      'cf services | lists the service instances of the space, with their plan, the apps that use them and the result of the last operation. | | An instance that you look for is missing? Then it lies in another space, or it was made for the whole subaccount in the cockpit.',
      'cf service <instance> | shows one service instance: its plan, the apps that use it and how the last operation ended. | | `create in progress` means: wait. SAP HANA Cloud needs some minutes.',
      'cf marketplace | lists the services and plans that you may use in this org. | -e <hana> only this service, with its plans | A service is missing? Then the subaccount has no entitlement for it. | cf marketplace -e hana',
      'cf create-service <offering> <plan> <newinstance> | creates an instance of a service, for example a database container or the sign-in service. | -c <xs-security.json> settings as JSON, or a file with them ; -t <"db"> tags by which a program finds the service ; -w,--wait waits until the instance is ready | `cf marketplace` shows the services and plans, `cf service <instance>` how far it is. | cf create-service xsuaa application my-xsuaa -c xs-security.json',
      'cf update-service <instance> | changes the plan or the settings of a service instance. | -c <xs-security.json> the new settings ; -p <standard> the new plan | | cf update-service my-xsuaa -c xs-security.json',
      'cf delete-service <instance> | deletes a service instance together with everything that is stored in it. | -f does not ask | Bindings and keys must be gone first. For a database this deletes the data, and nobody can bring it back.',
      'cf bind-service <app> <instance> | gives an app the credentials of a service instance. They appear in its variable `VCAP_SERVICES`. | -c <{"permission":"read"}> settings for this binding as JSON | The app sees them after the next start: `cf restage <app>`. For a program on your own computer take a service key or `cds bind`.',
      'cf unbind-service <app> <instance> | takes the credentials of a service instance away from an app.',
      'cf create-service-key <instance> <key> | creates credentials of a service instance for somebody outside of Cloud Foundry, for example a program on your computer or an API client. | -c <{"xsuaa":{"credential-type":"x509"}}> settings for this key as JSON | `cf service-key <instance> <key>` shows it. Treat it like a password and delete it when nobody needs it.',
      'cf service-key <instance> <key> | shows the credentials of a service key as JSON: addresses, client ID and secret. | | They belong into an `.env` file that is not committed, never into the code.',
      'cf service-keys <instance> | lists the names of the service keys of an instance.',
      'cf delete-service-key <instance> <key> | deletes a service key. Programs that use it can no longer sign in. | -f does not ask',
      'cf create-user-provided-service <instance> | stores the address and the credentials of a system outside of the platform as a service instance, so that apps get them like those of any other service. | -p <{"url":"https://…"}> the credentials as JSON',
      'cf routes | lists the addresses of the space and the apps behind them.',
      'cf map-route <app> <domain> | gives an app one more address. | -n,--hostname <shop> the first part of the address ; --path <api> a path behind it | | cf map-route my-app cfapps.us10-001.hana.ondemand.com -n shop',
      'cf unmap-route <app> <domain> | takes an address away from an app. | -n,--hostname <shop> the first part of the address',
      'cf deploy <mtar> | deploys an MTA archive: it creates the services that are missing, uploads all modules, connects them and starts them. | -e <prod.mtaext> a file with other values, for example for production ; -f does not ask ; --strategy <blue-green> starts the new version beside the old one and changes over when it works ; --delete-services deletes services that the new version no longer names, with their data ; --version-rule <ALL> also allows an older or the same version ; --retries <0> how often a failed step is repeated | The command comes from a plug-in: `cf install-plugin multiapps`. The archive is made by `mbt build`, and `cds up` does both.',
      'cf undeploy <mta> | removes a deployed MTA with all its apps. | --delete-services also deletes its service instances with their data ; --delete-service-keys also deletes their keys ; -f does not ask | `cf mtas` shows the IDs.',
      'cf mtas | lists the MTAs that are deployed in the space.',
      'cf mta <mta> | shows the apps and services of one deployed MTA.',
      'cf dmol | downloads the logs of a deployment. | -i <operation ID> the number that `cf deploy` has shown | It is short for `cf download-mta-op-logs`. Read the file of the module that failed first.',
      'cf html5-list | lists the HTML5 apps of the subaccount that lie in the HTML5 application repository. | -d also shows the destinations ; -u shows their addresses | It needs the plug-in `html5-plugin`.',
      'cf install-plugin <plugin> | adds commands to the cf CLI, for example `cf deploy` with the plug-in `multiapps`. | -r <CF-Community> the list from which it comes ; -f does not ask',
      'cf plugins | lists the plug-ins of your cf CLI and their commands.',
      'cf buildpacks | lists the buildpacks of the landscape, the build tools for each language.',
      'cf run-task <app> | runs a command once in a new container of an app, for example a script that loads data. | -c,--command <"python load.py"> the command ; --name <load-data> a name for the task ; -m <1G> memory ; -k <1G> disk space | `cf logs <app> --recent` shows what it has written. | cf run-task my-app -c "python load.py"',
      'cf tasks <app> | lists the tasks of an app and how they ended.',
      'cf set-space-role <user> <org> <space> <role> | gives a person a role in a space: SpaceDeveloper, SpaceManager, SpaceAuditor or SpaceSupporter.',
      'cf space-users <org> <space> | lists who has which role in a space.',
      'cf org-users <org> | lists who has which role in an org.',
      'cf oauth-token | prints the access token of your session. | | Whoever has it can work in your name until it expires, so do not share it.',
      'cf curl <path> | sends a request to the API of Cloud Foundry with your session. | -X <POST> the method ; -d <{…}> the body',
      'cf add-network-policy <app> <app2> | allows an app to call another one directly, without going through the internet. | --port <8080> the port ; --protocol <tcp> the protocol',
      'cf set-health-check <app> <check> | says how the platform checks whether an app is healthy: port, http or process. | | It counts after a restart.',
    ]],
    cds: ['CAP', c => `cds help ${c}`, [
      'cds init <project> | creates a new CAP project: a folder with `app/` for user interfaces, `db/` for the data model, `srv/` for the services and `package.json`. | --add <sample,hana> adds features at once ; --nodejs a project in Node.js ; --java a project in Java | Go on with `cd <project>`, `npm install` and `cds watch`.',
      'cds add <features> | adds features to a CAP project: it changes `package.json` and writes the files that they need. | --for <production> the profile for which the settings count ; --filter <Books> with data, http and handler: only entities with this name ; --records <5> with data: how many sample rows each entity gets | It changes only your project. Services in the cloud are created when you deploy.',
      'cds watch | starts a CAP project on your own computer and starts it again after every change of a file. It takes a small database in the memory (SQLite) with the rows of your CSV files, and made-up users instead of a real sign-in. The app answers at `http://localhost:4004`; **Ctrl+C** stops it. | --profile <hybrid> takes the settings of this profile too. With `hybrid` the app uses the cloud services that you have connected with `cds bind` ; --port <4005> another port ; --include <../shared> also watches this folder ; --exclude <.idea/> does not watch this folder ; --debug lets a debugger connect',
      'cds serve <service> | starts the services of a CAP project once, without watching the files. `cds serve all` starts all of them. | --port <4005> another port ; --profile <hybrid> takes the settings of this profile too ; --with-mocks plays external services with sample data | While you develop, `cds watch` is more practical.',
      'cds run | starts the services of a CAP project, like `cds serve all`. | --profile <hybrid> takes the settings of this profile too',
      'cds deploy | creates the tables and views of your data model in a database and loads the CSV files. The app itself is not deployed. | --to <hana> the database: `hana` makes a container in SAP HANA Cloud when there is none yet, `sqlite` writes a file. A name behind a colon chooses the instance, `hana:my-db` ; --dry only shows the SQL statements and changes nothing ; -o,--out <schema.sql> writes the output into a file ; --profile <production> takes the settings of this profile | For SAP HANA you must be signed in (`cf login`), and the space must reach the database. The whole application goes to the cloud with `cds up`. | cds deploy --to hana',
      'cds bind <cdsservice> | connects the project on your computer with a service in the cloud, so that you can test with the real one. Only the names are stored (in `.cdsrc-private.json`); the credentials are read at every start. | -2,--to <my-hana> the service instance in the cloud. Several with commas, and with a colon a certain service key, `my-hana:my-key` ; -4,--for <test> the profile. Without it `hybrid` ; -a,--to-app-services <my-app-srv> all services of this app ; --kind <hana> the kind of service, when cds cannot find it out ; --exec runs the command behind it with these credentials ; --on <k8s> takes the services of a Kubernetes cluster ; --credentials <{…}> replaces single values | You must be signed in (`cf login`). Then start with `cds watch --profile hybrid`. | cds bind -2 my-hana',
      'cds build | prepares a CAP project for the cloud: it turns the CDS files into what the database and the server need and writes that into the folder `gen/`. | --production takes the settings for production, for example SAP HANA instead of SQLite ; --for <hana> only this part | You seldom type it yourself, because `mbt build` and `cds up` call it. It helps when you want to see what will be deployed.',
      'cds up | builds a CAP project and deploys it to Cloud Foundry in one step. | --to <k8s> deploys to Kyma ; --overlay <prod.mtaext> a file with other values, for example for production | Prepare the project once with `cds add hana,xsuaa,mta`, and sign in with `cf login`.',
      'cds compile <model> | translates CDS files into another form and prints it, so you see what CAP makes of your model. | --to <sql> the form: sql, hana, edmx, openapi, json, yaml or mermaid ; --service <CatalogService> only this service ; --dialect <hana> the kind of SQL ; -o,--dest <gen> writes files into this folder | | cds compile srv --to edmx',
      'cds import <edmx> | reads the description of a foreign API and makes a model of it in `srv/external/`, so that your app can call the API like a service of its own. | --as <cds> writes the model as a CDS file ; --keep-namespace keeps the names of the file',
      'cds mock <apiname> | plays an external service on your computer, with made-up data, so that you can work without the real system.',
      'cds env <setting> | shows the settings that count at the moment, put together from `package.json`, `.cdsrc.json`, `.env` and the profile. | --profile <hybrid> shows them for this profile | Look here when a setting does not seem to work.',
      'cds repl | opens a console in which you try functions and queries of CAP line by line. | --run <.> starts the project first ; --use <ql> makes the functions of this module available | `.exit` leaves it.',
      'cds lint | checks the CDS files with rules, for example for missing roles or doubtful names.',
      'cds debug <app> | starts a project so that you can stop it at a line and look at the values. With the name of an app it connects to the running app in Cloud Foundry.',
      'cds export <model> | makes a package from a service, so that other CAP projects can use its API.',
      'cds test | runs the tests of a CAP project.',
      'cds version | shows the versions of CAP, Node.js and the packages of the project. | --markdown writes them as a table, good for a ticket',
      'cds help | lists the commands of cds. `cds help deploy` explains one.',
    ]],
    mbt: ['the Cloud MTA Build Tool', c => `mbt ${c} --help`, [
      'mbt build | builds a project after the plan in `mta.yaml`: every module gets built, then all of them are packed into one archive in `mta_archives/`. | -t,--target <build> the folder for the archive ; --mtar <my-app.mtar> the name of the archive ; -s,--source <.> the folder with `mta.yaml` ; -e,--extensions <dev.mtaext> a file with other values ; -p,--platform <cf> the platform | Then deploy the archive with `cf deploy mta_archives/<name>.mtar`. SAP Business Application Studio has the tool already, elsewhere: `npm install -g mbt`.',
      'mbt validate | checks whether `mta.yaml` is correct, without building anything.',
      'mbt init | writes a Makefile for the project, with which you can build step by step.',
    ]],
    btp: ['the btp CLI', c => `btp help ${c}`, [
      'btp login | signs you in to your global account of SAP BTP, so that you can manage subaccounts, entitlements and users by commands. | --sso signs you in with the browser ; --url <https://cli.btp.cloud.sap> the address of the server ; --subdomain <my-global-account> the subdomain of the global account | The cf CLI has a sign-in of its own (`cf login`). | btp login --sso',
      'btp target | chooses the global account, directory or subaccount for the next commands. | -sa,--subaccount <ID> the subaccount ; -dir,--directory <ID> the directory ; -ga,--global-account the global account | Without options you choose from a list.',
      'btp list <object> | lists objects of one kind, for example subaccounts, entitlements or service instances. | -sa,--subaccount <ID> of this subaccount | Kinds are, for example, accounts/subaccount, accounts/entitlement, accounts/subscription, services/instance, security/user and security/role-collection.',
      'btp get <object> <id> | shows the details of one object. | -sa,--subaccount <ID> of this subaccount',
      'btp create <object> | creates an object, for example a subaccount or a service instance. | --display-name <"Development"> the name ; --region <us10> the region ; --subdomain <my-dev> the subdomain | | btp create accounts/subaccount --display-name "Development" --region us10 --subdomain my-dev',
      'btp delete <object> <id> | deletes an object. | --confirm does not ask',
      'btp assign <object> <id> | gives somebody something, mostly a role collection or an entitlement. | --to-user <asha@example.com> the user ; --to-group <Developers> the group ; --of-idp <sap.default> the identity provider | | btp assign security/role-collection "Subaccount Viewer" --to-user asha@example.com',
      'btp logout | signs you out of the btp CLI.',
    ]],
    npm: ['npm', c => `npm help ${c}`, [
      'npm install <package> | loads packages into the folder `node_modules`. Without a name it loads everything that `package.json` lists, with a name it adds this package to the list. | -D,--save-dev the package is needed only for development, not in production ; -g,--global installs a tool for your whole computer, not for the project ; --legacy-peer-deps ignores that packages want other versions of each other ; --force installs in spite of conflicts ; --omit <dev> leaves out the packages for development ; --save-exact writes the exact version into `package.json` | `node_modules` does not belong into Git, `package-lock.json` does. | npm install dotenv',
      'npm ci | deletes `node_modules` and loads exactly the versions that stand in `package-lock.json`. | --omit <dev> leaves out the packages for development | It is meant for pipelines and servers, where every run must give the same result.',
      'npm init | creates `package.json`, the file that describes a project. | -y takes the suggested values without questions ; -w <packages/app> a part of a bigger project',
      'npm start | runs the script `start` of `package.json`, mostly the program itself. | | If there is no such script, npm runs `node server.js`.',
      'npm test | runs the script `test` of `package.json`. | | What stands behind `--` goes to the test program: `npm test -- --watch`.',
      'npm run <script> | runs a script that stands in `package.json` below `scripts`. Without a name it lists them. | -w <packages/app> in this part of the project | What stands behind `--` goes to the script.',
      'npm uninstall <package> | removes a package from `node_modules` and from `package.json`. | -g,--global a tool of your whole computer',
      'npm update | loads newer versions, as far as the ranges in `package.json` allow it.',
      'npm outdated | shows which packages have newer versions.',
      'npm audit | shows known security holes in the packages of your project. `npm audit fix` loads repaired versions. | --omit <dev> leaves out the packages for development ; --force also takes versions that may break something',
      'npm list | shows the installed packages and what they need. | -g,--global the tools of your whole computer ; --depth <0> only the packages that you have asked for ; --all everything below them',
      'npm publish | uploads your package to the public list of npm, or to the registry of your company. | --access <public> everybody may load it ; --dry-run only shows what would happen',
      'npm config <set> | shows or changes the settings of npm, for example the registry from which packages come.',
      'npm view <package> | shows facts about a package from the registry: versions, licence, dependencies.',
      'npm exec <tool> | runs a tool of a package, like `npx`.',
      'npm link | uses a package from another folder of your computer instead of the published one.',
    ]],
    npx: ['npx', () => 'npx --help', ['npx <tool> | runs a tool from an npm package without installing it for good. It takes the version of your project; if there is none, it loads the package for this one call. | -y,--yes does not ask before loading ; -p,--package <@sap/cds-dk> the package in which the tool lies | | npx cds version']],
    node: ['Node.js', () => 'node --help', ['node <jsfile> | runs a JavaScript file outside of the browser, with Node.js. | --watch starts it again after every change ; --env-file <.env> reads environment variables from this file ; --test runs the tests ; --inspect lets a debugger connect ; -e <"console.log(1)"> runs the code that stands behind it ; -v,--version shows the version']],
    tsx: ['tsx', () => 'npx tsx --help', ['tsx <tsfile> | runs a TypeScript file directly, without translating it first.', 'tsx watch <tsfile> | runs a TypeScript file and starts it again after every change.']],
    tsc: ['TypeScript', () => 'npx tsc --help', ['tsc | checks TypeScript files and translates them into JavaScript, by the settings in `tsconfig.json`. | --noEmit only checks, writes nothing ; --init creates `tsconfig.json` ; -w,--watch starts again after every change ; -p,--project <tsconfig.json> the file with the settings']],
    git: ['Git', c => `git help ${c}`, [
      'git init | makes the folder a repository: from now on Git can remember its versions. | -b <main> the name of the first branch',
      'git clone <url> | copies a repository with its whole history to your computer. | -b,--branch <dev> this branch ; --depth <1> only the newest commit, which is faster',
      'git status | shows on which branch you are, which files have changed and which ones are ready for the next commit. | -s,--short one short line for each file | It changes nothing, so you can call it at any time.',
      'git add <files> | chooses changes for the next commit (they are "staged"). | -A,--all everything, also deleted files ; -p,--patch asks for every changed place ; -u only files that Git knows already | `git restore --staged <file>` takes a file out again. | git add README.md',
      'git commit | saves the chosen changes as a new version, with a message that says why. It stays on your computer until `git push`. | -m,--message <"Add leave request form"> the message ; -a,--all takes all changed files that Git knows already, without `git add` ; --amend replaces the last commit, for example to correct its message. Only before you have pushed it ; --no-verify leaves out the checks that run before a commit | | git commit -m "Add leave request form"',
      'git push <remote> <branch> | sends your commits to the remote repository, for example on GitHub. | -u,--set-upstream remembers where this branch belongs, so later `git push` is enough ; --force-with-lease overwrites the remote branch, but only if nobody has pushed in between ; -f,--force overwrites the remote branch. Commits of others can get lost ; --tags also sends the tags ; -d,--delete deletes the branch there | If it is refused because the other side has commits that you do not have: first `git pull`. | git push -u origin my-feature',
      'git pull <remote> <branch> | gets the new commits from the remote repository and merges them into your branch at once. | --rebase puts your own commits on top instead of making a merge commit ; --ff-only stops when a merge would be necessary | Commit or stash your own changes first. | git pull',
      'git fetch <remote> | gets the new commits from the remote repository, but changes nothing in your files. | --all from all remote repositories ; -p,--prune forgets branches that were deleted there | Then `git log HEAD..origin/main` shows what is new, and `git merge` or `git pull` takes it over.',
      'git branch <branch> | lists the branches of your computer, or creates a new one. | -a,--all also those of the remote repository ; -d,--delete deletes a branch that is merged ; -D deletes it even if it is not merged ; -m,--move <new-name> gives the branch another name ; -r only those of the remote repository | To create one and change to it at once: `git switch -c <name>`. | git branch',
      'git switch <branch> | changes to another branch: the files in the folder become those of this branch. | -c,--create creates the branch first',
      'git checkout <branch> | changes to another branch or to an old version. It also brings back files. | -b creates the branch first ; -- separates the names of files | Newer Git has two clearer commands for it: `git switch` for branches and `git restore` for files.',
      'git restore <file> | throws away the changes in a file that are not committed yet. | --staged only takes it out of the next commit, the changes stay ; --source <HEAD~1> takes it from this version | Without `--staged` the changes are gone for good.',
      'git merge <branch> | brings the commits of another branch into the one where you are. | --no-ff always makes a merge commit ; --squash takes the changes as one, you commit them yourself ; --abort stops a merge with conflicts and goes back | When both have changed the same line, Git stops with a conflict: correct the file, then `git add` and `git commit`.',
      'git rebase <branch> | puts your commits on top of another branch, as if you had started there just now. The history stays a straight line. | -i,--interactive lets you join, reorder or drop commits ; --continue goes on after a conflict ; --abort stops and goes back ; --onto <main> the new place | It rewrites commits. So use it only for commits that nobody else has yet.',
      'git stash | puts your changes aside without a commit, so that the folder is clean again. `git stash pop` brings them back. | -u,--include-untracked also takes new files ; -m,--message <"half done"> a note | `git stash list` shows what lies there.',
      'git stash pop | brings back the changes that you put aside last, and removes them from the pile.',
      'git log | shows the commits of the branch, the newest first. | --oneline one line for each commit ; -n <5> only so many ; --graph draws the branches ; -p,--patch with the changed lines ; --author <Asha> only of this person ; --all of all branches | **q** leaves the list. | git log --oneline -n 10',
      'git diff | shows line by line what you have changed and not chosen for a commit yet. | --staged what is chosen for the next commit ; --stat only the files and the number of lines',
      'git show <commit> | shows one commit: who, when, why, and the changed lines.',
      'git reset <commit> | moves the branch back to an older commit. | --soft the changes stay and are ready for a new commit ; --mixed the changes stay in the files (this is the normal case) ; --hard throws the changes away, also those that were never committed | For commits that others already have, take `git revert`. After `--hard`, `git reflog` can still find lost commits, but not changes that were never committed. | git reset --soft HEAD~1',
      'git revert <commit> | takes back the changes of a commit by a new commit. The history stays, so it is safe for commits that others already have. | --no-edit takes the suggested message',
      'git cherry-pick <commit> | takes one single commit from another branch over to yours. | -x notes in the message where it comes from ; --abort stops and goes back',
      'git remote | shows the remote repositories that your copy knows. | -v,--verbose with their addresses | `git remote add origin <address>` connects a new repository. | git remote -v',
      'git remote add <remote> <url> | tells your repository the address of a remote one and gives it a short name, mostly `origin`.',
      'git tag <tag> | marks a commit with a name, mostly a version. | -a makes a tag with author and date ; -m <"First release"> its message ; -d deletes it | `git push --tags` sends the tags.',
      'git config <gitsetting> <value> | shows or changes a setting of Git, for example your name and e-mail address for the commits. | --global for all repositories of your computer ; --list,-l shows all of them | | git config --global user.name "Asha"',
      'git rm <file> | deletes a file and chooses this change for the next commit. | --cached only forgets the file in Git, it stays on your disk ; -r a whole folder | A password that was committed stays in the history, so change it as well.',
      'git blame <file> | shows for every line who changed it last and in which commit.',
      'git clean | deletes files that Git does not know. | -n only shows what would be deleted ; -f really deletes ; -d also folders ; -x also ignored files, for example `.env` | Look with `-n` first. What it deletes is gone. | git clean -n',
      'git reflog | lists where your branch has pointed lately. With it you find commits that seem to be lost.',
    ]],
    pip: ['pip', c => `pip help ${c}`, [
      'pip install <pypackage> | installs Python packages from the public list PyPI. | -r,--requirement <requirements.txt> all packages of this file ; -U,--upgrade takes the newest version ; -e,--editable <.> installs your own project so that changes count at once ; --user only for your user ; --pre also takes test versions ; -q,--quiet writes less | `sap-ai-sdk-gen[all]` also installs the extra parts, `openai==2.8.0` a certain version. Install into a virtual environment. | pip install -r requirements.txt',
      'pip uninstall <pypackage> | removes a Python package. | -y does not ask',
      'pip freeze | lists the installed Python packages with their exact versions, in the form of a requirements.txt. | | It also names packages that others have brought along. A list of your own needs only the packages that you import. | pip freeze > requirements.txt',
      'pip list | shows the installed Python packages. | --outdated only those with a newer version',
      'pip show <pypackage> | shows version, place and dependencies of a Python package.',
      'pip check | looks whether the installed Python packages fit together.',
    ]],
    python: ['Python', () => 'python --help', [
      'python <pyfile> | runs a Python file. | -c <"print(1)"> runs the code that stands behind it ; -i stays in the console afterwards ; -u writes every line at once, good for logs ; -V,--version shows the version ; -m <json.tool> runs a module | On some computers the command is called `python3`.',
      'python -m venv <venv> | makes a virtual environment: a folder with its own Python packages for one project. | | Switch it on with `source .venv/bin/activate` (Windows: `.venv\\Scripts\\activate`), and off with `deactivate`. The folder does not belong into Git.',
      'python -m pip <install> | runs pip for exactly this Python, which helps when several versions are installed.',
      'python -m http.server <8000> | shows the files of this folder in the browser, at `http://localhost:8000`. | | Good for a quick look, not for production.',
      'python -m json.tool <file> | prints a JSON file nicely indented and complains when it is not correct.',
    ]],
    source: ['the shell', () => '', ['source <file> | runs a file in the present shell, so that its variables stay. `source .venv/bin/activate` switches a virtual environment on. | | A dot does the same: `. .venv/bin/activate`. | source .venv/bin/activate']],
    deactivate: ['Python', () => '', ['deactivate | switches the virtual environment off again.']],
    pytest: ['pytest', () => 'pytest --help', ['pytest <testfile> | runs the tests of a Python project: all functions `test_…` in files `test_….py`. | -v,--verbose one line for each test ; -q,--quiet writes less ; -x stops at the first failed test ; -k <"leave"> only tests with this word in the name ; -s shows what the program prints ; --lf only the tests that failed last time ; -m <"not slow"> only tests with this mark']],
    uvicorn: ['Uvicorn', () => 'uvicorn --help', ['uvicorn <pyapp> | starts a Python web service, for example one that is written with FastAPI. | --reload starts it again after every change, only for development ; --host <0.0.0.0> listens on all addresses, needed in a container or in Cloud Foundry ; --port <8000> the port ; --workers <4> how many processes work at the same time | `main:app` means: the object `app` in the file `main.py`. | uvicorn main:app --reload']],
    streamlit: ['Streamlit', () => 'streamlit run --help', ['streamlit run <pyfile> | starts a Streamlit app and opens it in the browser, at `http://localhost:8501`. | --server.port <8080> another port ; --server.address <0.0.0.0> listens on all addresses ; --server.headless <true> opens no browser | It runs the file from top to bottom again after every click. | streamlit run app.py']],
    flask: ['Flask', () => 'flask --help', ['flask run | starts a Flask app on your computer, at `http://localhost:5000`. | --debug starts it again after every change and shows errors in the browser ; -p,--port <8080> another port ; -h,--host <0.0.0.0> listens on all addresses | In production a real server does this, for example Gunicorn.']],
    fastapi: ['FastAPI', () => 'fastapi --help', ['fastapi dev <pyfile> | starts a FastAPI app for development and starts it again after every change. | --port <8080> another port', 'fastapi run <pyfile> | starts a FastAPI app for production: on all addresses, without restart after changes. | --port <8080> another port ; --workers <4> how many processes work at the same time']],
    gunicorn: ['Gunicorn', () => 'gunicorn --help', ['gunicorn <pyapp> | starts a Python web service for production, with several processes. | -w,--workers <4> how many processes work at the same time ; -b,--bind <0.0.0.0:8080> address and port ; -k,--worker-class <uvicorn.workers.UvicornWorker> the kind of process, this one is for FastAPI ; -t,--timeout <120> after how many seconds a silent process is stopped']],
    jupyter: ['Jupyter', () => 'jupyter --help', ['jupyter notebook | starts Jupyter and opens the notebooks of this folder in the browser.', 'jupyter lab | starts JupyterLab, the newer interface for notebooks, and opens it in the browser.']],
    uv: ['uv', c => `uv help ${c}`, ['uv init <project> | creates a Python project with `pyproject.toml`.', 'uv add <pypackage> | adds a Python package to the project and installs it.', 'uv sync | installs exactly the packages that the project names in its lock file.', 'uv run <pyfile> | runs a Python file with the packages of the project, and installs them first if needed.', 'uv venv | makes a virtual environment, much faster than `python -m venv`.', 'uv pip install <pypackage> | installs a Python package, much faster than pip. | -r <requirements.txt> all packages of this file']],
    aicore: ['the SDK of SAP AI Core', () => 'aicore configure --help', ['aicore configure | asks for the values of your service key of SAP AI Core and stores them in your home folder, so that Python programs find them. | -p,--profile <dev> stores them below this name | Newer programs often take environment variables (`AICORE_CLIENT_ID` …) or the whole key in `AICORE_SERVICE_KEY` instead.']],
    docker: ['Docker', c => `docker ${c} --help`, [
      'docker build <context> | makes an image from the instructions in the `Dockerfile`. | -t,--tag <my-app:1.0> name and version of the image ; -f,--file <Dockerfile.dev> another Dockerfile ; --no-cache builds every step again ; --platform <linux/amd64> for this kind of computer. Needed on a Mac with an Apple chip when the image goes to SAP BTP ; --build-arg <VERSION=1.0> a value for the build | | docker build -t my-app:1.0 .',
      'docker run <image> <command> | starts a new container from an image. | -p,--publish <8080:8080> makes a port of the container reachable: first the port on your computer, then the one inside ; -d,--detach runs in the background ; -e,--env <LOG_LEVEL=debug> an environment variable ; --env-file <.env> a file with environment variables ; --rm deletes the container when it ends ; -i,--interactive keeps the input open ; -t,--tty gives it a terminal ; --name <my-app> a name for the container ; -v,--volume <./data:/data> shows a folder of your computer inside the container | | docker run --rm -p 8080:8080 my-app:1.0',
      'docker ps | lists the running containers. | -a,--all also those that have ended',
      'docker images | lists the images on your computer.',
      'docker logs <container> | shows what a container has written. | -f,--follow goes on while new lines arrive ; --tail <100> only the last lines',
      'docker exec <container> <command> | runs a command inside a running container. | -i,--interactive keeps the input open ; -t,--tty gives it a terminal | | docker exec -it my-app sh',
      'docker stop <container> | stops a container. It has ten seconds to end properly.',
      'docker rm <container> | deletes a stopped container. | -f,--force stops it first',
      'docker rmi <image> | deletes an image from your computer.',
      'docker pull <image> | loads an image from a registry to your computer.',
      'docker push <image> | uploads an image to a registry. | | Its name must begin with the registry, for example `ghcr.io/acme/my-app:1.0`, and you must be signed in (`docker login`).',
      'docker tag <image> <newimage> | gives an image one more name.',
      'docker login <registry> | signs you in to a registry for images. | -u <asha> the user ; --password-stdin reads the password from the input, so it does not stay in the history',
      'docker compose up | starts all containers that stand in `compose.yaml`. | -d,--detach in the background ; --build builds the images first',
      'docker compose down | stops and deletes the containers of `compose.yaml`. | -v,--volumes also deletes their stored data',
    ]],
    kubectl: ['Kubernetes', c => `kubectl ${c} --help`, [
      'kubectl apply | creates in the cluster what a file describes, or changes it so that it fits the file. | -f,--filename <deployment.yaml> the file, a folder or an address ; -k <overlays/dev> a folder for Kustomize ; -n,--namespace <dev> the namespace | You can run it as often as you like. | kubectl apply -f deployment.yaml',
      'kubectl get <kind> <name> | lists objects of the cluster, for example pods, services or deployments. | -n,--namespace <dev> the namespace ; -A,--all-namespaces of all namespaces ; -o,--output <yaml> the form: yaml, json or wide ; -w,--watch goes on and shows changes | | kubectl get pods -n dev',
      'kubectl describe <kind> <name> | shows everything about an object and, at the end, what happened to it. | -n,--namespace <dev> the namespace | Look at the events at the bottom when a pod does not start. | kubectl describe pod my-app',
      'kubectl logs <name> | shows what a pod has written. | -f,--follow goes on while new lines arrive ; -p,--previous of the container before the last restart, important after a crash ; -c,--container <app> the container, when the pod has several ; -n,--namespace <dev> the namespace ; --tail <100> only the last lines',
      'kubectl delete <kind> <name> | deletes objects from the cluster. | -f,--filename <deployment.yaml> everything that this file describes ; -n,--namespace <dev> the namespace | A pod that belongs to a deployment comes back by itself: delete the deployment. | kubectl delete pod my-app',
      'kubectl exec <name> | runs a command inside a pod. It stands behind `--`. | -i,--stdin keeps the input open ; -t,--tty gives it a terminal ; -c,--container <app> the container ; -n,--namespace <dev> the namespace | | kubectl exec -it my-app -- sh',
      'kubectl port-forward <deployment> <ports> | makes a port of the cluster reachable on your computer, as long as the command runs. | -n,--namespace <dev> the namespace',
      'kubectl rollout restart <deployment> | starts the pods of a deployment again, one after the other.',
      'kubectl rollout status <deployment> | waits until a new version runs everywhere, and says so.',
      'kubectl rollout undo <deployment> | goes back to the version before.',
      'kubectl scale <deployment> | changes the number of pods. | --replicas <3> how many',
      'kubectl create <kind> <name> | creates an object directly, for example a namespace or a secret. | --from-literal <KEY=value> a value for a secret ; -n,--namespace <dev> the namespace | | kubectl create namespace dev',
      'kubectl config <use-context> | shows or changes to which cluster your commands go.',
    ]],
    helm: ['Helm', c => `helm ${c} --help`, ['helm install <release> <chart> | installs an application in a Kubernetes cluster from a chart, a package of templates. | -n,--namespace <dev> the namespace ; --create-namespace creates it first ; -f,--values <values.yaml> your own values ; --set <image.tag=1.0> a single value', 'helm upgrade <release> <chart> | brings an installed application to a new version or to new values. | -i,--install installs it if it is not there yet ; -n,--namespace <dev> the namespace ; -f,--values <values.yaml> your own values ; --set <image.tag=1.0> a single value | | helm upgrade --install my-app ./chart', 'helm uninstall <release> | removes an application that was installed with Helm. | -n,--namespace <dev> the namespace', 'helm list | lists what is installed with Helm. | -A,--all-namespaces of all namespaces ; -n,--namespace <dev> the namespace', 'helm rollback <release> | goes back to an earlier version.', 'helm template <release> <chart> | shows the finished Kubernetes files without installing anything.']],
    ollama: ['Ollama', () => 'ollama --help', ['ollama run <llm> | starts a language model on your own computer and opens a chat with it in the terminal. The first time it loads the model. | --verbose also shows the speed | `/bye` ends the chat. Programs reach the model at `http://localhost:11434`.', 'ollama pull <llm> | loads a language model to your computer without starting it.', 'ollama list | shows the models on your computer and their size.', 'ollama ps | shows which models are in the memory at the moment.', 'ollama serve | starts the server of Ollama, which programs call at `http://localhost:11434`. | | On Mac and Windows the app does this for you.', 'ollama rm <llm> | deletes a model from your computer.', 'ollama create <llm> | makes a model of your own from a `Modelfile`, for example with a fixed system prompt. | -f <Modelfile> the file', 'ollama show <llm> | shows facts about a model: size, context length, licence.']],
    mcp: ['the MCP package for Python', () => 'mcp --help', ['mcp dev <server> | starts an MCP server together with the Inspector, in which you try its tools in the browser.', 'mcp run <server> | starts an MCP server. | -t,--transport <streamable-http> how clients reach it', 'mcp install <server> | enters an MCP server into the Claude desktop app.']],
    ui5: ['the UI5 CLI', c => `ui5 ${c} --help`, ['ui5 serve | shows a SAPUI5 app in the browser while you develop it. | -o,--open <index.html> opens this page ; -p,--port <8081> another port ; -c,--config <ui5-local.yaml> another file with settings', 'ui5 build | packs a SAPUI5 app for production into the folder `dist/`. | --clean-dest empties the folder first ; --all also builds the libraries that it uses', 'ui5 init | creates `ui5.yaml` for a project.']],
    fiori: ['the SAP Fiori tools', () => 'npx fiori --help', ['fiori run | shows an SAP Fiori app in the browser while you develop it, with the backend that stands in `ui5.yaml`. | -o,--open <index.html> opens this page ; -c,--config <ui5-mock.yaml> another file with settings', 'fiori deploy | uploads an SAP Fiori app to an ABAP system, by the settings in `ui5-deploy.yaml`. | --config <ui5-deploy.yaml> the file with the settings ; -t,--testMode only checks', 'fiori add <deploy-config> | adds something to an SAP Fiori app, for example the settings for the deployment.']],
    terraform: ['Terraform', c => `terraform ${c} -help`, ['terraform init | prepares the folder: it loads the providers, for example the one for SAP BTP.', 'terraform plan | shows what Terraform would create, change or delete, without doing it. | -out <plan.tfplan> stores the plan ; -var-file <dev.tfvars> a file with values', 'terraform apply | makes the changes, so that the platform fits the files. It shows the plan first and asks. | -auto-approve does not ask ; -var-file <dev.tfvars> a file with values', 'terraform destroy | deletes everything that these files have created. | -auto-approve does not ask', 'terraform fmt | writes the files in the usual layout.', 'terraform validate | checks whether the files are correct.']],
    sh: ['the shell', c => `man ${c}`, [
      'ls <folder> | lists the files of a folder. | -l with rights, owner, size and date ; -a also hidden files, whose names begin with a dot ; -h sizes that one can read ; -t the newest first',
      'cd <folder> | changes to another folder. `cd ..` goes one up, `cd` alone goes home.',
      'pwd | prints in which folder you are.',
      'mkdir <folder> | makes a folder. | -p also makes the folders above it and does not complain when it exists',
      'rm <old> | deletes files. They are not in a recycle bin, they are gone. | -r a folder with everything in it ; -f does not ask and does not complain | Look at the folder with `ls` first, above all before `rm -rf`.',
      'cp <old> <target> | copies a file. | -r a whole folder',
      'mv <old> <target> | moves a file or a folder, or gives it another name.',
      'cat <file> | prints the content of a file.',
      'less <file> | shows a long file page by page. **q** leaves it.',
      'head <file> | shows the first lines of a file. | -n <20> how many',
      'tail <file> | shows the last lines of a file. | -f goes on while new lines arrive, good for logs ; -n <100> how many',
      'grep <text> <file> | shows the lines in which a text occurs. | -r searches all files of a folder ; -i ignores capital letters ; -n with line numbers ; -v the lines without it ; -c only counts ; -l only the names of the files | | grep -rn "TODO" srv',
      'find <folder> | searches files in a folder and everything below it. | -name <"*.cds"> by the name ; -type <f> f = files, d = folders ; -mtime <-1> changed in the last days | | find . -name "*.cds"',
      'echo <words> | prints a text or a variable, for example `echo $PORT`.',
      'touch <file> | makes an empty file, or gives an existing one the present time.',
      'chmod <rights> <file> | changes who may read, write and run a file. `chmod +x` lets you run it, `chmod 600` lets only you read it. | -R a whole folder | | chmod +x deploy.sh',
      'sudo <command> | runs a command with the rights of the administrator. | | In SAP Business Application Studio you have no such rights. | sudo apt install jq',
      'export <assign> | sets an environment variable for this terminal and the programs that you start in it. | | It is gone when you close the terminal. In Windows PowerShell: `$env:NAME = "value"`. | export LOG_LEVEL=debug',
      'env | lists the environment variables.',
      'curl <web> | sends a request to a web address and prints the answer. | -X,--request <POST> the method ; -H,--header <"Content-Type: application/json"> a header ; -d,--data <{"id": 1}> the body. With it curl sends a POST ; -i,--include also shows the status and the headers of the answer ; -s,--silent shows no progress ; -o,--output <answer.json> writes the answer into a file ; -L,--location follows a redirect ; -u,--user <name:password> sign-in with user and password ; -F,--form <file=@cv.pdf> a form, for example with a file ; -v,--verbose shows everything that happens ; -N shows a stream at once ; -k,--insecure does not check the certificate. Only for a test on your own computer | | curl -s https://api.example.com/orders',
      'wget <web> | loads a file from the web.',
      'jq <jqfilter> <file> | reads values out of JSON on the command line. | -r prints a text without quotation marks ; -c in one line | | jq -r \'.access_token\' answer.json',
      'ssh <host> | opens a shell on another computer. | -i <key> the file with your key ; -p <2222> the port ; -L <8080:localhost:80> makes a port of that computer reachable on yours',
      'tar <archive> | packs files into an archive or unpacks them. | -x unpacks ; -c packs ; -z with gzip ; -f <files.tar.gz> the name of the archive ; -v lists the files ; -C <folder> into this folder | | tar -xzf files.tar.gz',
      'ps | lists the running programs. | -a,-x of all users, also those without a terminal ; -e all of them ; -f with more columns | | ps aux',
      'kill <process> | ends a program by its number. | -9 at once, without a chance to save something | `ps` shows the numbers.',
      'df | shows how full the disks are. | -h sizes that one can read',
      'du <folder> | shows how much space a folder needs. | -s only the sum ; -h sizes that one can read | | du -sh node_modules',
      'which <tool> | shows from which file a command comes. No output means: it is not installed.',
      'history | lists the commands that you have typed before.',
      'base64 | turns bytes into plain letters and digits. | -d,--decode turns them back ; -w <0> writes no line breaks | It is no encryption: everybody can turn it back.',
      'crontab | shows or changes the list of programs that run at fixed times. | -e opens the list ; -l shows it',
      'openssl <command> | works with certificates and keys.',
      'wc <file> | counts lines, words and characters. | -l only lines ; -w only words',
      'sort <file> | sorts lines. | -r the other way round ; -n by number ; -u every line only once',
      'uniq <file> | joins equal lines that follow each other. | -c with their number ; -d only those that occur several times | Sort first, otherwise it misses some.',
      'xargs <command> | takes the lines that arrive as arguments for another command.',
      'man <tool> | shows the manual of a command. **q** leaves it.',
    ]],
  };

  /* ---------- reading the table ---------- */
  const cell = s => s.split(/ \|(?= |$)/).map(x => x.trim());
  const flagOf = s => { const m = /^((?:--?[\w.-]*,?)+)(?: <(.+?)>)? (.+)$/.exec(s); return { names: m[1].split(','), sample: m[2] || '', text: m[3] }; };
  const ROWS = new Map();
  for (const [name, help, list] of Object.values(TOOLS)) for (const line of list) {
    const [usage, text, flags = '', note = '', example = ''] = cell(line); const key = usage.replace(/ <.*$/, '');
    const places = [...usage.matchAll(/<([^>]+)>/g)].map(m => PLACE[m[1]] || ['', m[1]]);
    ROWS.set(key, { key, name, text, note, places, help: help(key.split(' ').slice(1).join(' ')), flags: flags ? flags.split(' ; ').map(flagOf) : [], example: example || [key, ...places.map(p => p[1])].join(' ') });
  }
  // short names of commands
  const CF = { l: 'login', lo: 'logout', t: 'target', a: 'apps', p: 'push', st: 'start', sp: 'stop', rs: 'restart', rg: 'restage', d: 'delete', e: 'env', se: 'set-env', s: 'services', m: 'marketplace', cs: 'create-service', ds: 'delete-service', bs: 'bind-service', us: 'unbind-service', csk: 'create-service-key', sk: 'service-keys', dsk: 'delete-service-key', cups: 'create-user-provided-service', r: 'routes', 'download-mta-op-logs': 'dmol', 'bg-deploy': 'deploy' };
  const NPM = { i: 'install', add: 'install', t: 'test', tst: 'test', un: 'uninstall', rm: 'uninstall', remove: 'uninstall', up: 'update', ls: 'list', 'run-script': 'run', info: 'view', x: 'exec', create: 'init' };
  const normal = t => { const w = [...t]; if (/^(?:python3(?:\.\d+)?|py)$/.test(w[0])) w[0] = 'python'; if (/^pip3(?:\.\d+)?$/.test(w[0])) w[0] = 'pip'; if (w[0] === 'docker-compose') w.splice(0, 1, 'docker', 'compose'); if (w[0] === 'podman') w[0] = 'docker'; if (w[0] === '.' && w[1]) w[0] = 'source'; if (w[0] === 'cf' && CF[w[1]]) w[1] = CF[w[1]]; if (w[0] === 'npm' && Object.hasOwn(NPM, w[1] || '')) w[1] = NPM[w[1]]; return w; };

  /* ---------- a line as it is typed ---------- */
  // the words of a line; quoted texts stay together with their quotation marks, signs such as && and > are words of their own
  const wordsOf = line => {
    const out = []; let cur = '', q = ''; const push = () => { if (cur) out.push(cur); cur = ''; };
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { cur += c; if (c === '\\' && q === '"') cur += line[++i] || ''; else if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") { q = c; cur += c; continue; }
      if (c === '$' && line[i + 1] === '(') { let d = 0, k = i + 1; do { if (line[k] === '(') d++; if (line[k] === ')') d--; k++; } while (d && k < line.length); cur += line.slice(i, k); i = k - 1; continue; }
      if (/\s/.test(c)) { push(); continue; }
      const sign = /^(?:2>&1|&>|2>>|2>|>>|&&|\|\||[|;<>&])/.exec(line.slice(i)); if (sign && !(cur && sign[0] === '&')) { push(); out.push({ sign: sign[0] }); i += sign[0].length - 1; continue; }
      cur += c;
    }
    push(); return q ? null : out;
  };
  // the row of a command and what stands behind its name
  const rowOf = words => { const w = normal(words); for (let n = Math.min(4, w.length); n > 0; n--) { const r = ROWS.get(w.slice(0, n).join(' ')); if (r) return { row: r, rest: w.slice(n) }; } if (/^(?:kubectl|docker|git|helm|npm)$/.test(w[0]) && /^-/.test(w[1] || '')) { const n = /=/.test(w[1]) || !/^(?:-[nCcwHf]|--(?:namespace|context|prefix|workspace))$/.test(w[1]) ? 1 : 2; if (w.length > n + 1) { const x = rowOf([w[0], ...w.slice(n + 1)]); return x && { row: x.row, rest: [...x.rest, ...w.slice(1, n + 1)] }; } } return null; };
  const flagIn = (row, n) => row.flags.find(f => f.names.includes(n));
  const tick = s => `\`${s}\``;
  // the parts of a line behind the name of the command: ['`-m 512M`: memory of each instance', …]
  const partsOf = (row, rest) => {
    const out = []; let place = 0, plain = false;
    const say = (what, text) => out.push(`${tick(what)}: ${text}`);
    for (let i = 0; i < rest.length; i++) {
      const w = rest[i];
      if (w === '--') { plain = true; if (flagIn(row, '--')) say(w, flagIn(row, '--').text); else if (rest[i + 1]) { say(`-- ${rest.slice(i + 1).join(' ')}`, row.key.startsWith('npm') ? 'goes to the script itself, npm does not read it' : 'the command with its own options'); break; } continue; }
      if (!plain && /^-/.test(w) && w.length > 1) {
        const [n, own] = /^--[\w.-]+=/.test(w) ? [w.slice(0, w.indexOf('=')), w.slice(w.indexOf('=') + 1)] : [w, '']; let f = flagIn(row, n);
        if (f) { if (f.sample && !own && rest[i + 1] !== undefined && !/^-\w/.test(rest[i + 1])) { say(`${w} ${rest[++i]}`, f.text); if (f.names.includes('--exec')) break; } else say(w, f.text); if (f.names.includes('--exec')) { if (rest[i + 1]) say(rest.slice(i + 1).join(' ').replace(/^--\s+/, ''), 'the command that gets them'); break; } continue; }
        const letters = /^-[A-Za-z]{2,}$/.test(w) && [...w.slice(1)].map(c => [c, flagIn(row, `-${c}`)]);
        if (letters && letters.every(x => x[1])) { letters.forEach(([c, x], k) => { if (x.sample && k === letters.length - 1 && rest[i + 1] !== undefined) say(`-${c} ${rest[++i]}`, x.text); else say(`-${c}`, x.text); }); continue; }
        f = flagIn(row, w.slice(0, 2)); if (f && f.sample && /^-[A-Za-z][\w./]/.test(w)) { say(w, f.text); continue; }
        say(w, `I do not know this option.${row.help ? ` ${tick(row.help)} explains all of them.` : ''}`); if (rest[i + 1] !== undefined && !/^-/.test(rest[i + 1]) && place >= row.places.length) i++; continue;
      }
      if (row.key === 'cds add') { w.split(',').filter(Boolean).forEach(x => say(x, FEATURE[x] || 'a feature that I do not know')); continue; }
      if (row.key === 'cf set-health-check' && place === 1) { say(w, { http: 'asks a web address of the app and expects the status 200', port: 'only looks whether the app listens on its port', process: 'only looks whether the program still runs. Right for a worker without an address' }[w] || 'the kind of check'); place++; continue; }
      const p = row.places[Math.min(place, row.places.length - 1)]; place++; if (p && p[0]) say(w, place > row.places.length && !/^the files?\b/.test(p[0]) ? `one more: ${p[0]}` : p[0]);
    }
    return out;
  };
  const RUNNERS = [[/^sudo$/, '`sudo` runs the rest with the rights of the administrator.'], [/^npx$/, '`npx` takes the tool from your project; if it is not there, it loads the package for this one call.'], [/^uvx$/, '`uvx` loads the Python tool for this one call.'], [/^nohup$/, '`nohup` lets the program go on after you close the terminal.'], [/^time$/, '`time` measures how long the rest takes.']];
  // one command: { row, parts, lead (what stands in front of it) }
  const commandOf = words => {
    let w = [...words]; const lead = []; let m;
    while (w.length > 1 && (m = /^([A-Za-z_]\w*)=(.*)$/.exec(w[0]))) { lead.push(`${tick(w[0])} sets this variable only for this one call.`); w = w.slice(1); }
    for (let i = 0; i < 2 && w.length > 1; i++) { const r = RUNNERS.find(([re]) => re.test(w[0])); if (!r) break; let n = 1; while (/^(?:-y|--yes|-E)$/.test(w[n] || '')) n++; if (!rowOf(w.slice(n)) || w.length <= n) break; lead.push(r[1]); w = w.slice(n); }
    if (/^python3?$/.test(w[0]) && w[1] === '-m' && w.length > 2 && /^(?:pip|pytest|streamlit|uvicorn|flask|gunicorn)$/.test(w[2]) && rowOf(w.slice(2))) { lead.push('`python -m` starts the tool that belongs to exactly this Python.'); w = w.slice(2); }
    if (/^uv$/.test(w[0]) && w[1] === 'run' && w.length > 3 && rowOf(w.slice(2))) { lead.push('`uv run` takes the packages of the project.'); w = w.slice(2); }
    const x = rowOf(w); return x && { row: x.row, rest: x.rest, lead, typed: w.join(' ') };
  };
  const first = s => s.split(/(?<=[.!?])\s/)[0];
  // what a command does without anything behind it, and what with it
  const BARE = { 'npm install': 'loads all packages that `package.json` lists into the folder `node_modules`', 'git branch': 'lists the branches of your computer', 'cf target': 'shows to which org and space your commands go', 'cf api': 'shows to which landscape the cf CLI sends its commands', 'cf scale': 'shows how many instances an app has and how much memory and disk', 'npm run': 'lists the scripts of `package.json`', 'cd': 'goes to your home folder' };
  const NAMED = { 'npm install': 'loads a package and adds it to `package.json`', 'git branch': 'creates a new branch', 'cf target': 'chooses to which org and space your commands go', 'cf api': 'chooses the landscape to which the cf CLI sends its commands', 'npm run': 'runs a script that stands in `package.json` below `scripts`', 'cd': 'changes to another folder' };
  const does = c => { const named = c.rest.some(w => !/^-/.test(w)); if (c.row.key === 'source' && /\bactivate$/.test(c.rest[0] || '')) return 'switches the virtual environment on, so that `python` and `pip` work inside it'; return (named ? NAMED : BARE)[c.row.key] || first(c.row.text).replace(/[.:]$/, ''); };
  const long = r => `${tick(r.key)} ${r.text}`;
  const sentence = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- the answers ---------- */
  const list = l => l.map(x => `- ${x}`).join('\n');
  // the article about a command
  const article = r => {
    const some = r.flags.slice(0, 6);
    return [`## ${r.key}`, long(r), r.example !== r.key ? `**Example:** ${tick(r.example)}` : '', some.length ? `**Options that you meet often**\n\n${list(some.map(f => `${tick(`${f.names[0]}${f.sample ? ` ${f.sample}` : ''}`)}: ${f.text}`))}` : '', r.note, r.flags.length > 6 && r.help ? `${tick(r.help)} lists all options.` : ''].filter(Boolean).join('\n\n');
  };
  const explain = c => { const parts = partsOf(c.row, c.rest); if (!parts.length && !c.lead.length) return article(c.row); return [`## ${c.row.key}`, [...c.lead, long(c.row)].join(' '), parts.length ? `**In your line**\n\n${list(parts)}` : '', c.row.note].filter(Boolean).join('\n\n'); };
  // the signs between two commands
  const SIGN = { '&&': ['`&&`', 'the next command runs only when the one before has worked'], '||': ['`||`', 'the next command runs only when the one before has failed'], ';': ['`;`', 'the next command runs in any case'], '|': ['`|`', 'hands the output over to the next command'], '&': ['`&`', 'the command goes on in the background'], '2>&1': ['`2>&1`', 'errors go to the same place as the output'] };
  const INTO = { '>': 'writes the output into this file. What stood in it is gone', '>>': 'adds the output at the end of this file', '2>': 'writes the errors into this file', '2>>': 'adds the errors at the end of this file', '&>': 'writes output and errors into this file', '<': 'takes this file as input' };
  // a line with several commands: { steps: [{ c, words }], signs: [text] }, or null when a command is unknown
  const read = line => {
    const all = wordsOf(line.replace(/^\s*(?:\$|>|PS [^>]*>)\s+/, '')); if (!all || !all.length) return null; const steps = [], signs = []; let cur = [];
    const end = () => { if (cur.length) steps.push(cur); cur = []; };
    for (let i = 0; i < all.length; i++) { const w = all[i]; if (!w.sign) { cur.push(w); continue; } if (SIGN[w.sign]) { if (w.sign !== '2>&1') end(); const s = SIGN[w.sign]; if (!signs.some(x => x.startsWith(s[0]))) signs.push(`${s[0]}: ${s[1]}`); continue; } const f = all[i + 1]; if (!f || f.sign) return null; i++; signs.push(`\`${w.sign} ${f}\`: ${/\/dev\/null$/.test(f) ? 'throws this output away' : INTO[w.sign]}`); }
    end(); const got = steps.map(commandOf); return steps.length && got.every(Boolean) ? { steps: got, signs } : null;
  };
  const inShort = c => { const parts = /^(?:source|cd)$/.test(c.row.key) || (c.row.key === 'export' && c.rest.length === 1) ? [] : partsOf(c.row, c.rest); return `${tick(c.typed)}: ${does(c)}.${parts.length ? ` ${parts.map(x => sentence(x.replace(/[.]$/, ''))).join('. ')}.` : ''}`; };
  const explainLine = line => {
    const loop = /^for (\w+) in (.+?);\s*do\s+(.+?);?\s*done$/.exec(line.trim()); if (loop) { const inner = explainBlock(loop[3].split(/\s*;\s*/).join('\n')); return inner ? `A loop in one line. ${tick(loop[1])} gets these values one after the other: ${tick(loop[2])}. For each of them it runs what stands between \`do\` and \`done\`; there \`$${loop[1]}\` is the present value.\n\n${inner.replace(/^What these commands do, one after the other:\n\n/, '')}` : ''; }
    const x = read(line); if (!x) return ''; if (x.steps.length === 1) { const a = explain(x.steps[0]); return x.signs.length ? `${a}\n\n${list(x.signs)}` : a; }
    return `${x.steps.length === 2 ? 'Two' : x.steps.length === 3 ? 'Three' : x.steps.length} commands in one line:\n\n${x.steps.map((c, i) => `${i + 1}. ${c.lead.length ? `${c.lead.join(' ')} ` : ''}${inShort(c)}`).join('\n')}\n\nThe signs between them:\n\n${list(x.signs)}`;
  };

  // a block with several lines, for example a script or a list of commands to type
  const SHELL = [[/^#!/, 'says that this file is run by the shell'], [/^set -[a-z]*e/, 'the script stops at the first command that fails'], [/^set -x$/, 'prints every command before it runs'], [/^exit\b/, 'ends the script, 0 means: everything worked'], [/^(?:export )?[A-Za-z_]\w*=(?!=)\S*.*$/, 'stores a value in a variable. `$NAME` uses it'], [/^read\b/, 'waits for an input and stores it in a variable'],
    [/^for \w+ in [^;]+(?:;\s*do)?$/, 'begins a loop: the lines up to `done` run once for each of these values'], [/^while [^;]+(?:;\s*do)?$/, 'begins a loop: the lines up to `done` run as long as this is true'], [/^do$/, 'here the loop begins'], [/^done\b/, 'the end of the loop'], [/^if [^;]+(?:;\s*then)?$/, 'the next lines run only when this is true'], [/^elif [^;]+(?:;\s*then)?$/, 'otherwise, when this is true'], [/^then$/, 'here the part for "true" begins'], [/^else$/, 'the next lines run otherwise'], [/^fi$/, 'the end of the condition'], [/^sleep \d+\w?$/, 'waits so many seconds'], [/^\w+\s*\(\)\s*\{$/, 'begins a function'], [/^\}$/, 'the end of the function']];
  const explainBlock = text => {
    const lines = text.replace(/\\\r?\n\s*/g, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean); if (!lines.length || lines.length > 40) return ''; let known = 0, odd = 0; const out = [];
    for (const l of lines) {
      if (/^#(?!!)/.test(l)) { out.push({ note: l.replace(/^#+\s*/, '') }); continue; }
      const s = SHELL.find(([re]) => re.test(l) && !/^export /.test(l)); const bare = l.replace(/\s+#\s.*$/, ''); const x = !s && read(bare);
      if (x) { known++; out.push({ step: x.steps.length === 1 ? inShort(x.steps[0]) + (x.signs.length ? ` ${x.signs.map(sentence).join('. ')}.` : '') : `${tick(bare)}: ${x.steps.map(does).join('; then ')}.` }); }
      else if (s || /^export /.test(l)) { if (/^export /.test(l)) { known++; out.push({ step: `${tick(l)}: sets an environment variable for this terminal and the programs that you start in it.` }); } else out.push({ step: `${tick(l)}: ${s[1]}.` }); }
      else { odd++; out.push({ step: `${tick(l.length > 90 ? `${l.slice(0, 87)}…` : l)}: I do not know this command.` }); }
    }
    if (!known || odd > known) return ''; if (out.filter(x => x.step).length === 1) return explainLine(lines.find(l => !/^#(?!!)/.test(l)).replace(/\s+#\s.*$/, ''));
    let n = 0; return `${out.some(x => /^`#!|^`set -/.test(x.step || '')) ? 'What the script does' : 'What these commands do'}, one after the other:\n\n${out.map(x => (x.note ? `*${x.note}*` : `${++n}. ${x.step}`)).join('\n')}`;
  };

  /* ---------- the questions ---------- */
  const NAMES = [...new Set([...ROWS.keys()].map(k => k.split(' ')[0]))]; const TOOL = `(?:${[...NAMES, 'python3', 'py', 'pip3', 'docker-compose', 'podman', 'sudo', 'uvx', 'nohup'].sort((a, b) => b.length - a.length).join('|')})`;
  // names that are words of everyday life, of a programming language or of a product: alone they are no question about a command
  const EVERYDAY = new Set(['cat', 'less', 'head', 'tail', 'find', 'echo', 'touch', 'env', 'export', 'source', 'which', 'history', 'sort', 'kill', 'man', 'python', 'node', 'curl', 'jq', 'base64', 'openssl', 'npx', 'tsc', 'tsx', 'pytest', 'uvicorn', 'gunicorn', 'cd', 'ps', 'df', 'du', 'wc', 'tar', 'cp', 'mv', 'rm', 'ls', 'ssh', 'uniq', 'crontab', 'deactivate', 'cds test', 'npm view']);
  const PRE = /^(?:(?:please|ok(?:ay)?|and|so|now|hi|hello|hey|but|sorry)[, ]+)*(?:(?:can|could|would) you (?:please )?)?(?:(?:tell me|explain|show me)(?: to me)? )?(?:(?:what|which) (?:exactly |kind of \w+ )?(?:does|do|did|would|will|is|are)|what['’]?s|explain|describe|define|tell me (?:more )?about|when (?:do|should|would|must|can) (?:i|you|we) (?:use|need|run|call|type|enter)|when to (?:use|run)|why (?:do|should|would|must) (?:i|you|we) (?:use|need|run|type)|how (?:do|can|should) (?:i|you|we) use|how does|how to use|what happens (?:when|if) (?:i|you|we) (?:run|type|enter|call|execute|use)|do (?:i|we) (?:need|have) to (?:run|call|type)|do (?:i|we) need|(?:what(?: is|['’]?s) )?(?:the )?(?:meaning|purpose|point|use) of|what (?:is|are)|meaning)?\s*(?:(?:the|this|that|these|a|an|my|following|first)\s+){0,3}(?:(?:terminal|shell|cli|command[- ]line|console|linux|unix|bash|git|cf|cloud foundry|npm|docker|cds|cap|python|mta|btp)\s+)?(?:(?:commands?|lines?|scripts?|snippets?|code)\b)?(?:\s*(?:do|does|mean|means|is for))?\s*[:?.]?\s*$/i;
  const TAIL = /(?:(?<!\s)[?.!]+|[\s,]*[?!]+|[\s,]*\b(?:to me|for me|do|does|show|shows|print|prints|mean|means|for|exactly|actually|really|here|then|work|works|return|returns|used|useful|good|again|please|command|needed|necessary|in (?:cloud foundry|cf|git|cap|cds|npm|docker|kubernetes|python|linux|a terminal|the terminal|sap btp|btp|general|practice|detail|short|my project|a cap project)))$/i;
  const FILLER = /^(?:when|if|there|is|are|was|the|my|your|our|after|before|with|without|to|on|and|or|not|again|instead|than|from|into|how|what|why|a|an|in|of|it|its|this|that|these|all|every|need|change|keep|because|so|can|could|should|would|will|has|have|i|you|we|they|fails?|failed|says?|gives?|shows?|error|errors|hangs?|stuck|slow|faster|safe|dangerous|doesn['’]?t|don['’]?t|does|do|for|as|at|by|about|only|also|still|no|nothing|anything|any|where|which|who|between|vs|versus)$/i;
  const SIMPLE = /\b(?:simple|simply|plain|easy) (?:words|terms|language)\b|\bsimply\b|\bin one sentence\b|\bbriefly\b|\blike (?:i am|i['’]?m) (?:five|5|a child)\b|\bto a (?:child|beginner)\b/i;
  // the command that a question is about: { line, loose } or null. A fence or quotation marks say where it begins and ends
  const asked = raw => {
    const t = String(raw || '').trim(); if (!t || t.length > 600) return null;
    const fence = /^([\s\S]*?)```(\w*)[^\S\n]*\n([\s\S]*?)\n?```\s*([\s\S]*)$/.exec(t);
    if (fence) { if (fence[2] && !/^(?:bash|sh|shell|zsh|console|terminal|text|txt|powershell|ps1|cmd|bat)$/i.test(fence[2])) return null; const ins = `${fence[1]} ${fence[4]}`.replace(/\s+/g, ' ').trim(); return ins === '' || PRE.test(ins.replace(/[?.!:]+$/, '')) || /^(?:please )?(?:explain|describe|walk me through)\b[^?]{0,40}$/i.test(ins) || /^what (?:does|do|is|are)\b[^?]{0,40}\??$/i.test(ins) ? { block: fence[3] } : null; }
    if (/\n\s*\n/.test(t) || t.split('\n').length > 12) return null; const one = t.replace(/\s*\n\s*/g, ' ');
    const own = [...one.matchAll(/`([^`]+)`/g)]; if (own.length === 1) { const before = one.slice(0, own[0].index).trim(), after = one.slice(own[0].index + own[0][0].length).trim(); let rest = after, k; do { k = rest; rest = rest.replace(TAIL, ''); } while (rest !== k); if (!PRE.test(before) || rest) return null; return { line: own[0][1].trim(), marked: true, bare: !before && !after }; }
    if (own.length) return null; const said = new RegExp(`^([^"“”]*)["“](${TOOL}(?:\\s[^"“”]*)?)["”]([^"“”]*)$`).exec(one); if (said && PRE.test(said[1].trim())) { let rest = said[3].trim(), k; do { k = rest; rest = rest.replace(TAIL, ''); } while (rest !== k); if (!rest) return { line: said[2].trim(), marked: true, bare: false }; }
    if (/^for \w+ in .{1,120}?;\s*do\s.{2,200};\s*done$/.test(one)) return { line: one, marked: true, bare: true };
    const after = /^(.{0,80}?\b(?:command|line|script|do|this)\s*:)\s*(\S.*)$/i.exec(one); if (after && new RegExp(`^${TOOL}\\s`).test(after[2]) && /^(?:please |can you |could you )*(?:explain|what|describe)\b/i.test(after[1])) return { line: after[2].trim(), marked: true, bare: false };
    const m = new RegExp(`(?:^|[\\s:"'“(])((?:[A-Z_][A-Z0-9_]*=\\S+\\s+)*${TOOL}\\s*(?=\\s|[?.!"'”)]|$)[^]*)$`).exec(one); if (!m) return null;
    const at = m.index + m[0].length - m[1].length; const before = one.slice(0, at).replace(/["'“(]\s*$/, ''); if (!PRE.test(before)) return null; let line = m[1].trim(); if (!wordsOf(line)) line = line.replace(/["'”)]+\s*([?.!]*)$/, '$1').trim(); let word = /\bcommands?\b/i.test(before);
    for (;;) { const s = line.replace(TAIL, ''); if (s === line) break; const w = s.split(/\s+/); const now = line.replace(/[\s,]*[?.!]+$/, ''); if (/\s[.]$/.test(line)) break; if (now !== line) { line = now; continue; } const key = rowOf(line.split(/\s+/)); if (key && !key.rest.length) break; if (!s) break; if (/\bcommand$/i.test(line)) word = true; line = w.join(' '); }
    return { line, word, bare: !before.trim() };
  };
  const answer = (raw, q) => {
    if (q.block !== undefined) return explainBlock(q.block); if (/^for \w+ in /.test(q.line)) return explainLine(q.line); const c = commandOf(q.line.split(/\s+/)); const x = read(q.line); if (!x) return ''; const c0 = x.steps[0];
    if (x.steps.length === 1 && !q.marked) { if (c0.rest.some(w => FILLER.test(w))) return ''; if (!c0.rest.length && EVERYDAY.has(c0.row.key) && !q.word && !(/^\s*(?:and\s+)?what does\b/i.test(raw) && /^(?:ls|cd|rm|cp|mv|ps|df|du|wc|npx|tsc|tsx|uniq|crontab)$/.test(c0.row.key))) return ''; if (!c0.lead.length && c0.rest.length && c0.rest.every(w => !/^-/.test(w)) && /^(?:cat|less|head|tail|find|echo|touch|env|export|source|which|history|sort|kill|man)$/.test(c0.row.key) && !q.word) return ''; }
    // for a call of a web service the reader of programs knows more: the address, what the body means
    if (c0.row.key === 'curl' && x.steps.length === 1 && c0.rest.length && F.readTask) { const old = F.readTask(`Explain: ${q.line}`); if (old) return old; }
    if (c && x.steps.length === 1 && !c0.rest.length && SIMPLE.test(raw) && F.sayTerm) { const e = F.TERMS.find(t => t[1] === c0.row.key); if (e) return F.sayTerm(e, raw); }
    const a = explainLine(q.line); return a && q.bare && (c0.rest.length || x.steps.length > 1) ? `${a}\n\nI cannot run it here. Type it into a terminal, for example in SAP Business Application Studio.` : a;
  };

  // "What does -k mean in cf push?", "What does the option --sso do?"
  const FLAGASK = new RegExp(`^(?:(?:please|and|ok(?:ay)?|so)[, ]+)*(?:(?:can|could) you )?(?:what (?:does|do|is|are)|what['’]?s|explain|why|when do i (?:use|need)|what is the meaning of|meaning of)\\s+(?:the )?(?:flag |option |parameter |switch |argument )?[\`"'“]?(--?[A-Za-z][\\w.-]*)(?:[ =](?!(?:do|does|mean|means|in|of|for|with|at|stands?|flag|option|parameter|switch|argument|good|used|after|behind|to)\\b)[^\\s?\`]+)?[\`"'”]?(?: (?:flag|option|parameter|switch|argument))?(?:\\s+(?:do|does|mean|means|stand for|for|good for|used for))?(?:\\s+(?:in|of|for|with|at|after|behind|to)\\s+(?:the )?(?:command )?[\`"'“]?(${TOOL}(?:\\s[^\`"'”?]*?)?)[\`"'”]?(?: command)?)?(?:\\s+(?:do|does|mean|means|stand for|for))?(?: here)?\\s*[?.!]*$`, 'i');
  const flagText = (r, f, n) => `**${tick(`${r.key} ${n}`)}:** ${f.text}.${f.names.length > 1 ? ` The ${n === f.names[0] ? 'long' : 'short'} form is ${tick(f.names.find(x => x !== n))}.` : ''}\n\n**Example:** ${tick(/^(?:docker (?:run|exec|build)|kubectl exec)$/.test(r.key) ? `${r.key} ${f.names[0]}${f.sample ? ` ${f.sample}` : ''} ${r.places.slice(0, 1).map(p => p[1]).join(' ')}` : `${r.key}${r.places.length && !/^(?:cf login|git commit|git log|npm install|pip install)$/.test(r.key) ? ` ${r.places.map(p => p[1]).join(' ')}` : ''} ${f.names[0]}${f.sample ? ` ${f.sample}` : ''}`)}`;
  const inChat = hist => { for (const h of [...(hist || [])].slice(-6).reverse()) { const t = String((h && h.content) || ''); const found = [...t.matchAll(/^## (.+)$/gm)].map(m => ROWS.get(m[1])).filter(Boolean); const typed = [...t.matchAll(/`([^`\n]+)`/g)].map(m => { const x = rowOf(m[1].split(/\s+/)); return x && x.row; }).filter(Boolean); const code = [...t.matchAll(/^\s*(?:\$ )?([a-z][\w-]* .*)$/gm)].map(m => { const x = rowOf(m[1].split(/\s+/)); return x && x.row; }).filter(Boolean); const l = [...found, ...typed, ...code]; if (l.length) return l; } return []; };
  const flagAnswer = (raw, hist) => {
    const m = FLAGASK.exec(String(raw || '').trim()); if (!m) return ''; const n = m[1]; const named = m[2] && rowOf(m[2].trim().split(/\s+/));
    if (m[2] && !named) return ''; const tryRow = r => { const f = flagIn(r, n) || (/^-[a-z]{2,}$/i.test(n) && null); return f ? flagText(r, f, n) : ''; };
    if (named) return tryRow(named.row) || (/^-[A-Za-z]{2,4}$/.test(n) && [...n.slice(1)].every(c => flagIn(named.row, `-${c}`)) ? `\`${n}\` is several options in one:\n\n${list(partsOf(named.row, [n]))}` : `I do not know the option ${tick(n)} of ${tick(named.row.key)}.${named.row.help ? ` ${tick(named.row.help)} explains all options.` : ''}`);
    for (const r of inChat(hist)) { const a = tryRow(r); if (a) return a; }
    const all = [...ROWS.values()].map(r => [r, flagIn(r, n)]).filter(x => x[1]); if (!all.length || !/^--/.test(n) && !/\b(?:flag|option|parameter|switch)\b/i.test(raw)) return ''; if (new Set(all.map(x => x[1].text)).size === 1) return flagText(...all[0], n);
    return `Several commands know ${tick(n)}:\n\n${list(all.slice(0, 6).map(([r, f]) => `${tick(`${r.key} ${n}`)}: ${f.text}`))}`;
  };

  /* ---------- two commands beside each other ---------- */
  const V = (a, b, rows, whenA, whenB, more) => F.VS && F.VS.push([new RegExp(`^(?:the )?(?:command )?\`?(?:${a})\`?(?: commands?)?$`), new RegExp(`^(?:the )?(?:command )?\`?(?:${b})\`?(?: commands?)?$`), a, b, rows, whenA, whenB].concat(more || []));
  V('cf restart', 'cf restage', ['Does|Stops the app and starts the version that is already built|Builds the app again from the files that you uploaded last, then starts it', 'Buildpack|Does not run|Runs again', 'Time|Some seconds|As long as a build'], 'the running program only has to read new values, or it hangs', 'the build has to see a change, for example a new version of the buildpack');
  V('cf push', 'cf deploy', ['Uploads|One app, or the apps of a manifest|A whole MTA: apps, database, user interface', 'Services|Must exist already|Are created and connected', 'Plan|`manifest.yml`|`mta.yaml`, packed by `mbt build`', 'Comes from|The cf CLI itself|The plug-in `multiapps`'], 'you have one app, for example a small Python service', 'the project has several parts and services, as a CAP project has');
  V('cf push', 'cds up', ['Uploads|One app from this folder|The whole CAP project', 'Before that|You build it yourself|It builds everything', 'Services|Must exist already|Are created and connected'], 'you have one app without `mta.yaml`', 'it is a CAP project');
  V('cf stop', 'cf delete', ['The app|Rests, with files and address|Is gone', 'Memory|Is free again|Is free again', 'Way back|`cf start <app>`|Only a new `cf push`'], 'you need the app again later', 'nobody needs it any more');
  V('cf logs', 'cf events', ['Shows|What the program and the platform write|What was done with the app, and by whom', 'Answers|Which error did the program have?|When did it crash, who has started it?'], 'you look for the message of an error', 'you want to know what happened when');
  V('cf set-env', 'cf bind-service', ['Gives the app|One value that you type|The credentials of a service instance', 'The app reads it in|A variable with your name|`VCAP_SERVICES`', 'Secrets|Everybody in the space can read them|They come and go with the binding'], 'it is a simple setting, for example a log level', 'the app needs access to a service');
  V('cf create-service', 'cf bind-service', ['Does|Creates the instance of a service|Gives an app the credentials of an instance that exists', 'How often|Once|Once for each app'], 'the instance does not exist yet', 'an app has to use it');
  V('cf bind-service', 'cf create-service-key', ['Credentials for|An app in Cloud Foundry|Programs outside, for example on your computer', 'They stand in|`VCAP_SERVICES` of the app|The key, shown by `cf service-key`'], 'the program runs in Cloud Foundry', 'the program runs somewhere else');
  V('cf bind-service', 'cds bind', ['Connects|An app in the cloud|The project on your computer', 'The credentials stand in|`VCAP_SERVICES` of the app|Nowhere: they are read at every start'], 'the app is deployed', 'you test on your own computer with a real service');
  V('cds watch', 'cds serve', ['After a change of a file|Starts again by itself|Goes on with the old state', 'Database|SQLite in the memory|The one of the settings', 'Meant for|Development|A single start, for example in a test'], 'you write code', 'the project only has to run');
  V('cds watch', 'cds run', ['After a change of a file|Starts again by itself|Goes on with the old state', 'Database|SQLite in the memory|The one of the settings', 'Meant for|Development|A single start, for example in a test'], 'you write code', 'the project only has to run');
  V('cds build', 'mbt build', ['Builds|The CDS models: tables and server files in `gen/`|The whole project, packed into one `.mtar` file', 'Plan|The settings of the project|`mta.yaml`', 'Next step|None by itself|`cf deploy <file>.mtar`'], 'you want to see what CAP makes for the cloud', 'you want to deploy. It calls `cds build` by itself');
  V('cds deploy', 'cf deploy', ['Brings to the cloud|Only the tables, views and CSV files|The whole application with its services', 'Needs|A model|An archive that `mbt build` has made'], 'you test on your computer with SAP HANA Cloud', 'the application is to run in Cloud Foundry');
  V('cds deploy', 'cds up', ['Brings to the cloud|Only the tables, views and CSV files|Database, services and user interface', 'Builds|Only the model|The whole project'], 'you test on your computer with SAP HANA Cloud', 'the application is to run in the cloud');
  V('mbt build', 'cf deploy', ['Does|Builds the project and packs it into one archive|Uploads this archive and starts everything', 'Runs|On your computer, without the cloud|In Cloud Foundry', 'Order|First|Second'], 'you need the archive', 'the archive is ready');
  V('npm', 'npx', ['Does|Installs packages and runs the scripts of a project|Runs a tool of a package once, without installing it', 'Example|`npm install express`|`npx cds version`'], 'the project needs the package', 'you need a tool only now');
  V('npm install', 'npm update', ['Loads|What `package.json` and the lock file say|Newer versions, as far as `package.json` allows them', 'Lock file|Stays, if it fits|Gets the new versions'], 'you set up a project or add a package', 'you want newer versions on purpose');
  V('git add', 'git commit', ['Does|Chooses changes|Saves the chosen ones as a new version', 'Order|First|Second'], 'you decide what belongs together', 'the choice is complete');
  V('git commit', 'git push', ['Does|Saves a version on your computer|Sends your versions to the remote repository', 'Others see it|No|Yes'], 'a step is finished', 'others need it, or you want a copy outside of your computer');
  V('git clone', 'git pull', ['Does|Copies a whole repository|Gets the new commits into a copy that you have', 'How often|Once|Every day'], 'you do not have the project yet', 'you have it already');
  V('git switch', 'git checkout', ['Does|Only changes the branch|Changes the branch, and also brings back files', 'Age|New, clearer|Old, still works'], 'you change the branch', 'you find it in older instructions');
  V('git stash', 'git commit', ['Your changes|Lie aside, without a place in the history|Are a version in the history', 'Others can get them|No|Yes, after a push'], 'you must do something else for a moment', 'a step is finished');
  V('docker build', 'docker run', ['Does|Makes an image from the Dockerfile|Starts a container from an image', 'Order|First|Second'], 'the program or its Dockerfile has changed', 'the image is ready');
  V('docker stop', 'docker rm', ['The container|Rests and can be started again|Is gone', 'The image|Stays|Stays'], 'you need the container again', 'nobody needs it any more');
  V('kubectl apply', 'kubectl create', ['When the object exists|Changes it|Ends with an error', 'Works with|Files|Files or only options'], 'your objects stand in files', 'you quickly need one simple object');
  V('uvicorn', 'gunicorn', ['Kind of program|Serves modern (async) apps, for example FastAPI|Serves classic apps, for example Flask, and looks after several processes', 'While you develop|Practical: `--reload` starts it again after a change|Seldom used', 'On Windows|Yes|No'], 'you write a FastAPI app, or one process is enough', 'several processes must run in production. It can start Uvicorn processes: `-k uvicorn.workers.UvicornWorker`');
  V('pip', 'uv', ['Does|Installs Python packages|Installs packages, makes environments, runs programs and loads Python itself', 'Speed|Normal|Much faster', 'Comes with Python|Yes|No, you install it once', 'Exact versions|You write them into requirements.txt|It writes a lock file by itself'], 'you want no extra tool, or an instruction uses it', 'you start a new project or wait too long for installations');
  const BETWEEN = /^(?:(?:please|and|so|ok(?:ay)?)[, ]+)*(?:what(?: is|['’]?s| are) the differences? between|(?:explain|tell me|show me) the differences? between|differences? between|compare|when (?:do|should) i use|should i (?:use|take|run)|do i (?:use|need|run|take)|is it better to (?:use|run))\s+(.+?)\s+(?:and when(?: do i use)?|and|or|with|versus|vs\.?)\s+(.+?)\s*[?.!]*$|^(.+?)\s+(?:vs\.?|versus|or)\s+(.+?)\s*[?.!]*$/i;
  const between = raw => {
    const t = String(raw || '').trim(); if (t.length > 160 || /\n/.test(t)) return ''; const m = BETWEEN.exec(t); if (!m) return ''; const two = [m[1] || m[3], m[2] || m[4]].map(s => { const x = rowOf(s.replace(/[`"'“”]/g, '').replace(/^(?:the )?(?:command )?/i, '').replace(/ commands?$/i, '').trim().split(/\s+/)); return x && !x.rest.length && x.row; }); if (!two[0] || !two[1] || two[0] === two[1]) return '';
    const [a, b] = two; const row = (F.VS || []).some(r => (r[0].test(a.key) && r[1].test(b.key)) || (r[0].test(b.key) && r[1].test(a.key))); if (row) { const v = F.versus && F.versus(`What is the difference between ${a.key} and ${b.key}?`); if (v) return v; }
    return `## ${a.key} and ${b.key}\n\n${long(a)}\n\n${long(b)}`;
  };

  // "What does cf push do?", "Explain: git reset --hard HEAD~1", "What does -k mean in cf push?"; '' when the text is no such question
  F.commandAsk = (raw, hist = []) => between(raw) || flagAnswer(raw, hist) || (q => (q ? answer(String(raw), q) : ''))(asked(raw));
  // the lines of a terminal that stand in a text, explained one after the other
  F.commandLines = explainBlock;
  F.commandKit = { ROWS, rowOf, read, explainLine, does, EVERYDAY, ofShell: l => (SHELL.find(([re]) => re.test(l.trim())) || ['', ''])[1] };
  F.commandRow = s => { const x = rowOf(String(s).trim().split(/\s+/)); return x ? { key: x.row.key, text: long(x.row), example: x.row.example, note: x.row.note } : null; };

  // the words for the rules that explain a word, give an example or go on with a question
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  F.TERMS.push(...[...ROWS.values()].filter(r => !EVERYDAY.has(r.key) && r.key !== 'cds watch' && !/^(?:pwd|sudo|mkdir|chmod|grep|wget|xargs)$/.test(r.key)).map(r => [new RegExp(`^(?:command )?\`?${esc(r.key)}\`?(?: commands?)?$`), r.key, `${long(r)}${r.note ? ` ${first(r.note)}` : ''}`, '', r.example !== r.key ? tick(r.example) : '', true]));
})();
