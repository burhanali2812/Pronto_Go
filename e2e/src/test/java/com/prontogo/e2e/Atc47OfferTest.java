package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.WebDriver;

import java.util.List;
import java.util.stream.Stream;

import static com.prontogo.e2e.Api.json;
import static com.prontogo.e2e.Api.request;
import static com.prontogo.e2e.Atc.Kind.BOUNDARY;
import static com.prontogo.e2e.Atc.Kind.EXCEPTION;
import static com.prontogo.e2e.Atc.Kind.NEGATIVE;
import static com.prontogo.e2e.Atc.Kind.POSITIVE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Worker reservation, offers, the 59-second timer and the customer's decision. */
class Atc47OfferTest extends MarketTest {
    private WebDriver c;
    private WebDriver p;

    @BeforeAll
    void start() {
        c = browserOf("/customer");
        p = browserOf("/provider");
    }

    @AfterEach
    void cancel() {
        m.cancelRequests();
    }

    private JsonNode providerRequest(String provider, String id) {
        return Market.ok(api.get(m.token(provider), "/providers/me/requests/" + id)).get("request");
    }

    /** Opens the request and marks the page, so a test can prove that it was updated without reloading. */
    private void watch(WebDriver d, String path) {
        open(d, path);
        waitForText(d, "Request details");
        ((JavascriptExecutor) d).executeScript("window.notReloaded = true");
    }

    private void assertNotReloaded(WebDriver d) {
        assertEquals(true, ((JavascriptExecutor) d).executeScript("return window.notReloaded === true"));
    }

    @Test
    @Atc(id = "ATC-47", req = {"M5-FE-3", "M5-FE-4"}, feature = "Worker selection", kind = POSITIVE, objective = "The provider can choose only from available workers",
            input = "Team: Imran Ali and Kashif Mehmood available, Nadeem Akhtar off duty", expected = "Imran Ali and Kashif Mehmood are listed, Nadeem Akhtar is not")
    void atc47_availableWorkers() {
        String id = m.newRequest("/customer");
        open(p, "/provider/requests/" + id);
        waitForText(p, "Imran Ali");
        screenshot(p, "ATC-47_choose-worker");
        assertTrue(pageHasText(p, "Kashif Mehmood"));
        assertFalse(pageHasText(p, "Nadeem Akhtar"));
        actual("Imran Ali and Kashif Mehmood listed; Nadeem Akhtar (off duty) not listed");
    }

    @Test
    @Atc(id = "ATC-48", req = "M5-FE-6", feature = "Send offer", kind = NEGATIVE, objective = "An offer without a reserved worker is refused",
            input = "Send an offer of Rs 1,500 without choosing a worker", expected = "409; no offer is created")
    void atc48_noReservation() {
        String id = m.newRequest("/customer");
        Api.Reply r = api.call(m.token("/provider"), "POST", "/providers/me/requests/" + id + "/offer", json("priceAmount", 1500, "arrivalMinutes", 30));
        assertEquals(409, r.status(), r.message());
        assertEquals(0, m.request("/customer", id).at("/activity/offersReceived").asInt());
        actual("409 \"" + r.message() + "\"; 0 offers");
    }

    @Test
    @Atc(id = "ATC-49", req = "M5-FE-6", feature = "Send offer", kind = BOUNDARY, objective = "The lowest offer price is Rs 100",
            input = "Price 99, then 100", expected = "99 is refused, 100 is accepted")
    void atc49_price() {
        String id = m.newRequest("/customer");
        Market.ok(m.reserve("/provider", id, 0));
        open(p, "/provider/requests/" + id);
        waitForText(p, "Your offer");
        type(p, "Price (Rs)", "99");
        click(p, "Send offer");
        waitForText(p, "Enter a price from Rs 100");
        screenshot(p, "ATC-49_price-too-low");
        String offer = "/providers/me/requests/" + id + "/offer";
        row("Price of Rs 99", "99", 400, api.call(m.token("/provider"), "POST", offer, json("priceAmount", 99, "arrivalMinutes", 30)).status());
        type(p, "Price (Rs)", "100");
        click(p, "Send offer");
        waitForText(p, "Offer sent");
        row("Price of Rs 100", "100", "PENDING", providerRequest("/provider", id).at("/offer/status").asText());
        actual("99: \"Enter a price from Rs 100\" and 400 from the server; 100: offer sent");
    }

    @Test
    @Atc(id = "ATC-50", req = "M5-FE-5", feature = "Worker reservation", kind = NEGATIVE, objective = "A reserved worker cannot be reserved for another request",
            input = "Reserve Imran Ali for request A, then for request B", expected = "Request B is refused; the worker stays reserved for A")
    void atc50_reservedWorker() {
        String a = m.newRequest("/customer");
        String b = m.newRequest("/customer2");
        Market.ok(m.reserve("/provider", a, 0));
        Api.Reply r = m.reserve("/provider", b, 0);
        assertEquals(409, r.status(), r.message());
        assertEquals("RESERVED", m.workerStatus("/provider", 0));
        actual("409 \"" + r.message() + "\"; worker status Reserved");
    }

