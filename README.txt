OPENPATH - QUICK GUIDE
======================

OpenPath is a simple to-do list made for people with visual impairments.
You can use it with a keyboard, a screen reader, or your voice.

Live link: https://openpath-alpha.vercel.app


WHAT IT DOES
------------
- Add, finish, and delete tasks
- Set a due date, due time, and a reminder
- "Read my tasks" reads today's tasks out loud (with a speed slider)
- "Speak a task" lets you add a task by talking
- Change text size and colors (light, dark, high contrast)
- A Help button in the top-right corner, always in the same spot
- Everything saves on your device. No account needed.


HOW TO USE IT
-------------
Add a task by typing:
  Type in the "Task" box, pick a date and time if you want,
  then press "Add task" or the Enter key.

Add a task by talking:
  Press the big "Speak a task" button and say something like:
    "Add finish homework at 5 PM"
    "Add dentist tomorrow at 3 PM"
  OpenPath will say back what it added.

Other things you can say after pressing "Speak a task":
  "Help"          - opens the help
  "Read my tasks" - reads today's tasks out loud
  "Snooze"        - snoozes a reminder for 10 minutes
  "Done"          - marks the reminder's task as done

Reminders:
  When a reminder is due, a bar shows at the bottom of the screen
  with "Mark done", "Snooze 10 minutes", and "Dismiss" buttons.
  In Settings, choose sound, vibration, and/or a pop-up banner.
  Note: reminders only work while OpenPath is open in your browser.

Keyboard:
  Tab = move forward    Shift + Tab = move back
  Space or Enter = press a button    Escape = close Help


GOOD TO KNOW
------------
- Voice works best in Chrome, Edge, or Safari (not Firefox).
- The first time you use voice, click "Allow" when the browser
  asks to use your microphone.
- Vibration only works on Android phones.
- Your tasks are saved in this browser only. A different browser
  or device will have its own list.


FOR THE OWNER (UPDATING THE APP)
--------------------------------
Run it on your computer:
  cd ~/openpath
  npm install
  npm run dev
  Then open the link it shows (like http://localhost:5173).

Put changes online:
  cd ~/openpath
  git add -A
  git commit -m "Describe your change"
  git push
  npx vercel --prod

Turn on "Email support" / "Call support":
  Open src/support.js and fill in SUPPORT_EMAIL and/or SUPPORT_PHONE,
  then put the changes online (steps above).
