import { JoinForm } from "@/components/JoinForm";
import { SectionHeader } from "@/components/SectionHeader";

export default function JoinPage() {
  return (
    <>
      <SectionHeader as="h1" eyebrow="Box office" icon="ticket" title="Join a club" />
      <p className="-mt-2 mb-5 text-muted">Got a ticket code from a friend? Hand it over.</p>
      <div className="card glow">
        <JoinForm submitLabel="Take my seat 🍿" />
      </div>
    </>
  );
}
