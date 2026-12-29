import { Skeleton } from "@/components/ui/skeleton"

export default function RoomLoading() {
  return (
    <div
      role="status"
      aria-label="Loading room"
      className="mx-auto w-full max-w-2xl space-y-4 p-8"
    >
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-8 w-48" />

      <div className="space-y-3 pt-2">
        <Skeleton className="h-10 w-3/5" />
        <Skeleton className="ml-auto h-10 w-2/5" />
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="ml-auto h-10 w-3/5" />
      </div>
    </div>
  )
}
