package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.openqa.selenium.WebDriver;

/** Base for tests that use the seeded marketplace accounts. */
abstract class MarketTest extends BaseUiTest {
    protected JsonNode data;
    protected Api api;
    protected Market m;

    @BeforeAll
    void startMarket() {
        data = TestData.seed();
        WebDriver helper = newBrowser(); // not logged in; only sends API requests
        open(helper, "/login");
        api = new Api(helper);
        m = new Market(api, data);
    }

    @AfterAll
    void stopMarket() {
        closeBrowsers();
        TestData.cleanup();
    }

    /** A new browser that is logged in with a seeded account. */
    protected WebDriver browserOf(String account) {
        return browserOf(account, 1366, 900);
    }

    protected WebDriver browserOf(String account, int width, int height) {
        WebDriver d = newBrowser(width, height);
        signIn(d, data, account);
        return d;
    }

    protected String text(String pointer) {
        return data.at(pointer).asText();
    }
}
