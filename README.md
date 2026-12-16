# FocusApp

A cross-platform productivity app built with React Native, Expo and TypeScript. It combines a task manager, a 24-hour visual day scheduler and a Pomodoro focus timer. The three screens are connected, and every connection is optional.

Runs on iOS (Expo Go), web, and Android (untested on a physical device).

---

## Features

**Tasks**
- Add, complete and delete tasks
- Colour-coded tags (add and remove them in Settings)
- Progress bar for completed tasks
- Long-press a task to add it to your schedule, edit its time or remove it

**Schedule**
- 24-hour vertical timeline with a live current-time indicator
- Add, edit and delete time blocks, with overlap handling (side-by-side columns)
- Day navigation and a calendar date picker
- Blocks created from a task stay linked to it (🔗). Edit either side and the other updates.

**Timer**
- Pomodoro timer with focus and break sessions and renameable session labels
- Optionally link the timer to the schedule block that is active right now. The duration syncs to the time remaining in the block.

**Settings**
- Manage tags and rename session labels
- Google Calendar sync: coming soon

---

## Tech stack

| Area | Choice |
|---|---|
| Framework | React Native 0.81, Expo SDK 54 |
| Language | TypeScript |
| Navigation | React Navigation (bottom tabs + native stack) |
| Storage | AsyncStorage with schema versioning (`{ version, data }`) |
| Graphics | react-native-svg |

## Architecture notes

- **State lives in `App.tsx`** (tasks, tags, blocks, labels) and is passed down as props. There is no global store or Context, which keeps the data flow easy to trace at this size.
- **Task ↔ block linking** goes through `taskId` on a block and `scheduledDate/Start/End` on a task. Updates run both ways.
- **Date keys use `toLocaleDateString('en-CA')`** (`YYYY-MM-DD` in local time) instead of `toISOString()`, which shifts the day in UTC.
- **Platform-specific pickers.** iOS and Android use the native `@react-native-community/datetimepicker`. Web uses custom `WheelPicker` and `WebCalendar` components, because the native picker doesn't exist there.
- **Custom `BottomSheet` and `ConfirmDialog`.** `Alert.alert` is a no-op on web. On iOS, showing a second `Modal` while a sheet is open can freeze the UI, so dialogs open from the sheet's `onClosed` callback.
- **Persistence.** Data is saved on every change and loaded on startup. If the stored schema version doesn't match, the app falls back to defaults instead of crashing.

---

## Getting started

**Requirements:** Node.js 20 or newer (see `.nvmrc`), npm, and the Expo Go app on your phone (optional).

```bash
git clone https://github.com/JasThakker39/iOS-Productivity-App.git
cd iOS-Productivity-App
nvm use          # picks up Node 20 from .nvmrc
npm install
npx expo start
```

Then:
- press `w` to open the web version
- scan the QR code with the iPhone camera to open it in Expo Go
- press `a` for an Android emulator, if you have one

If something behaves oddly after changing dependencies, run `npx expo start --clear`.

### Notes

- **Expo Go only.** The project doesn't use `expo-dev-client`. It changes the app's URL scheme and Expo Go then fails to connect.
- Node 18 won't work. Expo's CLI needs `Array.prototype.toReversed`, which Node 20 has.

---

## Project structure

```
App.tsx                 root: state, persistence, navigation
screens/                Tasks, Schedule, Timer, Settings (+ settings/ sub-screens)
components/             BottomSheet, ConfirmDialog, TimePicker, DatePicker,
                        WheelPicker.web, WebCalendar
services/googleAuth.ts  OAuth token helpers (for the upcoming Calendar sync)
storage/storage.ts      versioned AsyncStorage wrapper
types/                  Task, Block, Tag, navigation types
```

---

## Roadmap

- [ ] Google Calendar sync (OAuth 2.0 + PKCE helpers are written. Finishing it needs a development build, because Expo Go can't handle custom URL schemes.)
- [ ] Layout for wide desktop screens
- [ ] Android device testing
- [ ] iOS standalone build (TestFlight)
- [ ] Accessibility labels and an error boundary

---

## Author

Jas Thakker, [@JasThakker39](https://github.com/JasThakker39)
