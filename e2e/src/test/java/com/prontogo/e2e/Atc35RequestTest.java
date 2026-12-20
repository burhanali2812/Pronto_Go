package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.WebDriver;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

import static com.prontogo.e2e.Atc.Kind.BOUNDARY;
import static com.prontogo.e2e.Atc.Kind.EXCEPTION;
import static com.prontogo.e2e.Atc.Kind.NEGATIVE;
import static com.prontogo.e2e.Atc.Kind.POSITIVE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Customer requests: form, photos, broadcast to providers, wider search, cancel and limits. */
class Atc35RequestTest extends MarketTest {
    private static final String PROBLEM = "Kitchen ke sink ka pipe leak ho raha hai";
    private WebDriver c;

    @BeforeAll
    void start() {
        c = browserOf("/customer");
    }

    @AfterEach
    void cancel() {
        m.cancelRequests();
    }

    private void fillProblem(String service, String text) {
        open(c, "/app/request/new");
        waitForText(c, "Step 1 of 3");
        if (service != null) click(c, service);
        type(c, "Describe the problem", text);
    }

    /** The photo uploads in the background; Continue works when it is finished. */
    private void continueTo(int step) {
        eventually("step " + step + " opens", 40, () -> {
            if (pageHasText(c, "Step " + step + " of 3")) return true;
            click(c, "Continue");
            return false;
        });
    }

    private int notified(String customer, String id) {
        return m.request(customer, id).at("/activity/providersNotified").asInt();
    }

    private boolean received(String provider, String requestId) {
        for (JsonNode r : Market.ok(api.get(m.token(provider), "/providers/me/requests")).get("requests")) if (r.get("requestId").asText().equals(requestId)) return true;
        return false;
    }

    @Test
    @Atc(id = "ATC-35", req = "M2-FE-1", feature = "Create request", kind = NEGATIVE, objective = "A request with a too short description is refused",
            input = "Service: Plumbing, Description: Leak", expected = "Field error; the form stays on step 1")
    void atc35_shortDescription() {
        fillProblem("Plumbing", "Leak");
        click(c, "Continue");
        waitForText(c, "Describe the problem in at least 10 characters");
        screenshot(c, "ATC-35_short-description");
        assertTrue(pageHasText(c, "Step 1 of 3"));
        actual("\"Describe the problem in at least 10 characters\"; stayed on step 1");
    }

    @Test
    @Atc(id = "ATC-36", req = "M2-FE-1", feature = "Create request", kind = NEGATIVE, objective = "A request without a service is refused",
            input = "No service chosen, valid description", expected = "\"Choose a service\" error; the form stays on step 1")
    void atc36_noService() {
        fillProblem(null, PROBLEM);
        click(c, "Continue");
        find(c, "//p[normalize-space(.)='Choose a service']");
        assertTrue(pageHasText(c, "Step 1 of 3"));
        actual("\"Choose a service\"; stayed on step 1");
    }

    @Test
    @Atc(id = "ATC-37", req = "M2-FE-1", feature = "Problem photos", kind = NEGATIVE, objective = "A file that is not a photo is refused by the page and by the server",
            input = "note.txt in the form; a text file renamed to photo.jpg sent to the API", expected = "Both refused")
    void atc37_notAPhoto() {
        open(c, "/app/request/new");
        waitForText(c, "Step 1 of 3");
        chooseFile(c, 0, TestImages.notAnImage("note.txt"));
        waitForText(c, "Only JPG, PNG or WebP photos are allowed.");
        Api.Reply r = api.upload(m.token("/customer"), "/requests/images", "file", TestImages.notAnImage("photo.jpg"), "image/jpeg");
        assertEquals(400, r.status(), r.message());
        actual("Page: \"Only JPG, PNG or WebP photos are allowed.\"; server: 400 \"" + r.message() + "\"");
    }

    @Test
    @Atc(id = "ATC-38", req = {"M2-FE-1", "M2-FE-2"}, feature = "Create and broadcast request", kind = POSITIVE, objective = "A request with a photo is sent and broadcast to the matching providers",
            input = "Plumbing, \"" + PROBLEM + "\", 1 photo, saved address, 5 km, 10 min", expected = "Photo is shown on the Review step; request is created; the 2 matching providers are notified")
    void atc38_createRequest() {
        fillProblem("Plumbing", PROBLEM);
        chooseFile(c, 0, TestImages.problemPhoto());
        screenshot(c, "ATC-38_step-1");
        continueTo(2);
        waitForText(c, "How far should we look for providers?");
        screenshot(c, "ATC-38_step-2");
        continueTo(3);
        waitForImages(c, "img[alt='Problem photo']", 1);
        screenshot(c, "ATC-38_step-3");
        click(c, "Send request");
        waitForPath(c, "/app/requests/[0-9a-f-]{36}");
        waitForText(c, "Providers notified");
        String id = path(c).substring("/app/requests/".length());
        m.willCancel("/customer", id);
        screenshot(c, "ATC-38_request-sent");
        JsonNode r = m.request("/customer", id);
        assertEquals("SEARCHING", r.get("status").asText());
        assertEquals(1, r.get("images").size());
        assertEquals(2, r.at("/activity/providersNotified").asInt());
        assertTrue(received("/provider", id));
        actual("Photo shown on the Review step; request created with 1 photo; status \"Finding providers\"; 2 providers notified");
    }

