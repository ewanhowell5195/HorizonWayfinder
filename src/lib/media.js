import { onBeforeUnmount, ref } from "vue"

export function useMedia(query) {
  if (import.meta.env.SSR) {
    return ref(false)
  }
  const list = matchMedia(query)
  const matches = ref(list.matches)
  const update = () => matches.value = list.matches
  list.addEventListener("change", update)
  onBeforeUnmount(() => list.removeEventListener("change", update))
  return matches
}
