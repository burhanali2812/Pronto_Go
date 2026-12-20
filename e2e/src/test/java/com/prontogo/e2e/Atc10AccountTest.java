package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.WebDriver;

import static com.prontogo.e2e.Atc.Kind.BOUNDARY;
import static com.prontogo.e2e.Atc.Kind.EXCEPTION;
import static com.prontogo.e2e.Atc.Kind.NEGATIVE;
import static com.prontogo.e2e.Atc.Kind.POSITIVE;
import static org.junit.jupiter.api.Assertions.assertEquals;

/** Sign-up, login, logout, page protection and profile, through the pages. */
class Atc10AccountTest extends BaseUiTest {
    private JsonNode data;
    private String password;
    private WebDriver d;

    @BeforeAll
    void seed() {
        data = TestData.seed();
        password = data.get("password").asText();
        d = newBrowser();
    }

    @AfterAll
    void cleanup() {
        closeBrowsers();
        TestData.cleanup();
    }

    /** Every test starts logged out. */
    @BeforeEach
    void logOut() {
        open(d, "/login");
        new Api(d).withCookie("POST", "/auth/logout", null);
    }

    @AfterEach
    void blank() {
        d.get("about:blank");
    }

    private static String newEmail() {
        return "ui." + System.nanoTime() + "@test.prontogo.invalid";
    }

    static String newPhone() {
        return "0399" + String.format("%07d", (long) (Math.random() * 1e7));
    }

    private void fillSignUp(String name, String email, String phone, String pass) {
        open(d, "/register");
        type(d, "Full name", name);
        type(d, "Email", email);
        type(d, "Mobile number", phone);
        type(d, "Password", pass);
        click(d, "Create account");
    }

    @Test
    @Atc(id = "ATC-10", req = "User accounts", feature = "Sign-up", kind = POSITIVE, objective = "A customer signs up with valid details",
            input = "Name: Ayesha Noor, new e-mail, new mobile number, password: Secret1234", expected = "Account is created and the customer home page opens")
    void atc10_signUp() {
        fillSignUp("Ayesha Noor", newEmail(), newPhone(), "Secret1234");
        waitForPath(d, "/app");
        waitForText(d, "Ayesha Noor");
        screenshot(d, "ATC-10_signed-up");
        actual("Account created; customer home page opened for Ayesha Noor");
    }

    @Test
    @Atc(id = "ATC-11", req = "User accounts", feature = "Sign-up", kind = NEGATIVE, objective = "Sign-up shows an error on every invalid field",
            input = "Name: Ali 2, E-mail: abc.gmail.com, Mobile: 12345, Password: onlyletters", expected = "Four field errors; no account is created")
    void atc11_signUpInvalid() {
        fillSignUp("Ali 2", "abc.gmail.com", "12345", "onlyletters");
        waitForText(d, "Use English letters and spaces only");
        screenshot(d, "ATC-11_field-errors");
        assertEquals("Enter a valid email address, e.g. ali@gmail.com", errorOf(d, "Email"));
        assertEquals("Enter an 11-digit mobile number starting with 03, e.g. 03001234567", errorOf(d, "Mobile number"));
        assertEquals("Use at least one letter and one number", errorOf(d, "Password"));
        assertEquals("/register", path(d));
        actual("Errors shown on name, e-mail, mobile and password; stayed on the sign-up page");
    }

    @Test
    @Atc(id = "ATC-12", req = "User accounts", feature = "Sign-up", kind = BOUNDARY, objective = "The sign-up page applies the 8-character password limit",
            input = "Password: Abcdef1 (7 characters), then Abcdef12 (8 characters)", expected = "7 characters refused, 8 characters accepted")
    void atc12_passwordLength() {
        fillSignUp("Ali", "not-an-email", newPhone(), "Abcdef1"); // the wrong e-mail keeps the form from being sent
        assertEquals("Use at least 8 characters", errorOf(d, "Password"));
        type(d, "Password", "Abcdef12");
        click(d, "Create account");
        waitForText(d, "Enter a valid email address");
        assertEquals("", errorOf(d, "Password"));
        actual("7 characters: \"Use at least 8 characters\"; 8 characters: no error");
    }

    @Test
    @Atc(id = "ATC-13", req = "User accounts", feature = "Sign-up", kind = EXCEPTION, objective = "The same e-mail cannot have two accounts",
            input = "E-mail of an existing customer, other details valid", expected = "Sign-up is refused with a message on the e-mail field")
    void atc13_duplicateEmail() {
        fillSignUp("Copy Customer", data.at("/customer/email").asText(), newPhone(), "Secret1234");
        waitForText(d, "An account with this email already exists");
        screenshot(d, "ATC-13_duplicate-email");
        assertEquals("An account with this email already exists", errorOf(d, "Email"));
        actual("Refused: \"An account with this email already exists\"");
    }

    private void loginLandsOn(String identifier, String home, String shot) {
        login(d, identifier, password);
        waitForPath(d, home);
        waitForText(d, "Log out");
        screenshot(d, shot);
        actual("Redirected to " + path(d) + " with the navigation of this role");
    }

    @Test
    @Atc(id = "ATC-14", req = "User accounts", feature = "Login", kind = POSITIVE, objective = "Login as Customer opens the customer pages",
            input = "Customer e-mail, Password: Secret#1234", expected = "Customer home with the customer navigation bar is displayed")
    void atc14_loginCustomer() {
        loginLandsOn(data.at("/customer/email").asText(), "/app", "ATC-14_customer-home");
    }

