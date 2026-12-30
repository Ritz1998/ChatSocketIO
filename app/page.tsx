import { cookies } from "next/headers"
import { redirect } from "next/navigation"

/**
 * `/` is a signpost, not a page. The session cookie is httpOnly, so only the
 * server can see it — which is exactly why this check lives in a Server
 * Component instead of a useEffect in the browser.
 *
 * Presence of the cookie is not proof of a valid session: it decides which
 * screen to show, never what data the user may read. The API verifies the
 * token on every request.
 */
export default async function Home() {
  const hasSession = (await cookies()).has("token")

  redirect(hasSession ? "/chat" : "/sign-in")
}
