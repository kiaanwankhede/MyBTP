/* MyBTP: the small files and lines that a developer asks a model for: a Dockerfile, mta.yaml, manifest.yml, xs-security.json, package.json,
   .gitignore, .env, templates of SAP AI Core, curl calls, an OData query, a UI5 view, a CAP handler, a Groovy script, a regular expression
   for a postcode, "cron every Monday at 8", an Excel formula, a diagram in Mermaid. ABAP programs stand in js/fakellm-abap.js.
   F.fileTask(prompt) returns the answer or ''. F.codeTask (js/fakellm-code.js) is asked after it. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.codeTask) return;
  const F = FakeLLM;
  const block = (lang, t) => `\`\`\`${lang}\n${t.trim()}\n\`\`\``;

  /* ---------- files: [words of the prompt, what it is, language, content, note] ---------- */
  const FILES = [
    [/\bdocker[- ]?compose\b|\bcompose (?:file|ya?ml)\b/i, 'A `docker-compose.yml` with an app and a database', 'yaml', `
services:
  app:
    build: .
    ports:
      - "8080:8080"
    environment:
      LOG_LEVEL: info
      DB_HOST: db
    depends_on:
      - db
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: only-for-my-laptop
    volumes:
      - data:/var/lib/postgresql/data
volumes:
  data:`, '`docker compose up --build` starts both, `docker compose down` stops them. Inside, the app reaches the database under the name `db`. This is for your own computer; Cloud Foundry and Kyma have their own files.'],
    [/\bdocker ?ignore\b/i, 'A `.dockerignore`', 'text', `
node_modules
.venv
__pycache__
.git
.env
*.log`, 'These files do not get into the image. It becomes smaller, and no secret ends up in it.'],
    [/\bdocker ?files?\b(?=.*\bcap\b)|\bcap\b.*\bdocker ?file/i, 'A `Dockerfile` for a CAP service (Node.js)', 'dockerfile', `
FROM node:24-slim
WORKDIR /app
COPY gen/srv/package*.json ./
RUN npm ci --omit=dev
COPY gen/srv .
USER node
EXPOSE 4004
CMD ["npx", "cds-serve"]`, 'Run `npx cds build --production` first: it writes the finished service to `gen/srv`. For Cloud Foundry you need no image, there the platform builds the container. In Kyma, `cds add helm` prepares the rest.'],
    [/\bdocker ?files?\b(?=.*\b(?:node(?:\.?js)?|express|java ?script|js|npm|type ?script|ui5|react)\b)/i, 'A `Dockerfile` for a Node.js app', 'dockerfile', `
FROM node:24-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
USER node
EXPOSE 8080
CMD ["node", "server.js"]`, 'The packages are installed before the code is copied, so a small change of the code does not install them again. Put `node_modules` and `.env` into `.dockerignore`.\n\nBuild and try it: `docker build -t my-app:1.0 .`, then `docker run --rm -p 8080:8080 my-app:1.0`.'],
    [/\bdocker ?files?\b(?=.*\bjava\b)/i, 'A `Dockerfile` for a Java app', 'dockerfile', `
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /src/target/*.jar app.jar
USER 1000
EXPOSE 8080
CMD ["java", "-jar", "app.jar"]`, 'Two stages: the first one builds with Maven, the second one contains only Java and the finished file. So the image stays small.'],
    [/\bdocker ?files?\b/i, 'A `Dockerfile` for a Python program', 'dockerfile', `
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN chgrp -R 65534 /app && chmod -R 770 /app
USER 65534
EXPOSE 8080
CMD ["python", "main.py"]`, 'SAP AI Core starts containers with the user 65534 (`nobody`), so this user needs rights for the folder. For other places the line with `chgrp` does no harm.\n\nBuild and try it: `docker build -t my-app:1.0 .`, then `docker run --rm -p 8080:8080 my-app:1.0`.'],
    [/\bmta(?:\.ya?ml| file| descriptor)\b|\bmtad?\.ya?ml\b|\bmulti-?target application (?:file|descriptor)/i, 'An `mta.yaml` for a CAP app with SAP HANA and sign-in', 'yaml', `
_schema-version: 3.3.0
ID: leave-app
version: 1.0.0
parameters:
  enable-parallel-deployments: true
build-parameters:
  before-all:
    - builder: custom
      commands:
        - npm ci
        - npx cds build --production

modules:
  - name: leave-app-srv
    type: nodejs
    path: gen/srv
    parameters:
      instances: 1
      buildpack: nodejs_buildpack
    build-parameters:
      builder: npm-ci
    provides:
      - name: srv-api
        properties:
          srv-url: \${default-url}
    requires:
      - name: leave-app-db
      - name: leave-app-auth

  - name: leave-app-db-deployer
    type: hdb
    path: gen/db
    parameters:
      buildpack: nodejs_buildpack
    requires:
      - name: leave-app-db

resources:
  - name: leave-app-db
    type: com.sap.xs.hdi-container
    parameters:
      service: hana
      service-plan: hdi-shared
  - name: leave-app-auth
    type: org.cloudfoundry.managed-service
    parameters:
      service: xsuaa
      service-plan: application
      path: ./xs-security.json`, 'Modules are the parts that run, resources the services they need. In a CAP project `cds add mta` writes this file for you.\n\nBuild with `mbt build`, deploy with `cf deploy mta_archives/leave-app_1.0.0.mtar`.'],
    [/\bmanifest\.ya?ml\b|\b(?:cf|cloud foundry)\b.*\bmanifest\b|\bmanifest\b.*\b(?:cf|cloud foundry)\b/i, 'A `manifest.yml` for Cloud Foundry', 'yaml', `
applications:
  - name: leave-app
    memory: 256M
    disk_quota: 512M
    instances: 1
    buildpacks:
      - nodejs_buildpack
    command: node server.js
    random-route: true
    env:
      LOG_LEVEL: info
    services:
      - leave-app-auth`, '`cf push` reads this file in the present folder. The services under `services` must exist already: `cf services` shows them. For an app with several parts take an `mta.yaml` instead.'],
    [/\bxs-?security(?:\.json)?\b/i, 'An `xs-security.json` with one role', 'json', `
{
  "xsappname": "leave-app",
  "tenant-mode": "dedicated",
  "scopes": [
    { "name": "$XSAPPNAME.Manager", "description": "Approve leave requests" }
  ],
  "role-templates": [
    {
      "name": "Manager",
      "description": "Approve leave requests",
      "scope-references": ["$XSAPPNAME.Manager"]
    }
  ],
  "role-collections": [
    {
      "name": "Leave Manager",
      "description": "Approves the leave requests of a team",
      "role-template-references": ["$XSAPPNAME.Manager"]
    }
  ]
}`, 'The app checks the **scope**, an administrator gives people the **role collection**. In a CAP project `cds compile srv --to xsuaa > xs-security.json` writes scopes and role templates from your `@requires` and `@restrict`.\n\nAfter a change: `cf update-service leave-app-auth -c xs-security.json`.'],
    [/\bxs-app(?:\.json)?\b|\bapprouter (?:routes?|config\w*|file)\b/i, 'An `xs-app.json` for the application router', 'json', `
{
  "welcomeFile": "/index.html",
  "authenticationMethod": "route",
  "routes": [
    {
      "source": "^/odata/(.*)$",
      "target": "/odata/$1",
      "destination": "srv-api",
      "authenticationType": "xsuaa",
      "csrfProtection": true
    },
    {
      "source": "^(.*)$",
      "target": "$1",
      "service": "html5-apps-repo-rt",
      "authenticationType": "xsuaa"
    }
  ]
}`, 'The first route that fits wins, so the general one stands last. `destination` is the name of a destination, the address itself does not stand in this file.'],
    [/\bpackage\.json\b(?=.*\b(?:cap|cds)\b)|\b(?:cap|cds)\b.*\bpackage\.json\b/i, 'A `package.json` for a CAP project', 'json', `
{
  "name": "leave-app",
  "version": "1.0.0",
  "private": true,
  "dependencies": {
    "@cap-js/hana": "^2",
    "@sap/cds": "^9",
    "@sap/xssec": "^4",
    "express": "^4"
  },
  "devDependencies": {
    "@cap-js/sqlite": "^2",
    "@sap/cds-dk": "^9"
  },
  "scripts": {
    "start": "cds-serve",
    "watch": "cds watch"
  },
  "cds": {
    "requires": {
      "[production]": {
        "db": "hana",
        "auth": "xsuaa"
      }
    }
  }
}`, 'Do not write it by hand: `cds init leave-app` creates it with the versions of today, `cds add hana,xsuaa --for production` adds the rest. On your computer the app uses SQLite and made-up users, only `[production]` uses SAP HANA and real ones.'],
    [/\bpackage\.json\b/i, 'A small `package.json`', 'json', `
{
  "name": "my-app",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "node server.js",
    "test": "node --test"
  },
  "dependencies": {
    "@sap-ai-sdk/orchestration": "^2",
    "dotenv": "^17",
    "express": "^5"
  },
  "engines": {
    "node": ">=22"
  }
}`, '`npm init -y` creates the file, `npm install <package>` adds a line under `dependencies`. `"type": "module"` allows `import`; without it Node.js expects `require`.'],
    [/\brequirements\.txt\b/i, 'A `requirements.txt` for a program with SAP\'s Python SDK', 'text', `
sap-ai-sdk-gen
langchain
python-dotenv
requests`, 'Install them with `pip install -r requirements.txt`. For a program that others run too, fix the versions: `pip freeze > requirements.txt` writes exactly the ones you have tested.'],
    [/\bgit ?ignore\b(?=.*\bpython\b)|\bpython\b.*\bgit ?ignore\b/i, 'A `.gitignore` for a Python project', 'text', `
.env
.venv/
__pycache__/
*.pyc
.ipynb_checkpoints/
.pytest_cache/
dist/
build/
*.log`, 'Write it before the first commit. If a file is in Git already, take it out with `git rm --cached .env`. A secret that was pushed once must be replaced, because it stays in the history.'],
    [/\bgit ?ignore\b/i, 'A `.gitignore` for a Node.js or CAP project', 'text', `
.env
default-env.json
.cdsrc-private.json
node_modules/
gen/
mta_archives/
*.mtar
*.sqlite
*.log`, 'Write it before the first commit. If a file is in Git already, take it out with `git rm --cached .env`. A secret that was pushed once must be replaced, because it stays in the history.'],
    [/(?:^|[\s`"'])\.env\b|\benv(?:ironment)? file\b/i, 'A `.env` for SAP AI Core', 'bash', `
# SAP's Python SDK
AICORE_AUTH_URL=https://<subdomain>.authentication.eu10.hana.ondemand.com/oauth/token
AICORE_CLIENT_ID=<clientid>
AICORE_CLIENT_SECRET=<clientsecret>
AICORE_BASE_URL=https://api.ai.prod.eu-central-1.aws.ml.hana.ondemand.com/v2
AICORE_RESOURCE_GROUP=default

# SAP Cloud SDK for AI (JavaScript): the whole service key in one line
AICORE_SERVICE_KEY='{"clientid":"...","clientsecret":"...","url":"...","serviceurls":{"AI_API_URL":"..."}}'`, 'You need only one of the two parts. The values stand in the service key of your SAP AI Core instance: `url` plus `/oauth/token`, and `serviceurls.AI_API_URL` plus `/v2`. Put `.env` into `.gitignore`, and never paste real values into a prompt.'],
    [/\bserving ?templates?\b|\btemplate\b.*\b(?:serv(?:e|ing)|deployment)\b.*\bai core\b|\bai core\b.*\bserving\b.*\b(?:template|ya?ml|file)\b/i, 'A `ServingTemplate` for SAP AI Core', 'yaml', `
apiVersion: ai.sap.com/v1alpha1
kind: ServingTemplate
metadata:
  name: house-price-server
  annotations:
    scenarios.ai.sap.com/name: "House prices"
    executables.ai.sap.com/name: "Answer with a price"
  labels:
    scenarios.ai.sap.com/id: "house-prices"
    ai.sap.com/version: "1.0.0"
spec:
  inputs:
    artifacts:
      - name: housemodel
  template:
    apiVersion: "serving.kserve.io/v1beta1"
    metadata:
      labels: |
        ai.sap.com/resourcePlan: starter
    spec: |
      predictor:
        imagePullSecrets:
          - name: my-docker-secret
        minReplicas: 1
        maxReplicas: 3
        containers:
          - name: kserve-container
            image: "docker.io/<user>/house-price-server:1.0"
            ports:
              - containerPort: 9001
                protocol: TCP
            env:
              - name: STORAGE_URI
                value: "{{inputs.artifacts.housemodel}}"`, 'It lies in the Git repository that you have connected with SAP AI Core. After the next synchronization it is an executable; a configuration names the model, and a deployment starts the server.'],
    [/\bworkflow ?templates?\b|\btemplate\b.*\btraining\b|\btraining\b.*\b(?:template|ya?ml)\b/i, 'A `WorkflowTemplate` that trains a model in SAP AI Core', 'yaml', `
apiVersion: argoproj.io/v1alpha1
kind: WorkflowTemplate
metadata:
  name: house-price-train
  annotations:
    scenarios.ai.sap.com/name: "House prices"
    executables.ai.sap.com/name: "Train the model"
    artifacts.ai.sap.com/housedata.kind: "dataset"
    artifacts.ai.sap.com/housemodel.kind: "model"
  labels:
    scenarios.ai.sap.com/id: "house-prices"
    executables.ai.sap.com/id: "house-price-train"
    ai.sap.com/version: "1.0.0"
spec:
  imagePullSecrets:
    - name: my-docker-secret
  entrypoint: train
  arguments:
    parameters:
      - name: MAX_DEPTH
        value: "5"
  templates:
    - name: train
      metadata:
        labels:
          ai.sap.com/resourcePlan: starter
      inputs:
        artifacts:
          - name: housedata
            path: /app/data/
      outputs:
        artifacts:
          - name: housemodel
            path: /app/model/
            globalName: housemodel
            archive:
              none: {}
      container:
        image: "docker.io/<user>/house-price-train:1.0"
        command: ["python", "/app/src/main.py"]
        env:
          - name: MAX_DEPTH
            value: "{{workflow.parameters.MAX_DEPTH}}"`, 'It lies in the Git repository that you have connected with SAP AI Core. A configuration fills `MAX_DEPTH` and names the dataset, an execution runs it, and the result is registered as the model `housemodel`.'],
    [/\bapi ?rules?\b/i, 'An `APIRule` that opens a service in Kyma to the internet', 'yaml', `
apiVersion: gateway.kyma-project.io/v2
kind: APIRule
metadata:
  name: leave-app
spec:
  hosts:
    - leave-app
  gateway: kyma-system/kyma-gateway
  service:
    name: leave-app
    port: 80
  rules:
    - path: /*
      methods: ["GET", "POST"]
      jwt:
        authentications:
          - issuer: "https://<tenant>.accounts.ondemand.com"
            jwksUri: "https://<tenant>.accounts.ondemand.com/oauth2/certs"`, 'Only calls with a valid token get through. For a page that everybody may see, replace the part `jwt` by `noAuth: true`.'],
    [/\b(?:kubernetes|k8s|kubectl|kyma)\b.*\b(?:ya?ml|file|manifests?|deployment|example|template)\b|\b(?:ya?ml|manifests?|deployment)\b.*\b(?:kubernetes|k8s|kyma)\b/i, 'A deployment and a service for Kubernetes or Kyma', 'yaml', `
apiVersion: apps/v1
kind: Deployment
metadata:
  name: leave-app
spec:
  replicas: 2
  selector:
    matchLabels:
      app: leave-app
  template:
    metadata:
      labels:
        app: leave-app
    spec:
      containers:
        - name: leave-app
          image: registry.example.com/leave-app:1.0.0
          ports:
            - containerPort: 8080
          resources:
            requests:
              cpu: 50m
              memory: 128Mi
            limits:
              cpu: 500m
              memory: 512Mi
---
apiVersion: v1
kind: Service
metadata:
  name: leave-app
spec:
  selector:
    app: leave-app
  ports:
    - port: 80
      targetPort: 8080`, '`kubectl apply -f app.yaml` creates both, `kubectl get pods` shows whether they run. The deployment keeps two copies alive, the service gives them one name inside the cluster. In Kyma an `APIRule` opens it to the internet.'],
    [/\bgit ?hub (?:actions?|workflows?)\b|\b(?:ci|build) (?:pipeline|workflow)\b.*\b(?:git ?hub|ya?ml|example|file)\b/i, 'A workflow for GitHub Actions: `.github/workflows/test.yml`', 'yaml', `
name: test
on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm test`, 'It runs after each push to `main` and for each pull request. Passwords belong into the secrets of the repository, never into this file: `\${{ secrets.CF_PASSWORD }}`.'],
    [/\bdestinations?\b(?=.*\b(?:json|file|export\w*|import\w*|properties|definition)\b)|\b(?:json|file)\b.*\bdestinations?\b/i, 'A destination as a file, as the cockpit imports it', 'json', `
{
  "Name": "S4_ORDERS",
  "Type": "HTTP",
  "Description": "Sales orders of SAP S/4HANA Cloud",
  "URL": "https://my300000-api.s4hana.example.com",
  "ProxyType": "Internet",
  "Authentication": "OAuth2ClientCredentials",
  "clientId": "<client id>",
  "clientSecret": "<client secret>",
  "tokenServiceURLType": "Dedicated",
  "tokenServiceURL": "https://my300000-api.s4hana.example.com/oauth/token",
  "HTML5.DynamicDestination": "true"
}`, 'Subaccount: **Connectivity › Destinations**, menu of **Create**, **From File**. For a system in your own network: `"ProxyType": "OnPremise"` and, if there are several Cloud Connectors, `"CloudConnectorLocationId"`. Enter the secret in the cockpit, not in a file that others can read.'],
    [/\bmcp\.json\b|\bmcp (?:config\w*|settings?|servers?)\b.*\b(?:file|json|config\w*|example|client)\b/i, 'The settings of an MCP client with two servers', 'json', `
{
  "mcpServers": {
    "cap": {
      "command": "npx",
      "args": ["-y", "@cap-js/mcp-server"]
    },
    "helpdesk": {
      "type": "http",
      "url": "https://helpdesk.example.com/mcp",
      "headers": { "Authorization": "Bearer \${HELPDESK_TOKEN}" }
    }
  }
}`, 'The first server is a program on your computer, the second one an address. The file has another name in each client, for example `.vscode/mcp.json` with the key `servers` in Visual Studio Code. Start only servers that you trust: they run with your rights.'],
    [/\bmanifest\.json\b|\bapp descriptor\b/i, 'The heart of a `manifest.json` of a UI5 app', 'json', `
{
  "_version": "1.65.0",
  "sap.app": {
    "id": "leave.app",
    "type": "application",
    "title": "Leave requests",
    "applicationVersion": { "version": "1.0.0" },
    "dataSources": {
      "mainService": {
        "uri": "/odata/v4/leave/",
        "type": "OData",
        "settings": { "odataVersion": "4.0" }
      }
    }
  },
  "sap.ui5": {
    "dependencies": {
      "minUI5Version": "1.136.0",
      "libs": { "sap.m": {} }
    },
    "models": {
      "": {
        "dataSource": "mainService",
        "settings": { "operationMode": "Server", "autoExpandSelect": true }
      }
    },
    "rootView": { "viewName": "leave.app.view.Main", "type": "XML" }
  }
}`, 'It tells UI5 which service, which models and which first view the app has. The model without a name (`""`) is the default: in the view `{status}` reads from it. SAP Fiori tools write the whole file for you.'],

    /* ---------- calls ---------- */
    [/\bcurl\b(?=.*\b(?:tokens?|oauth|log ?in|sign ?in|authenticat\w*)\b)|\b(?:get|fetch|request|need|for) (?:an? |the |my )?(?:access |bearer |oauth )?tokens?\b.*\bcurl\b/i, 'Get a token with `curl`', 'bash', `
curl -s -X POST "$AUTH_URL/oauth/token" \\
  -u "$CLIENT_ID:$CLIENT_SECRET" \\
  -d "grant_type=client_credentials"`, 'The three values stand in the service key: `url`, `clientid` and `clientsecret`. The answer holds `access_token` and `expires_in`. Into a variable:\n\n```bash\nTOKEN=$(curl -s -X POST "$AUTH_URL/oauth/token" -u "$CLIENT_ID:$CLIENT_SECRET" -d "grant_type=client_credentials" | jq -r .access_token)\n```'],
    [/\bcurl\b(?=.*\b(?:list|all|show me (?:the|my|all)|which)\b.*\bdeployments\b)/i, 'List the deployments of SAP AI Core with `curl`', 'bash', `
curl -s "$AI_API_URL/v2/lm/deployments?status=RUNNING" \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "AI-Resource-Group: default" | jq '.resources[] | {id, configurationName, status, deploymentUrl}'`, 'The list is empty? Look at the name of the resource group first: each group has its own deployments.'],
    [/\bcurl\b(?=.*\b(?:embeddings?|vectors?)\b)/i, 'Get an embedding through orchestration with `curl`', 'bash', `
curl -s -X POST "$AI_API_URL/v2/inference/deployments/$DEPLOYMENT_ID/v2/embeddings" \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "AI-Resource-Group: default" \\
  -H "Content-Type: application/json" \\
  -d '{
    "config": { "modules": { "embeddings": { "model": { "name": "text-embedding-3-small" } } } },
    "input": { "text": "How many days of leave do I have?" }
  }'`, '`$DEPLOYMENT_ID` is the ID of the orchestration deployment. The answer holds one list of numbers for each text.'],
    [/\bcurl\b(?=.*\b(?:orchestration|ai core|completions?|deployments?|models?|llm|gpt\S*|claude|gemini|chat|prompt|generative|inference)\b)/i, 'Call an orchestration deployment with `curl`', 'bash', `
curl -s -X POST "$AI_API_URL/v2/inference/deployments/$DEPLOYMENT_ID/v2/completion" \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "AI-Resource-Group: default" \\
  -H "Content-Type: application/json" \\
  -d '{
    "config": {
      "modules": {
        "prompt_templating": {
          "prompt": {
            "template": [
              { "role": "system", "content": "Answer in one sentence." },
              { "role": "user", "content": "{{?question}}" }
            ]
          },
          "model": { "name": "gpt-5-mini", "version": "latest" }
        }
      }
    },
    "placeholder_values": { "question": "What is a resource group?" }
  }'`, 'The answer stands in `final_result.choices[0].message.content`; with `| jq -r` you get only this text. Ask "Show me a curl command for a token" for `$TOKEN`. The API Client in MyBTP sends the same request.'],
    [/\bcurl\b(?=.*\b(?:csrf|odata|s\/?4\w*|post|create|send|json|write)\b)/i, 'Create a record in an OData service with `curl`', 'bash', `
# 1. fetch the CSRF token and keep the cookies
curl -s -D - -o /dev/null -c cookies.txt -u "$USER:$PASSWORD" \\
  -H "x-csrf-token: Fetch" "$URL/A_SalesOrder?\\$top=1" | grep -i x-csrf-token

# 2. send the record with the token and the same cookies
curl -s -X POST "$URL/A_SalesOrder" -b cookies.txt -u "$USER:$PASSWORD" \\
  -H "x-csrf-token: $CSRF" -H "Content-Type: application/json" -H "Accept: application/json" \\
  -d '{ "SalesOrderType": "OR", "SoldToParty": "17100001" }'`, 'Many SAP services accept a change only with a CSRF token. A service of CAP or a normal REST API needs only the second call, without token and cookies.'],
    [/\bcurl\b/i, 'Calls with `curl`', 'bash', `
# read, with a token, and show the status
curl -i "https://api.example.com/items?limit=5" -H "Authorization: Bearer $TOKEN"

# create
curl -X POST "https://api.example.com/items" \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \\
  -d '{ "name": "Desk lamp", "price": 24.5 }'

# delete
curl -X DELETE "https://api.example.com/items/42" -H "Authorization: Bearer $TOKEN"`, '`-i` shows the status and the headers, `-s` hides the progress bar, `-d @body.json` sends a file.'],
    [/\bodata\b(?=.*\b(?:quer(?:y|ies)|urls?|filters?|requests?|calls?|examples?|parameters?|options?)\b)|\$(?:filter|expand|select)\b/i, 'OData queries', 'text', `
GET /odata/v4/shop/Books?$select=ID,title,price&$top=10
GET /odata/v4/shop/Books?$filter=price gt 20 and stock ne 0&$orderby=price desc
GET /odata/v4/shop/Books?$filter=contains(title,'SAP')
GET /odata/v4/shop/Orders?$expand=items($select=book_ID,quantity)
GET /odata/v4/shop/Books?$count=true&$skip=20&$top=10
GET /odata/v4/shop/Books(42)/author`, '`eq`, `ne`, `gt`, `ge`, `lt`, `le` compare; `and`, `or`, `not` combine. Texts stand in single quotation marks, numbers and dates do not. In OData V2 it is `substringof(\'SAP\',title)` instead of `contains`, and `$inlinecount=allpages` instead of `$count=true`.'],

    /* ---------- UI5, CAP, Integration Suite ---------- */
    [/\b(?:ui5|sapui5|openui5|fiori)\b.*\bcontrollers?\b/i, 'A controller of a UI5 app', 'javascript', `
sap.ui.define(["sap/ui/core/mvc/Controller", "sap/m/MessageToast"], (Controller, MessageToast) => {
  "use strict";

  return Controller.extend("leave.app.controller.Main", {
    onInit() {
      // runs once, when the view is created
    },

    onPress(event) {
      const request = event.getSource().getBindingContext();
      MessageToast.show(\`Request of \${request.getProperty("employee")}\`);
    }
  });
});`, 'The view names it: `controllerName="leave.app.controller.Main"`, and a button or a list item calls it with `press=".onPress"`.'],
    [/\b(?:ui5|sapui5|openui5)\b.*\b(?:views?|xml|pages?|lists?|tables?|forms?)\b|\bxml views?\b/i, 'An XML view of a UI5 app', 'xml', `
<mvc:View controllerName="leave.app.controller.Main" xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc">
  <Page title="Leave requests">
    <Table items="{/LeaveRequests}" growing="true">
      <columns>
        <Column><Text text="Employee" /></Column>
        <Column><Text text="From" /></Column>
        <Column><Text text="Status" /></Column>
      </columns>
      <items>
        <ColumnListItem type="Active" press=".onPress">
          <Text text="{employee}" />
          <Text text="{startDate}" />
          <ObjectStatus text="{status}" state="{= \${status} === 'approved' ? 'Success' : 'None' }" />
        </ColumnListItem>
      </items>
    </Table>
  </Page>
</mvc:View>`, '`{/LeaveRequests}` is the entity of the service; inside the rows `{employee}` reads one field. The file is called `Main.view.xml`.'],
    [/\b(?:fiori|ui) annotations?\b|\bannotat\w+\b.*\b(?:list|table|fiori|ui)\b|\b@?ui\.lineitem\b/i, 'Annotations for a list and a page in SAP Fiori elements', 'cds', `
using LeaveService from './leave-service';

annotate LeaveService.LeaveRequests with @(
  UI.HeaderInfo: {
    TypeName: 'Leave request',
    TypeNamePlural: 'Leave requests',
    Title: { Value: employee }
  },
  UI.SelectionFields: [ status, startDate ],
  UI.LineItem: [
    { Value: employee },
    { Value: startDate },
    { Value: endDate },
    { Value: status }
  ],
  UI.Facets: [{
    $Type: 'UI.ReferenceFacet',
    Label: 'Details',
    Target: '@UI.FieldGroup#Main'
  }],
  UI.FieldGroup #Main: { Data: [ { Value: employee }, { Value: startDate }, { Value: endDate } ] }
);

annotate LeaveService.LeaveRequests with {
  employee  @title: 'Employee';
  startDate @title: 'From';
  endDate   @title: 'To';
  status    @title: 'Status';
};`, '`SelectionFields` are the filters above the list, `LineItem` its columns, `FieldGroup` the fields of the page. Put the file into `app/` and look at the preview of `cds watch`.'],
    [/\b(?:cap|cds)\b.*\b(?:unit )?tests?\b|\b(?:unit )?tests?\b.*\b(?:cap|cds)\b/i, 'A test for a CAP service: `test/shop.test.js`', 'javascript', `
const cds = require('@sap/cds');
const { GET, POST, expect } = cds.test(__dirname + '/..');

describe('ShopService', () => {
  it('returns books with a price', async () => {
    const { data } = await GET('/odata/v4/shop/Books?$top=1');
    expect(data.value).to.have.length(1);
    expect(Number(data.value[0].price)).to.be.above(0);
  });

  it('refuses a price of 0', async () => {
    const book = { ID: 9001, title: 'Test', price: 0 };
    const res = await POST('/odata/v4/shop/Books', book, { validateStatus: () => true });
    expect(res.status).to.equal(400);
  });
});`, '`cds.test` starts the service with an empty database in memory for the time of the test. Install it with `npm add -D @cap-js/cds-test`, start with `npx cds test`, `npx jest` or `npx vitest`.'],
    [/\b(?:cap|cds)\b.*\bactions?\b|\bactions?\b.*\b(?:cap|cds)\b/i, 'An action in CAP', 'cds', `
// srv/desk-service.cds
using { desk as db } from '../db/schema';

service DeskService {
  entity Tickets as projection on db.Tickets actions {
    action close(reason : String) returns Tickets;
  };
}`, `The logic:\n\n${block('javascript', `
// srv/desk-service.js
const cds = require('@sap/cds');

module.exports = class DeskService extends cds.ApplicationService {
  init() {
    const { Tickets } = this.entities;

    this.on('close', Tickets, async req => {
      const { ID } = req.params.at(-1);
      const changed = await UPDATE(Tickets, ID).with({ status: 'CLOSED', reason: req.data.reason });
      if (!changed) return req.reject(404, 'There is no ticket ' + ID);
      return SELECT.one.from(Tickets, ID);
    });

    return super.init();
  }
};`)}\n\nCall it with \`POST /odata/v4/desk/Tickets(<ID>)/DeskService.close\` and the body \`{ "reason": "solved" }\`. An action can change data, a \`function\` only reads.`],
    [/\b(?:cap|cds)\b.*\b(?:handlers?|validat\w+|before|check\w*|custom logic|event)\b|\b(?:handlers?|validat\w+)\b.*\b(?:cap|cds)\b/i, 'A handler in CAP that checks the price', 'javascript', `
// srv/shop-service.js
const cds = require('@sap/cds');

module.exports = class ShopService extends cds.ApplicationService {
  init() {
    const { Books } = this.entities;

    this.before(['CREATE', 'UPDATE'], Books, req => {
      const { price } = req.data;
      if (price !== undefined && price <= 0) req.error(400, 'The price must be above 0', 'price');
    });

    this.after('READ', Books, books => {
      for (const b of [books].flat()) if (b?.stock === 0) b.title += ' (sold out)';
    });

    return super.init();
  }
};`, 'The file has the same name as the `.cds` file of the service. `before` checks, `on` does the work, `after` changes the result. `req.error` collects several messages, `req.reject` stops at once. For simple rules no code is needed: `price : Decimal(9,2) @assert.range: [0.01, _];`.'],
    [/\b(?:cap|cds)\b.*\b(?:roles?|authori[sz]ations?|restrict\w*|permissions?|access)\b|\b(?:roles?|authori[sz]ations?|permissions?|access control)\b.*\b(?:cap|cds)\b|@restrict\b|@requires\b/i, 'Who may do what in a CAP service', 'cds', `
service LeaveService @(requires: 'authenticated-user') {
  entity LeaveRequests @(restrict: [
    { grant: 'CREATE' },
    { grant: ['READ', 'UPDATE'], where: 'createdBy = $user' },
    { grant: ['READ', 'approve'], to: 'Manager' }
  ]) as projection on db.LeaveRequests actions {
    action approve();
  };
}`, 'Everybody who is signed in creates requests and sees their own ones, a manager sees and approves all. Test it with made-up users: in `package.json` under `cds.requires.auth.users`. `cds compile srv --to xsuaa` writes the roles for the deployment.'],
    [/\b(?:cap|cds)\b.*\b(?:csv|sample data|test data|initial data)\b/i, 'Sample data for CAP: `db/data/my.shop-Books.csv`', 'text', `
ID,title,price,stock
1,Clean Core in Practice,39.90,12
2,The Small Guide to Prompts,19.50,0
3,Vectors Explained,29.00,7`, 'The name of the file is the namespace, a minus sign and the entity. The first line holds the names of the elements. `cds watch` loads it at every start; `cds add data` creates empty files for all entities.'],
    [/\bgroovy\b(?=.*\b(?:json|body|total|sum|payload)\b)/i, 'A Groovy script that changes a JSON body', 'groovy', `
import com.sap.gateway.ip.core.customdev.util.Message
import groovy.json.JsonOutput
import groovy.json.JsonSlurper

def Message processData(Message message) {
    def order = new JsonSlurper().parse(message.getBody(java.io.Reader))
    order.total = order.items.sum { it.price * it.quantity }
    message.setBody(JsonOutput.toJson(order))
    return message
}`, 'It belongs into a **Script** step of the integration flow. Reading the body as a `Reader` saves memory with large messages.'],
    [/\bgroovy\b(?=.*\b(?:xml)\b)/i, 'A Groovy script that reads an XML body', 'groovy', `
import com.sap.gateway.ip.core.customdev.util.Message
import groovy.xml.XmlSlurper

def Message processData(Message message) {
    def order = new XmlSlurper().parse(message.getBody(java.io.Reader))
    message.setProperty("customer", order.Customer.text())
    message.setProperty("items", order.Items.Item.size())
    return message
}`, 'It belongs into a **Script** step of the integration flow. Later steps read the values as `${property.customer}`. For moving fields from one structure to another a message mapping is easier.'],
    [/\bgroovy\b/i, 'A Groovy script for an integration flow', 'groovy', `
import com.sap.gateway.ip.core.customdev.util.Message

def Message processData(Message message) {
    def id = message.getProperty("orderId")
    message.setHeader("X-Order-Id", id ?: "unknown")

    def log = messageLogFactory.getMessageLog(message)
    log?.addCustomHeaderProperty("Order", id as String)
    return message
}`, 'It belongs into a **Script** step. Headers travel to the receiver, properties stay inside the flow. For one header no script is needed: the step **Content Modifier** does it. The custom header makes the message easy to find in the monitoring.'],
    [/\bjson[- ]schemas?\b(?!\s+(?:for|of|with|that)\b)/i, 'A schema for the answer of a model: an invoice', 'json', `
{
  "name": "invoice",
  "strict": true,
  "schema": {
    "type": "object",
    "properties": {
      "invoice_number": { "type": "string" },
      "supplier": { "type": "string" },
      "invoice_date": { "type": "string", "description": "YYYY-MM-DD" },
      "total": { "type": "number" },
      "currency": { "type": "string", "enum": ["EUR", "USD", "INR"] },
      "items": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "name": { "type": "string" },
            "quantity": { "type": "number" },
            "price": { "type": "number" }
          },
          "required": ["name", "quantity", "price"],
          "additionalProperties": false
        }
      }
    },
    "required": ["invoice_number", "supplier", "invoice_date", "total", "currency", "items"],
    "additionalProperties": false
  }
}`, 'It stands in `response_format` with the type `json_schema`. `strict` makes sure that the answer has exactly these keys. For a value that can be missing, allow it: `"type": ["string", "null"]`.'],

    /* ---------- prompts ---------- */
    [/\bfew[- ]?shot\b/i, 'A prompt with three examples (few-shot)', 'text', `
Sort the message into Billing, Technical or Other. Answer with the word only.

Message: I was charged twice in May.
Answer: Billing

Message: The app closes when I open the calendar.
Answer: Technical

Message: Do you have an office in Pune?
Answer: Other

Message: {{?message}}
Answer:`, 'The examples show the form of the answer better than a description. Take real messages, one for each label, and one that is hard to decide.'],
    [/\b(?:prompts?)\b.*\b(?:summar\w+|minutes)\b/i, 'A prompt for a summary', 'text', `
You summarize meeting notes for people who were not there.

Rules:
- At most five bullet points, each with one fact.
- Start with decisions, then open questions.
- Name who does what until when, if the notes say it.
- Do not add anything that is not in the notes.

Notes:
###
{{?notes}}
###`, 'Readers, length, order, and what the model must not do: these four things make most of the difference. Paste your notes instead of `{{?notes}}`, or use it as a placeholder in the Prompt Editor.'],
    [/\b(?:prompts?)\b.*\b(?:classif\w+|sort\w*|categor\w+|labels?)\b/i, 'A prompt that sorts messages', 'text', `
You sort messages to a service desk.

Categories:
- HARDWARE: devices, screens, printers
- ACCESS: passwords, accounts, permissions
- SOFTWARE: programs, errors on the screen
- OTHER: everything else

Rules:
- Answer with one word from the list.
- If two fit, take the one that stops the person from working.

Message:
###
{{?message}}
###`, 'A short description of each category helps more than its name. Test it with 20 messages that people have sorted by hand.'],
    [/\b(?:prompts?)\b.*\b(?:extract\w*|json|fields?|invoices?|data)\b/i, 'A prompt that reads values out of a text', 'text', `
Read the values from the text and answer with JSON only.

Keys:
- supplier: name of the company
- amount: number without currency
- currency: three letters, for example EUR
- due_date: YYYY-MM-DD

If a value is not in the text, write null. Do not guess.

Text:
###
{{?text}}
###`, 'The line with `null` is the most important one: without it the model invents values. A JSON schema in the settings of the model makes the form certain.'],
    [/\b(?:prompts?)\b.*\b(?:translat\w+)\b/i, 'A prompt for a translation', 'text', `
Translate the text into German for customers of a machine factory.

Rules:
- Polite form ("Sie").
- Keep names, numbers and product codes as they are.
- These words are fixed: work order = Arbeitsauftrag, spare part = Ersatzteil.
- Answer with the translation only.

Text:
###
{{?text}}
###`, 'The list of fixed words keeps the terms of your company the same in every text.'],

    /* ---------- diagrams ---------- */
    [/\bmermaid\b(?=.*\b(?:sequence|token|calls?|api|request|login|sign)\b)/i, 'A sequence diagram in Mermaid', 'mermaid', `
sequenceDiagram
  participant App
  participant XSUAA
  participant Core as SAP AI Core
  App->>XSUAA: client ID and secret
  XSUAA-->>App: access token
  App->>Core: prompt, token, resource group
  Core-->>App: answer of the model`, ''],
    [/\bmermaid\b(?=.*\b(?:rag|grounding|retrieval|vector|documents?)\b)/i, 'The way of a question with grounding, in Mermaid', 'mermaid', `
flowchart LR
  D[Documents] --> C[Chunks] --> E[Embeddings] --> V[(Vector store)]
  Q[Question] --> S[Search]
  V --> S
  S --> P[Prompt with the best chunks]
  Q --> P
  P --> M[Model] --> A[Answer with sources]`, ''],
    [/\bmermaid\b(?=.*\b(?:er|entit\w+|data model|tables?|database|class\w*)\b)/i, 'A data model in Mermaid', 'mermaid', `
erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ ITEM : contains
  PRODUCT ||--o{ ITEM : "is in"
  CUSTOMER {
    int ID PK
    string name
  }
  ORDER {
    int ID PK
    date orderDate
    string status
  }`, ''],
    [/\bmermaid\b|\b(?:flow ?chart|flow diagram|process diagram)\b.*\b(?:approv\w+|leave|request|purchase|code|text)\b/i, 'An approval as a diagram in Mermaid', 'mermaid', `
flowchart TD
  A[Employee sends a leave request] --> B{More than 5 days?}
  B -- No --> C[Approved, the calendar is updated]
  B -- Yes --> D[Manager decides]
  D -- Approved --> C
  D -- Rejected --> E[Employee gets the reason by mail]`, ''],
  ];
  const DRAW = 'GitHub, many wikis and the Mermaid live editor draw this text as a picture. `[ ]` is a box, `{ }` a decision, `-->` an arrow. Tell me your steps, and I will put them in.';

  /* ---------- regular expressions: [words, what, pattern, flags, fits, does not fit, note] ---------- */
  const REX = [
    [/\be-?mails?(?: address(?:es)?)?\b/i, 'an e-mail address', '^[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}$', '', ['lara.lind@example.com', 'info@sub.example.org'], ['lara.lind', 'a b@example.com'], 'It is short on purpose. Whether the address exists, only a mail to it shows.'],
    [/\b(?:indian? pin ?codes?|pin ?codes?|indian post ?codes?|post ?codes?.*\bindia)\b/i, 'an Indian PIN code', '^[1-9]\\d{5}$', '', ['411001', '560100'], ['011001', '41100'], 'Six digits, the first one is not 0.'],
    [/\b(?:zip|us post ?codes?|american post ?codes?)\b/i, 'a ZIP code of the USA', '^\\d{5}(-\\d{4})?$', '', ['94304', '94304-1050'], ['9430', '94304-10'], 'The four digits behind the minus sign may be missing.'],
    [/\b(?:uk|british) post ?codes?\b/i, 'a British postcode', '^[A-Z]{1,2}\\d[A-Z\\d]? ?\\d[A-Z]{2}$', 'i', ['SW1A 1AA', 'M1 1AE'], ['12345', 'SW1A'], 'Good enough for a form. Only a list of the post office knows whether the code really exists.'],
    [/\b(?:german |deutsche )?(?:post(?:al)? ?codes?|plz)\b/i, 'a German postcode', '^\\d{5}$', '', ['69190', '01067'], ['6919', 'D-69190'], 'Keep postcodes as text: as a number, `01067` loses its first digit.'],
    [/\b(?:phone|telephone|mobile)(?: ?numbers?)?\b/i, 'a phone number', '^\\+?[\\d(][\\d ()/-]{5,18}\\d$', '', ['+49 6227 747474', '(030) 1234-567', '+91 98765 43210'], ['12', 'call me'], 'Phone numbers have many forms, so this pattern is generous. Better: remove everything except digits and the plus sign first, then check `^\\+\\d{8,15}$`.'],
    [/\biban\b/i, 'an IBAN', '^[A-Z]{2}\\d{2}[A-Z0-9]{11,30}$', '', ['DE89370400440532013000'], ['89370400440532013000', 'DE8937'], 'Take the spaces out first. The pattern checks only the form; the two digits behind the country are a checksum that needs a calculation.'],
    [/\b(?:iso[- ]?)?dates?\b(?=.*\b(?:german|dd\.mm|dots?|points?)\b)|\bgerman dates?\b/i, 'a date such as 24.12.2026', '^(0[1-9]|[12]\\d|3[01])\\.(0[1-9]|1[0-2])\\.\\d{4}$', '', ['24.12.2026', '01.01.2027'], ['24.13.2026', '2026-12-24'], 'It accepts 31.02.2026 too: whether the day exists, only a date function knows.'],
    [/\bdates?\b/i, 'a date such as 2026-12-24', '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$', '', ['2026-12-24', '2027-02-01'], ['24.12.2026', '2026-13-01'], 'It accepts 2026-02-31 too: whether the day exists, only a date function knows.'],
    [/\b(?:clock )?times?\b/i, 'a time such as 08:30', '^([01]\\d|2[0-3]):[0-5]\\d$', '', ['08:30', '23:59'], ['24:00', '8:30'], 'With seconds: add `(:[0-5]\\d)?` in front of the `$`.'],
    [/\b(?:urls?|links?|web ?(?:sites?|address(?:es)?))\b/i, 'a web address', '^https?:\\/\\/[^\\s/?#]+\\.[^\\s]{2,}$', 'i', ['https://www.sap.com/products', 'http://example.com'], ['www.sap.com', 'https://'], 'In JavaScript `new URL(text)` is the better check: it throws an error for a wrong address.'],
    [/\bip(?:v4)?(?: address(?:es)?)?\b/i, 'an IPv4 address', '^((25[0-5]|2[0-4]\\d|1?\\d?\\d)(\\.(?!$)|$)){4}$', '', ['192.168.0.1', '10.0.0.255'], ['256.1.1.1', '10.0.0'], ''],
    [/\b(?:uuids?|guids?)\b/i, 'a UUID', '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$', 'i', ['3f2b8c1e-9a4d-4c7b-8e21-5d6f7a8b9c0d'], ['3f2b8c1e', '3f2b8c1e-9a4d-4c7b-8e21-5d6f7a8b9c0z'], ''],
    [/\b(?:hex(?:adecimal)? ?)?colou?rs?\b/i, 'a color such as #0070F2', '^#[0-9a-f]{6}$', 'i', ['#0070F2', '#ffffff'], ['0070F2', '#07F2'], ''],
    [/\bpan (?:cards?|numbers?)\b/i, 'an Indian PAN', '^[A-Z]{5}\\d{4}[A-Z]$', '', ['ABCDE1234F'], ['ABCD1234F', 'abcde1234f'], 'Such a number belongs to a person: mask it before a text goes to a model.'],
    [/\b(?:strong |safe )?passwords?\b/i, 'a password with small and large letters, a digit and at least 12 characters', '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{12,}$', '', ['CorrectHorse42x'], ['correcthorse', 'Short1'], 'Length protects better than special characters. A list of known passwords is a useful second check.'],
    [/\bcredit ?cards?\b/i, 'something that looks like a card number', '\\b(?:\\d[ -]?){13,19}\\b', '', ['4111 1111 1111 1111'], ['4111 1111'], 'Good for finding and masking such numbers in a text. Never store them.'],
    [/\b(?:decimal|price|amounts?|money)s?\b/i, 'an amount such as 1234.50', '^-?\\d+(\\.\\d{1,2})?$', '', ['1234.50', '-7', '0.5'], ['1,234.50', '12.345'], 'With a decimal comma: `^-?\\d+(,\\d{1,2})?$`.'],
    [/\b(?:html|xml) tags?\b/i, 'a tag of HTML', '<\\/?[a-z][^>]*>', 'i', ['<b>', '</p>'], ['a < b'], 'Good enough to take tags out of a short text. For real HTML take a parser.'],
    [/\bhash ?tags?\b/i, 'a hashtag', '#[\\p{L}\\p{N}_]+', 'u', ['#SAPBTP', '#über'], ['# title'], ''],
    [/\b(?:only )?(?:letters|characters|alphabet\w*)\b/i, 'a text with letters only', '^\\p{L}+$', 'u', ['Lara', 'Müller'], ['Lara1', 'Lara Lind'], '`\\p{L}` knows letters of all languages, `[A-Za-z]` only the English ones.'],
    [/\b(?:spaces?|white ?space)\b/i, 'two or more spaces', '\\s{2,}', '', ['a  b'], ['a b'], 'To clean a text: `text.replace(/\\s+/g, \' \').trim()`.'],
  ];
  const digits = p => { const m = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|twelve)[- ]digits?\b/i.exec(p) || /\bdigits?\b.*\b(\d{1,2})\b/i.exec(p); const n = m ? { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 }[m[1].toLowerCase()] || +m[1] : 0; return n ? [0, `a number with exactly ${n} digit${n > 1 ? 's' : ''}`, `^\\d{${n}}$`, '', ['1234567890123456789'.slice(0, n)], ['1234567890123456789'.slice(0, n + 1), 'abc'], 'Without `^` and `$` the pattern also finds these digits inside a longer number. `\\b` at both ends finds them as a word of their own in a text.'] : null; };
  const rexTask = p => {
    if (!/\b(?:regex(?:p|es)?|regular expressions?)\b/i.test(p)) return ''; const r = digits(p) || REX.find(([re]) => re.test(p.replace(/\b(?:regular expressions?|regex(?:p|es)?)\b/gi, ''))) || (/\b(?:numbers?|digits?)\b/i.test(p) ? [0, 'digits only', '^\\d+$', '', ['4711'], ['47a', ''], ''] : null); if (!r) return '';
    const [, what, pat, flags, yes, no, note] = r; const py = /\bpython\b/i.test(p);
    return `A pattern for ${what}:\n\n${block('text', pat)}\n\n| Fits | Does not fit |\n|---|---|\n${Array.from({ length: Math.max(yes.length, no.length) }, (_, i) => `| ${yes[i] ? `\`${yes[i]}\`` : ''} | ${no[i] ? `\`${no[i]}\`` : ''} |`).join('\n')}\n\n${py ? block('python', `import re\n\nprint(bool(re.search(r"${pat.replace(/"/g, '\\"').replace(/\\\//g, '/')}", "${yes[0]}"${/i/.test(flags) ? ', re.I' : ''})))  # True`) : block('javascript', `/${pat}/${flags}.test('${yes[0]}');  // true`)}${note ? `\n\n${note}` : ''}`;
  };
  F.REX = REX;

  /* ---------- times for a cron job ---------- */
  const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']; const MONTHS = 'january february march april may june july august september october november december'.split(' ');
  const clock = p => {
    const m = /\b(?:at|around)?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|o'?clock|h\b)?(?!\s*(?:minutes?|hours?|days?|months?|weeks?|st\b|nd\b|rd\b|th\b|\/))/i.exec(p.replace(/\bevery \d+ (?:minutes?|hours?|days?)\b/i, '').replace(/\b(?:on )?(?:the )?\d{1,2}(?:st|nd|rd|th)\b/gi, '')); if (/\bmidnight\b/i.test(p)) return [0, 0]; if (/\bnoon\b|\bmidday\b/i.test(p)) return [12, 0];
    if (!m) return /\b(?:night|nightly)\b/i.test(p) ? [2, 0] : /\bevening\b/i.test(p) ? [18, 0] : /\bmorning\b/i.test(p) ? [7, 0] : null; let h = +m[1]; if (/^p/i.test(m[3] || '') && h < 12) h += 12; if (/^a/i.test(m[3] || '') && h === 12) h = 0; if (!m[3] && /\b(?:evening|afternoon)\b/i.test(p) && h < 12) h += 12; return h > 23 || +(m[2] || 0) > 59 ? null : [h, +(m[2] || 0)];
  };
  const two = n => String(n).padStart(2, '0');
  F.cronFor = raw => {
    const p = String(raw).toLowerCase(); let m; const t = clock(p); const [h, mi] = t || [8, 0]; const at = `${two(h)}:${two(mi)}`; const day = DAYS.map((d, i) => [d, i]).filter(([d]) => new RegExp(`\\b${d}s?\\b`).test(p)); const mon = MONTHS.findIndex(x => new RegExp(`\\b${x}\\b`).test(p));
    if ((m = /\bevery (\d+|two|three|five|ten|fifteen|twenty|thirty) ?min(?:ute)?s?\b/.exec(p))) { const n = +m[1] || { two: 2, three: 3, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30 }[m[1]]; return n > 0 && n < 60 ? [`*/${n} * * * *`, `every ${n} minutes`, 60 % n ? `60 is not divisible by ${n}, so the last step of each hour is shorter.` : ''] : null; }
    if (/\bevery minute\b/.test(p)) return ['* * * * *', 'every minute', 'For SAP AI Core and most jobs that is too often.']; if (/\b(?:every |each )?quarter of an hour\b/.test(p)) return ['*/15 * * * *', 'every 15 minutes', '']; if (/\bevery half an? hour\b|\bhalf[- ]hourly\b/.test(p)) return ['*/30 * * * *', 'every 30 minutes', ''];
    if ((m = /\bevery (\d+|two|three|four|six|eight|twelve) hours?\b/.exec(p))) { const n = +m[1] || { two: 2, three: 3, four: 4, six: 6, eight: 8, twelve: 12 }[m[1]]; return n > 0 && n < 24 ? [`0 */${n} * * *`, `every ${n} hours, on the hour`, 24 % n ? `24 is not divisible by ${n}, so the last step of the day is shorter.` : ''] : null; }
    if (/\b(?:every|each) hour\b|\bhourly\b/.test(p)) return ['0 * * * *', 'every hour, on the hour', '']; if (/\btwice (?:a|per) day\b|\btwo times a day\b/.test(p)) return ['0 8,20 * * *', 'every day at 08:00 and 20:00', ''];
    if (/\blast day of (?:the|each|every) month\b|\bend of (?:the |each |every )?month\b/.test(p)) return [`${mi} ${h} 28-31 * *`, `on the days 28 to 31 at ${at}`, 'Plain cron does not know the last day of a month. Let the program check it: is tomorrow the first? Or run on the first day of the next month.'];
    if (mon >= 0 && (m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTHS[mon]}\\b|\\b${MONTHS[mon]}\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)`).exec(p))) { const d = +(m[1] || m[2]); if (d < 1 || d > 31) return null; const u = clock(p.replace(m[0], ' ')) || [8, 0]; return [`${u[1]} ${u[0]} ${d} ${mon + 1} *`, `every year on ${d} ${MONTHS[mon].replace(/^./, c => c.toUpperCase())} at ${two(u[0])}:${two(u[1])}`, '']; }
    if (/\bfirst (?:day )?of (?:the|each|every) month\b|\bfirst day of the month\b|\bmonthly\b|\bevery month\b|\bonce a month\b/.test(p) || (m = /\b(\d{1,2})(?:st|nd|rd|th)\b/.exec(p))) { const d = m ? +m[1] : 1; if (d < 1 || d > 31) return null; return [`${mi} ${h} ${d} ${mon < 0 ? '*' : mon + 1} *`, `on day ${d} of ${mon < 0 ? 'each month' : MONTHS[mon].replace(/^./, c => c.toUpperCase())} at ${at}`, d > 28 ? 'Shorter months have no such day; then the job does not run.' : '']; }
    if (/\b(?:quarterly|every quarter)\b/.test(p)) return [`${mi} ${h} 1 1,4,7,10 *`, `on the first day of each quarter at ${at}`, '']; if (/\b(?:yearly|every year|annually|once a year)\b/.test(p)) return [`${mi} ${h} 1 1 *`, `on 1 January at ${at}`, ''];
    if (/\bweekend\b/.test(p)) return [`${mi} ${h} * * 0,6`, `on Saturday and Sunday at ${at}`, '']; if (/\b(?:week ?days?|work(?:ing)? ?days?|business days?|monday (?:to|through|until|-) friday)\b/.test(p)) return [`${mi} ${h} * * 1-5`, `from Monday to Friday at ${at}`, 'Cron does not know public holidays.'];
    if (day.length) return [`${mi} ${h} * * ${day.map(d => d[1]).sort().join(',')}`, `every ${day.map(([d]) => d.replace(/^./, c => c.toUpperCase())).join(' and ')} at ${at}`, '']; if (/\bweekly\b|\bevery week\b|\bonce a week\b/.test(p)) return [`${mi} ${h} * * 1`, `every Monday at ${at}`, 'Another day? 0 is Sunday, 1 Monday, 6 Saturday.'];
    if (/\b(?:daily|every day|each day|every (?:night|morning|evening)|nightly|once a day|midnight|noon)\b/.test(p) || t) return [`${mi} ${h} * * *`, `every day at ${at}`, '']; return null;
  };
  // "at 8 and 20", "at 9 am and 5 pm": two or more hours in one line, when the minute is the same
  const TIMES = /\bat ((?:\d{1,2}(?::\d\d)?(?: ?(?:am|pm|o'?clock))?(?:, ?(?:and )?| and (?:at )?)){1,5}\d{1,2}(?::\d\d)?(?: ?(?:am|pm|o'?clock))?)(?![\w:])/; const onlyOne = F.cronFor;
  F.cronFor = raw => {
    const p = String(raw).toLowerCase(), m = TIMES.exec(p), l = m && m[1].split(/, ?(?:and )?| and (?:at )?/).map((x, i, a) => clock(`at ${/[ap]m/.test(x) || !/[ap]m/.test(a[a.length - 1]) ? x : `${x} ${/([ap]m)/.exec(a[a.length - 1])[1]}`}`)); if (!l || l.some(x => !x || x[1] !== l[0][1])) return onlyOne(raw);
    const hours = [...new Set(l.map(x => x[0]))].sort((a, b) => a - b), c = onlyOne(p.replace(m[0], `at ${l[0][0]}:${two(l[0][1])}`)), f = c && c[0].split(' '); if (!f || f[1] !== String(l[0][0])) return onlyOne(raw); const at = hours.map(h => `${two(h)}:${two(l[0][1])}`);
    return [[f[0], hours.join(','), ...f.slice(2)].join(' '), c[1].replace(/\bat \d\d:\d\d/, `at ${at.slice(0, -1).join(', ')} and ${at[at.length - 1]}`), c[2]];
  };
  const cronTask = p => {
    if (!/\bcron\w*\b/i.test(p)) return ''; const c = F.cronFor(p.replace(/\bcron\w*(?:\s+(?:expressions?|jobs?|tabs?|schedules?|strings?))?\b/gi, ' ')); if (!c) return ''; const f = c[0].split(' ');
    return `${c[1].replace(/^./, x => x.toUpperCase())}:\n\n${block('text', c[0])}\n\n| Minute | Hour | Day | Month | Weekday |\n|---|---|---|---|---|\n| ${f.map(x => `\`${x}\``).join(' | ')} |\n\n${c[2] ? `${c[2]}\n\n` : ''}Look at the time zone: servers mostly count in UTC, and 08:00 in India is \`30 2\` there. SAP AI Core takes such an expression in the schedule of a configuration.`;
  };

  /* ---------- Excel: [words, formula, note] ---------- */
  const XL = [
    [/\b(?:sum|add|total)\w*\b.*\b(?:if|where|when|only|for each|per)\b|\bsumifs?\b/i, '=SUMIFS(C2:C100, B2:B100, "open")', 'C holds the amounts, B the words. More conditions follow in pairs: `=SUMIFS(C2:C100, B2:B100, "open", A2:A100, ">=" & DATE(2026,1,1))`.'],
    [/\bcount\w*\b.*\b(?:if|where|when|only|how often|with)\b|\bcountifs?\b|\bhow (?:often|many)\b/i, '=COUNTIFS(B2:B100, "open")', 'Cells that are not empty: `=COUNTA(B2:B100)`. Different values: `=ROWS(UNIQUE(B2:B100))`.'],
    [/\blook\w* ?(?:up|for)\b|\b[vx]lookup\b|\bfind\b.*\b(?:price|name|value|other (?:sheet|table))\b|\banother sheet\b/i, '=XLOOKUP(A2, Prices!A:A, Prices!B:B, "not found")', 'It takes the value in A2, searches it in column A of the sheet Prices and returns the price beside it. In old versions of Excel: `=VLOOKUP(A2, Prices!A:B, 2, FALSE)`.'],
    [/\b(?:tax(?:es)?|vat|gst|gross|net price)\b/i, p => { const r = +(/(\d+(?:\.\d+)?)\s*(?:%|percent)/i.exec(p) || [0, 19])[1]; const f = +(1 + r / 100).toFixed(4); return [`=ROUND(A2*${f}, 2)`, `A holds the price without tax; the formula adds ${r} percent and rounds to two decimal places. The way back: \`=ROUND(A2/${f}, 2)\`. Only the tax: \`=ROUND(A2*${+(r / 100).toFixed(4)}, 2)\`. If the rate can change, write it into a cell of its own, for example \`$E$1\`, and use that cell.`]; }],
    [/\bdiscount\w*\b/i, p => { const r = +(/(\d+(?:\.\d+)?)\s*(?:%|percent)/i.exec(p) || [0, 10])[1]; return [`=ROUND(A2*(1-${r}%), 2)`, `A holds the price; the formula takes off ${r} percent. With a condition: \`=IF(A2 >= 1000, A2*(1-${r}%), A2)\`.`]; }],
    [/\bage\b|\bbirth ?(?:date|day)s?\b|\bhow old\b/i, '=DATEDIF(A2, TODAY(), "Y")', 'A holds the date of birth. `"Y"` counts the full years, `"M"` the full months.'],
    [/\b(?:add|plus|later|after|deadline|due)\b.*\b(?:days?|weeks?|months?)\b.*\b(?:date|to|after|from)\b|\bdate\b.*\b(?:plus|add|later)\b/i, '=A2+30\n=EDATE(A2, 3)\n=WORKDAY(A2, 10)', '30 days later, the same day three months later, and 10 working days later.'],
    [/\bweighted\b/i, '=SUMPRODUCT(B2:B10, C2:C10)/SUM(C2:C10)', 'B holds the values, C the weights.'], [/\bmedian\b/i, '=MEDIAN(C2:C100)', 'Half of the values are smaller, half are larger. A few very large values do not move it, unlike the average.'],
    [/\b(?:loan|credit|instal?lments?|monthly (?:rate|payment)|mortgage)\b/i, '=PMT(5%/12, 60, -20000)', 'The monthly rate for 20,000 at 5 percent a year over 60 months.'], [/\brank\w*\b/i, '=RANK(C2, C$2:C$100)', 'The largest value gets place 1. With `, 1` at the end the smallest does.'],
    [/\brandom\b/i, '=RANDBETWEEN(1, 100)', 'A new number appears at every calculation. Copy the cells and paste only the values to keep them.'],
    [/\b(?:spaces?|trim)\b/i, '=TRIM(A2)', 'It removes spaces at both ends and double spaces inside. All spaces: `=SUBSTITUTE(A2, " ", "")`.'], [/\b(?:upper ?case|capitals?|lower ?case|capital letters?)\b/i, '=UPPER(A2)\n=LOWER(A2)\n=PROPER(A2)', 'All letters large, all small, and each word with a capital letter.'],
    [/\b(?:first|last)\s+(?:\d+|two|three|four|five|few)\s+(?:characters?|letters?|digits?|signs?)\b|\b(?:part|piece) of (?:a |the )?text\b/i, '=LEFT(A2, 3)\n=RIGHT(A2, 3)\n=MID(A2, 4, 2)', 'The first three characters, the last three, and two characters from the fourth on.'],
    [/\btext\b.*\b(?:to|into|as)\s+(?:an?\s+)?numbers?\b/i, '=VALUE(A2)', 'If the numbers use a comma for the decimals: `=NUMBERVALUE(A2, ",", ".")`.'], [/\b(?:exchange rate|currenc(?:y|ies)|convert\w*\b.*\b(?:euros?|dollars?|rupees?|usd|inr|eur))\b/i, '=ROUND(A2*$E$1, 2)', 'A holds the amount, the cell E1 the exchange rate. The `$` keeps this cell when you copy the formula.'],
    [/\bpercent\w*\b|\bgrowth\b|\bchange\b.*\b(?:between|from)\b/i, '=(B2-A2)/A2', 'A is the old value, B the new one. Format the cell as a percentage. A share of the whole: `=B2/SUM(B$2:B$100)`.'],
    [/\bwork(?:ing)? ?days?\b|\bbusiness days?\b/i, '=NETWORKDAYS(A2, B2)', 'It counts Monday to Friday, both ends included. A third value can name a range with holidays.'],
    [/\b(?:days?|difference)\b.*\b(?:between|dates?)\b|\bdates?\b.*\b(?:difference|days?)\b/i, '=B2-A2', 'Dates are numbers in Excel, so you can simply subtract them. If the result looks like a date, format the cell as a number. Full years: `=DATEDIF(A2, B2, "Y")`.'],
    [/\b(?:split|first name|last name|surname|separate)\b/i, '=TEXTBEFORE(A2, " ")\n=TEXTAFTER(A2, " ", -1)', 'The first formula gives the part before the first space, the second one the part behind the last. All parts at once: `=TEXTSPLIT(A2, " ")`.'],
    [/\b(?:combine|join|merge|concat\w*|put together)\b/i, '=A2 & " " & B2\n=TEXTJOIN(", ", TRUE, A2:D2)', '`TRUE` leaves out empty cells.'],
    [/\b(?:duplicates?|twice|double)\b/i, '=COUNTIF(A$2:A$100, A2) > 1', 'It is TRUE for each value that appears more than once. A list without duplicates: `=UNIQUE(A2:A100)`.'],
    [/\baverage\b.*\b(?:if|where|only|per)\b|\baverageifs?\b/i, '=AVERAGEIFS(C2:C100, B2:B100, "Berlin")', ''], [/\baverage\b|\bmean\b/i, '=AVERAGE(C2:C100)', 'Empty cells do not count, zeros do.'],
    [/\b(?:highest|largest|biggest|maximum|max|lowest|smallest|minimum|min|top)\b/i, '=MAX(C2:C100)\n=LARGE(C2:C100, 2)\n=TAKE(SORT(A2:C100, 3, -1), 5)', 'The largest value, the second largest, and the five rows with the largest values in the third column.'],
    [/\bfilter\w*\b/i, '=FILTER(A2:C100, B2:B100 = "open", "nothing")', 'The result fills as many cells as it needs, so keep the cells below empty.'],
    [/\b(?:error|#n\/?a|#div\/?0|divide by zero)\b/i, '=IFERROR(A2/B2, 0)', 'It shows 0 instead of an error. Use it only where the error is expected, otherwise it hides real mistakes.'],
    [/\bround\w*\b/i, '=ROUND(A2, 2)\n=ROUNDUP(A2, 0)\n=MROUND(A2, 0.05)', 'Two decimal places, up to the next whole number, and to steps of 5 cents.'],
    [/\b(?:month|year|quarter|week ?day|calendar week)\b/i, '=TEXT(A2, "mmmm yyyy")\n=YEAR(A2)\n=ROUNDUP(MONTH(A2)/3, 0)\n=ISOWEEKNUM(A2)', 'Month as a word, year, quarter and calendar week of the date in A2.'],
    [/\b(?:today|current date|now)\b/i, '=TODAY()\n=NOW()', 'Both change every time the sheet is calculated. For a fixed date press Ctrl and the semicolon.'],
    [/\bif\b|\bcondition\w*\b|\bdepending on\b/i, '=IF(C2 > 1000, "needs approval", "ok")\n=IFS(C2 > 1000, "high", C2 > 100, "middle", TRUE, "low")', '`IFS` checks one condition after the other and takes the first that is true.'],
    [/\b(?:sum|add|total)\w*\b/i, '=SUM(C2:C100)', 'Only the visible rows of a filtered table: `=SUBTOTAL(109, C2:C100)`.'],
  ];
  const xlTask = p => { if (!/\b(?:excel|spread ?sheet|google sheets?)\b/i.test(p) || !/\bformulas?\b|\bfunctions?\b|\bhow (?:do|can|to)\b|\bexample\b|\bin excel\b/i.test(p)) return ''; const hit = XL.find(([re]) => re.test(p.replace(/\bexcel\b|\bformulas?\b/gi, ' '))); const e = hit && typeof hit[1] === 'function' ? [hit[0], ...hit[1](p)] : hit; return e ? `${/\n/.test(e[1]) ? 'The formulas' : 'The formula'}:\n\n${block('text', e[1])}${e[2] ? `\n\n${e[2]}` : ''}\n\nWith a German Excel the parts are separated by semicolons, and the functions have German names.` : ''; };

  /* ---------- which prompts ask for such a file ---------- */
  const NOTFOR = /\b(?:what(?:'s| (?:is|are|does|do|can|should))|why|when|where|who|which|explain|describe|differences?|differ|vs|versus|compare[ds]?|meaning|means?|purpose|benefits?|advantages?|disadvantages?|limits?|delete|remove|rename|errors?|fail\w*|wrong|broken|problems?|missing|review|improve|translate|summari[sz]e|poem|story|joke|quiz|interview|learn|should i|can i|do i need|is there|are there|how much|cost)\b/i;
  const WHATIS = /\bwhat(?:'s| is) (?:the |an? )?(?:[\w-]+ )?(?:regex\w*|regular expression|cron\w*(?: expression)?|(?:excel )?formula|curl (?:command|call)|syntax)\b|\bwhat (?:does|would|should|do) .{2,60}\blooks? like\b|\bhow (?:does|do|would|should) .{2,60}\blooks? like\b|\b(?:which|what) (?:excel )?(?:formula|cron\w*|regex)\b/i;
  const VERB = /^\s*(?:(?:please|ok|okay|hi|hello|now)[,\s]+|(?:can|could|would|will) you\s+(?:please\s+)?|i\s+(?:need|want|would like|'d like)\s+(?:to\s+(?:see|have|write|create|make|build|get)\s+)?|i'm looking for\s+|do you have\s+|how (?:do|can|would|should|to)\s*(?:i|we|you)?\s*)*(?:write|create|generate|build|make|draft|give|show|draw|design|define|provide|prepare|set|call|read|select|loop|use|send|get|check|validate|match|find|sum|count|look|calculate|add|split|combine|filter|list|schedule|run|round|an?\b|the\b|some\b|simple|small|short|minimal|basic|sample|example|template|complete|full)\b/i;
  F.fileTask = raw => {
    const p = String(raw || '').trim(); if (!p || p.length > 260 || /\n/.test(p) || /```/.test(p)) return ''; const what = WHATIS.test(p); if (!what && NOTFOR.test(p.replace(/\bwhere (?=\w+ (?:is|are)\b)|\bwhen (?=\w+ (?:is|are)\b)|\bis missing\b/gi, ' ').replace(/"[^"]*"/g, ' '))) return '';
    const words = p.split(/\s+/).length; if (!what && !VERB.test(p) && words > 12) return '';
    const own = rexTask(p) || cronTask(p) || xlTask(p); if (own) return own; if (/^\s*how (?:does|do|is|are|much|many|long|often)\b(?!\s+(?:i|we|you)\b)/i.test(p) && !what) return '';
    const e = FILES.find(([re]) => re.test(p)); if (!e) return ''; const note = /^mermaid$/.test(e[2]) ? DRAW : e[4]; return `${e[1]}:\n\n${block(e[2], e[3])}${note ? `\n\n${note}` : ''}`;
  };
  F.FILES = FILES;
  // "Show me a destination in JSON" is a file too, not any sample of JSON
  const js0 = F.jsonTask; F.jsonTask = raw => { const m = /^\s*(?:give me |show me )?(?:an? )?(?:example|sample)s? (?:of|for) (?:an? )?(json[- ]schema (?:for|of) .{2,60})$/i.exec(raw); return /\b(?:destinations?|package\.json|xs-(?:app|security)|manifest\.json|mcp)\b/i.test(raw) && F.fileTask(raw) ? '' : js0(m ? `Write a ${m[1]}` : raw); };
  const base = F.codeTask; F.codeTask = raw => F.fileTask(raw) || base(raw);
})();
