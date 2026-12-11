import * as z from "zod/mini";
import { describe, expect, it } from "vitest";
import {
  digitsOnly,
  formatUtr,
  inviteSchema,
  isUtr,
  organizerApplicationSchema,
  registerSchema,
  utrHint,
} from "./registration";

const errorsFor = (schema: z.ZodMiniType, input: unknown) => {
  const result = z.safeParse(schema, input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
};

const good = {
  displayName: "Raze",
  fullName: "Rahul Shetty",
  phone: "98450 12345",
  city: "Bengaluru",
  agree: true,
};

describe("REG-1 registration form", () => {
  it("accepts a complete form and keeps the 10 digit phone", () => {
    const result = z.safeParse(registerSchema, good);
    expect(result.success && result.data.phone).toBe("9845012345");
  });

  it("asks for each missing field by name", () => {
    expect(
      errorsFor(registerSchema, { ...good, displayName: " ", fullName: "", city: "" }),
    ).toEqual(["displayName", "fullName", "city"]);
  });

  it("keeps the on-screen name short enough for the battle screen", () => {
    expect(errorsFor(registerSchema, { ...good, displayName: "x".repeat(25) })).toEqual([
      "displayName",
    ]);
  });

  it("needs the event rules accepted", () => {
    expect(errorsFor(registerSchema, { ...good, agree: false })).toEqual(["agree"]);
  });

  it("rejects numbers that are not Indian mobiles", () => {
    expect(errorsFor(registerSchema, { ...good, phone: "12345" })).toEqual(["phone"]);
  });
});

describe("PAY-1 UTR number", () => {
  it("formats 12 digits in groups of four", () => {
    expect(formatUtr("402188736612")).toBe("4021 8873 6612");
    expect(formatUtr("4021 88")).toBe("4021 88");
  });

  it("drops letters and extra digits while typing", () => {
    expect(formatUtr("ab4021 8873 6612 99")).toBe("4021 8873 6612");
    expect(digitsOnly("4021-88")).toBe("402188");
  });

  it("is valid only with exactly 12 digits", () => {
    expect(isUtr("4021 8873 6612")).toBe(true);
    expect(isUtr("4021 8873 661")).toBe(false);
  });

  it("says how many digits are missing", () => {
    expect(utrHint("")).toBe("");
    expect(utrHint("4021 8873 66")).toBe("2 more digits");
    expect(utrHint("4021 8873 661")).toBe("1 more digit");
    expect(utrHint("402188736612")).toBe("");
  });
});

describe("ORG-1 organizer application", () => {
  const application = {
    name: "Stage Night Collective",
    city: "Bengaluru",
    phone: "9845012345",
    social: "@stagenight",
    upiId: "stagenight@okhdfcbank",
  };

  it("accepts all five fields", () => {
    expect(errorsFor(organizerApplicationSchema, application)).toEqual([]);
  });

  it.each(["https://instagram.com/stagenight", "instagram.com/stagenight", "@stage.night"])(
    "accepts the social link %s",
    (social) => {
      expect(errorsFor(organizerApplicationSchema, { ...application, social })).toEqual([]);
    },
  );

  it("rejects a UPI ID without a bank and a social link that is not a link", () => {
    expect(
      errorsFor(organizerApplicationSchema, { ...application, upiId: "stagenight", social: "hi" }),
    ).toEqual(["social", "upiId"]);
  });

  it("rejects a link longer than the database takes", () => {
    const social = `instagram.com/${"a".repeat(200)}`;
    expect(errorsFor(organizerApplicationSchema, { ...application, social })).toEqual(["social"]);
  });
});

describe("PRO-2 crew invite", () => {
  it("lowercases a valid email", () => {
    const result = z.safeParse(inviteSchema, { email: " Tara@Example.com " });
    expect(result.success && result.data.email).toBe("tara@example.com");
  });

  it("rejects text that is not an email", () => {
    expect(errorsFor(inviteSchema, { email: "tara" })).toEqual(["email"]);
  });
});
