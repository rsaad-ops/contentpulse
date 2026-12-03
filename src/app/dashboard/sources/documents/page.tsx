import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AutoRefresh } from "@/components/auto-refresh";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DocumentsList } from "./documents-list";
import { UploadDocument } from "./upload-document";

export const metadata = { title: "Brand documents · ContentPulse AI" };

export default async function DocumentsPage() {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("brand_documents")
    .select("id, file_name, kind, status, error, size_bytes, extracted_text")
    .order("created_at", { ascending: false });
  const docs = data ?? [];
  const busy = docs.some((d) => d.status === "pending" || d.status === "processing");

  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh active={busy} />
      <Card>
        <CardHeader>
          <CardTitle>Brand documents</CardTitle>
          <CardDescription>
            Upload brand guidelines, tone-of-voice rules or audience personas. They&apos;re read and folded into
            your Context Brief, which guides every post. Files stay private.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <UploadDocument userId={owner.id} />
          {error ? (
            <p role="alert" className="text-sm text-destructive">Could not load documents. Refresh to try again.</p>
          ) : (
            <DocumentsList docs={docs} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
