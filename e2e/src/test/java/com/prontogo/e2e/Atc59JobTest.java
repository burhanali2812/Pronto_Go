package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.WebDriver;

import java.util.List;

import static com.prontogo.e2e.Api.json;
import static com.prontogo.e2e.Atc.Kind.EXCEPTION;
import static com.prontogo.e2e.Atc.Kind.NEGATIVE;
import static com.prontogo.e2e.Atc.Kind.POSITIVE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** One fixed-price job from "Worker assigned" to "Paid", seen by the customer and the worker together. */
class Atc59JobTest extends MarketTest {
    private static final String WORKER = "/provider/workers/0";
    private WebDriver c;
    private WebDriver w;
    private String requestId;
    private String jobId;

    @BeforeAll
    void start() {
        String[] ids = m.job("/customer", "/provider", 0, 1500, null);
        requestId = ids[0];
        jobId = ids[1];
        c = browserOf("/customer");
        w = browserOf(WORKER, 390, 844); // workers use a phone
        moveWorker(2);
    }

    private void moveWorker(double kmNorth) {
        setLocation(w, data.at("/base/latitude").asDouble() + kmNorth / 111.195, data.at("/base/longitude").asDouble());
    }

    private JsonNode job() {
        return m.request("/customer", requestId).get("job");
    }

    private void assertNotReloaded() {
        assertEquals(true, ((JavascriptExecutor) c).executeScript("return window.notReloaded === true"));
    }

    @Test
    @Atc(id = "ATC-59", req = "M3-FE-3", feature = "Tracking view", kind = POSITIVE, objective = "The customer sees one page with all details of the order",
            input = "Open the request after accepting the Rs 1,500 offer", expected = "Provider, worker, status, price and timeline are shown")
    void atc59_trackingView() {
        open(c, "/app/requests/" + requestId);
        waitForText(c, "Your provider");
        ((JavascriptExecutor) c).executeScript("window.notReloaded = true"); // the next tests check that updates arrive without reloading
        screenshot(c, "ATC-59_tracking-view");
        for (String text : List.of("Bilal Plumbing Works", "Imran Ali", "Worker assigned", "Rs 1,500", "Agreed price", "Timeline")) assertTrue(pageHasText(c, text), text);
        actual("Bilal Plumbing Works, Imran Ali, \"Worker assigned\", Rs 1,500 and the timeline shown");
    }

    @Test
    @Atc(id = "ATC-60", req = "M3-FE-2", feature = "Worker job", kind = POSITIVE, objective = "The worker sees and confirms the assigned job; other workers cannot open it",
            input = "Worker opens the job and taps \"Confirm job\"; another worker requests the same job", expected = "Job is confirmed; the other worker gets 404")
    void atc60_confirm() {
        open(w, "/worker");
        waitForText(w, "Your job");
        clickOn(w, "//a[@href='/worker/jobs/" + jobId + "']");
        waitForText(w, "New job for you");
        screenshot(w, "ATC-60_new-job");
        click(w, "Confirm job");
        waitForText(w, "Go to the customer");
        assertFalse(job().get("confirmedAt").isNull());
        assertEquals(404, api.get(m.token("/provider/workers/1"), "/workers/me/jobs/" + jobId).status());
        actual("Job confirmed, next step \"Go to the customer\"; other worker got 404");
    }

    @Test
    @Atc(id = "ATC-61", req = "M3-FE-2", feature = "Job status", kind = EXCEPTION, objective = "A job step cannot be skipped",
            input = "Send \"arrived\" and \"complete\" before \"on the way\"", expected = "Both refused; the status does not change")
    void atc61_skipStep() {
        row("Arrived before setting off", "ASSIGNED to INSPECTION", 409, m.step(WORKER, jobId, "arrived", null).status());
        row("Payment before the work", "ASSIGNED to PAID", 409, m.step(WORKER, jobId, "payment", json("amount", 1500)).status());
        row("Status afterwards", "Job status", "ASSIGNED", job().get("status").asText());
        actual("Both refused with 409; status stayed Worker assigned");
    }

