import { describe, expect, it } from "vitest";
import { type DueMail, parseDueMails, ticketCode, ticketEmail } from "./ticket-email";

const mail: DueMail = {
  id: "11111111-2222-4333-8444-555555555555",
  ticket_id: "11111111-2222-4333-8444-555555555556",
  to_email: "dancer@example.com",
  name: "Raze",
  event_title: "Winter Clash",
  venue: "Kanteerava Hall",
  city: "Bengaluru",
  // 26 Dec 2026, 11:00 in Kolkata
  starts_at: "2026-12-26T05:30:00+00:00",
  category: "1v1 Open",
  entry_no: 42,
};

describe("PAY-2 the ticket email", () => {
  it("says what, when, where and which ticket, in IST", () => {
    const { subject, text } = ticketEmail(mail, "https://app.example.com");
    expect(subject).toBe("Your ticket for Winter Clash");
    expect(text).toContain("Hi Raze,");
    expect(text).toContain("Category: 1v1 Open");
    expect(text).toContain("When: Sat, 26 Dec 2026, 11:00 AM (IST)");
    expect(text).toContain("Where: Kanteerava Hall, Bengaluru");
    expect(text).toContain("Ticket number: BK-0042");
  });

  it("links to the ticket wallet and never carries a QR token", () => {
    const { text, html } = ticketEmail(mail, "https://app.example.com/");
    expect(text).toContain("https://app.example.com/dancer/tickets");
    expect(html).toContain('href="https://app.example.com/dancer/tickets"');
    expect(`${text}${html}`).not.toMatch(/\/t\/[A-Za-z0-9_-]{43}/);
  });

  it("addresses the mail to the ticket owner", () => {
    expect(ticketEmail(mail, "https://a.example").to).toEqual({
      email: "dancer@example.com",
      name: "Raze",
    });
  });

  it("cannot be used to inject markup through a name or an event title", () => {
    const { html } = ticketEmail(
      { ...mail, name: '<img src=x onerror="alert(1)">', event_title: "A & B <script>" },
      "https://a.example",
    );
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script>");
    expect(html).toContain("A &amp; B &lt;script&gt;");
  });

  it("leaves out an empty venue instead of printing a stray comma", () => {
    expect(ticketEmail({ ...mail, venue: "" }, "https://a.example").text).toContain(
      "Where: Bengaluru",
    );
  });

  it("pads the ticket number to four digits", () => {
    expect(ticketCode(7)).toBe("BK-0007");
    expect(ticketCode(12345)).toBe("BK-12345");
  });
});

describe("PAY-2 reading the due mails from the database", () => {
  it("accepts a list of mails and an empty list", () => {
    expect(parseDueMails([mail])).toHaveLength(1);
    expect(parseDueMails([])).toEqual([]);
  });

  it("refuses anything else rather than sending a broken mail", () => {
    expect(() => parseDueMails(null)).toThrow();
    expect(() => parseDueMails([{ ...mail, to_email: "not an address" }])).toThrow();
  });
});
