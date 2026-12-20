package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayNameGeneration;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.api.extension.ExtendWith;
import org.openqa.selenium.By;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.Keys;
import org.openqa.selenium.OutputType;
import org.openqa.selenium.SessionNotCreatedException;
import org.openqa.selenium.StaleElementReferenceException;
import org.openqa.selenium.TakesScreenshot;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BooleanSupplier;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** Shared browser setup and page helpers. Elements are found by their visible labels and button text. */
@ExtendWith(AtcExtension.class)
@DisplayNameGeneration(AtcExtension.Names.class)
@TestMethodOrder(MethodOrderer.MethodName.class) // atc10_..., atc11_...: tests run in ID order
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
public abstract class BaseUiTest {
    protected static final String BASE_URL = System.getProperty("baseUrl", "http://localhost:5173");
    private static final Path SHOTS = Path.of("target", "screenshots");
    private final List<WebDriver> browsers = new ArrayList<>();
    private int shared; // browsers opened before the test; all tests of the class use them

    /** Starts Chrome at a desktop size, with location allowed (fixed to the test area) and notifications blocked. */
    protected WebDriver newBrowser() {
        return newBrowser(1366, 900);
    }

    protected WebDriver newBrowser(int width, int height) {
        ChromeOptions options = new ChromeOptions();
        options.addArguments("--window-size=1366,900", "--lang=en-US");
        if (Boolean.parseBoolean(System.getProperty("headless", "false"))) options.addArguments("--headless=new");
        Map<String, Object> prefs = new LinkedHashMap<>();
        prefs.put("profile.default_content_setting_values.notifications", 2);
        prefs.put("profile.default_content_setting_values.geolocation", 1);
        options.setExperimentalOption("prefs", prefs);
        if (width < 500) options.setExperimentalOption("mobileEmulation", Map.of("deviceMetrics", Map.of("width", width, "height", height, "pixelRatio", 2.0)));
        ChromeDriver driver = startChrome(options);
        driver.manage().timeouts().scriptTimeout(Duration.ofSeconds(60));
        setLocation(driver, 25.9, 64.6);
        browsers.add(driver);
        return driver;
    }

    /** Chrome sometimes exits while it starts on a busy computer, so starting it is tried up to 3 times. No test step is repeated. */
    private static ChromeDriver startChrome(ChromeOptions options) {
        for (int attempt = 1; ; attempt++) {
            try {
                return new ChromeDriver(options);
            } catch (SessionNotCreatedException e) {
                if (attempt == 3) throw e;
                System.out.println("  Chrome did not start, trying again");
            }
        }
    }

    /** Moves the device: the page receives this position from the browser's location service. */
    protected static void setLocation(WebDriver d, double latitude, double longitude) {
        ((ChromeDriver) d).executeCdpCommand("Emulation.setGeolocationOverride", Map.of("latitude", latitude, "longitude", longitude, "accuracy", 20));
    }

    @BeforeEach
    void rememberSharedBrowsers() {
        shared = browsers.size();
    }

    /** Closes the browsers that only this test used, so that few are open at the same time. */
    @AfterEach
    void closeTestBrowsers() {
        while (browsers.size() > shared) browsers.remove(browsers.size() - 1).quit();
    }

    protected void closeBrowsers() {
        for (WebDriver d : browsers) d.quit();
        browsers.clear();
    }

    /** Pictures of every open browser when a test fails, to see what went wrong. */
    void failureScreenshots(String test) {
        for (int i = 0; i < browsers.size(); i++) {
            try {
                screenshot(browsers.get(i), "FAIL_" + test + "_" + i);
            } catch (RuntimeException e) {
                System.out.println("  no failure screenshot: " + e.getMessage().split("\n")[0]);
            }
        }
    }

    protected static WebDriverWait waitFor(WebDriver d) {
        WebDriverWait w = new WebDriverWait(d, Duration.ofSeconds(25));
        w.ignoring(StaleElementReferenceException.class);
        return w;
    }

    /** Waits for something that is checked outside the page, e.g. a status read through the API. */
    protected static void eventually(String what, int seconds, BooleanSupplier check) {
        long end = System.nanoTime() + seconds * 1_000_000_000L;
        while (!check.getAsBoolean()) {
            if (System.nanoTime() > end) throw new AssertionError("Not true after " + seconds + " s: " + what);
            try {
                Thread.sleep(1000);
            } catch (InterruptedException e) {
                throw new IllegalStateException(e);
            }
        }
    }

    protected static void open(WebDriver d, String path) {
        d.get(BASE_URL + path);
    }

    protected static String path(WebDriver d) {
        return d.getCurrentUrl().replace(BASE_URL, "").replaceAll("[?#].*$", "");
    }

    protected static void waitForPath(WebDriver d, String regex) {
        waitFor(d).until(x -> path(x).matches(regex));
    }

    protected static void waitForText(WebDriver d, String text) {
        waitFor(d).withMessage("text on the page: " + text).until(x -> pageHasText(x, text));
    }

    protected static void waitForNoText(WebDriver d, String text) {
        waitFor(d).withMessage("text gone from the page: " + text).until(x -> !pageHasText(x, text));
    }

