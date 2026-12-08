import { useEffect, useRef, useState } from 'react'
import { formatTime, parseSpokenTask } from './parseTask.js'
import {
  REMIND_OPTIONS,
  SNOOZE_MINUTES,
  describeReminder,
  describeTask,
  describeWhen,
  isAlerting,
  isToday,
  playBeep,
  snoozeUntil,
  todayString,
} from './reminders.js'
import {
  CONTACT_METHODS,
  DEFAULT_PROFILE,
  NEEDS,
  SUPPORT_EMAIL,
  SUPPORT_PHONE,
  supportSummary,
} from './support.js'
import Tour from './Tour.jsx'

const TASKS_KEY = 'openpath.tasks'
const SETTINGS_KEY = 'openpath.settings'
const PROFILE_KEY = 'openpath.profile'
const TOUR_SEEN_KEY = 'openpath.tourSeen'

// Sample tasks have no date, so they always show as today's tasks.
const SAMPLE_TASKS = [
  { id: 'sample-1', text: 'Take morning medicine', time: '08:00', done: true, remindBefore: null },
  { id: 'sample-2', text: 'Call the pharmacy', time: '11:30', done: false, remindBefore: 0 },
  { id: 'sample-3', text: 'Finish homework', time: '17:00', done: false, remindBefore: 15 },
]

const DEFAULT_SETTINGS = {
  textSize: 'medium',
  theme: 'light',
  rate: 1,
  alerts: { sound: true, vibrate: true, notify: false },
}

const TEXT_SIZES = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
  { value: 'xlarge', label: 'Extra large' },
]

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'contrast', label: 'High contrast' },
]

const ALERT_TYPES = [
  { value: 'sound', label: 'Sound and spoken reminder' },
  { value: 'vibrate', label: 'Vibration (Android phones only)' },
  { value: 'notify', label: 'Visual banner, even when OpenPath is in the background' },
]

const HELP_TOPICS = [
  {
    title: 'Speak a task',
    body: 'Press the big "Speak a task" button, then say something like "Add finish homework at 5 PM" or "Add dentist tomorrow at 3 PM". OpenPath will tell you what it added.',
  },
  {
    title: 'Voice commands',
    body: 'After pressing "Speak a task", you can also say "help", "read my tasks", or, when a reminder is showing, "snooze" or "done".',
  },
  {
    title: 'Type a task',
    body: 'Type in the "Task" box. You can choose a due date, a due time, and when to be reminded. Then press "Add task" or the Enter key.',
  },
  {
    title: 'Reminders',
    body: `When a reminder is due, it appears at the bottom of the screen with "Mark done", "Snooze ${SNOOZE_MINUTES} minutes" and "Dismiss" buttons. Choose how reminders reach you in Settings. Reminders only work while OpenPath is open in your browser.`,
  },
  {
    title: 'Hear your tasks',
    body: 'Press "Read my tasks" to hear today\'s tasks. Use the "Reading speed" slider to make the voice faster or slower.',
  },
  {
    title: 'Finish or remove a task',
    body: 'Check the box next to a task when it is done. Press "Delete" to remove it.',
  },
  {
    title: 'Change how it looks',
    body: 'In Settings, choose a text size and a theme. High contrast uses yellow and white on black.',
  },
  {
    title: 'Take the tour',
    body: 'Press "Take the tour" at the bottom of the screen, or say "tour", to see a step-by-step walkthrough of OpenPath again.',
  },
  {
    title: 'Keyboard',
    body: 'Press Tab to move forward, Shift and Tab to move back, and Space or Enter to press a button. Press Escape to close this help.',
  },
]

function load(key, fallback) {
  try {
    const saved = localStorage.getItem(key)
    return saved ? JSON.parse(saved) : fallback
  } catch {
    return fallback
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be full or blocked (private mode); the app still works for this visit.
  }
}

function newId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now() + Math.random())
}

function byTime(a, b) {
  return (a.time || '99:99').localeCompare(b.time || '99:99')
}

