import * as React from "react"
import { cn } from "@/lib/utils"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[80px] w-full rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-sm text-slate-900 shadow-sm backdrop-blur-md transition-all duration-300 ease-out placeholder:text-slate-400 hover:bg-white/70 hover:border-slate-300/70 focus:outline-none focus:ring-2 focus:ring-[var(--brand-color)] focus:border-[var(--brand-color)] focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }

