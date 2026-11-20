# User guide

TraceKiln is organised around one idea: work belongs to a project, and what you can
do inside it depends on your global role. This guide covers signing in, the shared
layout, each role, and the most common end-to-end tasks.

## 1. Signing in and registering

1. Open the app (default <http://localhost:5173>).
2. Enter your email and password, then choose **Sign in**.
3. Use the seeded demo accounts from the table below, or create an account with
   **Create one**.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| Test lead | `lead@example.com` | `Lead@12345` |
| Tester | `tester1@example.com` | `Tester@12345` |
| Tester | `tester2@example.com` | `Tester@12345` |
| Read-only | `readonly@example.com` | `Readonly@12345` |

Registration always creates a **tester** account. An administrator can promote it
later from **Users**. Accounts deactivated by an admin are signed out on their next
request. After several failed sign-in attempts the API returns "too many
authentication attempts"; wait 15 minutes or ask an administrator to disable the
limit for the demo environment.

## 2. The shared layout

- **Sidebar** - Dashboard, Analytics, Projects, Test cases, Test suites, Executions,
  My assignments, Defects and Users. Items you do not have permission for are
  hidden, not just disabled.
- **Project switcher** (header) - chooses the active project. Every list, chart and
  form is scoped to it, and the choice is remembered in the browser.
- **"All projects"** - available to admins (and shown to other roles as the union of
  their memberships). Creation forms and CSV export need one specific project, so
  switch to a project first.
- **Theme button** - toggles light and dark mode. The preference is stored locally
  and defaults to your operating system setting.
- **Account area** - shows your name and role badge; the arrow button signs you out.

Every destructive action (delete case, delete suite, remove member) asks for
confirmation. Toasts confirm success and explain errors. When data is loading you
see skeletons; when nothing matches you see an empty state.

## 3. What each role can do

| Area | Admin | Test lead | Tester | Read-only |
|---|---|---|---|---|
| Projects | All projects, create/edit, manage members | Member projects, create/edit, manage members | View member projects | View member projects |
| Test cases | Create/edit/delete/bulk/export | Create/edit/delete/bulk/export | View/export | View/export |
| Test suites | Create/edit/delete, add/remove cases, run | Same, in member projects | View and run assigned suites | View only |
| Executions | Assign, execute any, comment, attach | Assign, execute any, comment, attach | Execute own assignments, comment, attach | View only |
| Defects | Create/update | Create/update | Create/update | View only |
| Users | List, change roles, activate/deactivate | - | - | - |
| Analytics | All projects | Member projects | Member projects | Member projects |

Server-side permission checks are authoritative; hiding a control in the UI is a
convenience, not the security boundary.

## 4. Administrator

### Manage users

1. Open **Users** in the sidebar.
2. Search or page through accounts. Each row shows name, email, role and status.
3. Change a role with the role selector (admin, test lead, tester, read-only).
4. Use the status action to deactivate or reactivate an account.

Guardrails: you cannot deactivate yourself, and the last active administrator cannot
be demoted or deactivated. New accounts created through registration start as
testers and also appear here.

### Manage any project

Admins see every project. Open **Projects** to create a project, edit its
description/version/status, or open a project to add and remove members. Removing
the final member is refused so a project is never orphaned.

### Investigate quality across teams

Set the switcher to **All projects** and open **Dashboard** or **Analytics** for a
workspace-wide view, including defect density and tester progress.

## 5. Test lead

A test lead works inside projects they belong to. The usual flow is: create a
project, add testers, build the case catalogue, group cases into suites, and assign
runs.

### Create a project

1. **Projects -> New project**.
2. Enter a name (required), description and version, then save.
3. Open the project and use **Add member** to add testers and other leads.
   You are added automatically as a member when you create a project.

### Create a test case

1. Select the target project in the header.
2. **Test cases -> New test case**.
3. Fill in title, description, priority and type.
4. Optionally add preconditions, postconditions and tags (press Enter after each
   tag; duplicates are ignored).
5. Build the steps: each step has an **action** and an **expected result**. Add,
   remove and reorder steps as needed. At least one step is required.
6. Save. The new case appears in the list and can be filtered by priority, type,
   tag, suite or free text.

Server-side sanitisation strips HTML from free text, mutes duplicate tags and caps
tags, title and description lengths.

### Edit, bulk-edit or delete cases

- Open a case and choose **Edit** to change fields or replace its steps.
- In the list, tick one or more rows to reveal the bulk toolbar:
  **Change priority**, **Add to suite**, **Delete**. Bulk actions only touch cases
  in projects you can access.
- **Export CSV** downloads the current filter result for the selected project.
  Formula-leading values are escaped so spreadsheets cannot execute them.

### Build and run a suite

1. **Test suites -> New suite**, choose the project and give it a name.
2. Open the suite and **Add cases**; the picker searches the same project only.
3. Remove cases with the row action. Positions are preserved in the order added.
4. Use **Run suite**, optionally assigning the run to a tester, and confirm.
5. The app opens the run view. A progress bar tracks how many executions are
   pending, passed, failed, blocked or skipped.
6. The suite page's **Latest report** panel shows totals, pass rate and per-case
   latest results, including cases that have never run.

Running an empty suite is refused.

### Assign ad hoc work

1. **Executions -> Assign work** (or the assign action on the executions page).
2. Pick a tester, then pick one or more cases. All cases must belong to one project.
3. Confirm. One pending execution is created per case with a shared run identifier.

Testers can only start runs assigned to themselves; leads and admins can assign to
anyone and run suites on behalf of a tester.

## 6. Tester

### See your work

- **My assignments** lists pending executions assigned to you, most urgent first.
- **Executions** shows all executions you can read; filter by status, project,
  suite or run.

### Record a result

1. Open an execution from **My assignments**, the executions table or a run page.
2. Review the steps and expected results.
3. Choose **Pass**, **Fail**, **Blocked** or **Skipped**.
4. Optionally add a comment, then submit. The executed-by user and timestamp are
   recorded, and the case's progress updates.

Every status change appends an entry to the execution **History** panel. History is
loaded lazily when you expand it and cannot be edited or deleted, so it is a reliable
audit trail. Testers can execute only their own or unassigned work; attempting
someone else's assignment returns a permission error.

### Comment and attach evidence

- Use the comments box on an execution to discuss retests or environment problems.
  Comments are chronological and sanitised.
- Upload logs, screenshots or PDFs with the attachment control. Allowed extensions:
  `.png`, `.jpg`, `.jpeg`, `.pdf`, `.txt`, `.log`, `.csv`; maximum 5 MB per file.
  Files are stored with random names and served only through authenticated
  download links.

### Raise a defect

1. Record a **Fail** result first; defects can only be linked to failed executions.
2. On the failed execution choose **Create defect**.
3. The title is prefilled from the test case. Add a description and severity.
4. Save, then track it under **Defects** by status and severity.

Updating a defect (for example `open -> in_progress -> resolved -> closed`) is
available from the defect row. Reopening uses the `reopened` status.

## 7. Read-only

Read-only users can explore everything that is project-visible:

- Browse projects, members, test cases, suites, executions, history and comments.
- Open the dashboard and analytics pages with charts and defect metrics.
- Export test cases to CSV for the selected project.
- Open attachment downloads where permitted by project membership.

Write controls (create, edit, delete, assign, execute, comment, upload, defect
actions) are hidden, and direct API attempts return `403`.

## 8. Reading the dashboard and analytics

The **Dashboard** is the quick overview: execution totals, pass rate, coverage,
open defects, recent activity, a status pie chart and a trend line.

The **Analytics** page adds:

- **KPI cards** - pass rate, coverage, executions and defects.
- **Execution trend** (line) - passed, failed and blocked per day for the selected
  window (1-365 days, default 30).
- **Result distribution** (pie) - pass/fail/blocked/skipped/pending.
- **Results by priority** and **Results by test type** (bar charts) - where failures
  concentrate.
- **Tester progress** - assigned vs completed vs pass rate per tester.
- **Defect analytics** - totals by severity and status plus density per test case
  and per 100 executions.

Coverage is the share of test cases with at least one non-pending execution. Pass
rate counts passed divided by completed (non-pending) executions. Use the project
switcher and trend-window selector to change scope; the numbers refresh from cache
within 15 minutes of a write, or immediately after the relevant write invalidates it.

## 9. Common questions

**Why can't I create anything?** You are either read-only or the project switcher is
set to **All projects**. Choose a specific project you are a member of.

**Why is a case missing from a suite report?** Reports only include cases currently
in the suite. Cases that were removed no longer appear; never-run cases appear as
`not_run`.

**Why did an assignment fail?** All selected cases must share one project, the
assignee must be active and allowed to be assigned work, and testers cannot assign
work to other people.

**Why did my upload fail?** Check the extension and MIME type against the whitelist
and keep the file at or under 5 MB.

**Why do I see a rate-limit error?** Writes are capped per user per hour and auth
attempts per IP. Wait for the window to reset or ask an administrator to relax the
limit for a demo.

**Can I change the theme?** Yes, use the sun/moon button in the header. The choice is
remembered per browser.
