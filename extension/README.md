# jobTrack Companion (Chrome Extension)

1-click desktop companion for **jobTrack**:
- **Auto-Fill Current Form**: Pulls your contact profile from `GET /api/v1/profile` and fills Name, Email, Phone, LinkedIn, GitHub, Portfolio, and Location on Greenhouse, Lever, Ashby, Workday, and generic job application forms.
- **Save Job to jobTrack**: Saves the current tab's job posting straight into your **To Apply** column via `POST /api/v1/applications`.

## Install Locally in Chrome (30 seconds)
1. Open `chrome://extensions` in Chrome and enable **Developer mode** (top right).
2. Click **Load unpacked** and select this `extension/` folder.
3. Click the **jobTrack Companion** icon, expand **Connection Settings**, and paste:
   - Your deployed **jobTrack URL** (e.g. `https://your-app.vercel.app`)
   - An **API Key** (`jt_...`) generated in **Settings → Developer API**.
