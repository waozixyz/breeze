export function accountLabel(signedIn: boolean, username: string, fallback: string): string {
  if (!signedIn) return fallback;
  const name = username.trim();
  let start = 0;
  while (start < name.length && name[start] === "@") start++;
  return start === name.length ? fallback : "@" + name.slice(start);
}
