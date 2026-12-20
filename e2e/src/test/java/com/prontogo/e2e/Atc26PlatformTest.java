package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.Cookie;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.WebDriver;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static com.prontogo.e2e.Atc.Kind.BOUNDARY;
import static com.prontogo.e2e.Atc.Kind.EXCEPTION;
import static com.prontogo.e2e.Atc.Kind.NEGATIVE;
import static com.prontogo.e2e.Atc.Kind.POSITIVE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Routing and middleware layer, socket security and the database connection. */
class Atc26PlatformTest extends MarketTest {
    private WebDriver d;

    @BeforeAll
    void start() {
        d = newBrowser();
        open(d, "/login");
    }

    @Test
    @Atc(id = "ATC-26", req = "Security", feature = "JWT authentication", kind = NEGATIVE, objective = "The API refuses calls without a valid login token",
            input = "GET /api/auth/me with no token and with a changed token", expected = "401 both times; 200 with the real token")
    void atc26_token() {
        String token = m.token("/customer");
        row("No token", "-", 401, api.get(null, "/auth/me").status());
        row("Token with a changed signature", "...xxxx", 401, api.get(token.substring(0, token.length() - 4) + "xxxx", "/auth/me").status());
        row("Real token", "JWT from login", 200, api.get(token, "/auth/me").status());
        actual("401 without a token, 401 with a changed token, 200 with the real token");
    }

    @Test
    @Atc(id = "ATC-27", req = "Security", feature = "Role-based access", kind = NEGATIVE, objective = "A role cannot use the API of another role",
            input = "Customer, provider and worker tokens on other roles' routes", expected = "403 every time")
    void atc27_roles() {
        row("Customer opens provider requests", "GET /api/providers/me/requests", 403, api.get(m.token("/customer"), "/providers/me/requests").status());
        row("Provider opens the admin list", "GET /api/admin/providers", 403, api.get(m.token("/provider"), "/admin/providers").status());
        row("Worker creates a customer request", "POST /api/requests", 403, api.call(m.token("/provider/workers/0"), "POST", "/requests", m.requestBody()).status());
        row("Customer changes a worker's job", "POST /api/workers/me/jobs/:id/confirm", 403, m.step("/customer", "00000000-0000-4000-8000-000000000000", "confirm", null).status());
        actual("403 \"You do not have permission to do this\" for all 4 calls");
    }

    @Test
    @Atc(id = "ATC-28", req = "M2-FE-1", feature = "Request validation", kind = BOUNDARY, objective = "The server accepts only the allowed response windows",
            input = "Response window of 3 and 45 minutes (allowed: 5 to 30)", expected = "400 with an error on the response window; no request is created")
    void atc28_responseWindow() {
        for (int minutes : new int[] {3, 45}) {
            Api.Reply r = api.call(m.token("/customer"), "POST", "/requests", m.requestBody().put("responseWindowMinutes", minutes));
            row("Window of " + minutes + " minutes", String.valueOf(minutes), 400, r.status());
            assertTrue(r.fieldError("responseWindowMinutes").startsWith("Choose a response window"), r.body().toString());
        }
        assertEquals(0, Market.ok(api.get(m.token("/customer"), "/requests")).get("requests").size());
        actual("400 for 3 and 45 minutes with \"Choose a response window (minutes): 5, 10, 15, 20, 30\"; no request saved");
    }

    @Test
    @Atc(id = "ATC-29", req = "Security", feature = "Error handling", kind = EXCEPTION, objective = "Broken requests get a clear error without internal details",
            input = "Malformed JSON; an API address that does not exist", expected = "400 \"Invalid JSON body\" and 404 \"Route not found\"")
    void atc29_errors() {
        Api.Reply json = api.call(null, "POST", "/auth/login", "{\"identifier\": ");
        row("Malformed JSON", "{\"identifier\":", "400 Invalid JSON body", json.status() + " " + json.message());
        Api.Reply route = api.get(null, "/does-not-exist");
        row("Unknown address", "/api/does-not-exist", "404 Route not found: GET /api/does-not-exist", route.status() + " " + route.message());
        assertFalse((json.body().toString() + route.body()).contains("stack"));
        actual("400 \"Invalid JSON body\" and 404 \"Route not found\"; no stack trace");
    }

