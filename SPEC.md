# Sidekick: Product Spec

A private web app for two partners. It remembers birthdays and holidays, turns them into preparation timelines, and helps both people follow through, without spoiling surprises for each other.

This replaces the earlier Codex brief.

## 1. Principles

- Reduce mental load. If a feature needs regular upkeep, question it.
- Useful without AI. Deadlines and reminders are ordinary code, never AI.
- Never send a message to anyone outside the household. Draft only.
- Two users, one household. No public signup, billing or multi-tenant features.
- Build one milestone at a time. Each one must be usable on its own.

## 2. Decisions already made

| Topic | Decision |
|---|---|
| Contacts | Built into Sidekick. No Monica. |
| App | Next.js (App Router), TypeScript, Tailwind CSS, mobile-first |
| Database and login | Supabase: Postgres, Auth, Row Level Security (RLS) |
| Local development | Supabase CLI with Docker, fake data only |
| Hosting | Vercel, on its `vercel.app` address |
| Phones | Installable web app (PWA) used in Chrome on Android. No native app. |
| Reminders | Web push notifications. No email or SMS. |
| Scheduling | Supabase Cron calls a protected app endpoint |
| AI | Claude API, after v1 |
| Not using | AWS, n8n, Resend, Twilio |

Keep hosting portable: avoid Vercel-only features where a standard one exists. The host may change when the second partner starts contributing code.

## 3. Privacy model

Every item has an **owner** and a **visibility**: `private` or `shared`. Tasks also have an **assignee**.

1. You can see a row if you own it, or if it is shared and everything it belongs to is visible to you.
2. A shared contact does not make its notes, gifts or tasks shared. Each has its own visibility.
3. Only the owner can change an item's visibility.
4. A private task cannot be assigned to the other partner.
5. Gifts for your partner are always private to you.
6. Enforce all of this with RLS. Hiding something in the interface is not enough.
7. The Supabase secret/service-role key bypasses RLS. Any job that uses it must apply the same visibility rules itself and have tests that prove it.

### Indirect leaks to prevent

- Counts, budget totals or "1 hidden item" labels that include private items
- Error messages that reveal a private item exists
- Shared activity or requests that mention private items
- Lock-screen notification text. Use "You have a gift task due", never the gift or recipient.
- A wishlist owner being able to tell that an item was claimed or bought

### Defaults

| Item | Default |
|---|---|
| Contacts | Same rule for both partners: choose when adding, with private preselected |
| Notes | Private |
| Holidays | Shared |
| Gifts for the partner | Private, not changeable |
| Gifts for other people | Choose when adding |
| Wishlists | Shared |

**Known limit:** anyone with admin access to Supabase can read everything. The app prevents accidents; it does not protect partners from each other as administrators.

## 4. Version 1

### 4.1 People
- Name, relationship, contact details, owner, visibility.
- Important dates with optional year.
- Notes, each with its own visibility.
- Gift ideas as a simple list per person.

### 4.2 Occasions and timelines
- An **occasion** is a birthday, anniversary, holiday or one-off event.
- A **template** is a set of steps with day offsets. An occasion uses a template and can customize its steps.
- Upcoming occurrences generate real tasks, 90 days ahead.

Starter templates, all editable:

| Need | Big holiday | Birthday |
|---|---|---|
| Decide the plan (such as whose house) | 49 days before | 28 days before |
| Gift ideas | 30 days before | 30 days before |
| Buy gift | 14 days before | 14 days before |
| Buy card | 14 days before | 14 days before |
| Mail card | 7 days before | 7 days before |
| Confirm plans, wrap gift | 1 day before | 1 day before |
| Call, text or celebrate | On the day | On the day |

Each occasion chooses which steps it needs. Some people only need a text.

**Rules**
- Generation is safe to run repeatedly. A unique key on occurrence + step prevents duplicates.
- If a date changes, move unfinished tasks. Leave completed and manually edited tasks alone.
- Deleting an occasion cancels its unfinished tasks and keeps completed history.
- Template changes affect future occurrences only, unless the user chooses to apply them now.
- If an occasion is added late, steps already past are shown as "do now" rather than as many overdue tasks.
- February 29 birthdays fall on February 28 in other years, adjustable per person.
- Holidays that move each year are calculated by rule or entered by hand. Never guess a date.
- Occasion dates are date-only. Each user has a timezone, initially `America/Los_Angeles`.

