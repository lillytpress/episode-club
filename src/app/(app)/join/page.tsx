import { redirect } from "next/navigation";

/** The Join tab moved into the Clubs tab's Box Office. Old links land there with the code field focused. */
export default function JoinPage() {
  redirect("/clubs?join=1");
}
