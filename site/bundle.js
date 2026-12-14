// Fetch the static parts directly. A streamed Pages function can be cut off
// by the custom domain before a large response finishes.
export async function fetchBundle(parts, options) {
  const chunks = await Promise.all(
    parts.map(async (name) => {
      const response = await fetch(new URL(name, import.meta.url));
      if (!response.ok) {
        throw new Error(`Could not load ${name} (${response.status})`);
      }
      return response.arrayBuffer();
    })
  );
  const stream = new Blob(chunks).stream().pipeThrough(new DecompressionStream("gzip"));
  const image = await new Response(stream).arrayBuffer();
  // Check the complete image against the compiler digest before execution.
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", image));
  if (options.integrity !== "sha256-" + btoa(String.fromCharCode(...hash))) {
    throw new Error("Inner Breeze failed its integrity check");
  }
  return new Response(image);
}