    @Test
    @Atc(id = "ATC-39", req = {"M2-FE-2", "M5-FE-1"}, feature = "Provider matching", kind = NEGATIVE, objective = "Only providers that meet every matching rule receive the request",
            input = "One request; 8 providers, 6 of them break one rule each", expected = "2 matching providers receive it, 6 do not")
    void atc39_eligibility() {
        String id = m.newRequest("/customer");
        String[][] cases = {
                {"/provider", "Verified, online, plumbing, 2 km, worker available", "Received"},
                {"/provider2", "Verified, online, plumbing, 3 km, worker available", "Received"},
                {"/ineligible/notVerified", "Not verified", "Not received"},
                {"/ineligible/offline", "Offline", "Not received"},
                {"/ineligible/otherService", "Offers electrical work only", "Not received"},
                {"/ineligible/noWorker", "No worker available", "Not received"},
                {"/ineligible/tooFar", "8 km away, customer searches 5 km", "Not received"},
                {"/ineligible/smallArea", "4 km away, covers only 3 km", "Not received"}};
        for (String[] k : cases) row(k[1], text(k[0] + "/businessName"), k[2], received(k[0], id) ? "Received" : "Not received");
        assertEquals(2, notified("/customer", id));
        actual("Received by 2 matching providers; not received by the 6 others");
    }

    @Test
    @Atc(id = "ATC-40", req = {"M2-FE-1", "M5-FE-2"}, feature = "Problem photos", kind = NEGATIVE, objective = "A problem photo can be opened only by its customer and the notified providers",
            input = "Photo of one request opened by 5 different users", expected = "200 for the owner and a notified provider, 401 or 404 for others")
    void atc40_photoAccess() {
        String image = Market.ok(api.upload(m.token("/customer"), "/requests/images", "file", TestImages.problemPhoto(), "image/jpeg")).at("/image/id").asText();
        ObjectNode body = m.requestBody();
        body.set("imageIds", Api.JSON.valueToTree(List.of(image)));
        m.newRequest("/customer", body);
        String file = "/requests/images/" + image + "/file";
        row("Customer who sent it", file, 200, api.get(m.token("/customer"), file).status());
        row("Notified provider", file, 200, api.get(m.token("/provider"), file).status());
        row("Provider that was not notified", file, 404, api.get(m.token("/ineligible/otherService"), file).status());
        row("Another customer", file, 404, api.get(m.token("/customer2"), file).status());
        row("Not logged in", file, 401, api.get(null, file).status());
        actual("200 for the owner and the notified provider; 404, 404 and 401 for the others");
    }

    @Test
    @Atc(id = "ATC-41", req = "M5-FE-2", feature = "Request details", kind = POSITIVE, objective = "The provider sees the full request but not the customer's exact address",
            input = "Provider opens the request before making an offer", expected = "Problem, distance and time are shown; address and phone are hidden")
    void atc41_requestDetails() {
        String id = m.newRequest("/customer", m.requestBody().put("description", PROBLEM));
        WebDriver p = browserOf("/provider");
        open(p, "/provider/requests");
        waitForText(p, text("/plumbing/services/0/name"));
        open(p, "/provider/requests/" + id);
        waitForText(p, "Respond to this request");
        screenshot(p, "ATC-41_request-details");
        assertTrue(pageHasText(p, "About 2 km from your shop"));
        assertTrue(pageHasText(p, "As soon as possible"));
        assertFalse(pageHasText(p, "House 12"));
        JsonNode r = Market.ok(api.get(m.token("/provider"), "/providers/me/requests/" + id)).get("request");
        assertEquals(PROBLEM, r.at("/descriptions/original").asText());
        assertFalse(r.toString().contains("House 12") || r.toString().contains(text("/customer/phone").substring(1)), r.toString());
        assertTrue(r.at("/descriptions/urdu").asText().matches("(?s).*[\\u0600-\\u06FF].*"), "Urdu version made by the AI service: " + r.get("descriptions"));
        actual("Problem (also in Urdu script), \"About 2 km\" and \"As soon as possible\" shown; address and phone not sent");
    }

