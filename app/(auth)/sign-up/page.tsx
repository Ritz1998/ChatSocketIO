import type { Metadata } from "next"
import { SignUpForm } from "@/components/auth/sign-up-form"

export const metadata: Metadata = {
  title: "Create account · ChatSocketIO",
  description: "Create your ChatSocketIO account.",
}

export default function SignUpPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">
          Create your account
        </h1>
        <p className="text-sm text-muted-foreground">
          It takes less than a minute to start chatting.
        </p>
      </header>

      <SignUpForm />
    </div>
  )
}
