import { resolveInitialRoute } from "../utils/auth-routing";

describe("admin route protection", () => {
  it("returns loading state when auth is loading", () => {
    expect(
      resolveInitialRoute({ loading: true, user: null, isAdmin: false }),
    ).toBe("LOADING");
  });

  it("redirects unauthenticated users to login", () => {
    expect(
      resolveInitialRoute({ loading: false, user: null, isAdmin: false }),
    ).toBe("/(auth)/log-in");
  });

  it("routes admin users to admin area", () => {
    expect(
      resolveInitialRoute({
        loading: false,
        user: { uid: "admin-1" },
        isAdmin: true,
      }),
    ).toBe("/(admin)/users");
  });

  it("routes normal users to app tabs", () => {
    expect(
      resolveInitialRoute({
        loading: false,
        user: { uid: "user-1" },
        isAdmin: false,
      }),
    ).toBe("/(tabs)");
  });
});
