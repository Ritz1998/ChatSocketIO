import Link from "next/link"
import { MessagesSquare, ShieldCheck, Users, Zap } from "lucide-react"

const HIGHLIGHTS = [
  {
    icon: Zap,
    title: "Realtime by default",
    description: "Messages land instantly over a persistent socket.",
  },
  {
    icon: Users,
    title: "Rooms for every topic",
    description: "Spin up a room, invite people, keep threads tidy.",
  },
  {
    icon: ShieldCheck,
    title: "Your account, your data",
    description: "Sessions stay private and expire when you sign out.",
  },
]

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh flex-1 bg-background">
      {/* Brand panel — hidden on small screens */}
      <aside className="relative hidden w-1/2 max-w-xl flex-col  overflow-hidden bg-zinc-950 p-10 text-zinc-50 lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -left-24 size-96 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 bottom-0 size-80 rounded-full bg-white/5 blur-3xl"
        />

        <Link href="/" className="relative flex items-center gap-2 font-medium">
          <span className="flex size-8 items-center justify-center rounded-lg bg-white/10">
            <MessagesSquare className="size-4" />
          </span>
          ChatSocketIO
        </Link>

        <div className="relative space-y-8">
          <h2 className="max-w-sm text-3xl leading-tight font-semibold tracking-tight">
            Conversations that keep up with you.
          </h2>

          <ul className="space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <Icon className="size-4" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-sm text-zinc-400">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <Link
            href="/"
            className="mb-8 flex items-center justify-center gap-2 font-medium lg:hidden"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <MessagesSquare className="size-4" />
            </span>
            ChatSocketIO
          </Link>

          {children}
        </div>
      </main>
    </div>
  )
}
