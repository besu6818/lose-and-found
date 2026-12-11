import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { z } from "zod";
import { RefreshCw, RotateCcw, Save } from "lucide-react";
import { adminService } from "@/services/admin.service";
import { errorMessage } from "@/services/api";
import type { SystemSettings } from "@/services/types";
import { formatDateTime } from "@/utils/format";
import { settingsSchema, type SettingsValues } from "@/utils/schemas";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type SettingsInput = z.input<typeof settingsSchema>;

const emptySettings: SettingsInput = {
  organizationName: "",
  allowRegistration: false,
  matchThreshold: 0,
  imageMatchWeight: 15,
  maxImagesPerItem: 1,
  claimAutoCloseDays: 1,
  contactEmail: "",
  maintenanceNotice: "",
};

function toFormValues(settings: SystemSettings): SettingsInput {
  return {
    organizationName: settings.organizationName,
    allowRegistration: settings.allowRegistration,
    matchThreshold: settings.matchThreshold,
    imageMatchWeight: settings.imageMatchWeight,
    maxImagesPerItem: settings.maxImagesPerItem,
    claimAutoCloseDays: settings.claimAutoCloseDays,
    contactEmail: settings.contactEmail ?? "",
    maintenanceNotice: settings.maintenanceNotice ?? "",
  };
}

export default function SystemSettingsPage() {
  const [loaded, setLoaded] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SettingsInput, unknown, SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: emptySettings,
  });

  const allowRegistration = watch("allowRegistration");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const settings = await adminService.getSettings();
      setLoaded(settings);
      reset(toFormValues(settings));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSettings = async (values: SettingsValues) => {
    try {
      const updated = await adminService.updateSettings(values);
      setLoaded(updated);
      reset(toFormValues(updated));
      toast.success("System settings saved");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System settings"
        description="Organisation-wide configuration for registration, matching and claims."
        actions={
          <Button
            variant="outline"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4" />
            Reload
          </Button>
        }
      />

      {loading && (
        <Card>
          <CardContent className="space-y-4 p-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      )}

      {!loading && error && (
        <ErrorState
          title="Could not load settings"
          message={error}
          onRetry={() => void load()}
        />
      )}

      {!loading && !error && loaded && (
        <form
          onSubmit={handleSubmit(saveSettings)}
          className="space-y-6"
          noValidate
        >
          <Card>
            <CardHeader>
              <CardTitle>Organisation</CardTitle>
              <CardDescription>
                Last updated {formatDateTime(loaded.updatedAt)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="organizationName">Organisation name</Label>
                <Input
                  id="organizationName"
                  {...register("organizationName")}
                />
                {errors.organizationName && (
                  <p className="text-sm text-destructive">
                    {errors.organizationName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="contactEmail">Contact email</Label>
                <Input
                  id="contactEmail"
                  type="email"
                  {...register("contactEmail")}
                />
                {errors.contactEmail && (
                  <p className="text-sm text-destructive">
                    {errors.contactEmail.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="maintenanceNotice">Maintenance notice</Label>
                <Textarea
                  id="maintenanceNotice"
                  placeholder="Shown to users when the system is under maintenance"
                  {...register("maintenanceNotice")}
                />
                {errors.maintenanceNotice && (
                  <p className="text-sm text-destructive">
                    {errors.maintenanceNotice.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Access and matching</CardTitle>
              <CardDescription>
                Control who can register and how strictly items are matched.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Switch
                checked={Boolean(allowRegistration)}
                onChange={(checked) =>
                  setValue("allowRegistration", checked, { shouldDirty: true })
                }
                label="Allow public registration"
                description="When disabled, only administrators can create accounts."
                disabled={isSubmitting}
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="matchThreshold">
                    Match threshold (0-100)
                  </Label>
                  <Input
                    id="matchThreshold"
                    type="number"
                    min={0}
                    max={100}
                    {...register("matchThreshold", { valueAsNumber: true })}
                  />
                  {errors.matchThreshold && (
                    <p className="text-sm text-destructive">
                      {errors.matchThreshold.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="imageMatchWeight">Image weight (0-50%)</Label>
                  <Input
                    id="imageMatchWeight"
                    type="number"
                    min={0}
                    max={50}
                    {...register("imageMatchWeight", { valueAsNumber: true })}
                  />
                  {errors.imageMatchWeight ? (
                    <p className="text-sm text-destructive">
                      {errors.imageMatchWeight.message}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Share of the match score that comes from image
                      fingerprints.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="maxImagesPerItem">
                    Max images per item (1-5)
                  </Label>
                  <Input
                    id="maxImagesPerItem"
                    type="number"
                    min={1}
                    max={5}
                    {...register("maxImagesPerItem", { valueAsNumber: true })}
                  />
                  {errors.maxImagesPerItem && (
                    <p className="text-sm text-destructive">
                      {errors.maxImagesPerItem.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="claimAutoCloseDays">
                    Claim auto-close (days)
                  </Label>
                  <Input
                    id="claimAutoCloseDays"
                    type="number"
                    min={1}
                    max={365}
                    {...register("claimAutoCloseDays", { valueAsNumber: true })}
                  />
                  {errors.claimAutoCloseDays && (
                    <p className="text-sm text-destructive">
                      {errors.claimAutoCloseDays.message}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => reset(toFormValues(loaded))}
              disabled={isSubmitting}
            >
              <RotateCcw className="h-4 w-4" />
              Discard changes
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting}
              disabled={isSubmitting}
            >
              <Save className="h-4 w-4" />
              Save settings
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