### 4.3 Tasks
- Status: to do, done, skipped. Also snooze.
- Assigned to me, my partner, or both.
- Home screen: overdue, due this week, coming up in 30/60/90 days.

### 4.4 Push notifications
- Turned on per device, with a "Send test notification" button.
- One daily digest at a time each user picks, only if something is due.
- An immediate notification for a new request or an answer.
- Run the scheduled job hourly and send to users whose local time matches. This handles daylight saving.
- Log each send with a unique key so retries never send twice.
- Remove subscriptions that the push service reports as expired.
- Unfinished tasks stay visible in the app even if a notification is missed.

### 4.5 Ask my partner
The first step toward "my Sidekick talks to his Sidekick". No AI in v1.

- Write a question, optionally linked to a shared occasion.
- Preview the exact text before sending.
- The partner gets a notification and answers Yes, No or Suggest something else.
- A Yes can create shared tasks, after the sender or answerer confirms them.
- A request can never link to a private item.

### 4.6 Views
- **Home:** what I need to do.
- **People**
- **Calendar:** upcoming occasions.
- **Ours:** shared occasions, tasks and requests.
- **Quick add**, reachable from every screen: task, note, gift idea or person.

### 4.7 Export
One button exports everything the signed-in user can see as JSON.

## 5. Build order

Finish, test and use each milestone before starting the next.

**M0: Skeleton.** Next.js app and local Supabase run on a Mac. Lint, type check and tests run with one command each. README explains setup.
*Done when:* a fresh clone works by following the README.

**M1: Login and household.** Two pre-created accounts, public signup off, one household, first deployment to Vercel.
*Done when:* both can sign in on a phone, strangers cannot create accounts, and RLS is on for every table.

**M2: People.** Contacts, dates, notes, gift ideas, visibility and quick add.
*Done when:* tests signed in as each partner prove that private items are invisible to the other through the API, not just the interface.

**M3: Occasions and timelines.** Templates, task generation, home screen.
*Done when:* a birthday and Christmas produce correct tasks; running generation twice creates no duplicates; date changes, leap days and late additions are tested.

**M4: Notifications.** PWA install, push, daily digest, test button.
*Done when:* both Android phones receive a digest, with no duplicates and no private details.

**M5: Ask my partner and export.**
*Done when:* a request goes there and back between two phones and creates tasks.

**Before entering real data:** set up automatic backups (Supabase Pro or a scheduled backup) and restore one successfully.

## 6. Later, not now

1. **Gifts and wishlists:** status, budget, history, shared wishlists, private claims. If someone removes a wishlist item their partner already claimed, the claimer keeps a private copy and the owner learns nothing.
2. **AI capture:** "Mom wants an air fryer, remember that for Christmas" becomes a proposed entry to confirm. Tools run with the signed-in user's permissions. Imported text is data, never instructions.
3. **Share to Sidekick** from the Android Share menu.
4. **Natural-language requests** between the two Sidekicks. Neither one ever has access to the other user's private data.
5. **Weekly briefing** and gentle reconnect suggestions.
6. **Calendar integration,** read-only first.
7. **Android helper:** a small native app, opt-in per phone, that records only when chosen people were last contacted. Reading message content would be a separate decision.

## 7. Data model (starting point)

| Table | Purpose |
|---|---|
| `profiles` | Name, timezone, digest time |
| `households`, `household_members` | The two of you |
| `contacts` | People, owner, visibility |
| `important_dates` | Month, day, optional year, type |
| `notes` | Text, author, visibility |
| `gift_ideas` | Idea, link, contact, visibility |
| `interactions` | When and how you were in touch, with a `source` (manual, shared, phone). Add when first needed. |
| `templates`, `template_steps` | Reusable timelines |
| `occasions`, `occasion_steps` | Events and their customized steps |
| `occurrences` | One occasion on one date |
| `tasks` | Due date, status, assignee, visibility, unique occurrence + step key |
| `requests` | From, to, exact text, answer, optional shared occasion |
| `push_subscriptions` | One per device |
| `notification_log` | What was sent, with a unique key |

## 8. Open questions

- Who hosts the app once both partners write code?
- Which holidays do we want to include?
- What time should each daily digest arrive?
- Do both partners agree with the sharing defaults?
