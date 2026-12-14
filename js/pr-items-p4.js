/* Practice items, phase 4: generative AI hub additions.
   Batch 1, image, audio and video input:
   - ai-core-gpt4o-consumption: GPT-4o reads SAP's five sample images (scene, objects, graph, math, handwriting),
     with curl in the BAS terminal, the MyBTP API Client (SAP shows Postman) or the generative AI hub SDK in a notebook;
   - ai-core-genaihub-multimodal-usage: SAP's Streamlit chatbot (git clone of SAP-samples/aicore-genai-samples) runs in
     BAS with a Gemini deployment and answers questions about a video, a voice recording and an image.
   Answers come from FakeLLM.MEDIA (fakellm-media.js), which knows these files by content. */
'use strict';
(function () {
  if (!window.PR || !PR.CK) return;
  const L = PR.L; const m = PR.m; const K = PR.CK; const { code, pre, LPH, APIC, goSpace, runningDeps, cfgOf, files, pkg, pyOk, S_KEY, S_SPACE, S_NB, S_PIP, S_CFG, DIRT } = K;
  Object.assign(L, { gpt4o: 'gpt-4o', gemini: 'gemini-2.5-flash', samplesRepo: 'https://github.com/SAP-samples/aicore-genai-samples.git' });
  const IMG = f => `https://raw.githubusercontent.com/SAP-samples/ai-core-samples/main/09_BusinessAIWeek/images/${f}`;
  const DL = (f, label) => `<a href="img/practice/${f}" download="${f}">${label || f}</a>`;
  const model = (d, re) => re.test((cfgOf(d).params || {}).modelName || '');
  const depOf = (re, rg = L.rg) => runningDeps(d => d.rg === rg && model(d, re))[0];
  const chat = (x, f) => x.did('fm-chat', e => f(e));
  const isG4 = e => /^gpt-4o(?!-mini)/.test(e.model || '');
  const media = (e, id) => (e.media || []).includes(id);
  const goModels = () => go(LPH('models'));
  const S_DEPLOY = (name, extra) => ({ t: `Deploy ${name}`, d: `In SAP AI Launchpad (connection ${m(L.conn)}, resource group ${m(L.rg)}) open <b>Generative AI Hub › Model Library</b>, search ${code(name)}, open the model and choose <b>Deploy</b>. Wait in <b>ML Operations › Deployments</b> until it is RUNNING, then copy its ID and its <b>Deployment URL</b>.${extra || ''}`,
    note: `This is SAP's step "Create a deployment for a generative AI model" (scenario ${code('foundation-models')}). If a ${name} deployment runs in ${L.rg} from an earlier exercise, use it.`, go: goModels, ok: () => !!depOf(new RegExp('^' + name.replace(/[.-]/g, '\\$&') + '$')) });

  /* ---------- the five images of SAP's tutorial ---------- */
  const TASKS = [
    { k: 'scene', t: 'Scene detection', f: 'sceneDetection.jpg', id: 'desk', text: 'describe the scene', py: 'Describe the image in one line.', re: /describ|scene|what.*(see|happen)/i, what: 'The answer describes an office cubicle with a blue water bottle, a power strip and headphones.' },
    { k: 'object', t: 'Object detection', f: 'objectDetection.jpg', id: 'desk', text: 'give me the bottle color and its count', py: 'give me the bottle color and its count.', re: /bottle|count|how many|object/i, what: 'One blue bottle. SAP uses the same photo for both steps.' },
    { k: 'graph', t: 'Graph analysis', f: 'graph.jpg', id: 'graph', text: 'what is this graph about', py: 'what is this graph about', re: /graph|chart|trend|about/i, what: 'A stock index from 2011 to 2024, with its dips and the overall rise.' },
    { k: 'math', t: 'Math', f: 'math.jpg', id: 'math', text: 'find x', py: 'find x', re: /\bx\b|solve|find/i, what: 'The steps of solving the equation and x = -1.' },
    { k: 'ocr', t: 'Image to text', f: 'handwrittenText.png', id: 'ocr', text: 'extract text', py: 'extract text', re: /text|read|ocr|extract|transcri/i, what: 'The handwritten lines as plain text.' },
  ];
  const curlCmd = (t) => `curl -L '<deployment_url>/chat/completions?api-version=2023-05-15' \\
--header 'AI-Resource-Group: ${L.rg}' \\
--header 'Content-Type: application/json' \\
--header 'Authorization: Bearer <token>' \\
--data '{
    "messages": [
      { "role": "user", "content": [
          { "type": "text", "text": "${t.text}" },
          { "type": "image_url", "image_url": { "url": "${IMG(t.f)}" } } ] }
    ],
    "max_tokens": 4096
}'`;
  const PY_HELPERS = `from gen_ai_hub.proxy.native.openai import chat
import requests
import base64

def encode_image_from_url(image_url):
    """Download and encode image to base64 format from URL."""
    response = requests.get(image_url)
    if response.status_code == 200:
        return base64.b64encode(response.content).decode("utf-8")
    else:
        raise Exception(f"Failed to download image. Status code: {response.status_code}")

def create_image_prompt(image_url, text_prompt):
    """Create a prompt message for the model with the image data."""
    image_base64 = encode_image_from_url(image_url)
    messages = [{"role": "user", "content": [
        {"type": "text", "text": text_prompt},
        {"type": "image_url", "image_url": {"url": image_url}}]}]
    return messages

def get_response_from_model(model_name, messages):
    """Send messages to the model and return the response."""
    kwargs = dict(model_name=model_name, messages=messages)
    response = chat.completions.create(**kwargs)
    return response.to_dict()["choices"][0]["message"]["content"]`;
  const taskStep = (t, via, how) => ({ t: t.t, d: how(t), note: `Expected: ${t.what}`, go: via === 'api-client' ? APIC : goSpace,
    ok: x => chat(x, e => isG4(e) && media(e, t.id) && t.re.test(e.q || '') && (via === 'python' ? /python/.test(e.via || '') : e.via === via)) });

  const curlSteps = [
    S_KEY, S_DEPLOY(L.gpt4o),
    S_SPACE,
    { t: 'Get a token in the terminal', d: `Open <b>Terminal › New Terminal</b> and ask the token server of the key for a token:${pre(`curl -X POST '<url>/oauth/token?grant_type=client_credentials' -u '<clientid>:<clientsecret>'`)}Copy ${code('access_token')} from the answer; it is valid for 12 hours.`,
      note: `${code('<url>')} is the ${code('url')} of ${L.aicoreKey} (it ends in authentication.eu10.hana.ondemand.com). SAP's tutorial uses PowerShell or the macOS terminal; the BAS terminal is a Linux bash, so use the bash form.`, go: goSpace,
      ok: x => x.did('aicore-token', e => e.via === 'curl') || x.did('aicore-api', e => e.via === 'curl') },
    ...TASKS.map(t => taskStep(t, 'curl', t => `Replace ${code('<deployment_url>')} and ${code('<token>')} and run:${pre(curlCmd(t))}`)),
  ];
  const clientSteps = [
    S_KEY, S_DEPLOY(L.gpt4o),
    { t: 'Add the MyBTP sample collection', d: `Open the <b>API Client</b> (MyBTP home › API Client). On <b>Collections ⋯</b> choose <b>Add the MyBTP sample: SAP AI Core</b>. Its folder ${code('11_multimodal_gpt4o')} has SAP's five requests.`,
      note: 'SAP shows these requests in Postman: a collection with the variables region, baseUrl, deploymentUrl and resourceGroup. The API Client works the same way with an environment.', go: APIC,
      ok: x => x.did('apic-import', e => e.requests > 10) || ((S.apic || {}).cols || []).some(c => /mybtp/.test(c.name)) },
    { t: 'Fill the environment', d: `Open <b>⋯ › Environments…</b>, pick ${code('mybtp-practice')}, choose <b>Fill from a service key</b> with ${m(L.aicoreKey)} and <b>Save and Activate</b>. It also sets ${code('deployment_url_gpt4o')} to your running ${L.gpt4o} deployment; ${code('resource_group_models')} stays ${m(L.rg)}.`,
      go: APIC, ok: x => x.did('apic-env', e => !!(e.vars || {}).client_id && /\/deployments\/\w+$/.test((e.vars || {}).deployment_url_gpt4o || '')) },
    { t: 'Get a token', d: `Send ${code('get_token')}: its script puts ${code('access_token')} into the environment.`, go: APIC, ok: x => K.sent(x, e => /oauth\/token/.test(e.url)) },
    ...TASKS.map(t => taskStep(t, 'api-client', t => `Send ${code('11_multimodal_gpt4o / ' + { scene: 'scene_detection', object: 'object_detection', graph: 'graph_analysis', math: 'math', ocr: 'image_to_text' }[t.k])}. Its body is SAP's: the text ${code(t.text)} and the image URL ${code(IMG(t.f))}.`)),
  ];
  const pySteps = [
    S_KEY, S_DEPLOY(L.gpt4o),
    S_SPACE, S_NB('gpt4o-images.ipynb'), S_PIP(['generative-ai-hub-sdk']), S_CFG,
    { t: 'Add SAP\'s helper functions', d: `Paste SAP's three functions into a cell and run it:${pre(PY_HELPERS)}`, note: `${code('encode_image_from_url')} downloads the image (the dev space reaches raw.githubusercontent.com); SAP then sends the URL itself, not the base64 text. To send the bytes instead use ${code('"url": f"data:image/jpeg;base64,{image_base64}"')}.`,
      go: goSpace, ok: x => pyOk(x, /def get_response_from_model/) },
    ...TASKS.map(t => taskStep(t, 'python', t => `In a new cell:${pre(`image_url = "${IMG(t.f)}"\ntext_prompt = "${t.py}"\nmodel_name = "gpt-4o"\nmessages = create_image_prompt(image_url, text_prompt)\nresponse = get_response_from_model(model_name, messages)\nprint(response)`)}`)),
  ];
  PR.tut('ai-core-gpt4o-consumption', {
    about: 'Send an image together with a question to GPT-4o in the generative AI hub: describe a scene, count objects, explain a graph, solve a math problem from a photo and read handwriting.',
    learn: ['How a chat completion message carries an image (content parts of type text and image_url)', 'How to call a model deployment with curl, an API client and the generative AI hub SDK', 'What a multimodal model can read from scenes, charts, formulas and handwriting'],
    intro: `Every step sends the same request shape: a user message whose ${code('content')} is a list with a ${code('text')} part and an ${code('image_url')} part. SAP's images are public on GitHub; to try your own pictures download them here: ${DL('sceneDetection.jpg')}, ${DL('graph.jpg')}, ${DL('math.jpg')}, ${DL('handwrittenText.png')}.`,
    use: [['Model deployment', `${m(L.gpt4o)} in resource group ${m(L.rg)} (you create it in this exercise; ${code('gpt-4o-mini')} also reads images, but the steps check for gpt-4o)`], ['Service key', `${m(L.aicoreKey)} (or the key of ${m(L.aicoreInst)} in ${esc(L.aidev)})`],
      ['Dev space (curl and Python)', `${m(L.devSpace)}, folder ${m(DIRT)}, notebook ${m('gpt4o-images.ipynb')}`], ['API Client', `collection ${m('sap-ai-core-mybtp')}, folder ${m('11_multimodal_gpt4o')}, environment ${m('mybtp-practice')}`]],
    paths: {
      curl: { label: 'curl (BAS terminal)', steps: curlSteps },
      client: { label: 'API Client (SAP: Postman)', steps: clientSteps },
      py: { label: 'Generative AI hub SDK (Python)', steps: pySteps },
    },
  });

  /* ---------- Multimodal Response Assistant: SAP's Streamlit app ---------- */
  const APPDIR = 'aicore-genai-samples/genai-sample-apps/Multimodal Intelligent Response Assistant';
  const appFile = f => files().find(([, p]) => p.endsWith('/' + APPDIR + '/' + f));
  const envOk = () => { const f = appFile('.env'); if (!f) return false; const t = f[0].fs[f[1]]; const id = (/^\s*AICORE_CLIENT_ID\s*=\s*["']?([^"'\s]+)/m.exec(t) || [])[1]; return !!id && K.keyIds().includes(id) && /AICORE_RESOURCE_GROUP\s*=\s*["']?default\b/.test(t); };
  const mainOk = () => { const f = appFile('main.py'); if (!f) return false; const t = f[0].fs[f[1]]; const d = depOf(/^gemini-2\.5-flash$/); return !!d && t.includes(d.id) && /model_name\s*=\s*["']gemini-2\.5-flash["']/.test(t); };
  const gem = (x, id, re) => chat(x, e => e.route === 'gemini' && (id ? media(e, id) : (e.media || []).some(k => k === 'image' || ['desk', 'graph', 'math', 'ocr'].includes(k))) && (!re || re.test(e.q || '')));
  PR.tut('ai-core-genaihub-multimodal-usage', {
    about: 'Run SAP\'s Multimodal Intelligent Response Assistant: a Streamlit chatbot that sends a video, a voice recording or an image with your question to a Gemini model of the generative AI hub, and keeps the conversation.',
    learn: ['How to call a Gemini deployment with GenerativeModel of the generative AI hub SDK', 'How inline_data parts carry images, audio and video', 'How to run and open a Streamlit app from SAP Business Application Studio'],
    intro: `SAP's code uses ${code('gemini-2.0-flash')}, which SAP has retired; MyBTP uses ${code(L.gemini)}. MyBTP has no microphone: the <b>Record</b> button lets you pick an audio file instead. Sample media to upload: ${DL('conveyor-dock3.mp4', 'conveyor-dock3.mp4 (video)')}, ${DL('support-call.mp3', 'support-call.mp3 (voice)')}, ${DL('sceneDetection.jpg', 'sceneDetection.jpg (image)')}.`,
    use: [['Dev space', `${m(L.devSpace)}; clone into ${m(DIRT)}`], ['Repository', m(L.samplesRepo)], ['App folder', m(APPDIR)], ['Model deployment', `${m(L.gemini)} in resource group ${m(L.rg)} (you create it)`],
      ['Credentials', `${m('.env')} in the app folder with the values of ${m(L.aicoreKey)}; ${code('AICORE_RESOURCE_GROUP')} = ${m(L.rg)}`], ['App URL', `${m('http://localhost:8501')} (BAS opens it in a preview tab)`]],
    steps: [
      S_KEY, S_SPACE,
      { t: 'Clone the repository', d: `Open <b>Terminal › New Terminal</b>, go to the practice folder and clone SAP's samples:${pre(`cd ~/projects/${L.pyDir}\ngit clone ${L.samplesRepo}\ncd "aicore-genai-samples/genai-sample-apps/Multimodal Intelligent Response Assistant"`)}`, note: 'Quote the folder name: it has spaces.',
        go: goSpace, ok: () => !!appFile('main.py') },
      { t: 'Install the requirements', d: `In the app folder run ${code('pip install -r requirements.txt')}: streamlit, python-dotenv, Pillow, streamlit-mic-recorder and generative-ai-hub-sdk.`, go: goSpace, ok: () => pkg('streamlit') && pkg('streamlit-mic-recorder') && pkg('generative-ai-hub-sdk') },
      S_DEPLOY(L.gemini, ` In the Model Library the model is listed under the provider Google (executable ${code('gcp-vertexai')}).`),
      { t: 'Set the deployment in main.py', d: `Open ${code('main.py')} and find ${code('load_model()')}. Replace ${code('"Enter Your Model Deployement ID"')} with your deployment ID and ${code('"gemini-2.0-flash"')} with ${code('"' + L.gemini + '"')}. Save (Ctrl+S).`,
        note: `With the deployment ID of another model the SDK fails; with ${code('gemini-2.0-flash')} the call returns an error that the model is retired.`, go: goSpace, ok: () => mainOk() },
      { t: 'Add your credentials to .env', d: `The folder has a ${code('.env')} with placeholders. Fill in the values of ${m(L.aicoreKey)}:${pre(`AICORE_AUTH_URL="<url>"\nAICORE_CLIENT_ID="<clientid>"\nAICORE_CLIENT_SECRET="<clientsecret>"\nAICORE_BASE_URL="<serviceurls.AI_API_URL>/v2"\nAICORE_RESOURCE_GROUP="${L.rg}"`)}`,
        note: `Use the resource group where the ${L.gemini} deployment runs, as SAP's note says.`, go: goSpace, ok: () => envOk() },
      { t: 'Launch the app', d: `Run ${code('streamlit run main.py')}. BAS shows "A service is listening to port 8501": choose <b>Open in a New Tab</b> (or click the Local URL). The page shows the header, <b>Upload Media</b>, the chat input and <b>Record</b>.`,
        note: 'Ctrl+C in the terminal stops the app. After a change to main.py use the reload button of the preview.', go: goSpace, ok: x => x.did('st-run', e => /main\.py$/.test(e.file || '')) && x.did('st-ui', e => e.ok) },
      { t: 'Video: ask about the clip', d: `Upload ${DL('conveyor-dock3.mp4')} in <b>Upload Media</b>, then ask ${code('Please provide a concise summary of the events taking place in this video')}. Ask a follow-up such as ${code('At what second does the warning light turn red?')}.`,
        note: 'The file goes with the first question only (inline_data, video/mp4); later questions send the history, which still holds it.', go: goSpace, ok: x => gem(x, 'conveyor') },
      { t: 'Audio: what was said?', d: `Choose <b>🔄 Clear Conversation</b>, upload ${DL('support-call.mp3')} and ask ${code('What was said?')} and ${code('Detect the language')}. Or use <b>Record</b> and pick the file: the app then sends SAP's own prompt "Please listen to this voice and respond as if in a friendly conversation".`,
        go: goSpace, ok: x => gem(x, 'call') },
      { t: 'Image: describe it', d: `Clear the conversation, upload ${DL('sceneDetection.jpg')} (or a photo of your own) and ask ${code('Describe what is happening in this image and identify any notable branding or sponsorships visible.')}`,
        note: `For an image the app asks Pillow for the MIME type (${code('Image.open(...).get_format_mimetype()')}).`, go: goSpace, ok: x => gem(x, null) },
    ],
  });

  /* ===================== Batch 2: your own LLM / SLM with Ollama ===================== */
  Object.assign(L, { dockerSec: 'docker-registry-secret', olApp: 'ollama-app', olPath: 'ollama', olCfg: 'ollama', olDir: 'custom-llm', gitRepoUrlSeed: 'https://github.com/learner-org/aicore-pipelines' });
  const OLD = `~/projects/${L.olDir}`;
  const A = () => (S.ai || {});
  const dk = () => (window.OLLAMA ? OLLAMA.docker() : { images: {}, hub: {} });
  const olImg = o => Object.entries(dk()[o] || {}).some(([r, x]) => x.ollama && /\/ollama:ai-core$/.test(r));
  const hubUsers = () => Object.keys(dk().hub || {}).filter(r => /\/ollama:ai-core$/.test(r)).map(r => (/^docker\.io\/([^/]+)\//.exec(r) || [])[1]);
  const secOk = () => { const sx = (A().dockerSecrets || []).find(z => z.name === L.dockerSec); return !!sx && (sx.auths || []).some(z => hubUsers().includes(z.user)); };
  const appOk = () => (A().apps || []).some(x => String(x.path || '').toLowerCase() === L.olPath);
  const olCfgOk = () => (A().configs || []).some(c => c.executable === 'ollama' && c.rg === L.rg);
  const olDep = () => runningDeps(d => d.rg === L.rg && cfgOf(d).executable === 'ollama')[0];
  const ol = (x, f) => x.did('ollama', e => e.ok && f(e));
  const viaOf = path => e => path === 'client' ? e.via === 'api-client' : /python/.test(e.via || '');
  const DOCKERFILE = `# Specify the base layers (default dependencies) to use
ARG BASE_IMAGE=ubuntu:22.04
FROM \${BASE_IMAGE}
# Update and install dependencies
RUN apt-get update && \\
    apt-get install -y \\
    ca-certificates \\
    nginx \\
    curl && \\
    apt-get clean && \\
    rm -rf /var/lib/apt/lists/*
# Install ollama
RUN curl -fsSL https://ollama.com/install.sh | sh
# Expose port and set environment variables for ollama
ENV ollama_HOST=0.0.0.0
# Configure nginx for reverse proxy
RUN echo "events { use epoll; worker_connections 128; } \\
    http { \\
        server { \\
                    listen 8080; \\
                        location ^~ /v1/api/ { \\
                            proxy_pass http://localhost:11434/api/; \\
                        } \\
                        location ^~ /v1/chat/ { \\
                            proxy_pass http://localhost:11434/v1/chat/; \\
                        } \\
                } \\
        }" > /etc/nginx/nginx.conf && \\
    chmod -R 777 /var/log/nginx /var/lib/nginx /run
EXPOSE 8080
# Create directory for user nobody SAP AI Core run-time
RUN mkdir -p /nonexistent/.ollama && \\
    chown -R nobody:nogroup /nonexistent && \\
    chmod -R 770 /nonexistent
# Start nginx and ollama service
CMD service nginx start && /usr/local/bin/ollama serve`;
  const YAML = `apiVersion: ai.sap.com/v1alpha1
kind: ServingTemplate
metadata:
  name: ollama
  annotations:
    scenarios.ai.sap.com/description: "Run a ollama server on SAP AI Core"
    scenarios.ai.sap.com/name: "ollama"
    executables.ai.sap.com/description: "ollama service"
    executables.ai.sap.com/name: "ollama"
  labels:
    scenarios.ai.sap.com/id: "ollama"
    ai.sap.com/version: "0.0.1"
spec:
  template:
    apiVersion: "serving.kserve.io/v1beta1"
    metadata:
      annotations: |
        autoscaling.knative.dev/metric: concurrency
        autoscaling.knative.dev/target: 1
        autoscaling.knative.dev/targetBurstCapacity: 0
      labels: |
        ai.sap.com/resourcePlan: infer.s
    spec: |
      predictor:
        imagePullSecrets:
        - name: ${L.dockerSec}
        minReplicas: 1
        maxReplicas: 1
        containers:
        - name: kserve-container
          image: docker.io/<YOUR_DOCKER_USER>/ollama:ai-core
          ports:
            - containerPort: 8080
              protocol: TCP`;
  const PY_SETUP = `import json, os, requests
cfg = json.load(open(os.path.expanduser("~/.aicore/config.json")))
token = requests.post(cfg["AICORE_AUTH_URL"] + "/oauth/token", data={"grant_type": "client_credentials"},
                      auth=(cfg["AICORE_CLIENT_ID"], cfg["AICORE_CLIENT_SECRET"])).json()["access_token"]
deployment_url = cfg["AICORE_BASE_URL"] + "/inference/deployments/<OLLAMA_DEPLOYMENT_ID>"
inference_base_url = f"{deployment_url}/v1"
headers = {"AI-Resource-Group": "${L.rg}", "Content-Type": "application/json", "Authorization": f"Bearer {token}"}`;
  const S_WS2 = { t: 'Open your SAP AI Core connection', d: `In AI Launchpad open <b>Workspaces</b> and select the connection ${m(L.conn)} (or ${m(L.connSeed)}) with resource group ${m(L.rg)}. <b>SAP AI Core Administration</b> and <b>ML Operations</b> appear in the navigation.`, go: () => go(LPH('workspaces')), ok: x => x.visited(/^#\/launchpad\/workspaces/) };
  const buildSteps = () => [
    { t: 'Write the Dockerfile', d: `In ${m(L.devSpace)} create the folder ${m(OLD)} and in it a file ${code('Dockerfile')} with SAP's content (Ubuntu 22.04, nginx on port 8080 in front of Ollama on 11434, Ollama installed with its install script):${pre(DOCKERFILE)}`,
      note: `SAP's file also sets PATH, LD_LIBRARY_PATH and NVIDIA_DRIVER_CAPABILITIES and passes the Host and X-Forwarded headers in nginx; keep them if you copy from the tutorial. SAP's tutorial builds on your laptop with Docker Desktop; a real BAS dev space has no Docker, MyBTP's terminal has a practice docker command for it.`,
      go: goSpace, ok: () => files().some(([sp, p]) => new RegExp(`/projects/${L.olDir}/Dockerfile$`).test(p) && /ollama\.com\/install\.sh/.test(sp.fs[p])) },
    { t: 'Log in to Docker Hub', d: `Sign up on Docker Hub (Account Settings › Personal access tokens › Generate new token, read and write). Then in a terminal in ${code(OLD)}:${pre('docker login -u <YOUR_DOCKER_USER> -p <YOUR_DOCKER_ACCESS_TOKEN>')}`,
      note: 'In MyBTP any lower-case user name (4 to 30 letters or digits) and any token work; use the same user name in all following steps.', go: goSpace, ok: () => !!(dk().login) },
    { t: 'Build the image', d: `${pre('docker build --platform=linux/amd64 -t docker.io/<YOUR_DOCKER_USER>/ollama:ai-core .')}The image must be linux/amd64: SAP AI Core runs on amd64 nodes, so an image built on an Apple silicon Mac without --platform fails to start.`, go: goSpace, ok: () => olImg('images') },
    { t: 'Push it to Docker Hub', d: `${pre('docker push docker.io/<YOUR_DOCKER_USER>/ollama:ai-core')}`, note: '"denied: requested access to the resource is denied" means the user in the tag is not the one you logged in with.', go: goSpace, ok: () => olImg('hub') },
    { t: `Store the Docker secret ${L.dockerSec}`, d: `AI Launchpad › <b>SAP AI Core Administration › Docker Registry Secrets</b>. ${m(L.dockerSec)} exists already: choose <b>Edit</b> on its card (or <b>Add</b> it if it is missing), and enter:${pre(`{\n    ".dockerconfigjson": "{\\"auths\\":{\\"https://index.docker.io\\":{\\"username\\":\\"<YOUR_DOCKER_USER>\\",\\"password\\":\\"<YOUR_DOCKER_ACCESS_TOKEN>\\"}}}"\n}`)}`,
      note: 'This is needed once per SAP AI Core instance: every resource group uses the same Docker secrets. YOUR_DOCKER_REGISTRY_URL is https://index.docker.io for Docker Hub.', go: () => go(LPH('docker')), ok: () => secOk() },
    { t: 'The workflow file in your repository', d: `SAP adds ${code('ollama.yaml')} to the GitHub repository. In MyBTP the practice repository ${m(L.gitRepo)} already has it in the folder ${m(L.olPath)}, with ${code('imagePullSecrets')} = ${code(L.dockerSec)}; the pod pulls ${code('docker.io/<YOUR_DOCKER_USER>/ollama:ai-core')} with the user of that secret:${pre(YAML)}`, manual: true },
    { t: `Create the application ${L.olApp}`, d: `SAP AI Core Administration › <b>Applications › Create</b>: name ${m(L.olApp)}, the URL of ${m(L.gitRepo)} (onboarded under Git Repositories; ${code(L.gitRepoUrlSeed)} if you did not onboard your own), path ${m(L.olPath)}, revision ${m('HEAD')}. After the sync the scenario ${code('ollama')} appears in ML Operations › Scenarios.`,
      note: 'If the sync fails, check that the names in the YAML (name, scenario id, executable name) are not used by another template.', go: () => go(LPH('apps')), ok: () => appOk() },
    { t: `Create the configuration ${L.olCfg}`, d: `ML Operations › <b>Configurations › Create</b> in ${m(L.rg)}: name ${m(L.olCfg)}, scenario ${m('ollama')}, version 0.0.1, executable ${m('ollama')}. Next, Review, Create.`, go: () => go(LPH('configs')), ok: () => olCfgOk() },
    { t: 'Deploy Ollama', d: 'In the configuration choose <b>Create Deployment</b>, duration Standard, Review, Create. The status goes Unknown, Pending, <b>Running</b>; copy the <b>Deployment URL</b>.',
      note: 'DEAD with ImagePullBackOff or ErrImagePull: the Docker secret, its user or the pushed image does not match (the deployment details show the message). Fix it and create a new deployment.', go: () => go(LPH('deployments')), ok: () => !!olDep() },
  ];
  const useRows = model => [['Docker image', `${m('docker.io/<YOUR_DOCKER_USER>/ollama:ai-core')} built in ${m(OLD)} of ${m(L.devSpace)}`], ['Docker registry secret', m(L.dockerSec)], ['Git repository and folder', `${m(L.gitRepo)} › ${m(L.olPath)}/ollama.yaml`], ['Application', `${m(L.olApp)} (path ${m(L.olPath)}, revision HEAD)`],
    ['Configuration and deployment', `${m(L.olCfg)} (scenario and executable ollama) in resource group ${m(L.rg)}`], ['Model inside Ollama', m(model)], ['API Client', `collection ${m('sap-ai-core-mybtp')}, folder ${m('12_ollama')}, environment ${m('mybtp-practice')} (variables deployment_url_ollama, ollama_model)`], ['Notebook (Python path)', `${m(DIRT + '/ollama.ipynb')}, key in ${m('~/.aicore/config.json')}`]];
  const useSteps = (path, model, slm) => {
    const v = viaOf(path); const cl = path === 'client';
    const send = (r, extra) => cl ? `In the API Client send ${code('12_ollama / ' + r)}${extra || ''}.` : '';
    const pre0 = cl ? [
      { t: 'Prepare the API Client', d: `Add the MyBTP sample collection (<b>Collections ⋯ › Add the MyBTP sample: SAP AI Core</b>) if you do not have it. In <b>⋯ › Environments…</b> choose ${code('mybtp-practice')}, <b>Fill from a service key</b> with ${m(L.aicoreKey)} (it also fills ${code('deployment_url_ollama')} with your running ollama deployment), set ${code('ollama_model')} = ${m(model)}, <b>Save and Activate</b>, then send ${code('get_token')}.`,
        note: 'SAP shows the same requests in Postman: an environment with the deployment URL and token, and the header AI-Resource-Group.', go: APIC, ok: x => K.sent(x, e => /oauth\/token/.test(e.url)) && x.did('apic-env', e => /\/deployments\/\w+$/.test((e.vars || {}).deployment_url_ollama || '')) }] : [
      S_NB('ollama.ipynb'), S_PIP(['requests']), S_CFG,
      { t: 'Token and URLs', d: `Get a token and build the URLs (put in your deployment ID):${pre(PY_SETUP)}`, go: goSpace, ok: x => pyOk(x, /inference_base_url/) }];
    return [...pre0,
      { t: `Pull ${model} into the pod`, d: cl ? send('pull_model', ` (body ${code(`{"name": "${model}"}`)})`) + ' The answer lists the layers and ends with "success".' : `${pre(`payload = json.dumps({"model": "${model}"})\nresponse = requests.request("POST", f"{inference_base_url}/api/pull", headers=headers, data=payload)\nprint(response.text)`)}`,
        note: 'Ollama downloads the model into the running pod. It is gone when the deployment stops or restarts; pull it again then.', go: cl ? APIC : goSpace, ok: x => ol(x, e => e.op === 'pull' && e.model === tagOf(model) && v(e)) },
      { t: 'List the models', d: cl ? send('list_models') + ` The list has ${code(tagOf(model))} with its size and family.` : `${pre(`endpoint = f"{inference_base_url}/api/tags"\nprint(endpoint)\nresponse = requests.get(endpoint, headers=headers)\nprint('Result:', response.text)`)}`,
        go: cl ? APIC : goSpace, ok: x => x.did('aicore-api', e => /\/v1\/api\/tags$/.test(e.p) && e.st === 200 && v(e)) },
      { t: `Ask ${model} for JSON`, d: cl ? send('generate_json') + ` with ${code(`"model": "${tagOf(model)}"`)}: ${code('format: json')} makes Ollama return valid JSON in ${code('response')}, ${code('stream: false')} one answer instead of a stream of lines.` : `${pre(`model = "${tagOf(model)}"\ncompletion_api_endpoint = f"{inference_base_url}/api/generate"\njson_data = {\n    "model": model,\n    "prompt": "What color is the sky at different times of the day? Respond in JSON",\n    "format": "json",\n    "stream": False\n}\nresponse = requests.post(url=completion_api_endpoint, headers=headers, json=json_data)\nprint('Result:', response.text)`)}`,
        go: cl ? APIC : goSpace, ok: x => ol(x, e => e.op === 'generate' && e.json && e.model === tagOf(model) && v(e)) },
      ...(slm ? [] : [{ t: 'Try the chat endpoints', d: cl ? `Send ${code('12_ollama / chat')} (Ollama's ${code('/api/chat')}) or ${code('openai_chat_completions')}: SAP's nginx also forwards ${code('/v1/chat/')}, so OpenAI-style clients work with the deployment URL + ${code('/v1')}.` : `SAP's notebook defines ${code('chat_api_endpoint = f"{inference_base_url}/api/chat"')} and ${code('openai_chat_api_endpoint = f"{deployment_url}/v1/chat/completions"')}. Post ${code('{"model": model, "messages": [{"role": "user", "content": "..."}], "stream": False}')} to one of them.`,
        go: cl ? APIC : goSpace, ok: x => ol(x, e => (e.op === 'chat' || e.op === 'openai') && v(e)) }]),
    ];
  };
  const tagOf = n => (String(n).includes(':') ? n : n + ':latest');
  PR.tut('ai-core-custom-llm', {
    about: 'Bring your own open model to SAP AI Core: build a Docker image with Ollama behind nginx, serve it with your own serving template, pull Gemma into the running pod and call it through the deployment URL.',
    learn: ['How a serving template, a Docker image and a Docker registry secret fit together', 'How SAP AI Core syncs your template from Git through an application', 'How to call Ollama\'s pull, tags, generate and chat APIs through the deployment URL'],
    intro: `The deployment URL ends at nginx on port 8080: ${code('/v1/api/...')} goes to Ollama's ${code('/api/...')} and ${code('/v1/chat/...')} to its OpenAI-compatible API.`,
    use: useRows('gemma:2b'),
    paths: {
      client: { label: 'API Client (SAP: Postman)', steps: [S_KEY, S_WS2, S_SPACE, ...buildSteps(), ...useSteps('client', 'gemma:2b')] },
      py: { label: 'Jupyter notebook (Python)', steps: [S_KEY, S_WS2, S_SPACE, ...buildSteps(), ...useSteps('py', 'gemma:2b')] },
    },
  });
  PR.tut('ai-core-custom-slm', {
    about: 'The same Ollama server as the custom LLM tutorial, now with a small vision-language model: pull llava-phi3 and let it answer in JSON.',
    learn: ['How to load another model into a running Ollama deployment', 'What a small language model (SLM) can do compared to an LLM'],
    intro: `If you did ${code('ai-core-custom-llm')}, the image, the secret, the application and the deployment are already there: those steps are ticked off and you start at the pull. llava-phi3 also reads images: add ${code('"images": ["<base64>"]')} to the generate body to try it.`,
    use: useRows('llava-phi3'),
    paths: {
      client: { label: 'API Client (SAP: Postman)', steps: [S_KEY, S_WS2, S_SPACE, ...buildSteps(), ...useSteps('client', 'llava-phi3', true)] },
      py: { label: 'Jupyter notebook (Python)', steps: [S_KEY, S_WS2, S_SPACE, ...buildSteps(), ...useSteps('py', 'llava-phi3', true)] },
    },
  });
})();
