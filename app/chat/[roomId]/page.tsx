import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { Conversation } from "@/components/chat/conversation"
import { ApiError } from "@/lib/api/server"
import { fetchMe, fetchUser } from "@/lib/api/users"

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>
}) {
  const { roomId } = await params

  let user
  let me

  try {
    // Both requests go out together rather than one after the other.
    ;[user, me] = await Promise.all([fetchUser(roomId), fetchMe()])
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/sign-in")
      // 404 (no such account) and 400 (malformed id) are both "no such page".
      if (error.status === 404 || error.status === 400) notFound()
    }
    throw error
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-16 items-center gap-3 border-b px-4">
        <Link
          href="/chat"
          aria-label="Back to chats"
          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
        >
          <ArrowLeft className="size-4" />
        </Link>

        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
          {user.name.slice(0, 1).toUpperCase()}
        </span>

        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{user.name}</span>
          <span className="block truncate text-[0.8rem] text-muted-foreground">
            @{user.username}
          </span>
        </span>
      </header>

      <Conversation me={me} peer={user} />
    </div>
  )
}
