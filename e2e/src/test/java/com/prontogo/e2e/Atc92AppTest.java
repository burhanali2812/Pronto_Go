package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.Keys;
import org.openqa.selenium.WebDriver;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static com.prontogo.e2e.Api.json;
import static com.prontogo.e2e.Atc.Kind.BOUNDARY;
import static com.prontogo.e2e.Atc.Kind.EXCEPTION;
import static com.prontogo.e2e.Atc.Kind.NEGATIVE;
import static com.prontogo.e2e.Atc.Kind.POSITIVE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Workers, shops, notifications, phone layout and dark mode. */
class Atc92AppTest extends MarketTest {
    @AfterEach
    void cancel() {
        m.cancelRequests();
    }

    @Test
    @Atc(id = "ATC-92", req = "Worker management", feature = "Add worker", kind = NEGATIVE, objective = "A worker cannot be added with a wrong or used mobile number",
            input = "Mobile: 12345; then the number of an existing worker", expected = "Both refused with an error on the mobile number")
    void atc092_workerPhone() {
        WebDriver p = browserOf("/provider");
        open(p, "/provider/workers/new");
        type(p, "Full name", "Ahsan Raza");
        type(p, "Mobile number", "12345");
        click(p, "Add worker");
        waitForText(p, "Enter an 11-digit mobile number starting with 03");
        type(p, "Mobile number", text("/provider/workers/0/phone"));
        click(p, "Add worker");
        waitForText(p, "This phone number is already used by another account");
        screenshot(p, "ATC-92_phone-used");
        actual("\"Enter an 11-digit mobile number…\" and \"This phone number is already used by another account\"");
    }

    @Test
    @Atc(id = "ATC-93", req = "Worker management", feature = "Add worker", kind = POSITIVE, objective = "A new worker can log in with the password given to the provider",
            input = "Name: Ahsan Raza, new mobile number, skill: Plumbing", expected = "Worker is added; login with the shown password opens the worker page")
    void atc093_addWorker() {
        String phone = Atc10AccountTest.newPhone();
        WebDriver p = browserOf("/provider");
        open(p, "/provider/workers/new");
        type(p, "Full name", "Ahsan Raza");
        type(p, "Mobile number", phone);
        click(p, "Add worker");
        waitForText(p, "Login details for Ahsan Raza");
        String password = p.findElement(By.cssSelector("dd.font-mono")).getText();
        WebDriver w = newBrowser(390, 844);
        login(w, phone, password);
        waitForPath(w, "/worker");
        waitForText(w, "Hello, Ahsan");
        screenshot(w, "ATC-93_worker-home");
        actual("Worker added; login with the shown password opened \"Hello, Ahsan\"");
    }

    @Test
    @Atc(id = "ATC-94", req = {"M5-FE-3", "M5-FE-9"}, feature = "Worker availability", kind = POSITIVE, objective = "A worker who goes off duty can no longer be chosen",
            input = "Kashif Mehmood taps \"Go off duty\"", expected = "Status Off duty; not listed for a new request")
    void atc094_offDuty() {
        WebDriver w = browserOf("/provider/workers/1", 390, 844);
        open(w, "/worker");
        click(w, "Go off duty");
        waitForText(w, "You are off duty");
        assertEquals("OFFLINE", m.workerStatus("/provider", 1));
        String id = m.newRequest("/customer");
        String workers = Market.ok(api.get(m.token("/provider"), "/providers/me/requests/" + id + "/workers")).toString();
        assertTrue(workers.contains("Imran Ali") && !workers.contains("Kashif Mehmood"), workers);
        actual("Status Off duty; Imran Ali listed, Kashif Mehmood not listed");
    }

    @Test
    @Atc(id = "ATC-95", req = "Worker management", feature = "Deactivate worker", kind = NEGATIVE, objective = "A deactivated worker cannot log in",
            input = "Provider deactivates Kashif Mehmood, who then logs in", expected = "Login is refused")
    void atc095_deactivated() {
        WebDriver p = browserOf("/provider");
        open(p, "/provider/workers/" + text("/provider/workers/1/id"));
        click(p, "Deactivate worker");
        acceptQuestion(p);
        waitForText(p, "Worker deactivated.");
        WebDriver w = newBrowser(390, 844);
        login(w, text("/provider/workers/1/phone"), text("/password"));
        waitForText(w, "This account is suspended");
        assertEquals("/login", path(w));
        actual("Worker marked Deactivated; login refused: \"This account is suspended\"");
    }

