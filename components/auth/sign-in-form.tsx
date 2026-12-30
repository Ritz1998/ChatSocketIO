"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Lock, User } from "lucide-react"

import { AuthField } from "@/components/auth/auth-field"
import { FormAlert } from "@/components/auth/form-alert"
import { SubmitButton } from "@/components/auth/submit-button"
import { AuthError, signIn } from "@/lib/api/auth"
import {
  type FieldErrors,
  type SignInFields,
  validateIdentifier,
  validateSignIn,
} from "@/lib/validation/auth"

const INITIAL_VALUES: Record<SignInFields, string> = {
  identifier: "",
  password: "",
}

const FIELD_VALIDATORS: Record<SignInFields, (value: string) => string | undefined> =
  {
    identifier: validateIdentifier,
    password: (value) => (value ? undefined : "Password is required."),
  }

export function SignInForm() {
  const router = useRouter()
  const [values, setValues] = React.useState(INITIAL_VALUES)
  const [errors, setErrors] = React.useState<FieldErrors<SignInFields>>({})
  const [touched, setTouched] = React.useState<
    Partial<Record<SignInFields, boolean>>
  >({})
  const [status, setStatus] = React.useState<"idle" | "loading" | "success">(
    "idle"
  )
  const [formError, setFormError] = React.useState<string | null>(null)

  const loading = status === "loading"
  const succeeded = status === "success"

  const setField = (field: SignInFields) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target
    setValues((current) => ({ ...current, [field]: value }))
    if (touched[field]) {
      setErrors((current) => ({
        ...current,
        [field]: FIELD_VALIDATORS[field](value),
      }))
    }
  }

  const blurField = (field: SignInFields) => () => {
    setTouched((current) => ({ ...current, [field]: true }))
    setErrors((current) => ({
      ...current,
      [field]: FIELD_VALIDATORS[field](values[field]),
    }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const nextErrors = validateSignIn(values)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setTouched({ identifier: true, password: true })
      return
    }

    setStatus("loading")

    try {
      await signIn({
        identifier: values.identifier.trim(),
        password: values.password,
      })

      // The session lives in an httpOnly cookie the browser stored for us —
      // nothing to persist here. refresh() re-runs Server Components so the
      // new session is visible before we navigate.
      setStatus("success")
      router.refresh()
      setTimeout(() => router.replace("/chat"), 600)
    } catch (error) {
      setStatus("idle")

      if (error instanceof AuthError) {
        if (error.fieldErrors) setErrors(error.fieldErrors)
        setFormError(error.message)
        return
      }

      setFormError("Something went wrong. Please try again.")
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError ? (
        <FormAlert variant="error" title="Could not sign in" description={formError} />
      ) : null}

      {succeeded ? (
        <FormAlert
          variant="success"
          title="Signed in"
          description="Taking you to the chat…"
        />
      ) : null}

      <AuthField
        id="identifier"
        name="identifier"
        label="Email or username"
        placeholder="you@example.com"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        icon={<User />}
        value={values.identifier}
        onChange={setField("identifier")}
        onBlur={blurField("identifier")}
        error={touched.identifier ? errors.identifier : undefined}
        disabled={loading || succeeded}
        required
      />

      <div className="space-y-1.5">
        <AuthField
          id="password"
          name="password"
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          revealable
          icon={<Lock />}
          value={values.password}
          onChange={setField("password")}
          onBlur={blurField("password")}
          error={touched.password ? errors.password : undefined}
          disabled={loading || succeeded}
          required
        />
        <div className="flex justify-end">
          <Link
            href="/sign-in"
            className="text-[0.8rem] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      <SubmitButton loading={loading} loadingText="Signing in" disabled={succeeded}>
        Sign in
      </SubmitButton>

      <p className="text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link
          href="/sign-up"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </form>
  )
}
