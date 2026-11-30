// Your support contact details. Fill these in to turn on "Email support" and "Call support".
// Leave one as '' to hide it. Example: SUPPORT_EMAIL = 'help@example.com', SUPPORT_PHONE = '+15551234567'
export const SUPPORT_EMAIL = ''
export const SUPPORT_PHONE = ''

export const CONTACT_METHODS = [
  { value: 'voice', label: 'Voice: read the help to me' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone call' },
]

export const NEEDS = [
  { value: 'screenReader', label: 'I use a screen reader' },
  { value: 'lowVision', label: 'I have low vision' },
  { value: 'blind', label: 'I am blind' },
  { value: 'hearing', label: 'I am deaf or hard of hearing' },
  { value: 'stepByStep', label: 'I prefer simple, step-by-step help' },
  { value: 'typing', label: 'Typing is hard for me' },
]

export const DEFAULT_PROFILE = { contact: 'voice', needs: [], notes: '' }

// The message support sees, so the user never has to explain their needs again.
export function supportSummary(profile, settings, sizeLabel, themeLabel) {
  const needs = NEEDS.filter((n) => profile.needs.includes(n.value)).map((n) => `- ${n.label}`)
  const method = CONTACT_METHODS.find((m) => m.value === profile.contact)
  return [
    'About me (from my OpenPath profile):',
    ...(needs.length ? needs : ['- No accessibility needs listed']),
    profile.notes ? `- Notes: ${profile.notes}` : '',
    `- Preferred way to get help: ${method ? method.label : 'not set'}`,
    `- My settings: ${sizeLabel} text, ${themeLabel} theme, reading speed ${settings.rate}x`,
  ]
    .filter(Boolean)
    .join('\n')
}
