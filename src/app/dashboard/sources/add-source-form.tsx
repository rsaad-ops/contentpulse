"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { addSource, type ActionResult } from "./actions";
import { CATEGORY_LABELS, SOURCE_CATEGORIES } from "@/lib/sources/categories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export function AddSourceForm() {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(addSource, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      formRef.current?.reset();
    } else toast.error(state.message);
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
      <div className="flex flex-col gap-2">
        <Label htmlFor="url">Web address</Label>
        <Input id="url" name="url" placeholder="www.example.com" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="category">Category</Label>
        <Select id="category" name="category" required defaultValue="">
          <option value="" disabled>
            Choose…
          </option>
          {SOURCE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Name (optional)</Label>
        <Input id="name" name="name" placeholder="Competitor A" />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add"}
      </Button>
    </form>
  );
}
