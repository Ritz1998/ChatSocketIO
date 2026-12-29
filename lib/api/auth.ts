/**
 * Auth API client.
 *
 * The real endpoints are not built yet. Until they are, set
 * NEXT_PUBLIC_AUTH_MOCK=true (default) to exercise the loading / success /
 * error states in the UI without a running backend.
 *
 * When the backend is ready: set NEXT_PUBLIC_AUTH_MOCK=false and point
 * NEXT_PUBLIC_API_URL at it. The request/response shapes below are what the
 * forms expect — keep them, or change both sides together.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"
const USE_MOCK = process.env.NEXT_PUBLIC_AUTH_MOCK !== "false"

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

async function request<T>(path: string, body: unknown): Promise<T> {
  let response: Response

  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "include",
    })
  } catch {
    throw new AuthError(
      "Cannot reach the server. Check your connection and try again."
    )
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new AuthError(
      (data as { error?: string } | null)?.error ?? "Something went wrong.",
      {
        status: response.status,
        fieldErrors: (data as { fieldErrors?: Record<string, string> } | null)
          ?.fieldErrors,
      }
    )
  }

  return data as T
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function mockSignUp(payload: SignUpPayload): Promise<AuthResponse> {
  await delay(900)

  // Demo failure so the error state is reachable before the API exists.
  if (payload.username.toLowerCase() === "taken") {
    throw new AuthError("That username is already in use.", {
      status: 409,
      fieldErrors: { username: "That username is already in use." },
    })
  }

  return {
    token: "mock-token",
    user: {
      id: "mock-user",
      name: payload.name,
      username: payload.username,
      email: payload.email,
    },
  }
}

async function mockSignIn(payload: SignInPayload): Promise<AuthResponse> {
  await delay(900)

  if (payload.password !== "password123") {
    throw new AuthError("Incorrect email/username or password.", {
      status: 401,
    })
  }

  return {
    token: "mock-token",
    user: {
      id: "mock-user",
      name: "Mock User",
      username: payload.identifier,
      email: `${payload.identifier}@example.com`,
    },
  }
}

export function signUp(payload: SignUpPayload): Promise<AuthResponse> {
  if (USE_MOCK) return mockSignUp(payload)
  return request<AuthResponse>("/api/auth/signup", payload)
}

export function signIn(payload: SignInPayload): Promise<AuthResponse> {
  if (USE_MOCK) return mockSignIn(payload)
  return request<AuthResponse>("/api/auth/signin", payload)
}
