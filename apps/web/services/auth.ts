import type { LoginRequest, LoginResponse, RegisterRequest, RegisterResponse } from "@slotix/types";
import { apiFetch, setAccessToken } from "./api-client";

export async function login(input: LoginRequest): Promise<LoginResponse> {
  const result = await apiFetch<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  setAccessToken(result.accessToken);
  return result;
}

// No session comes back: the account can only sign in after its email is verified.
export async function register(input: RegisterRequest): Promise<RegisterResponse> {
  return apiFetch<RegisterResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
