package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.WebDriver;

import java.util.List;

import static com.prontogo.e2e.Api.json;
import static com.prontogo.e2e.Atc.Kind.BOUNDARY;
import static com.prontogo.e2e.Atc.Kind.EXCEPTION;
import static com.prontogo.e2e.Atc.Kind.NEGATIVE;
import static com.prontogo.e2e.Atc.Kind.POSITIVE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Variable price: estimate, inspection, new price and the customer's approval or refusal. */
class Atc71PricingTest extends MarketTest {
    private static final String WORKER = "/provider/workers/0";
    private WebDriver c;
    private WebDriver w;
    private String requestId;
    private String jobId;

    @BeforeAll
    void start() {
        requestId = m.newRequest("/customer");
        c = browserOf("/customer");
        w = browserOf(WORKER, 390, 844);
    }

    private JsonNode job() {
        return m.request("/customer", requestId).get("job");
    }

    private static Object newPrice(Integer amount, String reason) {
        var body = json("findings", List.of("NEEDS_PARTS"), "action", "REVISE");
        if (amount != null) body.put("amount", amount);
        if (reason != null) body.put("reason", reason);
        return body;
    }

    @Test
    @Atc(id = "ATC-71", req = {"M3-FE-5", "M8-FE-1"}, feature = "Estimate offer", kind = NEGATIVE, objective = "An estimate cannot be sent without an inspection fee",
            input = "Price type: Estimate, price 1500, fee empty; then fee 300", expected = "Refused without a fee, sent with a fee")
    void atc71_feeRequired() {
        Market.ok(m.reserve("/provider", requestId, 0));
        WebDriver p = browserOf("/provider");
        open(p, "/provider/requests/" + requestId);
        click(p, "Estimate (set after inspection)");
        type(p, "Estimated price (Rs)", "1500");
        click(p, "Send offer");
        waitForText(p, "Enter a fee from Rs 0");
        screenshot(p, "ATC-71_fee-required");
        Api.Reply r = api.call(m.token("/provider"), "POST", "/providers/me/requests/" + requestId + "/offer", json("priceAmount", 1500, "arrivalMinutes", 30, "priceType", "ESTIMATE"));
        assertEquals(400, r.status());
        type(p, "Inspection fee (Rs)", "300");
        click(p, "Send offer");
        waitForText(p, "Offer sent");
        actual("Without fee: \"Enter a fee from Rs 0…\" and 400; with fee 300: offer sent");
    }

    @Test
    @Atc(id = "ATC-72", req = {"M3-FE-5", "M8-FE-1", "M8-FE-6"}, feature = "Price before start", kind = POSITIVE, objective = "The customer sees the estimate and the inspection fee before the work starts",
            input = "Open the estimate offer, accept it and open the job", expected = "Estimate Rs 1,500 and inspection fee Rs 300 are shown in the offer and on the job")
    void atc72_priceShown() {
        open(c, "/app/requests/" + requestId);
        waitForText(c, "Estimate — final price after inspection, needs your approval. Inspection fee Rs 300 if you decline.");
        screenshot(c, "ATC-72_estimate-offer");
        click(c, "Accept");
        waitForText(c, "Your provider");
        assertTrue(pageHasText(c, "Estimate in offer") && pageHasText(c, "Inspection fee (only if work is not done)") && pageHasText(c, "Rs 300"));
        jobId = job().get("id").asText();
        ((JavascriptExecutor) c).executeScript("window.notReloaded = true");
        actual("Estimate Rs 1,500 and inspection fee Rs 300 shown in the offer and on the job page");
    }

    @Test
    @Atc(id = "ATC-73", req = "M8-FE-1", feature = "New price", kind = BOUNDARY, objective = "A new price needs a reason and at least Rs 100",
            input = "New price without a reason; new price of Rs 99", expected = "Both refused; the estimate stays")
    void atc73_invalidPrice() {
        m.steps(WORKER, jobId, "confirm", "on-the-way", "arrived");
        Api.Reply noReason = m.step(WORKER, jobId, "inspection", newPrice(2500, null));
        row("No reason", "2500, reason empty", "400 Tell the customer why the price changed", noReason.status() + " " + noReason.fieldError("reason"));
        Api.Reply low = m.step(WORKER, jobId, "inspection", newPrice(99, "Pipe is broken"));
        row("Price below the limit", "99", "400 Price must be at least Rs 100", low.status() + " " + low.fieldError("amount"));
        row("Price afterwards", "Agreed price", 1500, job().get("agreedPrice").asInt());
        actual("Both refused with 400; price stayed Rs 1,500");
    }

    @Test
    @Atc(id = "ATC-74", req = {"M8-FE-1", "M8-FE-2"}, feature = "New price", kind = POSITIVE, objective = "Work is locked until the customer answers the new price",
            input = "Worker sends Rs 2,500 (\"Pipe is broken, needs replacing\") and tries to start", expected = "Customer sees the new price live; starting work is refused")
    void atc74_workLocked() {
        open(w, "/worker/jobs/" + jobId);
        click(w, "Needs new parts");
        click(w, "Price is different — enter new price");
        type(w, "New price (Rs)", "2500");
        type(w, "Why? (the customer will read this)", "Pipe is broken, needs replacing");
        screenshot(w, "ATC-74_new-price");
        click(w, "Send new price to customer");
        waitForText(w, "Waiting for the customer");
        waitForText(c, "New price after inspection");
        screenshot(c, "ATC-74_approval");
        assertTrue(pageHasText(c, "Pipe is broken, needs replacing") && hasButton(c, "Approve Rs 2,500"));
        assertEquals(true, ((JavascriptExecutor) c).executeScript("return window.notReloaded === true"));
        Api.Reply start = m.step(WORKER, jobId, "inspection", json("findings", List.of("NEEDS_PARTS"), "action", "CONTINUE"));
        assertEquals(409, start.status(), start.message());
        assertEquals("PRICE_APPROVAL_PENDING", job().get("status").asText());
        actual("Customer saw Rs 2,500 and the reason live; starting work refused with 409");
    }

