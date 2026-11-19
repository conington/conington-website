function cleanHost(value: string | undefined): string {
  return (value ?? "").replace(/^https?:\/\//, "").replace(/\/.*$/, "").trim();
}

function isDeploymentHash(host: string): boolean {
  return host.endsWith(".vercel.app") && !host.includes("-git-");
}

export function winterJoinAddress(env: { vercelEnv?: string; branchUrl?: string; host?: string }): string {
  if (env.vercelEnv === "production") return "conington.org/winter-games";
  const branch = cleanHost(env.branchUrl);
  if (env.vercelEnv === "preview" && branch && !isDeploymentHash(branch)) return `${branch}/winter-games`;
  const host = cleanHost(env.host);
  if (host && !isDeploymentHash(host)) return `${host}/winter-games`;
  return "conington.org/winter-games";
}
