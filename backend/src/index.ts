import { jsonResponse, serviceNotReady } from "./shared/http";
import { handlePrototypeRequest } from "./prototype/router";

export { AbuseGateDurableObject } from "./abuse-gate/abuse-gate-do";
export { CostGateDurableObject } from "./cost-gate/cost-gate-do";
export { EvidenceCoordinatorDurableObject } from "./evidence/evidence-coordinator-do";
export { RoomDurableObject } from "./room/room-do";
export { UploadLifecycleDurableObject } from "./upload/lifecycle-do";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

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
