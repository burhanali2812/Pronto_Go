package com.prontogo.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.WebDriver;

import java.nio.file.Path;

import static com.prontogo.e2e.Api.json;
import static com.prontogo.e2e.Atc.Kind.BOUNDARY;
import static com.prontogo.e2e.Atc.Kind.EXCEPTION;
import static com.prontogo.e2e.Atc.Kind.NEGATIVE;
import static com.prontogo.e2e.Atc.Kind.POSITIVE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** CNIC and utility bill check by OCR, and the admin's review. The documents are drawn by the test. */
class Atc79VerificationTest extends MarketTest {
    private static final String NAME = "Muhammad Ali Khan";
    private static final String GOOD = "/newProviders/0";
    private static final String MISMATCH = "/newProviders/1";
    private static final String BLURRED = "/newProviders/2";
    private WebDriver admin;
    private Path bill;

    @BeforeAll
    void start() {
        admin = browserOf("/admin");
        bill = TestImages.bill("bill.jpg", "SHOP NO 12 STREET 5", "G-10 MARKAZ ISLAMABAD");
    }

    private final String goodNumber = newCnic();

    /** 13 digits starting with 9, a range that no real card uses. */
    private static String newCnic() {
        return "9" + String.format("%012d", (long) (Math.random() * 1e12));
    }

    private static String dashed(String n) {
        return n.substring(0, 5) + "-" + n.substring(5, 12) + "-" + n.substring(12);
    }

    private JsonNode profile(String provider) {
        return Market.ok(api.get(m.token(provider), "/providers/me")).get("provider");
    }

    private void waitForStatus(String provider, String status) {
        eventually("verification is " + status, 180, () -> {
            JsonNode p = profile(provider);
            return p.get("verificationStatus").asText().equals(status) && !p.path("verificationChecking").asBoolean();
        });
    }

    private void upload(String provider, Path cnic) {
        Market.ok(api.upload(m.token(provider), "/providers/me/documents/cnic-front", "file", cnic, "image/jpeg"));
        Market.ok(api.upload(m.token(provider), "/providers/me/documents/utility-bill", "file", bill, "image/jpeg"));
    }

    private Api.Reply submit(String provider, String name, String number) {
        return api.call(m.token(provider), "POST", "/providers/me/verification", json("cnicName", name, "cnicNumber", number));
    }

    private JsonNode seenByAdmin(String provider) {
        return Market.ok(api.get(m.token("/admin"), "/admin/providers/" + text(provider + "/profileId"))).get("provider");
    }

    @Test
    @Atc(id = "ATC-79", req = {"M6-FE-1", "M6-FE-2"}, feature = "OCR verification", kind = POSITIVE, objective = "Matching documents are read by OCR and the business is approved automatically",
            input = "CNIC photo and utility bill with the same name, CNIC number and address as the form", expected = "All three checks match; status Approved without an admin")
    void atc79_autoApproved() {
        WebDriver p = browserOf(GOOD);
        open(p, "/provider/setup");
        waitForText(p, "CNIC — front side");
        chooseFile(p, 0, TestImages.cnic("cnic.jpg", NAME, dashed(goodNumber)));
        eventually("CNIC photo is saved", 60, () -> profile(GOOD).at("/setup/documents/CNIC_FRONT").asBoolean());
        chooseFile(p, 1, bill);
        eventually("bill photo is saved", 60, () -> profile(GOOD).at("/setup/documents/UTILITY_BILL").asBoolean());
        type(p, "Name as on CNIC", NAME);
        type(p, "CNIC number", goodNumber);
        screenshot(p, "ATC-79_documents");
        click(p, "Submit for verification");
        waitForStatus(GOOD, "APPROVED");
        waitForText(p, "Your business is verified");
        screenshot(p, "ATC-79_verified");
        JsonNode a = seenByAdmin(GOOD);
        for (String check : new String[] {"name", "cnicNumber", "address"}) row("Check: " + check, "Text read by Tesseract", "MATCH", a.at("/verificationChecks/checks/" + check + "/status").asText());
        assertTrue(a.get("autoApproved").asBoolean());
        actual("Name, CNIC number and address MATCH; \"Your business is verified\" shown, approved automatically");
    }

