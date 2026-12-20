package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.WebDriver;

import java.time.Duration;
import java.time.Instant;

import static com.prontogo.e2e.Api.json;
import static com.prontogo.e2e.Atc.Kind.BOUNDARY;
import static com.prontogo.e2e.Atc.Kind.NEGATIVE;
import static com.prontogo.e2e.Atc.Kind.POSITIVE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Cancelled jobs, penalties, suspension and customer reports (default penalty settings). */
class Atc88PenaltyTest extends MarketTest {
    private static final String WORKER = "/provider/workers/0";

    @AfterEach
    void cancel() {
        m.cancelRequests();
    }

    private JsonNode standing(String provider) {
        return Market.ok(api.get(m.token(provider), "/providers/me/penalties")).get("standing");
    }

    @Test
    @Atc(id = "ATC-88", req = "M6-FE-3", feature = "Cancellation penalty", kind = POSITIVE, objective = "When the worker cancels an accepted job the business gets a Rs 200 penalty",
            input = "Worker is on the way, taps \"I can't do this job\", reason: Worker is not available", expected = "Job is cancelled, customer is told live, Rs 200 is added, worker is Available")
    void atc88_cancellation() {
        String[] ids = m.job("/customer", "/provider", 0, 1500, null);
        m.steps(WORKER, ids[1], "confirm", "on-the-way");
        WebDriver c = browserOf("/customer");
        open(c, "/app/requests/" + ids[0]);
        waitForText(c, "Imran Ali is on the way");
        WebDriver w = browserOf(WORKER, 390, 844);
        open(w, "/worker/jobs/" + ids[1]);
        click(w, "I can't do this job");
        clickInDialog(w, "Worker is not available");
        screenshot(w, "ATC-88_worker-cancels");
        clickInDialog(w, "Cancel job");
        long sent = System.nanoTime();
        eventually("the customer page shows the cancellation", 90, () -> pageHasText(c, "The worker cancelled this job"));
        long seconds = Math.round((System.nanoTime() - sent) / 1e9);
        waitForText(c, "Send again");
        screenshot(c, "ATC-88_customer-told");
        row("Request status", "After the cancellation", "CANCELLED", m.request("/customer", ids[0]).get("status").asText());
        row("Unpaid dues of the business", "1st cancellation", 200, standing("/provider").get("dues").asInt());
        row("Worker status", "Imran Ali", "AVAILABLE", m.workerStatus("/provider", 0));
        actual("Job cancelled, customer page changed without reloading after " + seconds + " s, dues Rs 200, worker Available");
    }

    @Test
    @Atc(id = "ATC-89", req = "M6-FE-3", feature = "Repeated cancellations", kind = BOUNDARY, objective = "The 3rd cancellation in 30 days adds Rs 1,000 and suspends the business for 3 days",
            input = "2nd and 3rd cancelled job of the business from ATC-88", expected = "After 2: Rs 400, not suspended. After 3: Rs 1,600, suspended, cannot go online")
    void atc89_suspension() {
        for (int n = 2; n <= 3; n++) {
            String[] ids = m.job("/customer", "/provider", 0, 1500, null);
            Market.ok(api.call(m.token("/provider"), "POST", "/providers/me/jobs/" + ids[1] + "/cancel", json("reason", "WORKER_UNAVAILABLE")));
            JsonNode s = standing("/provider");
            row("Dues after cancellation " + n, n + " cancellations", n == 2 ? 400 : 1600, s.get("dues").asInt());
            row("Suspended after cancellation " + n, n + " cancellations", n == 3, s.hasNonNull("suspendedUntil"));
        }
        long hours = Duration.between(Instant.now(), Instant.parse(standing("/provider").get("suspendedUntil").asText())).toHours();
        assertTrue(hours >= 71 && hours <= 72, hours + " hours");
        Api.Reply online = api.call(m.token("/provider"), "PATCH", "/providers/me/online", json("isOnline", true));
        row("Go online while suspended", "isOnline = true", 403, online.status());
        WebDriver p = browserOf("/provider");
        open(p, "/provider/penalties");
        waitForText(p, "Your business is suspended until");
        screenshot(p, "ATC-89_suspended");
        actual("Dues Rs 400, then Rs 1,600 with a 3-day suspension; going online refused with 403");
    }

    @Test
    @Atc(id = "ATC-90", req = "M6-FE-3", feature = "Admin penalty", kind = NEGATIVE, objective = "The admin must explain a manual penalty",
            input = "Amount 500 with explanation \"bad\", then \"Asked the customer for extra money\"", expected = "Short explanation is refused; the second penalty is added to the dues")
    void atc90_manualPenalty() {
        WebDriver a = browserOf("/admin");
        open(a, "/admin/providers/" + text("/provider2/profileId"));
        click(a, "Add penalty");
        type(a, "Amount (Rs)", "500");
        type(a, "Explain the penalty (the business sees this)", "bad");
        click(a, "Add penalty");
        waitForText(a, "Explain the penalty so the business understands it");
        assertEquals(0, standing("/provider2").get("dues").asInt());
        type(a, "Explain the penalty (the business sees this)", "Asked the customer for extra money");
        click(a, "Add penalty");
        waitForNoText(a, "Amount (Rs)");
        waitForText(a, "Asked the customer for extra money");
        screenshot(a, "ATC-90_penalty-added");
        assertEquals(500, standing("/provider2").get("dues").asInt());
        actual("\"Explain the penalty so the business understands it\"; then dues Rs 500");
    }

    @Test
    @Atc(id = "ATC-91", req = "M6-FE-3", feature = "Problem report", kind = POSITIVE, objective = "A customer's report about a job reaches the admin",
            input = "Report a problem: \"Asked for more money than agreed\"; the same job reported again", expected = "Report is saved once and shown to the admin")
    void atc91_report() {
        String[] ids = m.job("/customer2", "/provider2", 0, 1500, null);
        WebDriver c = browserOf("/customer2");
        open(c, "/app/requests/" + ids[0]);
        click(c, "Report a problem");
        clickInDialog(c, "Asked for more money than agreed");
        screenshot(c, "ATC-91_report");
        clickInDialog(c, "Send report");
        waitForText(c, "You reported: Asked for more money than agreed");
        Api.Reply again = api.call(m.token("/customer2"), "POST", "/requests/" + ids[0] + "/report", json("reason", "NO_SHOW"));
        assertEquals(409, again.status(), again.message());
        String reportId = null;
        for (JsonNode r : Market.ok(api.get(m.token("/admin"), "/admin/reports")).get("reports")) if (r.get("jobId").asText().equals(ids[1])) reportId = r.get("id").asText();
        WebDriver a = browserOf("/admin");
        open(a, "/admin/reports/" + reportId);
        waitForText(a, "Usman Pipe Masters");
        assertTrue(pageHasText(a, "Asked for more money than agreed"));
        screenshot(a, "ATC-91_admin");
        actual("Report saved and shown on the admin page; second report refused (409)");
    }
}
