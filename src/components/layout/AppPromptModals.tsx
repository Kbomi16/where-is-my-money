'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Bell, Share, Smartphone } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/app/store/useAuthStore'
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
} from '@/app/_lib/appPrompt'
import { isIosUserAgent } from '@/lib/push/pushCore'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function readStandalone() {
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return isStandaloneDisplay({
    displayModeStandalone: window.matchMedia('(display-mode: standalone)')
      .matches,
    navigatorStandalone: nav.standalone === true,
  })
}

function readHidden(key: string) {
  try {
    return isHiddenForCurrentMonth(
      window.localStorage.getItem(key),
      currentYearMonth(new Date()),
    )
  } catch {
    return false
  }
}

function writeHidden(key: string) {
  try {
    window.localStorage.setItem(key, currentYearMonth(new Date()))
  } catch {
    // 저장소가 막혀도 이번 화면에서는 닫는다
  }
}

export default function AppPromptModals() {
  const { user } = useAuthStore()
  const pathname = usePathname()
  const [installOpen, setInstallOpen] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null)
  const [installBusy, setInstallBusy] = useState(false)
  const [notificationBusy, setNotificationBusy] = useState(false)
  const [permission, setPermission] = useState<string | null>(null)
  const [isIos, setIsIos] = useState(false)

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // 설치 프롬프트가 없어도 안내 모달은 보여 줄 수 있다
    })
  }, [])

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setDeferredPrompt(null)
      setInstallOpen(false)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  useEffect(() => {
    if (!user) {
      setInstallOpen(false)
      setNotificationOpen(false)
      return
    }

    let cancelled = false
    const nav = window.navigator
    const standalone = readStandalone()
    const mobile = isMobileUserAgent(nav.userAgent, nav.maxTouchPoints)
    const ios = isIosUserAgent(nav.userAgent, nav.maxTouchPoints)
    setIsIos(ios)

    const showInstall = shouldShowInstallPrompt({
      loggedIn: true,
      onMainScreen: pathname === '/',
      mobile,
      standalone,
      hiddenThisMonth: readHidden(INSTALL_PROMPT_HIDE_KEY),
    })

    if (showInstall) {
      setInstallOpen(true)
      setNotificationOpen(false)
      return
    }

    setInstallOpen(false)

    if (
      !shouldShowNotificationPrompt({
        loggedIn: true,
        standalone,
        hiddenThisMonth: readHidden(NOTIFICATION_PROMPT_HIDE_KEY),
        notificationsEnabled: false,
        canOfferNotifications: true,
      })
    ) {
      setNotificationOpen(false)
      return
    }

    const currentPermission =
      'Notification' in window ? Notification.permission : null
    setPermission(currentPermission)

    import('@/lib/push/pushClient')
      .then(async ({ detectPushSupport, readSavedPushToken }) => {
        const support = await detectPushSupport()
        if (cancelled) return
        const enabled = notificationsAreEnabled({
          permission: currentPermission,
          hasSavedToken: !!readSavedPushToken(user.uid),
        })
        setNotificationOpen(
          shouldShowNotificationPrompt({
            loggedIn: true,
            standalone: true,
            hiddenThisMonth: readHidden(NOTIFICATION_PROMPT_HIDE_KEY),
            notificationsEnabled: enabled,
            canOfferNotifications:
              support.ok || currentPermission === 'denied',
          }),
        )
      })
      .catch(() => {
        if (!cancelled) setNotificationOpen(false)
      })

    return () => {
      cancelled = true
    }
  }, [user, pathname])

  const hideInstallForMonth = () => {
    writeHidden(INSTALL_PROMPT_HIDE_KEY)
    setInstallOpen(false)
  }

  const hideNotificationForMonth = () => {
    writeHidden(NOTIFICATION_PROMPT_HIDE_KEY)
    setNotificationOpen(false)
  }

  const handleInstall = async () => {
    if (!deferredPrompt || installBusy) return
    setInstallBusy(true)
    try {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      setDeferredPrompt(null)
      if (choice.outcome === 'accepted') setInstallOpen(false)
    } catch {
      toast.error('설치 창을 열지 못했어요.')
    } finally {
      setInstallBusy(false)
    }
  }

  const handleEnableNotifications = async () => {
    if (!user || notificationBusy) return
    setNotificationBusy(true)
    try {
      const { enablePush } = await import('@/lib/push/pushClient')
      const result = await enablePush(user)
      const nextPermission =
        'Notification' in window ? Notification.permission : null
      setPermission(nextPermission)
      if (result.ok) {
        toast.success('푸시 알림을 켰어요.')
        setNotificationOpen(false)
        return
      }
      if (result.reason === 'denied') return
      toast.error(result.message)
    } finally {
      setNotificationBusy(false)
    }
  }

  const guide = installGuideKind({
    isIos,
    hasDeferredPrompt: !!deferredPrompt,
  })
  const notificationMode = notificationPromptMode(permission)

  return (
    <>
      <Dialog
        open={installOpen}
        onOpenChange={(open) => {
          if (!open) setInstallOpen(false)
        }}
      >
        <DialogContent className="max-w-[90vw] gap-5 rounded-3xl border-none p-6 sm:max-w-md">
          <DialogHeader className="items-center text-center sm:text-center">
            <span className="bg-accent/10 text-accent mb-1 flex size-12 items-center justify-center rounded-2xl">
              <Smartphone size={22} strokeWidth={2.25} />
            </span>
            <DialogTitle className="text-lg font-black">
              홈 화면에 추가해 보세요
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed break-keep">
              앱처럼 바로 열고, 기록을 더 편하게 남길 수 있어요.
            </DialogDescription>
          </DialogHeader>

          {guide === 'native' ? (
            <Button
              type="button"
              className="h-12 w-full rounded-2xl text-sm font-black"
              disabled={installBusy}
              onClick={handleInstall}
            >
              설치하기
            </Button>
          ) : (
            <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm leading-relaxed font-medium break-keep text-slate-600 dark:bg-slate-900 dark:text-slate-300">
              {guide === 'ios' ? (
                <p className="flex items-start gap-2">
                  <Share
                    size={16}
                    className="mt-0.5 shrink-0 text-accent"
                    aria-hidden
                  />
                  <span>
                    하단 공유 버튼을 누른 뒤 「홈 화면에 추가」를 선택해 주세요.
                  </span>
                </p>
              ) : (
                <p>
                  브라우저 메뉴에서 「앱 설치」 또는 「홈 화면에 추가」를 눌러
                  주세요.
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={hideInstallForMonth}
            className="mx-auto cursor-pointer text-xs font-semibold text-slate-400 underline-offset-2 hover:text-slate-600 hover:underline"
          >
            이번 달 안 보기
          </button>
        </DialogContent>
      </Dialog>

      <Dialog
        open={notificationOpen}
        onOpenChange={(open) => {
          if (!open) setNotificationOpen(false)
        }}
      >
        <DialogContent className="max-w-[90vw] gap-5 rounded-3xl border-none p-6 sm:max-w-md">
          <DialogHeader className="items-center text-center sm:text-center">
            <span className="bg-accent/10 text-accent mb-1 flex size-12 items-center justify-center rounded-2xl">
              <Bell size={22} strokeWidth={2.25} />
            </span>
            <DialogTitle className="text-lg font-black">
              기록 알림을 켜 주세요
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed break-keep">
              {notificationMode === 'denied'
                ? '알림이 꺼져 있어요. 기기 또는 브라우저 설정에서 이 앱의 알림을 허용해 주세요.'
                : '아침 9시, 점심 1시, 저녁 7시에 기록이 없으면 알려드려요.'}
            </DialogDescription>
          </DialogHeader>

          {notificationMode === 'ask' && (
            <Button
              type="button"
              className="h-12 w-full rounded-2xl text-sm font-black"
              disabled={notificationBusy}
              onClick={handleEnableNotifications}
            >
              알림 켜기
            </Button>
          )}

          <button
            type="button"
            onClick={hideNotificationForMonth}
            className="mx-auto cursor-pointer text-xs font-semibold text-slate-400 underline-offset-2 hover:text-slate-600 hover:underline"
          >
            이번 달 안 보기
          </button>
        </DialogContent>
      </Dialog>
    </>
  )
}
