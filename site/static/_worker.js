const canonicalHost = "innerbreeze.org";
const aliases = new Set(["www.innerbreeze.org", "inbe.waozi.xyz", "breeze.waozi.xyz"]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if ((request.method === "GET" || request.method === "HEAD") && aliases.has(url.hostname)) {
      url.protocol = "https:";
      url.hostname = canonicalHost;
      url.port = "";
      return Response.redirect(url, 308);
    }
    if (!published.has(url.pathname)) {
      return new Response(request.method === "HEAD" ? null : notFound, {
        status: 404,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, follow",
        },
      });
    }
    const response = await env.ASSETS.fetch(request);
    if (
      response.headers.get("Content-Type")?.includes("text/html") &&
      (response.status === 404 ||
        url.hostname !== canonicalHost ||
        /^\/(?:build\/web|404|delete-account|radio)(?:[./]|$)/.test(url.pathname))
    ) {
      const headers = new Headers(response.headers);
      headers.set("X-Robots-Tag", "noindex, follow");
      return new Response(response.body, { status: response.status, headers });
    }
    return response;
  },
};
