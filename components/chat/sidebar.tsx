import { Skeleton } from "@/components/ui/skeleton"
import { UserRow, UserRowSkeleton } from "@/components/chat/user-row"
import { fetchMe, fetchUsers } from "@/lib/api/users"
import { ApiError } from "@/lib/api/server"

/** Current user, shown at the top of the sidebar. */
export async function SidebarMe() {
  let me

  try {
    me = await fetchMe()
  } catch (error) {
    // The layout must not blow up for a signed-out visitor — the page below
    // it already redirects. Render nothing instead.
    if (error instanceof ApiError) return null
    throw error
  }

  return (
    <div className="flex items-center gap-2 px-1">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
        {me.name.slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{me.name}</span>
        <span className="block truncate text-[0.8rem] text-muted-foreground">
          @{me.username}
        </span>
      </span>
    </div>
  )
}

/** Same geometry as SidebarMe: size-8 circle, two text lines. */
export function SidebarMeSkeleton() {
  return (
    <div className="flex items-center gap-2 px-1">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="space-y-1.5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-16" />
      </div>
    </div>
  )
}

export async function SidebarUserList() {
  let users

  try {
    users = await fetchUsers()
  } catch (error) {
    if (error instanceof ApiError) return null
    throw error
  }

  if (users.length === 0) {
    return (
      <p className="px-3 py-4 text-[0.8rem] text-muted-foreground">
        No other people yet.
      </p>
    )
  }

  return (
    <ul>
      {users.map((user) => (
        <li key={user.id}>
          <UserRow user={user} />
        </li>
      ))}
    </ul>
  )
}

export function SidebarUserListSkeleton() {
  return (
    <div aria-hidden>
      {Array.from({ length: 5 }).map((_, index) => (
        <UserRowSkeleton key={index} />
      ))}
    </div>
  )
}
