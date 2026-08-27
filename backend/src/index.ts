import { jsonResponse, serviceNotReady } from "./shared/http";
import { handlePrototypeRequest } from "./prototype/router";

const CANONICAL_WEB_HOST = "aips.kr";

function canonicalWebRedirect(url: URL): Response | null {
  const isCanonicalHost = url.hostname === CANONICAL_WEB_HOST;
  const isWwwAlias = url.hostname === `www.${CANONICAL_WEB_HOST}`;
  if ((!isCanonicalHost && !isWwwAlias) || (isCanonicalHost && url.protocol === "https:")) {
    return null;
  }

  url.protocol = "https:";
  url.hostname = CANONICAL_WEB_HOST;
  url.port = "";
  return new Response(null, {
    status: 308,
    headers: {
      Location: url.toString(),
      "Cache-Control": "public, max-age=3600",
    },
  });
}

export { AbuseGateDurableObject } from "./abuse-gate/abuse-gate-do";
export { CostGateDurableObject } from "./cost-gate/cost-gate-do";
export { EvidenceCoordinatorDurableObject } from "./evidence/evidence-coordinator-do";
export { RoomDurableObject } from "./room/room-do";
export { UploadLifecycleDurableObject } from "./upload/lifecycle-do";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const canonicalRedirect = canonicalWebRedirect(url);
    if (canonicalRedirect !== null) return canonicalRedirect;

    const prototypeResponse = await handlePrototypeRequest(request, env);
    if (prototypeResponse !== null) return prototypeResponse;

    if (request.method === "GET" && url.pathname === "/healthz") {
      return jsonResponse(
        {
          status: "scaffold",
          publicAdmission: false,
          externalProviders: false,
        },
        200,
      );
    }

    return serviceNotReady();
  },
} satisfies ExportedHandler<Env>;
