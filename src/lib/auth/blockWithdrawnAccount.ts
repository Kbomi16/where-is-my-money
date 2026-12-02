import { signOut, type User } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { toast } from 'sonner'
import { auth, db } from '@/lib/firebase'
import {
  WITHDRAWN_AUTH_CODE,
  WITHDRAWN_LOGIN_MESSAGE,
  isWithdrawnAccount,
} from '@/lib/auth/accountStatus'

let withdrawnToastAt = 0

const toastWithdrawnOnce = () => {
  const now = Date.now()
  if (now - withdrawnToastAt < 2000) return
  withdrawnToastAt = now
  toast.error(WITHDRAWN_LOGIN_MESSAGE)
}

export const withdrawnAccountError = () => {
  const error = new Error(WITHDRAWN_LOGIN_MESSAGE) as Error & { code: string }
  error.code = WITHDRAWN_AUTH_CODE
  return error
}

/** 탈퇴 상태면 로그인 세션을 끊고 true. 내역 문서는 그대로 둔다. */
export const signOutIfWithdrawn = async (user: User) => {
  try {
    const snapshot = await getDoc(doc(db, 'users', user.uid))
    if (!snapshot.exists() || !isWithdrawnAccount(snapshot.data())) return false
  } catch (error) {
    console.warn('탈퇴 상태 확인 실패:', error)
    return false
  }

  await signOut(auth)
  toastWithdrawnOnce()
  return true
}
