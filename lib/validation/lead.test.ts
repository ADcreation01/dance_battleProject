import * as z from "zod/mini";
import { describe, expect, it } from "vitest";
import { leadSchema, type LeadInput } from "./lead";

const good = {
  name: "Meera",
  phone: "+91 98450 12345",
  city: "Bengaluru",
  organization: "",
  eventType: "Battle",
  expectedDate: "",
  message: "",
  website: "",
} satisfies LeadInput;

const errorsFor = (input: unknown) => {
  const result = z.safeParse(leadSchema, input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
};

describe("PUB-4: Talk to us form", () => {
  it("accepts the required fields and cleans up the phone number", () => {
    const result = z.safeParse(leadSchema, good);
    expect(result.success && result.data.phone).toBe("9845012345");
  });

  it.each(["9845012345", "09845012345", "919845012345", "98450-12345"])("accepts %s", (phone) => {
    expect(errorsFor({ ...good, phone })).toEqual([]);
  });

  it.each(["12345", "5845012345", "98450123456", "abcdefghij"])("rejects %s", (phone) => {
    expect(errorsFor({ ...good, phone })).toEqual(["phone"]);
  });

  it("asks for name, city and event type", () => {
    expect(errorsFor({ ...good, name: " ", city: "", eventType: "" })).toEqual([
      "name",
      "city",
      "eventType",
    ]);
  });
});
