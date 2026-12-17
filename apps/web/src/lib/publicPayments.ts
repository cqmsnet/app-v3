import { request } from './api'

export interface PublicInvoice {
  invoiceNumber: string
  studentName: string
  periodMonth: string
  packageName: string | null
  amountSen: number
  paidSen: number
  outstandingSen: number
  status: string
  dueDate: string | null
  receiptNumber: string | null
  receiptToken: string | null
  receiptUrl: string | null
  payment: {
    status: string
    createdAt: string
  } | null
  canPay: boolean
}

export function getPublicInvoice(token: string) {
  return request<PublicInvoice>(
    `/public/invoices/${encodeURIComponent(token)}`,
  )
}

export function startBayarcashPayment(
  token: string,
  options?: { forceNew?: boolean },
) {
  return request<{ url: string; amountSen: number; existing: boolean }>(
    `/public/invoices/${encodeURIComponent(token)}/bayarcash`,
    {
      method: 'POST',
      body: JSON.stringify({ forceNew: options?.forceNew === true }),
    },
  )
}

export interface PublicReceipt {
  receiptNumber: string
  studentName: string
  studentPhone: string
  periodMonth: string
  packageName: string | null
  packageCode: string
  amountSen: number
  paidAt: string | null
  issuedAt: string
  status: string
  method: string
  invoiceNumber: string
  outstandingSen: number
  voidedAt: string | null
}

export function getPublicReceipt(token: string) {
  return request<PublicReceipt>(
    `/public/receipts/${encodeURIComponent(token)}`,
  )
}
