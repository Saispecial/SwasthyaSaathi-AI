# SwasthyaSaathi AI — Patient & Tester User Guide

## 1. Install the APK on Any Android Phone (No ADB Needed)

1. [Download the Medical Bill preview APK](https://github.com/Saispecial/SwasthyaSaathi-AI/releases/download/v1.0.1-medical-bill-voice/SwasthyaSaathi-AI-medical-bill-voice-debug.apk) on your Android phone (Android 7.0 / API 24 or newer).
2. Tap the `.apk` file on your phone and allow **Install unknown apps** if prompted.
3. Open **SwasthyaSaathi AI**.

> **Tip — Point the Existing APK to Your Live Vercel Backend Without Rebuilding:**
> Tap the **`HTTPS`** button in the top-right bar of the app, enter your Vercel URL (for example `https://swasthyasaathi-api.vercel.app`), and tap **Apply**. The app saves that URL locally on your phone and immediately tests connectivity against `/api/health`.

---

## 2. First Launch & Choosing Your Language

- On first launch, you see a large **Microphone** button and all **11 supported languages in their own scripts**:
  - `বাংলা` (Bengali), `ગુજરાતી` (Gujarati), `हिन्दी` (Hindi), `ಕನ್ನಡ` (Kannada), `മലയാളം` (Malayalam), `मराठी` (Marathi), `ଓଡ଼ିଆ` (Odia), `ਪੰਜਾਬੀ` (Punjabi), `தமிழ்` (Tamil), `తెలుగు` (Telugu), and `English (India)`.
- **Tap** your language and choose **Continue**, or **tap the microphone** and speak its name.
- Your choice is remembered across app restarts. You can switch languages anytime from the top bar without losing your selected document line or measurement draft.
- Every spoken command can also be typed into the bottom text bar — **typed and spoken inputs follow the exact same flow**.

---

### Use the microphone while the app is speaking

Tap the microphone to interrupt the current reply. Wait for the listening indicator, speak your command, then pause to let Android finish automatically or tap the microphone again to finish early. The transcript appears in the text box. Say a visible action such as **Scan Medical Bill**, **Scan**, or **Repeat** in the selected language to trigger that action. If speech cannot be recognized, retry or type in the same box. If it keeps failing, report the short code shown below the text box so we can tell whether the microphone captured audio or the speech service failed. The voice label shows whether the last reply played through Sarvam Bulbul, Android’s built-in voice, or the WebView voice.

## 3. Scan a report or medical bill

- **Live camera**. Tap **Scan Lab Report** or **Scan Medical Bill**, allow camera access, fit the full page inside the preview, then tap **Scan**. If camera access is denied, use **Open settings**, **Try a sample**, or the gallery.
- **Gallery**. Tap **Choose a photo from gallery** on Home, choose **Lab Report** or **Medical Bill**, then select a clear image. The gallery option is also available from either scan screen.
- **Listen and follow up**. The app automatically reads the first clear result or medicine and its printed strength in your selected language. Both capture methods keep readable rows available while you review the page. Ask “Repeat my glucose value” to hear the printed reading or “What does blood sugar measure?” for a general Gemini explanation. You can speak or type the question.
- **If text is unclear**. Try a new photo that shows the whole page without glare. The app explains common uses for medicines it can read. Confirm unclear names, strengths, and dosing instructions with a pharmacist.

The photo and extracted readings stay on the device during the review. The explanation request sends the matched test or medicine name and selected language.

---

## 4. Journey 2: Record One Home Measurement Accurately

1. Tap **Record a Reading** (or speak directly from Home, e.g., *"My BP is one twenty over eighty"* or *"माझा pulse seventy-eight आहे"*).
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
   - Tap **Save reading** (or say *"Yes"*). Even if tapped twice, duplicate confirmations reuse one entry ID and create **strictly one record**, announcing **“Saved”** only after IndexedDB commits.
   - Open **History** from Home to review saved readings or delete an entry (with explicit delete confirmation).

---

## 5. Privacy Guarantees

- **Camera frames and OCR stay 100% on-device** using bundled Google ML Kit Text Recognition v2.
- A persistent banner and live status pill disclose whenever a voice clip or single selected line/term is sent over HTTPS.
- **Zero images, audio clips, or transcripts** are stored in IndexedDB, Android storage, or backend logs.

Android speech recognition uses the phone’s default speech service, which may process audio online. Sarvam Saaras is used when the Android service is unavailable.
