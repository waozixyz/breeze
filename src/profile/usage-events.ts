// UI actions can happen independently of the frame clock. No event queue while disabled.
let listener: ((event: string) => void) | undefined;
export function listenUsage(value: ((event: string) => void) | undefined) {
  listener = value;
}
export function countUsage(event: string) {
  if (listener) listener(event);
}
