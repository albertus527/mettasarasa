module.exports = async function handler(req, res) {
  try {
    const parsedUrl = new URL(req.url, "http://localhost");
    let pathname = parsedUrl.pathname;
    const search = parsedUrl.search;

    // Hapus trailing slash khusus path /w/... biar nggak 404
    if (pathname.startsWith("/w/") && pathname.endsWith("/")) {
      pathname = pathname.slice(0, -1);
    }

    let targetHost = "embed-v2.testimonial.to";
    if (pathname.startsWith("/__t_root")) {
      targetHost = "testimonial.to";
      pathname = pathname.replace("/__t_root", "") || "/";
    } else if (pathname.startsWith("/__t_api")) {
      targetHost = "api.testimonial.to";
      pathname = pathname.replace("/__t_api", "") || "/";
    } else if (pathname.startsWith("/__t_cdn")) {
      targetHost = "cdn.testimonial.to";
      pathname = pathname.replace("/__t_cdn", "") || "/";
    }

    const targetUrl = `https://${targetHost}${pathname}${search}`;

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: {
        "User-Agent":
          req.headers["user-agent"] ||
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Referer: "https://testimonial.to/",
        Accept: req.headers["accept"] || "*/*",
        "Accept-Language": req.headers["accept-language"] || "en-US,en;q=0.9",
      },
    });

    const proto = req.headers["x-forwarded-proto"] || "https";
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    const origin = `${proto}://${host}`;

    const skipHeaders = new Set([
      "content-encoding",
      "content-length",
      "transfer-encoding",
      "x-frame-options",
      "content-security-policy",
    ]);

    upstream.headers.forEach((value, key) => {
      if (!skipHeaders.has(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });
    res.setHeader("Access-Control-Allow-Origin", "*");

    const contentType = upstream.headers.get("content-type") || "";
    res.status(upstream.status);

    if (
      contentType.includes("text/") ||
      contentType.includes("javascript") ||
      contentType.includes("json") ||
      contentType.includes("xml")
    ) {
      let body = await upstream.text();
      body = body
        .replaceAll("https://embed-v2.testimonial.to", origin)
        .replaceAll("https://testimonial.to", `${origin}/__t_root`)
        .replaceAll("https://api.testimonial.to", `${origin}/__t_api`)
        .replaceAll("https://cdn.testimonial.to", `${origin}/__t_cdn`);
      return res.send(body);
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    return res.send(buffer);
  } catch (err) {
    return res.status(500).send(`Proxy error: ${err.message}`);
  }
};