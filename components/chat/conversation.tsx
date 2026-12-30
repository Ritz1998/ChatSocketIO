"use client"

import * as React from "react"
import { SendHorizontal } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageGroup,
} from "@/components/ui/message"
import type { AuthUser } from "@/lib/api/auth"

export type ChatMessage = {
  id: string
  body: string
  authorId: string
  createdAt: string
}

const initial = (name: string) => name.slice(0, 1).toUpperCase()

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })

export function Conversation({ me, peer }: { me: AuthUser; peer: AuthUser }) {
  // Local-only until Socket.IO is wired in: nothing is sent or persisted yet.
  const [messages, setMessages] = React.useState<ChatMessage[]>([])
  const [draft, setDraft] = React.useState("")
  const endRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  function send() {
    const body = draft.trim()
    if (!body) return

    setMessages((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        body,
        authorId: me.id,
        createdAt: new Date().toISOString(),
      },
    ])
    setDraft("")
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter adds a newline — the chat convention.
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      send()
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <p className="max-w-xs text-center text-sm text-muted-foreground">
              No messages yet. Say hello to {peer.name}.
            </p>
          </div>
        ) : (
          <MessageGroup className="mx-auto max-w-2xl gap-3">
            {messages.map((message) => {
              const mine = message.authorId === me.id
              const author = mine ? me : peer

              return (
                <Message key={message.id} align={mine ? "end" : "start"}>
                  <MessageAvatar className="size-8 text-xs font-medium text-muted-foreground">
                    {initial(author.name)}
                  </MessageAvatar>

                  <MessageContent>
                    <Bubble
                      variant={mine ? "default" : "muted"}
                      align={mine ? "end" : "start"}
                    >
                      <BubbleContent>{message.body}</BubbleContent>
                    </Bubble>
                    <span className="px-1 text-[0.7rem] text-muted-foreground">
                      {formatTime(message.createdAt)}
                    </span>
                  </MessageContent>
                </Message>
              )
            })}
          </MessageGroup>
        )}

        <div ref={endRef} />
      </div>

      <div className="border-t p-3">
        <div className="mx-auto flex max-w-2xl items-end gap-2">
          <Textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message ${peer.name}…`}
            rows={1}
            aria-label={`Message ${peer.name}`}
            className="max-h-32 min-h-10 flex-1 resize-none py-2.5"
          />

          <Button
            onClick={send}
            disabled={!draft.trim()}
            size="icon-lg"
            aria-label="Send message"
          >
            <SendHorizontal />
          </Button>
        </div>
      </div>
    </div>
  )
}
