'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signOut } from 'firebase/auth'
import { doc, setDoc } from 'firebase/firestore'
import { Bell, Megaphone, Repeat, Tag, User, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { GHOST_IMAGES } from '@/app/constants/ghosts'
import { useCategoryPreference } from './_hooks/useCategoryPreference'
import { categoryHint as buildCategoryHint } from './_lib/categoryPreference'
import { useAuthStore } from '@/app/store/useAuthStore'
import { auth, db } from '@/lib/firebase'
import { WITHDRAWN_ACCOUNT_STATUS } from '@/lib/auth/accountStatus'
import {
  formatLoginProviders,
  resolveAccountEmail,
  resolveLoginProviders,
} from '@/lib/auth/loginProviders'
import PageHeader from '@/components/common/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { HubRow } from './_components/HubRow'
import MyShell from './_components/MyShell'
import { useMonthBudget } from './_hooks/useMonthBudget'
import { useUserAccountEmail } from './_hooks/useUserAccountEmail'
import {
  filterMonthExpenses,
  filterRecurring,
  sumAmount,
  useUserTransactions,
} from './_hooks/useUserTransactions'
import { hubGoalDescription } from './_lib/budgetGoal'
import {
  formatCompactAmount,
  maskEmail,
  recurringSummary,
} from './_lib/myFormat'

export default function MyPage() {
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [withdrawHoldOpen, setWithdrawHoldOpen] = useState(false)
  const [withdrawConfirmOpen, setWithdrawConfirmOpen] = useState(false)
  const [isWithdrawing, setIsWithdrawing] = useState(false)

  const { user } = useAuthStore()
  const router = useRouter()
  const today = useMemo(() => new Date(), [])
  const { transactions, loading } = useUserTransactions(user?.uid)
  const budget = useMonthBudget(user?.uid, today)
  const categories = useCategoryPreference(user?.uid)
  const { email: docEmail, loading: docEmailLoading } = useUserAccountEmail(
    user?.uid,
  )

  const monthExpense = useMemo(
    () => sumAmount(filterMonthExpenses(transactions, today)),
    [transactions, today],
  )
  const recurring = useMemo(() => filterRecurring(transactions), [transactions])

  const handleOpenLogout = () => {
    setLogoutOpen(true)
  }

  const handleLogout = async () => {
    try {
      await signOut(auth)
      toast.success('로그아웃했어요.')
      router.push('/login')
    } catch (error) {
      console.error('Logout error:', error)
      toast.error('로그아웃 중 오류가 발생했습니다.')
    } finally {
      setLogoutOpen(false)
    }
  }

  const handleOpenWithdraw = () => {
    setWithdrawHoldOpen(true)
  }

  const handleContinueWithdraw = () => {
    setWithdrawHoldOpen(false)
    setWithdrawConfirmOpen(true)
  }

  const handleWithdraw = async () => {
    const currentUser = auth.currentUser
    if (!currentUser) return

    setIsWithdrawing(true)
    try {
      await setDoc(
        doc(db, 'users', currentUser.uid),
        {
          status: WITHDRAWN_ACCOUNT_STATUS,
          withdrawnAt: new Date().toISOString(),
        },
        { merge: true },
      )
      await signOut(auth)
      toast.success('계정을 탈퇴했어요.')
      router.push('/login')
    } catch (error) {
      console.error('Withdraw error:', error)
      toast.error('탈퇴하지 못했어요.')
    } finally {
      setIsWithdrawing(false)
      setWithdrawConfirmOpen(false)
    }
  }

  if (!user) return null

  const ghost =
    GHOST_IMAGES.find((item) => item.id === user.photoURL) ?? GHOST_IMAGES[0]
  const name = user.displayName || '회원'
  const categoryHint = categories.loading
    ? '카테고리를 불러오는 중'
    : buildCategoryHint(categories.overrides)
  const displayEmail = resolveAccountEmail(user.email, docEmail)
  const emailLine = displayEmail
    ? maskEmail(displayEmail)
    : docEmailLoading && !user.email
      ? '\u00a0'
      : maskEmail(null)
  const loginMethodLine = `로그인 방식 · ${formatLoginProviders(
    resolveLoginProviders({
      uid: user.uid,
      providerData: user.providerData,
    }),
  )}`

  return (
    <MyShell className="md:max-w-none">
      <PageHeader title="마이" description={`안녕하세요, ${name}님 👋`} />

      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 md:gap-6">
      <Link
        href="/my/profile"
        className="border-border bg-card hover:bg-accent/5 flex h-fit items-center gap-3 self-start rounded-[20px] border p-3 transition-colors md:p-5"
      >
        <span className="border-accent/20 bg-accent/10 flex size-14 shrink-0 items-center justify-center rounded-[18px] border-2">
          <Image
            src={ghost.src}
            alt=""
            width={46}
            height={46}
            className="object-contain"
          />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-xl font-extrabold tracking-tight">
            {name}
          </span>
          <span className="text-muted mt-0.5 block truncate text-xs font-medium">
            {emailLine}
          </span>
          <span className="text-muted mt-1 block truncate text-[11px] font-medium">
            {loginMethodLine}
          </span>
        </span>
      </Link>

      <div>
      <h2 className="text-muted mb-2 px-0.5 text-[11px] font-bold">
        계정 · 예산
      </h2>
      <section className="border-border bg-card divide-border mb-3.5 divide-y overflow-hidden rounded-[18px] border">
        <HubRow
          href="/my/profile"
          icon={User}
          tone="blue"
          title="프로필"
          description="닉네임과 계정"
        />
        <HubRow
          href="/my/budget"
          icon={Wallet}
          tone="green"
          title="예산 · 목표"
          description={
            loading || budget.loading ? (
              <Skeleton className="h-3 w-36" />
            ) : budget.currentError ? (
              `이번 달 ${monthExpense.toLocaleString()}원 · 목표 확인 실패`
            ) : (
              hubGoalDescription(monthExpense, budget.savedAmount)
            )
          }
          pill={
            !loading && monthExpense > 0
              ? formatCompactAmount(monthExpense)
              : undefined
          }
        />
        <HubRow
          href="/my/categories"
          icon={Tag}
          tone="amber"
          title="카테고리"
          description={categoryHint}
        />
        <HubRow
          href="/my/recurring"
          icon={Repeat}
          tone="violet"
          title="반복 지출"
          description={
            loading ? (
              <Skeleton className="h-3 w-24" />
            ) : (
              recurringSummary(recurring.map((item) => item.title))
            )
          }
        />
      </section>

      <h2 className="text-muted mb-2 px-0.5 text-[11px] font-bold">앱 설정</h2>
      <section className="border-border bg-card divide-border divide-y overflow-hidden rounded-[18px] border">
        <HubRow
          href="/my/settings"
          icon={Bell}
          tone="blue"
          title="알림 · 테마"
          description="알림과 화면 밝기"
        />
        <HubRow
          href="/my/help"
          icon={Megaphone}
          tone="rose"
          title="공지 · 도움말"
          description="소식과 문의"
        />
      </section>

      <div className="mt-3 flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          onClick={handleOpenLogout}
          disabled={isWithdrawing}
          className="text-muted hover:text-foreground h-8 rounded-lg border-0 px-2 text-[13px] font-semibold shadow-none hover:bg-transparent"
        >
          로그아웃
        </Button>
        <span className="bg-border h-3 w-px" aria-hidden />
        <Button
          type="button"
          variant="ghost"
          onClick={handleOpenWithdraw}
          disabled={isWithdrawing}
          className="text-muted hover:text-expense h-8 rounded-lg border-0 px-2 text-[13px] font-medium shadow-none hover:bg-transparent"
        >
          탈퇴
        </Button>
      </div>

      <AlertDialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <AlertDialogContent className="max-w-[90vw] rounded-3xl border-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">
              로그아웃할까요?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm">
              이 기기에서 로그아웃돼요. 기록은 계정에 그대로 남아요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 flex-row gap-2">
            <AlertDialogCancel className="flex-1 rounded-xl border-none bg-slate-100 text-slate-600">
              취소
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void handleLogout()
              }}
              className="bg-accent hover:bg-accent/90 flex-1 rounded-xl text-white"
            >
              로그아웃
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={withdrawHoldOpen} onOpenChange={setWithdrawHoldOpen}>
        <AlertDialogContent className="max-w-[90vw] rounded-3xl border-none">
          <AlertDialogHeader>
            <Image
              src="/imgs/ghost-sad.png"
              alt=""
              width={112}
              height={112}
              className="mx-auto size-28 object-contain"
            />
            <AlertDialogTitle className="text-base">
              정말 탈퇴할 거예요?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm">
              탈퇴하면 이 계정으로는 다시 로그인할 수 없어요. 기록과 목표는 지우지 않고 남겨 둬요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 flex-row gap-2">
            <AlertDialogCancel
              variant="default"
              className="flex-1 rounded-xl shadow-none"
            >
              남을게요
            </AlertDialogCancel>
            <AlertDialogAction
              variant="secondary"
              onClick={(event) => {
                event.preventDefault()
                handleContinueWithdraw()
              }}
              className="flex-1 rounded-xl shadow-none"
            >
              그래도 탈퇴
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={withdrawConfirmOpen}
        onOpenChange={setWithdrawConfirmOpen}
      >
        <AlertDialogContent className="max-w-[90vw] rounded-3xl border-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">
              마지막으로 확인할게요
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm">
              로그인만 막아요. 내역은 이 계정에 그대로 남아요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 flex-row gap-2">
            <AlertDialogCancel className="flex-1 rounded-xl border-none bg-slate-100 text-slate-600">
              취소
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void handleWithdraw()
              }}
              disabled={isWithdrawing}
              className="flex-1 rounded-xl bg-rose-500 text-white hover:bg-rose-600"
            >
              {isWithdrawing ? '탈퇴 중...' : '탈퇴'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
      </div>
    </MyShell>
  )
}