    @Test
    @Atc(id = "ATC-62", req = {"M3-FE-1", "M3-FE-2", "M3-FE-6"}, feature = "Live tracking", kind = POSITIVE, objective = "The customer sees live on a map that the worker is coming",
            input = "Worker taps \"I am on the way\", 2 km from the customer", expected = "Customer page shows the map, both points and 2.0 km without reloading")
    void atc62_onTheWay() {
        click(w, "I am on the way");
        waitForText(w, "Reached the customer?");
        waitForText(c, "Imran Ali is on the way");
        waitForText(c, "2.0 km away");
        waitFor(c).until(x -> x.findElements(By.cssSelector(".leaflet-marker-icon")).size() == 2);
        waitForImages(c, "img.leaflet-marker-icon", 1); // the customer's pin; the worker is a moving dot
        waitForText(w, "The customer can see you on the map");
        screenshot(c, "ATC-62_live-map");
        screenshot(w, "ATC-62_worker");
        assertNotReloaded();
        actual("\"Imran Ali is on the way\", map with 2 points and \"2.0 km away\" appeared without reloading");
    }

    @Test
    @Atc(id = "ATC-63", req = {"M3-FE-1", "M3-FE-6"}, feature = "Live tracking", kind = POSITIVE, objective = "The map follows the worker",
            input = "Worker moves from 2 km to 1.2 km from the customer", expected = "Distance changes to 1.2 km without reloading")
    void atc63_movement() {
        moveWorker(1.2);
        waitForText(c, "1.2 km away");
        screenshot(c, "ATC-63_worker-moved");
        assertNotReloaded();
        actual("Distance changed from 2.0 km to 1.2 km without reloading");
    }

    @Test
    @Atc(id = "ATC-64", req = "M3-FE-4", feature = "Contact", kind = POSITIVE, objective = "Customer and worker side can call each other from the job page",
            input = "Phone link on the customer page and \"Call customer\" on the worker page", expected = "Links open the phone with the correct numbers")
    void atc64_call() {
        String business = c.findElement(By.cssSelector("main a[href^='tel:']")).getAttribute("href");
        String customer = find(w, "//a[normalize-space(.)='Call customer']").getAttribute("href");
        row("Customer calls the business", "Phone link", "tel:+92" + text("/provider/phone").substring(1), business);
        row("Worker calls the customer", "\"Call customer\"", "tel:+92" + text("/customer/phone").substring(1), customer);
        actual("Both links contain the correct number");
    }

    @Test
    @Atc(id = "ATC-65", req = "M3-FE-2", feature = "Cancel job", kind = NEGATIVE, objective = "The customer cannot cancel once the worker is on the way",
            input = "Cancel while the status is \"On the way\"", expected = "No cancel button; the server refuses")
    void atc65_cancelTooLate() {
        assertFalse(hasButton(c, "Cancel job"));
        Api.Reply r = api.call(m.token("/customer"), "POST", "/requests/" + requestId + "/cancel", null);
        assertEquals(409, r.status(), r.message());
        assertEquals("ON_THE_WAY", job().get("status").asText());
        actual("No cancel button; server 409: \"" + r.message() + "\"");
    }

    @Test
    @Atc(id = "ATC-66", req = {"M3-FE-5", "M8-FE-4"}, feature = "Fixed price", kind = NEGATIVE, objective = "A fixed price cannot be changed after inspection",
            input = "Worker arrives and sends a new price of Rs 2,500", expected = "No new-price button; the server refuses; price stays Rs 1,500")
    void atc66_fixedPrice() {
        click(w, "I have arrived");
        waitForText(w, "What did you find?");
        waitForText(c, "Inspecting");
        assertFalse(hasButton(w, "Price is different — enter new price"));
        Api.Reply r = m.step(WORKER, jobId, "inspection", json("findings", List.of("BIGGER_PROBLEM"), "action", "REVISE", "amount", 2500, "reason", "More work"));
        assertEquals(400, r.status(), r.message());
        assertEquals(1500, job().get("agreedPrice").asInt());
        actual("No button; server 400: \"" + r.message() + "\"; price Rs 1,500");
    }