    @Test
    @Atc(id = "ATC-30", req = "Security", feature = "Session protection", kind = POSITIVE, objective = "The login cookie is hidden from scripts and the password hash is never sent",
            input = "Log in as customer, read document.cookie and the login answer", expected = "Cookie is HttpOnly; no password data in the answer")
    void atc30_cookie() {
        Api.Reply r = new Api(d).withCookie("POST", "/auth/login", Api.json("identifier", text("/customer/email"), "password", text("/password")));
        Cookie cookie = d.manage().getCookieNamed("pg_token");
        assertTrue(cookie.isHttpOnly());
        String visible = (String) ((JavascriptExecutor) d).executeScript("return document.cookie");
        assertFalse(visible.contains("pg_token"), visible);
        assertFalse(r.body().toString().toLowerCase().contains("passwordhash"));
        actual("pg_token is HttpOnly and not in document.cookie; no password hash in the answer");
    }

    @Test
    @Atc(id = "ATC-31", req = "Security", feature = "Rate limiting and headers", kind = POSITIVE, objective = "API answers carry the security and rate-limit headers",
            input = "GET /api/health", expected = "Helmet headers and RateLimit are present, X-Powered-By is absent")
    void atc31_headers() {
        JsonNode h = api.get(null, "/health").headers();
        row("X-Content-Type-Options", "Response header", "nosniff", h.path("x-content-type-options").asText());
        row("X-Frame-Options", "Response header", "SAMEORIGIN", h.path("x-frame-options").asText());
        row("X-Powered-By", "Response header", "absent", h.has("x-powered-by") ? "present" : "absent");
        row("RateLimit-Policy", "Response header", "present", h.has("ratelimit-policy") ? "present" : "absent");
        assertTrue(h.get("ratelimit-policy").asText().contains("q=1000"), h.toString());
        actual("Security headers present; limit of 1000 requests per 15 minutes announced");
    }

    /** Opens a Socket.IO connection from the page with the same client library the app uses. */
    private String connectSocket(WebDriver browser) {
        return (String) ((JavascriptExecutor) browser).executeAsyncScript("""
                const done = arguments[0];
                (async () => {
                  const code = await (await fetch('/src/services/socket.js')).text();
                  const { io } = await import(code.match(/from "([^"]*socket[^"]*)"/)[1]);
                  const s = io({ forceNew: true, reconnection: false, withCredentials: true });
                  s.on('connect', () => { s.close(); done('connected'); });
                  s.on('connect_error', (e) => { s.close(); done('refused: ' + e.message); });
                })().catch((e) => done('error: ' + e));
                """);
    }

    @Test
    @Atc(id = "ATC-32", req = "Security", feature = "Socket.IO authentication", kind = NEGATIVE, objective = "Live updates are available only to logged-in users",
            input = "Open a socket without logging in, then as customer", expected = "Refused without a login, connected with a login")
    void atc32_socket() {
        WebDriver guest = newBrowser();
        open(guest, "/login");
        row("Not logged in", "No cookie", "refused: UNAUTHORIZED", connectSocket(guest));
        signIn(guest, data, "/customer2");
        row("Logged in as customer", "pg_token cookie", "connected", connectSocket(guest));
        actual("\"UNAUTHORIZED\" without login; connected after login");
    }

    @Test
    @Atc(id = "ATC-33", req = "Data and external services", feature = "Database connection", kind = POSITIVE, objective = "The API reaches the Supabase PostgreSQL database and returns the saved categories",
            input = "GET /api/health/db and GET /api/categories", expected = "Database is connected; 18 service categories")
    void atc33_database() {
        row("Database check", "SELECT 1", "connected", Market.ok(api.get(null, "/health/db")).get("database").asText());
        row("Saved service categories", "service_categories table", 18, Market.ok(api.get(null, "/categories")).get("categories").size());
        actual("Database connected; 18 categories returned");
    }

    @Test
    @Atc(id = "ATC-34", req = "M2-FE-1", feature = "Voice input", kind = NEGATIVE, objective = "An empty or wrong recording is refused before it reaches the speech service",
            input = "Empty audio file; text file sent as a recording", expected = "400 with a clear message")
    void atc34_recording() throws IOException {
        Path empty = Files.write(Files.createDirectories(Path.of("target", "test-images")).resolve("empty.webm"), new byte[0]);
        Api.Reply r1 = api.upload(m.token("/customer"), "/speech/transcribe", "audio", empty, "audio/webm");
        row("Empty recording", "0 bytes, audio/webm", "400 Recording is empty. Please try again.", r1.status() + " " + r1.message());
        Api.Reply r2 = api.upload(m.token("/customer"), "/speech/transcribe", "audio", TestImages.notAnImage("note.txt"), "text/plain");
        row("Text file instead of audio", "text/plain", "400 This audio format is not supported", r2.status() + " " + r2.message());
        actual("Both refused with 400 and a clear message");
    }
}
