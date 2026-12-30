import { Skeleton } from "@/components/ui/skeleton"

/** Mirrors RoomPage: h-16 header, size-9 circle, two text lines. */
export default function RoomLoading() {
  return (
    <div
      role="status"
      aria-label="Loading conversation"
      className="flex min-h-svh flex-col"
    >
      <header className="flex h-16 items-center gap-3 border-b px-4">
        <Skeleton className="size-9 shrink-0 rounded-full" />
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      </header>

      <div className="flex-1 space-y-3 p-4">
        <Skeleton className="h-10 w-3/5 rounded-2xl" />
        <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
        <Skeleton className="h-10 w-1/2 rounded-2xl" />
        <Skeleton className="ml-auto h-10 w-3/5 rounded-2xl" />
      </div>
    </div>
  )
}
