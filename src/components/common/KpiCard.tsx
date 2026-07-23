import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { InfoTooltip } from '@/components/ui/info-tooltip';

interface KpiCardProps {
  label: string;
  value: string | number;
  sub: string;
  variant?: 'default' | 'accent' | 'success';
  tooltipText?: string;
}

export function KpiCard({ label, value, sub, variant = 'default', tooltipText }: KpiCardProps) {
  const isAccent = variant === 'accent';
  const isSuccess = variant === 'success';

  return (
      <Card className={cn(
        "overflow-hidden transition-all hover:translate-y-[-1px] hover:shadow-md bg-card transition-colors",
        isAccent && "bg-primary border-primary text-primary-foreground",
        isSuccess && "bg-emerald-100 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-900",
        !isAccent && !isSuccess && "border-border"
      )}>
        <CardContent className="p-5">
          <div className={cn(
            "text-[11px] font-bold uppercase tracking-[0.8px] mb-2 flex items-center gap-1",
            isAccent ? "text-primary-foreground/70" : "text-muted-foreground"
          )}>
            {label}
            {tooltipText && <InfoTooltip content={tooltipText} />}
          </div>
          <div className={cn(
            "text-3xl font-extrabold tabular-nums leading-none mb-1.5",
            isAccent && "text-primary-foreground",
            isSuccess && "text-emerald-900 dark:text-emerald-400",
            !isAccent && !isSuccess && "text-foreground"
          )}>
            {value}
          </div>
          <div className={cn(
            "text-xs",
            isAccent ? "text-primary-foreground/70" : "text-muted-foreground"
          )}>
            {sub}
          </div>
        </CardContent>
      </Card>
  );
}