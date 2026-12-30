"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AtSign, Lock, Mail, User } from "lucide-react"

import { AuthField } from "@/components/auth/auth-field"
import { FormAlert } from "@/components/auth/form-alert"
import { PasswordStrength } from "@/components/auth/password-strength"
import { SubmitButton } from "@/components/auth/submit-button"
import { AuthError, signUp } from "@/lib/api/auth"
import {
  type FieldErrors,
  type SignUpFields,
  validateEmail,
  validateName,
  validatePassword,
  validateSignUp,
  validateUsername,
} from "@/lib/validation/auth"

const INITIAL_VALUES: Record<SignUpFields, string> = {
  name: "",
  username: "",
  email: "",
  password: "",
}

const FIELD_VALIDATORS: Record<SignUpFields, (value: string) => string | undefined> =
  {
    name: validateName,
    username: validateUsername,
    email: validateEmail,
    password: validatePassword,
  }

export function SignUpForm() {
  const router = useRouter()
  const [values, setValues] = React.useState(INITIAL_VALUES)
  const [errors, setErrors] = React.useState<FieldErrors<SignUpFields>>({})
  const [touched, setTouched] = React.useState<
    Partial<Record<SignUpFields, boolean>>
  >({})
  const [status, setStatus] = React.useState<"idle" | "loading" | "success">(
    "idle"
  )
  const [formError, setFormError] = React.useState<string | null>(null)

  const loading = status === "loading"
  const succeeded = status === "success"

  const setField = (field: SignUpFields) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target
    setValues((current) => ({ ...current, [field]: value }))
    if (touched[field]) {
      setErrors((current) => ({
        ...current,
        [field]: FIELD_VALIDATORS[field](value),
      }))
    }
  }

  const blurField = (field: SignUpFields) => () => {
    setTouched((current) => ({ ...current, [field]: true }))
    setErrors((current) => ({
      ...current,
      [field]: FIELD_VALIDATORS[field](values[field]),
    }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const nextErrors = validateSignUp(values)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setTouched({ name: true, username: true, email: true, password: true })
      return
    }

    setStatus("loading")

    try {
      await signUp({
        name: values.name.trim(),
        username: values.username.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
      })

      // Signup signs the user in: the server already set the session cookie.
      setStatus("success")
      router.refresh()
      setTimeout(() => router.replace("/chat"), 900)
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
        <FormAlert variant="error" title="Could not create account" description={formError} />
      ) : null}

      {succeeded ? (
        <FormAlert
          variant="success"
          title="Account created"
          description="Taking you to the chat…"
        />
      ) : null}

      <AuthField
        id="name"
        name="name"
        label="Name"
        placeholder="Ada Lovelace"
        autoComplete="name"
        icon={<User />}
        value={values.name}
        onChange={setField("name")}
        onBlur={blurField("name")}
        error={touched.name ? errors.name : undefined}
        disabled={loading || succeeded}
        required
      />

      <AuthField
        id="username"
        name="username"
        label="Username"
        placeholder="ada_l"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        icon={<AtSign />}
        value={values.username}
        onChange={setField("username")}
        onBlur={blurField("username")}
        error={touched.username ? errors.username : undefined}
        hint="Letters, numbers and underscores. This is how others see you in chat."
        disabled={loading || succeeded}
        required
      />

      <AuthField
        id="email"
        name="email"
        type="email"
        label="Email"
        placeholder="you@example.com"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        icon={<Mail />}
        value={values.email}
        onChange={setField("email")}
        onBlur={blurField("email")}
        error={touched.email ? errors.email : undefined}
        disabled={loading || succeeded}
        required
      />

      <div className="space-y-2">
        <AuthField
          id="password"
          name="password"
          label="Password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          revealable
          icon={<Lock />}
          value={values.password}
          onChange={setField("password")}
          onBlur={blurField("password")}
          error={touched.password ? errors.password : undefined}
          disabled={loading || succeeded}
          required
        />
        {values.password ? <PasswordStrength value={values.password} /> : null}
      </div>

      <SubmitButton loading={loading} loadingText="Creating account" disabled={succeeded}>
        Create account
      </SubmitButton>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/sign-in"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  )
}
