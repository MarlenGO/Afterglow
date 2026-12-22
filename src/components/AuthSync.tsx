"use client";

import { useEffect } from "react";
import { useAuth } from "@/lib/supabase";
import { startSync, stopSync } from "@/lib/sync";

/** Невидимый компонент: синхронизация работает только у вошедших и одобренных. */
export function AuthSync() {
  const { status, user, profile } = useAuth();
  const userId = user?.id;
  const approved = Boolean(profile?.approved);
  useEffect(() => {
    if (status === "in" && userId && approved) startSync(userId);
    if (status === "out" && localStorage.getItem("afterglow:owner")) stopSync({ clear: true });
  }, [status, userId, approved]);
  return null;
}
