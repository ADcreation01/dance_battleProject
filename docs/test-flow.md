# Battlekrew: what is built and how to test it, module by module

Staging app: https://battlekrew.battlekrew.workers.dev
Admin panel: https://battlekrew.battlekrew.workers.dev/admin (only a super admin can open it)

Locally (`pnpm dev`): http://localhost:3000. With no Supabase set up, the app runs on sample data and
http://localhost:3000/login shows a "preview account" picker (Audience, Judge, Organizer, Gate, Admin ...).
After `pnpm db:reset`, log in with `organizer@`, `approver@`, `gate@`, `judge@`, `dancer@` or
`admin@battlekrew.test`. The 6-digit code is in Mailpit: http://127.0.0.1:54324.

## 0. Who is who

| Role                                      | How a person gets it                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Audience (default)                        | Anyone who logs in or signs up. The name comes from the email until the person sets one on the Me tab.                                                 |
| Organizer                                 | An audience member applies at "Become an organizer"; the super admin approves.                                                                         |
| Super admin                               | Only battlekrew@gmail.com, set once in the database (see "First super admin" in docs/deploy.md). It holds no other role and sees only the admin panel. |
| Judge, approver, gate, host, co-organizer | The organizer invites by email, or a judge enters the 6-digit event code.                                                                              |
| Artist                                    | The super admin verifies an artist profile.                                                                                                            |

The role pill at the top lists only the roles an account holds. A new account sees only "Audience".
The "Phone view / Full view" button on a laptop switches between phone width and full width.

## 1. Log in and sign up (AUTH-1, AUTH-2, AUTH-3)

1. Open /login. Enter an email. A 6-digit code arrives. Enter it. The account is created on the first login. (The PRD asks for name, city and main style on first login; that screen is not built yet, so set them on the Me tab.)
2. "Continue with Google" shows only when Google login is switched on for the project.
3. Check: the pill shows only "Audience". Reload: still logged in.
4. Check: opening /admin, /organizer or /judge as a plain account shows no access, not the screen.

## 2. Organizer request and approval (ORG-1, ADM-1)

1. Log in as a new account (A). Home, then "Become an organizer". Fill organizer name, city, phone, social link, UPI ID. Send.
2. The page now says the request is waiting. A second send says "already applied".
3. Log in as the super admin (B). Open /admin, tab "Organizers". A's request is there with a count badge.
4. Approve it, or reject with a reason (a reason is required).
5. Back as A: reload. Approved shows the "Organizer" role in the pill. Rejected shows the reason.
6. B can also suspend an approved organizer (with a reason).

Known gaps: A is not emailed or notified; the approval only shows when A opens the page.

## 3. Super admin panel, /admin (ADM-1 to ADM-5)

Tabs: Organizers (approve, reject, suspend), Moderation (hide an event, profile or image with a reason),
Artists (verify), Leads ("Talk to us" enquiries with status new, contacted, converted, closed), and counts of
users, events, registrations and check-ins.

## 4. Organizer builds an event (EVT-1 to EVT-4)

1. As an approved organizer: /organizer. "New event" opens the 5-step wizard: details, categories and prices,
   format per category, judging rules, review.
2. Publish. The event appears on /events and the home page for everyone.
3. Set an end time on every event. An event is live from its start time until its end time.
4. Event page, tabs: Setup, Registrations, Payments, Staff, Results. Staff: invite judges, approvers, gate, host.

## 5. Register, pay, ticket (REG, PAY-1, PAY-2, TIX-1)

1. As an audience member: Events, open an event, pick a category, "Register". Fill the dancer name shown on screen.
2. Pay: pay the shown UPI ID, enter the 12-digit UTR, upload the screenshot (compressed to 300 KB or less). Status: pending review.
3. As organizer or approver: Payments queue. Approve (a QR ticket is made) or reject with a reason.
4. Back as the member: Tickets tab shows the QR. A rejected payment returns the entry to "pay again".

## 6. Gate check-in (TIX-2, TIX-3)

1. As gate staff: /gate/<event>. Scan the QR, or type the code under it. Results: Valid, Already checked in at HH:MM, Not approved, Wrong event, Invalid.
2. Turn the network off: scans still work from the downloaded list and sync when back online.

## 7. Judge app (JDG-1 to JDG-5)

1. As a judge: /judge. Enter the 6-digit event code, or open an invited event.
2. Battle: one tap on A, B or Tie. A 3 second undo bar appears. No confirm dialogs.
3. Stage or audition: score by criteria, or pass/fail. Offline: the vote is saved on the phone and sent when back online.
4. When every judge has voted, the round closes and the result shows to all.

## 8. Run of show, tournament, projector (LIVE-1, BAT-1 to BAT-7, STG, AUD)

1. Organizer: /organizer/events/<event>/setup, "Run of show": seed a bracket (4, 8, 16 or 32), swap two dancers, add a solo stage or audition. Then organizer or host: /control/<event>. Start a battle, next round, no-show (walkover), 7-to-smoke, timed battle.
2. Projector: /screen/<event> on the big screen. No login needed.
3. Public: /live/<event> (updates every 5 seconds), /flow/<category> (bracket), /leaderboard/<category>.
4. The "Live" tab lists events that are running now.

## 9. Profiles, crews, artists (PRO, ART)

1. Me tab: edit profile (photo, banner, styles, city, socials). Public page: /profile/<handle>.
2. Crews: /crew/new to create (captain), invite members. Public page: /crews/<slug>.
3. Artist: /artist for portfolio, after the super admin verifies.

## 10. Public site, no login (PUB-1 to PUB-4, SHR)

Home, /events (Upcoming, Live, Past), event page, /for-organizers (and the "Talk to us" form, which shows up in
admin Leads), /about, /terms, /privacy.

## 11. Automated tests

```
pnpm test        # unit tests
pnpm db:test     # SQL and row-level-security tests
pnpm test:e2e    # browser tests on phone, desktop and tablet
```
