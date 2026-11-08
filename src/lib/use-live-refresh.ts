"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Listens on the club's private "something changed on this show" channel (see migration 0005) and
 * re-renders the page from the server when a clubmate logs an episode. The ping carries no data:
 * everything shown still comes through RLS. Returns true while connected.
 */
export function useLiveRefresh(topic: string | null) {
  const router = useRouter();
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!topic) return;
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    let connectedBefore = false;
    // Several rows can change in one save; refresh once.
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 300);
    };

    const channel = supabase.channel(topic, { config: { private: true } });
    (async () => {
      await supabase.realtime.setAuth(); // private channels authorize with the signed-in user's token
      if (cancelled) return;
      channel
        .on("broadcast", { event: "changed" }, refresh)
        .subscribe((status) => {
          setLive(status === "SUBSCRIBED");
          if (status !== "SUBSCRIBED") return;
          if (connectedBefore) refresh(); // reconnected: catch anything missed while offline
          connectedBefore = true;
        });
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      setLive(false);
      supabase.removeChannel(channel);
    };
  }, [topic, router]);

  return live;
}
