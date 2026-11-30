import { formatTime } from './parseTask.js'

const MINUTE = 60 * 1000

// How long after a reminder's time it still shows up (e.g. if the app was closed).
const STILL_RELEVANT_FOR = 12 * 60 * MINUTE
export const SNOOZE_MINUTES = 10

export const REMIND_OPTIONS = [
  { value: 'none', label: 'No reminder' },
  { value: '0', label: 'At the due time' },
  { value: '15', label: '15 minutes before' },
  { value: '60', label: '1 hour before' },
  { value: '1440', label: '1 day before' },
  { value: '10080', label: '1 week before' },
]

function dateString(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${d}`
}

export function todayString(offsetDays = 0) {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  return dateString(date)
}

// Tasks without a date (like the samples) always count as today's.
export function isToday(task) {
  return !task.date || task.date === todayString()
}

// "today", "tomorrow", or "Monday, December 7"
export function formatDay(date) {
  if (!date || date === todayString()) return 'today'
  if (date === todayString(1)) return 'tomorrow'
  if (date === todayString(-1)) return 'yesterday'
  return new Date(`${date}T12:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

// "tomorrow at 5 PM"
export function describeWhen(task) {
  const day = formatDay(task.date)
  return task.time ? `${day} at ${formatTime(task.time)}` : day
}

// "Finish homework, tomorrow at 5 PM"
export function describeTask(task) {
  return !task.time && isToday(task) ? task.text : `${task.text}, ${describeWhen(task)}`
}

export function describeReminder(minutes) {
  const option = REMIND_OPTIONS.find((o) => o.value === String(minutes))
  return option ? option.label.toLowerCase() : ''
}

function reminderTime(task) {
  if (task.remindBefore == null || !task.time) return null
  const due = new Date(`${task.date || todayString()}T${task.time}`).getTime()
  return due - task.remindBefore * MINUTE
}

export function isAlerting(task, now) {
  const at = reminderTime(task)
  if (at == null || task.done || task.reminderDismissed) return false
  return now >= (task.snoozeUntil || at) && now - at < STILL_RELEVANT_FOR
}

export function snoozeUntil() {
  return Date.now() + SNOOZE_MINUTES * MINUTE
}

// Two short beeps, made in the browser so no sound file is needed.
export function playBeep() {
  const AudioContext = window.AudioContext || window.webkitAudioContext
  if (!AudioContext) return
  const context = new AudioContext()
  ;[0, 0.45].forEach((start) => {
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.frequency.value = 880
    gain.gain.value = 0.3
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(context.currentTime + start)
    oscillator.stop(context.currentTime + start + 0.3)
  })
  setTimeout(() => context.close(), 1500)
}
