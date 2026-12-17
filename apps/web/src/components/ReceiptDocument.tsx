import type { Ref } from 'react'

export const receiptCompany = {
  name: 'Celik Quran Sdn Bhd',
  registration: '(202201032381 | 1478078-K)',
  addressLines: [
    'Tingkat 2, Kompleks Serai Al-Sobah, Jalan 3/4,',
    'Seksyen 3, 43650 Bandar Baru Bangi, Selangor',
  ],
  bankName: 'CIMB Bank',
  bankAccount: '8605353617',
  bankAccountName: 'Celik Quran Sdn Bhd',
}

export function amountText(sen: number) {
  return (sen / 100).toFixed(2)
}

export function formatReceiptDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = String(date.getFullYear()).slice(-2)
  return `${day}/${month}/${year}`
}

export function invoiceNumberFor(uuid: string) {
  return `INV-${uuid.replaceAll('-', '').slice(-8).toUpperCase()}`
}

export function receiptReferenceFor(packageLabel: string) {
  const mode = (packageLabel.split(' ')[0] ?? '').toUpperCase()
  return `YURAN ${mode}`
}

export function receiptDescriptionFor(
  packageLabel: string,
  periodMonth: string,
  studentName: string,
  amountSen: number,
) {
  const mode = (packageLabel.split(' ')[0] ?? '').toUpperCase()
  const periodLabel = new Date(`${periodMonth}-01T00:00:00`)
    .toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
    .toUpperCase()
  return `SALE ${mode} ${periodLabel} ${studentName} x 1 Unit x ${amountText(amountSen)}`
}

export function packageLabelFrom(packageName: string | null, packageCode: string) {
  return packageName ?? packageCode
}

export function normalizeWaPhone(phone: string) {
  const digits = phone.replace(/\D/g, '')
  if (!digits) return ''
  return digits.startsWith('0') ? `6${digits}` : digits
}

export interface ReceiptDocumentData {
  receiptNumber: string | null
  date: string
  status: string
  studentName: string
  studentPhone: string
  reference: string
  method: string
  periodMonth: string
  invoiceNumber: string
  description: string
  amountSen: number
  outstandingSen: number
}

export interface ReceiptDocumentLine {
  date: string
  invoiceNumber: string
  description: string
  amountSen: number
}

interface ReceiptDocumentProps {
  data: ReceiptDocumentData
  lines?: ReceiptDocumentLine[]
  innerRef?: Ref<HTMLDivElement>
}

export function ReceiptDocument({ data, lines, innerRef }: ReceiptDocumentProps) {
  const paymentLines: ReceiptDocumentLine[] = lines ?? [
    {
      date: `${data.periodMonth}-01`,
      invoiceNumber: data.invoiceNumber,
      description: data.description,
      amountSen: data.amountSen,
    },
  ]
  const totalSen = paymentLines.reduce((sum, line) => sum + line.amountSen, 0)
  const multiLine = paymentLines.length > 1

  return (
    <div
      className={`receipt-doc${multiLine ? ' receipt-doc-multi' : ''}`}
      ref={innerRef}
    >
      <header className="receipt-doc-head">
        <div className="receipt-doc-brand">
          <div className="receipt-doc-logo">
            <img src="/cqms-icon.png" alt="CQMS" />
            <span>Celik Al-Quran</span>
          </div>
          <div className="receipt-doc-company">
            <strong>
              {receiptCompany.name}{' '}
              <span>{receiptCompany.registration}</span>
            </strong>
            {receiptCompany.addressLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
        <div className="receipt-doc-title">
          <strong>RECEIPT</strong>
          <dl>
            <div>
              <dt>RCP#</dt>
              <dd>{data.receiptNumber ?? '—'}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{formatReceiptDate(data.date)}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{data.status}</dd>
            </div>
          </dl>
        </div>
      </header>

      <div className="receipt-doc-rule" />

      <div className="receipt-doc-parties">
        <div>
          <span>Customer:</span>
          <strong>{data.studentName}</strong>
          <p>{data.studentPhone}</p>
        </div>
        <div>
          <span>Reference:</span>
          <strong>{data.reference}</strong>
          <p>
            {data.method.replaceAll('_', ' ')} · {data.periodMonth}
          </p>
        </div>
      </div>

      <table className="receipt-doc-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>INV#</th>
            <th>Description</th>
            <th className="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          {paymentLines.map((line, index) => (
            <tr key={`${line.invoiceNumber}-${line.date}-${index}`}>
              <td data-label="Date">{line.date}</td>
              <td data-label="Invoice">{line.invoiceNumber}</td>
              <td data-label="Description">{line.description}</td>
              <td className="num" data-label="Amount">
                {amountText(line.amountSen)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td className="num" colSpan={3}>
              Total
            </td>
            <td className="num">MYR {amountText(totalSen)}</td>
          </tr>
        </tfoot>
      </table>

      {data.outstandingSen > 0 ? (
        <p className="receipt-doc-note">
          Outstanding balance: RM{' '}
          {(data.outstandingSen / 100).toLocaleString('en-MY', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </p>
      ) : null}

      <div className="receipt-doc-issued">
        <span>Issued by</span>
        <strong>Celik Quran Sdn Bhd</strong>
      </div>

      <div className="receipt-doc-foot">
        <div>
          <span>Bank transfer</span>
          <strong>
            {receiptCompany.bankName} · {receiptCompany.bankAccount}
          </strong>
          <p>{receiptCompany.bankAccountName}</p>
        </div>
        <span>Thank you. This receipt is computer generated.</span>
      </div>
    </div>
  )
}
