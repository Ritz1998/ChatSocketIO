import { redirect } from "next/navigation"

export default function Home() {
  // TODO: once sessions exist, send signed-in users to /chat instead.
  redirect("/sign-in")
}