    @Test
    @Atc(id = "ATC-96", req = "Shop discovery", feature = "Shop catalog", kind = POSITIVE, objective = "An item added by a provider is shown to customers",
            input = "Service \"Tap replacement\", Rs 800", expected = "The customer sees the item and price on the shop page")
    void atc096_shopItem() {
        WebDriver p = browserOf("/provider");
        open(p, "/provider/shop");
        click(p, "Add item");
        type(p, "Name", "Tap replacement");
        type(p, "Price (Rs, optional)", "800");
        clickOn(p, "//form//button[normalize-space(.)='Add item']");
        waitForNoText(p, "New item");
        WebDriver c = browserOf("/customer");
        open(c, "/app/shops/" + text("/provider/profileId"));
        waitForText(c, "Tap replacement");
        assertTrue(pageHasText(c, "Rs 800"));
        screenshot(c, "ATC-96_shop");
        actual("\"Tap replacement\" for Rs 800 shown on the shop page");
    }

    @Test
    @Atc(id = "ATC-97", req = "Shop discovery", feature = "Shop catalog", kind = BOUNDARY, objective = "A shop item without a name or with price 0 is refused",
            input = "Empty name; price 0; price 1", expected = "Empty name and price 0 refused, price 1 accepted")
    void atc097_invalidItem() {
        WebDriver p = browserOf("/provider");
        open(p, "/provider/shop");
        click(p, "Add item");
        clickOn(p, "//form//button[normalize-space(.)='Add item']");
        waitForText(p, "Enter a name");
        row("Price of Rs 0", "0", 400, api.call(m.token("/provider"), "POST", "/providers/me/shop/items", json("type", "SERVICE", "name", "Visit", "priceAmount", 0)).status());
        row("Price of Rs 1", "1", 201, api.call(m.token("/provider"), "POST", "/providers/me/shop/items", json("type", "SERVICE", "name", "Visit", "priceAmount", 1)).status());
        actual("\"Enter a name\"; price 0 refused (400); price 1 accepted (201)");
    }

    private void searchShops(WebDriver c, String name) {
        open(c, "/app/shops");
        find(c, "//input[@placeholder='Search by shop name']").sendKeys(name, Keys.ENTER);
    }

    @Test
    @Atc(id = "ATC-98", req = "Shop discovery", feature = "Favourite shops", kind = POSITIVE, objective = "A customer finds a shop by name and saves it as a favourite",
            input = "Search \"Bilal\", tap the heart, open Favorites", expected = "The shop is found and listed under Favorites")
    void atc098_favourite() {
        WebDriver c = browserOf("/customer");
        searchShops(c, "Bilal");
        waitForText(c, "1 shop within");
        clickOn(c, "//button[@aria-label='Add to favorites']");
        find(c, "//button[@aria-label='Remove from favorites']");
        eventually("the favourite is saved", 20, () -> Market.ok(api.get(m.token("/customer"), "/shops/favorites")).get("shops").size() == 1);
        clickOn(c, "//button[@role='tab' and normalize-space(.)='Favorites']");
        waitForText(c, "Bilal Plumbing Works");
        screenshot(c, "ATC-98_favorites");
        actual("Bilal Plumbing Works found and listed under Favorites");
    }

    @Test
    @Atc(id = "ATC-99", req = "Shop discovery", feature = "Shop search", kind = NEGATIVE, objective = "A search without a match shows a clear message",
            input = "Search \"Zzz Nothing\"", expected = "\"No shops found\"")
    void atc099_noMatch() {
        WebDriver c = browserOf("/customer");
        searchShops(c, "Zzz Nothing");
        waitForText(c, "No shops found");
        actual("\"No shops found\" with advice to try a larger distance");
    }

    @Test
    @Atc(id = "ATC-100", req = "Notifications", feature = "Notification centre", kind = POSITIVE, objective = "All updates of one request are grouped in one card",
            input = "One request with an offer that is accepted", expected = "One card with the newest update and \"1 earlier update\"")
    void atc100_grouped() {
        String[] ids = m.job("/customer2", "/provider", 0, 1500, null);
        eventually("2 updates are saved", 20, () -> Market.ok(api.get(m.token("/customer2"), "/notifications")).get("notifications").size() == 2);
        WebDriver c = browserOf("/customer2");
        open(c, "/notifications");
        waitForText(c, "Provider assigned");
        waitForText(c, "1 earlier update");
        screenshot(c, "ATC-100_notifications");
        assertEquals(1, c.findElements(By.cssSelector("main section[aria-label] > ul > li")).size());
        clickOn(c, "//main//li//button[contains(., 'Provider assigned')]");
        waitForPath(c, "/app/requests/" + ids[0]);
        actual("1 card: \"Provider assigned\" with \"1 earlier update\"; tapping it opened the request");
    }

