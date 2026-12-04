import { ApiError } from './api'

interface UploadEnvelope {
  data: {
    fileUuid: string
    mimeType: string
    sizeBytes: number
    purpose: string
  }
  error?: {
    code: string
    message: string
  }
}

export async function uploadFile(file: File, purpose: string) {
  const form = new FormData()
  form.append('file', file)
  form.append('purpose', purpose)

  let response: Response
  try {
    response = await fetch('/api/v1/files', {
      method: 'POST',
      credentials: 'include',
      body: form,
    })
  } catch {
    throw new ApiError(0, 'API_UNREACHABLE', 'Fail tidak dapat dimuat naik.')
  }

  const payload = (await response.json().catch(() => null)) as
    | UploadEnvelope
    | null

  if (!response.ok || !payload || !('data' in payload)) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? 'UPLOAD_FAILED',
      payload?.error?.message ?? 'Fail tidak dapat dimuat naik.',
    )
  }

  return payload.data
}

export function fileUrl(uuid: string) {
  return `/api/v1/files/${uuid}`
}
