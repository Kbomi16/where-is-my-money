export const WITHDRAWN_ACCOUNT_STATUS = 'withdrawn'
export const WITHDRAWN_AUTH_CODE = 'auth/account-withdrawn'
export const WITHDRAWN_LOGIN_MESSAGE =
  '탈퇴한 계정이에요. 다시 로그인할 수 없어요.'

export const isWithdrawnAccount = (data: unknown) => {
  if (!data || typeof data !== 'object') return false
  return (
    (data as { status?: unknown }).status === WITHDRAWN_ACCOUNT_STATUS
  )
}
