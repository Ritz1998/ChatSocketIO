"use client"

import * as React from "react"
import { Eye, EyeOff } from "lucide-react"
import { cn } from "cn"

import { Label } from "@/components/ui/label"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"

type AuthFieldProps = Omit<React.ComponentProps<"input">, "id"> & {
  id: string
  label: string
  error?: string
  hint?: React.ReactNode
  icon?: React.ReactNode
  /** Renders a show/hide toggle and swaps the input type. */
  revealable?: boolean
}

export function AuthField({
  id,
  label,
  error,
  hint,
  icon,
  revealable = false,
  type = "text",
  className,
  ...props
}: AuthFieldProps) {
  const [revealed, setRevealed] = React.useState(false)
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const resolvedType = revealable ? (revealed ? "text" : "password") : type

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>

      <InputGroup className="h-10">
        {icon ? (
          <InputGroupAddon className="text-muted-foreground">
            {icon}
          </InputGroupAddon>
        ) : null}

        <InputGroupInput
          id={id}
          type={resolvedType}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={cn("h-10 text-sm", className)}
          {...props}
        />

        {revealable ? (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label={revealed ? "Hide password" : "Show password"}
              aria-pressed={revealed}
              onClick={() => setRevealed((value) => !value)}
              disabled={props.disabled}
            >
              {revealed ? <EyeOff /> : <Eye />}
            </InputGroupButton>
          </InputGroupAddon>
        ) : null}
      </InputGroup>

      {error ? (
        <p id={errorId} role="alert" className="text-[0.8rem] text-destructive">
          {error}
        </p>
      ) : hint ? (
        <div id={hintId} className="text-[0.8rem] text-muted-foreground">
          {hint}
        </div>
      ) : null}
    </div>
  )
}
