import { DurableObject } from "cloudflare:workers";

import { serviceNotReady } from "../shared/http";

export class CostGateDurableObject extends DurableObject<Env> {
  async fetch(_request: Request): Promise<Response> {
    return serviceNotReady();
  }
}
