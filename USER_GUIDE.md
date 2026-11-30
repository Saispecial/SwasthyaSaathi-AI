# SwasthyaSaathi AI — Patient & Tester User Guide

## 1. Install the APK on Any Android Phone (No ADB Needed)

1. Copy **[SwasthyaSaathi-AI-v1.0.0.apk](file:///c:/Documents/SS/releases/SwasthyaSaathi-AI-v1.0.0.apk)** (~48.6 MB, includes bundled offline Google ML Kit OCR) to your Android phone (Android 7.0 / API 24 or newer) via USB file transfer, Google Drive, or WhatsApp.
2. Tap the `.apk` file on your phone and allow **Install unknown apps** if prompted.
3. Open **SwasthyaSaathi AI**.

> **Tip — Point the Existing APK to Your Live Vercel Backend Without Rebuilding:**
> Tap the **`HTTPS`** button in the top-right bar of the app, enter your Vercel URL (for example `https://swasthyasaathi-api.vercel.app`), and tap **Apply**. The app saves that URL locally on your phone and immediately tests connectivity against `/api/health`.

---

## 2. First Launch & Choosing Your Language

- On first launch, you see a large **Microphone** button and all **11 supported languages in their own scripts**:
  - `বাংলা` (Bengali), `ગુજરાતી` (Gujarati), `हिन्दी` (Hindi), `ಕನ್ನಡ` (Kannada), `മലയാളം` (Malayalam), `मराठी` (Marathi), `ଓଡ଼ିଆ` (Odia), `ਪੰਜਾਬੀ` (Punjabi), `தமிழ்` (Tamil), `తెలుగు` (Telugu), and `English (India)`.
- **Tap** your language or **tap the microphone** and speak its name.
- Your choice is remembered across app restarts. You can switch languages anytime from the top bar without losing your selected document line or measurement draft.
- Every spoken command can also be typed into the bottom text bar — **typed and spoken inputs follow the exact same flow**.

---

## 3. Journey 1: Read One Printed Medical Line

1. On the Home screen, tap **Read document** (or say *"Read document"*).
2. Allow **Camera** permission when asked.
   - *If camera permission is denied (or if you want to test indoors without a printout)*, tap **Try sample document** to scan built-in clinical sheets (Two-Row Lab Report, Fictional Prescription, Glare on Decimal, or Handwritten Slip) through the real on-device ML Kit OCR engine, or print [printable-test-sheets.html](file:///c:/Documents/SS/test-fixtures/printable-test-sheets.html).
3. Align **one printed English line** inside the yellow dashed **GUIDE** band and tap **Read this line** (or tap the preview / say *"Read this line"*).
4. **Lower your phone**: the captured image freezes and highlights the matched row in green, keeping the **test name, result, unit, and printed reference range** together.
   - **Two rows in the guide?** Both rows highlight (amber & blue) and the app asks **“Upper or lower?”**.
   - **Glare hiding a decimal or missing test name?** The app tells you specifically what is unclear and asks you to tilt/realign and **Rescan line**.
   - **Handwriting?** The app warns that handwriting cannot be read reliably and prompts you to scan a printed copy.
5. **Follow-up actions on the selected row**:
   - **Just my number** — reads back only your numeric result and unit (e.g., `10.8 g/dL`).
   - **The line below** — moves the highlight to the next row and asks **“This one?”** before reading.
   - **What does that test measure?** — sends only the test/medicine term over HTTPS to Gemini (with single-retry Groq fallback) for a plain-language explanation, without diagnosing or changing doses. If explanation is unavailable, your selected row stays on screen and offers **Repeat**.
   - **Stop** — immediately interrupts speech playback while keeping your row selected.

---

## 4. Journey 2: Record One Home Measurement Accurately

1. Tap **Record measurement** (or speak directly from Home, e.g., *"My BP is one twenty over eighty"* or *"माझा pulse seventy-eight आहे"*).
2. Supported measurements:
   - **Blood Pressure (`mmHg`)** — e.g., *"My BP is 120 over 80"* → asks *"120 over 80 millimetres of mercury. Save it with the current time?"*
   - **Pulse (`bpm`)** — e.g., *"माझा pulse seventy-eight आहे"* → replies in Marathi with unit (`bpm`).
   - **Temperature (`°C` or `°F`)** — asks you to clarify Celsius vs Fahrenheit if omitted.
   - **Blood Glucose (`mg/dL` or `mmol/L`)** — asks you to clarify the unit if omitted.
3. **Correcting a single field**:
   - Say or type *"The lower number was 82"* or *"नाही, seventy-six"*. Only that field updates; the app reads back the full updated measurement and asks for confirmation again.
4. **Noisy environment fallback**:
   - If background chatter hides the digits (e.g., *"माझा pulse ..."*), the app keeps **Pulse** selected and asks only for the number. After **two unclear attempts**, it automatically opens a **Hold to speak** button and a **large tap numeric keypad**.
5. **Saving & History**:
   - Tap **Yes, save** (or say *"Yes"*). Even if tapped twice, duplicate confirmations reuse one entry ID and create **strictly one record**, announcing **“Saved”** only after IndexedDB commits.
   - Open **History** from Home to review saved readings or delete an entry (with explicit delete confirmation).

---

## 5. Privacy Guarantees

- **Camera frames and OCR stay 100% on-device** using bundled Google ML Kit Text Recognition v2.
- A persistent banner and live status pill disclose whenever a voice clip or single selected line/term is sent over HTTPS.
- **Zero images, audio clips, or transcripts** are stored in IndexedDB, Android storage, or backend logs.
