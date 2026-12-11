import { z } from "zod";

const phoneRegex = /^[0-9+\-\s()]{7,20}$/;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required").max(100),
    email: z.string().trim().email("Enter a valid email address"),
    phone: z.string().trim().regex(phoneRegex, "Enter a valid phone number"),
    organizationId: z.string().trim().max(50).optional().or(z.literal("")),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Za-z]/, "Password must contain at least one letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Za-z]/, "Password must contain at least one letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  phone: z.string().trim().regex(phoneRegex, "Enter a valid phone number"),
  organizationId: z.string().trim().max(50).optional().or(z.literal("")),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Za-z]/, "Password must contain at least one letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

const baseItemSchema = {
  itemName: z.string().trim().min(2, "Item name is required").max(120),
  category: z.string().min(1, "Select a category"),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(2000),
  color: z.string().trim().min(1, "Colour is required").max(40),
  brand: z.string().trim().max(80).optional().or(z.literal("")),
  eventDate: z.string().min(1, "Select the date"),
  location: z.string().min(1, "Select a location"),
  privateDetails: z.string().trim().max(1500).optional().or(z.literal("")),
};

export const lostItemSchema = z.object({
  ...baseItemSchema,
  contactPreference: z.enum(["email", "phone", "in_app"]).default("in_app"),
});

export const foundItemSchema = z.object({
  ...baseItemSchema,
  itemCondition: z
    .enum(["new", "good", "fair", "poor", "damaged"])
    .default("good"),
  custodyLocation: z.string().trim().max(200).optional().or(z.literal("")),
  handedToSecurity: z.boolean().default(false),
});

export const claimSchema = z.object({
  explanation: z
    .string()
    .trim()
    .min(20, "Explain how the item belongs to you (at least 20 characters)")
    .max(2000),
  purchaseDate: z.string().optional().or(z.literal("")),
  privateDetails: z
    .string()
    .trim()
    .min(5, "Provide private identifying details")
    .max(1500),
  additionalInfo: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const claimReviewSchema = z.object({
  status: z.enum(["under_review", "approved", "rejected"]),
  reason: z.string().trim().max(1000).optional().or(z.literal("")),
  infoRequest: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const infoResponseSchema = z.object({
  response: z.string().trim().min(5, "Provide a response").max(1500),
});

export const returnScheduleSchema = z.object({
  collectionLocation: z
    .string()
    .trim()
    .min(2, "Collection location is required")
    .max(200),
  scheduledDate: z.string().min(1, "Select a collection date"),
  handledBy: z.string().optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  icon: z.string().trim().max(50).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export const locationSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  code: z.string().trim().max(20).optional().or(z.literal("")),
  building: z.string().trim().max(120).optional().or(z.literal("")),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export const staffSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().regex(phoneRegex, "Enter a valid phone number"),
  organizationId: z.string().trim().max(50).optional().or(z.literal("")),
  role: z.enum(["security", "admin"]),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Za-z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
});

export const settingsSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, "Organization name is required")
    .max(150),
  allowRegistration: z.boolean(),
  matchThreshold: z.coerce.number().min(0).max(100),
  imageMatchWeight: z.coerce.number().min(0).max(50),
  maxImagesPerItem: z.coerce.number().min(1).max(5),
  claimAutoCloseDays: z.coerce.number().min(1).max(365),
  contactEmail: z
    .string()
    .trim()
    .email("Enter a valid email")
    .optional()
    .or(z.literal("")),
  maintenanceNotice: z.string().trim().max(500).optional().or(z.literal("")),
});

export const broadcastSchema = z.object({
  title: z.string().trim().min(3, "Title is required").max(150),
  message: z.string().trim().min(5, "Message is required").max(1000),
  role: z.enum(["all", "user", "security", "admin"]).default("all"),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type ProfileValues = z.infer<typeof profileSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type LostItemValues = z.infer<typeof lostItemSchema>;
export type FoundItemValues = z.infer<typeof foundItemSchema>;
export type ClaimValues = z.infer<typeof claimSchema>;
export type ClaimReviewValues = z.infer<typeof claimReviewSchema>;
export type ReturnScheduleValues = z.infer<typeof returnScheduleSchema>;
export type CategoryValues = z.infer<typeof categorySchema>;
export type LocationValues = z.infer<typeof locationSchema>;
export type StaffValues = z.infer<typeof staffSchema>;
export type SettingsValues = z.infer<typeof settingsSchema>;
export type BroadcastValues = z.infer<typeof broadcastSchema>;
