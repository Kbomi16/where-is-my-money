'use client'

import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { ko } from 'date-fns/locale'
import { MessageSquare, Pencil, Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getCategoryIconSrc } from '../constants/categoryIcons'
import { Transaction } from '../type/transaction.type'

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
import { deleteDoc, doc } from 'firebase/firestore'
import { toast } from 'sonner'
import app, { db } from '@/lib/firebase'
import { AddTransactionModal } from './AddTransactionModal'

const methodColors: Record<
  string,
  { label: string; bg: string; text: string; logo?: string }
> = {
  check: { label: '체크카드', bg: 'bg-blue-50', text: 'text-blue-500' },
  credit: { label: '신용카드', bg: 'bg-purple-50', text: 'text-purple-500' },
  cash: { label: '현금', bg: 'bg-emerald-50', text: 'text-emerald-500' },
  bank: { label: '계좌', bg: 'bg-orange-50', text: 'text-orange-500' },
  kakaoPay: {
    label: '카카오페이',
    bg: 'bg-yellow-50',
    text: 'text-yellow-500',
    logo: '/imgs/payments/kakao-pay.svg',
  },
  naverPay: {
    label: '네이버페이',
    bg: 'bg-green-50',
    text: 'text-green-500',
    logo: '/imgs/payments/naver-pay.svg',
  },
  applePay: {
    label: '애플페이',
    bg: 'bg-gray-50',
    text: 'text-gray-500',
    logo: '/imgs/payments/apple-pay.png',
  },
  tossPay: {
    label: '토스페이',
    bg: 'bg-sky-50',
    text: 'text-sky-500',
    logo: '/imgs/payments/toss-pay.png',
  },
  etc: { label: '기타', bg: 'bg-slate-50', text: 'text-slate-500' },
}

const formatTransactionDate = (date: string) => {
  const parsed = parseISO(date)
  if (Number.isNaN(parsed.getTime())) return date
  return format(parsed, 'M월 d일', { locale: ko })
}

