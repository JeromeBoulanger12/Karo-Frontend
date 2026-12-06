import type { Directive } from 'vue'

// Closes a modal when the user clicks its dark backdrop, and only then. A plain @click on the overlay also fires
// when a press starts inside the modal and ends outside (selecting text in a field, dragging a slider): the browser
// sends that click to the overlay, their common parent, and the modal closed in the middle of typing.
// Here both the press and the release must land on the overlay itself.
// Usage: <div class="modal-overlay" v-overlay-close="close">
type Close = () => unknown

interface State {
  close: Close
  pressedOnOverlay: boolean
  onPointerDown: (event: PointerEvent) => void
  onClick: (event: MouseEvent) => void
}

const states = new WeakMap<HTMLElement, State>()

export const overlayClose: Directive<HTMLElement, Close> = {
  mounted(el, binding) {
    const state: State = {
      close: binding.value,
      pressedOnOverlay: false,
      onPointerDown: event => {
        state.pressedOnOverlay = event.target === el
      },
      onClick: event => {
        const closes = state.pressedOnOverlay && event.target === el
        state.pressedOnOverlay = false
        if (closes) state.close()
      }
    }
    states.set(el, state)
    el.addEventListener('pointerdown', state.onPointerDown)
    el.addEventListener('click', state.onClick)
  },
  updated(el, binding) {
    const state = states.get(el)
    if (state) state.close = binding.value
  },
  unmounted(el) {
    const state = states.get(el)
    if (!state) return
    el.removeEventListener('pointerdown', state.onPointerDown)
    el.removeEventListener('click', state.onClick)
    states.delete(el)
  }
}
