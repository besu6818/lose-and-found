import { get, post, put } from "./api";
import type { User } from "./types";

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  organizationId?: string;
  password: string;
  confirmPassword: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ResetPasswordPayload {
  token: string;
  password: string;
  confirmPassword: string;
}

export interface UpdateProfilePayload {
  fullName?: string;
  phone?: string;
  organizationId?: string;
  notificationPreferences?: {
    inApp: boolean;
    email: boolean;
    sms?: boolean;
    push?: boolean;
  };
  language?: "en" | "am" | "om";
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export const authService = {
  async register(payload: RegisterPayload): Promise<User> {
    const response = await post<{ user: User }>("/auth/register", payload);
    return response.data!.user;
  },

  async login(payload: LoginPayload): Promise<User> {
    const response = await post<{ user: User }>("/auth/login", payload);
    return response.data!.user;
  },

  async logout(): Promise<void> {
    await post("/auth/logout");
  },

  async me(): Promise<User> {
    const response = await get<{ user: User }>("/auth/me");
    return response.data!.user;
  },

  async forgotPassword(
    email: string,
  ): Promise<{ message: string; resetUrl?: string }> {
    const response = await post<{ resetUrl?: string }>(
      "/auth/forgot-password",
      { email },
    );
    return {
      message: response.message ?? "Reset instructions sent",
      resetUrl: response.data?.resetUrl,
    };
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<void> {
    await post("/auth/reset-password", payload);
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<User> {
    const response = await put<{ user: User }>("/users/profile", payload);
    return response.data!.user;
  },

  async uploadAvatar(file: File): Promise<User> {
    const form = new FormData();
    form.append("avatar", file);
    const response = await post<{ user: User }>("/users/avatar", form);
    return response.data!.user;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    await put("/users/password", payload);
  },

  async submitUniversityId(universityId: string): Promise<User> {
    const response = await post<{ user: User }>("/users/university-id", {
      universityId,
    });
    return response.data!.user;
  },
};
