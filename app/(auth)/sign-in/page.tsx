import type { Metadata } from "next"
import { SignInForm } from "@/components/auth/sign-in-form"

export const metadata: Metadata = {
  title: "Sign in · ChatSocketIO",
  description: "Sign in to your ChatSocketIO account.",
}

export default function SignInPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
        <p className="text-sm text-muted-foreground">
          Sign in to pick up where your conversations left off.
        </p>
      </header>

      <SignInForm />
    </div>
  )
}
