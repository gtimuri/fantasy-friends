import { useSyncExternalStore } from 'react';

const KEY = 'wrapped-ucl-26-opened';
const EVENT = 'wrapped-opened';

/** Запомнить, что человек уже открывал итоги (гасит метку «новое» в меню). */
export function markWrappedOpened(): void {
  try {
    window.localStorage.setItem(KEY, '1');
  } catch {
    // приватный режим — метка просто останется
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function getSnapshot(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== '1';
  } catch {
    return false;
  }
}

/** true, пока человек ни разу не открывал итоги. */
export function useWrappedUnseen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
