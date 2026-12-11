import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Calendar, Info, MapPin, RefreshCw, ThumbsDown } from "lucide-react";
import { matchService } from "@/services/match.service";
import { EMPTY_META, errorMessage, type PaginationMeta } from "@/services/api";
import type { Match } from "@/services/types";
import { useAuthContext } from "@/context/AuthContext";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { MATCH_FACTOR_LABELS } from "@/utils/constants";
import { formatDate, humanise, imageUrl } from "@/utils/format";

const PAGE_SIZE = 9;

const statusOptions = [
  { value: "", label: "All statuses" },
  { value: "suggested", label: "Suggested" },
  { value: "dismissed", label: "Dismissed" },
  { value: "confirmed", label: "Confirmed" },
];

const scoreOptions = [
  { value: "0", label: "Any score" },
  { value: "40", label: "40% and above" },
  { value: "60", label: "60% and above" },
  { value: "75", label: "75% and above" },
  { value: "90", label: "90% and above" },
];

const statusTones: Record<
  Match["matchStatus"],
  "neutral" | "info" | "success"
> = {
  suggested: "info",
  dismissed: "neutral",
  confirmed: "success",
};

function MatchSkeleton() {
  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex gap-4">
        <Skeleton className="h-24 w-24 shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <Skeleton className="h-2 w-full" />
      <Skeleton className="h-2 w-full" />
    </div>
  );
}

function MatchCard({
  match,
  onDismiss,
}: {
  match: Match;
  onDismiss: (match: Match) => void;
}) {
  const found = match.foundItem;
  const lost = match.lostItem;
  const cover = imageUrl(found.images?.[0]);
  const lostCover = imageUrl(lost.images?.[0]);
  const factors = Object.entries(match.matchingFactors ?? {}) as [
    string,
    number,
  ][];
  const combined = match.combinedScore ?? match.matchScore;
  const metadata = match.metadataScore ?? match.matchScore;
  const hasImageScore = typeof match.imageSimilarityScore === "number";

  return (
    <Card className="h-full">
      <CardContent className="space-y-4 p-4">
        <div className="flex gap-4">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md bg-muted">
            {cover ? (
              <img
                src={cover}
                alt={found.itemName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No image
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="info">{combined}% match</Badge>
              <Badge tone={statusTones[match.matchStatus] ?? "neutral"}>
                {humanise(match.matchStatus)}
              </Badge>
            </div>
            <h3 className="truncate text-base font-semibold">
              {found.itemName}
            </h3>
            <p className="text-xs text-muted-foreground">{found.reportRef}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" />
              {found.location?.name ?? found.locationName ?? "Unknown location"}
            </p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              {formatDate(found.eventDate)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-md border bg-muted/40 p-2">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded bg-muted">
            {lostCover ? (
              <img
                src={lostCover}
                alt={lost.itemName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-[10px] text-muted-foreground">
                No image
              </div>
            )}
          </div>
          <p className="min-w-0 text-sm text-muted-foreground">
            Matched against your lost report{" "}
            <Link
              to={`/items/${lost.id}`}
              className="font-medium text-primary hover:underline"
            >
              {lost.itemName}
            </Link>
            .
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-md border p-2">
            <p className="text-muted-foreground">Metadata</p>
            <p className="text-sm font-semibold">{metadata}%</p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-muted-foreground">Image</p>
            <p className="text-sm font-semibold">
              {hasImageScore ? `${match.imageSimilarityScore}%` : "—"}
            </p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-muted-foreground">Combined</p>
            <p className="text-sm font-semibold">{combined}%</p>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {factors.map(([key, value]) => {
            const percent = Math.round(Math.min(Math.max(value, 0), 1) * 100);
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    {MATCH_FACTOR_LABELS[key] ?? humanise(key)}
                  </span>
                  <span className="font-medium">{percent}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {match.matchStatus === "dismissed" && match.dismissReason && (
          <p className="text-xs text-muted-foreground">
            Dismissed: {match.dismissReason}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/items/${found.id}`}
            className={buttonVariants({ variant: "default", size: "sm" })}
          >
            View details
          </Link>
          {match.matchStatus !== "dismissed" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onDismiss(match)}
            >
              <ThumbsDown className="h-4 w-4" />
              Report incorrect suggestion
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function MatchesPage() {
  const { user } = useAuthContext();
  const isStaff = user?.role === "security" || user?.role === "admin";
  const [status, setStatus] = useState("");
  const [minScore, setMinScore] = useState(0);
  const [page, setPage] = useState(1);
  const [matches, setMatches] = useState<Match[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [dismissTarget, setDismissTarget] = useState<Match | null>(null);
  const [reason, setReason] = useState("");
  const [dismissing, setDismissing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await matchService.list({
        status: status || undefined,
        minScore: minScore || undefined,
        page,
        limit: PAGE_SIZE,
      });
      setMatches(result.data);
      setMeta(result.meta);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [status, minScore, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRun = async () => {
    setRunning(true);
    try {
      const created = await matchService.run();
      toast.success(
        created === 0
          ? "No new suggestions were created"
          : `${created} new suggestion${created === 1 ? "" : "s"} created`,
      );
      await load();
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setRunning(false);
    }
  };

  const closeDismiss = () => {
    setDismissTarget(null);
    setReason("");
  };

  const handleDismiss = async () => {
    if (!dismissTarget) return;
    setDismissing(true);
    try {
      await matchService.dismiss(dismissTarget.id, reason.trim() || undefined);
      toast.success("Suggestion marked as incorrect");
      closeDismiss();
      await load();
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setDismissing(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Possible matches"
        description="Found items that look similar to your lost reports."
        actions={
          isStaff ? (
            <Button onClick={() => void handleRun()} isLoading={running}>
              <RefreshCw className="h-4 w-4" />
              Run matching
            </Button>
          ) : undefined
        }
      />

      <div className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Matches are automated suggestions based on category, name, colour,
          location, date and description. A match never confirms ownership — you
          still have to submit a claim and the security office has to verify it.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <Select
              id="status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="minScore">Minimum score</Label>
            <Select
              id="minScore"
              value={String(minScore)}
              onChange={(event) => {
                setMinScore(Number(event.target.value));
                setPage(1);
              }}
            >
              {scoreOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-end">
            <Button
              variant="outline"
              onClick={() => {
                setStatus("");
                setMinScore(0);
                setPage(1);
              }}
              disabled={status === "" && minScore === 0}
            >
              Reset filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading && (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <MatchSkeleton key={index} />
          ))}
        </div>
      )}

      {!loading && error && (
        <ErrorState
          title="Unable to load matches"
          message={error}
          onRetry={() => void load()}
        />
      )}

      {!loading && !error && matches.length === 0 && (
        <EmptyState
          title="No suggestions found"
          description="Try lowering the minimum score, clearing the filters, or run matching again."
        />
      )}

      {!loading && !error && matches.length > 0 && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {matches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                onDismiss={setDismissTarget}
              />
            ))}
          </div>
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal
        open={Boolean(dismissTarget)}
        onClose={closeDismiss}
        title="Report incorrect suggestion"
        description={
          dismissTarget
            ? `Tell us why "${dismissTarget.foundItem.itemName}" is not a match for "${dismissTarget.lostItem.itemName}".`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={closeDismiss}
              disabled={dismissing}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleDismiss()}
              isLoading={dismissing}
            >
              Mark as incorrect
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          <Label htmlFor="dismissReason">Reason (optional)</Label>
          <Textarea
            id="dismissReason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="For example: different brand, wrong colour, not my item."
            maxLength={500}
          />
        </div>
      </Modal>
    </div>
  );
}
