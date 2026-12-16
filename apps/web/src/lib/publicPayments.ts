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

export function startBayarcashPayment(token: string) {
  return request<{ url: string; amountSen: number; existing: boolean }>(
    `/public/invoices/${encodeURIComponent(token)}/bayarcash`,
    {
      method: 'POST',
      body: JSON.stringify({}),
    },
  )
}
