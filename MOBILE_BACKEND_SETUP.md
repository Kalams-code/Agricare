# AgriCare Python backend and Android app

The original files in `frontend/` stay unchanged. The Python server serves them and injects a separate browser adapter at response time. The Android app uses its own adapter at `android/app/src/main/assets/native-ai-bridge.js`. Both call the same Python API for Gemini responses. The Gemini credential is kept on the backend, never in the frontend or APK.

## Python Gemini backend

Requirements: Python 3.10+.

1. Create a Gemini API key in Google AI Studio. Keep it on the backend host only.
2. Add your key to the root `.env` file (`GEMINI_API_KEY=YOUR_KEY`). This file is ignored by Git. From the workspace root (`Agricare-v2/`), activate the virtual environment (or create it with `python -m venv .venv`), install `backend-python/requirements.txt`, then start the server with Uvicorn. For PowerShell:
   ```powershell
   .\.venv\Scripts\Activate.ps1
   pip install -r backend-python\requirements.txt
   .\start-server.ps1
   ```
   Or run Uvicorn directly from the workspace root (use another port such as `8081` if `8080` is already in use):
   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn app:app --app-dir backend-python --host 127.0.0.1 --port 8081
   ```
3. Open `http://localhost:8080/` (or `http://127.0.0.1:8081/` if `8080` was busy) to use the web app through the Python server. The API provides:
   - `POST /api/ai/assistant` with JSON `{"question":"..."}`
   - `POST /api/ai/diagnose` with JSON `{"crop":"ধান","mimeType":"image/jpeg","imageBase64":"..."}`

The diagnosis request accepts JPEG, PNG, or WebP up to 5 MB. The backend applies conservative agricultural instructions and does not provide pesticide dosage. Run tests from the workspace root with `python -m unittest discover -s backend-python -p "test_*.py"`. Opening the static HTML directly (outside the Python server) does not load the Gemini browser adapter.

## Build the Android APK

Electron is for desktop apps and is not the Android Studio-to-APK route. This workspace uses a native Android WebView shell that loads the existing static frontend without editing its files.

1. Deploy the Python backend at a public HTTPS URL.
2. Open the `android/` directory in Android Studio and allow Gradle sync / Android SDK installation.
3. Set Gradle project property `AI_BACKEND_BASE_URL` to the backend base URL (for example `https://api.example.com`) in the user-level Gradle properties file or pass it as `-PAI_BACKEND_BASE_URL=https://api.example.com` for a command-line build. The placeholder URL is intentionally non-functional.
4. Build an APK using Android Studio's **Build > Build Bundle(s) / APK(s) > Build APK(s)**, or run the `assembleDebug` Gradle task. A release APK must be signed in Android Studio.

The build copies `frontend/` into the app's generated assets directory; the source frontend remains unchanged. The Android wrapper provides image selection, Android speech recognition, and location permission prompts. Internet access is required for Gemini and the frontend's existing live weather/market/news integrations.

## Before production

The Gemini key is server-side, but the AI endpoints still need production abuse controls. Add user authentication or app attestation, per-user/IP rate limits, usage quotas, monitoring, and an appropriate privacy notice before making the backend public. Do not put the Gemini key or any privileged backend secret in Gradle properties committed to source control or in the APK. Test the final app on real devices, including upload/camera picker behavior, speech recognition availability, location permissions, network loss, and API quota errors.

The current frontend also has legacy requests to `localhost:3001` for the optional market/news proxy. Those requests are not the Gemini API; the pages have direct fallbacks, but the Node proxy is not bundled into this Android app. If those proxy-backed features must be guaranteed in the APK, they need a separately hosted compatible service and an Android routing adapter.