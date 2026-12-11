import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { MessageSquareHeart, Star } from "lucide-react";
import { feedbackService } from "@/services/feedback.service";
import { errorMessage } from "@/services/api";
import type { FeedbackCategory, FeedbackEntry } from "@/services/types";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, LoadingState } from "@/components/ui/states";
import {
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_STATUS_LABELS,
} from "@/utils/constants";
import { formatDate } from "@/utils/format";
import { cn } from "@/utils/cn";

function statusTone(status: string): "info" | "warning" | "success" {
  if (status === "resolved") return "success";
  if (status === "reviewed") return "warning";
  return "info";
}

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            "h-4 w-4",
            star <= value
              ? "fill-amber-400 text-amber-400"
              : "text-muted-foreground/40",
          )}
        />
      ))}
    </span>
  );
}

export default function FeedbackPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const returnId = searchParams.get("return") ?? undefined;
  const [rating, setRating] = useState(0);
  const [category, setCategory] = useState<FeedbackCategory>("service");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [entries, setEntries] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    feedbackService
      .mine()
      .then((result) => {
        if (active) setEntries(result);
      })
      .catch(() => {
        if (active) setEntries([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshToken]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (rating < 1) {
      toast.error("Choose a rating from 1 to 5 stars");
      return;
    }
    if (message.trim().length < 5) {
      toast.error("Please write at least 5 characters of feedback");
      return;
    }
    setSubmitting(true);
    try {
      await feedbackService.create({
        rating,
        category,
        message: message.trim(),
        return: returnId,
      });
      toast.success("Thank you for your feedback");
      setRating(0);
      setCategory("service");
      setMessage("");
      if (returnId) {
        searchParams.delete("return");
        setSearchParams(searchParams, { replace: true });
      }
      setRefreshToken((value) => value + 1);
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Feedback & ratings"
        description="Tell us how the lost and found service is working for you."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquareHeart className="h-4 w-4 text-primary" />
              Share your feedback
            </CardTitle>
            <CardDescription>
              {returnId
                ? "Your completed return is linked to this feedback, so you can rate it only once."
                : "Ratings and comments help the security office improve the service."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-5" noValidate>
              <div className="space-y-1.5">
                <Label>Rating</Label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} star${star === 1 ? "" : "s"}`}
                      className="rounded p-1 transition-transform hover:scale-110"
                    >
                      <Star
                        className={cn(
                          "h-7 w-7",
                          star <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-muted-foreground/40",
                        )}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-sm text-muted-foreground">
                    {rating > 0 ? `${rating} / 5` : "Tap to rate"}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="feedback-category">Topic</Label>
                <Select
                  id="feedback-category"
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value as FeedbackCategory)
                  }
                >
                  {Object.entries(FEEDBACK_CATEGORY_LABELS).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ),
                  )}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="feedback-message">Your feedback</Label>
                <Textarea
                  id="feedback-message"
                  rows={5}
                  maxLength={1000}
                  placeholder="What worked well? What could be better?"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                />
              </div>

              <Button type="submit" isLoading={submitting}>
                Submit feedback
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your previous feedback</CardTitle>
            <CardDescription>
              Responses from the lost and found team appear here.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading && entries.length === 0 && (
              <LoadingState label="Loading your feedback…" />
            )}

            {!loading && entries.length === 0 && (
              <EmptyState
                title="No feedback yet"
                description="Your submitted feedback will be listed here."
              />
            )}

            {entries.map((entry) => (
              <div key={entry.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <Stars value={entry.rating} />
                  <Badge tone={statusTone(entry.status)}>
                    {FEEDBACK_STATUS_LABELS[entry.status] ?? entry.status}
                  </Badge>
                </div>
                <p className="mt-2 text-sm">{entry.message}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {FEEDBACK_CATEGORY_LABELS[entry.category] ?? entry.category} ·{" "}
                  {formatDate(entry.createdAt)}
                </p>
                {entry.response && (
                  <div className="mt-2 rounded-md bg-muted/60 px-3 py-2 text-xs">
                    <span className="font-semibold">Team response: </span>
                    {entry.response}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
