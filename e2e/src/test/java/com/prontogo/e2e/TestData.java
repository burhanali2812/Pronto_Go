package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

/** Creates and removes the test accounts by running support/testdata.mjs (the backend's own Prisma client). */
public final class TestData {
    private TestData() {}

    public static JsonNode seed() {
        return run("seed");
    }

    public static void cleanup() {
        run("cleanup");
    }

    private static JsonNode run(String command) {
        try {
            String node = System.getProperty("os.name").toLowerCase().contains("win") ? "node.exe" : "node";
            Process p = new ProcessBuilder(node, "support/testdata.mjs", command)
                    .directory(new File(System.getProperty("user.dir")))
                    .redirectErrorStream(true)
                    .start();
            String json = null;
            StringBuilder log = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8))) {
                for (String line; (line = r.readLine()) != null; ) {
                    if (line.startsWith("E2E_JSON:")) json = line.substring("E2E_JSON:".length());
                    else log.append(line).append('\n');
                }
            }
            if (p.waitFor() != 0 || json == null) throw new IllegalStateException("testdata " + command + " failed:\n" + log);
            return new ObjectMapper().readTree(json);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