const SpeechRecognition =
  typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window
const canNotify = typeof window !== 'undefined' && 'Notification' in window

export default function App() {
  const [tasks, setTasks] = useState(() => load(TASKS_KEY, SAMPLE_TASKS))
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...load(SETTINGS_KEY, {}) }))
  const [profile, setProfile] = useState(() => ({ ...DEFAULT_PROFILE, ...load(PROFILE_KEY, {}) }))
  const [newText, setNewText] = useState('')
  const [newDate, setNewDate] = useState('')
  const [newTime, setNewTime] = useState('')
  const [newRemind, setNewRemind] = useState('0')
  const [status, setStatus] = useState('')
  const [listening, setListening] = useState(false)
  const [reading, setReading] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  // The tour opens by itself the first time someone visits.
  const [tourOpen, setTourOpen] = useState(() => !load(TOUR_SEEN_KEY, false))

  const helpRef = useRef(null)
  const taskInputRef = useRef(null)
  const listHeadingRef = useRef(null)
  const recognitionRef = useRef(null)
  const alertedRef = useRef(new Set())

  const alerts = tasks.filter((t) => isAlerting(t, now))
  const activeAlert = alerts[0]
  const sizeLabel = TEXT_SIZES.find((s) => s.value === settings.textSize).label
  const themeLabel = THEMES.find((t) => t.value === settings.theme).label

  useEffect(() => save(TASKS_KEY, tasks), [tasks])
  useEffect(() => save(PROFILE_KEY, profile), [profile])

  useEffect(() => {
    save(SETTINGS_KEY, settings)
    document.documentElement.dataset.size = settings.textSize
    document.documentElement.dataset.theme = settings.theme
  }, [settings])

  // Check for due reminders every 10 seconds.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000)
    return () => clearInterval(timer)
  }, [])

  // Alert once for each reminder that just became due (and again after each snooze).
  // Reminders wait until the tour is closed so they don't talk over it.
  useEffect(() => {
    if (tourOpen) return
    for (const task of alerts) {
      const key = `${task.id}:${task.snoozeUntil || 0}`
      if (alertedRef.current.has(key)) continue
      alertedRef.current.add(key)
      const message = `Reminder: ${describeTask(task)}`
      announce(message)
      if (settings.alerts.sound) {
        playBeep()
        setTimeout(() => speak(message), 900)
      }
      // Browsers only allow vibration after the person has tapped the page at least once.
      if (settings.alerts.vibrate && navigator.vibrate && navigator.userActivation?.hasBeenActive) {
        navigator.vibrate([400, 200, 400])
      }
      if (settings.alerts.notify && canNotify && Notification.permission === 'granted' && document.hidden) {
        new Notification('OpenPath reminder', { body: describeTask(task) })
      }
    }
  })

  function announce(message) {
    // Clearing first makes screen readers repeat the same message if it happens twice.
    setStatus('')
    setTimeout(() => setStatus(message), 50)
  }

  function speak(message, onEnd) {
    if (!canSpeak) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(message)
    utterance.rate = settings.rate
    utterance.onend = utterance.onerror = () => onEnd && onEnd()
    window.speechSynthesis.speak(utterance)
  }

  function updateTask(id, changes) {
    setTasks((current) => current.map((t) => (t.id === id ? { ...t, ...changes } : t)))
  }

  function addTask({ text, date, time, remindBefore }) {
    const task = { id: newId(), text, date: date || todayString(), time, done: false, remindBefore }
    setTasks((current) => [...current, task])
    return task
  }

  function addedMessage(task) {
    const reminder = task.remindBefore != null ? ` I will remind you ${describeReminder(task.remindBefore)}.` : ''
    return `Added: ${describeTask(task)}.${reminder}`
  }

  function handleAdd(event) {
    event.preventDefault()
    const text = newText.trim()
    if (!text) {
      announce('Please type a task first.')
      taskInputRef.current.focus()
      return
    }
    const remindBefore = newTime && newRemind !== 'none' ? Number(newRemind) : null
    const task = addTask({ text, date: newDate, time: newTime, remindBefore })
    setNewText('')
    setNewDate('')
    setNewTime('')
    announce(addedMessage(task))
    taskInputRef.current.focus()
  }

  function toggleTask(id) {
    const task = tasks.find((t) => t.id === id)
    updateTask(id, { done: !task.done })
    announce(task.done ? `${task.text} marked not done.` : `${task.text} marked done.`)
  }

  function deleteTask(id) {
    const task = tasks.find((t) => t.id === id)
    setTasks((current) => current.filter((t) => t.id !== id))
    announce(`Deleted: ${task.text}`)
    listHeadingRef.current.focus()
  }

  // When the last reminder goes away, its buttons disappear; keep keyboard focus somewhere sensible.
  function handleReminder(task, changes, message) {
    updateTask(task.id, changes)
    announce(message)
    if (alerts.length === 1 && document.activeElement.closest('.reminder-bar')) listHeadingRef.current.focus()
  }

  function markReminderDone(task) {
    handleReminder(task, { done: true }, `${task.text} marked done.`)
  }

  function snoozeReminder(task) {
    handleReminder(
      task,
      { snoozeUntil: snoozeUntil() },
      `Snoozed. I will remind you about ${task.text} again in ${SNOOZE_MINUTES} minutes.`,
    )
  }

  function dismissReminder(task) {
    handleReminder(task, { reminderDismissed: true }, `Reminder for ${task.text} dismissed.`)
  }

  function readTasks() {
    if (!canSpeak) {
      announce('Sorry, this browser cannot read aloud.')
      return
    }
    if (reading) {
      window.speechSynthesis.cancel()
      setReading(false)
      announce('Stopped reading.')
      return
    }
    const today = tasks.filter(isToday)
    const todo = today.filter((t) => !t.done).sort(byTime)
    const doneCount = today.length - todo.length
    let message
    if (today.length === 0) {
      message = 'You have no tasks today.'
    } else if (todo.length === 0) {
      message = `Great job! All ${doneCount} of your tasks today are done.`
    } else {
      const items = todo.map((t, i) => `${i + 1}. ${t.text}${t.time ? `, at ${formatTime(t.time)}` : ''}.`).join(' ')
      message =
        `You have ${todo.length} ${todo.length === 1 ? 'task' : 'tasks'} to do today. ${items}` +
        (doneCount ? ` You have already finished ${doneCount}.` : '')
    }
    setReading(true)
    speak(message, () => setReading(false))
  }

  function openHelp(readAloud) {
    if (!helpRef.current.open) helpRef.current.showModal()
    if (readAloud) readHelp()
  }

  function readHelp() {
    const text = HELP_TOPICS.map((t) => `${t.title}. ${t.body}`).join(' ')
    speak(`How to use OpenPath. ${text}`)
  }

  function startTour() {
    if (helpRef.current.open) helpRef.current.close()
    setTourOpen(true)
  }

  function closeTour() {
    setTourOpen(false)
    save(TOUR_SEEN_KEY, true)
  }

  // Returns true when the words were a command rather than a new task.
  function runVoiceCommand(spoken) {
    const words = spoken.toLowerCase().replace(/[^a-z\s]/g, '').trim()
    if (/^(start |take |show )?(the |a )?tour$/.test(words)) {
      startTour()
      return true
    }
    if (/^(open |show )?help( me)?$|^i need help$/.test(words)) {
      openHelp(profile.contact === 'voice')
      if (profile.contact !== 'voice') speak('Opening help.')
      return true
    }
    if (/^read( my)?( tasks?)?$/.test(words)) {
      readTasks()
      return true
    }
    if (activeAlert && /^snooze( it)?$/.test(words)) {
      snoozeReminder(activeAlert)
      speak(`Snoozed for ${SNOOZE_MINUTES} minutes.`)
      return true
    }
    if (activeAlert && /^(mark )?(it )?(as )?(done|complete|finished)$/.test(words)) {
      markReminderDone(activeAlert)
      speak(`${activeAlert.text} marked done.`)
      return true
    }
    return false
  }

  function toggleListening() {
    if (!SpeechRecognition) {
      announce('Sorry, voice input does not work in this browser. Please try Chrome, Edge, or Safari.')
      return
    }
    if (listening) {
      recognitionRef.current?.stop()
      return
    }
    if (canSpeak) window.speechSynthesis.cancel()

    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognitionRef.current = recognition

    recognition.onresult = (event) => {
      const spoken = event.results[0][0].transcript
      if (runVoiceCommand(spoken)) return
      const { text, time, day } = parseSpokenTask(spoken)
      if (!text) {
        const message = `I heard "${spoken}" but could not find a task. Please try again.`
        announce(message)
        speak(message)
        return
      }
      const date = day === 'tomorrow' ? todayString(1) : ''
      const task = addTask({ text, date, time, remindBefore: time ? 0 : null })
      const message = addedMessage(task)
      announce(message)
      speak(message)
    }
    recognition.onerror = (event) => {
      const message =
        event.error === 'not-allowed' || event.error === 'service-not-allowed'
          ? 'The microphone is blocked. Please allow microphone access in your browser settings and try again.'
          : event.error === 'no-speech'
            ? 'I did not hear anything. Please try again.'
            : 'Sorry, something went wrong with voice input. Please try again.'
      announce(message)
    }
    recognition.onend = () => setListening(false)

    setListening(true)
    announce('Listening. Say your task, for example: add finish homework at 5 PM.')
    recognition.start()
  }

  function updateSetting(name, value) {
    setSettings((current) => ({ ...current, [name]: value }))
  }

  async function toggleAlertType(type, on) {
    if (type === 'notify' && on) {
      if (!canNotify) {
        announce('Sorry, this browser cannot show banners when OpenPath is in the background.')
        return
      }
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        announce('Banners are blocked. To use them, allow notifications for this site in your browser settings.')
        return
      }
    }
    setSettings((current) => ({ ...current, alerts: { ...current.alerts, [type]: on } }))
  }

  function toggleNeed(need, on) {
    setProfile((current) => ({
      ...current,
      needs: on ? [...current.needs, need] : current.needs.filter((n) => n !== need),
    }))
  }

  const remaining = tasks.filter((t) => !t.done).length
  const summary = supportSummary(profile, settings, sizeLabel, themeLabel)
  const emailLink = SUPPORT_EMAIL
    ? `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('OpenPath help')}&body=${encodeURIComponent(
        `${summary}\n\nWhat I need help with:\n`,
      )}`
    : ''
  const contactLinks = [
    emailLink && { method: 'email', href: emailLink, label: 'Email support' },
    SUPPORT_PHONE && { method: 'phone', href: `tel:${SUPPORT_PHONE}`, label: `Call support (${SUPPORT_PHONE})` },
  ]
    .filter(Boolean)
    .sort((a, b) => (b.method === profile.contact) - (a.method === profile.contact))

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      <header className="app-header">
        <h1>OpenPath</h1>
        <button type="button" className="btn btn-help" onClick={() => openHelp(false)}>
          Help
        </button>
      </header>

      {/* First in keyboard order after Help; shown fixed at the bottom of the screen. */}
      {activeAlert && (
        <section className="reminder-bar" aria-labelledby="reminder-heading">
          <h2 id="reminder-heading" className="reminder-title">
            Reminder{alerts.length > 1 ? ` (1 of ${alerts.length})` : ''}
          </h2>
          <p className="reminder-text">{describeTask(activeAlert)}</p>
          <div className="reminder-actions">
            <button type="button" className="btn btn-primary" onClick={() => markReminderDone(activeAlert)}>
              Mark done
            </button>
            <button type="button" className="btn" onClick={() => snoozeReminder(activeAlert)}>
              Snooze {SNOOZE_MINUTES} minutes
            </button>
            <button type="button" className="btn" onClick={() => dismissReminder(activeAlert)}>
              Dismiss
            </button>
          </div>
        </section>
      )}

      <main id="main" className={activeAlert ? 'has-reminder' : ''}>
        <p role="status" aria-live="polite" className="status">
          {status}
        </p>

        <section id="voice-section" aria-labelledby="voice-heading" className="card">
          <h2 id="voice-heading">Use your voice</h2>
          <button
            type="button"
            className={`btn btn-mic${listening ? ' is-listening' : ''}`}
            onClick={toggleListening}
            aria-pressed={listening}
          >
            <span aria-hidden="true">🎤 </span>
            {listening ? 'Listening… press to stop' : 'Speak a task'}
          </button>
          <p className="hint">Try saying: “Add finish homework at 5 PM”, “Help”, or “Tour”.</p>

          <div id="read-row" className="read-row">
            <button type="button" className="btn btn-primary" onClick={readTasks}>
              <span aria-hidden="true">🔊 </span>
              {reading ? 'Stop reading' : 'Read my tasks'}
            </button>
            <div className="field">
              <label htmlFor="rate">Reading speed: {settings.rate}×</label>
              <input
                id="rate"
                type="range"
                min="0.5"
                max="2"
                step="0.25"
                value={settings.rate}
                onChange={(e) => updateSetting('rate', Number(e.target.value))}
                aria-valuetext={`${settings.rate} times normal speed`}
              />
            </div>
          </div>
        </section>

        <section id="add-section" aria-labelledby="add-heading" className="card">
          <h2 id="add-heading">Add a task</h2>
          <form onSubmit={handleAdd} className="add-form">
            <div className="field field-wide">
              <label htmlFor="task-text">Task</label>
              <input
                id="task-text"
                ref={taskInputRef}
                type="text"
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="task-date">Due date (optional)</label>
              <input
                id="task-date"
                type="date"
                value={newDate}
                min={todayString()}
                onChange={(e) => setNewDate(e.target.value)}
                aria-describedby="date-hint"
              />
              <span id="date-hint" className="hint">
                Leave empty for today.
              </span>
            </div>
            <div className="field">
              <label htmlFor="task-time">Due time (optional)</label>
              <input id="task-time" type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="task-remind">Remind me</label>
              <select
                id="task-remind"
                value={newRemind}
                onChange={(e) => setNewRemind(e.target.value)}
                aria-describedby="remind-hint"
              >
                {REMIND_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span id="remind-hint" className="hint">
                Reminders need a due time.
              </span>
            </div>
            <button type="submit" className="btn btn-primary">
              Add task
            </button>
          </form>
        </section>

        <section id="list-section" aria-labelledby="list-heading" className="card">
          <h2 id="list-heading" ref={listHeadingRef} tabIndex={-1}>
            My tasks ({remaining} to do)
          </h2>
          {tasks.length === 0 ? (
            <p>You have no tasks. Add one above.</p>
          ) : (
            <ul className="task-list">
              {tasks.map((task) => (
                <li key={task.id} className={task.done ? 'task is-done' : 'task'}>
                  <label className="task-label">
                    <input type="checkbox" checked={task.done} onChange={() => toggleTask(task.id)} />
                    <span>
                      <span className="task-text">{task.text}</span>
                      <span className="task-time">
                        {' '}
                        {describeWhen(task)}
                        {task.remindBefore != null && !task.done && ` · reminder ${describeReminder(task.remindBefore)}`}
                      </span>
                      {task.done && <span className="task-badge"> (done)</span>}
                    </span>
                  </label>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => deleteTask(task.id)}
                    aria-label={`Delete ${task.text}`}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="settings-section" aria-labelledby="settings-heading" className="card">
          <h2 id="settings-heading">Settings</h2>
          <fieldset>
            <legend>Text size</legend>
            <div className="choices">
              {TEXT_SIZES.map((size) => (
                <label key={size.value} className="choice">
                  <input
                    type="radio"
                    name="text-size"
                    value={size.value}
                    checked={settings.textSize === size.value}
                    onChange={() => updateSetting('textSize', size.value)}
                  />
                  {size.label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Theme</legend>
            <div className="choices">
              {THEMES.map((theme) => (
                <label key={theme.value} className="choice">
                  <input
                    type="radio"
                    name="theme"
                    value={theme.value}
                    checked={settings.theme === theme.value}
                    onChange={() => updateSetting('theme', theme.value)}
                  />
                  {theme.label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>How reminders reach me</legend>
            <div className="choices choices-stacked">
              {ALERT_TYPES.map((type) => (
                <label key={type.value} className="choice">
                  <input
                    type="checkbox"
                    checked={settings.alerts[type.value]}
                    onChange={(e) => toggleAlertType(type.value, e.target.checked)}
                  />
                  {type.label}
                </label>
              ))}
            </div>
            <p className="hint">
              A reminder bar with “Mark done” and “Snooze” always appears at the bottom of the screen. Reminders work
              while OpenPath is open.
            </p>
          </fieldset>
          <p className="hint">Your settings and tasks are saved on this device.</p>
        </section>

        <section id="profile-section" aria-labelledby="profile-heading" className="card">
          <h2 id="profile-heading">My support profile</h2>
          <p className="hint">If you contact support, they will see this, so you never have to explain it again.</p>
          <fieldset>
            <legend>How I like to get help</legend>
            <div className="choices choices-stacked">
              {CONTACT_METHODS.map((method) => (
                <label key={method.value} className="choice">
                  <input
                    type="radio"
                    name="contact"
                    value={method.value}
                    checked={profile.contact === method.value}
                    onChange={() => setProfile((current) => ({ ...current, contact: method.value }))}
                  />
                  {method.label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>My accessibility needs</legend>
            <div className="choices choices-stacked">
              {NEEDS.map((need) => (
                <label key={need.value} className="choice">
                  <input
                    type="checkbox"
                    checked={profile.needs.includes(need.value)}
                    onChange={(e) => toggleNeed(need.value, e.target.checked)}
                  />
                  {need.label}
                </label>
              ))}
            </div>
            <div className="field">
              <label htmlFor="profile-notes">Anything else support should know (optional)</label>
              <textarea
                id="profile-notes"
                rows="3"
                value={profile.notes}
                onChange={(e) => setProfile((current) => ({ ...current, notes: e.target.value }))}
              />
            </div>
          </fieldset>
        </section>
      </main>

      {/* Always at the bottom of the screen, so the tour is easy to find again. */}
      <footer className="tour-footer">
        <button type="button" className="btn btn-primary" onClick={startTour}>
          Take the tour
        </button>
      </footer>

      <Tour open={tourOpen} onClose={closeTour} speak={speak} />

      <dialog ref={helpRef} className="help" aria-labelledby="help-heading">
        <h2 id="help-heading">How to use OpenPath</h2>

        <div className="help-actions">
          <button type="button" className="btn btn-primary" onClick={readHelp}>
            <span aria-hidden="true">🔊 </span>Read help aloud
          </button>
          {contactLinks.map((link) => (
            <a key={link.method} className="btn btn-link" href={link.href}>
              {link.label}
            </a>
          ))}
        </div>

        <ul>
          {HELP_TOPICS.map((topic) => (
            <li key={topic.title}>
              <strong>{topic.title}:</strong> {topic.body}
            </li>
          ))}
        </ul>

        <h3>Still stuck?</h3>
        {contactLinks.length > 0 ? (
          <p>Contact support using the buttons above. They will see your support profile:</p>
        ) : (
          <p>Support contact details have not been added yet. Here is what support would see about you:</p>
        )}
        <pre className="summary">{summary}</pre>

        <form method="dialog">
          <button type="submit" className="btn btn-primary" onClick={() => canSpeak && window.speechSynthesis.cancel()}>
            Close help
          </button>
        </form>
      </dialog>
    </>
  )
}
