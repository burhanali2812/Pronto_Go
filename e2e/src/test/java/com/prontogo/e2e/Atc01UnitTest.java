package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.WebDriver;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static com.prontogo.e2e.Atc.Kind.BOUNDARY;
import static com.prontogo.e2e.Atc.Kind.NEGATIVE;
import static com.prontogo.e2e.Atc.Kind.POSITIVE;

/**
 * Unit tests: one function at a time, loaded alone into the browser as a JavaScript module and called
 * with test inputs. No page, API or database takes part.
 */
class Atc01UnitTest extends BaseUiTest {
    private static final String CNIC_TEXT = "PAKISTAN National Identity Card\nName\nMuhammad Ali Khan\nIdentity Number\n35202-1234567-1";
    private static final String BILL_TEXT = "IESCO\nNAME & ADDRESS\nMUHAMMAD ALI KHAN\nSHOP NO 12 STREET 5\nG-10 MARKAZ ISLAMABAD";
    private static final String SHOP_ADDRESS = "Shop No 12, Street 5, G-10 Markaz Islamabad";
    private WebDriver browser;

    @BeforeAll
    void start() throws IOException {
        browser = newBrowser();
        open(browser, "/login");
        loadFrontend("validation", "/src/utils/validation.js");
        loadFrontend("threads", "/src/utils/notificationThreads.js");
        loadBackend("phone", "src/utils/phone.js");
        loadBackend("matching", "src/services/verification/documentMatching.js");
    }

    @AfterAll
    void stop() {
        closeBrowsers();
    }

    private void loadFrontend(String name, String url) {
        load(name, "const url = arguments[1];", url);
    }

    /** Backend files used here have no imports, so the browser can load their source text as a module. */
    private void loadBackend(String name, String file) throws IOException {
        load(name, "const url = URL.createObjectURL(new Blob([arguments[1]], { type: 'text/javascript' }));", Files.readString(Path.of("..", "backend", file)));
    }

    private void load(String name, String makeUrl, String source) {
        Object error = ((JavascriptExecutor) browser).executeAsyncScript(
                "const done = arguments[2], name = arguments[0];" + makeUrl
                        + "import(url).then((m) => { (window.units ??= {})[name] = m; done(null); }, (e) => done(String(e)));", name, source);
        if (error != null) throw new IllegalStateException(error.toString());
    }

