import { useEffect, useRef, useState } from 'react'

// Each step points at a part of the screen (target) and explains it in plain words.
const STEPS = [
  {
    title: 'Welcome to OpenPath',
    body: 'OpenPath is a simple to-do list you can use with a keyboard, a screen reader, or your voice. This short tour shows you around. Press "Next" to continue, or "Skip tour" to start using the app.',
  },
  {
    target: '#voice-section',
    title: 'Speak a task',
    body: 'Press the big "Speak a task" button and say something like "Add finish homework at 5 PM". OpenPath will say back what it added. You can also say "help", "read my tasks", or "tour".',
  },
  {
    target: '#read-row',
    title: 'Hear your tasks',
    body: 'Press "Read my tasks" to hear today\'s tasks out loud. Move the "Reading speed" slider to make the voice slower or faster.',
  },
  {
    target: '#add-section',
    title: 'Type a task',
    body: 'Type a task in the "Task" box. You can pick a due date, a due time, and when you want a reminder. Then press "Add task" or the Enter key.',
  },
  {
    target: '#list-section',
    title: 'Your tasks',
    body: 'All your tasks are listed here. Check the box next to a task when it is done. Press "Delete" to remove it. When a reminder is due, a bar with "Mark done" and "Snooze" buttons appears at the bottom of the screen.',
  },
  {
    target: '#settings-section',
    title: 'Settings',
    body: 'Make the text bigger, choose a light, dark, or high contrast theme, and choose how reminders reach you: sound, vibration, or a banner. Your choices are saved.',
  },
  {
    target: '#profile-section',
    title: 'Your support profile',
    body: 'Tell us how you like to get help and what accessibility needs you have. If you contact support, they will see this, so you never have to explain it again.',
  },
  {
    target: '.btn-help',
    title: 'Help is always here',
    body: 'If you get stuck, press "Help" at the top right of the screen. To see this tour again, press "Take the tour" at the bottom of the screen. That\'s it. You\'re ready to go!',
  },
]

export default function Tour({ open, onClose, speak }) {
  const dialogRef = useRef(null)
  const headingRef = useRef(null)
  const [step, setStep] = useState(0)
  const current = STEPS[step]
  const isLast = step === STEPS.length - 1

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  // Highlight and scroll to this step's part of the screen, then move focus to the step's
  // heading so screen readers read the new step.
  useEffect(() => {
    if (!open) return
    const target = current.target && document.querySelector(current.target)
    if (target) {
      target.classList.add('tour-target')
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      target.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
    } else {
      window.scrollTo(0, 0)
    }
    headingRef.current.focus()
    return () => target && target.classList.remove('tour-target')
  }, [open, current])

  // Runs however the tour closes: Finish, Skip tour, or the Escape key.
  function handleClose() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setStep(0)
    onClose()
  }

  return (
    <dialog ref={dialogRef} className="tour" aria-labelledby="tour-heading" onClose={handleClose}>
      <p className="tour-count">
        Step {step + 1} of {STEPS.length}
      </p>
      <h2 id="tour-heading" ref={headingRef} tabIndex={-1}>
        {current.title}
      </h2>
      <p>{current.body}</p>

      <div className="tour-actions">
        {step > 0 && (
          <button type="button" className="btn" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        {isLast ? (
          <button type="button" className="btn btn-primary" onClick={() => dialogRef.current.close()}>
            Finish tour
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>
            Next
          </button>
        )}
        <button type="button" className="btn" onClick={() => speak(`${current.title}. ${current.body}`)}>
          <span aria-hidden="true">🔊 </span>Read aloud
        </button>
        {!isLast && (
          <button type="button" className="btn" onClick={() => dialogRef.current.close()}>
            Skip tour
          </button>
        )}
      </div>
    </dialog>
  )
}
