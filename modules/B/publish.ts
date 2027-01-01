import type { SupabaseClient } from "@supabase/supabase-js";
import { saveEdits } from "../../merge-core";
import { reconcile } from "../../merge";

export function publishRevision(
  client: SupabaseClient,
  title: string,
  base: { revision: number; source: string },
  mine: string,
  summary: string,
  valid: (value: string) => boolean,
) {
  return saveEdits(base, mine, {
    reconcile,
    valid,
    async latest() {
      const { data, error } = await client
        .from("wiki_current")
        .select("revision,source")
        .eq("title", title)
        .single();
      if (error) throw error;
      return data;
    },
    async write(expected, edits) {
      const { error } = await client
        .rpc("publish_changes", {
          document_name: title,
          expected,
          edits,
          description: summary,
        })
        .abortSignal(AbortSignal.timeout(12000));
      if (!error) return "saved";
      if (error.code === "23505" || error.message.includes("STALE_REVISION"))
        return "stale";
      throw error;
    },
  });
}
