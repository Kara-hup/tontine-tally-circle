import { describe, expect, it } from "vitest";
import { contributionMessage, smsLink, whatsappLink } from "@/lib/messages";

describe("messages", () => {
  it("SMS goes to every member number", () => {
    expect(smsLink(["+225 07 01", "05-02"], "x")).toBe("sms:+2250701,0502?body=x");
  });
  it("WhatsApp link strips the plus sign", () => {
    expect(whatsappLink("+225 07", "a b")).toBe("https://wa.me/22507?text=a%20b");
  });
  it("message names member, amount and total", () => {
    const m = contributionMessage({ tontine: "T", member: "Awa", amount: 5000, currency: "FCFA", total: 20000, link: "L" });
    expect(m).toContain("Awa");
    expect(m).toContain("5\u202f000 FCFA");
    expect(m).toContain("20\u202f000 FCFA");
  });
});
