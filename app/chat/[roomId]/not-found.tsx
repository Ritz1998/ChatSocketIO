import Link from "next/link"
import { UserX } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function RoomNotFound() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-3 p-6 text-center">
      <UserX className="size-6 text-muted-foreground" />
      <p className="text-sm font-medium">This conversation doesn&apos;t exist</p>
      <p className="max-w-xs text-sm text-muted-foreground">
        The account may have been deleted, or the link is wrong.
      </p>
      <Button render={<Link href="/chat" />} variant="outline" className="mt-1">
        Back to chats
      </Button>
    </div>
  )
}
