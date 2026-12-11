import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Archive,
  Download,
  Eye,
  Flag,
  FlagOff,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
  UserCheck,
} from "lucide-react";
import { adminService } from "@/services/admin.service";
import { itemService } from "@/services/item.service";
import { categoryService, locationService } from "@/services/reference.service";
import { EMPTY_META, errorMessage, type PaginationMeta } from "@/services/api";
import type {
  Category,
  CustodyStatus,
  Item,
  ItemType,
  Location,
  User,
} from "@/services/types";
import {
  ItemFilters,
  emptyItemFilters,
  type ItemFilterValues,
} from "@/components/items/ItemFilters";
import {
  CustodyStatusBadge,
  ItemStatusBadge,
} from "@/components/items/StatusBadges";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { TableSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useDebounce } from "@/hooks/useDebounce";
import { CUSTODY_STATUS_LABELS, ITEM_TYPE_LABELS } from "@/utils/constants";
import { imageUrl } from "@/utils/format";

const PAGE_LIMIT = 15;
const custodyOptions = Object.keys(CUSTODY_STATUS_LABELS) as CustodyStatus[];

export default function ItemsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ItemFilterValues>(emptyItemFilters);
  const [suspiciousOnly, setSuspiciousOnly] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [page, setPage] = useState(1);
  const [refreshToken, setRefreshToken] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [officers, setOfficers] = useState<User[]>([]);
  const [assignTarget, setAssignTarget] = useState<Item | null>(null);
  const [custodyTarget, setCustodyTarget] = useState<Item | null>(null);
  const [flagTarget, setFlagTarget] = useState<Item | null>(null);
  const [clearFlagTarget, setClearFlagTarget] = useState<Item | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Item | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<Item | null>(null);
  const [officerId, setOfficerId] = useState("");
  const [custodyStatus, setCustodyStatus] =
    useState<CustodyStatus>("security_office");
  const [custodyLocation, setCustodyLocation] = useState("");
  const [custodyOfficerId, setCustodyOfficerId] = useState("");
  const [flagReason, setFlagReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const debouncedSearch = useDebounce(filters.search);
  const activeOfficers = officers.filter((officer) => officer.isActive);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [categoryResult, locationResult, officerResult] =
        await Promise.allSettled([
          categoryService.list(),
          locationService.list(),
          adminService.listOfficers(),
        ]);
      if (!active) return;
      if (categoryResult.status === "fulfilled")
        setCategories(categoryResult.value);
      else toast.error(errorMessage(categoryResult.reason));
      if (locationResult.status === "fulfilled")
        setLocations(locationResult.value);
      else toast.error(errorMessage(locationResult.reason));
      if (officerResult.status === "fulfilled")
        setOfficers(officerResult.value);
      else toast.error(errorMessage(officerResult.reason));
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    itemService
      .list({
        type: filters.itemType as ItemType | "",
        category: filters.category,
        location: filters.location,
        status: filters.status,
        search: debouncedSearch.trim(),
        sort: filters.sort === "oldest" ? "oldest" : "newest",
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        page,
        limit: PAGE_LIMIT,
        suspicious: suspiciousOnly ? true : undefined,
        includeClosed: true,
        includeArchived: showArchived || showDeleted ? true : undefined,
        includeDeleted: showDeleted || undefined,
      })
      .then((result) => {
        if (!active) return;
        setItems(result.data);
        setMeta(result.meta);
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    filters.category,
    filters.location,
    filters.itemType,
    filters.status,
    filters.sort,
    filters.dateFrom,
    filters.dateTo,
    debouncedSearch,
    suspiciousOnly,
    showArchived,
    showDeleted,
    page,
    refreshToken,
  ]);

  const retry = () => setRefreshToken((value) => value + 1);

  const replaceItem = (updated: Item) => {
    setItems((current) =>
      current.map((entry) => (entry.id === updated.id ? updated : entry)),
    );
  };

  const openAssign = (item: Item) => {
    setAssignTarget(item);
    const current = activeOfficers.find(
      (officer) => officer.id === item.assignedTo?.id,
    );
    setOfficerId(current?.id ?? "");
  };

  const openCustody = (item: Item) => {
    const current = activeOfficers.find(
      (officer) => officer.id === item.assignedTo?.id,
    );
    setCustodyTarget(item);
    setCustodyStatus(item.custodyStatus);
    setCustodyLocation(item.custodyLocation ?? "");
    setCustodyOfficerId(current?.id ?? "");
  };

  const openFlag = (item: Item) => {
    setFlagTarget(item);
    setFlagReason("");
  };

  const handleAssign = async () => {
    if (!assignTarget || !officerId) return;
    setSubmitting(true);
    try {
      const updated = await itemService.assign(assignTarget.id, officerId);
      replaceItem(updated);
      toast.success("Officer assigned");
      setAssignTarget(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustody = async () => {
    if (!custodyTarget) return;
    setSubmitting(true);
    try {
      const updated = await itemService.updateCustody(custodyTarget.id, {
        custodyStatus,
        custodyLocation: custodyLocation.trim() || undefined,
        assignedTo: custodyOfficerId || undefined,
      });
      replaceItem(updated);
      toast.success("Custody updated");
      setCustodyTarget(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFlag = async () => {
    if (!flagTarget || !flagReason.trim()) return;
    setSubmitting(true);
    try {
      await itemService.flag(flagTarget.id, true, flagReason.trim());
      toast.success("Report flagged for review");
      setFlagTarget(null);
      retry();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearFlag = async () => {
    if (!clearFlagTarget) return;
    setSubmitting(true);
    try {
      await itemService.flag(clearFlagTarget.id, false);
      toast.success("Flag removed");
      setClearFlagTarget(null);
      retry();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await itemService.remove(deleteTarget.id);
      toast.success("Item deleted");
      setDeleteTarget(null);
      if (items.length === 1 && page > 1) setPage(page - 1);
      else retry();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestore = async () => {
    if (!restoreTarget) return;
    setSubmitting(true);
    try {
      await itemService.restore(restoreTarget.id);
      toast.success("Item restored");
      setRestoreTarget(null);
      retry();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    const csvCell = (value: string | number) => {
      const text = String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    try {
      const collected: Item[] = [];
      const maxPages = 20;
      for (let currentPage = 1; currentPage <= maxPages; currentPage += 1) {
        const result = await itemService.list({
          type: filters.itemType as ItemType | "",
          category: filters.category,
          location: filters.location,
          status: filters.status,
          search: debouncedSearch || undefined,
          sort: filters.sort === "oldest" ? "oldest" : "newest",
          dateFrom: filters.dateFrom,
          dateTo: filters.dateTo,
          suspicious: suspiciousOnly ? true : undefined,
          page: currentPage,
          limit: 50,
        });
        collected.push(...result.data);
        if (currentPage >= result.meta.totalPages) break;
      }
      const header = [
        "Report ref",
        "Type",
        "Name",
        "Category",
        "Location",
        "Status",
        "Custody",
        "Reporter",
        "Assigned to",
        "Event date",
        "Created",
      ];
      const rows = collected.map((item) => [
        item.reportRef,
        item.itemType,
        item.itemName,
        item.category?.name ?? "",
        item.location?.name ?? item.locationName ?? "",
        item.itemStatus,
        item.custodyStatus,
        item.reportedBy?.fullName ?? "",
        item.assignedTo?.fullName ?? "",
        item.eventDate
          ? new Date(item.eventDate).toISOString().slice(0, 10)
          : "",
        item.createdAt
          ? new Date(item.createdAt).toISOString().slice(0, 10)
          : "",
      ]);
      const csv = [header, ...rows]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");
      const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `lost-and-found-items-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${collected.length} record(s)`);
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Item management"
        description="Review every report, assign officers, update custody and flag suspicious listings."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => void handleExportCsv()}
              isLoading={exporting}
            >
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print
            </Button>
            <Button variant="outline" onClick={retry}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          </>
        }
      />

      <ItemFilters
        values={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        onReset={() => {
          setFilters(emptyItemFilters);
          setSuspiciousOnly(false);
          setPage(1);
        }}
        categories={categories}
        locations={locations}
      />

      <Card>
        <CardContent className="p-4">
          <div className="space-y-4">
            <Switch
              checked={suspiciousOnly}
              onChange={(checked) => {
                setSuspiciousOnly(checked);
                setPage(1);
              }}
              label="Suspicious reports only"
              description="Show reports that were flagged for review."
            />
            <Switch
              checked={showArchived}
              onChange={(checked) => {
                setShowArchived(checked);
                setPage(1);
              }}
              label="Include archived items"
              description="Show found items that the retention job has archived."
            />
            <Switch
              checked={showDeleted}
              onChange={(checked) => {
                setShowDeleted(checked);
                if (!checked) setShowArchived(true);
                setPage(1);
              }}
              label="Show trash"
              description="Show deleted items and restore them when needed."
            />
          </div>
        </CardContent>
      </Card>

      {error ? (
        <ErrorState
          title="Unable to load items"
          message={error}
          onRetry={retry}
        />
      ) : loading && items.length === 0 ? (
        <TableSkeleton rows={6} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No items found"
          description="No report matches the current filters."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setFilters(emptyItemFilters);
                setSuspiciousOnly(false);
                setPage(1);
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3 font-semibold">Item</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Custody</th>
                    <th className="px-4 py-3 font-semibold">Flag</th>
                    <th className="px-4 py-3 font-semibold">Officer</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((item) => {
                    const cover = imageUrl(item.images?.[0]);
                    return (
                      <tr key={item.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {cover ? (
                              <img
                                src={cover}
                                alt={item.itemName}
                                className="h-10 w-10 shrink-0 rounded-md object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                <Package className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {item.itemName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {item.reportRef}
                              </p>
                              {item.deletedAt && (
                                <Badge tone="danger" className="mt-1">
                                  In trash
                                </Badge>
                              )}
                              {!item.deletedAt && item.archivedAt && (
                                <Badge tone="neutral" className="mt-1">
                                  Archived
                                </Badge>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            tone={
                              item.itemType === "LOST" ? "danger" : "success"
                            }
                          >
                            {ITEM_TYPE_LABELS[item.itemType]}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {item.category?.name ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {item.location?.name ?? item.locationName ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <ItemStatusBadge status={item.itemStatus} />
                        </td>
                        <td className="px-4 py-3">
                          <CustodyStatusBadge status={item.custodyStatus} />
                        </td>
                        <td className="px-4 py-3">
                          {item.isSuspicious ? (
                            <Badge tone="danger" title={item.flagReason}>
                              Suspicious
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {item.assignedTo?.fullName ?? "Unassigned"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              to={`/items/${item.id}`}
                              className={buttonVariants({
                                variant: "outline",
                                size: "sm",
                              })}
                            >
                              <Eye className="h-4 w-4" />
                              View
                            </Link>
                            <Button
                              variant="outline"
                              size="icon"
                              title="Assign officer"
                              aria-label="Assign officer"
                              onClick={() => openAssign(item)}
                            >
                              <UserCheck className="h-4 w-4" />
                            </Button>
                            {item.itemType === "FOUND" && (
                              <Button
                                variant="outline"
                                size="icon"
                                title="Update custody"
                                aria-label="Update custody"
                                onClick={() => openCustody(item)}
                              >
                                <Archive className="h-4 w-4" />
                              </Button>
                            )}
                            {item.isSuspicious ? (
                              <Button
                                variant="outline"
                                size="icon"
                                title="Clear flag"
                                aria-label="Clear flag"
                                onClick={() => setClearFlagTarget(item)}
                              >
                                <FlagOff className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                size="icon"
                                title="Flag as suspicious"
                                aria-label="Flag as suspicious"
                                onClick={() => openFlag(item)}
                              >
                                <Flag className="h-4 w-4" />
                              </Button>
                            )}
                            {item.deletedAt ? (
                              <Button
                                variant="outline"
                                size="icon"
                                title="Restore item"
                                aria-label="Restore item"
                                onClick={() => setRestoreTarget(item)}
                              >
                                <RotateCcw className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                size="icon"
                                className="text-destructive"
                                title="Move to trash"
                                aria-label="Move to trash"
                                onClick={() => setDeleteTarget(item)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {!error && (
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          onPageChange={setPage}
        />
      )}

      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title="Assign officer"
        description={
          assignTarget
            ? `${assignTarget.itemName} · ${assignTarget.reportRef}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setAssignTarget(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              onClick={() => void handleAssign()}
              isLoading={submitting}
              disabled={!officerId || activeOfficers.length === 0}
            >
              Assign
            </Button>
          </>
        }
      >
        {activeOfficers.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No active security officer is available. Activate an officer before
            assigning this report.
          </p>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="assign-officer">Security officer</Label>
            <Select
              id="assign-officer"
              value={officerId}
              onChange={(event) => setOfficerId(event.target.value)}
            >
              <option value="">Select an officer</option>
              {activeOfficers.map((officer) => (
                <option key={officer.id} value={officer.id}>
                  {officer.fullName} ({officer.email})
                </option>
              ))}
            </Select>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(custodyTarget)}
        onClose={() => setCustodyTarget(null)}
        title="Update custody"
        description={
          custodyTarget
            ? `${custodyTarget.itemName} · ${custodyTarget.reportRef}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setCustodyTarget(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button onClick={() => void handleCustody()} isLoading={submitting}>
              Save custody
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="custody-status">Custody status</Label>
            <Select
              id="custody-status"
              value={custodyStatus}
              onChange={(event) =>
                setCustodyStatus(event.target.value as CustodyStatus)
              }
            >
              {custodyOptions.map((option) => (
                <option key={option} value={option}>
                  {CUSTODY_STATUS_LABELS[option]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="custody-location">Custody location</Label>
            <Input
              id="custody-location"
              value={custodyLocation}
              onChange={(event) => setCustodyLocation(event.target.value)}
              placeholder="Security office, locker B2…"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="custody-officer">Responsible officer</Label>
            <Select
              id="custody-officer"
              value={custodyOfficerId}
              onChange={(event) => setCustodyOfficerId(event.target.value)}
            >
              <option value="">Keep the current assignment</option>
              {activeOfficers.map((officer) => (
                <option key={officer.id} value={officer.id}>
                  {officer.fullName} ({officer.email})
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(flagTarget)}
        onClose={() => setFlagTarget(null)}
        title="Flag as suspicious"
        description={
          flagTarget
            ? `${flagTarget.itemName} · ${flagTarget.reportRef}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setFlagTarget(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleFlag()}
              isLoading={submitting}
              disabled={!flagReason.trim()}
            >
              Flag report
            </Button>
          </>
        }
      >
        <div className="space-y-1.5">
          <Label htmlFor="flag-reason">Reason</Label>
          <Textarea
            id="flag-reason"
            value={flagReason}
            onChange={(event) => setFlagReason(event.target.value)}
            maxLength={500}
            placeholder="Explain why this report needs review"
          />
          <p className="text-xs text-muted-foreground">
            A reason is required and is visible to security staff and
            administrators.
          </p>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(clearFlagTarget)}
        onClose={() => setClearFlagTarget(null)}
        onConfirm={() => void handleClearFlag()}
        title="Clear flag"
        description={
          clearFlagTarget
            ? `Remove the suspicious flag from ${clearFlagTarget.itemName} (${clearFlagTarget.reportRef})?${
                clearFlagTarget.flagReason
                  ? ` Current reason: ${clearFlagTarget.flagReason}`
                  : ""
              }`
            : ""
        }
        confirmLabel="Clear flag"
        isLoading={submitting}
      />

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        onConfirm={() => void handleRestore()}
        title="Restore item"
        description={
          restoreTarget
            ? `Restore ${restoreTarget.itemName} (${restoreTarget.reportRef}) from the trash?`
            : ""
        }
        confirmLabel="Restore"
        isLoading={submitting}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete item"
        description={
          deleteTarget
            ? `Move ${deleteTarget.itemName} (${deleteTarget.reportRef}) to the trash? It can be restored later from the trash view.`
            : ""
        }
        confirmLabel="Move to trash"
        variant="destructive"
        isLoading={submitting}
      />
    </div>
  );
}