    @Test
    @Atc(id = "ATC-51", req = "M5-FE-5", feature = "Worker reservation", kind = EXCEPTION, objective = "Two reservations of one worker at the same moment give only one reservation",
            input = "Imran Ali reserved for two requests with simultaneous calls", expected = "One call succeeds, the other is refused")
    void atc51_simultaneousReservation() {
        String a = m.newRequest("/customer");
        String b = m.newRequest("/customer2");
        var body = json("workerId", text("/provider/workers/0/id"));
        List<Api.Reply> r = api.together(request(m.token("/provider"), "POST", "/providers/me/requests/" + a + "/reservation", body), request(m.token("/provider"), "POST", "/providers/me/requests/" + b + "/reservation", body));
        assertEquals(1, r.stream().filter(x -> x.status() < 300).count());
        assertEquals(1, r.stream().filter(x -> x.status() == 409).count());
        assertEquals(1, Stream.of(a, b).filter(id -> providerRequest("/provider", id).hasNonNull("reservation")).count());
        actual("One call succeeded, the other got 409; exactly 1 reservation saved");
    }

    @Test
    @Atc(id = "ATC-52", req = {"M2-FE-3", "M5-FE-4", "M5-FE-6"}, feature = "Send offer", kind = POSITIVE, objective = "An offer reaches the customer live with a 59-second timer",
            input = "Provider chooses Imran Ali, Fixed price 1500, sends; customer page is open", expected = "The offer appears on the customer page without reloading, with 59 seconds or less to decide")
    void atc52_offerLive() {
        String id = m.newRequest("/customer");
        watch(c, "/app/requests/" + id);
        open(p, "/provider/requests/" + id);
        clickOn(p, "//button[@role='radio' and contains(., 'Imran Ali')]");
        click(p, "Continue with this worker");
        waitForText(p, "Your offer");
        type(p, "Price (Rs)", "1500");
        screenshot(p, "ATC-52_offer-form");
        click(p, "Send offer");
        waitForText(p, "Offer sent");
        waitForText(c, "Offers (1)");
        String label = find(c, "//*[contains(@aria-label, 'seconds left to decide')]").getAttribute("aria-label");
        int seconds = Integer.parseInt(label.split(" ")[0]);
        screenshot(c, "ATC-52_offer-received");
        assertTrue(seconds > 30 && seconds <= 59, label);
        assertTrue(pageHasText(c, "Rs 1,500") && pageHasText(c, "Bilal Plumbing Works"));
        assertNotReloaded(c);
        actual("Offer of Rs 1,500 appeared without reloading with " + label);
    }

    @Test
    @Atc(id = "ATC-53", req = "M2-FE-3", feature = "Compare offers", kind = POSITIVE, objective = "The customer can compare offers from several providers",
            input = "Offers of Rs 1,500 and Rs 1,200 from two providers", expected = "Both offers are shown; the Rs 1,200 offer is marked \"Lowest price\"")
    void atc53_twoOffers() {
        String id = m.newRequest("/customer");
        watch(c, "/app/requests/" + id);
        m.offer("/provider", id, 0, 1500, null);
        m.offer("/provider2", id, 0, 1200, null);
        waitForText(c, "Offers (2)");
        screenshot(c, "ATC-53_two-offers");
        String cheapest = find(c, "//li[.//*[normalize-space(.)='Lowest price']]").getText();
        assertTrue(cheapest.contains("Usman Pipe Masters") && cheapest.contains("Rs 1,200"), cheapest);
        assertNotReloaded(c);
        actual("2 offers shown; \"Lowest price\" on Usman Pipe Masters, Rs 1,200");
    }

    @Test
    @Atc(id = "ATC-54", req = {"M2-FE-4", "M5-FE-7", "M5-FE-8"}, feature = "Reject offer", kind = POSITIVE, objective = "Rejecting an offer releases the worker",
            input = "Customer taps \"Reject\" and confirms", expected = "Offer is removed, status Rejected, worker is Available again")
    void atc54_reject() {
        String id = m.newRequest("/customer");
        m.offer("/provider", id, 0, 1500, null);
        row("Worker while the offer is open", "Imran Ali", "RESERVED", m.workerStatus("/provider", 0));
        open(c, "/app/requests/" + id);
        click(c, "Reject");
        acceptQuestion(c);
        waitForNoText(c, "Offers (1)");
        row("Offer after the customer rejects", "Offer status", "REJECTED", providerRequest("/provider", id).at("/offer/status").asText());
        row("Worker after the rejection", "Imran Ali", "AVAILABLE", m.workerStatus("/provider", 0));
        actual("Offer Rejected and removed from the page; worker changed from Reserved to Available");
    }

