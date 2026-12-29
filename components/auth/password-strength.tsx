import { cn } from "cn"
import { passwordStrength } from "@/lib/validation/auth"

const BAR_COLORS = [
  "bg-border",
  "bg-destructive",
  "bg-amber-500",
  "bg-lime-500",
  "bg-emerald-500",
] as const

export function PasswordStrength({ value }: { value: string }) {
  const { score, label } = passwordStrength(value)

  return (
    <div className="space-y-1.5" aria-live="polite">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              step <= score ? BAR_COLORS[score] : "bg-border"
            )}
          />
        ))}
      </div>
      <p className="text-[0.8rem] text-muted-foreground">
        Password strength: <span className="font-medium">{label}</span>
      </p>
    </div>
  )
}
