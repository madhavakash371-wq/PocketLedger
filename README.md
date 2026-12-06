PocketLedger — Smart Android Finance & Voice Expense Tracker 📱💰

PocketLedger is a mobile-first personal finance tracker built with React, Tailwind CSS, and Capacitor for Android. Designed with Material 3 aesthetics, it helps you track monthly incomes and expenses, categorize transactions by payment mode (UPI, Card, or Cash), attach optional voice memo references, generate custom date-range reports, and unlock Gemini AI Financial Insights.

✨ Key Features

📊 Monthly Cash Flow Dashboard: Track monthly balance, total income, and expenses at a glance with quick month-by-month navigation.

💳 Payment Mode Tracking: Tag every transaction with UPI, Card, or Cash and filter your ledger by payment mode or transaction type.

🎙️ Voice Memo References: Record compressed, up-to-45-second voice notes directly inside any transaction for quick context—and play them back inline from your feed.

📅 Custom Period Reports & CSV Export: Select presets (This Month, Last Month, Last 7 Days, Last 3 Months) or custom start/end dates to analyze spending breakdowns and export .csv spreadsheets.

✨ Gemini AI Financial Advisor: Get personalized financial health scores, UPI vs. Card/Cash habit observations, spending trend analysis, and actionable saving tips powered by Google Gemini.

🔒 Offline-First Local Storage: Stores your ledger and audio notes privately on your device (IndexedDB) with full JSON backup & restore support.

🚀 Automated Android APK Build (GitHub Actions)

This repository is pre-configured with a GitHub Actions CI workflow (.github/workflows/build-apk.yml) that automatically builds an installable Android .apk in the cloud—no local Android Studio installation required!

How to Download & Install the APK:

Push or upload all repository files to your GitHub repository (main or master branch).

Click the Actions tab at the top of your GitHub repository.

Select the Build Android APK workflow run and wait ~2–3 minutes for the green checkmark (✅).

Scroll down to the Artifacts section at the bottom of the summary page and download PocketLedger-Android-APK.

Extract the .zip file on your Android phone and tap PocketLedger.apk to install! (Allow "Install from Unknown Sources" if prompted).

Note: If you uploaded files via drag-and-drop in the browser and .github/workflows/build-apk.yml was skipped because .github is a hidden folder, go to Actions → set up a workflow yourself, paste the contents of workflow-backup.yml, and commit!

🔑 Setting Up Gemini AI Insights

To keep your API key private and out of source code:

Get a free Gemini API key from Google AI Studio.

Open PocketLedger on your Android phone and tap the Settings (⚙️) icon in the top bar.

Paste your Gemini API key and save.

Go to the Reports & AI tab, select any date range, and tap Get AI Financial Insights!

(Even without an API key, PocketLedger includes a built-in offline smart analyzer so you always get instant period summaries).

