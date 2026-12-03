import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function ComingSoon({ phase, children }: { phase: number; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-3">
        <Badge variant="secondary">Coming in Phase {phase}</Badge>
        <div className="text-sm text-muted-foreground">{children}</div>
      </CardContent>
    </Card>
  );
}
