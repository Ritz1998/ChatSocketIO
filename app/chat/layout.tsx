import Link from "next/link";

export default function ChatLayout({ children }: LayoutProps<"/chat">) {
  return (
    <div className="flex min-h-svh">
      <aside className="w-64 shrink-0 border-r p-4">
        {/* room links here — one <Link> per room */}
      </aside>

      <main className="flex-1">{children}</main>
    </div>
  )
}