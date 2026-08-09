import { mapFirestorePermissionError } from "../utils/firestore-errors";

describe("firestore permission failure handling", () => {
  it("maps permission-denied clearly", () => {
    expect(mapFirestorePermissionError({ code: "permission-denied" })).toBe(
      "You do not have permission to perform this action.",
    );
  });

  it("maps unavailable service errors", () => {
    expect(mapFirestorePermissionError({ code: "unavailable" })).toBe(
      "Service is temporarily unavailable. Please try again.",
    );
  });

  it("falls back to generic error for unknown cases", () => {
    expect(mapFirestorePermissionError({ code: "something-else" })).toBe(
      "Something went wrong. Please try again.",
    );
  });
});