    /** Calls one exported function and returns its result as JSON. */
    private JsonNode run(String module, String function, Object... args) {
        try {
            Object out = ((JavascriptExecutor) browser).executeScript("return JSON.stringify(window.units[arguments[0]][arguments[1]](...arguments[2])) ?? 'null'", module, function, List.of(args));
            return Api.JSON.readTree((String) out);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String shown(String message) {
        return message.isEmpty() ? "Accepted (no error)" : message;
    }

    private void validate(String function, String testCase, String value, String expectedMessage) {
        row(testCase, '"' + value + '"', shown(expectedMessage), shown(run("validation", function, value).asText()));
    }

    @Test
    @Atc(id = "ATC-01", req = "User accounts", feature = "Sign-up validation", kind = NEGATIVE, objective = "emailError() accepts a valid e-mail and refuses invalid or empty text",
            input = "Valid, invalid and empty e-mail text", expected = "Only the valid e-mail is accepted")
    void atc01_emailError() {
        validate("emailError", "Call emailError() with a valid e-mail", "ali@gmail.com", "");
        validate("emailError", "Call emailError() without the @ sign", "ali.gmail.com", "Enter a valid email address, e.g. ali@gmail.com");
        validate("emailError", "Call emailError() without a domain ending", "ali@gmail", "Enter a valid email address, e.g. ali@gmail.com");
        validate("emailError", "Call emailError() with an empty string", "", "Enter your email address");
        actual("Valid e-mail accepted; the 3 others refused with a message");
    }

    @Test
    @Atc(id = "ATC-02", req = "User accounts", feature = "Sign-up validation", kind = BOUNDARY, objective = "nameError() allows 3 to 60 English letters only",
            input = "Names of 2, 3, 60 and 61 letters; a name with a digit", expected = "3 and 60 letters accepted, the others refused")
    void atc02_nameError() {
        validate("nameError", "Call nameError() with a valid name", "Sara Khan", "");
        validate("nameError", "Call nameError() with 2 letters", "Al", "Name must be at least 3 letters");
        validate("nameError", "Call nameError() with 3 letters", "Ali", "");
        row("Call nameError() with 60 letters", "60 × \"a\"", "Accepted (no error)", shown(run("validation", "nameError", "a".repeat(60)).asText()));
        row("Call nameError() with 61 letters", "61 × \"a\"", "Name must be 60 characters or fewer", shown(run("validation", "nameError", "a".repeat(61)).asText()));
        validate("nameError", "Call nameError() with a digit", "Ali 2", "Use English letters and spaces only");
        actual("3 and 60 letters accepted; 2, 61 and a digit refused");
    }

    @Test
    @Atc(id = "ATC-03", req = "User accounts", feature = "Sign-up validation", kind = BOUNDARY, objective = "newPasswordError() needs 8 characters with a letter and a number",
            input = "Passwords of 7 and 8 characters; letters only; numbers only", expected = "Only 8 characters with a letter and a number are accepted")
    void atc03_passwordError() {
        validate("newPasswordError", "Call newPasswordError() with 7 characters", "Abcdef1", "Use at least 8 characters");
        validate("newPasswordError", "Call newPasswordError() with 8 characters", "Abcdef12", "");
        validate("newPasswordError", "Call newPasswordError() with letters only", "abcdefgh", "Use at least one letter and one number");
        validate("newPasswordError", "Call newPasswordError() with numbers only", "12345678", "Use at least one letter and one number");
        actual("Only \"Abcdef12\" accepted");
    }

    private void phone(String testCase, String value, String expected) {
        JsonNode out = run("phone", "normalizePhone", value);
        row(testCase, '"' + value + '"', expected, out.isNull() ? "null (refused)" : out.asText());
    }

    @Test
    @Atc(id = "ATC-04", req = "User accounts", feature = "Sign-up and login", kind = NEGATIVE, objective = "normalizePhone() turns Pakistani mobile numbers into one format and refuses others",
            input = "Local, spaced, short, landline and foreign numbers", expected = "+923001234567 for valid numbers, null for others")
    void atc04_normalizePhone() {
        phone("Call normalizePhone() with a local number", "03001234567", "+923001234567");
        phone("Call normalizePhone() with country code and spaces", "+92 300 1234567", "+923001234567");
        phone("Call normalizePhone() with a short number", "12345", "null (refused)");
        phone("Call normalizePhone() with a landline prefix", "04212345678", "null (refused)");
        phone("Call normalizePhone() with a foreign number", "+1 555 123 4567", "null (refused)");
        actual("2 valid numbers converted, 3 refused");
    }

    @Test
    @Atc(id = "ATC-05", req = "M6-FE-1", feature = "CNIC verification", kind = NEGATIVE, objective = "checkCnicNumber() compares the typed CNIC number with the text read from the card",
            input = "Same number, one wrong digit, OCR letter error, no number in the text", expected = "MATCH, MISMATCH, MATCH, UNREADABLE")
    void atc05_checkCnicNumber() {
        row("Same number as on the card", "3520212345671", "MATCH", run("matching", "checkCnicNumber", "3520212345671", CNIC_TEXT).get("status").asText());
        row("Last digit is different", "3520212345672", "MISMATCH", run("matching", "checkCnicNumber", "3520212345672", CNIC_TEXT).get("status").asText());
        row("OCR read the digit 1 as the letter l", "Card text \"35202-l234567-1\"", "MATCH", run("matching", "checkCnicNumber", "3520212345671", "Identity Number 35202-l234567-1").get("status").asText());
        row("No number on the photo", "Card text \"blurry text only\"", "UNREADABLE", run("matching", "checkCnicNumber", "3520212345671", "blurry text only").get("status").asText());
        actual("MATCH, MISMATCH, MATCH, UNREADABLE");
    }

    @Test
    @Atc(id = "ATC-06", req = "M6-FE-1", feature = "CNIC verification", kind = NEGATIVE, objective = "checkName() finds every word of the typed name on the card",
            input = "Same name, OCR spelling error, partly different name, different name", expected = "MATCH, MATCH, MISMATCH, MISMATCH")
    void atc06_checkName() {
        row("Same name in small letters", "\"muhammad ali khan\"", "MATCH", run("matching", "checkName", "muhammad ali khan", CNIC_TEXT).get("status").asText());
        row("OCR read m as rn", "Card text \"Muhamrnad Ali Khan\"", "MATCH", run("matching", "checkName", "Muhammad Ali Khan", "Muhamrnad Ali Khan").get("status").asText());
        row("Only part of the name is the same", "\"Muhammad Usman Khan\"", "MISMATCH", run("matching", "checkName", "Muhammad Usman Khan", CNIC_TEXT).get("status").asText());
        row("Different name", "\"Bilal Ahmed\"", "MISMATCH", run("matching", "checkName", "Bilal Ahmed", CNIC_TEXT).get("status").asText());
        actual("MATCH, MATCH, MISMATCH, MISMATCH");
    }

    @Test
    @Atc(id = "ATC-07", req = "M6-FE-2", feature = "Utility bill verification", kind = NEGATIVE, objective = "checkAddress() compares the shop address with the address on the bill",
            input = "Same address, different shop number and street, different city, empty bill text", expected = "MATCH, MISMATCH, MISMATCH, UNREADABLE")
    void atc07_checkAddress() {
        row("Same address", "\"" + SHOP_ADDRESS + "\"", "MATCH", run("matching", "checkAddress", SHOP_ADDRESS, BILL_TEXT).get("status").asText());
        row("Different shop and street number", "\"Shop No 45, Street 9, G-10 Markaz Islamabad\"", "MISMATCH", run("matching", "checkAddress", "Shop No 45, Street 9, G-10 Markaz Islamabad", BILL_TEXT).get("status").asText());
        row("Different area and city", "\"Plot 8, Saddar Bazaar Karachi\"", "MISMATCH", run("matching", "checkAddress", "Plot 8, Saddar Bazaar Karachi", BILL_TEXT).get("status").asText());
        row("No text on the bill photo", "Bill text \"\"", "UNREADABLE", run("matching", "checkAddress", SHOP_ADDRESS, "").get("status").asText());
        actual("MATCH, MISMATCH, MISMATCH, UNREADABLE");
    }

    private JsonNode checks(String name, double cnicConfidence) {
        return run("matching", "runVerificationChecks", Map.of("cnicName", name, "cnicNumber", "3520212345671", "shopAddress", SHOP_ADDRESS,
                "cnicDoc", Map.of("ocrText", CNIC_TEXT, "ocrConfidence", cnicConfidence), "billDoc", Map.of("ocrText", BILL_TEXT, "ocrConfidence", 90)));
    }

    @Test
    @Atc(id = "ATC-08", req = {"M6-FE-4", "M6-FE-5"}, feature = "Document mismatch detection", kind = BOUNDARY, objective = "runVerificationChecks() approves only when all checks match on readable photos",
            input = "All details match; wrong name; OCR confidence 35 and 34 (minimum 35)", expected = "All match only for correct details at confidence 35 or more")
    void atc08_runVerificationChecks() {
        row("All details match", "Confidence 90", "allMatch = true", "allMatch = " + checks("Muhammad Ali Khan", 90).get("allMatch").asText());
        row("Name is different", "\"Bilal Ahmed\"", "allMatch = false", "allMatch = " + checks("Bilal Ahmed", 90).get("allMatch").asText());
        row("Lowest readable photo quality", "Confidence 35", "allMatch = true", "allMatch = " + checks("Muhammad Ali Khan", 35).get("allMatch").asText());
        row("Photo quality just below the limit", "Confidence 34", "UNREADABLE", checks("Muhammad Ali Khan", 34).at("/checks/cnicNumber/status").asText());
        actual("Approved only with matching details and confidence of 35 or more");
    }

    @Test
    @Atc(id = "ATC-09", req = "Notifications", feature = "Notification centre", kind = POSITIVE, objective = "toThreads() groups the updates of one request into one card",
            input = "3 updates of request A and 1 of request B; empty list", expected = "2 groups; request A keeps its 3 updates; 0 groups for an empty list")
    void atc09_toThreads() {
        List<Map<String, Object>> items = List.of(
                Map.of("id", "4", "requestId", "A", "title", "Job confirmed"), Map.of("id", "3", "requestId", "B", "title", "New offer received"),
                Map.of("id", "2", "requestId", "A", "title", "Provider assigned", "readAt", "2026-12-19"), Map.of("id", "1", "requestId", "A", "title", "New offer received"));
        JsonNode threads = run("threads", "toThreads", items);
        row("Updates of two requests", "A, B, A, A", "2 groups", threads.size() + " groups");
        row("Newest update is shown first", "Request A", "Job confirmed", threads.at("/0/latest/title").asText());
        row("Earlier updates are kept inside the group", "Request A", "2 earlier", threads.at("/0/earlier").size() + " earlier");
        row("Unread updates are counted", "Request A, one already read", "2 unread", threads.at("/0/unreadIds").size() + " unread");
        row("No notifications", "Empty list", "0 groups", run("threads", "toThreads", List.of()).size() + " groups");
        actual("2 groups; request A has 1 newest and 2 earlier updates");
    }
}
