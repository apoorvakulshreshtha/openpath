# OpenPath

A simple, accessible to-do list for people with visual impairments.

- Add, complete and delete tasks (with an optional due time)
- "Read my tasks" reads your tasks aloud, with a speed slider
- Big "Speak a task" button: say "Add finish homework at 5 PM"
- Reminders with a due date and time ("1 day before", "1 week before", …) by sound, vibration and/or
  on-screen banner, with "Mark done" and "Snooze" buttons. Reminders work while the app is open.
- Voice commands: "help", "read my tasks", "snooze", "done"
- A support profile (preferred contact method and accessibility needs) that is shared with support
- Text size and theme settings (light, dark, high contrast)

To turn on "Email support" / "Call support", fill in `src/support.js`.
- Everything is saved in your browser (localStorage) — no account needed

## Run it on your computer

```bash
npm install
npm run dev
```

Voice input works best in Chrome, Edge or Safari.
