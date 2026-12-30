import { Skeleton } from "@/components/ui/skeleton"
import { UserRowSkeleton } from "@/components/chat/user-row"

export default function ChatListLoading() {
  return (
    <div
      role="status"
      aria-label="Loading chats"
      className="mx-auto w-full max-w-2xl p-6"
    >
      {/* Same mb-4 + two lines as the real header */}
      <header className="mb-4 space-y-1">
        <Skeleton className="h-8 w-28" />
        <Skeleton className="h-4 w-56" />
      </header>

      <div className="divide-y">
        {Array.from({ length: 6 }).map((_, index) => (
          <UserRowSkeleton key={index} />
        ))}
      </div>
    </div>
  )
}
