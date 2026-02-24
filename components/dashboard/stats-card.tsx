import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface StatsCardProps {
  title: string
  value: string | number
  description?: string
  icon: LucideIcon
  trend?: {
    value: string
    isPositive: boolean
  }
  className?: string
}

export function StatsCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  className,
}: StatsCardProps) {
  return (
    <Card className={cn("rounded-3xl border border-slate-100 bg-white shadow-sm transition-all hover:shadow-xl", className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base font-medium text-[#4b5563]">
          {title}
        </CardTitle>
        <Icon className="h-5 w-5 text-[#4b5563]" />
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold text-[#09090b]">{value}</div>
        {description && (
          <p className="text-sm text-[#4b5563] mt-1">{description}</p>
        )}
        {trend && (
          <p
            className={cn(
              "text-sm mt-1",
              trend.isPositive ? "text-emerald-deep" : "text-coral"
            )}
          >
            {trend.value}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

