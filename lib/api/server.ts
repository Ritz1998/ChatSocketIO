import { cookies } from "next/headers"

/**
 * Server-side API client.
 *
 * A Server Component runs in Node, not the browser, so `credentials: "include"`
 * means nothing here — there is no cookie jar to include. The incoming
 * request's cookies have to be read and forwarded by hand, or the API sees an
 * anonymous caller and answers 401.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

export async function serverFetch<T>(path: string): Promise<T> {
  const cookieHeader = (await cookies()).toString()

  let response: Response

  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: cookieHeader ? { cookie: cookieHeader } : undefined,
      cache: "no-store",
    })
  } catch {
    throw new ApiError("Cannot reach the API server.", 0)
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new ApiError(
      (data as { error?: string } | null)?.error ?? "Request failed.",
      response.status
    )
  }

  return data as T
}
