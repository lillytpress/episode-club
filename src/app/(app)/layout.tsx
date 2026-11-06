import { requireProfile } from "@/lib/supabase/server";
import { BottomNav } from "@/components/BottomNav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireProfile();
  return (
    <>
      <main className="mx-auto max-w-md px-4 pt-6 pb-32">{children}</main>
      <BottomNav />
    </>
  );
}
