'use client'

import { useEffect, useState } from 'react'
import { format, parseISO, addMonths } from 'date-fns'
import { ko } from 'date-fns/locale'
import {
  CalendarIcon,
  CreditCard,
  PencilLine,
  BanknoteArrowDown,
  BanknoteArrowUp,
  Tag,
  Utensils,
  Loader2,
  Check,
} from 'lucide-react'

import { auth, db } from '@/lib/firebase'
import {
  collection,
  addDoc,
  serverTimestamp,
  doc,
  getDoc,
  updateDoc,
  writeBatch,
  deleteField,
} from 'firebase/firestore'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { formFieldClassName, Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formTextareaClassName, Textarea } from '@/components/ui/textarea'
import { Calendar } from '@/components/ui/calendar'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { useAuthStore } from '../store/useAuthStore'
import { useCategoryPreference } from '../my/_hooks/useCategoryPreference'
import { categoriesForSelect } from '../my/_lib/categoryPreference'
import { toast } from 'sonner'
import { Transaction } from '../type/transaction.type'
import {
  getInstallmentDates,
  INSTALLMENT_MONTH_OPTIONS,
  splitInstallmentAmount,
} from '../utils/installment'
import {
  dateKeepingMonth,
  recurringDayFromTemplate,
  type RecurringDay,
} from '../utils/recurringDay'

type FormData = {
  type: 'income' | 'expense' | null
  amount: number
  title: string
  date: Date
  category: string
  method?:
    | 'check'
    | 'credit'
    | 'cash'
    | 'bank'
    | 'kakaoPay'
    | 'naverPay'
    | 'applePay'
    | 'tossPay'
    | 'etc'
    | null
  memo?: string
  installmentMonths?: number
  isExclude?: boolean
  recurringEnabled?: boolean
  recurringDay?: RecurringDay
  recurringEndType?: 'none' | 'months'
  recurringMonths?: number
}

type AddTransactionModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingItem?: Transaction | null
  defaultType?: 'income' | 'expense'
}

const methods: Record<string, string> = {
  check: '체크카드',
  credit: '신용카드',
  cash: '현금',
  bank: '계좌',
  kakaoPay: '카카오페이',
  naverPay: '네이버페이',
  applePay: '애플페이',
  tossPay: '토스페이',
  etc: '기타',
}

