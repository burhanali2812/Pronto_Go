package com.prontogo.e2e;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayNameGenerator;
import org.junit.jupiter.api.extension.BeforeTestExecutionCallback;
import org.junit.jupiter.api.extension.ExtensionContext;
import org.junit.jupiter.api.extension.TestExecutionExceptionHandler;
import org.junit.jupiter.api.extension.TestWatcher;

import java.io.IOException;
import java.lang.reflect.Method;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Prints one line per test case and saves its result to target/results/<ATC ID>.json (source of the report tables). */
public class AtcExtension implements BeforeTestExecutionCallback, TestExecutionExceptionHandler, TestWatcher {
    private static final Path RESULTS = Path.of("target", "results");
    private static String actual = "";
    private static List<Map<String, Object>> rows = new ArrayList<>();
    private static long start;

    /** Test names shown by JUnit, Maven and IDEs: "ATC-38: objective". */
    public static class Names extends DisplayNameGenerator.Standard {
        @Override
        public String generateDisplayNameForMethod(List<Class<?>> enclosing, Class<?> testClass, Method method) {
            Atc atc = method.getAnnotation(Atc.class);
            return atc == null ? method.getName() : atc.id() + ": " + atc.objective();
        }
    }

    /** What the system really did; shown as "Actual Result" when the test passes. */
    static void actual(String text) {
        actual = text;
    }

    static void addRow(Map<String, Object> row) {
        rows.add(row);
    }

    @Override
    public void beforeTestExecution(ExtensionContext context) {
        actual = "";
        rows = new ArrayList<>();
        start = System.nanoTime();
    }

    /** Runs before the test's own clean-up, so the pictures show the moment of the failure. */
    @Override
    public void handleTestExecutionException(ExtensionContext context, Throwable cause) throws Throwable {
        ((BaseUiTest) context.getRequiredTestInstance()).failureScreenshots(context.getRequiredTestMethod().getName());
        throw cause;
    }

    @Override
    public void testSuccessful(ExtensionContext context) {
        save(context, "Pass", actual);
    }

    @Override
    public void testFailed(ExtensionContext context, Throwable cause) {
        save(context, "Fail", String.valueOf(cause.getMessage()).split("\n")[0]);
    }

    @Override
    public void testAborted(ExtensionContext context, Throwable cause) {
        save(context, "Not run", String.valueOf(cause.getMessage()));
    }

    private static void save(ExtensionContext context, String status, String actualText) {
        Atc a = context.getRequiredTestMethod().getAnnotation(Atc.class);
        double seconds = (System.nanoTime() - start) / 1e9;
        System.out.printf(Locale.US, "  %-5s %s: %s (%.1f s)%s%n", status.toUpperCase(Locale.ROOT), a.id(), a.objective(), seconds, status.equals("Pass") ? "" : " -> " + actualText);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.id());
        m.put("test", context.getRequiredTestClass().getSimpleName() + "." + context.getRequiredTestMethod().getName());
        m.put("req", a.req());
        m.put("feature", a.feature());
        m.put("kind", a.kind().name());
        m.put("objective", a.objective());
        m.put("input", a.input());
        m.put("expected", a.expected());
        m.put("actual", actualText);
        m.put("status", status);
        m.put("seconds", seconds);
        m.put("rows", rows);
        try {
            Files.createDirectories(RESULTS);
            new ObjectMapper().writerWithDefaultPrettyPrinter().writeValue(RESULTS.resolve(a.id() + ".json").toFile(), m);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
