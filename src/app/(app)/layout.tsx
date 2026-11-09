import { requireProfile } from "@/lib/supabase/server";
import { BottomNav } from "@/components/BottomNav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireProfile();
  return (
    <>
      <main className="safe-top mx-auto max-w-md px-4 pb-32">{children}</main>
      <BottomNav avatar={profile.avatar_emoji} />
    </>
  );
}
