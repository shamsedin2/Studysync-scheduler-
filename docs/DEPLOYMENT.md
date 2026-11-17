# Deployment guide

The **API** runs on Render, the **frontend** on Vercel and the **database** on MongoDB Atlas. All three have free tiers. After the first manual deploy below, **GitHub Actions takes over**: every merge to `main` is tested, then deployed to both, then smoke-tested ([CI_CD.md](CI_CD.md)).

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
3. Paste both URLs at the top of `README.md`. Don't push yet: finish step 5 first so that push exercises the full pipeline.

## 5. Automated deployment (CI/CD)

`render.yaml` sets `autoDeploy: false` and `client/vercel.json` turns off Vercel's production Git deploys, so **only GitHub Actions deploys production**, and only after every check passes.

| Trigger | What happens |
|---|---|
| Pull request | Lint, tests and build for both apps. Vercel posts a preview URL. Merging is blocked until the checks pass (with branch protection) |
| Merge / push to `main` | The same checks, then the Render deploy hook (pinned to the tested commit) and `vercel deploy --prebuilt --prod`, then a smoke test until `/api/health` reports the new commit |
| Every 30 min | The uptime monitor checks `/api/health` and the web app |

Finish the **one-time setup in [CI_CD.md](CI_CD.md#one-time-setup-15-minutes)**: Render deploy hook, Vercel token and IDs, GitHub secrets and variables, and branch protection. Then push the README change from step 4 and watch **Actions → CI/CD** go green end to end.

## 6. Verification checklist (do this on the live URLs)

| # | Check | Expected |
|---|---|---|
| 1 | Open `<api>/api/health` | `{"status":"ok", "checks":{"database":"up"}, "commit":"<latest main sha>"}` |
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
| 17 | Dashboard → **Today's plan** | Study blocks appear within your hours per day. Overdue work is first |
| 18 | Plan **Settings** → 2 h/day, *Deadline first* → Save | Toast confirms, and the plan re-calculates immediately |
| 19 | A task that can't fit (e.g. 30 h due tomorrow) | Yellow "Not enough time" warning naming the task and the shortfall |
| 20 | **Calendar** → next week → this week | Blocks and deadlines on the correct days. "This week" is disabled on the current week |
| 21 | **Focus** from a plan block | The task is preselected. Start → the tab title counts down |
| 22 | **Finish & log** after 2+ minutes | Toast "Logged N min…". Today's sessions and the task's logged time update |
| 23 | Back to the dashboard | The task's planned hours went down by the logged time |
| 24 | **Progress** | Tiles, the chart with a tooltip on hover/Tab, "Show as table", the per-course table. Toggle 30 days |
| 25 | Phone-sized window on Calendar, Focus, Progress | Columns stack. Nothing overflows |
| 26 | `curl -i <api>/api/nope` | 404 JSON with an `X-Request-Id` header |
| 27 | Lighthouse (Chrome DevTools) | Record Performance and Accessibility scores in the README |

## Troubleshooting deploys

| Symptom | Cause / fix |
|---|---|
| Render log: `Missing required environment variables` | Set `MONGODB_URI` (and `JWT_SECRET` if you deployed manually) |
| Render log: `MongooseServerSelectionError` | Atlas Network Access is missing `0.0.0.0/0`, or the password in the URI is wrong or not encoded |
| App says "Cannot reach the server" | `VITE_API_URL` is missing or wrong. Fix it in Vercel, then **Redeploy**, because Vite reads env vars at build time |
| CORS error in the browser console | `CLIENT_ORIGIN` doesn't exactly match the Vercel URL (check `https` and the trailing slash) |
| First load takes ~40 s | Render free tier cold start. The app shows "server may be waking up". Hit `/api/health` before demos |
| 404 when refreshing a page on Vercel | Root Directory isn't `client`, so `vercel.json` wasn't picked up |
| Pushed to `main` but nothing deployed | Expected without secrets: the deploy jobs show a ⚠ warning. Add them ([CI_CD.md](CI_CD.md#3-github-secrets-and-variables)) |
| Smoke test times out | Render build failed or is slow. See [DEBUGGING.md §5.3](DEBUGGING.md#53-smoke-test-fails) |