export function AddTransactionModal({
  open,
  onOpenChange,
  editingItem = null,
  defaultType = 'expense',
}: AddTransactionModalProps) {
  const [loading, setLoading] = useState(false)
  const [datePopoverOpen, setDatePopoverOpen] = useState(false)

  const [formData, setFormData] = useState<FormData>({
    type: 'expense',
    amount: 0,
    title: '',
    date: new Date(),
    category: '',
    method: null,
    memo: '',
    installmentMonths: 1,
    isExclude: false,
    recurringEnabled: false,
    recurringEndType: 'none',
    recurringMonths: 12,
  })

  const { user } = useAuthStore()
  const categories = useCategoryPreference(user?.uid)

  useEffect(() => {
    if (!open) {
      setDatePopoverOpen(false)
      return
    }

    const applyForm = async () => {
      if (!editingItem) {
        setFormData({
          type: defaultType,
          amount: 0,
          title: '',
          date: new Date(),
          category: '',
          method: null,
          memo: '',
          installmentMonths: 1,
          isExclude: false,
          recurringEnabled: false,
          recurringEndType: 'none',
          recurringMonths: 12,
        })
        return
      }

      let recurringEndType = editingItem.recurringEndType || 'none'
      let recurringMonths = editingItem.recurringMonths || 12

      if (editingItem.recurringParentId) {
        const parentSnap = await getDoc(
          doc(db, 'transactions', editingItem.recurringParentId),
        )
        if (parentSnap.exists()) {
          const parent = parentSnap.data()
          recurringEndType = parent.recurringEndType || 'none'
          recurringMonths = parent.recurringMonths || 12
        }
      }

      setFormData({
        type: editingItem.type,
        amount: editingItem.amount,
        title: editingItem.title,
        date: parseISO(editingItem.date),
        category: editingItem.category,
        method: editingItem.method || null,
        memo: editingItem.memo || '',
        installmentMonths: editingItem.installmentTotal || 1,
        isExclude: editingItem.isExclude || false,
        recurringEnabled:
          editingItem.recurringEnabled || !!editingItem.recurringParentId,
        recurringDay:
          editingItem.recurringEnabled && !editingItem.recurringParentId
            ? recurringDayFromTemplate(editingItem)
            : undefined,
        recurringEndType,
        recurringMonths,
      })
    }

    applyForm()
  }, [editingItem, open, defaultType])

  // ! formData 업데이트 핸들러
  const handleFieldChange = (field: keyof FormData, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
      ...(field === 'type' && {
        category: '',
      }),
      ...(field === 'method' && value !== 'credit' && { installmentMonths: 1 }),
    }))
  }

  const handleSelectDate = (date: Date | undefined) => {
    if (!date) return
    handleFieldChange('date', date)
    setDatePopoverOpen(false)
  }

  const handleToggleRecurring = () => {
    if (editingItem?.recurringParentId) {
      toast.error('이 달 내역은 반복으로 자동 등록됐어요.', {
        description: '앞으로의 반복을 끄려면 마이페이지에서 중단하세요.',
      })
      return
    }

    handleFieldChange('recurringEnabled', !formData.recurringEnabled)
  }

  const isRecurringOriginal =
    !!editingItem?.recurringEnabled && !editingItem.recurringParentId

  const isCreditInstallment =
    formData.type === 'expense' &&
    formData.method === 'credit' &&
    !editingItem &&
    (formData.installmentMonths || 1) > 1

  const installmentAmounts =
    isCreditInstallment && formData.amount
      ? splitInstallmentAmount(
          Number(formData.amount),
          formData.installmentMonths || 1,
        )
      : []

  const installmentPreviewText =
    isCreditInstallment && installmentAmounts.length > 0
      ? (() => {
          const months = formData.installmentMonths || 1
          const monthlyAmount = installmentAmounts[0]
          const lastAmount = installmentAmounts[months - 1]
          const startMonth = format(formData.date, 'M월', { locale: ko })
          const endMonth = format(addMonths(formData.date, months - 1), 'M월', {
            locale: ko,
          })

          if (monthlyAmount === lastAmount) {
            return `${startMonth}부터 ${endMonth}까지 매월 ${monthlyAmount.toLocaleString()}원씩 등록돼요.`
          }

          return `${startMonth}부터 ${endMonth}까지 ${months - 1}개월은 ${monthlyAmount.toLocaleString()}원, 마지막 달은 ${lastAmount.toLocaleString()}원이 등록돼요.`
        })()
      : null

  // ! 폼 제출
  const handleSubmit = async () => {
    // 1. 현재 로그인한 사용자 확인
    const currentUser = auth.currentUser

    if (!currentUser) {
      toast.error('로그인이 필요헤요!', {
        description: '기록을 저장하려면 먼저 로그인해주세요.',
      })
      return
    }

    // 2. 필수값 검증 로직
    if (!formData.amount || Number(formData.amount) === 0) {
      toast.error('금액을 입력해주세요!')
      return
    }
    if (!formData.title.trim()) {
      toast.error('거래명을 입력해주세요!')
      return
    }
    if (!formData.category) {
      toast.error('카테고리를 선택해주세요!')
      return
    }
    if (formData.type === 'expense' && !formData.method) {
      toast.error('결제 수단을 선택해주세요!')
      return
    }

    setLoading(true)
    try {
      const totalAmount = Number(formData.amount)
      const installmentMonths =
        formData.type === 'expense' &&
        formData.method === 'credit' &&
        !editingItem
          ? formData.installmentMonths || 1
          : 1

      const basePayload = {
        type: formData.type,
        title: formData.title,
        category: formData.category,
        method: formData.type === 'expense' ? formData.method : null,
        memo: formData.memo || '',
        isExclude: formData.isExclude || false,
        recurringEnabled: formData.recurringEnabled || false,
        recurringEndType: formData.recurringEnabled
          ? formData.recurringEndType || 'none'
          : 'none',
        recurringMonths:
          formData.recurringEnabled && formData.recurringEndType === 'months'
            ? formData.recurringMonths || 12
            : null,
        userId: currentUser.uid,
        updatedAt: serverTimestamp(),
      }

      if (editingItem) {
        const isGeneratedRecurring = !!editingItem.recurringParentId
        const docRef = doc(db, 'transactions', editingItem.id)
        const savedDate =
          isRecurringOriginal && formData.recurringDay
            ? dateKeepingMonth(parseISO(editingItem.date), formData.recurringDay)
            : formData.date
        const recurringSchedule = {
          recurringEndType: formData.recurringEnabled
            ? formData.recurringEndType || 'none'
            : 'none',
          recurringMonths:
            formData.recurringEnabled && formData.recurringEndType === 'months'
              ? formData.recurringMonths || 12
              : null,
        }

        await updateDoc(docRef, {
          ...basePayload,
          amount: totalAmount,
          date: format(savedDate, 'yyyy-MM-dd'),
          ...(isRecurringOriginal
            ? {
                recurringDay:
                  formData.recurringEnabled && formData.recurringDay
                    ? formData.recurringDay
                    : deleteField(),
              }
            : {}),
          ...(isGeneratedRecurring
            ? {
                recurringEnabled: false,
                recurringParentId: formData.recurringEnabled
                  ? editingItem.recurringParentId
                  : null,
                recurringEndType: 'none',
                recurringMonths: null,
              }
            : {}),
        })

        if (isGeneratedRecurring && editingItem.recurringParentId) {
          await updateDoc(doc(db, 'transactions', editingItem.recurringParentId), {
            ...recurringSchedule,
            updatedAt: serverTimestamp(),
          })
        }

        toast.success('내역이 수정되었습니다! ✨')
      } else if (installmentMonths > 1) {
        const amounts = splitInstallmentAmount(totalAmount, installmentMonths)
        const dates = getInstallmentDates(formData.date, installmentMonths)
        const groupId = crypto.randomUUID()
        const batch = writeBatch(db)

        amounts.forEach((amount, index) => {
          const docRef = doc(collection(db, 'transactions'))
          batch.set(docRef, {
            ...basePayload,
            amount,
            date: dates[index],
            createdAt: serverTimestamp(),
            installmentTotal: installmentMonths,
            installmentIndex: index + 1,
            installmentGroupId: groupId,
          })
        })

        await batch.commit()

        toast.success('할부 지출이 등록되었어요!', {
          description: `${formData.title} ${totalAmount.toLocaleString()}원을 ${installmentMonths}개월에 나눠 저장했어요.`,
        })
      } else {
        await addDoc(collection(db, 'transactions'), {
          ...basePayload,
          amount: totalAmount,
          date: format(formData.date, 'yyyy-MM-dd'),
          createdAt: serverTimestamp(),
        })

        toast.success(
          `${formData.type === 'expense' ? '지출' : '수입'}이 추가되었어요!`,
          {
            description: `${formData.title} ${totalAmount.toLocaleString()}원이 저장되었어요.`,
          },
        )
      }

      setFormData({
        type: 'expense',
        amount: 0,
        title: '',
        date: new Date(),
        category: '',
        method: null,
        memo: '',
        installmentMonths: 1,
        isExclude: false,
        recurringEnabled: false,
        recurringEndType: 'none',
        recurringMonths: 12,
      })
      onOpenChange(false)
    } catch (error) {
      console.error('Error saving document: ', error)
      toast.error('저장에 실패했습니다. 다시 시도해주세요.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/*
        모바일: 전체 화면.
        PC: 넓은 카드. 금액은 위, 입력칸은 두 줄이라 세로 스크롤이 짧다.
      */}
      <DialogContent className="w-full max-w-md gap-0 rounded-4xl border border-slate-100 bg-white p-0 max-sm:h-full max-sm:max-w-none max-sm:overflow-y-auto max-sm:rounded-none sm:flex sm:max-h-[calc(100vh-2rem)] sm:max-w-lg sm:flex-col sm:overflow-hidden md:max-w-3xl dark:border-slate-800 dark:bg-slate-950">
        {/* 금액 입력 영역 (PC에서는 고정 / 모바일에서는 상단에 자연스럽게 위치) */}
        <div
          className={cn(
            'rounded-t-4xl p-8 pb-10 transition-colors duration-500 max-sm:rounded-none sm:shrink-0',
            formData.type === 'expense'
              ? 'bg-red-50 dark:bg-red-950/20'
              : 'bg-emerald-50 dark:bg-emerald-950/20',
          )}
        >
          <DialogHeader className="mb-6">
            <DialogTitle className="flex items-center justify-center gap-2 text-xl font-black">
              {formData.type === 'expense' ? (
                <BanknoteArrowDown size={24} className="text-red-400" />
              ) : (
                <BanknoteArrowUp size={24} className="text-emerald-400" />
              )}
              <span className="text-slate-800 dark:text-slate-100">
                {formData.type === 'expense'
                  ? '어디에 쓰셨나요?'
                  : '얼마나 들어왔나요?'}
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="relative flex flex-col items-center">
            <div className="group relative flex w-full items-center justify-center gap-2">
              <Input
                type="number"
                min={0}
                step={1000}
                value={formData.amount}
                onChange={(e) => handleFieldChange('amount', e.target.value)}
                className="h-12 w-full border-none bg-transparent text-center text-4xl! font-black tracking-tighter text-slate-800 placeholder:text-slate-300 focus-visible:ring-0 dark:text-white"
              />
              <span className="text-lg font-bold text-slate-400">원</span>
            </div>
          </div>
        </div>

        {/* 
          상세 입력 폼 영역 
          모바일: 기존 느낌 그대로 마이너스 마진(-mt-6) 유지하며 자연스럽게 흐름
          PC(sm 이상): 겹침을 해제하고 이 영역 내부에서만 독립 스크롤이 되도록 구성 (sm:flex-1 sm:overflow-y-auto sm:mt-0)
        */}
        <div className="relative -mt-6 rounded-t-4xl bg-white p-8 sm:mt-0 sm:flex-1 sm:overflow-y-auto sm:rounded-none dark:bg-slate-950">
          <div className="space-y-5 pb-2">
            <Tabs
              value={formData.type || 'expense'}
              className="w-full"
              onValueChange={(v) => handleFieldChange('type', v)}
            >
              <TabsList className="group-data-[orientation=horizontal]/tabs:h-12 grid h-12 w-full grid-cols-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
                <TabsTrigger
                  value="expense"
                  className="h-full cursor-pointer rounded-xl font-bold focus-visible:ring-inset data-[state=active]:bg-white data-[state=active]:text-red-500 data-[state=active]:shadow-sm dark:data-[state=active]:bg-slate-900"
                >
                  지출
                </TabsTrigger>
                <TabsTrigger
                  value="income"
                  className="h-full cursor-pointer rounded-xl font-bold focus-visible:ring-inset data-[state=active]:bg-white data-[state=active]:text-emerald-500 data-[state=active]:shadow-sm dark:data-[state=active]:bg-slate-900"
                >
                  수입
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label className="ml-1 flex items-center gap-1.5 text-xs font-black tracking-wider text-slate-400 uppercase md:text-sm">
                  <Utensils size={12} /> 거래명
                </Label>
                <Input
                  value={formData.title}
                  onChange={(e) => handleFieldChange('title', e.target.value)}
                  placeholder="예: 스타벅스"
                  className={formFieldClassName}
                />
              </div>
              <div className="space-y-2">
                <Label className="ml-1 flex items-center gap-1.5 text-xs font-black tracking-wider text-slate-400 uppercase md:text-sm">
                  <CalendarIcon size={12} />{' '}
                  {isRecurringOriginal ? '반복 일자' : '날짜'}
                </Label>
                {isRecurringOriginal ? (
                  <Select
                    value={
                      formData.recurringDay === 'last'
                        ? 'last'
                        : String(formData.recurringDay ?? 1)
                    }
                    onValueChange={(value) =>
                      handleFieldChange(
                        'recurringDay',
                        value === 'last' ? 'last' : Number(value),
                      )
                    }
                  >
                    <SelectTrigger className="h-12 w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-4 font-bold dark:border-slate-800 dark:bg-slate-900">
                      <SelectValue placeholder="반복 일자" />
                    </SelectTrigger>
                    <SelectContent
                      position="popper"
                      className="z-110 rounded-2xl border border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900"
                    >
                      {Array.from({ length: 31 }, (_, index) => index + 1).map(
                        (day) => (
                          <SelectItem key={day} value={String(day)}>
                            {day}일
                          </SelectItem>
                        ),
                      )}
                      <SelectItem value="last">말일</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Popover
                    open={datePopoverOpen}
                    onOpenChange={setDatePopoverOpen}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="h-12 w-full justify-start rounded-2xl border border-slate-100 bg-slate-50/50 px-4 font-bold dark:border-slate-800 dark:bg-slate-900"
                      >
                        {format(formData.date, 'MM/dd (eee)', { locale: ko })}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="z-110 w-auto rounded-3xl border border-slate-100 bg-white p-0 dark:border-slate-800 dark:bg-slate-900"
                      align="center"
                    >
                      <Calendar
                        mode="single"
                        selected={formData.date}
                        onSelect={handleSelectDate}
                        locale={ko}
                      />
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="ml-1 flex items-center gap-1.5 text-xs font-black tracking-wider text-slate-400 uppercase md:text-sm">
                  <Tag size={12} /> 카테고리
                </Label>
                <Select
                  value={formData.category}
                  onValueChange={(v) => handleFieldChange('category', v)}
                >
                  <SelectTrigger className="h-12 w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-4 font-bold dark:border-slate-800 dark:bg-slate-900">
                    <SelectValue placeholder="선택" />
                  </SelectTrigger>
                  <SelectContent
                    position="popper"
                    className="z-110 rounded-2xl border border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900"
                  >
                    {categoriesForSelect(
                      formData.type || 'expense',
                      categories.overrides,
                      formData.category,
                    ).map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {formData.type === 'expense' && (
                <div className="space-y-2">
                  <Label className="ml-1 flex items-center gap-1.5 text-xs font-black tracking-wider text-slate-400 uppercase md:text-sm">
                    <CreditCard size={12} /> 결제수단
                  </Label>
                  <Select
                    value={formData.method || ''}
                    onValueChange={(v) => handleFieldChange('method', v)}
                  >
                    <SelectTrigger className="h-12 w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-4 font-bold dark:border-slate-800 dark:bg-slate-900">
                      <SelectValue placeholder="선택" />
                    </SelectTrigger>
                    <SelectContent
                      position="popper"
                      className="z-110 rounded-2xl border border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900"
                    >
                      {Object.entries(methods).map(([key, label]) => (
                        <SelectItem key={key} value={key}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {formData.type === 'expense' &&
              formData.method === 'credit' &&
              !editingItem && (
                <div className="space-y-2">
                  <Label className="ml-1 flex items-center gap-1.5 text-xs font-black tracking-wider text-slate-400 uppercase md:text-sm">
                    <CreditCard size={12} /> 할부 개월
                  </Label>
                  <Select
                    value={String(formData.installmentMonths || 1)}
                    onValueChange={(v) =>
                      handleFieldChange('installmentMonths', Number(v))
                    }
                  >
                    <SelectTrigger className="h-12 w-full rounded-2xl border border-slate-100 bg-slate-50/50 px-4 font-bold dark:border-slate-800 dark:bg-slate-900">
                      <SelectValue placeholder="일시불" />
                    </SelectTrigger>
                    <SelectContent
                      position="popper"
                      className="z-110 rounded-2xl border border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900"
                    >
                      {INSTALLMENT_MONTH_OPTIONS.map((month) => (
                        <SelectItem key={month} value={String(month)}>
                          {month === 1 ? '일시불' : `${month}개월`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {installmentPreviewText && (
                    <p className="px-1 text-[11px] leading-relaxed font-medium text-purple-500">
                      {installmentPreviewText}
                    </p>
                  )}
                </div>
              )}

            {editingItem?.installmentTotal &&
              editingItem.installmentTotal > 1 && (
                <p className="rounded-2xl bg-purple-50 px-4 py-3 text-xs font-medium text-purple-600 dark:bg-purple-950/30 dark:text-purple-300">
                  {editingItem.installmentTotal}개월 할부{' '}
                  {editingItem.installmentIndex}회차 내역이에요. 금액 수정 시 이
                  회차만 변경돼요.
                </p>
              )}

            <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label className="ml-1 flex items-center gap-1.5 text-xs font-black tracking-wider text-slate-400 uppercase md:text-sm">
                <PencilLine size={12} /> 상세 메모
              </Label>
              <Textarea
                value={formData.memo}
                onChange={(e) => handleFieldChange('memo', e.target.value)}
                placeholder="예: 점심 식사, 친구와 함께"
                className={formTextareaClassName}
              />
            </div>

            <div className="space-y-5">
            <div className="space-y-3">
                <div
                  onClick={handleToggleRecurring}
                  className={cn(
                    'group flex cursor-pointer items-center justify-between rounded-2xl border-2 p-4 transition-all duration-200 select-none',
                    formData.recurringEnabled
                      ? 'border-slate-400 bg-slate-50 dark:bg-slate-800/50'
                      : 'border-transparent bg-slate-50/50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all',
                        formData.recurringEnabled
                          ? 'border-slate-600 bg-slate-600 text-white'
                          : 'border-slate-300 bg-white dark:bg-slate-800',
                      )}
                    >
                      {formData.recurringEnabled && (
                        <Check size={14} strokeWidth={4} />
                      )}
                    </div>
                    <div className="flex flex-col">
                      <span
                        className={cn(
                          'text-sm font-bold transition-colors',
                          formData.recurringEnabled
                            ? 'text-slate-700 dark:text-slate-200'
                            : 'text-slate-500',
                        )}
                      >
                        매달 반복하기
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        {formData.type === 'income'
                          ? '매월 자동으로 같은 수입을 등록해요.'
                          : '매월 자동으로 같은 지출을 등록해요.'}
                      </span>
                    </div>
                  </div>

                  <div
                    className={cn(
                      'relative h-5 w-9 rounded-full transition-colors duration-200',
                      formData.recurringEnabled
                        ? 'bg-slate-600'
                        : 'bg-slate-200 dark:bg-slate-700',
                    )}
                  >
                    <div
                      className={cn(
                        'absolute top-1 h-3 w-3 rounded-full bg-white transition-all duration-200',
                        formData.recurringEnabled ? 'left-5' : 'left-1',
                      )}
                    />
                  </div>
                </div>

                {formData.recurringEnabled && (
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white/70 p-3 dark:border-slate-700 dark:bg-slate-950/40">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black tracking-wider text-slate-400 uppercase">
                        종료일
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleFieldChange('recurringEndType', 'none')
                        }
                        className={cn(
                          'rounded-2xl border px-3 py-2 text-left text-sm font-semibold transition-all',
                          formData.recurringEndType === 'none'
                            ? 'border-slate-600 bg-slate-600 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
                        )}
                      >
                        없음(계속 반복)
                      </button>

                      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                        <button
                          type="button"
                          onClick={() =>
                            handleFieldChange('recurringEndType', 'months')
                          }
                          className={cn(
                            'rounded-xl px-3 py-2 text-sm font-semibold transition-all',
                            formData.recurringEndType === 'months'
                              ? 'bg-slate-600 text-white'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                          )}
                        >
                          기간 설정
                        </button>
                        <Select
                          value={String(formData.recurringMonths || 12)}
                          onValueChange={(value) =>
                            handleFieldChange('recurringMonths', Number(value))
                          }
                          disabled={formData.recurringEndType !== 'months'}
                        >
                          <SelectTrigger className="h-10 w-24 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="rounded-2xl border border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900">
                            {Array.from(
                              { length: 24 },
                              (_, index) => index + 1,
                            ).map((month) => (
                              <SelectItem key={month} value={String(month)}>
                                {month}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <span className="text-sm font-medium text-slate-500">
                          개월 동안
                        </span>
                      </div>
                    </div>
                  </div>
                )}
            </div>

            <div
              onClick={() =>
                handleFieldChange('isExclude', !formData.isExclude)
              }
              className={cn(
                'group flex cursor-pointer items-center justify-between rounded-2xl border-2 p-4 transition-all duration-200 select-none',
                formData.isExclude
                  ? 'border-slate-400 bg-slate-50 dark:bg-slate-800/50'
                  : 'border-transparent bg-slate-50/50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800',
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all',
                    formData.isExclude
                      ? 'border-slate-600 bg-slate-600 text-white'
                      : 'border-slate-300 bg-white dark:bg-slate-800',
                  )}
                >
                  {formData.isExclude && <Check size={14} strokeWidth={4} />}
                </div>
                <div className="flex flex-col">
                  <span
                    className={cn(
                      'text-sm font-bold transition-colors',
                      formData.isExclude
                        ? 'text-slate-700 dark:text-slate-200'
                        : 'text-slate-500',
                    )}
                  >
                    통계에서 제외하기
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    이 내역은 월별 분석 결과에 포함되지 않아요.
                  </span>
                </div>
              </div>

              <div
                className={cn(
                  'relative h-5 w-9 rounded-full transition-colors duration-200',
                  formData.isExclude
                    ? 'bg-slate-600'
                    : 'bg-slate-200 dark:bg-slate-700',
                )}
              >
                <div
                  className={cn(
                    'absolute top-1 h-3 w-3 rounded-full bg-white transition-all duration-200',
                    formData.isExclude ? 'left-5' : 'left-1',
                  )}
                />
              </div>
            </div>
            </div>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={loading}
              className={cn(
                'mt-2 h-16 w-full rounded-3xl text-lg font-black shadow-xl transition-all active:scale-95',
                formData.type === 'expense'
                  ? 'bg-accent hover:bg-accent/90'
                  : 'bg-emerald-500 shadow-emerald-200 hover:bg-emerald-600 dark:shadow-none',
              )}
            >
              {loading ? (
                <Loader2 className="animate-spin" />
              ) : formData.type === 'expense' ? (
                '지출 기록하기'
              ) : (
                '수입 저장하기'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
