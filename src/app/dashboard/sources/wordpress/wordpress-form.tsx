"use client";

import { useActionState, useEffect, useTransition } from "react";
import { toast } from "sonner";
import { connectWordPress, disconnectWordPress, retestWordPress } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function WordPressForm({ defaults }: { defaults: { siteUrl: string; username: string } }) {
  const [state, action, pending] = useActionState(connectWordPress, null);
  useEffect(() => {
    if (state?.ok) toast.success(state.message);
  }, [state]);

  return (
    <form action={action} className="grid gap-4 sm:max-w-lg">
      <div className="flex flex-col gap-2">
        <Label htmlFor="siteUrl">Site address</Label>
        <Input id="siteUrl" name="siteUrl" placeholder="https://www.example.ca" defaultValue={defaults.siteUrl} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="username">WordPress username</Label>
        <Input id="username" name="username" autoComplete="off" defaultValue={defaults.username} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="appPassword">Application password</Label>
        <Input id="appPassword" name="appPassword" type="password" autoComplete="new-password" placeholder="xxxx xxxx xxxx xxxx xxxx xxxx" required />
        <p className="text-xs text-muted-foreground">
          In WordPress: Users → Profile → Application Passwords → name it “ContentPulse” → Add. Paste it here (not
          your normal login password). It&apos;s stored encrypted and never shown again.
        </p>
      </div>
      {state && !state.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Testing…" : "Test & save"}
      </Button>
    </form>
  );
}

export function WordPressConnected() {
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={pending} onClick={() => run(retestWordPress)}>
        Test connection
      </Button>
      <Button
        variant="ghost"
        className="text-destructive"
        disabled={pending}
        onClick={() => {
          if (confirm("Disconnect WordPress?")) run(disconnectWordPress);
        }}
      >
        Disconnect
      </Button>
    </div>
  );
}
