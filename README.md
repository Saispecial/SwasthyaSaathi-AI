# SwasthyaSaathi AI

Multilingual Android mobile companion (React + TypeScript + Capacitor + custom native Android CameraX & bundled Google ML Kit Text Recognition v2 plugin + Next.js HTTPS backend) helping patients in India understand printed English medical lines and record home health measurements in **11 Indian languages** (`bn-IN`, `gu-IN`, `hi-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `od-IN`, `pa-IN`, `ta-IN`, `te-IN`, `en-IN`).

## Deliverables

- **Hackathon web demo:** [Open SwasthyaSaathi AI](https://swasthyasaathi-web.vercel.app). The browser uses built-in lab report and medical bill samples and supports typed readings and History.
- **Installable Android APK:** [Download the Android APK](https://github.com/Saispecial/SwasthyaSaathi-AI/releases/download/v1.0.4-bill-table-preview/SwasthyaSaathi-AI-bill-table-debug.apk) (debug preview with camera and gallery import)
- **Patient & Tester User Guide:** [USER_GUIDE.md](USER_GUIDE.md)
- **Printable Verification Fixtures:** [test-fixtures/printable-test-sheets.html](test-fixtures/printable-test-sheets.html), [two-row-lab-report.svg](test-fixtures/two-row-lab-report.svg), [fictional-prescription.svg](test-fixtures/fictional-prescription.svg), [obscured-decimal-lab-report.svg](test-fixtures/obscured-decimal-lab-report.svg)
- **Native Android Plugin:** [SwasthyaOcrPlugin.java](android/app/src/main/java/in/swasthyasaathi/ai/SwasthyaOcrPlugin.java)
- **Next.js HTTPS Backend:** [backend/](backend/package.json)

---

## Run the hackathon demo with Docker

Install [Docker with Compose](https://docs.docker.com/compose/install/). On Windows, start [Docker Desktop with its WSL 2 engine](https://docs.docker.com/desktop/features/wsl/).

From the repository root:

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). The container builds the Vite frontend and serves it with the Next.js API on the same port. The first build downloads the base image and npm dependencies.

No API keys or `.env` file are required. Try the built-in lab and medical bill samples, typed readings, and History. The app shows which cloud features are unavailable when their keys are missing. Camera scanning and photo import are available in the Android APK.

Optional runtime variables are `SARVAM_API_KEY` for cloud voice and translation, `GEMINI_API_KEY` for AI explanations, and `OPENROUTER_API_KEY` for the fallback provider. See [backend/.env.example](backend/.env.example) for placeholders. Export the keys in your shell or use `docker compose --env-file /path/to/private.env up --build` with a private file outside the repository. Compose passes these keys only to the running container.

To stop the demo, run:

```sh
docker compose down
```

## Deploying the Backend to Vercel (Recommended)

`backend/` is a stateless Next.js 15 App Router API service (`/api/health`, `/api/stt`, `/api/translate`, `/api/tts`, `/api/explain`) that provides automatic HTTPS on Vercel and keeps all provider keys server-side.

1. Import this repository into **Vercel** and set:
   - **Root Directory:** `backend`
   - **Framework Preset:** `Next.js`
2. Add Environment Variables in **Vercel → Project Settings → Environment Variables** (see [backend/.env.example](backend/.env.example)):
   - `SARVAM_API_KEY` *(Required for live speech/translation)* — Sarvam Saaras (`saaras:v3` codemix STT), Sarvam Translate (`sarvam-translate:v1`), and Sarvam Bulbul (`bulbul:v3` TTS)
   - `GEMINI_API_KEY` *(Required for medical term explanations)* — Google Gemini (`gemini-2.5-flash`)
   - `OPENROUTER_API_KEY` *(Optional)* — Single-retry fallback (`nvidia/nemotron-3.5-super-vl:free`) used **once** if Gemini times out or returns HTTP `429`/`503`
   - `ALLOWED_ORIGINS` *(Optional)* — Comma-separated extra CORS origins (`https://localhost` and `capacitor://localhost` for the Android APK are already allowed by default)
3. Verify deployment by opening `https://<your-project>.vercel.app/api/health`.
4. **Connect the APK to Vercel (two ways):**
   - **Instant (no rebuild needed):** Open the installed APK, tap **`HTTPS`** in the top-right bar, enter `https://<your-project>.vercel.app`, and tap **Apply**.
   - **Baked into a fresh APK build:** Create root `.env` with `VITE_API_BASE_URL=https://<your-project>.vercel.app`, then rebuild the APK using the commands below.

---

## Local Build Instructions (Windows / macOS / Linux)

### Prerequisites
- **Node.js** 20+ (`v22.14.0` verified)
- **JDK 21** (e.g., Android Studio JBR `C:\Program Files\Android\Android Studio\jbr`)
- **Android SDK** (`ANDROID_HOME` with Platform 35) — **ADB is NOT required** to build or share the `.apk` file.

### Build Commands (PowerShell)
```powershell
# 1. Install dependencies
npm install
npm --prefix backend install

# 2. Run automated unit & HTTPS backend tests
npm test
npm run backend:build
npm run backend:test

# 3. Build React + TypeScript bundle and sync Capacitor Android
# (Set VITE_API_BASE_URL in .env first if baking in your Vercel URL)
npm run build
npm run cap:sync

# 4. Compile installable APK with Gradle
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat assembleDebug
# Output APK: android\app\build\outputs\apk\debug\app-debug.apk
```

---

## Verification status

The full-page preview passed 18 automated tests, including full-page camera capture and both document import flows through the mocked Android bridge. The debug APK built and its signature verified. Live Gemini requests returned explanations in Telugu and Hindi. The Android gallery picker, OCR and playback still need a physical-phone check.

On 30 November 2026, frontend tests passed 11/11 and backend tests passed 4/4. Both production builds passed. Frontend and backend npm audits reported zero vulnerabilities. The fallback tests execute the actual provider implementation with mocked network responses.

Production backend: https://swasthyasaathi-api.vercel.app — Root Directory `backend`, Node.js 22, GitHub `main` connected for deployment. API keys are sensitive production environment variables; OpenRouter now has a dedicated sensitive production key. The current fallback is NVIDIA Nemotron 3.5 Super VL 120B (free). Isolated simulated-Gemini-outage checks returned HTTP 200 from OpenRouter in English, Hindi and Telugu.

Live HTTPS checks passed for health, Hindi translation preserving `10.8`, Gemini explanation, Bulbul v3 speech with speaker `ritu`, and Saaras v3 transcription of synthetic speech encoded as WebM/Opus. Audio was generated and converted in memory. These checks do not verify microphone recording on a phone. See [cloud smoke results](test-results/cloud-smoke-2026-11-30.json).

The original Android emulator run was partial. The saved report confirms first-launch offline scan and camera capture only. Just-my-number, next-line selection and a Marathi language switch were exercised before camera-preview timing stopped row disambiguation. The emulator outage, force-stop/reopen persistence check and 11-language loop did not complete. No physical-phone language journey is recorded as passed.

The 120/80 to 120/82 duplicate-confirmation result is a unit test using simulated IndexedDB, not proof of persistence after force-stopping the APK. Voice-only barge-in is not implemented; use Stop or the microphone.

## Provider configuration

Gemini remains the primary explanation provider. OpenRouter replaces Groq and is attempted once after a network error, timeout, HTTP 429, 503 or 504, or when Gemini is unconfigured. Other HTTP errors and unsafe/empty successful responses do not trigger fallback. Missing OpenRouter credentials leave the row selected and offer repeat.

The pinned suggested model is `nvidia/nemotron-3.5-super-vl:free`, listed as a free multilingual model on [OpenRouter](https://openrouter.ai/nvidia/nemotron-3.5-super-vl:free). Free endpoints have rate and availability limits. It has not been evaluated across all 11 app languages. `OPENROUTER_API_KEY` is configured server-side; do not add it to Vite or the APK. Only a medical term and language instruction are sent for explanation; no document image is uploaded.

Keep `ALLOW_TEST_SIMULATION=false` and `SIMULATE_GEMINI_OUTAGE=false` in production. To test the app's outage toggle, enable `ALLOW_TEST_SIMULATION` on a separate test deployment.

APK files are excluded from Git. Publish builds as GitHub Release assets. The existing APK is a debug build; physical-device testing and release signing remain pending.

### Explanation endpoint follow-up (30 November 2026; initial Gemma check)

The live production `/api/explain` endpoint returned HTTP 200 with `provider: gemini` and `triedFallback: false`. An incomplete Gemini answer exposed output-budget exhaustion; thinking is now disabled for these short responses, the output budget is 512 tokens, and MAX_TOKENS responses are rejected. Four provider tests pass, including the truncation regression. OpenRouter requests enforce a zero price for input tokens, output tokens and per-request charges. OpenRouter currently returns HTTP 429 in an isolated forced-outage deployment; no paid model is substituted.

### Fallback model replacement (30 November 2026)

The OpenRouter API reported no active endpoints for `meta-llama/llama-3.3-70b-instruct:free`; paid Llama endpoints were not enabled. The fallback is now `nvidia/nemotron-3.5-super-vl:free` (120B total parameters). Forced-outage checks passed in English, Hindi and Telugu with HTTP 200 and `provider: openrouter`, using the existing key. Gemini remains primary. NVIDIA free endpoints disclose provider logging; send only the general medical term and language instruction, never patient identifiers, results, images or audio. See [model information](https://openrouter.ai/nvidia/nemotron-3.5-super-vl:free). These are API smoke checks, not full phone journeys or language-quality validation.