    @Test
    @Atc(id = "ATC-80", req = {"M6-FE-1", "M6-FE-2"}, feature = "OCR verification", kind = BOUNDARY, objective = "The form cannot be sent without both documents and all 13 CNIC digits",
            input = "No photos, CNIC number with 12 digits", expected = "Three field errors; nothing is submitted")
    void atc80_incomplete() {
        WebDriver p = browserOf(MISMATCH);
        open(p, "/provider/setup");
        waitForText(p, "CNIC — front side");
        type(p, "CNIC number", "352021234567");
        click(p, "Submit for verification");
        waitForText(p, "Enter all 13 digits of your CNIC number");
        assertTrue(pageHasText(p, "Upload the front of your CNIC") && pageHasText(p, "Upload a utility bill for your shop"));
        screenshot(p, "ATC-80_incomplete");
        assertEquals("NOT_SUBMITTED", profile(MISMATCH).get("verificationStatus").asText());
        actual("Errors on both documents and the CNIC number; status stayed Not submitted");
    }

    @Test
    @Atc(id = "ATC-81", req = {"M6-FE-4", "M6-FE-5"}, feature = "Document mismatch", kind = NEGATIVE, objective = "A name that differs from the CNIC is detected and sent to the admin",
            input = "CNIC of Muhammad Ali Khan, typed name Bilal Ahmed", expected = "Not approved; status Pending; the admin gets an alert")
    void atc81_mismatch() {
        String number = newCnic();
        upload(MISMATCH, TestImages.cnic("cnic-mismatch.jpg", NAME, dashed(number)));
        Market.ok(submit(MISMATCH, "Bilal Ahmed", number));
        eventually("the checks are finished", 180, () -> seenByAdmin(MISMATCH).hasNonNull("verificationChecks"));
        JsonNode a = seenByAdmin(MISMATCH);
        row("Name check", "Bilal Ahmed / Muhammad Ali Khan", "MISMATCH", a.at("/verificationChecks/checks/name/status").asText());
        row("CNIC number check", "Same number", "MATCH", a.at("/verificationChecks/checks/cnicNumber/status").asText());
        row("Verification status", "After the check", "PENDING", a.get("verificationStatus").asText());
        String profileId = text(MISMATCH + "/profileId");
        eventually("admin alert is saved", 20, () -> Market.ok(api.get(m.token("/admin"), "/notifications")).toString().contains(profileId));
        open(admin, "/notifications");
        waitForText(admin, "Provider needs review");
        open(admin, "/admin/providers/" + profileId);
        waitForText(admin, "Did not match");
        screenshot(admin, "ATC-81_admin-review");
        actual("Name check MISMATCH; status Pending; admin received \"Provider needs review\"");
    }

    @Test
    @Atc(id = "ATC-82", req = "M6-FE-5", feature = "Low-quality document", kind = EXCEPTION, objective = "An unreadable CNIC photo is sent to the admin instead of being approved",
            input = "Blurred CNIC photo, correct details", expected = "Check result \"Could not read\"; status Pending")
    void atc82_blurred() {
        String number = newCnic();
        upload(BLURRED, TestImages.blurred(TestImages.cnic("cnic-clear.jpg", NAME, dashed(number)), "cnic-blurred.jpg"));
        Market.ok(submit(BLURRED, NAME, number));
        eventually("the checks are finished", 180, () -> seenByAdmin(BLURRED).hasNonNull("verificationChecks"));
        WebDriver p = browserOf(BLURRED);
        open(p, "/provider/setup");
        waitForText(p, "Sent for review");
        waitForText(p, "Could not read");
        screenshot(p, "ATC-82_unreadable");
        JsonNode a = seenByAdmin(BLURRED);
        row("CNIC number check", "Blurred photo", "UNREADABLE", a.at("/verificationChecks/checks/cnicNumber/status").asText());
        row("Verification status", "After the check", "PENDING", a.get("verificationStatus").asText());
        actual("\"Could not read\" and \"Sent for review\" shown; status Pending");
    }

