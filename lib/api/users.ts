import type { AuthUser } from "@/lib/api/auth"
import { serverFetch } from "@/lib/api/server"

/** Everyone except the signed-in user. Server-side only. */
export async function fetchUsers(query?: string) {
  const search = query ? `?q=${encodeURIComponent(query)}` : ""
  const { users } = await serverFetch<{ users: AuthUser[] }>(
    `/api/users${search}`
  )

  return users
}

/** One user by id. Throws ApiError 404 when there is no such account. */
export async function fetchUser(id: string) {
  const { user } = await serverFetch<{ user: AuthUser }>(`/api/users/${id}`)
  return user
}

/** The signed-in user. Server-side only. */
export async function fetchMe() {
  const { user } = await serverFetch<{ user: AuthUser }>("/api/auth/me")
  return user
}
