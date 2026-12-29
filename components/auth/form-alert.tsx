import { CircleAlert, CircleCheck } from "lucide-react"
import { cn } from "cn"

type FormAlertProps = {
  variant: "error" | "success"
  title: string
  description?: string
  className?: string
}

export function FormAlert({
  variant,
  title,
  description,
  className,
}: FormAlertProps) {
  const Icon = variant === "error" ? CircleAlert : CircleCheck

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      aria-live="polite"
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm animate-in fade-in slide-in-from-top-1",
        variant === "error"
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400",
        className
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="space-y-0.5">
        <p className="font-medium">{title}</p>
        {description ? (
          <p className="text-[0.8rem] opacity-90">{description}</p>
        ) : null}
      </div>
    </div>
  )
}
