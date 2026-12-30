"use client"

import { io, type Socket } from "socket.io-client"

/**
 * One connection for the whole app, created lazily and shared.
 *
 * It deliberately lives outside React: a socket in useState would reconnect
 * on every navigation — slow, and it would miss the inbox events the sidebar
 * needs while the user is reading a different conversation.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"

let socket: Socket | null = null

export function getSocket(): Socket {
  if (socket) return socket

  socket = io(API_BASE, {
    // Sends the httpOnly session cookie with the handshake. Without it the
    // server sees an anonymous caller and rejects the connection.
    withCredentials: true,

    // Default transports: polling first, then upgrade. Forcing websocket-only
    // makes handshake rejections surface as an opaque "websocket error"
    // instead of the server's actual message.
    autoConnect: true,
  })

  return socket
}

/** Drop the connection — call on sign-out so the next user starts clean. */
export function disconnectSocket() {
  socket?.disconnect()
  socket = null
}
