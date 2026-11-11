# Deployment guide

The **API** runs on Render, the **frontend** on Vercel and the **database** on MongoDB Atlas. All three have free tiers. Once connected, every push to `main` redeploys both apps automatically, and GitHub Actions runs the tests on the same push.

Total time: about 20 minutes.

---

## 0. Push the repository to GitHub

```bash
# Create an empty PUBLIC repo named studysync-scheduler on github.com first (no README), then:
git remote add origin https://github.com/<your-username>/studysync-scheduler.git
git push -u origin main
git push origin --all        # also publishes the feature branches
```

## 1. MongoDB Atlas

1. Sign in at <https://cloud.mongodb.com> and create a **free M0 cluster**.
2. **Database Access** → *Add New Database User*: username plus a generated password (save it).
3. **Network Access** → *Add IP Address* → **Allow access from anywhere** (`0.0.0.0/0`). Render's outbound IPs change, so this is needed on the free tier. The database user's password still protects access.
4. **Connect** → *Drivers* → copy the URI and add the database name `studysync`:
   ```
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/studysync?retryWrites=true&w=majority
   ```
   URL-encode special characters in the password (`@` → `%40`, `#` → `%23`).
5. *(Optional, NFR-5)* Free M0 clusters don't include scheduled backups. To get automated daily backups, upgrade to a Flex or dedicated tier, or run `mongodump` on a schedule.

## 2. API on Render

1. <https://dashboard.render.com> → **New → Blueprint** → connect GitHub → choose `studysync-scheduler`.
2. Render reads `render.yaml` and creates the `studysync-api` web service (root directory `server`, start command `npm start`, health check `/api/health`).
3. When prompted, set:
   | Key | Value |
   |---|---|
   | `MONGODB_URI` | the Atlas URI from step 1 |
   | `CLIENT_ORIGIN` | `http://localhost:5173` for now. You'll replace it in step 4 |

   `JWT_SECRET` is generated automatically, and `NODE_ENV=production` and `JWT_EXPIRES_IN=7d` are preset.
4. **Apply**. When the deploy is live, open `https://studysync-api-xxxx.onrender.com/api/health`. You should see `{"status":"ok",…}`.

> Prefer the manual route? New → Web Service → Root Directory `server`, Build `npm ci`, Start `npm start`, then add the same env vars and a `JWT_SECRET` you generate yourself.

## 3. Frontend on Vercel

1. <https://vercel.com/new> → import `studysync-scheduler`.
2. **Root Directory: `client`**. Vercel then detects Vite (build `npm run build`, output `dist`).
3. **Environment Variables:** `VITE_API_URL` = `https://studysync-api-xxxx.onrender.com` (no trailing slash, no `/api`).
4. **Deploy**. You'll get a URL like `https://studysync-scheduler.vercel.app`.

`client/vercel.json` rewrites every path to `index.html`, so refreshing `/dashboard` works.

## 4. Connect the two

1. Render → `studysync-api` → **Environment** → set `CLIENT_ORIGIN` to your Vercel URL, e.g. `https://studysync-scheduler.vercel.app`. List several origins separated by commas if needed.
2. Save. Render redeploys.
3. Paste both URLs at the top of `README.md` and commit. That push also tests the auto-deploy.

## 5. Automatic deployment

| Trigger | What happens |
|---|---|
| Push or merge to `main` | GitHub Actions runs lint, tests and a build. Render redeploys the API, and Vercel redeploys the frontend |
| Pull request | GitHub Actions runs the checks, and Vercel creates a preview deployment |

To make sure broken code never deploys, go to GitHub → Settings → Branches → add a rule for `main` → **Require status checks to pass** (`API — lint & test`, `Web — lint, test & build`).

## 6. Verification checklist (do this on the live URLs)

| # | Check | Expected |
|---|---|---|
| 1 | Open `<api>/api/health` | `{"status":"ok"}` |
| 2 | Open the Vercel URL | Landing page loads with fonts and the hero animation |
| 3 | Register with a new email | Lands on the dashboard with the welcome onboarding |
| 4 | Register again with the same email | "An account with this email already exists" on the email field |
| 5 | Register with a 5-character password | Error under the password field, no request sent |
| 6 | Add 3 courses | They appear on the dashboard and as filters on Tasks |
| 7 | Edit a course's color | The color updates on tasks and the dashboard |
| 8 | Add a task with an empty title | "Enter a title". Nothing is saved |
| 9 | Add 5 tasks with different due dates | Listed soonest first, grouped Overdue / Next 7 days / Later |
| 10 | Tick a task | Toast confirms. It moves to **Done** |
| 11 | Filter by a course | Only that course's tasks show |
| 12 | Delete a course with tasks | The confirmation says how many tasks go with it, and they disappear |
| 13 | Refresh `/tasks` | Page reloads and you stay logged in |
| 14 | Log out, then open `/dashboard` | Redirected to `/login` |
| 15 | Log in with a wrong password | "Invalid email or password" |
| 16 | Phone-sized window (DevTools 375 px) | Menu button opens the sidebar and nothing overlaps |
| 17 | Lighthouse (Chrome DevTools) | Record Performance and Accessibility scores in the README |

## Troubleshooting deploys

| Symptom | Cause / fix |
|---|---|
| Render log: `Missing required environment variables` | Set `MONGODB_URI` (and `JWT_SECRET` if you deployed manually) |
| Render log: `MongooseServerSelectionError` | Atlas Network Access is missing `0.0.0.0/0`, or the password in the URI is wrong or not encoded |
| App says "Cannot reach the server" | `VITE_API_URL` is missing or wrong. Fix it in Vercel, then **Redeploy**, because Vite reads env vars at build time |
| CORS error in the browser console | `CLIENT_ORIGIN` doesn't exactly match the Vercel URL (check `https` and the trailing slash) |
| First load takes ~40 s | Render free tier cold start. The app shows "server may be waking up". Hit `/api/health` before demos |
| 404 when refreshing a page on Vercel | Root Directory isn't `client`, so `vercel.json` wasn't picked up |