    @Test
    @Atc(id = "ATC-55", req = {"M2-FE-6", "M5-FE-8"}, feature = "Withdraw offer", kind = POSITIVE, objective = "A withdrawn offer disappears for the customer and releases the worker",
            input = "Provider taps \"Withdraw offer\" and confirms", expected = "Offer leaves the customer page live; worker is Available again")
    void atc55_withdraw() {
        String id = m.newRequest("/customer");
        watch(c, "/app/requests/" + id);
        m.offer("/provider", id, 0, 1500, null);
        waitForText(c, "Offers (1)");
        open(p, "/provider/requests/" + id);
        click(p, "Withdraw offer");
        acceptQuestion(p);
        waitForText(p, "Your last offer was withdrawn");
        waitForNoText(c, "Offers (1)");
        assertNotReloaded(c);
        assertEquals("AVAILABLE", m.workerStatus("/provider", 0));
        actual("Offer removed from the customer page live; worker Available");
    }

    @Test
    @Atc(id = "ATC-56", req = {"M2-FE-4", "M2-FE-6", "M5-FE-7", "M5-FE-8"}, feature = "Offer expiry", kind = BOUNDARY, objective = "An offer that is not answered in 59 seconds expires and cannot be accepted",
            input = "Wait until the 59-second timer ends, then accept", expected = "Offer is Expired, accepting is refused, worker is Available again")
    void atc56_expiry() {
        String id = m.newRequest("/customer");
        String offer = m.offer("/provider", id, 0, 1500, null);
        open(c, "/app/requests/" + id);
        waitForText(c, "Offers (1)"); // still visible while the time runs
        eventually("the offer expires", 90, () -> providerRequest("/provider", id).at("/offer/status").asText().equals("EXPIRED"));
        waitForNoText(c, "Bilal Plumbing Works");
        Api.Reply late = m.accept("/customer", id, offer);
        assertEquals(409, late.status(), late.message());
        assertEquals("AVAILABLE", m.workerStatus("/provider", 0));
        actual("Offer Expired and removed; late accept: 409 \"" + late.message() + "\"; worker Available");
    }

    @Test
    @Atc(id = "ATC-57", req = {"M2-FE-5", "M5-FE-7"}, feature = "Accept offer", kind = EXCEPTION, objective = "Two offers accepted at the same moment create only one job",
            input = "Accept the offers of two providers with simultaneous calls", expected = "One accept succeeds; one job exists; the other worker is released")
    void atc57_simultaneousAccept() {
        String id = m.newRequest("/customer");
        String o1 = m.offer("/provider", id, 0, 1500, null);
        String o2 = m.offer("/provider2", id, 0, 1200, null);
        String token = m.token("/customer");
        List<Api.Reply> r = api.together(request(token, "POST", "/requests/" + id + "/offers/" + o1 + "/accept", null), request(token, "POST", "/requests/" + id + "/offers/" + o2 + "/accept", null));
        assertEquals(1, r.stream().filter(x -> x.status() < 300).count());
        assertEquals(1, r.stream().filter(x -> x.status() == 409).count());
        long jobs = Stream.of("/provider", "/provider2").filter(x -> providerRequest(x, id).hasNonNull("job")).count();
        assertEquals(1, jobs);
        List<String> workers = Stream.of("/provider", "/provider2").map(x -> m.workerStatus(x, 0)).sorted().toList();
        assertEquals(List.of("ASSIGNED", "AVAILABLE"), workers);
        actual("One accept succeeded, the other got 409; 1 job; one worker Assigned, the other Available");
    }

    @Test
    @Atc(id = "ATC-58", req = {"M2-FE-4", "M2-FE-5", "M5-FE-7", "M5-FE-9"}, feature = "Accept offer", kind = POSITIVE, objective = "Accepting an offer creates the job and assigns the worker",
            input = "Customer taps \"Accept\" on the Rs 1,500 offer", expected = "Job is created, worker is Assigned, the provider page is updated live")
    void atc58_accept() {
        String id = m.newRequest("/customer");
        m.offer("/provider", id, 0, 1500, null);
        open(p, "/provider/requests/" + id);
        waitForText(p, "Offer sent");
        open(c, "/app/requests/" + id);
        click(c, "Accept");
        waitForText(c, "Your provider");
        screenshot(c, "ATC-58_provider-assigned");
        waitForText(p, "Offer accepted");
        assertTrue(pageHasText(c, "Worker assigned"));
        assertTrue(c.findElements(By.xpath("//button[normalize-space(.)='Accept']")).isEmpty());
        assertEquals("ASSIGNED", m.workerStatus("/provider", 0));
        open(p, "/provider/workers");
        waitForText(p, "Assigned");
        screenshot(p, "ATC-58_worker-status");
        actual("Job created; worker Imran Ali Assigned; provider page showed \"Offer accepted\" live");
    }
}
