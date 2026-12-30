import { serverFetch } from "@/lib/api/server"

export type ChatMessage = {
  id: string
  conversationId: string
  from: string
  to: string
  body: string
  createdAt: string
}

/**
 * Conversation history. Server-side only — the socket handles live messages,
 * HTTP handles paginated history, so the chat still renders when the socket
 * is down.
 */
export async function fetchMessages(peerId: string, limit = 30) {
  return serverFetch<{ messages: ChatMessage[]; hasMore: boolean }>(
    `/api/messages/${peerId}?limit=${limit}`
  )
}
