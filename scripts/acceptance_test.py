"""Final acceptance test: walks every user story in a real browser.

Runs against the production build (vite preview on :4173) and the in-memory
API (:5000), so no database is needed. See docs/TESTING.md#final-acceptance-run.

    cd server && CLIENT_ORIGIN=http://localhost:4173 PORT=5000 npm run dev:memory
    cd client && VITE_API_URL=http://localhost:5000 npx vite build && npx vite preview --port 4173
    pip install playwright && python -m playwright install chromium
    python scripts/acceptance_test.py            # exit code 0 = every check passed

Each failure prints the check name and the first line of the error, and saves a
full-page screenshot to scripts/acceptance-shots/ so you can see what the
browser saw.
"""
import os
import re, sys, datetime as dt
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("WEB_URL", "http://localhost:4173")
SHOTS = os.path.join(os.path.dirname(__file__), "acceptance-shots")
os.makedirs(SHOTS, exist_ok=True)
results = []


def check(name, fn):
    try:
        fn()
        results.append(("PASS", name, ""))
        print("PASS", name, flush=True)
    except Exception as e:  # noqa: BLE001
        msg = (str(e).splitlines() or [repr(e)])[0][:200]
        results.append(("FAIL", name, msg))
        print("FAIL", name, "--", msg, flush=True)
        page.screenshot(path=f"{SHOTS}/fail-{len(results)}.png", full_page=True)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None)
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    email = f"tester{dt.datetime.now():%H%M%S}@example.edu"
    pw = "studysync1"

    # --- Landing + route protection ---
    def landing():
        page.goto(BASE)
        expect(page.get_by_text("Turn a pile of deadlines")).to_be_visible()
    check("Landing page loads", landing)

    def protected():
        page.goto(BASE + "/dashboard")
        page.wait_for_url(re.compile(r"/login"), timeout=8000)
    check("Protected route redirects a logged-out visitor to /login", protected)

    def not_found():
        page.goto(BASE + "/no-such-page")
        expect(page.get_by_role("heading", name="This page is not on the schedule")).to_be_visible()
    check("Unknown URL shows a not-found page", not_found)

    # --- SSS-1 register ---
    def reg_validation():
        page.goto(BASE + "/register")
        page.get_by_label("Your name").fill("Test Student")
        page.get_by_label("Email").fill("not-an-email")
        page.get_by_label("Password", exact=True).fill("short")
        page.get_by_label("Confirm password").fill("different")
        page.get_by_role("button", name=re.compile("create", re.I)).click()
        expect(page.locator(".field-error").first).to_be_visible()
        assert "/register" in page.url
    check("SSS-1 invalid sign-up shows field errors and stays on the form", reg_validation)

    def reg_ok():
        page.get_by_label("Email").fill(email)
        page.get_by_label("Password", exact=True).fill(pw)
        page.get_by_label("Confirm password").fill(pw)
        page.get_by_role("button", name=re.compile("create", re.I)).click()
        page.wait_for_url(re.compile(r"/dashboard"), timeout=10000)
    check("SSS-1 valid sign-up creates the account and opens the dashboard", reg_ok)

    def logout():
        page.get_by_role("button", name=re.compile("log out", re.I)).first.click()
        page.wait_for_url(re.compile(r"/(login|$)"), timeout=8000)
    check("Log out works", logout)

    def reg_dup():
        page.goto(BASE + "/register")
        page.get_by_label("Your name").fill("Test Student")
        page.get_by_label("Email").fill(email)
        page.get_by_label("Password", exact=True).fill(pw)
        page.get_by_label("Confirm password").fill(pw)
        page.get_by_role("button", name=re.compile("create", re.I)).click()
        expect(page.get_by_text(re.compile("already", re.I)).first).to_be_visible()
    check("SSS-1 duplicate email is rejected with a clear message", reg_dup)

    # --- SSS-2 login ---
    def login_bad():
        page.goto(BASE + "/login")
        page.get_by_label("Email").fill(email)
        page.get_by_label("Password").fill("wrongpass1")
        page.get_by_role("button", name=re.compile("log in", re.I)).click()
        expect(page.get_by_role("alert").first).to_be_visible()
        assert "/login" in page.url
    check("SSS-2 wrong password shows one generic error", login_bad)

    def login_ok():
        page.get_by_label("Password").fill(pw)
        page.get_by_role("button", name=re.compile("log in", re.I)).click()
        page.wait_for_url(re.compile(r"/dashboard"), timeout=10000)
    check("SSS-2 correct login opens the dashboard", login_ok)

    def stays():
        page.reload()
        page.wait_for_load_state("networkidle")
        assert "/dashboard" in page.url, page.url
    check("SSS-2 session survives a page reload", stays)

    # --- SSS-3 courses ---
    def course_add():
        page.goto(BASE + "/courses")
        page.get_by_role("button", name=re.compile("add (your first )?course", re.I)).first.click()
        page.get_by_label("Course name").fill("CS 350 Algorithms")
        page.get_by_label("Credit hours").fill("3")
        page.get_by_role("dialog").get_by_role("button", name=re.compile("save|add|create", re.I)).last.click()
        expect(page.get_by_text("CS 350 Algorithms").first).to_be_visible()
    check("SSS-3 add a course", course_add)

    def course_empty():
        page.get_by_role("button", name=re.compile("add (your first )?course", re.I)).first.click()
        page.get_by_role("dialog").get_by_role("button", name=re.compile("save|add|create", re.I)).last.click()
        expect(page.get_by_role("dialog").locator(".field-error").first).to_be_visible()
        page.get_by_label("Course name").fill("BIO 101")
        page.get_by_role("dialog").get_by_role("button", name=re.compile("save|add|create", re.I)).last.click()
        expect(page.get_by_text("BIO 101").first).to_be_visible()
    check("SSS-3 empty course name is rejected; second course added", course_empty)

    def course_edit():
        page.get_by_role("button", name=re.compile("edit.*BIO 101", re.I)).first.click()
        page.get_by_label("Course name").fill("BIO 102 Genetics")
        page.get_by_role("dialog").get_by_role("button", name=re.compile("save", re.I)).last.click()
        expect(page.get_by_text("BIO 102 Genetics").first).to_be_visible()
    check("SSS-3 edit a course", course_edit)

    # --- SSS-4 tasks ---
    def due(days, hour=18):
        d = dt.datetime.now() + dt.timedelta(days=days)
        return d.replace(hour=hour, minute=0).strftime("%Y-%m-%dT%H:%M")

    def add_task(title, days, hours, course=None):
        page.get_by_role("button", name=re.compile("add (a )?task", re.I)).first.click()
        dlg = page.get_by_role("dialog")
        dlg.get_by_label("Title").fill(title)
        if course:
            dlg.get_by_label("Course").select_option(label=course)
        dlg.get_by_label("Due").fill(due(days))
        dlg.get_by_label("Estimated hours").fill(str(hours))
        dlg.get_by_role("button", name=re.compile("save|add", re.I)).last.click()
        expect(page.get_by_role("dialog")).to_have_count(0)

    def task_invalid():
        page.goto(BASE + "/tasks")
        page.get_by_role("button", name=re.compile("add (a )?task", re.I)).first.click()
        dlg = page.get_by_role("dialog")
        dlg.get_by_role("button", name=re.compile("save|add", re.I)).last.click()
        expect(dlg.locator(".field-error").first).to_be_visible()
        dlg.get_by_label("Estimated hours").fill("-3")
        dlg.get_by_role("button", name=re.compile("save|add", re.I)).last.click()
        expect(dlg.locator(".field-error").first).to_be_visible()
        page.keyboard.press("Escape")
    check("SSS-4 missing title/due date and negative hours are rejected", task_invalid)

    def tasks_add():
        page.goto(BASE + "/tasks")
        add_task("Problem set 5", 6, 4, "CS 350 Algorithms")
        add_task("Lab report", 2, 3, "BIO 102 Genetics")
        add_task("Midterm review", 9, 6, "CS 350 Algorithms")
        body = page.locator("main").inner_text()
        assert body.index("Lab report") < body.index("Problem set 5") < body.index("Midterm review"), "not in due-date order"
    check("SSS-4 tasks are added and listed in due-date order", tasks_add)

    def task_complete():
        page.get_by_role("checkbox", name='Mark "Lab report" as done').check()
        # Completed tasks leave the open list and appear under the "Done" filter
        expect(page.get_by_text('Marked "Lab report" done').first).to_be_visible()
        expect(page.get_by_role("checkbox", name='Mark "Lab report" as done')).to_have_count(0)
    check("SSS-4 mark a task complete", task_complete)

    def task_filter():
        grp = page.get_by_role("group", name="Filter by course")
        grp.get_by_role("button", name="CS 350 Algorithms").click()
        page.wait_for_timeout(600)
        txt = page.locator("main").inner_text()
        assert "Problem set 5" in txt and "Lab report" not in txt, "filter did not hide other course"
        grp.get_by_role("button", name="All courses").click()
    check("SSS-4 filter tasks by course", task_filter)

    # --- SSS-5 plan ---
    def plan():
        page.goto(BASE + "/dashboard")
        page.wait_for_load_state("networkidle")
        txt = page.locator("main").inner_text()
        assert re.search(r"Problem set 5|Midterm review", txt), "no study blocks on the dashboard"
        page.screenshot(path=f"{SHOTS}/dashboard.png", full_page=True)
    check("SSS-5 dashboard shows today's study plan blocks", plan)

    # --- SSS-6 calendar ---
    def cal():
        page.goto(BASE + "/calendar")
        page.wait_for_load_state("networkidle")
        expect(page.get_by_role("button", name="Next week")).to_be_visible()
        assert re.search(r"Problem set 5|Midterm review", page.locator("main").inner_text())
        page.get_by_role("button", name="Next week").click()
        page.get_by_role("button", name="This week").click()
        page.screenshot(path=f"{SHOTS}/calendar.png", full_page=True)
    check("SSS-6 weekly calendar shows blocks and browses weeks", cal)

    # --- SSS-8 focus ---
    def focus():
        page.goto(BASE + "/focus")
        page.wait_for_load_state("networkidle")
        page.get_by_role("button", name=re.compile("^start", re.I)).first.click()
        expect(page.get_by_role("button", name=re.compile("pause", re.I)).first).to_be_visible()
        page.get_by_role("button", name=re.compile("pause", re.I)).first.click()
        expect(page.get_by_role("button", name=re.compile("resume", re.I)).first).to_be_visible()
        page.screenshot(path=f"{SHOTS}/focus.png", full_page=True)
    check("SSS-8 focus timer starts, pauses and resumes", focus)

    # --- SSS-10 progress ---
    def progress():
        page.goto(BASE + "/progress")
        page.wait_for_load_state("networkidle")
        expect(page.get_by_text("Study streak").first).to_be_visible()
        expect(page.get_by_text("Tasks completed this week").first).to_be_visible()
        page.screenshot(path=f"{SHOTS}/progress.png", full_page=True)
    check("SSS-10 progress page shows stats", progress)

    # --- SSS-3 delete course (soft-deletes its tasks) ---
    def course_delete():
        page.goto(BASE + "/courses")
        page.get_by_role("button", name=re.compile("delete.*BIO 102", re.I)).first.click()
        page.get_by_role("dialog").get_by_role("button", name=re.compile("delete", re.I)).last.click()
        expect(page.get_by_text("BIO 102 Genetics")).to_have_count(0)
        page.goto(BASE + "/tasks")
        page.wait_for_load_state("networkidle")
        assert "Lab report" not in page.locator("main").inner_text()
    check("SSS-3 delete a course also removes its tasks", course_delete)

    # --- Mobile layout ---
    def mobile():
        m = browser.new_context(viewport={"width": 375, "height": 812}, storage_state=ctx.storage_state())
        mp = m.new_page()
        mp.goto(BASE + "/dashboard")
        mp.wait_for_load_state("networkidle")
        w = mp.evaluate("document.documentElement.scrollWidth")
        mp.screenshot(path=f"{SHOTS}/mobile.png", full_page=True)
        m.close()
        assert w <= 380, f"horizontal overflow: {w}px"
    check("Phone layout (375 px) has no horizontal scrolling", mobile)

    def no_js_errors():
        assert not errors, errors[:3]
    check("No uncaught JavaScript errors during the run", no_js_errors)

    browser.close()

print(f"\n{sum(r[0]=='PASS' for r in results)}/{len(results)} passed")
sys.exit(0 if all(r[0] == "PASS" for r in results) else 1)
