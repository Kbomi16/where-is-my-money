/** 설치 유도 모달: 이번 달 안 보기. 값은 로컬 YYYY-MM */
export const INSTALL_PROMPT_HIDE_KEY = 'pwa-install-hide-month'

/** 알림 유도 모달: 이번 달 안 보기. 값은 로컬 YYYY-MM */
export const NOTIFICATION_PROMPT_HIDE_KEY = 'notification-prompt-hide-month'

export function currentYearMonth(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${date.getFullYear()}-${month}`
}

export function isHiddenForCurrentMonth(
  stored: string | null | undefined,
  currentMonth: string,
) {
  return stored === currentMonth
}

export function isStandaloneDisplay(input: {
  displayModeStandalone: boolean
  navigatorStandalone: boolean
}) {
  return input.displayModeStandalone || input.navigatorStandalone
}

export function isMobileUserAgent(userAgent: string, maxTouchPoints = 0) {
  if (/Android|iPhone|iPod|iPad|Mobile/i.test(userAgent)) return true
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1
}

export function shouldShowInstallPrompt(input: {
  loggedIn: boolean
  onMainScreen: boolean
  mobile: boolean
  standalone: boolean
  hiddenThisMonth: boolean
}) {
  return (
    input.loggedIn &&
    input.onMainScreen &&
    input.mobile &&
    !input.standalone &&
    !input.hiddenThisMonth
  )
}

export function isAndroidUserAgent(userAgent: string) {
  return /Android/i.test(userAgent)
}

export function installGuideKind(input: {
  isIos: boolean
  isAndroid: boolean
  hasDeferredPrompt: boolean
  promptWaitExpired: boolean
}): 'native' | 'ios' | 'pending' | 'manual' {
  if (input.hasDeferredPrompt) return 'native'
  if (input.isIos) return 'ios'
  if (input.isAndroid && !input.promptWaitExpired) return 'pending'
  return 'manual'
}

export function notificationsAreEnabled(input: {
  permission: string | null
  hasSavedToken: boolean
}) {
  return input.permission === 'granted' && input.hasSavedToken
}

export function notificationPromptMode(
  permission: string | null,
): 'ask' | 'denied' {
  return permission === 'denied' ? 'denied' : 'ask'
}

export function shouldShowNotificationPrompt(input: {
  loggedIn: boolean
  standalone: boolean
  hiddenThisMonth: boolean
  notificationsEnabled: boolean
  canOfferNotifications: boolean
}) {
  return (
    input.loggedIn &&
    input.standalone &&
    !input.hiddenThisMonth &&
    !input.notificationsEnabled &&
    input.canOfferNotifications
  )
}
