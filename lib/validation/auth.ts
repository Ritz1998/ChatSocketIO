/** Client-side validation. The server must validate again — this is UX only. */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const USERNAME_PATTERN = /^[a-z0-9_]+$/i

export type FieldErrors<T extends string> = Partial<Record<T, string>>

export type SignUpFields = "name" | "username" | "email" | "password"
export type SignInFields = "identifier" | "password"

export function validateName(value: string): string | undefined {
  const name = value.trim()
  if (!name) return "Name is required."
  if (name.length < 2) return "Name must be at least 2 characters."
  if (name.length > 50) return "Name must be 50 characters or fewer."
}

export function validateUsername(value: string): string | undefined {
  const username = value.trim()
  if (!username) return "Username is required."
  if (username.length < 3) return "Username must be at least 3 characters."
  if (username.length > 20) return "Username must be 20 characters or fewer."
  if (!USERNAME_PATTERN.test(username))
    return "Use letters, numbers and underscores only."
}

export function validateEmail(value: string): string | undefined {
  const email = value.trim()
  if (!email) return "Email is required."
  if (!EMAIL_PATTERN.test(email)) return "Enter a valid email address."
}

export function validatePassword(value: string): string | undefined {
  if (!value) return "Password is required."
  if (value.length < 8) return "Password must be at least 8 characters."
  // bcrypt ignores bytes past 72 — the server enforces the same cap.
  if (value.length > 72) return "Password must be 72 characters or fewer."
  if (!/[a-zA-Z]/.test(value) || !/[0-9]/.test(value))
    return "Password must include a letter and a number."
}

export function validateIdentifier(value: string): string | undefined {
  const identifier = value.trim()
  if (!identifier) return "Email or username is required."
  if (identifier.length < 3) return "Enter your email or username."
}

export function validateSignUp(values: Record<SignUpFields, string>) {
  const errors: FieldErrors<SignUpFields> = {}

  const name = validateName(values.name)
  const username = validateUsername(values.username)
  const email = validateEmail(values.email)
  const password = validatePassword(values.password)

  if (name) errors.name = name
  if (username) errors.username = username
  if (email) errors.email = email
  if (password) errors.password = password

  return errors
}

export function validateSignIn(values: Record<SignInFields, string>) {
  const errors: FieldErrors<SignInFields> = {}

  const identifier = validateIdentifier(values.identifier)
  const password = values.password ? undefined : "Password is required."

  if (identifier) errors.identifier = identifier
  if (password) errors.password = password

  return errors
}

/** 0-4 strength score plus a label, for the sign-up meter. */
export function passwordStrength(value: string) {
  let score = 0
  if (value.length >= 8) score++
  if (value.length >= 12) score++
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++
  if (/[0-9]/.test(value) && /[^a-zA-Z0-9]/.test(value)) score++

  const labels = ["Too short", "Weak", "Fair", "Good", "Strong"] as const
  return { score, label: labels[score] }
}
