import { redirect } from "next/navigation";

// The proxy sends people to /login or /overview before this renders.
export default function Home() {
  redirect("/overview");
}
