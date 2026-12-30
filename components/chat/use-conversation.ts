"use client"

import * as React from "react"
import { getSocket } from "@/lib/socket"

export type ChatMessage = {
  id: string
  conversationId: string
  from: string
  to: string
  body: string
  createdAt: string
  /** Set on messages not yet confirmed by the server. */
  pending?: boolean
  failed?: boolean
}

type Status = "connecting" | "ready" | "error"

export function useConversation(peerId: string, initial: ChatMessage[]) {
  const [messages, setMessages] = React.useState<ChatMessage[]>(initial)
  const [status, setStatus] = React.useState<Status>("connecting")
  const [error, setError] = React.useState<string | null>(null)

  // Every server id this hook instance has already applied. A ref, not state:
  // it must be readable and writable synchronously, before React re-renders.
  const seenIds = React.useRef(new Set(initial.map((m) => m.id)))

  // No effect resets `messages` when `initial` changes. The page gives
  // <Conversation> a key={peerId}, so switching rooms remounts the component
  // and useState picks up the new history — no sync-prop-to-state dance.

  React.useEffect(() => {
    const socket = getSocket()

    const join = () => {
      socket.emit(
        "conversation:join",
        { peerId },
        (response: { ok: boolean; error?: string }) => {
          if (response?.ok) {
            setStatus("ready")
            setError(null)
          } else {
            setStatus("error")
            setError(response?.error ?? "Could not open this conversation.")
          }
        }
      )
    }

    // Already connected (the singleton survives navigation), or waiting.
    if (socket.connected) join()

    // Also runs after every reconnect: rooms are per-connection, so a new
    // connection has joined nothing and must re-join.
    socket.on("connect", join)

    const onMessage = (message: ChatMessage) => {
      // A server id is seen at most once, whatever delivers it: the ack, the
      // broadcast, a duplicate listener left by Fast Refresh, or a second
      // socket. Checked outside setState so it holds even if two listeners
      // fire before React re-renders.
      if (seenIds.current.has(message.id)) return
      seenIds.current.add(message.id)

      setMessages((current) => {
        // Replace our optimistic copy rather than appending a duplicate.
        const optimistic = current.findIndex(
          (m) => m.pending && m.body === message.body && m.from === message.from
        )
        if (optimistic !== -1) {
          const next = [...current]
          next[optimistic] = message
          return next
        }

        return [...current, message]
      })
    }

    const onConnectError = (err: Error) => {
      setStatus("error")
      setError(
        err.message === "Unauthorized"
          ? "Your session expired. Please sign in again."
          : "Lost connection. Retrying…"
      )
    }

    socket.on("message:new", onMessage)
    socket.on("connect_error", onConnectError)

    return () => {
      // Remove only our own listeners — the socket is shared, so
      // socket.off("message:new") with no handler would break other screens.
      socket.off("connect", join)
      socket.off("message:new", onMessage)
      socket.off("connect_error", onConnectError)
    }
  }, [peerId])

  const send = React.useCallback(
    (body: string, meId: string) => {
      const trimmed = body.trim()
      if (!trimmed) return

      const socket = getSocket()
      const tempId = `temp:${crypto.randomUUID()}`

      // Optimistic: render immediately, reconcile when the ack lands.
      setMessages((current) => [
        ...current,
        {
          id: tempId,
          conversationId: "",
          from: meId,
          to: peerId,
          body: trimmed,
          createdAt: new Date().toISOString(),
          pending: true,
        },
      ])

      socket
        .timeout(10_000)
        .emit(
          "message:send",
          { peerId, body: trimmed },
          (
            timeoutError: Error | null,
            response?: { ok: boolean; message?: ChatMessage; error?: string }
          ) => {
            // Claim the id here too: if the ack wins the race, the broadcast
            // that follows is dropped by onMessage instead of appending.
            const alreadySeen =
              !!response?.message && seenIds.current.has(response.message.id)
            if (response?.message) seenIds.current.add(response.message.id)

            setMessages((current) => {
              const index = current.findIndex((m) => m.id === tempId)
              if (index === -1) return current // broadcast already replaced it

              const next = [...current]

              if (timeoutError || !response?.ok || !response.message) {
                next[index] = { ...next[index], pending: false, failed: true }
                return next
              }

              // Drop the optimistic row if the broadcast beat the ack.
              if (alreadySeen || current.some((m) => m.id === response.message!.id)) {
                next.splice(index, 1)
                return next
              }

              next[index] = response.message
              return next
            })

            if (timeoutError) setError("Message not delivered. Check your connection.")
            else if (response && !response.ok) setError(response.error ?? null)
          }
        )
    },
    [peerId]
  )

  return { messages, status, error, send }
}
