export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type InstallBridge = {
  event: BeforeInstallPromptEvent | null
}

const listeners = new Set<() => void>()

function bridge(): InstallBridge {
  const scope = window as Window & { __wimmInstall?: InstallBridge }
  scope.__wimmInstall ??= { event: null }
  return scope.__wimmInstall
}

function emit() {
  for (const listener of listeners) listener()
}

let captureStarted = false

/** 로그인 화면에서도 설치 이벤트를 붙잡아 둔다. beforeinstallprompt는 한 번만 올 수 있다. */
export function startInstallPromptCapture() {
  if (typeof window === 'undefined' || captureStarted) return
  captureStarted = true

  const scope = window as Window & { __wimmInstallCapture?: boolean }
  if (!scope.__wimmInstallCapture) {
    scope.__wimmInstallCapture = true
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault()
      bridge().event = event as BeforeInstallPromptEvent
      emit()
    })
    window.addEventListener('appinstalled', () => {
      bridge().event = null
      emit()
    })
  }

  window.addEventListener('wimm:installable', emit)
}

export function subscribeInstallPrompt(listener: () => void) {
  startInstallPromptCapture()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function readInstallPrompt() {
  if (typeof window === 'undefined') return null
  return bridge().event
}

export function clearInstallPrompt() {
  if (typeof window === 'undefined') return
  bridge().event = null
  emit()
}

export async function promptInstall() {
  const event = readInstallPrompt()
  if (!event) return 'unavailable' as const
  clearInstallPrompt()
  await event.prompt()
  const choice = await event.userChoice
  return choice.outcome
}