    @Test
    @Atc(id = "ATC-67", req = "M3-FE-2", feature = "Job status", kind = POSITIVE, objective = "The customer sees live that the work has started",
            input = "Worker taps \"Problem as described\" and \"Start work at Rs 1,500\"", expected = "Customer page changes to \"Work in progress\" without reloading")
    void atc67_startWork() {
        click(w, "Problem as described");
        screenshot(w, "ATC-67_inspection");
        click(w, "Start work at Rs 1,500");
        waitForText(w, "Work done? Take a photo");
        waitForText(c, "Work in progress");
        assertNotReloaded();
        actual("Customer page changed to \"Work in progress\" without reloading");
    }

    @Test
    @Atc(id = "ATC-68", req = "M3-FE-2", feature = "Finish work", kind = NEGATIVE, objective = "Work can be finished only with a photo",
            input = "Finish without a photo, then add 1 photo and finish", expected = "Refused without a photo, accepted with a photo; the customer sees the photo")
    void atc68_photo() {
        Api.Reply r = m.step(WORKER, jobId, "complete", null);
        assertEquals(400, r.status(), r.message());
        assertFalse(find(w, "//button[normalize-space(.)='Work finished']").isEnabled());
        chooseFile(w, 0, TestImages.problemPhoto());
        click(w, "Work finished");
        waitForText(w, "Collect Rs 1,500 in cash");
        waitForText(c, "Finished work photos");
        assertTrue(pageHasText(c, "Work finished — payment due"));
        screenshot(w, "ATC-68_collect-payment");
        actual("Without photo 400: \"" + r.message() + "\"; with photo finished and shown to the customer");
    }

    @Test
    @Atc(id = "ATC-69", req = "M8-FE-6", feature = "Cash payment", kind = NEGATIVE, objective = "Only the agreed amount can be recorded as paid",
            input = "Record Rs 1,400, then Rs 1,500", expected = "Rs 1,400 is refused; Rs 1,500 is recorded and shown to the customer")
    void atc69_payment() {
        Api.Reply r = m.step(WORKER, jobId, "payment", json("amount", 1400));
        row("Amount is Rs 100 too low", "1400", 400, r.status());
        click(w, "I received Rs 1,500");
        acceptQuestion(w);
        waitForText(w, "Job done");
        waitForText(c, "Paid in cash");
        row("Agreed amount", "1500", 1500, job().get("amountPaid").asInt());
        screenshot(c, "ATC-69_paid");
        actual("1,400 refused: \"" + r.message() + "\"; 1,500 recorded, customer sees \"Paid in cash Rs 1,500\"");
    }

    @Test
    @Atc(id = "ATC-70", req = "M3-FE-7", feature = "Order history", kind = POSITIVE, objective = "A finished order stays in Past with its full tracking history",
            input = "Open Past, then the finished order, in a new session", expected = "Order is listed with every step; the worker is Available again")
    void atc70_history() {
        WebDriver later = browserOf("/customer");
        open(later, "/app/requests");
        clickOn(later, "//button[@role='tab' and starts-with(normalize-space(.),'Past')]");
        clickOn(later, "//a[@href='/app/requests/" + requestId + "']");
        waitForText(later, "Timeline");
        ((JavascriptExecutor) later).executeScript("[...document.querySelectorAll('h2')].find((h) => h.textContent === 'Timeline').scrollIntoView()");
        screenshot(later, "ATC-70_history");
        List<String> steps = job().get("history").findValuesAsText("toStatus");
        assertEquals(List.of("ASSIGNED", "ON_THE_WAY", "INSPECTION", "IN_PROGRESS", "COMPLETED", "PAID"), steps.stream().distinct().toList());
        assertEquals("AVAILABLE", m.workerStatus("/provider", 0));
        actual("Listed under Past with all 6 steps from Assigned to Paid; worker Available");
    }
}
