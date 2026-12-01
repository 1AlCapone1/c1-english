import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "./supabase";
import { LOCAL_USER_ID, onDataChange } from "./localdb";
import type { Profile } from "./types";

/** Single-user app: there is no login. The "session" is always the local user; the profile lives in this browser. */
type LocalSession = { user: { id: string; email: string } };
type AuthCtx = { session: LocalSession; profile: Profile | null; loading: boolean; recovery: boolean; refreshProfile: () => Promise<void>; signOut: () => Promise<void> };
const session: LocalSession = { user: { id: LOCAL_USER_ID, email: "local@c1" } };
const Ctx = createContext<AuthCtx>({ session, profile: null, loading: true, recovery: false, refreshProfile: async () => {}, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  async function loadProfile() {
    const { data } = await supabase.from("profiles").select("*").eq("id", LOCAL_USER_ID).maybeSingle();
    setProfile((data as Profile) ?? null); setLoading(false);
  }
  useEffect(() => { void loadProfile(); const off = onDataChange(() => void loadProfile()); return () => { off(); }; }, []);
  return <Ctx.Provider value={{ session, profile, loading, recovery: false, refreshProfile: loadProfile, signOut: async () => {} }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
