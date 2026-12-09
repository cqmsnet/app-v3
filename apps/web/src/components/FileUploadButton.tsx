import { useId } from 'react'
import { Upload } from 'lucide-react'

interface FileUploadButtonProps {
  id?: string
  accept?: string
  fileName?: string | null
  buttonLabel?: string
  helper?: string
  onChange: (file: File | null) => void
}

export function FileUploadButton({
  id,
  accept,
  fileName,
  buttonLabel = 'Upload File',
  helper,
  onChange,
}: FileUploadButtonProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div className="file-upload">
      <input
        className="file-upload-input"
        id={inputId}
        type="file"
        accept={accept}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
      />
      <label className="btn btn-secondary file-upload-button" htmlFor={inputId}>
        <Upload className="icon" aria-hidden="true" />
        {buttonLabel}
      </label>
      <span className="file-upload-name" title={fileName ?? undefined}>
        {fileName ?? 'No file chosen'}
      </span>
      {helper ? <p className="helper">{helper}</p> : null}
    </div>
  )
}
