import Link from "next/link"
import { Skeleton } from "@/components/ui/skeleton"
import type { AuthUser } from "@/lib/api/auth"

/** First letters of the name, e.g. "Ada Lovelace" -> "AL". */
function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

export function UserRow({ user }: { user: AuthUser }) {
  return (
    <Link
      href={`/chat/${user.id}`}
      className="flex h-16 items-center gap-3 rounded-lg px-3 transition-colors hover:bg-muted"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
        {initials(user.name)}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{user.name}</span>
        <span className="block truncate text-[0.8rem] text-muted-foreground">
          @{user.username}
        </span>
      </span>
    </Link>
  )
}

/**
 * Mirrors UserRow exactly: same h-16, same gap-3, same px-3, same circle and
 * text block sizes. Keeping both in one file is what stops them drifting.
 */
export function UserRowSkeleton() {
  return (
    <div className="flex h-16 items-center gap-3 px-3">
      <Skeleton className="size-10 shrink-0 rounded-full" />

      <div className="min-w-0 flex-1 space-y-1.5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  )
}
