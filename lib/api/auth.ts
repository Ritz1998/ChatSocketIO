/**
 * Auth API client for the Express backend in ./backend.
 *
 * Every call sends `credentials: "include"` so the browser attaches and stores
 * the httpOnly session cookie. The token is also returned in the body — keep it
 * for the Socket.IO handshake, not for authenticating page requests.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"

export type SignUpPayload = {
  name: string
  username: string
  email: string
  password: string
}

export type SignInPayload = {
  identifier: string // email or username
  password: string
}

export type AuthUser = {
  id: string
  name: string
  username: string
  email: string
}

export type AuthResponse = {
  user: AuthUser
  token: string
}

/** Thrown for non-2xx responses. `fieldErrors` maps a form field to a message. */
export class AuthError extends Error {
  status: number
  fieldErrors?: Record<string, string>

  constructor(
    message: string,
    options: { status?: number; fieldErrors?: Record<string, string> } = {}
  ) {
    super(message)
    this.name = "AuthError"
    this.status = options.status ?? 0
    this.fieldErrors = options.fieldErrors
  }
}

type RequestOptions = {
  method?: "GET" | "POST"
  body?: unknown
}

export async function request<T>(
  path: string,
  { method = "GET", body }: RequestOptions = {}
): Promise<T> {
  let response: Response

  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: "include",
    })
  } catch {
    throw new AuthError(
      "Cannot reach the server. Check your connection and try again."
    )
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const payload = data as {
      error?: string
      fieldErrors?: Record<string, string>
    } | null

    throw new AuthError(payload?.error ?? "Something went wrong.", {
      status: response.status,
      fieldErrors: payload?.fieldErrors,
    })
  }

  return data as T
}

export function signUp(payload: SignUpPayload) {
  return request<AuthResponse>("/api/auth/signup", {
    method: "POST",
    body: payload,
  })
}

export function signIn(payload: SignInPayload) {
  return request<AuthResponse>("/api/auth/signin", {
    method: "POST",
    body: payload,
  })
}

export function signOut() {
  return request<{ message: string }>("/api/auth/signout", { method: "POST" })
}

/** The signed-in user, or an AuthError with status 401 when there is none. */
export function getMe() {
  return request<{ user: AuthUser }>("/api/auth/me")
}
