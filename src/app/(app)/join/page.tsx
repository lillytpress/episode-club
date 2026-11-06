import { JoinForm } from "@/components/JoinForm";

export default function JoinPage() {
  return (
    <>
      <h1 className="mb-1 font-display text-3xl font-semibold">Join a club 🎟️</h1>
      <p className="mb-5 text-cocoa-soft">Got a code from a friend? Pop it in.</p>
      <div className="card">
        <JoinForm />
      </div>
    </>
  );
}
