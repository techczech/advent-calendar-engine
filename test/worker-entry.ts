import { handleRequest, type Env } from "../src/worker";

export default {
  fetch(request: Request, env: Env) {
    return handleRequest(request, env, new Date(request.headers.get("x-fixture-time")!));
  },
};
