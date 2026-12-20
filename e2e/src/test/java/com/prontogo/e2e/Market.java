package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static com.prontogo.e2e.Api.json;

/** Short names for the marketplace steps that a test needs before the part it checks. */
final class Market {
    final Api api;
    final JsonNode data;
    private final Map<String, String> tokens = new HashMap<>();
    private final List<String[]> sent = new ArrayList<>(); // {customer, requestId}

    Market(Api api, JsonNode data) {
        this.api = api;
        this.data = data;
    }

    /** Access token of a seeded account, e.g. token("/customer") or token("/provider/workers/0"). */
    String token(String account) {
        return tokens.computeIfAbsent(account, a -> {
            JsonNode u = data.at(a);
            return api.login(u.hasNonNull("email") ? u.get("email").asText() : u.get("phone").asText(), data.get("password").asText());
        });
    }

    /** A valid plumbing request at the test address; tests change single fields to make it invalid. */
    ObjectNode requestBody() {
        ObjectNode location = json("addressLine", "House 12, Street 4, Test Town", "city", "Test Town", "latitude", data.at("/base/latitude").asDouble(), "longitude", data.at("/base/longitude").asDouble());
        JsonNode plumbing = data.get("plumbing");
        return json("services", List.of(Map.of("categoryId", plumbing.get("id").asText(), "serviceId", plumbing.at("/services/0/id").asText())),
                "description", "Kitchen sink pipe is leaking", "location", location, "radiusKm", 5, "responseWindowMinutes", 15, "preferredTime", "ASAP", "imageIds", List.of());
    }

    String newRequest(String customer) {
        return newRequest(customer, requestBody());
    }

    String newRequest(String customer, ObjectNode body) {
        String id = ok(api.call(token(customer), "POST", "/requests", body)).at("/request/id").asText();
        willCancel(customer, id);
        return id;
    }

    /** Remembers a request so that cancelRequests() can cancel it after the test. */
    void willCancel(String customer, String requestId) {
        sent.add(new String[] {customer, requestId});
    }

    /** Cancels what the test left open: workers become free and the customer's request limit is not used up. */
    void cancelRequests() {
        for (String[] r : sent) api.call(token(r[0]), "POST", "/requests/" + r[1] + "/cancel", null);
        sent.clear();
    }

    Api.Reply reserve(String provider, String requestId, int worker) {
        return api.call(token(provider), "POST", "/providers/me/requests/" + requestId + "/reservation", json("workerId", data.at(provider + "/workers/" + worker + "/id").asText()));
    }

    /** Fixed-price offer (fee null) or an estimate with an inspection fee. Returns the offer id. */
    String offer(String provider, String requestId, int worker, int price, Integer fee) {
        ok(reserve(provider, requestId, worker));
        ObjectNode body = json("priceAmount", price, "arrivalMinutes", 30, "priceType", fee == null ? "FIXED" : "ESTIMATE");
        if (fee != null) body.put("inspectionFee", fee);
        return ok(api.call(token(provider), "POST", "/providers/me/requests/" + requestId + "/offer", body)).at("/request/offer/id").asText();
    }

    Api.Reply accept(String customer, String requestId, String offerId) {
        return api.call(token(customer), "POST", "/requests/" + requestId + "/offers/" + offerId + "/accept", null);
    }

    /** Request, offer and acceptance in one go. Returns {requestId, jobId}. */
    String[] job(String customer, String provider, int worker, int price, Integer fee) {
        String requestId = newRequest(customer);
        JsonNode r = ok(accept(customer, requestId, offer(provider, requestId, worker, price, fee)));
        return new String[] {requestId, r.at("/request/job/id").asText()};
    }

    /** One worker step: confirm, on-the-way, arrived, inspection, complete, payment or cancel. */
    Api.Reply step(String worker, String jobId, String action, Object body) {
        return api.call(token(worker), "POST", "/workers/me/jobs/" + jobId + "/" + action, body);
    }

    void steps(String worker, String jobId, String... actions) {
        for (String a : actions) ok(step(worker, jobId, a, null));
    }

    JsonNode request(String customer, String requestId) {
        return ok(api.get(token(customer), "/requests/" + requestId)).get("request");
    }

    /** AVAILABLE, RESERVED, ASSIGNED, BUSY or OFFLINE. */
    String workerStatus(String provider, int worker) {
        return ok(api.get(token(provider), "/providers/me/workers/" + data.at(provider + "/workers/" + worker + "/id").asText())).at("/worker/status").asText();
    }

    static JsonNode ok(Api.Reply r) {
        if (r.status() >= 300) throw new AssertionError("API answered " + r.status() + ": " + r.body());
        return r.data();
    }
}