    @Test
    @Atc(id = "ATC-42", req = "M2-FE-2", feature = "Wider search", kind = EXCEPTION, objective = "When nobody is nearby the customer can widen the search of the same request",
            input = "No provider within 5 km; customer taps \"Search 10 km\"", expected = "Message that nobody was found; after widening 2 providers are notified")
    void atc42_widerSearch() {
        ObjectNode body = m.requestBody();
        ((ObjectNode) body.get("location")).put("latitude", data.at("/base/latitude").asDouble() - 5 / 111.32);
        String id = m.newRequest("/customer", body);
        open(c, "/app/requests/" + id);
        waitForText(c, "No available provider was found within 5 km right now.");
        screenshot(c, "ATC-42_nobody-nearby");
        click(c, "Search 10 km");
        waitForNoText(c, "No available provider was found");
        JsonNode r = m.request("/customer", id);
        assertEquals(2, r.at("/activity/providersNotified").asInt());
        assertEquals(10, r.get("radiusKm").asInt());
        assertEquals(id, path(c).substring("/app/requests/".length()));
        actual("\"No available provider was found within 5 km\"; after widening the same request reached 2 providers");
    }

    @Test
    @Atc(id = "ATC-43", req = "M2-FE-1", feature = "Create request", kind = BOUNDARY, objective = "A visit cannot be booked less than 30 minutes ahead",
            input = "Pick a time: now + 10 minutes", expected = "Field error; the form stays on step 2")
    void atc43_tooSoon() {
        fillProblem("Plumbing", PROBLEM);
        continueTo(2);
        click(c, "Pick a time");
        ((JavascriptExecutor) c).executeScript("""
                const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
                set.call(arguments[0], arguments[1]);
                arguments[0].dispatchEvent(new Event('input', { bubbles: true }));
                """, field(c, "Date and time"), LocalDateTime.now().plusMinutes(10).format(DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm")));
        click(c, "Continue");
        waitForText(c, "Choose a time at least 30 minutes from now");
        assertTrue(pageHasText(c, "Step 2 of 3"));
        actual("\"Choose a time at least 30 minutes from now\"; stayed on step 2");
    }

    @Test
    @Atc(id = "ATC-44", req = "M2-FE-1", feature = "Cancel request", kind = POSITIVE, objective = "A cancelled request moves to Past and closes for providers",
            input = "Open request, tap \"Cancel request\" and confirm", expected = "Status Cancelled, listed under Past, no longer open for providers")
    void atc44_cancel() {
        String id = m.newRequest("/customer");
        open(c, "/app/requests/" + id);
        click(c, "Cancel request");
        clickInDialog(c, "Cancel request");
        eventually("request is cancelled", 20, () -> m.request("/customer", id).get("status").asText().equals("CANCELLED"));
        open(c, "/app/requests");
        clickOn(c, "//button[@role='tab' and starts-with(normalize-space(.),'Past')]");
        waitFor(c).until(x -> !x.findElements(By.cssSelector("a[href='/app/requests/" + id + "']")).isEmpty());
        screenshot(c, "ATC-44_past");
        assertFalse(received("/provider", id));
        actual("Status \"Cancelled\", listed under Past, removed from the provider's list");
    }

    @Test
    @Atc(id = "ATC-45", req = "M2-FE-1", feature = "Send again", kind = POSITIVE, objective = "A past request can be sent again without typing it again",
            input = "Cancelled request, tap \"Send again\", then send", expected = "Form is filled in; a new request is created and broadcast")
    void atc45_sendAgain() {
        String old = m.newRequest("/customer", m.requestBody().put("description", "Bathroom tap does not close"));
        m.cancelRequests();
        open(c, "/app/requests/" + old);
        clickOn(c, "//a[normalize-space(.)='Send again']");
        waitForText(c, "We filled this in from your earlier request");
        assertEquals("Bathroom tap does not close", field(c, "Describe the problem").getAttribute("value"));
        continueTo(2);
        continueTo(3);
        click(c, "Send request");
        waitForPath(c, "/app/requests/[0-9a-f-]{36}");
        waitForText(c, "Providers notified");
        String id = path(c).substring("/app/requests/".length());
        m.willCancel("/customer", id);
        assertNotEquals(old, id);
        assertEquals(2, notified("/customer", id));
        actual("Form filled in with the old details; new request sent to 2 providers");
    }

    @Test
    @Atc(id = "ATC-46", req = "M2-FE-7", feature = "Request limit", kind = BOUNDARY, objective = "A customer can have 3 active requests but not 4",
            input = "Send 3 requests, then try a 4th", expected = "3 are accepted; the 4th is refused by the page and by the server")
    void atc46_limit() {
        for (int i = 1; i <= 3; i++) m.newRequest("/customer3");
        Api.Reply fourth = api.call(m.token("/customer3"), "POST", "/requests", m.requestBody());
        assertEquals(409, fourth.status(), fourth.message());
        WebDriver x = browserOf("/customer3");
        open(x, "/app/request/new");
        waitForText(x, "You already have 3 active requests");
        screenshot(x, "ATC-46_limit");
        actual("3 requests accepted; 4th refused (409) and the page shows \"You already have 3 active requests\"");
    }
}
