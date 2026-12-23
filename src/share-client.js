export function parseAddress(value, link = false) {
  const message =
    "Use a trusted HTTPS server or local http://127.0.0.1:4317" +
    (link ? " with a full invite or remix link." : ".");
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw Error(message);
  }
  const {
    origin,
    protocol,
    hostname,
    username,
    password,
    pathname,
    search,
    hash,
  } = url;
  if (
    username ||
    password ||
    pathname !== "/" ||
    search ||
    !(
      protocol === "https:" ||
      (protocol === "http:" && ["127.0.0.1", "localhost"].includes(hostname))
    )
  )
    throw Error(message);
  if (!link && !hash) return { origin };
  if (link && /^#join=[\w-]{43}$/.test(hash))
    return { origin, token: hash.slice(6) };
  if (link && /^#remix=[a-f0-9]{32}$/.test(hash))
    return { origin, remix: hash.slice(7) };
  throw Error(message);
}

export async function request({ origin, token }, path, body) {
  const remove = body === null;
  const method = remove ? "DELETE" : body === undefined ? "GET" : "POST";
  const headers = token ? { Authorization: "Bearer " + token } : {};
  const binary = body instanceof Blob;
  if (method === "POST")
    headers["Content-Type"] = binary ? "audio/wav" : "application/json";
  let result;
  try {
    result = await fetch(origin + "/api/" + path, {
      method,
      headers,
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      redirect: "error",
      body:
        method === "POST" ? (binary ? body : JSON.stringify(body)) : undefined,
      signal: AbortSignal.timeout(120000),
    });
  } catch {
    throw Error(
      "Server unreachable. Check the address and connection. Your local project is safe.",
    );
  }
  let data;
  try {
    data = await result.json();
  } catch {
    throw Error(
      "No OpenBeat server at this address. Check your host settings.",
    );
  }
  if (!result.ok)
    throw Object.assign(Error(data.error || "Request failed"), {
      status: result.status,
    });
  return data;
}
