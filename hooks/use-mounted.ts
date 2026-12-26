import * as React from "react"

const subscribe = () => () => {}

export const useMounted = () =>
  React.useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
