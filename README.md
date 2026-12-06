# PocketLedger – Android APK Cloud Builder

Personal monthly expense & income tracker with **UPI / Card / Cash** tagging, **Voice Memo** audio references, **Custom Period Reports (CSV export)**, **Offline IndexedDB phone storage**, and **Gemini AI Financial Insights**.

---

## How to Build Your `.apk` Automatically on GitHub (No Android Studio Needed)

### Step 1: Create a New GitHub Repository
1. Log in to [GitHub](https://github.com) and go to **[github.com/new](https://github.com/new)**.
2. Repository name: `pocketledger-apk`
3. Visibility: **Public** (free unlimited GitHub Actions minutes) or **Private**.
4. Leave *"Add a README"* unchecked and click **Create repository**.

### Step 2: Upload These Files
1. Extract this `.zip` file into a folder on your computer or phone.
2. On your new GitHub repository page, click **"uploading an existing file"**.
3. Drag and drop **all extracted files and folders** (`package.json`, `capacitor.config.json`, `index.html`, `src/`, `scripts/`, `.github/`, etc.) into the upload box and click **Commit changes**.

> **Important Tip if uploading via Web Browser:**
> Windows/Mac/Android sometimes hide folders starting with a dot (`.github`).
> After committing, click the **Actions** tab at the top of your GitHub repo:
> - If you see **"Build Android APK"** running (yellow spinning dot), you are all set!
> - If the **Actions** tab asks to set up a workflow, click **"set up a workflow yourself"**, delete the template text, paste the contents of **`workflow-backup.yml`**, and click **Commit changes**.

### Step 3: Download & Install `PocketLedger.apk`
1. Open the **Actions** tab in your GitHub repository.
2. Wait ~2.5 to 3 minutes for **Build Android APK** to turn green (✅).
3. Click on the completed workflow run, scroll down to **Artifacts**, and download **`PocketLedger-Android-APK`**.
4. Extract that downloaded zip on your Android phone and tap **`PocketLedger.apk`** to install!

---

## Setting Up AI Financial Insights on Your Phone
1. Open **PocketLedger** on your Android phone.
2. Tap the **Settings (⚙️)** icon in the top-right corner.
3. Paste your free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) and tap **Save API Key**.