    @Test
    @Atc(id = "ATC-15", req = "User accounts", feature = "Login", kind = POSITIVE, objective = "Login as Service Provider opens the provider pages",
            input = "Provider e-mail, Password: Secret#1234", expected = "Provider dashboard with the provider navigation bar is displayed")
    void atc15_loginProvider() {
        loginLandsOn(data.at("/provider/email").asText(), "/provider", "ATC-15_provider-home");
    }

    @Test
    @Atc(id = "ATC-16", req = "User accounts", feature = "Login", kind = POSITIVE, objective = "Login as Worker with a mobile number opens the worker pages",
            input = "Worker mobile number, Password: Secret#1234", expected = "Worker home with the worker navigation bar is displayed")
    void atc16_loginWorker() {
        loginLandsOn(data.at("/provider/workers/0/phone").asText(), "/worker", "ATC-16_worker-home");
    }

    @Test
    @Atc(id = "ATC-17", req = "User accounts", feature = "Login", kind = POSITIVE, objective = "Login as Administrator opens the admin pages",
            input = "Admin e-mail, Password: Secret#1234", expected = "Admin dashboard with the admin navigation bar is displayed")
    void atc17_loginAdmin() {
        loginLandsOn(data.at("/admin/email").asText(), "/admin", "ATC-17_admin-home");
    }

    @Test
    @Atc(id = "ATC-18", req = "User accounts", feature = "Login", kind = NEGATIVE, objective = "Login with a wrong password is refused",
            input = "Customer e-mail, Password: Wrong#9999", expected = "Login is refused with an error message")
    void atc18_wrongPassword() {
        login(d, data.at("/customer/email").asText(), "Wrong#9999");
        waitForText(d, "Incorrect email/phone or password");
        screenshot(d, "ATC-18_wrong-password");
        assertEquals("/login", path(d));
        actual("Refused: \"Incorrect email/phone or password\"");
    }

    @Test
    @Atc(id = "ATC-19", req = "User accounts", feature = "Login", kind = NEGATIVE, objective = "Login with a badly formed mobile number is refused",
            input = "Mobile: 12345, Password: Secret1234", expected = "Field error; nothing is sent to the server")
    void atc19_badPhone() {
        login(d, "12345", "Secret1234");
        waitForText(d, "Enter an 11-digit mobile number");
        assertEquals("/login", path(d));
        actual("Field error: \"Enter an 11-digit mobile number starting with 03\"");
    }

    @Test
    @Atc(id = "ATC-20", req = "User accounts", feature = "Login", kind = EXCEPTION, objective = "A suspended account cannot log in",
            input = "Correct e-mail and password of a suspended account", expected = "Login is refused and the user is told the account is suspended")
    void atc20_suspended() {
        login(d, data.at("/suspended/email").asText(), password);
        waitForText(d, "This account is suspended");
        assertEquals("/login", path(d));
        actual("Refused: \"This account is suspended. Please contact support.\"");
    }

    @Test
    @Atc(id = "ATC-21", req = "User accounts", feature = "Page protection", kind = EXCEPTION, objective = "A protected page cannot be opened without logging in",
            input = "Open /app/request/new while logged out", expected = "The login page opens instead")
    void atc21_loggedOut() {
        open(d, "/app/request/new");
        waitForPath(d, "/login");
        actual("Redirected to /login");
    }

    @Test
    @Atc(id = "ATC-22", req = "User accounts", feature = "Page protection", kind = NEGATIVE, objective = "A customer cannot open an admin page",
            input = "Logged in as customer, open /admin/providers", expected = "The customer is sent back to the customer home")
    void atc22_wrongRole() {
        signIn(d, data, "/customer");
        open(d, "/admin/providers");
        waitForPath(d, "/app");
        actual("Redirected to /app");
    }

    @Test
    @Atc(id = "ATC-23", req = "User accounts", feature = "Logout", kind = POSITIVE, objective = "Logout ends the session",
            input = "Log out, confirm, then open /app again", expected = "The login page opens; the session is no longer valid")
    void atc23_logout() {
        signIn(d, data, "/customer");
        open(d, "/app");
        click(d, "Log out");
        clickInDialog(d, "Log out");
        waitForPath(d, "/login");
        open(d, "/app");
        waitForPath(d, "/login");
        actual("Session ended; /app redirected to /login");
    }

    @Test
    @Atc(id = "ATC-24", req = "User accounts", feature = "Profile", kind = POSITIVE, objective = "A changed profile name is saved in the database",
            input = "Full name: Sara Ahmed Khan, save, reload the page", expected = "The new name is still shown after reloading")
    void atc24_profile() {
        signIn(d, data, "/customer");
        open(d, "/profile");
        type(d, "Full name", "Sara Ahmed Khan");
        clickOn(d, "(//form//button[@type='submit'])[1]");
        eventually("the new name is saved", 20, () -> new Api(d).withCookie("GET", "/auth/me", null).body().toString().contains("Sara Ahmed Khan"));
        d.navigate().refresh();
        waitForText(d, "Sara Ahmed Khan");
        assertEquals("Sara Ahmed Khan", field(d, "Full name").getAttribute("value"));
        actual("\"Sara Ahmed Khan\" shown after reloading");
    }

    @Test
    @Atc(id = "ATC-25", req = "User accounts", feature = "Profile", kind = NEGATIVE, objective = "The password cannot be changed without the current password",
            input = "Wrong current password, new password: NewSecret123", expected = "Refused; the old password still works")
    void atc25_changePassword() {
        signIn(d, data, "/customer2");
        Api api = new Api(d);
        Api.Reply r = api.withCookie("POST", "/users/me/password", Api.json("currentPassword", "Wrong#9999", "newPassword", "NewSecret123"));
        assertEquals(400, r.status(), r.message());
        api.login(data.at("/customer2/email").asText(), password);
        actual("Refused (400): \"" + r.message() + "\"; login with the old password works");
    }
}
