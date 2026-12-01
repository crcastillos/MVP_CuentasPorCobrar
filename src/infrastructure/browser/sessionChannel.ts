export const SESSION_CHANNEL = 'tributo-session'

export type SessionBroadcast =
  | { type: 'logout'; notice?: string }
  | { type: 'session-expired'; notice?: string }

/** Notifica a las demás pestañas un cambio de sesión. */
export function broadcastSession(message: SessionBroadcast): void {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return

  const channel = new BroadcastChannel(SESSION_CHANNEL)
  channel.postMessage(message)
  channel.close()
}

/** Suscribe esta pestaña a los cambios de sesión de otras pestañas. */
export function subscribeSessionMessages(handler: (message: SessionBroadcast) => void): () => void {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return () => {}

  const channel = new BroadcastChannel(SESSION_CHANNEL)
  channel.addEventListener('message', (event) => handler(event.data as SessionBroadcast))
  return () => channel.close()
}
