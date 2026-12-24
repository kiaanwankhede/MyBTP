/* Practice items, phase 4: generative AI hub additions.
   Batch 1, image, audio and video input:
   - ai-core-gpt4o-consumption: GPT-5.4 (SAP's page: GPT-4o) reads SAP's five sample images (scene, objects, graph, math, handwriting),
     with curl in the BAS terminal, the MyBTP API Client (SAP shows Postman) or the generative AI hub SDK in a notebook;
   - ai-core-genaihub-multimodal-usage: SAP's Streamlit chatbot (git clone of SAP-samples/aicore-genai-samples) runs in
     BAS with a Gemini deployment and answers questions about a video, a voice recording and an image.
   Answers come from FakeLLM.MEDIA (fakellm-media.js), which knows these files by content. */
'use strict';
(function () {
  if (!window.PR || !PR.CK) return;
  const L = PR.L; const m = PR.m; const K = PR.CK; const { code, pre, LPH, APIC, goSpace, runningDeps, cfgOf, files, pkg, pyOk, reEsc, S_KEY, S_SPACE, S_NB, S_PIP, S_CFG, DIRT } = K;
  Object.assign(L, { vision: 'gpt-5.4', gemini: 'gemini-3.5-flash', samplesRepo: 'https://github.com/SAP-samples/aicore-genai-samples.git' });
  const IMG = f => `https://raw.githubusercontent.com/SAP-samples/ai-core-samples/main/09_BusinessAIWeek/images/${f}`;
  const DL = (f, label) => `<a href="img/practice/${f}" download="${f}">${label || f}</a>`;
  const model = (d, re) => re.test((cfgOf(d).params || {}).modelName || '');
  const depOf = (re, rg = L.rg) => runningDeps(d => d.rg === rg && model(d, re))[0];
  const chat = (x, f) => x.did('fm-chat', e => f(e));
  const isVision = e => /^gpt-(5\.4|4o(?!-mini))/.test(e.model || ''); // GPT-4o was the model of this tutorial until December 2026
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
  const curlCmd = (t) => `curl -L '<deployment_url>/chat/completions?api-version=2024-10-21' \\
--header 'AI-Resource-Group: ${L.rg}' \\
--header 'Content-Type: application/json' \\
--header 'Authorization: Bearer <token>' \\
--data '{
    "messages": [
      { "role": "user", "content": [
          { "type": "text", "text": "${t.text}" },
          { "type": "image_url", "image_url": { "url": "${IMG(t.f)}" } } ] }
    ],
    "max_completion_tokens": 4096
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
    ok: x => chat(x, e => isVision(e) && media(e, t.id) && t.re.test(e.q || '') && (via === 'python' ? /python/.test(e.via || '') : e.via === via)) });

  const curlSteps = [
    S_KEY, S_DEPLOY(L.vision),
    S_SPACE,
    { t: 'Get a token in the terminal', d: `Open <b>Terminal › New Terminal</b> and ask the token server of the key for a token:${pre(`curl -X POST '<url>/oauth/token?grant_type=client_credentials' -u '<clientid>:<clientsecret>'`)}Copy ${code('access_token')} from the answer; it is valid for 12 hours.`,
      note: `${code('<url>')} is the ${code('url')} of ${L.aicoreKey} (it ends in authentication.eu10.hana.ondemand.com). SAP's tutorial uses PowerShell or the macOS terminal; the BAS terminal is a Linux bash, so use the bash form.`, go: goSpace,
      ok: x => x.did('aicore-token', e => e.via === 'curl') || x.did('aicore-api', e => e.via === 'curl') },
    ...TASKS.map(t => taskStep(t, 'curl', t => `Replace ${code('<deployment_url>')} and ${code('<token>')} and run:${pre(curlCmd(t))}`)),
  ];
  const clientSteps = [
    S_KEY, S_DEPLOY(L.vision),
    { t: 'Add the MyBTP sample collection', d: `Open the <b>API Client</b> (MyBTP home › API Client). On <b>Collections ⋯</b> choose <b>Add the MyBTP sample: SAP AI Core</b>. Its folder ${code('11_multimodal')} has SAP's five requests.`,
      note: 'SAP shows these requests in Postman: a collection with the variables region, baseUrl, deploymentUrl and resourceGroup. The API Client works the same way with an environment. An older copy of the sample names this folder 11_multimodal_gpt4o and uses GPT-4o: add the sample again for GPT-5.4.', go: APIC,
      ok: x => x.did('apic-import', e => e.requests > 10) || ((S.apic || {}).cols || []).some(c => /mybtp/.test(c.name)) },
    { t: 'Fill the environment', d: `Open <b>⋯ › Environments…</b>, pick ${code('mybtp-practice')}, choose <b>Fill from a service key</b> with ${m(L.aicoreKey)} and <b>Save and Activate</b>. It also sets ${code('deployment_url_vision')} to your running ${L.vision} deployment; ${code('resource_group_models')} stays ${m(L.rg)}.`,
      go: APIC, ok: x => x.did('apic-env', e => !!(e.vars || {}).client_id && /\/deployments\/\w+$/.test((e.vars || {}).deployment_url_vision || (e.vars || {}).deployment_url_gpt4o || '')) },
    { t: 'Get a token', d: `Send ${code('get_token')}: its script puts ${code('access_token')} into the environment.`, go: APIC, ok: x => K.sent(x, e => /oauth\/token/.test(e.url)) },
    ...TASKS.map(t => taskStep(t, 'api-client', t => `Send ${code('11_multimodal / ' + { scene: 'scene_detection', object: 'object_detection', graph: 'graph_analysis', math: 'math', ocr: 'image_to_text' }[t.k])}. Its body has SAP's text ${code(t.text)} and SAP's image URL ${code(IMG(t.f))}.`)),
  ];
  const pySteps = [
    S_KEY, S_DEPLOY(L.vision),
    S_SPACE, S_NB('multimodal-images.ipynb'), S_PIP(['generative-ai-hub-sdk']), S_CFG,
    { t: 'Add SAP\'s helper functions', d: `Paste SAP's three functions into a cell and run it:${pre(PY_HELPERS)}`, note: `${code('encode_image_from_url')} downloads the image (the dev space reaches raw.githubusercontent.com); SAP then sends the URL itself, not the base64 text. To send the bytes instead use ${code('"url": f"data:image/jpeg;base64,{image_base64}"')}.`,
      go: goSpace, ok: x => pyOk(x, /def get_response_from_model/) },
    ...TASKS.map(t => taskStep(t, 'python', t => `In a new cell:${pre(`image_url = "${IMG(t.f)}"\ntext_prompt = "${t.py}"\nmodel_name = "${L.vision}"\nmessages = create_image_prompt(image_url, text_prompt)\nresponse = get_response_from_model(model_name, messages)\nprint(response)`)}`)),
  ];
  PR.tut('ai-core-gpt4o-consumption', {
    about: 'Send an image together with a question to GPT-5.4 in the generative AI hub: describe a scene, count objects, explain a graph, solve a math problem from a photo and read handwriting.',
    learn: ['How a chat completion message carries an image (content parts of type text and image_url)', 'How to call a model deployment with curl, an API client and the generative AI hub SDK', 'What a multimodal model can read from scenes, charts, formulas and handwriting'],
    intro: `SAP wrote this tutorial for ${code('gpt-4o')}, which is deprecated and retires in April 2027. MyBTP uses ${code(L.vision)}. The requests stay the same, only the limit of the answer has a new name: ${code('max_completion_tokens')} instead of ${code('max_tokens')}. Every step sends the same request shape: a user message whose ${code('content')} is a list with a ${code('text')} part and an ${code('image_url')} part. SAP's images are public on GitHub; to try your own pictures download them here: ${DL('sceneDetection.jpg')}, ${DL('graph.jpg')}, ${DL('math.jpg')}, ${DL('handwrittenText.png')}.`,
    use: [['Model deployment', `${m(L.vision)} in resource group ${m(L.rg)} (you create it in this exercise; ${code('gpt-5-mini')} also reads images, but the steps check for ${L.vision})`], ['Service key', `${m(L.aicoreKey)} (or the key of ${m(L.aicoreInst)} in ${esc(L.aidev)})`],
      ['Dev space (curl and Python)', `${m(L.devSpace)}, folder ${m(DIRT)}, notebook ${m('multimodal-images.ipynb')}`], ['API Client', `collection ${m('sap-ai-core-mybtp')}, folder ${m('11_multimodal')}, environment ${m('mybtp-practice')}`]],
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
  const mainOk = () => { const f = appFile('main.py'); if (!f) return false; const t = f[0].fs[f[1]]; const name = (/model_name\s*=\s*["'](gemini-(?:3\.5|2\.5)-flash)["']/.exec(t) || [])[1]; const d = name && depOf(new RegExp(`^${reEsc(name)}$`)); return !!d && t.includes(d.id); };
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

  /* ===================== Batch 3: prompt optimization for tool calling (BFCL), with response formatting and a custom metric ===================== */
  Object.assign(L, { bfclFile: 'BFCL_v3_parallel_multiple_10tools.json', bfclArt: 'bfcl-optimizer-data', bfclFolder: 'ai://default/datasets/bfcl-optimizer', bfclBase: 'bfcl-tool-base', bfclOpt: 'bfcl-tool-optimized-gemini38', bfclOptC: 'bfcl-tool-optimized-custom', bfclCfg: 'bfcl-tool-config', bfclMetric: 'tool-call-accuracy' });
  const targetsOf = custom => custom ? [L.bfclOptC] : [L.bfclOpt, 'bfcl-tool-optimized-gemini25']; // the name in SAP's code counts, too
  // MyBTP's ready-made versions of the four files that SAP's notebook writes (first 25 records train, next 15 test)
  const golden = smp => { const q = smp.question[0]; const question = (Array.isArray(q) ? q : smp.question).map(x => x.content).join('\n'); const ans = {};
    smp.answer.forEach(a => Object.entries(a).forEach(([k, v]) => { ans[BFCL.norm(k)] = Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, (Array.isArray(pv) ? pv : [pv]).map(x => typeof x === 'number' && !Number.isInteger(x) ? String(x) : x)])); }));
    return { fields: { question }, answer: BFCL.dump(ans) }; };
  const normTool = t => { const f = JSON.parse(JSON.stringify(t)); f.name = BFCL.norm(f.name); f.parameters.type = 'object'; Object.values(f.parameters.properties || {}).forEach(pp => { pp.type = { float: 'number', dict: 'object', any: 'string' }[pp.type] || pp.type; }); return { type: 'function', function: f }; };
  if (window.BFCL && K.addSample) {
    K.addSample(L.bfclFile, () => BFCL.file());
    K.addSample('bfcl_train.json', () => JSON.stringify(BFCL.samples().slice(0, 25).map(golden), null, 2));
    K.addSample('bfcl_test.json', () => JSON.stringify(BFCL.samples().slice(25, 40).map(golden), null, 2));
    K.addSample('bfcl_tools.json', () => JSON.stringify(BFCL.TOOLS.map(normTool), null, 2));
    K.addSample('bfcl_prompt_template.json', () => JSON.stringify({ template: [{ role: 'system', content: 'You are a helpful assistant.' }, { role: 'user', content: '{{?question}}' }] }, null, 2));
  }
  const { SM, inDir, sdkApi, apiCl, viaPy, orchRunning, envText, envHas, jobDone, evalEx } = K;
  const AI = () => S.ai || {};
  const osDefault = () => (AI().osSecrets || []).some(s => s.name === 'default' && (s.rg || 'default') === L.rg);
  const tplIs = (...names) => (AI().templates || []).some(t => names.includes(t.name));
  const metricOk = () => !!(window.LP && LP.op && LP.op.op().metrics.some(m => m.name === L.bfclMetric));
  const bfclJob = (custom, f) => jobDone('optimization', j => j.cfg.file === 'bfcl_train.json' && !!j.cfg.customId === custom && (!f || f(j)));
  const osPut = (x, f, via) => x.did('os-put', e => new RegExp(`bfcl-optimizer/${f.replace('.', '\\.')}$`).test(decodeURIComponent(e.url || '')) && via(e));
  const FOUR = ['bfcl_train.json', 'bfcl_test.json', 'bfcl_tools.json', 'bfcl_prompt_template.json'];
  const orchV = (x, via, f) => x.did('orch-api', e => via(e) && e.ok !== false && f(e));
  const isCl = e => e.via === 'api-client';
  const S_ORCHD = { t: `Check the orchestration deployment in ${L.rg}`, d: `In AI Launchpad (connection ${m(L.conn)}, resource group ${m(L.rg)}) open <b>ML Operations › Deployments</b>: a deployment of the scenario ${code('orchestration')} must be <b>Running</b>. Copy its <b>Deployment URL</b>: the comparison at the end of the tutorial sends the base and the optimized prompt through it.`,
    note: `Onboarding with the extended plan creates it. If it is missing, create a configuration (scenario and executable ${code('orchestration')}) and a deployment, as in SAP's Bruno step "Create Orchestration Deployment".`, go: () => go(LPH('deployments')), ok: () => orchRunning(L.rg) };
  const S_OSD = { t: `Check the object store secret ${L.os}`, d: `AI Core's dataset API (${code('PUT /v2/lm/dataset/files/default/...')}) writes into the object store of the secret named ${code('default')} of the resource group. In AI Launchpad open <b>SAP AI Core Administration › Object Store Secrets</b> in ${m(L.rg)}: ${m(L.os)} must be there.`,
    note: `SAP's tutorial says no S3 credentials are needed: that is true for your code, which only talks to AI Core. If the secret is missing, add it (name ${code('default')}, bucket ${code('genai-practice-bucket')}, any region, path prefix empty, any access key and secret in MyBTP); the evaluation exercises created it already.`, go: () => go(LPH('os')), ok: () => osDefault() };
  const ENV5 = ['AICORE_CLIENT_ID', 'AICORE_CLIENT_SECRET', 'AICORE_AUTH_URL', 'AICORE_BASE_URL', 'AICORE_RESOURCE_GROUP'];
  const S_ENV5 = { t: 'Create the .env file', d: `In ${code(DIRT)} create ${code('.env')} with the values of ${m(L.aicoreKey)}:${pre(`AICORE_CLIENT_ID=<clientid>\nAICORE_CLIENT_SECRET=<clientsecret>\nAICORE_AUTH_URL=<url>\nAICORE_BASE_URL=<serviceurls.AI_API_URL>/v2\nAICORE_RESOURCE_GROUP=${L.rg}`)}`,
    note: `SAP's .env also lists AWS and DEPLOYMENT_URL lines: the code never reads them, so you can leave them out. If ${code('.env')} is there from the evaluation exercises, it works as it is.`, go: goSpace, ok: () => ENV5.every(envHas) && K.keyIds().some(id => envText().includes(id)) };
  const LOAD_FN = `def load_bfcl_dataset(dataset_path: Path, n_train: int, n_test: int) -> Tuple[list, list, list]:
    """Load, sample, normalise, and split BFCL v3 data."""
    samples = read_bfcl_file(dataset_path)
    print(f"Total records in file: {len(samples)}")
    n_total = min(n_train + n_test, len(samples))
    random.seed(42)
    sampled = random.sample(samples, n_total)
    tool_key     = detect_tool_key(sampled[0])
    question_key = detect_question_key(sampled[0])
    tools         = union_bfcl_tools(sampled, tool_key=tool_key)
    train_goldens = [build_golden(s, question_key=question_key) for s in sampled[:n_train]]
    test_goldens  = [build_golden(s, question_key=question_key) for s in sampled[n_train:]]
    return train_goldens, test_goldens, tools`;
  const toolPy = kind => { const custom = kind === 'custom'; const target = custom ? L.bfclOptC : L.bfclOpt; const targets = targetsOf(custom); const nb = { json: 'bfcl-tool-calling.ipynb', rf: 'bfcl-response-format.ipynb', custom: 'bfcl-custom-metric.ipynb' }[kind]; return [
    S_KEY, S_ORCHD, S_OSD, S_SPACE, S_NB(nb), S_PIP(['generative-ai-hub-sdk', 'python-dotenv']), S_ENV5,
    Object.assign(K.S_UPLOAD(L.bfclFile, 'MyBTP practice data in the BFCL v3 format'), { d: `SAP's tutorial expects ${code(L.bfclFile)} from the Berkeley Function-Calling Leaderboard next to the notebook, but does not ship it. Download MyBTP's practice file with the same name and shape: ${SM(L.bfclFile)} (50 requests over ten tools such as weather, currency, hotel and stock price; one JSON object per line with ${code('question')}, ${code('function')} and ${code('answer')}). Right-click ${code(L.pyDir)} › <b>Upload...</b>.` }),
    { t: 'Connect to SAP AI Core', d: `Run SAP's first cell: the imports, ${code('load_dotenv(override=True)')}, ${code('client = GenAIHubProxyClient(base_url=..., auth_url=..., client_id=..., client_secret=..., resource_group=...)')} and ${code('resource_group = client.request_header[client.ai_core_client.rest_client.resource_group_header]')}. It prints "Connected to AI Core" and ${code(L.rg)}.`,
      go: goSpace, ok: x => pyOk(x, /GenAIHubProxyClient\(/) && pyOk(x, /resource_group_header/) },
    ...(custom ? [
      { t: `Look for the metric ${L.bfclMetric}`, d: `Run SAP's cell with ${code('GET {base_url}/lm/evaluationMetrics')}: it lists the metrics (system and custom) and looks for ${code(L.bfclMetric)}. The first time it is not there.`, go: goSpace, ok: x => sdkApi(x, e => e.m === 'GET' && e.p === '/v2/lm/evaluationMetrics') },
      { t: `Create the custom metric ${L.bfclMetric}`, d: `Run SAP's ${code('custom_metric_body')} cell: ${code('POST /lm/evaluationMetrics')} with an LLM-as-a-judge metric (structured prompt with a rating rubric 5/3/1, evaluation steps and one example) for the scenario ${code('genai-optimizations')}. SAP's judge ${code('gemini-2.5-pro')} is deprecated: write ${code('gemini-3.8-flash')} into ${code('modelConfiguration')}, the version stays 001. 201 prints ${code('CUSTOM_METRIC_ID')}; 409 means it exists and the cell reuses its id.`,
        note: 'The metric belongs to the tenant: it also shows in AI Launchpad › Generative AI Hub › Optimizations › Metrics.', go: goSpace, ok: x => metricOk() && (x.did('eval-metric', e => viaPy(e) && e.name === L.bfclMetric) || sdkApi(x, e => e.p === '/v2/lm/evaluationMetrics' && [201, 409].includes(e.st))) }] : []),
    { t: 'Set the configuration values', d: `Run SAP's configuration cell: ${code('BFCL_DATASET')}, 25 train and 15 test samples, the prompt ${code(L.bfclBase + ':0.0.1')} ("You are a helpful assistant." and ${code('{{?question}}')}), the two models and ${custom ? `${code('METRIC = "custom"')} with ${code('CUSTOM_METRIC_ID')}` : code('METRIC = "JSON_Match"')}, plus the Pydantic classes for the prompt template. SAP's cell names ${code('gpt-4o')} and ${code('gemini-2.5-pro')}, which are deprecated. Set today's models first:${pre(`REFERENCE_MODEL = "gpt-5.4:2026-03-05"\nTARGET_MODELS = {\n    "gemini-3.8-flash:001": "${target}:0.0.1",\n}`)}`,
      note: custom ? `SAP's cell has a fixed ${code('CUSTOM_METRIC_ID')} ("4045e80b-..."): set it to the id from the previous step, or the execution is rejected with "Custom metric ... not found".` : '', go: goSpace, ok: x => pyOk(x, /TARGET_MODELS\s*=/) && (!custom || pyOk(x, /CUSTOM_METRIC_ID\s*=/)) },
    { t: 'Load and normalize the dataset', d: `Run SAP's helper cells (${code('read_bfcl_file')}, ${code('normalize_bfcl_tool')}, ${code('union_bfcl_tools')}, ${code('detect_tool_key')}, ${code('build_golden')}) and then ${code('train_goldens, test_goldens, tools = load_bfcl_dataset(dataset_path, N_TRAIN_SAMPLES, N_TEST_SAMPLES)')}. A golden is ${code('{"fields": {"question": ...}, "answer": "<JSON object string>"}')}: the optimizer compares the model's JSON with ${code('answer')}.`,
      note: kind === 'json' ? `This tutorial never defines ${code('load_bfcl_dataset')} (the response formatting tutorial does). Add it before the loading cell:${pre(LOAD_FN)}` : `${code('build_golden')} turns floats into strings (${code('84.5')} becomes ${code('"84.5"')}) because the optimizer compares text. The tool names lose their dots (${code('weather.forecast')} › ${code('weather_forecast')}).`,
      go: goSpace, ok: x => pyOk(x, /=\s*load_bfcl_dataset\(/) },
    ...(kind === 'rf' ? [{ t: 'Build the JSON Schema from the tools', d: `Run SAP's ${code('build_tool_call_json_schema(tools)')} cell: one property per tool (its arguments as an object), ${code('minProperties: 1')}. The comparison at the end passes it as ${code('ResponseFormatJsonSchema(name="tool_call_response", schema=tool_call_schema)')}.`,
      note: `Response formatting has three modes: ${code('text')}, ${code('json_object')} (any valid JSON) and ${code('json_schema')} (JSON that follows your schema). It constrains the output at the API level; prompt optimization improves the wording. Together they are SAP's "defense in depth".`, go: goSpace, ok: x => pyOk(x, /tool_call_schema\s*=\s*build_tool_call_json_schema/) }] : []),
    { t: 'Write the four local files', d: `Run SAP's cell that writes ${FOUR.map(code).join(', ')} with ${code('json.dump')}. They appear in ${code(DIRT)} in the Explorer.`, go: goSpace, ok: () => FOUR.every(f => inDir(f)) },
    { t: 'Upload them and register the artifact', d: `Run SAP's ${code('upload_file')} and ${code('get_or_create_artifact')} cells: four ${code('PUT {base_url}/lm/dataset/files/default%2Fdatasets%2Fbfcl-optimizer%2F<file>?overwrite=true')} and an artifact ${m(L.bfclArt)} (kind dataset, URL ${code(L.bfclFolder)}, scenario ${code('genai-optimizations')}).`,
      note: `Every / in the file path must be %2F (${code('quote(full_path, safe="")')} does it). The artifact points to the folder, not a file: the configuration names the files with trainDataset and testDataset.`, go: goSpace, ok: x => FOUR.every(f => osPut(x, f, viaPy)) && (sdkApi(x, e => e.m === 'POST' && e.p === '/v2/lm/artifacts') || sdkApi(x, e => e.m === 'GET' && e.p === '/v2/lm/artifacts')) },
    { t: `Register the base prompt ${L.bfclBase}`, d: `Run SAP's ${code('push_prompt')} cell: ${code('POST {base_url}/lm/promptTemplates')} with name ${code(L.bfclBase)}, version 0.0.1, scenario ${code('genai-optimizations')} and ${code('spec')} = the Pydantic template (${code('prompt.model_dump()')}).`, go: goSpace, ok: x => tplIs(L.bfclBase) && sdkApi(x, e => e.m === 'POST' && e.p === '/v2/lm/promptTemplates') },
    { t: 'Create the configuration and run it', d: `Run SAP's ${code('create_config')} cell (${code(L.bfclCfg)}: 15 parameter bindings, among them ${custom ? `${code('optimizationMetric = custom')} and ${code('customMetricId')}` : code('optimizationMetric = JSON_Match')}, ${code('trainDataset = bfcl_train.json')} and ${code('testDataset = bfcl_test.json')}; input artifact ${code('prompt-data')}) and then ${code('client.ai_core_client.execution.create(...)')}.`,
      note: `The cell reuses a configuration with exactly the same parameters. ${custom ? `SAP's quiz says customMetricId and optimizationMetric exclude each other; the Python code sends both ("custom" and the id): MyBTP accepts both ways.` : 'In MyBTP the run takes about 20 seconds.'}`, go: goSpace, ok: x => evalEx(x, e => viaPy(e) && e.kind === 'optimization' && e.file === 'bfcl_train.json' && !!e.custom === custom) },
    { t: 'Watch it until COMPLETED', d: `Run SAP's polling loop (${code('execution.get')} every 30 seconds; in MyBTP a sleep waits at most 2 seconds). The status goes UNKNOWN › PENDING › RUNNING › COMPLETED. If it ends DEAD, the loop prints the logs (${code('execution.get_logs')}).`, go: goSpace, ok: () => bfclJob(custom) },
    { t: `Retrieve ${target}`, d: `Run the cells that list ${code('GET {base_url}/lm/promptTemplates')} and read the optimized template by its id. Its system prompt now explains the JSON tool-call format, lists the tools and gives an example${custom ? ', and asks for city and country in locations (the judge rewarded complete answers)' : ''}.`,
      note: 'The same template is in AI Launchpad › Generative AI Hub › Prompt Management, and the scores before and after are in Optimizations › Runs.', go: goSpace, ok: x => tplIs(...targets) && sdkApi(x, e => e.m === 'GET' && /^\/v2\/lm\/promptTemplates/.test(e.p)) },
    { t: 'Compare base and optimized prompt', d: `Put the deployment URL of the orchestration deployment into ${code('ORCHESTRATION_DEPLOYMENT_URL')} and run SAP's comparison cell (${code('OrchestrationService')}; write ${code('model_name="gemini-3.8-flash"')} into the first line of ${code('compare_prompts')}): ${code('compare_prompts("What is the weather in Tokyo for the next 3 days in celsius?")')} and the other questions. The base prompt answers in prose ("invalid JSON"), the optimized one with ${code('{"weather_forecast": {...}}')}: "Optimization WIN".`,
      note: `Leave ${code('ORCHESTRATION_DEPLOYMENT_URL')} empty and the service fails: it has no deployment to call. Take the URL from step 2 (it ends with /v2/inference/deployments/<id>).`, go: goSpace,
      ok: x => orchV(x, viaPy, e => e.toolPrompt && e.json) && orchV(x, viaPy, e => !e.toolPrompt && !e.json) },
    ...(kind === 'rf' ? [{ t: 'Optimized prompt with and without response_format', d: `Run SAP's last cell: the optimized prompt once with ${code('use_response_format=False')} and once with ${code('True')}. With the schema the answer has exactly the schema's shape (single values instead of one-element lists), guaranteed by the API.`, go: goSpace,
      ok: x => orchV(x, viaPy, e => e.rf === 'json_schema' && e.json) }] : []),
    ...(custom ? [{ t: 'Compare with JSON_Match', d: `SAP's step "Compare the custom metric against JSON_Match": run the configuration cell again with ${code('METRIC = "JSON_Match"')}, ${code('customMetricId')} ${code('none')} and another target name (for example ${code(L.bfclOpt + ':0.0.1')}), then the execution. Compare the two optimized prompts: the judge metric gives fuller arguments ("Tokyo, Japan"), JSON_Match the shortest exact match.`,
      note: 'If you did the tutorial "Prompt Optimization with Tool Calling", its run counts here.', go: goSpace, ok: () => bfclJob(false) }] : []),
  ]; };
  const toolBruno = kind => { const custom = kind === 'custom'; const target = custom ? L.bfclOptC : L.bfclOpt; const targets = targetsOf(custom); const F13 = n => code('13_prompt_optimization_tools / ' + n); return [
    S_KEY, S_ORCHD, S_OSD,
    { t: 'Add the requests and get a token', d: `Open the <b>API Client</b> and choose <b>Collections ⋯ › Add the MyBTP sample: SAP AI Core</b>: folder ${code('13_prompt_optimization_tools')} has the requests of this tutorial. In <b>⋯ › Environments…</b> choose ${code('mybtp-practice')}, <b>Fill from a service key</b> with ${m(L.aicoreKey)}, check ${code('eval_resource_group')} = ${m(L.rg)}, set ${code('deployment_url')} to the deployment URL of the orchestration deployment, <b>Save and Activate</b>, and send ${code('get_token')}.`,
      note: 'SAP uses Bruno; the MyBTP API Client imports Bruno collections and runs their scripts (bru.setEnvVar stores the ids that later requests use).', go: APIC, ok: x => x.did('apic-import', e => e.requests > 10) && K.sent(x, e => /oauth\/token/.test(e.url)) },
    { t: 'Get the four files', d: `SAP makes Bruno users run the Python notebook up to "Local files written." for these files. You can do that (Python path of this exercise), or download MyBTP's ready-made versions, made the same way from ${SM(L.bfclFile)}: ${FOUR.map(SM).join(', ')}.`, go: APIC, manual: true },
    { t: 'Upload the four files', d: `Send ${['upload_train', 'upload_test', 'upload_tools', 'upload_prompt_template'].map(F13).join(', ')}: each one under <b>Body › File / Binary › Choose File</b> with its file. The path ${code('default%2Fdatasets%2Fbfcl-optimizer%2F<file>')} has every / encoded.`, go: APIC, ok: x => FOUR.every(f => osPut(x, f, isCl)) },
    { t: 'Register the artifact and the base prompt', d: `Send ${F13('register_artifact')} (${m(L.bfclArt)}, ${code(L.bfclFolder)}; the script stores ${code('bfcl_artifact_id')}) and ${F13('create_prompt_template')} (${code(L.bfclBase)} 0.0.1).`, go: APIC, ok: x => apiCl(x, e => e.m === 'POST' && e.p === '/v2/lm/artifacts') && tplIs(L.bfclBase) && apiCl(x, e => e.m === 'POST' && e.p === '/v2/lm/promptTemplates') },
    ...(custom ? [{ t: `Create the metric ${L.bfclMetric}`, d: `Send ${F13('get_metrics')} to see the metrics, then ${F13('create_custom_metric')} (SAP's body with today's judge: LLM-as-a-judge with gemini-3.8-flash, rubric 5/3/1, evaluation steps, one example). The script stores ${code('custom_metric_id')}; a 409 means it exists: copy its id from ${code('get_metrics')} into the environment.`, go: APIC,
      ok: x => metricOk() && (x.did('eval-metric', e => isCl(e) && e.name === L.bfclMetric) || apiCl(x, e => e.p === '/v2/lm/evaluationMetrics')) }] : []),
    { t: 'Create the configuration and the execution', d: `Send ${F13(custom ? 'create_configuration_custom' : 'create_configuration')} (${custom ? `${code('customMetricId')} = ${code('{{custom_metric_id}}')}, no optimizationMetric, target ${code(target + ':0.0.1')}` : `${code('optimizationMetric')} JSON_Match, target ${code(target + ':0.0.1')}`}, trainDataset and testDataset, input artifact ${code('prompt-data')}), then ${F13('create_execution')}.`, go: APIC,
      ok: x => evalEx(x, e => isCl(e) && e.kind === 'optimization' && e.file === 'bfcl_train.json' && !!e.custom === custom) },
    { t: 'Follow the execution', d: `Send ${F13('get_execution')} until ${code('status')} is COMPLETED (about 20 seconds).`, go: APIC, ok: x => bfclJob(custom) && apiCl(x, e => /^\/v2\/lm\/executions\/[^/]+$/.test(e.p)) },
    { t: `Read ${target}`, d: `Send ${F13('list_prompt_templates')}, copy the id of ${code(target)} into ${F13('get_prompt_template')} and send it. Copy the system prompt from ${code('spec.template')}.`, go: APIC, ok: x => tplIs(...targets) && apiCl(x, e => /^\/v2\/lm\/promptTemplates\/[^/]+$/.test(e.p)) },
    { t: 'Compare base and optimized prompt', d: `Send ${F13('completion_base')} (system "You are a helpful assistant.": prose), then paste the optimized system prompt into ${F13('completion_optimized')} and send it: a JSON object keyed by tool name. Both use the v1 ${code('/completion')} body: the messages are in ${code('orchestration_config › module_configurations › templating_module_config')}.`, go: APIC,
      ok: x => orchV(x, isCl, e => e.toolPrompt && e.json) && orchV(x, isCl, e => !e.toolPrompt && !e.json) },
    ...(kind === 'rf' ? [{ t: 'Add response_format', d: `Paste the optimized prompt into ${F13('completion_response_format')} too and send it: ${code('response_format')} (type ${code('json_schema')}) in the templating module makes the answer follow the tool schema.`, go: APIC, ok: x => orchV(x, isCl, e => e.rf === 'json_schema' && e.json) }] : []),
  ]; };
  const toolUse = kind => { const custom = kind === 'custom'; return [['Dataset', `${m(L.bfclFile)} (MyBTP practice data in the BFCL v3 format) › ${FOUR.map(m).join(', ')}`], ['Dataset folder and artifact', `${m(L.bfclFolder)} (object store secret ${m(L.os)}), artifact ${m(L.bfclArt)}`],
    ['Prompts', `${m(L.bfclBase + ':0.0.1')} › optimized ${m((custom ? L.bfclOptC : L.bfclOpt) + ':0.0.1')} (scenario genai-optimizations)`], ['Configuration', `${m(L.bfclCfg)}: reference gpt-5.4:2026-03-05, target gemini-3.8-flash:001, metric ${custom ? m(L.bfclMetric) + ' 1.0.0 (custom)' : m('JSON_Match')}`],
    ['Notebook', `${m({ json: 'bfcl-tool-calling.ipynb', rf: 'bfcl-response-format.ipynb', custom: 'bfcl-custom-metric.ipynb' }[kind])} in ${m(DIRT)}`], ['Resource group and orchestration', `${m(L.rg)}, its running orchestration deployment`], ['API Client', `folder ${m('13_prompt_optimization_tools')}, environment ${m('mybtp-practice')}`]]; };
  const TOOL_INTRO = `A vague system prompt makes a model answer tool-calling questions in prose. Prompt optimization rewrites the prompt for a target model until its JSON tool calls match the golden answers of your dataset. MyBTP's dataset is practice data in the BFCL format (SAP's tutorials use the Berkeley file, which they do not ship), and the practice optimizer writes the improved prompt into the prompt registry like the real one.`;
  PR.tut('prompt-optimization-tool-calling', {
    about: 'Optimize a tool-calling prompt for Gemini 3.8 Flash with SAP AI Core: normalize a BFCL dataset into goldens, upload four files to the dataset storage, run the genai-optimizations executable with JSON_Match and compare base and optimized prompt through orchestration.',
    learn: ['How BFCL samples become optimizer goldens (fields and answer)', 'How the dataset API, the artifact, the prompt registry and the configuration fit together', 'Why the optimized prompt returns JSON tool calls while the base prompt answers in prose'],
    intro: TOOL_INTRO, use: toolUse('json'),
    paths: { py: { label: 'Python (SAP\'s notebook code)', steps: toolPy('json') }, bruno: { label: 'Bruno (MyBTP API Client)', steps: toolBruno('json') } },
  });
  PR.tut('prompt-optimization-tool-calling-response-formatting', {
    about: 'The tool-calling optimization again, now paired with response formatting: build a JSON Schema from the tools and see how json_schema guarantees the shape that the optimized prompt asks for.',
    learn: ['The response_format modes text, json_object and json_schema', 'How to derive a tool-call JSON Schema from tool definitions', 'Why prompt optimization and response formatting together are "defense in depth"'],
    intro: TOOL_INTRO + ` If you did "Prompt Optimization with Tool Calling", the dataset, artifact, base prompt and optimized prompt can be reused: those steps are ticked off.`, use: toolUse('rf'),
    paths: { py: { label: 'Python (SAP\'s notebook code)', steps: toolPy('rf') }, bruno: { label: 'Bruno (MyBTP API Client)', steps: toolBruno('rf') } },
  });
  PR.tut('prompt-optimization-custom-metric', {
    about: 'Create your own LLM-as-a-judge metric (tool-call-accuracy) with the AI Core API and let the prompt optimizer use it instead of JSON_Match for the tool-calling dataset.',
    learn: ['How a custom evaluation metric is defined: judge model, rubric, evaluation steps, examples', 'How customMetricId plugs it into an optimization run', 'How the judge metric changes the optimized prompt compared to JSON_Match'],
    intro: TOOL_INTRO, use: toolUse('custom'),
    paths: { py: { label: 'Python (SAP\'s notebook code)', steps: toolPy('custom') }, bruno: { label: 'Bruno (MyBTP API Client)', steps: toolBruno('custom') } },
  });
  /* ===================== Batch 4: inference observability and batch consumption (SAP's Bruno collections) ===================== */
  Object.assign(L, { obsCol: 'FeedbackService Test', obsSecret: 'inference-observability', obsPrefix: 'testing', obsLabel: 'ext.ai.sap.com/medium', batchCol: 'SAP AI Core - Batch Consumption', batchSecret: 'batch-consumption',
    batchIn: 'ai://batch-consumption/batch_input/', batchOut: 'ai://batch-consumption/batch_output/', batchModel: 'gpt-5-mini' });
  const BATCH_LINES = {"text": ["{\"custom_id\": \"request-1\", \"method\": \"POST\", \"url\": \"/v1/chat/completions\", \"body\": {\"model\": \"gpt-5-mini\", \"messages\": [{\"role\": \"system\", \"content\": \"You are a helpful assistant\"}, {\"role\": \"user\", \"content\": \"What is SAP AI Core and what are its key capabilities?\"}]}}", "{\"custom_id\": \"request-2\", \"method\": \"POST\", \"url\": \"/v1/chat/completions\", \"body\": {\"model\": \"gpt-5-mini\", \"messages\": [{\"role\": \"system\", \"content\": \"You are a helpful assistant\"}, {\"role\": \"user\", \"content\": \"What is Agentic AI and how does it differ from traditional AI systems?\"}]}}", "{\"custom_id\": \"request-3\", \"method\": \"POST\", \"url\": \"/v1/chat/completions\", \"body\": {\"model\": \"gpt-5-mini\", \"messages\": [{\"role\": \"system\", \"content\": \"You are a helpful assistant\"}, {\"role\": \"user\", \"content\": \"Given the following context about a facility management company:\\n---\\n Facility Solutions manages over 500 commercial buildings across 12 cities. Their services include HVAC maintenance, cleaning, security, and emergency repairs. They receive an average of 200 service requests daily and prioritise them based on urgency and SLA levels.\\n---\\nBased on this context, what AI use cases would be most valuable to implement?\"}]}}"], "mixed": ["{\"custom_id\": \"request-1\", \"method\": \"POST\", \"url\": \"/v1/chat/completions\", \"body\": {\"model\": \"gpt-5-mini\", \"messages\": [{\"role\": \"system\", \"content\": \"You are a helpful assistant\"}, {\"role\": \"user\", \"content\": \"Analyse the following customer review and return a JSON with keys: \\\"sentiment\\\" (`positive`, `neutral`, `negative`), \\\"category\\\" (`product_quality`, `delivery`, `customer_service`, `pricing`, `general`), and \\\"summary\\\" (one sentence). Return only a valid compact JSON string.\\n\\nReview:\\n---\\nI recently purchased the wireless headphones and I am extremely satisfied with the sound quality. The noise cancellation works brilliantly, battery life lasts a full day, and delivery was prompt. Highly recommend!\\n---\"}]}}", "{\"custom_id\": \"request-2\", \"method\": \"POST\", \"url\": \"/v1/chat/completions\", \"body\": {\"model\": \"gpt-5-mini\", \"messages\": [{\"role\": \"system\", \"content\": \"You are a helpful assistant\"}, {\"role\": \"user\", \"content\": [{\"type\": \"text\", \"text\": \"This is a product image from our retail catalogue. Describe the product, its appearance, colour, and whether the image quality is suitable for a product listing.\"}, {\"type\": \"image_url\", \"image_url\": {\"url\": \"data:image/png;base64,<base64_encoded_product_image>\"}}]}], \"max_completion_tokens\": 2000}}", "{\"custom_id\": \"request-3\", \"method\": \"POST\", \"url\": \"/v1/chat/completions\", \"body\": {\"model\": \"gpt-5-mini\", \"messages\": [{\"role\": \"system\", \"content\": \"You are a helpful assistant\"}, {\"role\": \"user\", \"content\": [{\"type\": \"text\", \"text\": \"This is a product image from our online catalogue. Describe the product, its key visual attributes, and whether it appears suitable for a retail product listing.\"}, {\"type\": \"image_url\", \"image_url\": {\"url\": \"https://your-public-cdn.com/product-image.png\", \"detail\": \"high\"}}]}], \"max_completion_tokens\": 2000}}", "{\"custom_id\": \"request-4\", \"method\": \"POST\", \"url\": \"/v1/chat/completions\", \"body\": {\"model\": \"gpt-5-mini\", \"messages\": [{\"role\": \"system\", \"content\": \"You are a helpful assistant\"}, {\"role\": \"user\", \"content\": \"Extract the product details from the following description:\\n---\\nProduct: UltraSound Pro Wireless Headphones. Premium over-ear headphones with 40-hour battery life and active noise cancellation. Available in Midnight Black and Arctic White. Currently in stock. Rated 4.7 out of 5 by over 2,300 customers. Price: $149.99.\\n---\"}], \"response_format\": {\"type\": \"json_schema\", \"json_schema\": {\"name\": \"ProductDetailsResponse\", \"strict\": true, \"schema\": {\"type\": \"object\", \"properties\": {\"product_name\": {\"type\": \"string\"}, \"category\": {\"type\": \"string\"}, \"price\": {\"type\": \"string\"}, \"availability\": {\"type\": \"string\"}, \"rating\": {\"type\": \"string\"}}, \"required\": [\"product_name\", \"category\", \"price\", \"availability\", \"rating\"], \"additionalProperties\": false}}}}}"]};
  if (K.addSample) { K.addSample('input-batch-text.jsonl', () => BATCH_LINES.text.join('\n') + '\n'); K.addSample('input-batch-mixed.jsonl', () => BATCH_LINES.mixed.join('\n') + '\n'); }
  const colOf = n => ((S.apic || {}).cols || []).filter(c => c.name === n).pop();
  const envVal = (c, n) => { const e = c && c.envs.find(y => y.uid === c.env); const v = e && e.variables.find(y => y.name === n && y.enabled !== false); return v ? String(v.value || '') : ''; };
  const osSec = n => (AI().osSecrets || []).find(s => s.name === n && (s.rg || 'default') === L.rg);
  const sentIn = (x, col, name, f) => K.sent(x, e => e.col === col && e.name === name && (!f || f(e)));
  const OBS = n => code(n); const BAT = n => code(n);
  const S_OPEN = (col, menu, envName, vars) => ({ t: 'Open the collection and get a token', d: `Open the <b>API Client</b>, <b>Collections ⋯ › Open SAP's sample: ${menu}</b> (or <b>Open Collection (Bruno folder)</b> with the folder from SAP's GitHub repository). It is SAP's collection as it is: ${m(col)}. Open <b>⋯ › Environments…</b>, environment ${code(envName)}, choose <b>Fill from a service key</b> with ${m(L.aicoreKey)}, check ${vars}, then <b>Save and Activate</b>. Send ${code(col === L.obsCol ? 'Get token' : 'Get Token')}: its script stores the token.`,
    go: APIC, ok: x => x.did('apic-import', e => e.name === col) && sentIn(x, col, col === L.obsCol ? 'Get token' : 'Get Token') });
  const S_SECRET = (col, name, body, prefix) => ({ t: `Create the object store secret ${name}`, d: `In ${code(col === L.obsCol ? 'Create object store secret' : 'Create Object Store Secret')} replace the placeholders of the body: ${body}. Send it (200, "secret has been created"). A second send answers 409: the secret exists.`,
    note: `MyBTP's S3 has no real keys: any base64 text for AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY works. The bucket ${m(L.bucket)} is MyBTP's practice bucket${prefix ? `; files go under the path prefix ${code(prefix)}` : ''}. In AI Launchpad the secret shows under <b>SAP AI Core Administration › Object Store Secrets</b> of ${m(L.rg)}.`,
    go: APIC, ok: () => { const s = osSec(name); return !!s && /^s3$/i.test(s.type || 'S3') && s.bucket === L.bucket; } });

  /* ---------- inference observability ---------- */
  const obsSent = (x, name, f) => sentIn(x, L.obsCol, name, f);
  const OBS_STEPS = [S_KEY,
    S_OPEN(L.obsCol, 'Inference Observability', 'credentials', `${code('resource_group')} = ${m(L.rg)} and ${code('ai_api_url')}: it must end with ${code('/v2')} (SAP's requests write ${code('{{ai_api_url}}/admin/...')}). Fill from a service key also adds ${code('AI_API')} and ${code('resource-group')}: SAP's requests use those names too, but its environment does not define them`),
    S_SECRET(L.obsCol, L.obsSecret, `${code('"bucket": "' + L.bucket + '"')} (keep the name ${code(L.obsSecret)}, endpoint, region ${code('eu-central-1')} and path prefix ${code(L.obsPrefix)})`, L.obsPrefix),
    { t: 'Deploy the orchestration service', d: `Send ${OBS('Create orchestration service configuration')} (${code('orchestration-config')}, scenario and executable ${code('orchestration')}), put its id into the body of ${OBS('Deploy orchestration service')} in place of ${code('<CONFIGURATION_ID>')} and send it, then ${OBS('Check deployment status')} until it is RUNNING: its script stores ${code('deploymentUrl')}.`,
      note: `SAP's script after the configuration waits for status 200, but the API answers 201: configurationId stays empty, so copy the id by hand. If you already have a running orchestration deployment in ${m(L.rg)}, you can skip this and set ${code('deploymentUrl')} to its URL (it ends with /v2/inference/deployments/&lt;id&gt;).`,
      go: APIC, ok: () => { const c = colOf(L.obsCol); const u = envVal(c, 'deploymentUrl'); const id = (u.match(/\/inference\/deployments\/([^/]+)$/) || [])[1]; const d = id && (AI().deployments || []).find(y => y.id === id && y.rg === L.rg); return !!d && d.status === 'RUNNING' && (cfgOf(d) || {}).scenario === 'orchestration'; } },
    { t: 'Call orchestration with observability on', d: `Send ${OBS('Call orchestration service')}. Look at its headers: ${code('ai-inference-observability-persistence-mode: full')}, ${code('ai-inference-observability-labels: ext.ai.sap.com/test=true')} and ${code('ai-object-store-secret-name: ' + L.obsSecret)}. The answer has the response header ${code('ai-inference-id')}; the script stores it as ${code('inferenceId')}.`,
      note: `Without the persistence-mode header nothing is recorded. Mode ${code('full')} needs the object store secret (only S3 works) and stores request, response and feedback there; mode ${code('metadata')} keeps only the numbers.`,
      go: APIC, ok: x => x.did('obs-record', e => e.mode === 'full' && e.secret === L.obsSecret && e.source === 'orchestration') },
    { t: 'Retrieve the inference', d: `Send ${OBS('Retrieve one inference')} (${code('GET {{AI_API}}/observability/inferences/{{inferenceId}}')}): model, ${code('inputTokens')}, ${code('outputTokens')}, ${code('latency')} and, in full mode, the request and response. Then ${OBS('Retrieve all inferences')} for every recorded inference of the resource group.`,
      go: APIC, ok: x => apiCl(x, e => e.m === 'GET' && /^\/v2\/observability\/inferences\/[^/]+$/.test(e.p)) && x.did('obs-list', e => !e.sel.length && e.count > 0) },
    { t: 'Give feedback', d: `Send ${OBS('Post feedback to an inference')} with ${code('[{"content": {"stars": 5}}]')} (202, "feedback stored."), then ${OBS('Get inference feedback')}. Add a second entry, for example ${code('[{"content": "This was a good response"}]')}: an inference keeps all of them.`,
      note: 'Feedback works only for inferences recorded in full mode: for a metadata inference the API answers 400.', go: APIC, ok: x => x.did('obs-feedback') && apiCl(x, e => e.m === 'GET' && /\/feedback$/.test(e.p)) },
    { t: 'Label and filter', d: `Send ${OBS('Post labels to an inference')} (${code(`[{"key": "${L.obsLabel}", "value": "Mobile"}]`)}, 201), then ${OBS('Retrieve all inferences with label')} (${code(`?labelSelector=${L.obsLabel}=Mobile`)}): only labelled inferences come back.`,
      note: `Keys must start with ${code('ext.ai.sap.com/')}, an inference takes at most 16 labels, keys and values at most 64 characters. Values are case-sensitive: SAP's text posts "mobile" but filters "Mobile", which finds nothing.`,
      go: APIC, ok: x => x.did('obs-label', e => e.labels.some(l => l.startsWith(L.obsLabel + '='))) && x.did('obs-list', e => e.sel.some(s => s.startsWith(L.obsLabel + '=')) && e.count > 0) },
    { t: 'Try the metadata mode', d: `In ${OBS('Call orchestration service')} change the header ${code('ai-inference-observability-persistence-mode')} to ${code('metadata')} and send it again. Retrieve that inference: no request and response, and feedback is refused.`, go: APIC, ok: x => x.did('obs-record', e => e.mode === 'metadata') },
    { t: 'Clean up', d: `Send ${OBS('Post a delete request')} (${code('labelSelectors')} ${code(L.obsLabel)} = Mobile; 202 with an id, stored as ${code('deleteRequestId')}), then ${OBS('Retrieve all delete requests')} and ${OBS('Get a single delete Request')} until it is COMPLETED. ${OBS('Retrieve all inferences')} no longer lists the labelled ones.`,
      note: `Only the metadata is deleted: request, response and feedback stay in the S3 bucket (${code(L.obsPrefix + '/inference-observability/...')}).`, go: APIC, ok: x => x.did('obs-delete') && apiCl(x, e => e.m === 'GET' && /^\/v2\/observability\/inferencesDeleteRequests\/[^/]+$/.test(e.p)) },
  ];
  PR.tut('ai-core-genaihub-inference-observability', {
    about: 'Record inferences of an orchestration deployment with the observability headers, read them back with tokens and latency, add feedback and labels, filter by label and clean up with a delete request, using SAP\'s own Bruno collection.',
    learn: ['Which headers switch inference observability on, and the difference between full and metadata mode', 'How the ai-inference-id connects retrieval, feedback and labels', 'Why full mode needs an S3 object store secret, and what a delete request removes'],
    intro: 'Inference observability turns a deployment from a black box into something you can audit: every request sent with the observability headers is recorded with its model, tokens and latency, and in full mode with the whole request and response. You then attach feedback and labels and query by label.',
    use: [['Collection', `SAP's ${m(L.obsCol)} (opened in the API Client), environment ${m('credentials')}`], ['Resource group', m(L.rg)], ['Object store secret', `${m(L.obsSecret)}: S3, bucket ${m(L.bucket)}, path prefix ${m(L.obsPrefix)}`], ['Orchestration', `configuration ${m('orchestration-config')} and its deployment (or your running one)`], ['Label', `${m(L.obsLabel)} = ${m('Mobile')}`]],
    paths: { bruno: { label: "Bruno (SAP's collection in the API Client)", steps: OBS_STEPS } },
  });

  /* ---------- batch consumption ---------- */
  const batchDone = (x, f) => x.did('batch-done', e => !f || f(e));
  const F14 = n => code('14_batch_consumption / ' + n);
  const BATCH_STEPS = [S_KEY,
    S_OPEN(L.batchCol, 'Batch Consumption', 'SAP-AI-Core', `${code('RESOURCE_GROUP')} = ${m(L.rg)}. Fill from a service key also adds ${code('AI_AUTH_URL')}: SAP's Get Token request uses that name, while its environment calls it ${code('AUTH_URL')}`),
    S_SECRET(L.batchCol, L.batchSecret, `${code('"name": "' + L.batchSecret + '"')} (SAP's file says ${code('default')}, the tutorial ${code(L.batchSecret)}), ${code('"bucket": "' + L.bucket + '"')}, ${code('"endpoint": "s3.eu-central-1.amazonaws.com"')}, ${code('"region": "eu-central-1"')}`),
    { t: 'Get the input files', d: `Download SAP's two example files: ${SM('input-batch-text.jsonl')} (three text requests) and ${SM('input-batch-mixed.jsonl')} (text, base64 image, image URL and structured output). One JSON object per line: ${code('custom_id')}, ${code('method')} POST, ${code('url')} /v1/chat/completions and ${code('body')} with ${code('model')} ${m(L.batchModel)} and ${code('messages')}.`, note: `SAP's files name ${code('gpt-4.1')}, which is deprecated; these copies name ${code(L.batchModel)}. A GPT-5 model takes ${code('max_completion_tokens')} instead of ${code('max_tokens')}, and the tokens it thinks with count, too.`, go: APIC, manual: true },
    { t: 'Upload them to the object store', d: `SAP leaves the upload to you (any S3 tool). In MyBTP use AI Core's dataset API: <b>Collections ⋯ › Add the MyBTP sample: SAP AI Core</b>, environment ${code('mybtp-practice')} (Fill from a service key, Save and Activate, ${code('get_token')}), then ${F14('upload_input_text')} and ${F14('upload_input_mixed')}, each with its file under <b>Body › File / Binary</b>.`,
      note: `They become ${code(L.batchIn + 'input-batch-text.jsonl')} and ${code(L.batchIn + 'input-batch-mixed.jsonl')}: ai://&lt;secret&gt;/&lt;path&gt;, the URI form the batch service reads.`,
      go: APIC, ok: x => ['input-batch-text.jsonl', 'input-batch-mixed.jsonl'].every(f => x.did('os-put', e => decodeURIComponent(e.url || '') === L.batchIn + f)) },
    { t: 'Create the batch job', d: `In ${BAT('Create Batch Job')} (folder 03 - Batch Job) set ${code('input.uri')} to ${code(L.batchIn + 'input-batch-text.jsonl')} and ${code('output.uri')} to ${code(L.batchOut)}, keep ${code('type')} llm-native and ${code('spec')} azure-openai / ${m(L.batchModel)}. Send it: 201, status PENDING; the script stores ${code('BATCH_ID')}.`,
      note: `output.uri must end with /, spec.model must be the model of every line, and only llm-native and azure-openai exist. Orchestration is not supported by batch jobs.`, go: APIC, ok: x => x.did('batch-create', e => e.input === L.batchIn + 'input-batch-text.jsonl' && e.output === L.batchOut) },
    { t: 'Follow the status', d: `Send ${BAT('Check Batch Status')} again and again: PENDING › PREPARING_INPUT › INPUT_PREPARED › IN_PROGRESS › PREPARING_OUTPUT › COMPLETED (about 15 seconds in MyBTP; minutes to hours in SAP AI Core).`, go: APIC, ok: x => x.did('batch-status', e => e.status === 'COMPLETED') },
    { t: 'Read the output', d: `In the MyBTP sample environment set ${code('batch_id')} to the job id and send ${F14('get_output')}: ${code(L.batchOut + '<batch id>/output.jsonl')}, one line per request with ${code('custom_id')}, ${code('response.body.choices')} and ${code('response.status_code')}. Match lines by custom_id: the order is not guaranteed.`, go: APIC,
      ok: x => apiCl(x, e => e.m === 'GET' && /batch_output.*output\.jsonl$/.test(decodeURIComponent(e.p))) },
    { t: 'Run example 2 (mixed input)', d: `Create a second job with ${code('input.uri')} ${code(L.batchIn + 'input-batch-mixed.jsonl')}, wait until COMPLETED and read its output (and ${F14('get_errors')}). request-4 answers JSON that follows its ${code('response_format')} schema.`,
      note: `SAP's file keeps two placeholders: ${code('<base64_encoded_product_image>')} and ${code('https://your-public-cdn.com/product-image.png')}. Those lines come back with status_code 400 and land in error.jsonl, although the job is COMPLETED. Put a real data:image/png;base64 URL in request-2 for a 200.`,
      go: APIC, ok: x => batchDone(x, e => e.input === L.batchIn + 'input-batch-mixed.jsonl') },
    { t: 'Manage the jobs', d: `Send ${BAT('Get Batch Details')} and ${BAT('List Batch Jobs')} (folder 04). Create one more job and send ${BAT('Cancel Batch Job')} while it runs: it ends CANCELLED. Finally ${BAT('Delete Batch Job')}.`,
      note: 'Only COMPLETED, FAILED or CANCELLED jobs can be deleted, and deleting removes only the job record: the output files stay in the bucket.', go: APIC, ok: x => x.did('batch-cancel') && x.did('batch-delete') && sentIn(x, L.batchCol, 'List Batch Jobs') },
  ];
  PR.tut('ai-core-genaihub-batch-consumption', {
    about: 'Process many chat completions at once: put a JSONL file of requests into the object store, submit an llm-native batch job for GPT-5 mini, follow its status and read output.jsonl, with SAP\'s Bruno collection.',
    learn: ['The JSONL request format of a batch file and its limits (same model, unique custom_id, /v1/chat/completions only)', 'How ai:// URIs tie input and output to an object store secret', 'The batch statuses, and why COMPLETED does not mean every line succeeded'],
    intro: 'Batch consumption is for large, non-urgent workloads: you package requests into one JSON Lines file, and SAP AI Core works through them in the background, handles rate limits and retries, and writes all answers to your object store, at a lower price than synchronous calls.',
    use: [['Collection', `SAP's ${m(L.batchCol)} (opened in the API Client), environment ${m('SAP-AI-Core')}; MyBTP sample folder ${m('14_batch_consumption')}`], ['Resource group', m(L.rg)], ['Object store secret', `${m(L.batchSecret)}: S3, bucket ${m(L.bucket)}`], ['Input', `${m(L.batchIn + 'input-batch-text.jsonl')}, ${m(L.batchIn + 'input-batch-mixed.jsonl')}`], ['Output', `${m(L.batchOut)}&lt;batch id&gt;/output.jsonl`], ['Model', `${m(L.batchModel)} (provider azure-openai)`]],
    paths: { bruno: { label: "Bruno (SAP's collection in the API Client)", steps: BATCH_STEPS } },
  });
  /* ===================== Batch 5a: SAP RPT-1 (tabular predictions) ===================== */
  Object.assign(L, { rptModel: 'sap-rpt-1.6', rptCfg: 'sap-rpt-1.6-config', rptXlsx: 'payment-delay-data.xlsx', rptParquet: 'payment_transactions.parquet', rptCol: 'SAP RPT-1 — Payment Transaction Predictions', rptCsv: 'rpt1_predictions.csv' });
  const { S_CREDS, S_NB_DENO, S_ENV, jsOk, jsApi, viaJs } = K;
  const BIN = f => `<a href="practice/sap-rpt/${f}" download="${f}">${f}</a>`;
  const rptDep = () => runningDeps(d => d.rg === L.rg && /^sap-rpt-1/.test((cfgOf(d).params || {}).modelName || '')).length > 0;
  const rptDone = (x, f) => x.did('rpt-predict', e => e.query > 0 && (!f || f(e)));
  const S_RPT_DEPLOY = { t: `Deploy ${L.rptModel}`, d: `In AI Launchpad (connection ${m(L.conn)}, resource group ${m(L.rg)}) open <b>Generative AI Hub › Model Library</b>, search ${code('sap-rpt-1')}, open ${m(L.rptModel)} and choose <b>Deploy</b>. Wait in <b>ML Operations › Deployments</b> until it is <b>Running</b> and copy its <b>Deployment ID</b>.`,
    note: `SAP's tutorial also shows the same with code: a configuration (scenario ${code('foundation-models')}, executable ${code('aicore-sap')}, ${code('modelName = ' + L.rptModel)}) and a deployment from it. SAP's page uses ${code('sap-rpt-1-small')}, which SAP retires on 31 December 2026. ${code(L.rptModel)} takes the same requests, so change only the name in SAP's code.`,
    go: () => go(LPH('models')), ok: () => rptDep() };
  const S_DATA = (dir) => ({ t: `Add ${L.rptXlsx} to the folder`, d: `Download SAP's dataset ${BIN(L.rptXlsx)} (500 payment transactions: 21 columns of customer and invoice data, the targets ${code('Days Late')} and ${code('Risk Score')}; 31 rows hold ${code('[PREDICT]')}). In the Explorer right-click ${code(dir)} › <b>Upload...</b>.`, go: goSpace, ok: () => inDir(L.rptXlsx) });
  const RESULT_NOTE = `Regression (${code('Days Late')}) returns a number and an interval but no confidence; classification (${code('Risk Score')}) returns a label with a confidence between 0 and 1. Only the 31 rows with [PREDICT] come back, matched by ${code('Transaction ID')} (the index column).`;
  const RPT_PY = [S_KEY, S_RPT_DEPLOY, S_SPACE, S_NB('rpt1_python_sdk.ipynb'),
    Object.assign({}, S_PIP(['ai-core-sdk', 'sap-ai-sdk-gen', 'pandas', 'tabulate']), { note: `SAP's install cell leaves out ${code('openpyxl')}, which ${code('pd.read_excel')} needs: the load step stops with an ImportError about openpyxl until you also run ${code('pip install openpyxl')}.` }),
    S_CREDS, S_DATA(L.pyDir),
    { t: 'Connect to SAP AI Core', d: `Run SAP's second cell: it reads ${code('creds.json')}, sets the ${code('AICORE_*')} environment variables (resource group ${code(L.rg)}) and creates ${code('AICoreV2Client')}. ${code('RPTClient')} later reads the same variables.`, go: goSpace, ok: x => pyOk(x, /AICoreV2Client\(/) && pyOk(x, /AICORE_RESOURCE_GROUP/) },
    { t: 'Load the dataset and split the rows', d: `Run ${code("df = pd.read_excel('" + L.rptXlsx + "', dtype=str).fillna('')")} with ${code("INDEX_COLUMN = 'Transaction ID'")}, ${code("TARGET_REG = 'Days Late'")}, ${code("TARGET_CLS = 'Risk Score'")}, then the masks: ${code('context_df')} (both targets known: 469 rows) and ${code('predict_df')} (any target [PREDICT]: 31 rows).`, go: goSpace, ok: x => pyOk(x, /read_excel\(/) && pyOk(x, /predict_mask/) },
    { t: 'Predict both targets in one call', d: `Run the cell with ${code('RPTRequest(prediction_config=PredictionConfig(target_columns=[TargetColumn(..., task_type="regression"), TargetColumn(..., task_type="classification")]), index_column=INDEX_COLUMN, rows=all_rows)')} and ${code('RPTClient().predict(body=body, model_name=RPT_MODEL)')}, with ${code("RPT_MODEL = '" + L.rptModel + "'")} instead of SAP's old name: "Predictions received: 31".`,
      note: `Context rows first, prediction rows after. ${code('RPTClient')} finds the running deployment of the model in the resource group.`, go: goSpace, ok: x => rptDone(x, e => viaPy(e) && e.targets.length === 2) },
    { t: 'Read and export the results', d: `Run the ${code('tabulate')} cell (Transaction ID, Predicted Days Late, Predicted Risk Score, Risk Score Confidence), then ${code("results_df.to_csv('" + L.rptCsv + "', index=False)")}.`, note: RESULT_NOTE, go: goSpace, ok: () => inDir(L.rptCsv) },
    { t: 'Write the table as a Parquet file', d: `This is SAP's step "Prepare the Parquet File". Run ${code('pip install pyarrow')}, then its cell: read the Excel file again without ${code('dtype=str')}, turn ${code('Days Late')} and ${code('Risk Score')} into text with ${code('.astype(str)')} and call ${code('df.to_parquet("' + L.rptParquet + '", index=False)')}. The JavaScript and Bruno ways send this file.`,
      note: `Parquet keeps the type of each column and is much smaller than CSV. A column that mixes numbers with ${code('[PREDICT]')} has no single type, so SAP stores both targets as text.`, go: goSpace, ok: x => pyOk(x, /to_parquet\(/) && inDir(L.rptParquet) },
  ];
  const RPT_JS = [S_KEY, S_RPT_DEPLOY, S_SPACE,
    Object.assign({}, S_ENV, { d: S_ENV.d + ` SAP's RPT notebook also puts ${code('"resourcegroup": "' + L.rg + '"')} and ${code('"deploymentId": "<your deployment id>"')} into that JSON.` }),
    S_NB_DENO('rpt1_javascript_sdk.ipynb'), S_DATA(L.pyDir),
    { t: 'Load the credentials and the RPT client', d: `Run SAP's cells: ${code("import dotenv from 'npm:dotenv'")}, ${code('JSON.parse(process.env.AICORE_SERVICE_KEY!)')} for ${code('RESOURCE_GROUP')} and ${code('DEPLOYMENT_ID')}, then ${code("new RptClient({ modelName: '" + L.rptModel + "', resourceGroup: RESOURCE_GROUP })")} from ${code("npm:@sap-ai-sdk/rpt")}.`,
      note: '@sap-ai-sdk/rpt is a beta package (experimental, not for production).', go: goSpace, ok: x => jsOk(x, /new RptClient\(/) },
    { t: 'Read the Excel file and split the rows', d: `Run ${code("XLSX.read(await Deno.readFile('" + L.rptXlsx + "'), { type: 'buffer' })")} and ${code("XLSX.utils.sheet_to_json(worksheet, { raw: false, defval: '' })")}, then the filters for ${code('contextRows')} and ${code('predictRows')} and ${code('const rows = [...contextRows, ...predictRows]')}.`,
      note: `MyBTP's ${code('npm:xlsx')} stand-in reads SAP's file only (it has no Excel parser).`, go: goSpace, ok: x => jsOk(x, /sheet_to_json/) && jsOk(x, /predictRows/) },
    { t: 'Predict with predictWithoutSchema', d: `Run ${code('client.predictWithoutSchema({ prediction_config: { target_columns: [...] }, index_column: INDEX_COLUMN, rows })')}, then SAP's cell that maps ${code('response.predictions')} into ${code('results')} and prints the table.`, note: RESULT_NOTE, go: goSpace, ok: x => rptDone(x, e => viaJs(e) && !e.parquet) },
    { t: 'Export the CSV', d: `Run ${code('XLSX.utils.json_to_sheet(results)')}, ${code('XLSX.utils.sheet_to_csv(...)')} and ${code("Deno.writeTextFile('" + L.rptCsv + "', csvOutput)")}.`, go: goSpace, ok: () => inDir(L.rptCsv) },
    { t: 'Advanced: predictParquet', d: `Put ${BIN(L.rptParquet)} into the folder too (SAP made it with ${code('generate_parquet.py')}, the Python way ends with the same step) and run SAP's ${code('predictParquet')} cell: ${code("new Blob([await Deno.readFile('" + L.rptParquet + "')], { type: 'application/vnd.apache.parquet' })")} with the same prediction config. The file goes as multipart form data to ${code('/predict_parquet')}.`,
      note: `${code('predictWithSchema(schema, data)')} is the third variant: it declares each column's dtype.`, go: goSpace, ok: x => rptDone(x, e => viaJs(e) && e.parquet) },
  ];
  const rptSent = (x, n, f) => K.sent(x, e => e.col === L.rptCol && e.name === n && (!f || f(e)));
  const RPT_BRUNO = [S_KEY,
    { t: 'Open the collection and get a token', d: `Open the <b>API Client</b>, <b>Collections ⋯ › Open SAP's sample: SAP RPT-1</b> (or <b>Open Collection (Bruno folder)</b> with SAP's folder, including its ${code('data')} folder). In <b>⋯ › Environments…</b> pick ${code('sap-rpt-1-payment-transactions')}, <b>Fill from a service key</b> with ${m(L.aicoreKey)} (${code('baseUrl')} without /v2, ${code('authUrl')} with /oauth/token, ${code('clientId')}, ${code('clientSecret')}, ${code('resourceGroup')} ${m(L.rg)}), <b>Save and Activate</b>, and send ${code('get_token')}: its script stores ${code('bearerToken')}.`,
      go: APIC, ok: x => x.did('apic-import', e => e.name === L.rptCol) && rptSent(x, 'get_token', e => e.status === 200) },
    { t: 'Create the configuration and the deployment', d: `Send ${code('create_configuration')} (${code(L.rptModel)}, executable ${code('aicore-sap')}, scenario ${code('foundation-models')}), copy its id into the body of ${code('create_deployment')} (or into ${code('configurationId')}) and send it. Put the returned id into the environment variable ${code('deploymentId')} and wait until the deployment is Running (AI Launchpad › Deployments).`,
      note: `SAP's text says the scripts store configurationId and deploymentId, but its .bru files have no such scripts: copy both by hand. SAP's own file still names ${code('sap-rpt-1-small')}, MyBTP's copy today's model. A deployment from the Launchpad step works the same.`, go: APIC, ok: () => rptDep() },
    { t: 'Send predict_parquet', d: `Open ${code('predict_parquet')}: <b>Body › Multipart Form</b> has ${code('prediction_config')} (Days Late regression, Risk Score classification), ${code('index_column')} = Transaction ID, ${code('parse_data_types')} = false and ${code('file')} = ${code('@file(./data/' + L.rptParquet + ')')}. Send it: 200 with ${code('metadata')} (22 columns, 31 query rows, 62 predictions) and one entry per Transaction ID.`,
      note: `No Content-Type header: the client sets multipart/form-data with its boundary. If the file part shows "not found", choose ${BIN(L.rptParquet)} with <b>Select File</b>. ` + RESULT_NOTE, go: APIC, ok: x => rptDone(x, e => e.via === 'api-client' && e.parquet) },
  ];
  PR.tut('ai-core-genaihub-sap-rpt-model-usage', {
    about: "Deploy SAP-RPT-1.6 and predict Days Late (regression) and Risk Score (classification) for payment transactions in one call, from Python, JavaScript or SAP's Bruno collection, without training a model.",
    learn: ['How in-context learning on tables works: context rows teach, [PREDICT] rows get filled', 'The request shape: prediction_config.target_columns, index_column, rows (or a parquet file)', 'How to read regression values, classification labels and confidence scores', 'Which rows make a good context: enough of them, every class among them, descriptive column names'],
    docs: [{ t: 'SAP-RPT-1 (limits and best practices)', url: 'https://help.sap.com/docs/sap-ai-core/generative-ai/sap-rpt-1' }, { t: 'SAP-RPT-1.6', url: 'https://help.sap.com/docs/sap-ai-core/generative-ai/sap-rpt-1-6' }],
    intro: 'SAP-RPT-1.6 is a relational pretrained transformer: instead of training a model per question, you send rows of your table. Rows with known values are the context; rows with the placeholder [PREDICT] are predicted from them, several target columns at once. SAP wrote the tutorial for the first version, SAP-RPT-1.',
    use: [['Model', `${m(L.rptModel)} deployed in ${m(L.rg)} (executable aicore-sap, scenario foundation-models)`], ['Dataset', `${m(L.rptXlsx)} (and ${m(L.rptParquet)}) from SAP's sample repository`], ['Columns', `index ${m('Transaction ID')}, targets ${m('Days Late')} (regression) and ${m('Risk Score')} (classification)`],
      ['Notebooks', `${m('rpt1_python_sdk.ipynb')} or ${m('rpt1_javascript_sdk.ipynb')} in ${m(DIRT)} of ${m(L.devSpace)}`], ['API Client', `SAP's collection ${m(L.rptCol)}, environment ${m('sap-rpt-1-payment-transactions')}`], ['Output', m(L.rptCsv)]],
    paths: { py: { label: 'Python SDK (notebook)', steps: RPT_PY }, js: { label: 'JavaScript SDK (Deno notebook)', steps: RPT_JS }, bruno: { label: "Bruno (SAP's collection)", steps: RPT_BRUNO } },
  });

  /* ===================== Batch 5b: Tabular AI orchestration, Prior Labs TabPFN agent ===================== */
  Object.assign(L, { tabPrefix: 'genai-practice', tabModel: 'sap-rpt-1.6-large', tabCol: 'TabularAI', tabEnv: 'test-env1', hdl: 'genai-practice-hdl', hdlPath: '/github-pipeline/used-cars-1m.csv',
    tabNb: 'Tabular_AI_Predictions_With_Context_Registry.ipynb', plDir: 'prior-labs-agent', plModel: 'tabpfn-3.5-plus', plLlm: 'sap/amazon--nova-lite', plScript: 'agent-prior-labs.py' });
  const { hasFile, fileText } = K;
  const TP = L.tabPrefix; const DD = `${TP}-platform-test-dd`, TA = `${TP}-platform-test-ta`, SCM = `${TP}-platform-test-scm`;
  const goHdl = sub => { const i = window.HDL && HDL.inst(L.hdl); go('#/hana-cloud/instances' + (i ? '/' + i.id + (sub || '') : '')); };
  const hdlOk = () => { const i = window.HDL && HDL.inst(L.hdl); return !!(i && HDL.allowed(i, L.rg)); };
  const tabDep = () => runningDeps(d => d.rg === L.rg && cfgOf(d).scenario === 'tabular-orchestration').length > 0;
  const tcrOk = (x, kind, st) => x.did('tcr-put', e => e.kind === kind && e.rg === L.rg) && TCR.states(kind, L.rg).includes(st);
  const tabRun = (x, f) => x.did('tab-predict', e => e.st === 200 && e.rg === L.rg && (!f || f(e)));
  const tabSent = (x, n, f) => K.sent(x, e => e.col === L.tabCol && e.name === n && (!f || f(e)));
  const S_HDL_LOOK = { t: 'Find the data lake and the dataset', d: `Open <b>SAP HANA Cloud Central</b> (MyBTP home › SAP HANA Cloud) and the instance ${m(L.hdl)} (type Data Lake, subaccount ${m('AI-Dev')}). <b>Overview</b> shows its <b>Files REST API Endpoint</b>. Choose <b>Open Data Lake Files</b>, connect with <b>Single Sign-On</b> and look for ${code(L.hdlPath)}: 1,000,000 used cars with 11 columns. The tab <b>File Content</b> shows its first lines.`,
    note: 'This data lake belongs to the practice landscape. <b>Create Instance › SAP HANA Cloud, Data Lake</b> would make one of your own. SAP\'s tutorial uses another endpoint; yours is this one.', go: () => goHdl(), ok: x => x.visited(/^#\/hana-cloud\/(instances|data-lake-files)\/5c1f7a2e/) };
  const S_HDL_AUTH = { t: 'Authorize the resource group in the data lake', d: `The answer of the data destination (PUT and GET) lists two ${code('subjectPatterns')}. In SAP HANA Cloud Central open ${m(L.hdl)} › <b>Manage Configuration</b> › tab <b>Data Lake Files</b> › <b>Authorizations</b>. Choose <b>Add</b> twice: role ${m('user')} in both rows, one of the two patterns in each. Then <b>Review and Save › Save Changes</b>, and wait until the instance is running again.`,
    note: 'This is SAP\'s step "Subject Pattern Configuration in HANA Data Lake". Data lake Files recognizes a client by its certificate. One pattern is the certificate of SAP HANA Cloud, which builds a virtual table on the file, the other one belongs to SAP AI Core. Both are made for your resource group, and both must be authorized.', go: () => goHdl('/manage/files'), ok: () => hdlOk() };
  const TAB_BRUNO = [S_KEY,
    { t: 'Open SAP\'s TabularAI collection', d: `In the <b>API Client</b> choose <b>Collections ⋯ › Open SAP's sample: Tabular AI</b> (or <b>Open Collection (Bruno folder)</b> with SAP's ${code('tab-ai-bruno-collection')}). In <b>⋯ › Environments…</b> pick ${code(L.tabEnv)}, <b>Fill from a service key</b> with ${m(L.aicoreKey)} (clientid, clientsecret, auth_url, ai_api_url), set ${code('test_prefix')} = ${code(TP)}, <b>Save and Activate</b>. Send ${code('GET Bearer Token')}: its script stores ${code('bearer_token')}.`,
      note: `The model of the predictions is a variable of the folder ${code('3. Tabular Orchestration')}: <b>⋯ › Settings</b> of the folder shows ${code('modelName = ' + L.tabModel)}. SAP's own file (and an older copy in your API Client) says ${code('sap-rpt-1.5-large')}, which SAP retires on 31 December 2026: change the variable there.`,
      go: APIC, ok: x => x.did('apic-import', e => e.name === L.tabCol) && tabSent(x, 'GET Bearer Token') },
    { t: 'Create the configuration and the virtual deployment', d: `In ${code('1. AI Core')} send ${code('1. GET Scenario - tabular-orchestration')}, ${code('2. GET Executables')} and ${code('3. POST Create Configuration')}. Copy the configuration id into the body of ${code('4. POST Create Virtual Deployment')} (SAP's body holds a fixed id) and send it; its script stores ${code('deployment_id')}. Send ${code('5. GET Virtual Deployment status')} until <b>RUNNING</b>.`,
      note: `SAP's configuration has no parameter bindings: the model comes with each request (${code('modelName')}). The Python code binds ${code('modelName = ' + L.tabModel)} instead; both work.`, go: APIC, ok: () => tabDep() },
    { t: 'Register the data destination', d: `In ${code('2. Context Registry (Pre-step)')} open ${code('1. Register Data Destination')} and replace the active ${code('"host"')} with your data lake's <b>Files REST API Endpoint</b> (SAP HANA Cloud Central › ${m(L.hdl)}; the commented hosts are SAP's, Bruno removes ${code('//')} comments before sending). Send it (202), then ${code('1b. Get Data Destination status')} until ${code('"status": "ACTIVE"')}.`,
      note: `Both answers list two ${code('subjectPatterns')}: the names of the certificates that read files for your resource group. You need them soon.`, go: APIC, ok: x => tcrOk(x, 'dd', 'ACTIVE') },
    S_HDL_LOOK,
    { t: 'Register the tabular artifact and read its errors', d: `Send ${code('2. Register Tabular Artifact')}: 202, the registry now checks the file. Then send ${code('2b. Get Tabular Artifact status')} until it is no longer ${code('PROCESSING')}. The status becomes ${code('ERROR')}, and ${code('errorMessage')} says why: access denied for a subject, because the data lake does not know this certificate yet.`,
      note: `SAP's page explains two errors here, and you meet both: this one now, a wrong path after the next step. An artifact in ERROR stays like that until you register it again.`, go: APIC, ok: x => x.did('tcr-get', e => e.kind === 'ta') && x.did('tcr-put', e => e.kind === 'ta') },
    S_HDL_AUTH,
    { t: 'Fix the path and register again', d: `Send ${code('2. Register Tabular Artifact')} again and look at ${code('2b')}: the access works now, but SAP's body points to ${code('/used-cars/used-cars-1m.csv')}, and there is no such file. Correct ${code('"path"')} to ${code(L.hdlPath)}, send it once more and check ${code('2b')} until ${code('"status": "ACTIVE"')}.`,
      note: `An artifact in ERROR can be registered again under its name. SAP's page deletes it first with ${code('Delete Tabular Artifact')} in ${code('Others')} (put ${code('{{test_prefix}}-platform-test-ta')} into its URL). Both ways work.`, go: APIC, ok: x => tcrOk(x, 'ta', 'ACTIVE') },
    { t: 'Register the scenario configuration', d: `Send ${code('3. Register Scenario Configurations')} (it lists ${code(TA)}) and ${code('3b. Get Scenario Configuration status')} until ${code('"status": "ACTIVE"')}.`, go: APIC, ok: x => tcrOk(x, 'scm', 'ACTIVE') },
    { t: 'Predict the Location with context', d: `In ${code('3. Tabular Orchestration')} send ${code('1. Get predictions')}: three cars with ${code('"Location": "[PREDICT]"')}, strategy random. Read ${code('predictions[].Location[0].prediction')} and ${code('confidence')}, and ${code('metadata.num_rows')}: 8195 are the 8,192 rows that the service took from the data lake as context, plus your 3 cars.`,
      note: `A ${code('[PREDICT]')} in a column that is not in ${code('targetColumns')} is not predicted. The error <i>predictionConfig.indexColumn: Extra inputs are not permitted</i> comes from an older copy of the collection: remove it and open SAP's sample again.`, go: APIC, ok: x => tabRun(x, e => e.strategy === 'random') },
    { t: 'Compare the context strategies', d: `Send ${code('2. numRows (below model limit)')} (100 rows), ${code('3. numRows (above model limit)')} (100,000: no error, you get as many rows as the model takes), ${code('4. topK')} (three candidates per cell), ${code('6. heuristic')} (looks for rows that resemble yours), ${code('7. auto')}, ${code('8. none (with context)')} and ${code('9. none (with no context)')} (an error: the model needs at least 2 context rows). Compare predictions and confidence: random rows tend to give the most common city with a low confidence, similar rows a clear answer.`,
      note: `${code('heuristic')} needs ${code('indexColumn')}, and it stands in ${code('contextSelectionConfig')}: this column only numbers the rows, so it is left out of the comparison.`,
      go: APIC, ok: x => tabRun(x, e => e.strategy === 'heuristic') && tabRun(x, e => e.strategy === 'auto') && tabRun(x, e => e.topK) && tabRun(x, e => e.strategy === 'none') && x.did('tab-predict', e => e.st >= 400) },
  ];
  const TAB_PY = [S_KEY, S_SPACE, S_NB(L.tabNb),
    { t: 'Connect to SAP AI Core', d: `Save ${m(L.aicoreKey)} as ${code(DIRT + '/aicore-config.json')} (SAP's code reads that name). Run SAP's first cell (${code('%pip install --quiet requests pandas python-dotenv generative-ai-hub-sdk')}, then the one with ${code('get_token()')}, ${code('HEADERS')}, ${code('LM')}, ${code('TCR')}, ${code('call')} and ${code('show')}) with ${code('PREFIX = "' + TP + '"')}.`,
      note: `SAP's page also makes a ${code('.env')} file, but its code never loads it: set the values in the cell.`,
      go: goSpace, ok: x => pyOk(x, /get_token\(\)/) && pyOk(x, /TCR\s*=/) },
    { t: 'Create the configuration and the deployment', d: `Run SAP's cell that checks the scenario ${code('tabular-orchestration')}, creates the configuration (${code('modelName = ' + L.tabModel)}) and the deployment and waits for RUNNING (${code('deployment_id')}). Set ${code('MODEL_NAME = "' + L.tabModel + '"')} before: SAP's code names ${code('sap-rpt-1.5-large')}, which SAP retires on 31 December 2026.`,
      note: `SAP's page breaks three strings over two lines (${code('"Configuration creation failed:')} / ${code('" + str(...)')}): Python stops with <i>SyntaxError: unterminated string literal</i>. Join each into one line with ${code('\\n')}. The data destination cell has the same problem in ${code('print("')} / ${code('PUT status:", status)')}.`, go: goSpace, ok: () => tabDep() },
    S_HDL_LOOK,
    { t: 'Register the data destination', d: `Run SAP's second ${code('TCR_HEADERS')} / ${code('tcr_call')} cell (the first version has no token) with ${code('DEST_NAME = "' + DD + '"')} and ${code('"host"')} = your data lake's Files REST API Endpoint. Check it with ${code('tcr_call("GET", dest_url)')} until ACTIVE and keep the two ${code('subjectPatterns')} of the answer.`,
      note: `SAP's Python code uses ${code('{BASE_URL}/v2/tcr')}, the Bruno collection ${code('/v2/admin/tcr')}; MyBTP answers both.`, go: goSpace, ok: x => tcrOk(x, 'dd', 'ACTIVE') },
    S_HDL_AUTH,
    { t: 'Register the tabular artifact and the scenario configuration', d: `Run SAP's ${code('CSN_ELEMENTS')} / ${code('artifact_body')} cell (${code('DATA_PATH = "' + L.hdlPath + '"')}, entity ${code('CarEntity')}), repeat its GET until the status is ACTIVE, then run the ${code('scm_body')} cell (${code('SCENARIO_CONFIG_NAME')}).`,
      note: `With the status ERROR read ${code('errorMessage')}, repair the cause and run the cell again: the same PUT registers a failed artifact once more.`, go: goSpace, ok: x => tcrOk(x, 'ta', 'ACTIVE') && x.did('tcr-put', e => e.kind === 'scm') },
    { t: 'Predict and compare strategies', d: `Run the ${code('build_payload')} / ${code('PREDICT_URL')} cell (strategy random), ${code('summarize(result)')}, the ${code('STRATEGIES')} sweep, the topK cell, the ${code('INLINE_COLUMNS')} cell (strategy none) and the side-by-side ${code('comparison')} table with its summary per strategy.`,
      note: `SAP's ${code('summarize')} function lost its indentation and has curly quotes on the page: indent its body and use straight quotes. ${code('display(...)')} shows the DataFrame as a table.`,
      go: goSpace, ok: x => tabRun(x, e => /python/.test(e.via) && e.strategy === 'heuristic') && tabRun(x, e => /python/.test(e.via) && e.topK) && tabRun(x, e => /python/.test(e.via) && e.strategy === 'none') },
  ];
  PR.tut('ai-core-tabular-ai-orchestration', {
    about: 'Predict missing cells of a table with SAP-RPT-1.6 Large through the tabular-orchestration scenario: register a dataset in SAP HANA Cloud data lake Files in the Context Registry, then compare how the context rows are retrieved (random, heuristic, auto, none).',
    learn: ['The three Context Registry objects (data destination, tabular artifact with CSN, scenario configuration) and their order', 'How SAP AI Core reads the data lake: two certificates for each resource group and their subject patterns', 'Context selection strategies, numRows and topK'],
    intro: 'Tabular AI does not send your whole dataset to the model. You register it once; at prediction time the service retrieves a subset of rows as context and sends it with your query rows to the tabular model.',
    use: [['Resource group', m(L.rg)], ['Data lake', `${m(L.hdl)} (SAP HANA Cloud Central), file ${m(L.hdlPath)}`], ['Names', `${m(DD)}, ${m(TA)}, ${m(SCM)} (test_prefix ${m(TP)}; SAP's Python code ends the last one with ${code('-sc')})`], ['Model', m(L.tabModel)], ['API Client', `SAP's collection ${m(L.tabCol)}, environment ${m(L.tabEnv)}`], ['Notebook (Python path)', `${m(L.tabNb)} in ${m(DIRT)}, key file ${m('aicore-config.json')}`]],
    paths: { bruno: { label: "Bruno (SAP's TabularAI collection)", steps: TAB_BRUNO }, py: { label: 'Python (notebook with requests)', steps: TAB_PY } },
  });

  const PLDIR = `~/projects/${L.plDir}`; const plDep = () => runningDeps(d => d.rg === L.rg && (cfgOf(d).params || {}).modelName === L.plModel).length > 0;
  const plFile = f => hasFile(new RegExp(`/projects/${L.plDir}/${f.replace(/[.]/g, '\\.')}$`));
  const PL_PY = [S_KEY,
    { t: `Deploy ${L.plModel}`, d: `In AI Launchpad (connection ${m(L.conn)}, resource group ${m(L.rg)}) open <b>Generative AI Hub › Model Library</b>, search ${code('TabPFN')}, open <b>TabPFN-3.5 Plus</b> and <b>Deploy</b> (scenario foundation-models, executable ${code('prior-labs')}, model name ${code(L.plModel)}). Copy the deployment id when it is Running.`,
      note: 'Step 1 of SAP\'s tutorial (temporary keys and a shared deployment at the TechEd Developer Garage) does not apply: use your own key and deployment.', go: () => go(LPH('models')), ok: () => plDep() },
    { t: 'Check the orchestration deployment', d: `The agent's LLM (${code(L.plLlm)} through LiteLLM's SAP provider) runs through the orchestration service, so ${m(L.rg)} needs a <b>Running</b> orchestration deployment (from the setup exercises; otherwise create one in ML Operations › Deployments).`, go: () => go(LPH('deployments')), ok: () => K.orchRunning(L.rg) },
    S_SPACE,
    { t: 'Create the project folder and .env', d: `In the Explorer create ${code(PLDIR)} and in it ${code('.env')} with ${code('AICORE_AUTH_URL')} (url + /oauth/token), ${code('AICORE_CLIENT_ID')}, ${code('AICORE_CLIENT_SECRET')}, ${code('AICORE_BASE_URL')} (serviceurls.AI_API_URL), ${code('AICORE_RESOURCE_GROUP=' + L.rg)}, ${code('TABPFN_DEPLOYMENT_ID=<your deployment id>')} and ${code('LLM_MODEL=' + L.plLlm)}.`,
      go: goSpace, ok: () => { const t = fileText(new RegExp(`/projects/${L.plDir}/\\.env$`)) || ''; return /TABPFN_DEPLOYMENT_ID\s*=\s*\S/.test(t) && /AICORE_CLIENT_ID\s*=\s*\S/.test(t); } },
    { t: 'Install the packages', d: `Open a terminal in ${code(PLDIR)} (<b>Terminal › New Terminal</b>, ${code('cd ' + PLDIR)}), run ${code('python3 -m venv .venv')} and ${code('source .venv/bin/activate')}, then ${code('pip install --isolated langchain langchain-litellm requests pandas python-dotenv mcp')}.`, go: goSpace, ok: () => pkg('langchain-litellm') && pkg('langchain') },
    { t: 'Add payload_data.py', d: `Download <a href="practice/prior-labs/payload_data.py" download="payload_data.py">payload_data.py</a> (SAP's 50 training rows and 10 test rows of the shipping dataset) and upload it into ${code(PLDIR)}.`, go: goSpace, ok: () => plFile('payload_data.py') },
    { t: `Write ${L.plScript}`, d: `Create ${code(PLDIR + '/' + L.plScript)} step by step as SAP describes: imports and ${code('ChatLiteLLM')}, ${code('_get_auth_token')}, ${code('FEATURE_COLS')} and ${code('call_tabpfn')} (one /predict per target: ${code('x_train')}, ${code('y_train')}, ${code('x_test')}), the ${code('@tool run_tabpfn_predictions')}, ${code('system_prompt')}, ${code('create_agent')}, ${code('evaluate_predictions')} and ${code('main()')}.`,
      note: 'For regression y_train is a list of numbers; for classification a dict keyed by the column name. The response is always {"prediction": [...]} in the order of x_test.', go: goSpace, ok: () => { const t = fileText(new RegExp(`/projects/${L.plDir}/${L.plScript.replace('.', '\\.')}$`)) || ''; return /def call_tabpfn/.test(t) && /create_agent\(/.test(t) && /@tool/.test(t); } },
    { t: 'Run the agent', d: `In the terminal run ${code('python ' + L.plScript)}. It prints each TabPFN request (HTTP 200 for DELAY_DAYS and LATE), the agent's logistics report, then ${code('MAE (DELAY_DAYS)')} and ${code('Accuracy (LATE)')}.`,
      go: goSpace, ok: x => x.did('tabpfn-predict', e => e.task === 'regression') && x.did('tabpfn-predict', e => e.task === 'classification') && x.did('py-run', e => e.ok && /agent-prior-labs/.test(e.file || '')) },
  ];
  PR.tut('ai-core-prior-labs-langgraph', {
    about: 'Deploy Prior Labs TabPFN-3.5 Plus in the generative AI hub and build a LangChain agent whose tool predicts shipment delays (regression) and late deliveries (classification), then writes an operations report with an LLM.',
    learn: ['The TabPFN /predict format: task_config, x_train, y_train, x_test', 'Why the target columns are left out of the features (leakage)', 'How an agent combines a tabular model tool with an LLM report, and how to evaluate it (MAE, accuracy)'],
    intro: 'TabPFN learns in context like SAP-RPT: the rows with known values are sent with each request, there is no training step. The agent calls it once per target and lets the LLM summarise the predictions.',
    use: [['Model deployment', `${m(L.plModel)} (foundation-models, executable prior-labs) in ${m(L.rg)}`], ['LLM', `${m(L.plLlm)} through the orchestration deployment of ${m(L.rg)}`], ['Project folder', `${m(PLDIR)} in ${m(L.devSpace)}`], ['Files', `${m('.env')}, ${m('payload_data.py')}, ${m(L.plScript)}`]],
    paths: { py: { label: 'Python script in the BAS terminal', steps: PL_PY } },
  });
})();
