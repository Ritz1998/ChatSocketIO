"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { LogOut } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { signOut } from "@/lib/api/auth"
import { disconnectSocket } from "@/lib/socket"

export function SignOutButton({
  className,
}: {
  className?: string
}) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)

  async function handleSignOut() {
    setPending(true)

    try {
      await signOut()
    } catch {
      // The endpoint is idempotent and the cookie may already be gone.
      // Either way the user asked to leave, so leave.
    } finally {
      // Clear before navigating: React may keep this component mounted across
      // the transition, and a stuck spinner would greet the next sign-in.
      setPending(false)
    }

    // The socket authenticated with the old cookie and outlives navigation,
    // so it must be dropped explicitly or the next user inherits it.
    disconnectSocket()

    // refresh() drops the cached Server Component output rendered while the
    // session existed; replace() keeps /chat out of the back button.
    router.refresh()
    router.replace("/sign-in")
  }

  return (
    <Button
      variant="ghost"
      onClick={handleSignOut}
      disabled={pending}
      aria-busy={pending || undefined}
      className={className}
    >
      {pending ? <Spinner /> : <LogOut />}
      Sign out
    </Button>
  )
}
