import { prefetch } from "../utils/cache.js";
import { fetchCategories } from "./auth.service.js";
import { listRequests } from "./request.service.js";
import { listIncomingRequests } from "./provider.service.js";
import { listProviderJobs, listMyJobs } from "./job.service.js";
import { listWorkers } from "./worker.service.js";

// Data each main page needs, warmed on link hover/touch and when the browser is idle,
// so the page opens with its content instead of a loading skeleton.
const DATA = {
  "/app": [["categories", fetchCategories], ["requests", listRequests]],
  "/app/request/new": [["categories", fetchCategories]],
  "/app/requests": [["requests", listRequests]],
  "/provider": [["incoming", listIncomingRequests], ["provider-jobs:active", () => listProviderJobs("active")], ["workers", listWorkers]],
  "/provider/requests": [["incoming", listIncomingRequests]],
  "/provider/jobs": [["provider-jobs:active", () => listProviderJobs("active")]],
  "/provider/workers": [["workers", listWorkers]],
  "/worker": [["my-jobs:active", () => listMyJobs("active")]],
};

export function prefetchData(path) {
  DATA[path]?.forEach(([key, load]) => prefetch(key, load));
}
