export type AuthRouteInput = {
  loading: boolean;
  user: { uid: string } | null;
  isAdmin: boolean;
};

export type AuthRouteResult =
  | "LOADING"
  | "/(auth)/log-in"
  | "/(tabs)"
  | "/(admin)/users";

export function resolveInitialRoute(input: AuthRouteInput): AuthRouteResult {
  if (input.loading) return "LOADING";
  if (!input.user) return "/(auth)/log-in";
  return input.isAdmin ? "/(admin)/users" : "/(tabs)";
}
