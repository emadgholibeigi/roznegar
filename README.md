# Roznegar

A Persian personal planner with a Jalali calendar, task management, habit tracking, personal finance, goals, notes, and a focus timer. Built with React and TypeScript for the web, with an Android app powered by Capacitor.

Roznegar uses a right-to-left interface and stores application data locally on your device through `localStorage`.

## Features

- **Today dashboard:** daily tasks, quick task entry, goals, habits, water intake, and mood tracking.
- **Jalali calendar:** Persian dates, calendar events, and scheduled tasks.
- **Task management:** priorities, categories, subtasks, recurring tasks, batch entry, list and board views, and an Eisenhower matrix.
- **Habit tracking:** daily check-ins, streaks, and weekly progress.
- **Personal finance:** income, expenses, category budgets, and recurring bills.
- **Goals and notes:** track goal progress and organize notes and journal entries.
- **Focus timer:** timed focus sessions and session history.
- **Customization and backups:** light and dark themes, optional sound effects, configurable sections, JSON backup and restore, and CSV exports for tasks and finances.

## Screenshots

Mobile views of the Persian interface. Phone status bars, browser controls, and the surrounding preview interface have been cropped out.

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
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Build for the web

```sh
npm run build
npm run preview
```

The production build is written to `dist/`. The preview command serves the build locally.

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

## Checks

```sh
npm run lint
npm test
npm run build
```

The unit tests cover Jalali date conversion, recurring tasks, batch task creation, and analytics for habits, tasks, finances, and goals.

## Technology

React · TypeScript · Vite · Tailwind CSS · Lucide icons · Capacitor Android

Application state is stored locally. JSON backup and restore are available in Settings; tasks and financial records can also be exported as CSV.
