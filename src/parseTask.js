// Turns spoken text like "Add finish homework tomorrow at 5 PM" into { text, time, day }.
// time is "HH:MM" (24-hour) or "" when no time was said.
// day is "tomorrow", "today", or "" when no day was said.

const TIME_AT_END =
  /\s+(?:at|by|for)\s+(\d{1,2})(?:[:.\s](\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|o'?clock)?\s*\.?$/i
const NOON_MIDNIGHT_AT_END = /\s+(?:at|by|for)\s+(noon|midday|midnight)\s*\.?$/i
const DAY_AT_END = /\s+(today|tonight|tomorrow)\s*\.?$/i

function takeDay(text) {
  const match = text.match(DAY_AT_END)
  if (!match) return [text, '']
  return [text.slice(0, match.index), match[1].toLowerCase() === 'tomorrow' ? 'tomorrow' : 'today']
}

export function parseSpokenTask(spoken) {
  let text = spoken.trim()
  let time = ''
  let day = ''

  // Remove a leading "add", "please add", "remind me to", etc.
  text = text.replace(/^(?:please\s+)?(?:add(?:\s+a)?(?:\s+task)?|remind me to|new task)(?:[\s,:]+|$)/i, '')

  // The day can come before or after the time: "tomorrow at 5" or "at 5 tomorrow".
  ;[text, day] = takeDay(text)

  const special = text.match(NOON_MIDNIGHT_AT_END)
  if (special) {
    time = special[1].toLowerCase() === 'midnight' ? '00:00' : '12:00'
    text = text.slice(0, special.index)
  } else {
    const match = text.match(TIME_AT_END)
    if (match) {
      let hour = Number(match[1])
      const minute = Number(match[2] || 0)
      const suffix = (match[3] || '').toLowerCase().replace(/[^ap]/g, '')
      if (hour <= 23 && minute <= 59) {
        if (suffix === 'p' && hour < 12) hour += 12
        if (suffix === 'a' && hour === 12) hour = 0
        time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
        text = text.slice(0, match.index)
      }
    }
  }

  if (!day) [text, day] = takeDay(text)

  text = text.replace(/[.\s]+$/, '').trim()
  if (text) text = text[0].toUpperCase() + text.slice(1)
  return { text, time, day }
}

// "17:00" -> "5 PM", "09:30" -> "9:30 AM"
export function formatTime(time) {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return m === 0 ? `${hour12} ${suffix}` : `${hour12}:${String(m).padStart(2, '0')} ${suffix}`
}