    @Test
    @Atc(id = "ATC-83", req = {"M6-FE-1", "M6-FE-4"}, feature = "Duplicate CNIC", kind = NEGATIVE, objective = "One CNIC cannot be used for two businesses",
            input = "CNIC number of the business approved in ATC-79", expected = "409; the second business is not submitted with this number")
    void atc83_duplicateCnic() {
        Api.Reply r = submit(MISMATCH, NAME, goodNumber);
        assertEquals(409, r.status(), r.message());
        actual("409 \"" + r.message() + "\"");
    }

    @Test
    @Atc(id = "ATC-84", req = "M6-FE-5", feature = "Admin review", kind = NEGATIVE, objective = "The admin must give a reason to reject a business",
            input = "Reject with an empty reason, then with \"The name does not match the CNIC\"", expected = "Refused without a reason; with a reason the provider sees it")
    void atc84_reject() {
        open(admin, "/admin/providers/" + text(MISMATCH + "/profileId"));
        click(admin, "Reject");
        click(admin, "Confirm rejection");
        waitForText(admin, "Give a short reason the provider can act on");
        type(admin, "Reason (shown to the provider)", "The name does not match the CNIC");
        click(admin, "Confirm rejection");
        waitForText(admin, "Provider rejected");
        screenshot(admin, "ATC-84_rejected");
        assertEquals("REJECTED", profile(MISMATCH).get("verificationStatus").asText());
        assertEquals("The name does not match the CNIC", profile(MISMATCH).get("verificationNote").asText());
        actual("Empty reason refused; then status Rejected and the provider sees the reason");
    }

    @Test
    @Atc(id = "ATC-85", req = "M6-FE-5", feature = "Admin review", kind = POSITIVE, objective = "A business approved by the admin can go online",
            input = "Admin approves the business from ATC-82; the provider switches to online", expected = "Status Approved; the provider is online")
    void atc85_approve() {
        open(admin, "/admin/providers/" + text(BLURRED + "/profileId"));
        click(admin, "Approve provider");
        acceptQuestion(admin);
        waitForText(admin, "Provider approved.");
        assertEquals("APPROVED", profile(BLURRED).get("verificationStatus").asText());
        WebDriver p = browserOf(BLURRED);
        open(p, "/provider");
        clickOn(p, "//button[@aria-label='Receive customer requests']");
        waitForText(p, "You are online");
        screenshot(p, "ATC-85_online");
        actual("\"Provider approved.\"; provider page shows \"You are online\"");
    }

    @Test
    @Atc(id = "ATC-86", req = "M6-FE-1", feature = "Document privacy", kind = NEGATIVE, objective = "A CNIC photo can be opened only by its owner and the admin",
            input = "Same CNIC file opened by 5 different users", expected = "200 for owner and admin; 401, 403 or 404 for others")
    void atc86_privateDocuments() {
        String file = "/documents/" + seenByAdmin(GOOD).at("/documents/0/id").asText() + "/file";
        row("Owner", "CNIC photo", 200, api.get(m.token(GOOD), file).status());
        row("Administrator", "CNIC photo", 200, api.get(m.token("/admin"), file).status());
        row("Another provider", "CNIC photo", 404, api.get(m.token("/provider"), file).status());
        row("Customer", "CNIC photo", 403, api.get(m.token("/customer"), file).status());
        row("Not logged in", "CNIC photo", 401, api.get(null, file).status());
        actual("200 for owner and admin; 404, 403 and 401 for the others");
    }

    @Test
    @Atc(id = "ATC-87", req = "M6-FE-5", feature = "Provider status", kind = NEGATIVE, objective = "A business that is not verified cannot go online",
            input = "Provider with status Pending switches to online", expected = "The server refuses")
    void atc87_unverified() {
        String account = "/ineligible/notVerified";
        Api.Reply r = api.call(m.token(account), "PATCH", "/providers/me/online", json("isOnline", true));
        assertEquals(403, r.status(), r.message());
        actual("403 \"" + r.message() + "\"");
    }
}
