// Hooks a title's card or row up to the shared preview panel and the Continue reading key, so the card markup only adds one action.
import { peekState } from "#lib/state/peek.svelte.ts";
import { continueReading } from "#lib/state/continueReading.ts";
import { settingsState } from "#lib/state/settings.svelte.ts";
import { matchesItemKeybind } from "#lib/core/keybinds/keybindEngine.ts";
import { DEFAULT_KEYBINDS } from "#lib/core/keybinds/defaultBinds.ts";
import type { Manga } from "#lib/types/index.ts";

export interface MediaHoverOptions {
  manga:     Manga;
  // R opens the chapter to continue from; browse results aren't in the library, so they leave it out.
  continue?: boolean;
  // Off in select mode, where hovering and keys act on the selection instead.
  enabled?:  boolean;
}

export function mediaHover(node: HTMLElement, initial: MediaHoverOptions) {
  let opts = initial;
  const on = () => opts.enabled ?? true;

  function enter(e: PointerEvent) {
    if (on() && e.pointerType === "mouse") peekState.hoverStart(opts.manga, node);
  }
  function leave() { peekState.hoverEnd(node); }
  function press() { peekState.hide(true); }
  function key(e: KeyboardEvent) {
    if (e.target !== node || e.defaultPrevented || !on()) return;
    const binds = settingsState.settings.keybinds;
    if (matchesItemKeybind(e, binds?.libraryPreview ?? DEFAULT_KEYBINDS.libraryPreview)) {
      e.preventDefault();
      peekState.toggle(opts.manga, node);
    } else if (opts.continue && matchesItemKeybind(e, binds?.libraryContinue ?? DEFAULT_KEYBINDS.libraryContinue)) {
      e.preventDefault();
      peekState.hide(true);
      void continueReading(opts.manga);
    } else if (e.key === "Escape" && peekState.isFor(node)) {
      e.preventDefault();
      peekState.hide();
    }
  }
  function blur(e: FocusEvent) {
    if (!node.contains(e.relatedTarget as Node | null) && peekState.isFor(node)) peekState.hide();
  }

  node.addEventListener("pointerenter", enter);
  node.addEventListener("pointerleave", leave);
  node.addEventListener("click", press, true);
  node.addEventListener("keydown", key);
  node.addEventListener("focusout", blur);

  return {
    update(next: MediaHoverOptions) {
      opts = next;
      if (!on() && peekState.isFor(node)) peekState.hide();
    },
    destroy() {
      if (peekState.isFor(node)) peekState.hide();
      node.removeEventListener("pointerenter", enter);
      node.removeEventListener("pointerleave", leave);
      node.removeEventListener("click", press, true);
      node.removeEventListener("keydown", key);
      node.removeEventListener("focusout", blur);
    },
  };
}
