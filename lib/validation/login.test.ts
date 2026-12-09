import { describe, expect, it } from "vitest";
import { codeSchema, emailSchema } from "./login";

describe("AUTH-1 login forms", () => {
  it("accepts an email and tidies it", () => {
    expect(emailSchema.safeParse({ email: "  Name@Example.COM " }).data?.email).toBe(
      "name@example.com",
    );
  });

  it("asks for a real email", () => {
    const result = emailSchema.safeParse({ email: "name@" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Enter a valid email, like name@example.com.");
  });

  it("accepts a code pasted with spaces", () => {
    expect(codeSchema.safeParse({ code: "123 456" }).data?.code).toBe("123456");
  });

  it("rejects a short or lettered code and says what to do", () => {
    for (const code of ["12345", "12345a", ""]) {
      const result = codeSchema.safeParse({ code });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe("Enter the 6-digit code from your email.");
    }
  });
});
