export function mapFirestorePermissionError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: string }).code || "")
      : "";

  if (code === "permission-denied") {
    return "You do not have permission to perform this action.";
  }

  if (code === "unavailable") {
    return "Service is temporarily unavailable. Please try again.";
  }

  return "Something went wrong. Please try again.";
}
