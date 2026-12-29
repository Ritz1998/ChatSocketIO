import Link from "next/link"

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>
}) {
  const { roomId } = await params

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-8">
      <Link href="/chat" className="text-sm text-muted-foreground hover:underline">
        ← Back to chats
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight">#{roomId}</h1>

      <p className="text-sm text-muted-foreground">
        Messages for this room will render here.
      </p>
    </div>
  )
}
