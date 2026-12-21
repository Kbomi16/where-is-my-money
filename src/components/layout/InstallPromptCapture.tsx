'use client'

import { useEffect } from 'react'
import { startInstallPromptCapture } from '@/lib/pwa/installPrompt'

/** 로그인 전에도 설치 이벤트와 서비스 워커를 준비한다. */
export default function InstallPromptCapture() {
  useEffect(() => {
    startInstallPromptCapture()
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // 설치 이벤트가 없어도 안내 모달은 보여 줄 수 있다
    })
  }, [])

  return null
}