export function TransactionList({
  items,
  className,
  emptyMessage = '기록된 내역이 없어요',
}: {
  items: Transaction[]
  className?: string
  emptyMessage?: string
}) {
  const [openMemoId, setOpenMemoId] = useState<string | null>(null)

  const [isOpenEditModal, setIsOpenEditModal] = useState(false)
  const [editingItem, setEditingItem] = useState<Transaction | null>(null)
  const [isOpenAddModal, setIsOpenAddModal] = useState(false)

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleOpenAdd = () => {
    setIsOpenAddModal(true)
  }

  // ! 실제 삭제 수행 함수
  const handleDelete = async () => {
    if (!deleteTargetId) return

    setIsDeleting(true)
    try {
      await deleteDoc(doc(db, 'transactions', deleteTargetId))
      toast.success('내역이 삭제되었어요.')
      setDeleteTargetId(null)
    } catch (error) {
      toast.error('삭제 중 오류가 발생했어요.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className={cn('space-y-2 md:space-y-3', className)}>
      {items.length === 0 && (
        <p className="col-span-full py-10 text-center text-sm text-slate-400 md:py-16">
          {emptyMessage}
        </p>
      )}
      {items.length > 0 &&
        items.map((item) => (
          <div
            key={item.id}
            className={`{group ${item.isExclude ? 'bg-slate-100 dark:bg-slate-800' : 'bg-white dark:bg-slate-900'} dark:bg-slate-900} relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-100 transition-all dark:border-slate-800`}
          >
            <div className="flex items-center justify-between p-3 md:p-4">
              <div className="flex items-center gap-3 md:gap-4">
                {/* 카테고리 아이콘 */}
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl md:h-12 md:w-12 md:rounded-2xl">
                  <img
                    src={getCategoryIconSrc(item.category)}
                    alt=""
                    className="size-full object-cover"
                  />
                </div>

                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    {item.memo && (
                      <button
                        onClick={() =>
                          setOpenMemoId(openMemoId === item.id ? null : item.id)
                        }
                        className={cn(
                          'flex h-5 w-5 cursor-pointer items-center justify-center rounded-full transition-all',
                          openMemoId === item.id
                            ? 'bg-blue-500 text-white'
                            : 'bg-slate-100 text-slate-400',
                        )}
                      >
                        <MessageSquare
                          size={10}
                          fill={
                            openMemoId === item.id ? 'currentColor' : 'none'
                          }
                        />
                      </button>
                    )}
                    <p className="truncate text-[13px] font-bold text-slate-800 md:text-sm dark:text-slate-100">
                      {item.title}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                      {formatTransactionDate(item.date)}
                    </span>
                    <span className="rounded-full bg-slate-50 px-1.5 py-0.5 text-[9px] font-bold text-slate-400 dark:bg-slate-800">
                      {item.category}
                    </span>
                    {item.method && (
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold',
                          (
                            methodColors[
                              item.method as keyof typeof methodColors
                            ] || methodColors['etc']
                          ).bg,
                          (
                            methodColors[
                              item.method as keyof typeof methodColors
                            ] || methodColors['etc']
                          ).text,
                        )}
                      >
                        {methodColors[item.method as keyof typeof methodColors]
                          ?.logo && (
                          <img
                            src={
                              methodColors[
                                item.method as keyof typeof methodColors
                              ].logo
                            }
                            alt=""
                            className="size-4 rounded-[3px] object-contain"
                          />
                        )}
                        {methodColors[item.method as keyof typeof methodColors]
                          ?.label || item.method}
                      </span>
                    )}
                    {item.installmentTotal && item.installmentTotal > 1 && (
                      <span className="rounded-full bg-purple-50 px-1.5 py-0.5 text-[9px] font-bold text-purple-500 dark:bg-purple-950/40 dark:text-purple-300">
                        {item.installmentIndex}/{item.installmentTotal}
                      </span>
                    )}
                    {(item.recurringEnabled || item.recurringParentId) && (
                      <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-500 dark:bg-blue-950/40 dark:text-blue-300">
                        반복
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 우측 금액 및 편집 버튼 섹션 */}
              <div className="flex items-center gap-2 md:gap-4">
                <div className="text-right">
                  <p
                    className={cn(
                      'text-sm font-black tracking-tight md:text-base',
                      item.type === 'income'
                        ? 'text-emerald-500'
                        : 'text-slate-900 dark:text-white',
                    )}
                  >
                    {item.type === 'income' ? '+' : ''}
                    {item.amount.toLocaleString()}
                    <span className="ml-0.5 text-[10px] font-normal opacity-70">
                      원
                    </span>
                  </p>
                </div>

                {/* 편집/삭제 버튼 */}
                <div className="flex items-center gap-0.5 md:flex-col md:gap-1">
                  <button
                    onClick={() => {
                      setEditingItem(item)
                      setIsOpenEditModal(true)
                    }}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-blue-50 hover:text-blue-500"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => setDeleteTargetId(item.id)}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-rose-50 hover:text-rose-500"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* 메모 */}
            {item.memo && openMemoId === item.id && (
              <div className="animate-in slide-in-from-top-1 fade-in min-w-0 border-t border-blue-50/50 bg-blue-50/30 px-3 py-2 text-[11px] text-blue-600/80">
                <p className="min-w-0 leading-snug break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
                  <span className="mr-1.5 font-bold">●</span>
                  {item.memo}
                </p>
              </div>
            )}
          </div>
        ))}

      <button
        type="button"
        onClick={handleOpenAdd}
        aria-label="오늘 내역 추가"
        className="flex h-[80px] w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-600 md:h-full md:min-h-[80px] dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-900 dark:hover:text-slate-200"
      >
        <Plus size={20} strokeWidth={2.25} />
        <span className="text-xs font-bold">추가</span>
      </button>

      <AlertDialog
        open={!!deleteTargetId}
        onOpenChange={(open) => !open && setDeleteTargetId(null)}
      >
        <AlertDialogContent className="max-w-[90vw] rounded-3xl border-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">
              정말 삭제할까요?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm">
              삭제된 내역은 복구할 수 없어요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 flex-row gap-2">
            <AlertDialogCancel className="flex-1 rounded-xl border-none bg-slate-100 text-slate-600">
              취소
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleDelete()
              }}
              disabled={isDeleting}
              className="flex-1 rounded-xl bg-rose-500 text-white hover:bg-rose-600"
            >
              {isDeleting ? '삭제 중...' : '삭제'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {isOpenEditModal && (
        <AddTransactionModal
          open={isOpenEditModal}
          onOpenChange={setIsOpenEditModal}
          editingItem={editingItem}
        />
      )}

      {isOpenAddModal && (
        <AddTransactionModal
          open={isOpenAddModal}
          onOpenChange={setIsOpenAddModal}
        />
      )}
    </div>
  )
}