    protected static boolean pageHasText(WebDriver d, String text) {
        return d.findElement(By.tagName("body")).getText().contains(text);
    }

    /** Waits until every picture matching the selector is really displayed (not a broken image). */
    protected static void waitForImages(WebDriver d, String css, int count) {
        waitFor(d).withMessage(count + " displayed picture(s): " + css).until(x -> Boolean.TRUE.equals(((JavascriptExecutor) x).executeScript(
                "const i = [...document.querySelectorAll(arguments[0])]; return i.length === arguments[1] && i.every((e) => e.complete && e.naturalWidth > 0)", css, count)));
    }

    protected static WebElement find(WebDriver d, String xpath) {
        return waitFor(d).until(ExpectedConditions.visibilityOfElementLocated(By.xpath(xpath)));
    }

    /** The input or textarea belonging to the label that starts with the given text. */
    protected static WebElement field(WebDriver d, String label) {
        WebElement l = find(d, "//label[starts-with(normalize-space(.), " + quote(label) + ")]");
        return d.findElement(By.xpath("//*[@id=" + quote(l.getAttribute("for")) + "]"));
    }

    /** Replaces the field's text the way a user would (select all, then type). */
    protected static void type(WebDriver d, String label, String text) {
        WebElement f = field(d, label);
        f.sendKeys(Keys.chord(Keys.CONTROL, "a"), Keys.DELETE);
        f.sendKeys(text);
    }

    /** The validation message shown under a field, or "" when there is none. */
    protected static String errorOf(WebDriver d, String label) {
        WebElement f = field(d, label);
        if (!"true".equals(f.getAttribute("aria-invalid"))) return "";
        return d.findElement(By.xpath("//*[@id=" + quote(f.getAttribute("aria-describedby")) + "]")).getText();
    }

    protected static void click(WebDriver d, String buttonText) {
        clickOn(d, "//button[normalize-space(.)=" + quote(buttonText) + "]");
    }

    /** Clicks the button inside the open dialog. */
    protected static void clickInDialog(WebDriver d, String buttonText) {
        clickOn(d, "//*[@role='dialog']//button[normalize-space(.)=" + quote(buttonText) + "]");
    }

    protected static void clickOn(WebDriver d, String xpath) {
        WebElement b = waitFor(d).withMessage("clickable: " + xpath).until(ExpectedConditions.elementToBeClickable(By.xpath(xpath)));
        ((JavascriptExecutor) d).executeScript("arguments[0].scrollIntoView({block:'center',behavior:'instant'})", b);
        b.click();
    }

    protected static boolean hasButton(WebDriver d, String buttonText) {
        return !d.findElements(By.xpath("//button[normalize-space(.)=" + quote(buttonText) + "]")).isEmpty();
    }

    /** Answers the browser's OK / Cancel question with OK and returns its text. */
    protected static String acceptQuestion(WebDriver d) {
        var alert = waitFor(d).until(ExpectedConditions.alertIsPresent());
        String text = alert.getText();
        alert.accept();
        return text;
    }

    protected static void chooseFile(WebDriver d, int inputIndex, Path file) {
        waitFor(d).until(x -> x.findElements(By.cssSelector("input[type=file]")).size() > inputIndex);
        d.findElements(By.cssSelector("input[type=file]")).get(inputIndex).sendKeys(file.toString());
    }

    /** Logs in by filling in the login page. */
    protected static void login(WebDriver d, String identifier, String password) {
        open(d, "/login");
        type(d, "Email or phone number", identifier);
        type(d, "Password", password);
        click(d, "Log in");
    }

    /** Logs a browser in without the login page, for tests that are not about logging in. */
    protected static void signIn(WebDriver d, JsonNode data, String account) {
        open(d, "/login");
        JsonNode u = data.at(account);
        Market.ok(new Api(d).withCookie("POST", "/auth/login", Api.json("identifier", u.get("phone").asText(), "password", data.get("password").asText())));
    }

    /** Saves a screenshot to target/screenshots/<name>.png (used as test evidence). */
    protected static void screenshot(WebDriver d, String name) {
        try {
            Thread.sleep(700); // let animations and late data finish so the picture matches what a user sees
            Files.createDirectories(SHOTS);
            Path file = ((TakesScreenshot) d).getScreenshotAs(OutputType.FILE).toPath();
            Files.copy(file, SHOTS.resolve(name + ".png"), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Records what the system really did (the "Actual Result" in the report). */
    protected static void actual(String text) {
        AtcExtension.actual(text);
    }

    /** One checked row of a test case that has several inputs: compares and records expected and actual. */
    protected static void row(String testCase, String value, Object expected, Object actualValue) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("case", testCase);
        r.put("value", value);
        r.put("expected", String.valueOf(expected));
        r.put("actual", String.valueOf(actualValue));
        r.put("status", String.valueOf(expected).equals(String.valueOf(actualValue)) ? "Pass" : "Fail");
        AtcExtension.addRow(r);
        assertEquals(String.valueOf(expected), String.valueOf(actualValue), testCase);
    }

    private static String quote(String s) {
        return s.contains("'") ? "\"" + s + "\"" : "'" + s + "'";
    }
}
