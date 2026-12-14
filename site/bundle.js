// Fetch the static parts directly. A streamed Pages function can be cut off
// by the custom domain before a large response finishes.
export async function fetchBundle(parts, options) {
  const chunks = await Promise.all(
    parts.map(async (name) => {
      const response = await fetch(new URL(name, import.meta.url));
      if (!response.ok) {
        throw new Error(`Could not load ${name} (${response.status})`);
      }
      return response.blob();
    })
  );
  const stream = new Blob(chunks).stream().pipeThrough(new DecompressionStream("gzip"));
  const url = URL.createObjectURL(await new Response(stream).blob());
  try {
    // Keep the compiler's integrity check on the entire uncompressed image.
    return await fetch(url, options);
  } finally {
    URL.revokeObjectURL(url);
  }
}