    @Test
    @Atc(id = "ATC-101", req = "Notifications", feature = "Notification centre", kind = NEGATIVE, objective = "A user cannot change another user's notification",
            input = "Another customer marks a notification of this customer as read, then the owner does", expected = "It stays unread for the other customer's call and is read after the owner's call")
    void atc101_otherUser() {
        m.offer("/provider2", m.newRequest("/customer3"), 0, 1200, null);
        eventually("the notification is saved", 20, () -> myNotifications("/customer3").size() > 0);
        String id = myNotifications("/customer3").get(0).get("id").asText();
        api.call(m.token("/customer"), "POST", "/notifications/" + id + "/read", null);
        row("Another customer", "POST /notifications/:id/read", "unread", readState(id));
        api.call(m.token("/customer3"), "POST", "/notifications/" + id + "/read", null);
        row("Owner", "POST /notifications/:id/read", "read", readState(id));
        actual("Still unread after the other customer's call; read after the owner's call");
    }

    private JsonNode myNotifications(String account) {
        return Market.ok(api.get(m.token(account), "/notifications")).get("notifications");
    }

    private String readState(String id) {
        for (JsonNode n : myNotifications("/customer3")) if (n.get("id").asText().equals(id)) return n.hasNonNull("readAt") ? "read" : "unread";
        return "not found";
    }

    @Test
    @Atc(id = "ATC-102", req = "Notifications", feature = "Push notifications", kind = EXCEPTION, objective = "When the push service fails the offer and the saved notification are not lost",
            input = "Customer with a registered device; Firebase cannot be reached; provider sends an offer", expected = "Offer is saved and the notification is in the notification centre")
    void atc102_pushFails() {
        Market.ok(api.call(m.token("/customer3"), "POST", "/notifications/devices", json("token", "test-device-token-" + System.nanoTime())));
        String id = m.newRequest("/customer3");
        m.offer("/provider2", id, 0, 1200, null);
        eventually("the notification is saved", 20, () -> Market.ok(api.get(m.token("/customer3"), "/notifications")).toString().contains("New offer received"));
        assertEquals(1, m.request("/customer3", id).get("offers").size());
        actual("Offer saved; \"New offer received\" is in the notification centre");
    }

    @Test
    @Atc(id = "ATC-103", req = "Responsive design", feature = "Phone layout", kind = BOUNDARY, objective = "Pages of all four roles fit a 360-pixel phone screen",
            input = "Screen 360 x 800, 14 pages", expected = "No page is wider than the screen")
    void atc103_phoneLayout() {
        Map<String, List<String>> pages = new LinkedHashMap<>();
        pages.put("/customer", List.of("/app", "/app/request/new", "/app/requests", "/app/shops", "/notifications"));
        pages.put("/provider", List.of("/provider", "/provider/requests", "/provider/jobs", "/provider/workers", "/provider/shop"));
        pages.put("/provider/workers/0", List.of("/worker", "/worker/jobs/past"));
        pages.put("/admin", List.of("/admin", "/admin/providers"));
        pages.forEach((account, paths) -> {
            WebDriver d = browserOf(account, 360, 800);
            for (String path : paths) {
                open(d, path);
                waitFor(d).until(x -> !x.findElements(By.cssSelector("main h1")).isEmpty());
                Object extra = ((JavascriptExecutor) d).executeScript("return document.documentElement.scrollWidth - window.innerWidth");
                row("Page " + path, "360 x 800", "0 px too wide", Math.max(0, ((Number) extra).intValue()) + " px too wide");
                if (path.equals("/app")) screenshot(d, "ATC-103_phone-customer");
            }
        });
        actual("All 14 pages fit; no sideways scrolling");
    }

    @Test
    @Atc(id = "ATC-104", req = "User interface", feature = "Dark mode", kind = POSITIVE, objective = "The chosen colour theme is kept after reloading",
            input = "Tap \"Switch to dark mode\", then reload", expected = "The page is dark before and after reloading")
    void atc104_darkMode() {
        WebDriver c = browserOf("/customer");
        open(c, "/app");
        String isDark = "return document.documentElement.classList.contains('dark')";
        waitForText(c, "Log out");
        if (Boolean.TRUE.equals(((JavascriptExecutor) c).executeScript(isDark))) clickOn(c, "//button[@aria-label='Switch to light mode']");
        assertFalse((Boolean) ((JavascriptExecutor) c).executeScript(isDark));
        clickOn(c, "//button[@aria-label='Switch to dark mode']");
        assertTrue((Boolean) ((JavascriptExecutor) c).executeScript(isDark));
        c.navigate().refresh();
        waitForText(c, "Log out");
        assertTrue((Boolean) ((JavascriptExecutor) c).executeScript(isDark));
        screenshot(c, "ATC-104_dark-mode");
        actual("Dark theme kept after reloading");
    }
}
