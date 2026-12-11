import { get, post } from "./api";
import type { FeedbackCategory, FeedbackEntry } from "./types";

export interface FeedbackPayload {
  rating: number;
  category?: FeedbackCategory;
  message: string;
  return?: string;
}

export const feedbackService = {
  async create(payload: FeedbackPayload): Promise<void> {
    await post("/feedback", payload);
  },

  async mine(): Promise<FeedbackEntry[]> {
    const response = await get<FeedbackEntry[]>("/feedback/mine");
    return response.data ?? [];
  },
};
