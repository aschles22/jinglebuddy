// Local-only boundary for the development bootstrap (Issue #138).
// Every check fails closed. There is deliberately no flag that relaxes them.

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const HOSTED_MARKERS = ["VERCEL", "NETLIFY", "CF_PAGES", "WORKERS_CI", "AWS_LAMBDA_FUNCTION_NAME", "K_SERVICE"];
const URL_KEYS = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL", "NEXT_PUBLIC_SITE_URL"];

export class LocalOnlyError extends Error {}

export function assertLoopbackUrl(value, label) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new LocalOnlyError(`${label} is not a valid URL.`);
  }
  if (url.protocol !== "http:" || !LOOPBACK_HOSTS.has(url.hostname) || url.username || url.password) {
    throw new LocalOnlyError(`${label} must be a plain http loopback URL, such as http://127.0.0.1:54321.`);
  }
  return url;
}

/**
 * @param sources environment-like objects: the process environment and each
 * parsed .env file. All of them must be local; none can override another.
 */
export function assertLocalEnvironment(sources) {
  for (const env of sources) {
    if (env.NODE_ENV === "production") {
      throw new LocalOnlyError("Refusing to run with NODE_ENV=production.");
    }
    const marker = HOSTED_MARKERS.find((name) => env[name]);
    if (marker) throw new LocalOnlyError(`Refusing to run on a hosted platform (${marker} is set).`);
    for (const key of URL_KEYS) {
      if (env[key]) assertLoopbackUrl(env[key], key);
    }
  }
}

/**
 * Docker's DOCKER_CONTEXT takes precedence over DOCKER_HOST. Resolve the
 * selected context explicitly before validating its endpoint; otherwise a
 * local DOCKER_HOST can mask a remote context and make destructive commands
 * target a remote daemon.
 *
 * inspectContext receives the explicitly selected context name, or undefined
 * when Docker's current context should be inspected.
 */
export function resolveDockerHost(env, inspectContext) {
  if (env.DOCKER_CONTEXT) return inspectContext(env.DOCKER_CONTEXT);
  if (env.DOCKER_HOST) return env.DOCKER_HOST;
  return inspectContext(undefined);
}

/** The database is reached with `docker exec`, so the Docker daemon must be on this machine. */
export function assertLocalDockerHost(host) {
  if (typeof host !== "string" || (!host.startsWith("unix://") && !host.startsWith("npipe://"))) {
    throw new LocalOnlyError("Refusing to use a remote Docker daemon.");
  }
}
