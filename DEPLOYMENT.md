# Cloud Deployment Guide — Iron & Canal

This monorepo contains three npm workspaces:

- `packages/engine` (`@brass-clone/engine`) — pure TypeScript rules engine and heuristic AI bot
- `apps/server` (`@brass-clone/server`) — authoritative Express + Socket.IO multiplayer server
- `apps/web` (`@brass-clone/web`) — React + Vite + Tailwind web client

Follow the steps below to push your repository to GitHub, deploy `apps/server` to **Render** (or **Railway**), and deploy `apps/web` to **Vercel**.

---

## Step 1: Push the Repository to GitHub

1. Create a new empty repository on GitHub (e.g., `iron-and-canal`). Do **not** initialize it with a README or `.gitignore`.
2. From the project root, connect your local repository and push `main`:

```bash
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git branch -M main
git push -u origin main
```

---

## Step 2: Deploy the Multiplayer Backend (`apps/server`)

### Option A: Deploy on Render (Recommended)

1. Go to [Render](https://dashboard.render.com/) and click **New → Web Service**.
2. Connect your GitHub repository and select the `main` branch.
3. Configure the service settings:
   - **Runtime**: `Node`
   - **Root Directory**: *(leave blank — use the monorepo root so npm workspaces resolve `@brass-clone/engine`)*
   - **Build Command**:
     ```bash
     npm install && npm run build:server
     ```
   - **Start Command**:
     ```bash
     npm run start:server
     ```
   - **Health Check Path**: `/health`
4. Add Environment Variables:
   - `NODE_VERSION`: `20` (or `22`)
   - `CLIENT_ORIGIN`: *(leave unset for now, or temporarily set to your planned Vercel URL; you will update this in Step 4)*
   - *(Optional, for room persistence across restarts on paid Render plans)* Mount a Persistent Disk at `/var/data` and set `ROOMS_DATA_PATH=/var/data/rooms.json`.
5. Click **Create Web Service** and wait for the deploy to finish.
6. Verify your live backend URL (e.g., `https://iron-and-canal-server.onrender.com`):
   - Open `https://<your-render-service>.onrender.com/health` in your browser.
   - You should see:
     ```json
     { "status": "ok", "engineVersion": "0.1.0", "rooms": 0 }
     ```

### Option B: Deploy on Railway

1. Go to [Railway](https://railway.app/) and click **New Project → Deploy from GitHub Repo**.
2. Select your repository (keep the Root Directory at the monorepo root).
3. In **Settings → Build & Deploy**:
   - **Build Command**: `npm install && npm run build:server`
   - **Start Command**: `npm run start:server`
   - **Healthcheck Path**: `/health`
4. In **Settings → Networking**, click **Generate Domain** to get your public `https://<your-app>.up.railway.app` URL.
5. In **Variables**, add `CLIENT_ORIGIN` (updated in Step 4). *(Railway injects `PORT` automatically.)*

---

## Step 3: Deploy the Frontend (`apps/web`) on Vercel

1. Go to [Vercel](https://vercel.com/new) and import your GitHub repository.
2. Configure **Build & Output Settings** (keep **Root Directory** at the monorepo root so `@brass-clone/engine` builds cleanly):
   - **Framework Preset**: `Vite`
   - **Install Command**: `npm install`
   - **Build Command**:
     ```bash
     npm run build:web
     ```
   - **Output Directory**:
     ```text
     apps/web/dist
     ```
3. Add the Environment Variable:
   - **Name**: `VITE_SERVER_URL`
   - **Value**: `https://<your-backend-domain>` *(your Render or Railway URL from Step 2, without a trailing slash)*
4. Click **Deploy** and note your live frontend URL (e.g., `https://iron-and-canal.vercel.app`).

---

## Step 4: Lock Down Backend CORS & Test Live Multiplayer

1. Return to your Render or Railway backend **Environment Variables**.
2. Set `CLIENT_ORIGIN` to your live Vercel URL (you can list multiple comma-separated origins if you also have a custom domain or preview URL):
   ```text
   CLIENT_ORIGIN=https://iron-and-canal.vercel.app
   ```
3. Save and let the backend service restart (usually ~15–30 seconds).
4. Open your live Vercel URL in two browsers or devices:
   - Switch to **Online MP**.
   - Confirm the status pill shows **Server Connected** (green dot).
   - Create a room in Window 1, copy the 6-character Room Code, and join from Window 2 (or add AI bots).

---

## Local Verification Commands

```bash
# Typecheck all workspaces
npm run typecheck

# Run engine rules test suite
npm test

# Build engine + server + web for production
npm run build

# Run production server locally
npm run start:server
```
