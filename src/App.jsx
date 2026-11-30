import { useEffect, useRef, useState } from 'react'
import { formatTime, parseSpokenTask } from './parseTask.js'

const TASKS_KEY = 'openpath.tasks'
const SETTINGS_KEY = 'openpath.settings'

const SAMPLE_TASKS = [
  { id: 'sample-1', text: 'Take morning medicine', time: '08:00', done: true },
  { id: 'sample-2', text: 'Call the pharmacy', time: '11:30', done: false },
  { id: 'sample-3', text: 'Finish homework', time: '17:00', done: false },
]

const DEFAULT_SETTINGS = { textSize: 'medium', theme: 'light', rate: 1 }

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

function describeTask(task) {
  return task.time ? `${task.text}, at ${formatTime(task.time)}` : task.text
}

const SpeechRecognition =
  typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

export default function App() {
  const [tasks, setTasks] = useState(() => load(TASKS_KEY, SAMPLE_TASKS))
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...load(SETTINGS_KEY, {}) }))
  const [newText, setNewText] = useState('')
  const [newTime, setNewTime] = useState('')
  const [status, setStatus] = useState('')
  const [listening, setListening] = useState(false)
  const [reading, setReading] = useState(false)

  const helpRef = useRef(null)
  const taskInputRef = useRef(null)
  const listHeadingRef = useRef(null)
  const recognitionRef = useRef(null)

  useEffect(() => save(TASKS_KEY, tasks), [tasks])

  useEffect(() => {
    save(SETTINGS_KEY, settings)
    document.documentElement.dataset.size = settings.textSize
    document.documentElement.dataset.theme = settings.theme
  }, [settings])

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

  function addTask(text, time) {
    const task = { id: newId(), text, time, done: false }
    setTasks((current) => [...current, task])
    return task
  }

  function handleAdd(event) {
    event.preventDefault()
    const text = newText.trim()
    if (!text) {
      announce('Please type a task first.')
      taskInputRef.current.focus()
      return
    }
    const task = addTask(text, newTime)
    setNewText('')
    setNewTime('')
    announce(`Added: ${describeTask(task)}`)
    taskInputRef.current.focus()
  }

  function toggleTask(id) {
    const task = tasks.find((t) => t.id === id)
    setTasks((current) => current.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))
    announce(task.done ? `${task.text} marked not done.` : `${task.text} marked done.`)
  }

  function deleteTask(id) {
    const task = tasks.find((t) => t.id === id)
    setTasks((current) => current.filter((t) => t.id !== id))
    announce(`Deleted: ${task.text}`)
    listHeadingRef.current.focus()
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
    const todo = tasks.filter((t) => !t.done)
    const doneCount = tasks.length - todo.length
    let message
    if (tasks.length === 0) {
      message = 'You have no tasks today.'
    } else if (todo.length === 0) {
      message = `Great job! All ${doneCount} of your tasks are done.`
    } else {
      const items = todo.map((t, i) => `${i + 1}. ${describeTask(t)}.`).join(' ')
      message =
        `You have ${todo.length} ${todo.length === 1 ? 'task' : 'tasks'} to do today. ${items}` +
        (doneCount ? ` You have already finished ${doneCount}.` : '')
    }
    setReading(true)
    speak(message, () => setReading(false))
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
      const { text, time } = parseSpokenTask(spoken)
      if (!text) {
        const message = `I heard "${spoken}" but could not find a task. Please try again.`
        announce(message)
        speak(message)
        return
      }
      const task = addTask(text, time)
      const message = `Added: ${describeTask(task)}`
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

  const remaining = tasks.filter((t) => !t.done).length

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      <header className="app-header">
        <h1>OpenPath</h1>
        <button type="button" className="btn btn-help" onClick={() => helpRef.current.showModal()}>
          Help
        </button>
      </header>

      <main id="main">
        <p role="status" aria-live="polite" className="status">
          {status}
        </p>

        <section aria-labelledby="voice-heading" className="card">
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
          <p className="hint">Try saying: “Add finish homework at 5 PM”.</p>

          <div className="read-row">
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

        <section aria-labelledby="add-heading" className="card">
          <h2 id="add-heading">Add a task</h2>
          <form onSubmit={handleAdd} className="add-form">
            <div className="field">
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
              <label htmlFor="task-time">Due time (optional)</label>
              <input id="task-time" type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary">
              Add task
            </button>
          </form>
        </section>

        <section aria-labelledby="list-heading" className="card">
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
                      {task.time && <span className="task-time"> at {formatTime(task.time)}</span>}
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

        <section aria-labelledby="settings-heading" className="card">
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
          <p className="hint">Your settings and tasks are saved on this device.</p>
        </section>
      </main>

      <dialog ref={helpRef} className="help" aria-labelledby="help-heading">
        <h2 id="help-heading">How to use OpenPath</h2>
        <ul>
          <li>
            <strong>Speak a task:</strong> press the big “Speak a task” button, then say something like “Add
            finish homework at 5 PM”. OpenPath will tell you what it added.
          </li>
          <li>
            <strong>Type a task:</strong> type in the “Task” box, choose a time if you like, then press “Add
            task” or the Enter key.
          </li>
          <li>
            <strong>Hear your tasks:</strong> press “Read my tasks”. Use the “Reading speed” slider to make the
            voice faster or slower.
          </li>
          <li>
            <strong>Finish a task:</strong> check the box next to it. Press “Delete” to remove it.
          </li>
          <li>
            <strong>Change how it looks:</strong> in Settings, choose a text size and a theme. High contrast
            uses yellow and white on black.
          </li>
          <li>
            <strong>Keyboard:</strong> press Tab to move forward, Shift + Tab to move back, and Space or Enter to
            press a button. Press Escape to close this help.
          </li>
        </ul>
        <form method="dialog">
          <button type="submit" className="btn btn-primary">
            Close help
          </button>
        </form>
      </dialog>
    </>
  )
}
