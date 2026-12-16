const A4_WIDTH_MM = 210
const A4_HEIGHT_MM = 297
const PAGE_MARGIN_MM = 12

interface PdfOptions {
  /**
   * Scale the whole element onto a single A4 page instead of slicing it
   * across multiple pages. Used for documents such as receipts that must
   * stay on one page.
   */
  singlePage?: boolean
}

/**
 * Render an element to an A4 portrait PDF with consistent margins.
 * The canvas is sliced into page-sized chunks so no content is lost between
 * pages and every page keeps the bottom margin. When `singlePage` is set the
 * element is fitted onto one A4 page instead.
 */
export async function downloadElementAsPdf(
  element: HTMLElement,
  filename: string,
  options: PdfOptions = {},
) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ])

  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
  })

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [A4_WIDTH_MM, A4_HEIGHT_MM],
    compress: true,
  })

  const contentWidth = A4_WIDTH_MM - PAGE_MARGIN_MM * 2
  const contentHeight = A4_HEIGHT_MM - PAGE_MARGIN_MM * 2

  if (options.singlePage) {
    const scale = Math.min(
      contentWidth / canvas.width,
      contentHeight / canvas.height,
    )
    const imageWidth = canvas.width * scale
    const imageHeight = canvas.height * scale
    pdf.addImage(
      canvas.toDataURL('image/png'),
      'PNG',
      PAGE_MARGIN_MM + (contentWidth - imageWidth) / 2,
      PAGE_MARGIN_MM + (contentHeight - imageHeight) / 2,
      imageWidth,
      imageHeight,
    )
    pdf.save(filename)
    return
  }

  const pixelsPerPage = Math.max(
    1,
    Math.floor((contentHeight * canvas.width) / contentWidth),
  )

  let offset = 0
  let page = 0

  while (offset < canvas.height) {
    const sliceHeight = Math.min(pixelsPerPage, canvas.height - offset)
    const slice = document.createElement('canvas')
    slice.width = canvas.width
    slice.height = sliceHeight

    const context = slice.getContext('2d')
    if (!context) throw new Error('Canvas is not supported.')

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, slice.width, slice.height)
    context.drawImage(
      canvas,
      0,
      offset,
      canvas.width,
      sliceHeight,
      0,
      0,
      canvas.width,
      sliceHeight,
    )

    if (page > 0) pdf.addPage()
    const renderedHeight = (sliceHeight * contentWidth) / canvas.width
    pdf.addImage(
      slice.toDataURL('image/png'),
      'PNG',
      PAGE_MARGIN_MM,
      PAGE_MARGIN_MM,
      contentWidth,
      renderedHeight,
    )

    offset += sliceHeight
    page += 1
  }

  pdf.save(filename)
}
