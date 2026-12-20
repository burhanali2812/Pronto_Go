package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.WebDriver;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Calls the ProntoGo API from inside the browser (window.fetch run by Selenium), so the middleware,
 * controllers, services and database are tested through the same path the web pages use.
 */
final class Api {
    static final ObjectMapper JSON = new ObjectMapper();
    private static final String SCRIPT = """
            const calls = arguments[0], done = arguments[arguments.length - 1];
            const one = async (c) => {
              const headers = {};
              let body;
              if (c.token) headers.Authorization = 'Bearer ' + c.token;
              if (c.file !== undefined) {
                const bytes = Uint8Array.from(atob(c.file), (x) => x.charCodeAt(0));
                body = new FormData();
                body.append(c.field, new Blob([bytes], { type: c.type }), c.name);
              } else if (c.body !== undefined && c.body !== null) { headers['Content-Type'] = 'application/json'; body = c.body; }
              const r = await fetch(c.path.startsWith('/api') ? c.path : '/api' + c.path, { method: c.method, headers, body, credentials: c.cookie ? 'include' : 'omit' });
              const text = await r.text();
              let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
              return { status: r.status, headers: Object.fromEntries(r.headers), body: json, text: json ? '' : text.slice(0, 200) };
            };
            Promise.all(calls.map(one)).then((x) => done(JSON.stringify(x)), (e) => done(JSON.stringify({ error: String(e) })));
            """;

    /** One HTTP answer. data() is the "data" part of a successful answer. */
    record Reply(int status, JsonNode body, JsonNode headers) {
        JsonNode data() {
            return body.path("data");
        }

        String message() {
            return body.path("message").asText();
        }

        /** Validation message for one field, or "" when the field has no error. */
        String fieldError(String field) {
            for (JsonNode d : body.path("details")) if (d.path("field").asText().equals(field)) return d.path("message").asText();
            return "";
        }
    }

    private final WebDriver browser;

    Api(WebDriver browser) {
        this.browser = browser;
    }

    /** A request that has not been sent yet; token null = not logged in. */
    static Map<String, Object> request(String token, String method, String path, Object body) {
        Map<String, Object> c = new HashMap<>();
        c.put("token", token);
        c.put("method", method);
        c.put("path", path);
        c.put("body", body == null ? null : body instanceof String s ? s : body.toString());
        return c;
    }

    Reply call(String token, String method, String path, Object body) {
        return together(request(token, method, path, body)).get(0);
    }

    Reply get(String token, String path) {
        return call(token, "GET", path, null);
    }

    /** Uses the browser's own login cookie instead of a token. */
    Reply withCookie(String method, String path, Object body) {
        Map<String, Object> c = request(null, method, path, body);
        c.put("cookie", true);
        return together(c).get(0);
    }

    Reply upload(String token, String path, String field, Path file, String type) {
        try {
            Map<String, Object> c = request(token, "POST", path, null);
            c.put("file", Base64.getEncoder().encodeToString(Files.readAllBytes(file)));
            c.put("field", field);
            c.put("name", file.getFileName().toString());
            c.put("type", type);
            return together(c).get(0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Sends all requests at the same moment (Promise.all) and waits for every answer. */
    @SafeVarargs
    final List<Reply> together(Map<String, Object>... calls) {
        try {
            JsonNode out = JSON.readTree((String) ((JavascriptExecutor) browser).executeAsyncScript(SCRIPT, Arrays.asList(calls)));
            if (out.has("error")) throw new IllegalStateException(out.get("error").asText());
            List<Reply> replies = new ArrayList<>();
            for (JsonNode r : out) replies.add(new Reply(r.get("status").asInt(), r.get("body"), r.get("headers")));
            return replies;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Logs in and returns the access token. */
    String login(String identifier, String password) {
        Reply r = call(null, "POST", "/auth/login", json("identifier", identifier, "password", password));
        if (r.status() != 200) throw new AssertionError("login failed: " + r.status() + " " + r.message());
        return r.data().get("token").asText();
    }

    static ObjectNode json(Object... pairs) {
        ObjectNode o = JSON.createObjectNode();
        for (int i = 0; i < pairs.length; i += 2) o.set((String) pairs[i], JSON.valueToTree(pairs[i + 1]));
        return o;
    }
}