    @Test
    @Atc(id = "ATC-75", req = {"M8-FE-2", "M8-FE-3"}, feature = "Approve price", kind = POSITIVE, objective = "After approval the new price is saved and the work starts",
            input = "Customer taps \"Approve Rs 2,500\" and confirms", expected = "Agreed price is Rs 2,500; the worker page changes live to the work step")
    void atc75_approve() {
        click(c, "Approve Rs 2,500");
        acceptQuestion(c);
        waitForText(w, "Work done? Take a photo");
        waitForText(c, "Approved new price");
        JsonNode j = job();
        row("Saved agreed price", "jobs.agreed_price", 2500, j.get("agreedPrice").asInt());
        row("Price history", "Rs 2,500", "APPROVED", j.at("/priceRevisions/0/status").asText());
        row("Job status", "After approval", "IN_PROGRESS", j.get("status").asText());
        actual("Agreed price Rs 2,500 saved as Approved; worker page changed live to the work step");
    }

    @Test
    @Atc(id = "ATC-76", req = "M8-FE-4", feature = "Price lock", kind = EXCEPTION, objective = "The price cannot be changed after the work has started",
            input = "Worker sends Rs 4,000 while the status is \"Work in progress\"", expected = "Refused; price stays Rs 2,500")
    void atc76_priceLocked() {
        Api.Reply r = m.step(WORKER, jobId, "inspection", newPrice(4000, "More parts"));
        assertEquals(409, r.status(), r.message());
        assertEquals(2500, job().get("agreedPrice").asInt());
        actual("409 \"" + r.message() + "\"; price Rs 2,500");
    }

    @Test
    @Atc(id = "ATC-77", req = {"M8-FE-3", "M8-FE-5", "M8-FE-6"}, feature = "Price and order", kind = POSITIVE, objective = "All users see the same agreed price for the same order and this amount is paid",
            input = "Same job read by customer, provider and worker; finish and pay", expected = "One job ID with Rs 2,500 for all; Rs 2,500 recorded as paid")
    void atc77_samePrice() {
        JsonNode customer = job();
        JsonNode provider = Market.ok(api.get(m.token("/provider"), "/providers/me/jobs/" + jobId)).get("job");
        JsonNode worker = Market.ok(api.get(m.token(WORKER), "/workers/me/jobs/" + jobId)).get("job");
        row("Customer view", "Job ID and agreed price", jobId + " / 2500", customer.get("id").asText() + " / " + customer.get("agreedPrice").asInt());
        row("Provider view", "Job ID and agreed price", jobId + " / 2500", provider.get("id").asText() + " / " + provider.get("agreedPrice").asInt());
        row("Worker view", "Job ID and agreed price", jobId + " / 2500", worker.get("id").asText() + " / " + worker.get("agreedPrice").asInt());
        Market.ok(api.upload(m.token(WORKER), "/workers/me/jobs/" + jobId + "/photos", "file", TestImages.problemPhoto(), "image/jpeg"));
        Market.ok(m.step(WORKER, jobId, "complete", null));
        Market.ok(m.step(WORKER, jobId, "payment", json("amount", 2500)));
        row("Amount paid", "jobs.amount_paid", 2500, job().get("amountPaid").asInt());
        waitForText(c, "Paid in cash");
        ((JavascriptExecutor) c).executeScript("[...document.querySelectorAll('h2')].find((h) => h.textContent === 'Price').scrollIntoView({block:'center'})");
        screenshot(c, "ATC-77_price-summary");
        actual("Same job ID and Rs 2,500 for customer, provider and worker; Rs 2,500 paid");
    }

    @Test
    @Atc(id = "ATC-78", req = {"M8-FE-2", "M8-FE-6"}, feature = "Decline price", kind = NEGATIVE, objective = "When the new price is declined no work is done and only the inspection fee is paid",
            input = "Customer taps \"Decline\" and confirms; payments of Rs 1,500 and Rs 300", expected = "Job closes as Inspection only; only Rs 300 is accepted")
    void atc78_decline() {
        String worker = "/provider2/workers/0";
        String[] ids = m.job("/customer2", "/provider2", 0, 1500, 300);
        m.steps(worker, ids[1], "confirm", "on-the-way", "arrived");
        Market.ok(m.step(worker, ids[1], "inspection", newPrice(2500, "Pipe is broken")));
        WebDriver x = browserOf("/customer2");
        open(x, "/app/requests/" + ids[0]);
        click(x, "Decline");
        acceptQuestion(x);
        waitForText(x, "Inspection only");
        row("Job status after declining", "Job status", "INSPECTION_ONLY", m.request("/customer2", ids[0]).at("/job/status").asText());
        row("Pay the estimate", "1500", 400, m.step(worker, ids[1], "payment", json("amount", 1500)).status());
        row("Pay the inspection fee", "300", 200, m.step(worker, ids[1], "payment", json("amount", 300)).status());
        waitForText(x, "Paid in cash");
        screenshot(x, "ATC-78_inspection-only");
        actual("Job closed as Inspection only; Rs 1,500 refused, Rs 300 recorded");
    }
}
