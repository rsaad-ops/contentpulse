import { LogOut } from "lucide-react";
import { requireOwner } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { DashboardNav } from "@/components/dashboard-nav";
import { Button } from "@/components/ui/button";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const owner = await requireOwner();

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex flex-col gap-4 border-b bg-muted/30 p-4 md:w-60 md:border-r md:border-b-0">
        <div className="px-3 text-lg font-semibold">ContentPulse AI</div>
        <DashboardNav />
        <div className="mt-auto hidden flex-col gap-2 px-3 md:flex">
          <span className="truncate text-xs text-muted-foreground" title={owner.email}>
            {owner.email}
          </span>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm" className="w-full">
              <LogOut /> Sign out
            </Button>
          </form>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-8">
        <div className="mx-auto max-w-4xl">{children}</div>
      </main>
    </div>
  );
}
