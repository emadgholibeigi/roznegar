# Roznegar 1.1

A Persian personal planner with a Jalali calendar, task management, habit tracking, personal finance, goals, notes, and a focus timer. Built with React and TypeScript for the web, with an Android app powered by Capacitor.

Roznegar uses a right-to-left interface, account-isolated IndexedDB storage, and a PHP/MySQL synchronization API. Existing sessions remain usable offline, and queued changes resume syncing when the app is active and connected.

## Download for Android

[**Download Roznegar 1.1.0 — Android APK**](https://rango.exxastudio.ir/roznegar/downloads/roznegar-1.1.0.apk)

Download the APK to your Android device and open it to install the app. The APK is hosted separately from this source repository.

## Features

- **Today dashboard:** daily tasks, quick task entry, goals, habits, water intake, and mood tracking.
- **Jalali calendar:** Persian dates, calendar events, and scheduled tasks.
- **Task management:** priorities, categories, subtasks, recurring tasks, batch entry, list and board views, and an Eisenhower matrix.
- **Habit tracking:** daily check-ins, streaks, and weekly progress.
- **Personal finance:** income, expenses, category budgets, and recurring bills.
- **Goals and notes:** track goal progress and organize notes and journal entries.
- **Focus timer:** timed focus sessions and session history.
- **Accounts and synchronization:** phone/password sign-in, durable offline changes, multi-device synchronization, conflict resolution, and account settings.
- **Customization and backups:** light and dark themes, optional sound effects, configurable sections, JSON backup and restore, and CSV exports for tasks and finances.

## Screenshots

Mobile examples of the Persian planner interface from the earlier release. Phone status bars, browser controls, and the surrounding preview interface have been cropped out; the new account and sync screens are not shown here.

<table>
  <tr>
    <th>Today dashboard</th>
    <th>Today's tasks</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/dashboard.jpg" width="270" alt="Today dashboard with quick task entry and daily progress"></td>
    <td><img src="docs/screenshots/today-tasks.jpg" width="270" alt="Today's task list with priorities and recurring tasks"></td>
  </tr>
  <tr>
    <th>Goals overview</th>
    <th>Daily habits and well-being</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/goals-overview.jpg" width="270" alt="Goal progress and today's calendar events on the dashboard"></td>
    <td><img src="docs/screenshots/daily-habits.jpg" width="270" alt="Daily habit checklist, water intake controls, and mood tracking"></td>
  </tr>
  <tr>
    <th>Jalali calendar</th>
    <th>Task management</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/calendar.jpg" width="270" alt="Jalali month calendar with task counts and priority flags"></td>
    <td><img src="docs/screenshots/tasks.jpg" width="270" alt="Task management with search, filters, batch entry, and view options"></td>
  </tr>
  <tr>
    <th>Habit tracker</th>
    <th>More sections</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/habits.jpg" width="270" alt="Habit tracking grid with daily check-ins"></td>
    <td><img src="docs/screenshots/more-menu.jpg" width="270" alt="Mobile menu for finance, goals, notes, focus timer, and settings"></td>
  </tr>
</table>

## Run locally

Requires **Node.js 22.12 or later** and npm.

```sh
git clone https://github.com/emadgholibeigi/roznegar.git
cd roznegar
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Set `VITE_API_BASE_URL` in your private `.env.local` file to your own API entry point. First-time sign-in requires a running API; see [backend setup](server/README.md). The example URL targets a local development server. All `VITE_` variables are public client configuration and must never contain secrets.

## Build for the web

```sh
npm run build
npm run preview
```

The production build is written to `dist/`. The preview command serves the build locally. Configure your own HTTPS API URL before building a deployed web or Android client; deployment-specific values are not included in this repository.

## Build an Android APK

Requires **Java 21 or later** and an installed Android SDK. The native Android project is included in this repository.

```sh
npm ci
npm run android:build
```

This command builds the web app, syncs it into the Android project, and builds a debug APK:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

The debug APK is intended for direct installation and testing. For store distribution, create a release build and sign it with your own signing key.

To sync the web build manually or open the native project in Android Studio:

```sh
npm run build
npm run android:sync
npm run android:open
```

## Backend and optional integration

- [`server/`](server/README.md): PHP authentication and account-isolated synchronization API, SQL schema, validation, and local integration tests.
- [`integrations/rango/`](integrations/rango/INTEGRATION.md): separate optional Rango game API; it is not required by the Roznegar client.

The API requires PHP 8.2+ (8.3 recommended), PDO MySQL, mbstring, and MySQL/MariaDB with InnoDB. Use private environment variables or a private configuration file outside the public web root. The included SQL contains schema definitions only.

Phone numbers identify accounts; SMS verification and SMS password recovery are not implemented. Existing local changes remain available if a session expires, but synchronization requires signing in again.

## Checks

```sh
npm run lint
npm test
npm run build
```

The unit tests cover Jalali date conversion, recurring tasks, batch task creation, planner analytics, and sync record/conflict logic. Backend validation and SQL integration checks are documented in [server/README.md](server/README.md). All database checks must use an isolated test database.

## Publication scope

This source release includes application code, generic configuration examples, SQL schemas, and local tests. Production environment files, private database settings, hosting credentials and tools, delivery reports, user data, signing keys, APKs, and release archives are excluded.

## Technology

React · TypeScript · Vite · Tailwind CSS · Lucide icons · Capacitor Android

Application data and pending changes are stored per account in IndexedDB and synchronized through the configured API. Session tokens are stored in the same origin-scoped storage; passwords are not stored locally. JSON backup/restore and task/finance CSV exports remain available in Settings.
