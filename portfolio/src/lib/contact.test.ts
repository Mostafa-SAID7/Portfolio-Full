import { expect, it, vi } from "vitest";
import { submitContact } from "./contact";

it("maps server validation errors onto the form's own field names", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const body = {
    message: "Validation failed",
    errors: { Email: ["Bad email."], Subject: ["Too long."] },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status: 400 })),
  );
  const outcome = await submitContact({ name: "n", email: "e", subject: "s", message: "m" });
  expect(outcome.fieldErrors).toEqual({ email: "Bad email.", subject: "Too long." });
});
