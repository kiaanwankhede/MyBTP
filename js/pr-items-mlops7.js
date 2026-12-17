/* Practice phase 7b: SAP AI Core ML Ops with your own code (area 'mlops'): ai-core-code, ai-core-tensorflow-byod,
   ai-core-metaflow-setup, ai-core-vs-code-toolkit, ai-core-template-wizard. Code is written and built in Business
   Application Studio (BAS stands in for VS Code and a local Docker Desktop); checks read events from ollama.js (docker),
   mlops-p7.js (ai-app, docker-secret, tf-predict, movie-rec, venv, which, aic-tk, ai-gen, bas-ext, bas-gen), bas-nb.js
   (py-pip, metaflow-run) and aic-api.js (aicore-api with via python-sdk | vscode-toolkit | api). */
'use strict';
(function () {
  if (!window.PR) return;
  const L = PR.L; const m = PR.m;
  const A = () => (typeof S !== 'undefined' && S && S.ai) || {};
  const code = t => `<span class="mono">${esc(t)}</span>`;
  const pre = t => `<pre class="pr-pre">${esc(t)}</pre>`;
  const DL = (dir, f) => `<a href="practice/${dir}/${f}" download="${f}">${f}</a>`;
  const BASH = '#/bas/manager'; const LPH = p => `#/launchpad/${p}`;
  const spaces = () => ((typeof S !== 'undefined' && S.build && S.build.devSpaces) || []);
  const file = (re, f) => spaces().some(sp => Object.entries(sp.fs || {}).some(([p, c]) => re.test(p) && (!f || f(String(c)))));
  const cfgBy = f => (A().configs || []).filter(c => { try { return f(c); } catch (e) { return false; } });
  const cfgOf = id => (A().configs || []).find(c => c.id === id) || {};
  const exeBy = (f, st) => (A().executions || []).filter(e => (!st || e.status === st) && f(cfgOf(e.config), e));
  const depBy = (f, st) => (A().deployments || []).filter(d => (!st || d.status === st) && f(cfgOf(d.config), d));
  const api = (x, m0, re, via) => x.did('aicore-api', e => e.m === m0 && re.test(e.p) && e.st >= 200 && e.st < 300 && (!via || e.via === via));
  const docker = (x, op, re) => x.did('docker', e => e.op === op && (!re || re.test(e.ref || '')));
  const dsecOk = name => (A().dockerSecrets || []).some(s => s.name === name && (s.auths || []).some(a => a.user && /docker\.(io|com)/.test(a.reg)));
  const appSynced = (name, path) => (A().apps || []).some(ap => (!name || ap.name === name) && (!path || String(ap.path).toLowerCase() === path.toLowerCase()) && ap.sync && ap.sync.status === 'Synced');
  const os = (bucket, prefix) => (window.AIC && AIC.os ? AIC.os.list(bucket, prefix) : []).map(o => o.key.split('/').pop());
  const DOCKER_USER = `your Docker Hub user (in MyBTP any name works, for example ${m('learner01')}; the image name must start with the user you log in with)`;
  const S_DEV = (dir) => ({ t: 'Open your dev space', d: `<a href="${BASH}">Business Application Studio</a> › start and open ${m('MyDevSpace')} (create it with kind ${m('Full Stack Cloud Application')} if it is not there). Terminal › New Terminal, then ${code('mkdir -p ' + dir + ' && cd ' + dir)}.`, go: BASH, ok: x => x.visited(/^#\/bas\/(?!manager)/) });

  /* ===================== Build a House Price Predictor with SAP AI Core ===================== */
  const HP = 'hello-aicore-code';
  PR.tut('ai-core-code', {
    about: 'Put your own Python code into a Docker image, let SAP AI Core pull it with a Docker registry secret, and run it as a workflow: the house price predictor prints its test score in the execution logs.',
    learn: ['Why SAP AI Core runs Docker images and not plain code', 'docker build, login and push', 'Docker registry secrets and imagePullSecrets', 'How a workflow YAML becomes a scenario and an executable', 'Reading execution logs'],
    use: [['Folder', `${code('~/projects/' + HP)} in ${m('MyDevSpace')}`], ['Docker image', `${code('docker.io/<your Docker user>/house-price:01')}; ${DOCKER_USER}`], ['Docker registry secret', `${m('credstutorialrepo')}, URL ${code('https://index.docker.io')}`],
      ['Workflow', `${code('code-pipeline.yaml')} in the folder ${m('LearningScenarios')} of ${m(L.gitRepo)} (already synced by ${m(L.gitApp)}); scenario ${m('learning-code')} "Code (Tutorial)", executable ${m('code-pipeline')}`], ['Configuration', m('code-workflow-1')], ['Schedule', m('Demo-Schedule')],
      ['Files', `${DL('ai-core-code', 'main.py')}, ${DL('ai-core-code', 'requirements.txt')}, ${DL('ai-core-code', 'Dockerfile')}, ${DL('ai-core-code', 'code-pipeline.yaml')}`]],
    steps: [
      S_DEV('~/projects/' + HP),
      { t: 'Write the AI code', d: `Create ${code('main.py')} (California housing data, DecisionTreeRegressor, ${code('print(f"Test Data Score {test_r2_score}")')}) and ${code('requirements.txt')} in ${code(HP)}. Copy them from the files above (Explorer › right-click the folder › Upload...).`, go: BASH,
        ok: x => file(new RegExp(`/${HP}/main\\.py$`), c => /Test Data Score/.test(c)) && file(new RegExp(`/${HP}/requirements\\.txt$`)) },
      { t: 'Write the Dockerfile', d: `${code('Dockerfile')} (no extension): ${code('FROM python:3.11')}, ${code('COPY main.py')} and ${code('requirements.txt')} to ${code('/app/src/')}, ${code('pip3 install -r')}, then ${code('chgrp -R 65534 /app && chmod -R 777 /app')}. The command to run is not in the Dockerfile: it goes into the workflow.`, go: BASH,
        ok: x => file(new RegExp(`/${HP}/Dockerfile$`), c => /^\s*FROM\s+python/im.test(c) && /main\.py/.test(c)) },
      { t: 'Build the image', d: `${code('docker build --platform linux/amd64 -t docker.io/<your Docker user>/house-price:01 .')} (or ${code('docker buildx build --load --platform=linux/amd64 -t ... .')}). Do not forget the dot.`, go: BASH, ok: x => docker(x, 'build', /\/house-price:01$/) },
      { t: 'Log in and push', d: `${code('docker login docker.io')}: Username = your Docker user, Password = your Docker access token (Docker Hub › Account Settings › Security › New Access Token). Then ${code('docker push docker.io/<your Docker user>/house-price:01')}.`, go: BASH, ok: x => docker(x, 'push', /\/house-price:01$/) },
      { t: 'Store the Docker credentials in SAP AI Core', d: `AI Launchpad › SAP AI Core Administration › <b>Docker Registry Secrets › Add</b>: name ${m('credstutorialrepo')}, secret ${code('{".dockerconfigjson": "{\\"auths\\":{\\"https://index.docker.io\\":{\\"username\\":\\"<user>\\",\\"password\\":\\"<token>\\"}}}"}')}. (Or POST ${code('/v2/admin/dockerRegistrySecrets')}, or ${code('ai_core_client.docker_registry_secrets.create(...)')}.) SAP AI Core does not check the credentials: a wrong user only shows up when the image is pulled.`, go: LPH('docker'),
        ok: () => dsecOk('credstutorialrepo') },
      { t: 'Reference the image in a workflow', d: `Add ${code('LearningScenarios/code-pipeline.yaml')} (file above) to your repository ${m(L.gitRepo)}: ${code('metadata.name: code-pipeline')}, scenario ${code('learning-code')}, ${code('imagePullSecrets: credstutorialrepo')}, ${code('image: docker.io/<your Docker user>/house-price:01')} (replace the placeholder with your user) and args ${code('python /app/src/main.py')}. In Business Application Studio put it next to hello_pipeline.yaml in ${code('~/projects/' + L.gitRepo + '/LearningScenarios')}, then ${code('git add .')}, ${code('git commit -m "Add code pipeline"')}, ${code('git push')}. In <b>Applications</b> open ${m(L.gitApp)} and choose <b>Sync</b> (or wait up to 3 minutes): the resource ${code('code-pipeline')} is Synced, and ML Operations › Scenarios shows <b>Code (Tutorial)</b>. In the API: GET ${code('/v2/admin/applications/' + L.gitApp + '/status')} and GET ${code('/v2/lm/scenarios/learning-code/executables')}.`,
        note: `If you skipped the Hello World tutorial, the practice application learning-scenarios-app already syncs a code-pipeline.yaml from MyBTP's practice repository; open it and check the resource instead.`, go: LPH('apps'),
        ok: x => (A().apps || []).some(ap => ap.sync && ap.sync.status !== 'Unknown' && (ap.sync.resources || []).some(r => r.id === 'code-pipeline' && r.status === 'Synced') && (x.visited(new RegExp('^#/launchpad/apps/' + encodeURIComponent(ap.name))) || api(x, 'GET', /\/admin\/applications\/[^/]+\/status$/))) },
      { t: 'Create the configuration code-workflow-1', d: `Workspaces: resource group ${m(L.rg)}. ML Operations › Configurations › Create: name ${m('code-workflow-1')}, scenario <b>Code (Tutorial)</b>, version ${m('1.0')}, executable <b>House Price (Sklearn Example)</b> › Next › Create.`, go: LPH('configs'),
        ok: () => cfgBy(c => c.name === 'code-workflow-1' && c.executable === 'code-pipeline').length > 0 },
      { t: 'Run it and read the logs', d: 'Create Execution. Refresh: UNKNOWN › PENDING › RUNNING › COMPLETED. The <b>Logs</b> tab shows "Test Data Score 0.6…". DEAD with ImagePullBackOff or ErrImagePull means: image not pushed, name or user wrong, or the secret credstutorialrepo has other credentials. Fix it and run a new execution.', go: LPH('executions'),
        ok: () => exeBy(c => c.executable === 'code-pipeline', 'COMPLETED').some(e => e._live) },
      { t: 'Schedule the execution (optional)', d: `ML Operations › Schedules › Add: scenario <b>Code (Tutorial)</b>, the executable, the configuration ${m('code-workflow-1')}, name ${m('Demo-Schedule')}, once or recurring (cron, start and end), Review › Create.`, go: LPH('schedules'), optional: true,
        ok: () => (A().schedules || []).some(s => s.name === 'Demo-Schedule') },
    ] });

  /* ===================== Use Pre-Trained Tensorflow Models with a GPU ===================== */
  const TFD = '~/projects/tf-byod';
  const TFF = ['Dockerfile', 'requirements.txt', 'serve.py', 'tf_template.py'];
  const MODEL = ['model.h5', 'max_pad_len.txt', 'label_encoded_classes.npy', 'tokens.json'];
  const tfArt = () => [...(A().artifacts || []), ...((A().op || {}).artifacts || [])].find(a => a.name === 'tf-txt-clf-model' && a.rg === 'tf-demo' && a.url === 'ai://my-s3-secret1/model');
  PR.tut('ai-core-tensorflow-byod', {
    about: 'Bring a pre-trained TensorFlow model: upload the model files to your object store, register them as an artifact, serve them with your own GPU Docker image (resource plan infer.s) and classify movie reviews.',
    learn: ['Object store secrets with a path prefix', 'Registering existing model files as an artifact', 'Serving templates with input artifacts and STORAGE_URI', 'GPU resource plans and checking the GPU from the logs', 'Calling your own route on a deployment'],
    use: [['Resource group', m('tf-demo')], ['Object store', `bucket ${m(L.bucket || 'genai-practice-bucket')} (practice AWS key ${m(L.awsKey || '')}), model files in ${code('s3://' + (L.bucket || 'genai-practice-bucket') + '/movie-clf/model/')}`], ['Object store secret', `${m('my-s3-secret1')} in ${m('tf-demo')}, path_prefix ${m('movie-clf')}`],
      ['Workflow', `${code('serving_executable.yaml')} in the folder ${m('tutorial-tf-text-clf')} of ${m(L.gitRepo)}; scenario ${m('tf-text-clf')}, executable ${m('tf-text-clf-serve')}`], ['Application', `${m('tf-clf-app')} (path ${m('tutorial-tf-text-clf')})`],
      ['Artifact', `${m('tf-txt-clf-model')}, kind model, URL ${m('ai://my-s3-secret1/model')}`], ['Docker image', `${code('docker.io/<your Docker user>/movie-review-clf-serve:0.0.1')} with the secret ${m('docker-registry-secret')} (update it with your Docker user)`], ['Configuration', m('TF-clf-serve-conf')],
      ['Notebook', `${code(TFD + '/tf-byod.ipynb')} (Python kernel; ${code('from ai_core_sdk.ai_core_v2_client import AICoreV2Client')} with the key ${m(L.aicoreKey)})`],
      ['Files', `model: ${MODEL.map(f => DL('ai-core-tf', f)).join(', ')}; code: ${TFF.map(f => DL('ai-core-tf', f)).join(', ')}; ${DL('ai-core-tf', 'serving_executable.yaml')}`]],
    steps: [
      { t: 'Create the resource group tf-demo', d: `Create the notebook ${code(TFD + '/tf-byod.ipynb')} (Python kernel), run ${code('!pip install ai-core-sdk')}, create ${code('ai_core_client')} from the key, then ${code('ai_core_client.resource_groups.create("tf-demo")')}, then list them with ${code('resource_groups.query()')}. (AI Launchpad › Resource Groups works too.)`, go: BASH, ok: () => (A().rgs || []).some(r => r.id === 'tf-demo') },
      { t: 'Upload the model files', d: `Upload the four model files into ${code(TFD + '/model')} and copy them to the bucket: ${code('aws s3 cp model s3://' + (L.bucket || 'genai-practice-bucket') + '/movie-clf/model/ --recursive')} (the practice AWS key is in ${code('~/.aws/credentials')}; see the evaluation exercises).`, go: BASH,
        ok: () => MODEL.every(f => os(L.bucket || 'genai-practice-bucket', 'movie-clf/model').includes(f)) },
      { t: 'Connect the object store', d: `${code('ai_core_client.object_store_secrets.create(resource_group="tf-demo", type="S3", name="my-s3-secret1", path_prefix="movie-clf", endpoint="s3.eu-central-1.amazonaws.com", bucket="' + (L.bucket || 'genai-practice-bucket') + '", region="eu-central-1", data={"AWS_ACCESS_KEY_ID": ..., "AWS_SECRET_ACCESS_KEY": ...})')}. The path prefix points to the parent folder of ${code('model')}.`, go: BASH,
        ok: () => (A().osSecrets || []).some(s => s.name === 'my-s3-secret1' && s.rg === 'tf-demo' && s.path === 'movie-clf') },
      { t: 'Sync the serving workflow', d: `Put ${code('serving_executable.yaml')} into the folder ${m('tutorial-tf-text-clf')} of ${m(L.gitRepo)} (set your Docker image and the secret name). Then ${code('ai_core_client.applications.create(application_name="tf-clf-app", repository_url="https://github.com/<user>/' + L.gitRepo + '", path="tutorial-tf-text-clf", revision="HEAD")')} and ${code('applications.get_status(application_name="tf-clf-app")')} until Synced.`, go: BASH,
        ok: () => appSynced(null, 'tutorial-tf-text-clf') },
      { t: 'Register the model as an artifact', d: `${code('ai_core_client.artifact.create(resource_group="tf-demo", name="tf-txt-clf-model", kind=Artifact.Kind.MODEL, url="ai://my-s3-secret1/model", scenario_id="tf-text-clf", description="Review Classification Model")')} (${code('from ai_api_client_sdk.models.artifact import Artifact')}). Note the returned id.`, go: BASH, ok: () => !!tfArt() },
      { t: 'Build and push the GPU serving image', d: `In ${code(TFD + '/infer')} put ${TFF.map(code).join(', ')}. The Dockerfile starts ${code('FROM tensorflow/tensorflow:2.10.0-gpu-jupyter')} (a -gpu image is what lets TensorFlow see the GPU). ${code('docker build -t docker.io/<user>/movie-review-clf-serve:0.0.1 .')}, ${code('docker login')}, ${code('docker push ...')}.`, go: BASH,
        ok: x => docker(x, 'push', /\/movie-review-clf-serve:0\.0\.1$/) },
      { t: 'Give SAP AI Core your Docker credentials', d: `The template pulls with ${m('docker-registry-secret')}. Set it to your Docker Hub user and token: SAP AI Core Administration › Docker Registry Secrets › Edit (or PATCH ${code('/v2/admin/dockerRegistrySecrets/docker-registry-secret')}).`, go: LPH('docker'), ok: () => dsecOk('docker-registry-secret') },
      { t: 'Create the configuration TF-clf-serve-conf', d: `${code('ai_core_client.configuration.create(name="TF-clf-serve-conf", resource_group="tf-demo", scenario_id="tf-text-clf", executable_id="tf-text-clf-serve", input_artifact_bindings=[InputArtifactBinding(key="modelArtifact", artifact_id=<id>)])')}.`, go: BASH,
        ok: () => cfgBy(c => c.name === 'TF-clf-serve-conf' && c.rg === 'tf-demo' && c.executable === 'tf-text-clf-serve' && tfArt() && (c.artifacts || {}).modelArtifact === tfArt().id).length > 0 },
      { t: 'Start the deployment', d: `${code('ai_core_client.deployment.create(resource_group="tf-demo", configuration_id=<id>)')}; then ${code('deployment.get(...)')} until RUNNING. DEAD: read ${code('status_details')}, often the pull secret or missing model files.`, go: BASH,
        ok: () => depBy(c => c.executable === 'tf-text-clf-serve', 'RUNNING').length > 0 },
      { t: 'Classify a review', d: `${code('ai_core_client.rest_client.post(resource_group="tf-demo", path="/inference/deployments/" + deployment_id + "/v1/predict", body={"text": "The story after the interval had predictable twist-turns."})')}. The answer is one class with its confidence, for example ${code('{"negative": 0.93}')}.`, go: BASH,
        ok: x => x.did('tf-predict') },
      { t: 'Check the GPU in the logs', d: `${code('ai_core_client.deployment.query_logs(resource_group="tf-demo", deployment_id=...)')} and print ${code('msg')}: "Num GPUs Available: 1". 0 means the image is not a -gpu image or the resource plan is not infer.s.`, go: BASH,
        ok: x => api(x, 'GET', /\/lm\/deployments\/[^/]+\/logs/) },
      { t: 'Stop the deployment', d: `${code('ai_core_client.deployment.modify(resource_group="tf-demo", deployment_id=..., target_status=TargetStatus.STOPPED)')} (${code('from ai_core_sdk.models import TargetStatus')}). GPU nodes cost more: stop them when you are done.`, go: BASH,
        ok: () => depBy(c => c.executable === 'tf-text-clf-serve').some(d => /STOP/.test(d.status)) },
    ] });

  /* ===================== Set Up the Metaflow Library for SAP AI Core ===================== */
  const MF = '~/projects/metaflow-tutorial';
  PR.tut('ai-core-metaflow-setup', {
    about: 'Prepare a Python environment for Metaflow pipelines on SAP AI Core: a virtual environment, the sap-ai-core-metaflow package, the S3 datastore configuration and AWS credentials, then run a HelloFlow locally.',
    learn: ['Python virtual environments (venv, activate, which python, deactivate)', 'Metaflow configuration in ~/.metaflowconfig/config.json', 'AWS credentials for the S3 datastore', 'FlowSpec, @step and self.next', 'python flow.py show and run'],
    use: [['Folder', `${code(MF)} in ${m('MyDevSpace')}`], ['Virtual environment', m('tutorial_metaflow')], ['Variables', `${code('USERNAME=tutorialuser')}, ${code('HOME=/root')}`], ['Bucket', `${m(L.bucket || 'genai-practice-bucket')} (practice AWS key)`], ['Flow', DL('ai-core-metaflow', 'hellometaflow.py')],
      ['Note', 'BAS (Linux) stands in for your laptop. The Docker sandbox of step 1 is for Windows users; the venv path works here.']],
    steps: [
      S_DEV(MF),
      { t: 'Create and activate the virtual environment', d: `${code('python -m venv tutorial_metaflow')}, then ${code('source tutorial_metaflow/bin/activate')}. The prompt starts with ${code('(tutorial_metaflow)')}.`, go: BASH, ok: x => x.did('venv', e => /tutorial_metaflow$/.test(e.dir || '')) },
      { t: 'Check which Python is used', d: `${code('which python')} prints a path inside ${code('tutorial_metaflow/bin')}.`, go: BASH, ok: x => x.did('which', e => e.python && /tutorial_metaflow/.test(e.venv || '')) },
      { t: 'Set the environment variables', d: `${code('export USERNAME=tutorialuser')} and ${code('export HOME=/root')} (where Metaflow looks for its settings).`, go: BASH,
        ok: x => x.did('env-export', e => e.name === 'USERNAME') && x.did('env-export', e => e.name === 'HOME') },
      { t: 'Install Metaflow for SAP AI Core', d: `${code('pip install sap-ai-core-metaflow')}.`, go: BASH, ok: x => x.did('py-pip', e => (e.pkgs || []).includes('sap-ai-core-metaflow') || (e.req || []).includes('sap-ai-core-metaflow')) },
      { t: 'Configure Metaflow', d: `${code('mkdir -p $HOME/.metaflowconfig')}, ${code('touch $HOME/.metaflowconfig/config.json')} and put in:${pre('{\n    "METAFLOW_DATASTORE_SYSROOT_S3": "s3://' + (L.bucket || 'genai-practice-bucket') + '/metaflow",\n    "METAFLOW_DATATOOLS_SYSROOT_S3": "s3://' + (L.bucket || 'genai-practice-bucket') + '/metaflow/data",\n    "METAFLOW_DEFAULT_DATASTORE": "s3"\n}')}`, go: BASH,
        ok: () => file(/\/\.metaflowconfig\/config\.json$/, c => /METAFLOW_DEFAULT_DATASTORE/.test(c) && !/<YOUR_S3_BUCKET_NAME>/.test(c)) },
      { t: 'Configure AWS', d: `${code('mkdir -p $HOME/.aws')}, ${code('touch $HOME/.aws/credentials')}:${pre('[default]\naws_access_key_id = <practice key>\naws_secret_access_key = <practice secret>')}No quotes around the values.`, go: BASH,
        ok: () => file(/\/\.aws\/credentials$/, c => /aws_access_key_id\s*=\s*\S+/.test(c) && /aws_secret_access_key\s*=\s*\S+/.test(c)) },
      { t: 'Write the HelloFlow', d: `Create ${code('hellometaflow.py')} (file above): a FlowSpec with the steps start › hello › end, each calling ${code('self.next(...)')}.`, go: BASH, ok: () => file(/\/hellometaflow\.py$/, c => /FlowSpec/.test(c) && /@step/.test(c)) },
      { t: 'Show and run the flow', d: `${code('python hellometaflow.py show')} lists the steps; ${code('python hellometaflow.py run')} runs them and prints "Metaflow says: Hi!". "Unable to locate credentials" means ~/.aws/credentials is missing under your HOME.`, go: BASH,
        ok: x => x.did('metaflow-run', e => e.store === 's3' && e.steps >= 3) },
      { t: 'Deactivate the environment', d: `${code('deactivate')}. Next time: ${code('source tutorial_metaflow/bin/activate')} again.`, go: BASH, ok: x => x.did('venv', e => e.off) },
    ] });

  /* ===================== Build a House Price Predictor with the VS Code Toolkit ===================== */
  const TK = 'SAP AI Core Toolkit';
  const tk = (x, op, f) => x.did('aic-tk', e => e.op === op && (!f || f(e)));
  const viaTk = (x, m0, re) => api(x, m0, re, 'vscode-toolkit');
  PR.tut('ai-core-vs-code-toolkit', {
    about: 'Do the whole house price flow without leaving the editor: the SAP AI Core Toolkit registers the repository, application and Docker credentials, then creates the dataset artifact, the training configuration, the execution and the deployment.',
    learn: ['Installing an extension from the marketplace', 'A toolkit connection from a service key', 'Admin operations vs. ML operations in the tree', 'Execution logs and deployment details in the Output view'],
    use: [['Editor', `${m('MyDevSpace')} in Business Application Studio (VS Code compatible) with the extension ${m(TK)}`], ['Connection', `${m('ai-core-practice')}, service key ${m(L.aicoreKey)} (AI-Dev or ${m(L.genai)})`], ['Docker image', `${code('docker.io/<your Docker user>/house-price:01')} (built in "Build a House Price Predictor")`],
      ['Git repository', `${m(L.gitRepo)}; application ${m(L.gitApp)} (path ${m('LearningScenarios')}, revision ${m('HEAD')})`], ['Docker credentials', `${m('docker<yourname>')}, for example ${m('dockerlearner01')}`],
      ['Object store', `secret ${m('default')} in ${m(L.rg)}, bucket ${m(L.bucket || 'genai-practice-bucket')}, path prefix ${m('example-dataset/house-price-toy')}; ${code('train.csv')} at ${code('example-dataset/house-price-toy/data/train.csv')}`],
      ['Artifact', `${m('house-price-data')}, dataset, ${m('ai://default/data')}`], ['Configurations', `training ${m('vscode-house-train')} (executable ${m('data-pipeline')}, DT_MAX_DEPTH ${m('3')}), serving ${m('vscode-house-serve')} (${m('server-pipeline')})`]],
    steps: [
      S_DEV('~/projects/hello-aicore-code'),
      { t: 'Install the SAP AI Core Toolkit', d: `Activity bar › <b>Extensions</b> › MARKETPLACE: search ${code('ai core')} › <b>${TK}</b> › Install. A new icon appears in the activity bar.`, go: BASH, ok: x => x.did('bas-ext', e => e.name === TK) || spaces().some(sp => (sp.ext || []).includes(TK)) },
      { t: 'Build and push the image', d: `As in "Build a House Price Predictor": ${code('docker buildx build --load --platform=linux/amd64 -t docker.io/<user>/house-price:01 .')}, ${code('docker login docker.io')}, ${code('docker push ...')}. Done already? Mark it done.`, go: BASH, optional: true, ok: x => docker(x, 'push', /\/house-price:01$/) },
      { t: 'Add the connection', d: `${TK} › <b>Add Connection</b> (+): name ${m('ai-core-practice')}, paste the service key JSON of ${m(L.aicoreKey)} (Cockpit › instance › service key › Copy JSON).`, go: BASH, ok: x => tk(x, 'connect') },
      { t: 'Register the Git repository', d: `Admin Operations › right-click <b>GitHub Repositories</b> › Register Git Repository: GitHub URL, name ${m(L.gitRepo)}, user, token. Already registered in the ML Ops exercises? Then it is listed: mark it done.`, go: BASH, optional: true, ok: x => viaTk(x, 'POST', /\/admin\/repositories$/) },
      { t: 'Register the application', d: `Admin Operations › right-click <b>Applications</b> › Register Application: name, GitHub URL, path ${m('LearningScenarios')}, revision ${m('HEAD')} (upper case). If ${m(L.gitApp)} already syncs that path, open its menu › Get Application Status instead.`, go: BASH,
        ok: x => viaTk(x, 'POST', /\/admin\/applications$/) || tk(x, 'app-status', e => e.sync === 'Synced') },
      { t: 'Create the Docker credentials', d: `Admin Operations › right-click <b>Docker Credentials</b> › Create Docker Credentials: URL ${code('https://index.docker.io')}, your Docker user and token, name ${m('docker<yourname>')}.`, go: BASH, ok: x => viaTk(x, 'POST', /\/admin\/dockerRegistrySecrets$/) },
      { t: 'Upload the training data', d: `Download ${DL('ai-core-code', 'train.csv')} (MyBTP's practice copy of the California housing rows), upload it to ${code('~/projects/hello-aicore-code')} and copy it: ${code('aws s3 cp train.csv s3://' + (L.bucket || 'genai-practice-bucket') + '/example-dataset/house-price-toy/data/train.csv')}.`, go: BASH,
        ok: () => os(L.bucket || 'genai-practice-bucket', 'example-dataset/house-price-toy/data').includes('train.csv') },
      { t: 'Register the object store credentials', d: `ML Operations › right-click <b>Object Store Creds</b> › Register Object Store Creds: name ${m('default')}, bucket, region ${m('eu-central-1')}, path prefix ${m('example-dataset/house-price-toy')}, access key and secret. A secret default already in ${m(L.rg)} (for example from "Ingest Live Data", path prefix .../model) makes the register fail with 409: delete it first (Launchpad › Object Store Secrets) or edit it to this path prefix, because the artifact URL ai://default/data must reach ${code('example-dataset/house-price-toy/data/train.csv')}.`, go: BASH,
        ok: () => (A().osSecrets || []).some(z => z.name === 'default' && (z.rg || 'default') === L.rg && z.bucket === (L.bucket || 'genai-practice-bucket') && String(z.path || '').replace(/\/+$/, '') === 'example-dataset/house-price-toy') },
      { t: 'Create the dataset artifact', d: `ML Operations › ML Scenarios › <b>House Price (Tutorial)</b> › right-click Artifacts › Create Artifact: name ${m('house-price-data')}, type ${m('dataset')}, URL ${m('ai://default/data')}.`, go: BASH, ok: x => viaTk(x, 'POST', /\/lm\/artifacts$/) },
      { t: 'Create the training configuration', d: `Same scenario › right-click <b>Training Configurations</b> › Create Training Configuration: name ${m('vscode-house-train')}, executable ${m('data-pipeline')}, DT_MAX_DEPTH ${m('3')}, input artifact housedataset = house-price-data.`, go: BASH,
        ok: x => viaTk(x, 'POST', /\/lm\/configurations$/) && cfgBy(c => c.executable === 'data-pipeline').length > 0 },
      { t: 'Run the training and read its logs', d: 'Expand the configuration › right-click <b>Executions</b> › Start Execution. Expand Executions, right-click the execution › <b>Check Execution Logs</b>: the Output view (SAP AI Core Toolkit) shows the log. Wait for COMPLETED.', go: BASH,
        ok: x => viaTk(x, 'POST', /\/lm\/executions$/) && tk(x, 'exec-logs') && exeBy(c => c.executable === 'data-pipeline', 'COMPLETED').length > 0 },
      { t: 'Deploy the model', d: `Right-click <b>Serving Configurations</b> › Create Serving Configuration: ${m('vscode-house-serve')}, executable ${m('server-pipeline')}, housepricemodel = the model of your execution. Then right-click Deployments › Start Deployment, and on the deployment › <b>View Deployment Details</b> for the deployment URL.`, go: BASH,
        ok: x => viaTk(x, 'POST', /\/lm\/deployments$/) && tk(x, 'dep-details', e => !!e.url) },
      { t: 'Predict a house price', d: `POST ${code('<deploymentUrl>/v2/predict')} with header ${code('AI-Resource-Group: default')} and body ${code('{"MedInc": 8.3252, "HouseAge": 41, "AveRooms": 6.984126984, "AveBedrms": 1.023809524, "Population": 322, "AveOccup": 2.555555556, "Latitude": 37.88, "Longitude": -122.23}')} (API Client, curl in the terminal, or the AI API console). RBAC: Access Denied means token, resource group header, URL or method.`, go: '#/api-client',
        ok: x => x.did('aicore-api', e => e.m === 'POST' && /\/inference\/deployments\/[^/]+\/v2\/predict$/.test(e.p) && e.st === 200) },
    ] });

  /* ===================== Deploy a Movie Recommendation System with the Template Generator ===================== */
  const MV = 'movie-rec';
  PR.tut('ai-core-template-wizard', {
    about: 'Let the @sap/ai-core generator write the SAP AI Core project for you (templates, Dockerfiles, a notebook), then deploy the Movie Recommendation sample by running the generated notebook.',
    learn: ['Yeoman generators in the Template Wizard', 'What the generator writes: training and serving templates, credentials files, an SDK notebook', 'Driving the whole lifecycle from one notebook'],
    use: [['Editor', `${m('MyDevSpace')} (Template Wizard = Application Wizard in VS Code)`], ['Generator', m('@sap/ai-core')], ['Project', `${m(MV)}, version ${m('1.0.0')}, scenario ID ${m('movie-rec-practice')}, resource plans ${m('starter')}`], ['Sample', m('Movie Recommendation')],
      ['Docker', `registry ${m('docker.io')}, ${DOCKER_USER}`], ['Credentials', `${code('template/pipelines/ai-core_creds.json')} = the key ${m(L.aicoreKey)}; ${code('S3_creds.json')} = practice AWS key, bucket ${m(L.bucket || 'genai-practice-bucket')}`],
      ['Application', `${m(MV + '-app')}, path ${m(MV + '/template/workflows')} in ${m(L.gitRepo)} (push the generated folder there)`], ['Resource group', m(L.rg)]],
    steps: [
      S_DEV('~/projects'),
      { t: 'Install the @sap/ai-core generator', d: 'Command Palette (F1) › <b>Open Template Wizard</b> › <b>Explore and Install Generators</b> › search "ai core" › <b>@sap/ai-core</b> › Install.', go: BASH, ok: x => x.did('bas-gen', e => e.name === '@sap/ai-core') || spaces().some(sp => (sp.gens || []).includes('@sap/ai-core')) },
      { t: 'Generate the Movie Recommendation project', d: `Open Template Wizard › <b>AI Core</b> › Start. Project type <b>AI core sample project</b>; project name ${m(MV)}, version ${m('1.0.0')}, scenario ID ${m('movie-rec-practice')}, training and serving plan ${m('starter')}; sample <b>Movie Recommendation</b>; Docker registry ${m('docker.io')} and your user › Finish.`, go: BASH,
        ok: x => x.did('ai-gen', e => e.name === MV && e.sample === 'movie') },
      { t: 'Fill in the credentials', d: `In ${code(MV + '/template/pipelines')} replace ${code('ai-core_creds.json')} with the service key JSON of ${m(L.aicoreKey)} and fill ${code('S3_creds.json')} (practice AWS key and secret, bucket, region ${m('eu-central-1')}).`, go: BASH,
        ok: () => file(new RegExp(`/${MV}/template/pipelines/ai-core_creds\\.json$`), c => !/<YOUR_/.test(c) && /clientsecret/.test(c)) && file(new RegExp(`/${MV}/template/pipelines/S3_creds\\.json$`), c => !/<YOUR_/.test(c)) },
      { t: 'Connect and add the object store secret', d: `Open ${code('AI-core-sdk-notebook.ipynb')}: set the variables (your GitHub URL), then run the cells that create the client and the object store secret ${m('default')}. (A 409 "already exists" from earlier exercises is fine.)`, go: BASH,
        ok: x => x.did('aicore-api', e => e.via === 'python-sdk' && e.m === 'POST' && /\/admin\/objectStoreSecrets$/.test(e.p)) },
      { t: 'Sync the generated templates', d: `Push ${code(MV + '/template/workflows')} to ${m(L.gitRepo)}, run the cell with ${code('applications.create')} (application ${m(MV + '-app')}), then the status cell until it prints Synced.`, go: BASH, ok: () => appSynced(MV + '-app') || appSynced(null, MV + '/template/workflows') },
      { t: 'Train the model', d: 'Run the training cells (configuration + execution), then the status cell until COMPLETED.', go: BASH, ok: () => exeBy(c => c.executable === MV + '-training', 'COMPLETED').length > 0 },
      { t: 'Deploy and recommend', d: `Run the serving cells (configuration with the movie-model artifact, deployment) until RUNNING, then the last cell: POST ${code('/v1/predict')} with ${code('{"user_id": 42, "top_n": 5}')} returns five movies.`, go: BASH,
        ok: x => x.did('movie-rec') },
    ] });
})();
