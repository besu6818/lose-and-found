import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { CheckCircle2, Lock, Sparkles } from "lucide-react";
import { errorMessage } from "@/services/api";
import { itemService } from "@/services/item.service";
import { aiService, type AiAnalysis } from "@/services/ai.service";
import { categoryService, locationService } from "@/services/reference.service";
import type { Category, Item, Location } from "@/services/types";
import { foundItemSchema, type FoundItemValues } from "@/utils/schemas";

type FoundItemInput = z.input<typeof foundItemSchema>;
import { ITEM_CONDITION_LABELS, MAX_IMAGES } from "@/utils/constants";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/ui/states";
import { PageHeader } from "@/components/shared/PageHeader";
import { ImageUploader } from "@/components/shared/ImageUploader";

function localToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function isFutureDate(value: string): boolean {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  return date.getTime() > endOfToday.getTime();
}

export default function ReportFoundPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [referencesLoading, setReferencesLoading] = useState(true);
  const [referenceError, setReferenceError] = useState<string | null>(null);
  const [referenceKey, setReferenceKey] = useState(0);
  const [images, setImages] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoInsight, setPhotoInsight] = useState<AiAnalysis | null>(null);
  const [result, setResult] = useState<{
    item: Item;
    matchesCreated: number;
  } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    getValues,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FoundItemInput, unknown, FoundItemValues>({
    resolver: zodResolver(foundItemSchema),
    defaultValues: {
      itemName: "",
      category: "",
      description: "",
      color: "",
      brand: "",
      eventDate: "",
      location: "",
      privateDetails: "",
      itemCondition: "good",
      custodyLocation: "",
      handedToSecurity: false,
    },
  });

  const handedToSecurity = watch("handedToSecurity");

  useEffect(() => {
    let active = true;
    setReferencesLoading(true);
    setReferenceError(null);
    Promise.all([categoryService.list(), locationService.list()])
      .then(([categoryList, locationList]) => {
        if (!active) return;
        setCategories(categoryList);
        setLocations(locationList);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        setCategories([]);
        setLocations([]);
        setReferenceError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setReferencesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [referenceKey]);

  const handleReset = () => {
    reset();
    setImages([]);
  };

  const handleGenerateDescription = async () => {
    const values = getValues();
    if (!values.itemName?.trim()) {
      toast.error("Enter the item name before generating a description");
      return;
    }
    setAiLoading(true);
    try {
      const description = await aiService.describe({
        itemType: "FOUND",
        itemName: values.itemName,
        category: categories.find((category) => category.id === values.category)
          ?.name,
        color: values.color || undefined,
        brand: values.brand || undefined,
        location: locations.find((location) => location.id === values.location)
          ?.name,
        eventDate: values.eventDate || undefined,
      });
      setValue("description", description, {
        shouldValidate: true,
        shouldDirty: true,
      });
      toast.success("Description generated");
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setAiLoading(false);
    }
  };

  const handleAnalyzePhoto = async () => {
    const photo = images[0];
    if (!photo) {
      toast.error("Add a photo first");
      return;
    }
    setAnalyzing(true);
    try {
      const analysis = await aiService.analyzeImage(photo);
      setPhotoInsight(analysis);
      toast.success("Photo analysed");
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setAnalyzing(false);
    }
  };

  const onSubmit = async (values: FoundItemValues) => {
    if (isFutureDate(values.eventDate)) {
      setError("eventDate", { message: "Date cannot be in the future" });
      return;
    }
    setSubmitting(true);
    try {
      const response = await itemService.reportFound(
        {
          itemName: values.itemName,
          category: values.category,
          description: values.description,
          color: values.color,
          brand: values.brand || undefined,
          eventDate: values.eventDate,
          location: values.location,
          privateDetails: values.privateDetails || undefined,
          itemCondition: values.itemCondition,
          custodyLocation: values.custodyLocation || undefined,
          handedToSecurity: values.handedToSecurity,
        },
        images,
      );
      setResult(response);
      toast.success("Found item report submitted");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader
          title="Report submitted"
          description="Thank you. Your found item report is now listed."
        />

        <Card>
          <CardContent className="space-y-5 py-8">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              <div className="space-y-1">
                <h2 className="text-lg font-semibold">
                  {result.item.itemName}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Report reference{" "}
                  <span className="font-medium text-foreground">
                    {result.item.reportRef}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-lg border bg-muted/40 p-4 text-sm">
              <p>
                {result.matchesCreated === 0
                  ? "No possible matches were found yet. We will notify you as soon as a lost item matches this report."
                  : `${result.matchesCreated} possible ${
                      result.matchesCreated === 1 ? "match was" : "matches were"
                    } created for this report.`}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to={`/items/${result.item.id}`}
                className={buttonVariants()}
              >
                View report
              </Link>
              <Link
                to="/my-reports"
                className={buttonVariants({ variant: "outline" })}
              >
                My reports
              </Link>
              <Link
                to="/matches"
                className={buttonVariants({ variant: "outline" })}
              >
                Possible matches
              </Link>
            </div>

            <Button
              variant="ghost"
              onClick={() => {
                setResult(null);
                handleReset();
              }}
            >
              Report another found item
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Report a found item"
        description="Publish a found item so the owner can find it and submit a claim."
      />

      {referenceError && (
        <ErrorState
          title="Could not load categories and locations"
          message={referenceError}
          onRetry={() => setReferenceKey((value) => value + 1)}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Item details</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-5"
            noValidate
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="itemName">Item name</Label>
                <Input
                  id="itemName"
                  placeholder="Blue water bottle"
                  {...register("itemName")}
                />
                {errors.itemName && (
                  <p className="text-sm text-destructive">
                    {errors.itemName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="category">Category</Label>
                <Select
                  id="category"
                  disabled={referencesLoading}
                  {...register("category")}
                >
                  <option value="">
                    {referencesLoading
                      ? "Loading categories…"
                      : "Select a category"}
                  </option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
                {errors.category && (
                  <p className="text-sm text-destructive">
                    {errors.category.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="color">Colour</Label>
                <Input id="color" placeholder="Blue" {...register("color")} />
                {errors.color && (
                  <p className="text-sm text-destructive">
                    {errors.color.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="brand">Brand (optional)</Label>
                <Input
                  id="brand"
                  placeholder="Optional"
                  {...register("brand")}
                />
                {errors.brand && (
                  <p className="text-sm text-destructive">
                    {errors.brand.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="eventDate">Date found</Label>
                <Input
                  id="eventDate"
                  type="date"
                  max={localToday()}
                  {...register("eventDate")}
                />
                {errors.eventDate && (
                  <p className="text-sm text-destructive">
                    {errors.eventDate.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="location">Location</Label>
                <Select
                  id="location"
                  disabled={referencesLoading}
                  {...register("location")}
                >
                  <option value="">
                    {referencesLoading
                      ? "Loading locations…"
                      : "Select a location"}
                  </option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </Select>
                {errors.location && (
                  <p className="text-sm text-destructive">
                    {errors.location.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="itemCondition">Condition</Label>
                <Select id="itemCondition" {...register("itemCondition")}>
                  {Object.entries(ITEM_CONDITION_LABELS).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ),
                  )}
                </Select>
                {errors.itemCondition && (
                  <p className="text-sm text-destructive">
                    {errors.itemCondition.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="custodyLocation">Where is the item now?</Label>
                <Input
                  id="custodyLocation"
                  placeholder="Security office, room 12"
                  {...register("custodyLocation")}
                />
                {errors.custodyLocation && (
                  <p className="text-sm text-destructive">
                    {errors.custodyLocation.message}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-lg border bg-muted/30 p-4">
              <Switch
                checked={Boolean(handedToSecurity)}
                onChange={(value) =>
                  setValue("handedToSecurity", value, { shouldDirty: true })
                }
                label="Handed to security"
                description="Enable this if you already gave the item to the security office."
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="description">Description</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleGenerateDescription()}
                  isLoading={aiLoading}
                >
                  <Sparkles className="h-4 w-4" />
                  Generate with AI
                </Button>
              </div>
              <Textarea
                id="description"
                rows={4}
                placeholder="Describe the item, its size and any visible markings."
                {...register("description")}
              />
              {errors.description && (
                <p className="text-sm text-destructive">
                  {errors.description.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="privateDetails"
                className="flex items-center gap-1.5"
              >
                <Lock className="h-3.5 w-3.5" />
                Private details (hidden from the public)
              </Label>
              <Textarea
                id="privateDetails"
                rows={3}
                placeholder="Details that help staff verify the real owner, such as engravings or contents."
                {...register("privateDetails")}
              />
              {errors.privateDetails && (
                <p className="text-sm text-destructive">
                  {errors.privateDetails.message}
                </p>
              )}
            </div>

            <ImageUploader
              value={images}
              onChange={setImages}
              max={MAX_IMAGES}
            />

            {images.length > 0 && (
              <div className="space-y-2 rounded-md border bg-muted/40 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Photo insights
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAnalyzePhoto}
                    isLoading={analyzing}
                  >
                    Analyze first photo
                  </Button>
                </div>
                {photoInsight ? (
                  <div className="space-y-2 text-xs text-muted-foreground">
                    <div className="flex flex-wrap items-center gap-2">
                      {photoInsight.colors.slice(0, 4).map((colour) => (
                        <span
                          key={colour.hex}
                          className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5"
                        >
                          <span
                            className="h-3 w-3 rounded-full border"
                            style={{ backgroundColor: colour.hex }}
                          />
                          {colour.name}
                        </span>
                      ))}
                    </div>
                    <p>{photoInsight.caption}</p>
                    <p>Tags: {photoInsight.tags.join(", ")}</p>
                    {photoInsight.colors[0] && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setValue("color", photoInsight.colors[0].name, {
                            shouldValidate: true,
                            shouldDirty: true,
                          });
                          toast.success("Colour applied");
                        }}
                      >
                        Use “{photoInsight.colors[0].name}” as colour
                      </Button>
                    )}
                    <p className="text-[11px]">
                      The offline AI engine describes colours and framing only;
                      choose the category and name yourself.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Get dominant colours and a short caption from the local AI
                    service. Add a photo first.
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                disabled={submitting}
              >
                Reset
              </Button>
              <Button type="submit" isLoading={submitting}>
                Submit report
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
