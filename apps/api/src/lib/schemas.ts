import { z } from 'zod'

const UUID_PATTERN =
  /^(?:[a-z]{3}-)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Accepts legacy UUIDs and prefixed model UUIDs such as `inv-...`. */
export const uuidSchema = z
  .string()
  .regex(UUID_PATTERN, 'ID tidak sah.')
