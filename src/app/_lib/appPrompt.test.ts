import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  INSTALL_PROMPT_HIDE_KEY,
  NOTIFICATION_PROMPT_HIDE_KEY,
  currentYearMonth,
  installGuideKind,
  isHiddenForCurrentMonth,
  isMobileUserAgent,
  isStandaloneDisplay,
  notificationPromptMode,
  notificationsAreEnabled,
  shouldShowInstallPrompt,
  shouldShowNotificationPrompt,
} from './appPrompt.ts'

describe('이번 달 안 보기', () => {
  it('로컬 시간 기준 YYYY-MM을 만든다', () => {
    assert.equal(currentYearMonth(new Date(2026, 11, 21)), '2026-12')
    assert.equal(currentYearMonth(new Date(2026, 0, 1)), '2026-01')
  })

  it('저장된 연월이 현재 연월과 같을 때만 숨긴다', () => {
    assert.equal(isHiddenForCurrentMonth('2026-12', '2026-12'), true)
    assert.equal(isHiddenForCurrentMonth('2026-11', '2026-12'), false)
    assert.equal(isHiddenForCurrentMonth(null, '2026-12'), false)
    assert.equal(isHiddenForCurrentMonth('', '2026-12'), false)
  })

  it('설치 모달과 알림 모달은 서로 다른 키를 쓴다', () => {
    assert.notEqual(INSTALL_PROMPT_HIDE_KEY, NOTIFICATION_PROMPT_HIDE_KEY)
  })
})

describe('기기·표시 모드', () => {
  it('standalone은 display-mode 또는 navigator.standalone으로 본다', () => {
    assert.equal(
      isStandaloneDisplay({
        displayModeStandalone: true,
        navigatorStandalone: false,
      }),
      true,
    )
    assert.equal(
      isStandaloneDisplay({
        displayModeStandalone: false,
        navigatorStandalone: true,
      }),
      true,
    )
    assert.equal(
      isStandaloneDisplay({
        displayModeStandalone: false,
        navigatorStandalone: false,
      }),
      false,
    )
  })

  it('모바일 UA와 iPadOS를 모바일로 본다', () => {
    assert.equal(
      isMobileUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
      ),
      true,
    )
    assert.equal(
      isMobileUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8)'),
      true,
    )
    assert.equal(
      isMobileUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5),
      true,
    )
    assert.equal(
      isMobileUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
      ),
      false,
    )
  })
})

describe('설치 유도 모달 조건', () => {
  const ready = {
    loggedIn: true,
    onMainScreen: true,
    mobile: true,
    standalone: false,
    hiddenThisMonth: false,
  }

  it('모바일 브라우저에서 로그인 후 메인 화면이면 보여 준다', () => {
    assert.equal(shouldShowInstallPrompt(ready), true)
  })

  it('데스크톱, standalone, 다른 화면, 이번 달 숨김이면 보여 주지 않는다', () => {
    assert.equal(shouldShowInstallPrompt({ ...ready, mobile: false }), false)
    assert.equal(shouldShowInstallPrompt({ ...ready, standalone: true }), false)
    assert.equal(
      shouldShowInstallPrompt({ ...ready, onMainScreen: false }),
      false,
    )
    assert.equal(shouldShowInstallPrompt({ ...ready, loggedIn: false }), false)
    assert.equal(
      shouldShowInstallPrompt({ ...ready, hiddenThisMonth: true }),
      false,
    )
  })

  it('설치 안내는 네이티브 프롬프트, iOS, 안드로이드 대기로 나눈다', () => {
    assert.equal(
      installGuideKind({
        isIos: false,
        isAndroid: true,
        hasDeferredPrompt: true,
        promptWaitExpired: false,
      }),
      'native',
    )
    assert.equal(
      installGuideKind({
        isIos: true,
        isAndroid: false,
        hasDeferredPrompt: false,
        promptWaitExpired: true,
      }),
      'ios',
    )
    assert.equal(
      installGuideKind({
        isIos: false,
        isAndroid: true,
        hasDeferredPrompt: false,
        promptWaitExpired: false,
      }),
      'pending',
    )
    assert.equal(
      installGuideKind({
        isIos: false,
        isAndroid: true,
        hasDeferredPrompt: false,
        promptWaitExpired: true,
      }),
      'manual',
    )
  })
})

describe('알림 유도 모달 조건', () => {
  const ready = {
    loggedIn: true,
    standalone: true,
    hiddenThisMonth: false,
    notificationsEnabled: false,
    canOfferNotifications: true,
  }

  it('PWA에서 로그인했고 알림이 꺼져 있으면 보여 준다', () => {
    assert.equal(shouldShowNotificationPrompt(ready), true)
  })

  it('브라우저 탭, 알림 켜짐, 이번 달 숨김이면 보여 주지 않는다', () => {
    assert.equal(
      shouldShowNotificationPrompt({ ...ready, standalone: false }),
      false,
    )
    assert.equal(
      shouldShowNotificationPrompt({ ...ready, notificationsEnabled: true }),
      false,
    )
    assert.equal(
      shouldShowNotificationPrompt({ ...ready, hiddenThisMonth: true }),
      false,
    )
    assert.equal(
      shouldShowNotificationPrompt({ ...ready, loggedIn: false }),
      false,
    )
    assert.equal(
      shouldShowNotificationPrompt({ ...ready, canOfferNotifications: false }),
      false,
    )
  })

  it('알림 켜짐은 권한 허용과 이 기기 토큰이 모두 있어야 한다', () => {
    assert.equal(
      notificationsAreEnabled({ permission: 'granted', hasSavedToken: true }),
      true,
    )
    assert.equal(
      notificationsAreEnabled({ permission: 'granted', hasSavedToken: false }),
      false,
    )
    assert.equal(
      notificationsAreEnabled({ permission: 'default', hasSavedToken: true }),
      false,
    )
    assert.equal(
      notificationsAreEnabled({ permission: 'denied', hasSavedToken: false }),
      false,
    )
  })

  it('권한에 따라 요청과 설정 안내를 나눈다', () => {
    assert.equal(notificationPromptMode('default'), 'ask')
    assert.equal(notificationPromptMode('granted'), 'ask')
    assert.equal(notificationPromptMode('denied'), 'denied')
  })

  it('설치 모달과 알림 모달은 같은 조건에서 동시에 참이 되지 않는다', () => {
    const install = shouldShowInstallPrompt({
      loggedIn: true,
      onMainScreen: true,
      mobile: true,
      standalone: false,
      hiddenThisMonth: false,
    })
    const notification = shouldShowNotificationPrompt({
      loggedIn: true,
      standalone: false,
      hiddenThisMonth: false,
      notificationsEnabled: false,
      canOfferNotifications: true,
    })
    assert.equal(install, true)
    assert.equal(notification, false)
  })
})
