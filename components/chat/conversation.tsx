"use client"

import * as React from "react"
import { CircleAlert, SendHorizontal } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Spinner } from "@/components/ui/spinner"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageGroup,
} from "@/components/ui/message"
import {
  useConversation,
  type ChatMessage,
} from "@/components/chat/use-conversation"
import type { AuthUser } from "@/lib/api/auth"

const initial = (name: string) => name.slice(0, 1).toUpperCase()

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })

export function Conversation({
  me,
  peer,
  initialMessages,
}: {
  me: AuthUser
  peer: AuthUser
  initialMessages: ChatMessage[]
}) {
  const { messages, status, error, send } = useConversation(
    peer.id,
    initialMessages
  )
  const [draft, setDraft] = React.useState("")
  const endRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  function handleSend() {
    if (!draft.trim()) return
    send(draft, me.id)
    setDraft("")
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter adds a newline — the chat convention.
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {error ? (
        <div
          role="status"
          className="flex items-center gap-2 border-b bg-destructive/10 px-4 py-2 text-[0.8rem] text-destructive"
        >
          <CircleAlert className="size-3.5 shrink-0" />
          {error}
        </div>
      ) : null}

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
              const mine = message.from === me.id
              const author = mine ? me : peer

              return (
                <Message key={message.id} align={mine ? "end" : "start"}>
                  <MessageAvatar className="size-8 text-xs font-medium text-muted-foreground">
                    {initial(author.name)}
                  </MessageAvatar>

                  <MessageContent>
                    <Bubble
                      variant={
                        message.failed
                          ? "destructive"
                          : mine
                            ? "default"
                            : "muted"
                      }
                      align={mine ? "end" : "start"}
                      className={message.pending ? "opacity-60" : undefined}
                    >
                      <BubbleContent>{message.body}</BubbleContent>
                    </Bubble>

                    <span className="flex items-center gap-1 px-1 text-[0.7rem] text-muted-foreground">
                      {message.failed
                        ? "Not delivered"
                        : message.pending
                          ? "Sending…"
                          : formatTime(message.createdAt)}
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
            onClick={handleSend}
            disabled={!draft.trim() || status === "error"}
            size="icon-lg"
            aria-label="Send message"
          >
            {status === "connecting" ? <Spinner /> : <SendHorizontal />}
          </Button>
        </div>
      </div>
    </div>
  )
}
