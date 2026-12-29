"use client"
import { useSyncExternalStore } from "react"

const subscribe = () => () => {}
const client = () => true
const server = () => false

// Avoid losing the first keystrokes on slow devices before React has attached
// handlers to a server-rendered form. Client-side navigations are ready at once.
export const useReady = () => useSyncExternalStore(subscribe, client, server)
