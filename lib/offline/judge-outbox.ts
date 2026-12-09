"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createIdbStore } from "./idb-store";
import { createOutbox, startSync, type Outbox } from "./outbox";
import { useOnline } from "@/lib/hooks/use-online";
import { hasSupabase } from "@/lib/supabase/env";
import { liveSend } from "./live-send";
import { previewSend, usePreviewServer } from "./preview-server";

let outbox: Outbox | null = null;
const none = { queued: 0 };

/** One outbox for the whole app. Votes go to `submit_vote`; without a database, to the preview. */
function get() {
  outbox ??= createOutbox({
    store: createIdbStore(),
    send: hasSupabase ? liveSend : previewSend,
    autoFlush: true,
  });
  return outbox;
}

/** The judge's outbox, syncing while the screen is open, and what the sync dot should say. */
export function useOutbox() {
  const box = get();
  useEffect(() => {
    void box.load();
    return startSync(box);
  }, [box]);
  const { queued } = useSyncExternalStore(box.subscribe, box.getSnapshot, () => none);
  const preview = usePreviewServer();
  const connected = useOnline();
  return { outbox: box, queued, online: hasSupabase ? connected : preview.online };
}
