import { describe, expect, it } from "vitest";
import { formatReviewAuthorName } from "@/lib/review-presentation";

describe("Google review author display", () => {
  it("shows a reviewer's first name and surname initial", () => {
    expect(formatReviewAuthorName("Alex Johnson")).toBe("Alex J.");
    expect(formatReviewAuthorName("Alex Mary Johnson")).toBe("Alex J.");
  });
  it("keeps one-word names readable", () => {
    expect(formatReviewAuthorName("Vekara")).toBe("Vekara");
    expect(formatReviewAuthorName(" ")).toBe("Customer");
  });
});
