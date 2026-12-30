import { redirect } from "next/navigation"
import { MessagesSquare } from "lucide-react"

import { UserRow } from "@/components/chat/user-row"
import { fetchUsers } from "@/lib/api/users"
import { ApiError } from "@/lib/api/server"

export const metadata = {
  title: "Chats · ChatSocketIO",
}

export default async function ChatListPage() {
  let users

  try {
    users = await fetchUsers()
  } catch (error) {
    // A forged or expired cookie gets past the /-redirect but not the API.
    if (error instanceof ApiError && error.status === 401) redirect("/sign-in")
    throw error
  }

  return (
    <div className="mx-auto w-full max-w-2xl p-6">
      <header className="mb-4 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Chats</h1>
        <p className="text-sm text-muted-foreground">
          Pick someone to start a conversation.
        </p>
      </header>

      {users.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-10 text-center">
          <MessagesSquare className="size-6 text-muted-foreground" />
          <p className="text-sm font-medium">No one else is here yet</p>
          <p className="text-sm text-muted-foreground">
            Sign up a second account to try a conversation.
          </p>
        </div>
      ) : (
        <ul className="divide-y">
          {users.map((user) => (
            <li key={user.id}>
              <UserRow user={user} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
