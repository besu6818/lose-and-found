import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Bell,
  BellRing,
  Building2,
  FileWarning,
  Globe,
  LogOut,
  Mail,
  UserCircle,
} from "lucide-react";
import { adminService } from "@/services/admin.service";
import { authService } from "@/services/auth.service";
import { errorMessage } from "@/services/api";
import type { PublicSettings } from "@/services/types";
import { useTranslation } from "react-i18next";
import { useAuthContext } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ErrorState } from "@/components/ui/states";
import { ROLE_LABELS } from "@/utils/constants";
import { SUPPORTED_LANGUAGES, setLanguage, type SupportedLanguage } from "@/i18n";
import {
  currentPushSubscription,
  disablePush,
  enablePush,
  pushSupported,
} from "@/utils/push";

export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { user, logout, setUser } = useAuthContext();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [prefs, setPrefs] = useState({
    inApp: true,
    email: false,
    sms: false,
    push: false,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushOn, setPushOn] = useState(false);

  useEffect(() => {
    if (user?.notificationPreferences) {
      setPrefs({
        inApp: user.notificationPreferences.inApp,
        email: user.notificationPreferences.email,
        sms: user.notificationPreferences.sms ?? false,
        push: user.notificationPreferences.push ?? false,
      });
    }
  }, [user?.notificationPreferences]);

  useEffect(() => {
    if (!pushSupported()) return;
    void currentPushSubscription()
      .then((subscription) => setPushOn(Boolean(subscription)))
      .catch(() => setPushOn(false));
  }, []);

  const prefsDirty =
    user?.notificationPreferences !== undefined &&
    (user.notificationPreferences.inApp !== prefs.inApp ||
      user.notificationPreferences.email !== prefs.email ||
      (user.notificationPreferences.sms ?? false) !== prefs.sms ||
      (user.notificationPreferences.push ?? false) !== prefs.push);

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    try {
      const updated = await authService.updateProfile({
        notificationPreferences: prefs,
      });
      setUser(updated);
      toast.success("Notification preferences saved");
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setSavingPrefs(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSettings(await adminService.publicSettings());
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleLanguageChange = async (language: SupportedLanguage) => {
    setLanguage(language);
    if (!user) return;
    try {
      setUser(await authService.updateProfile({ language }));
    } catch {
      // The device language still applies even if the profile save fails.
    }
  };

  const handlePushToggle = async () => {
    setPushBusy(true);
    try {
      if (pushOn) {
        await disablePush();
        setPushOn(false);
        setPrefs((current) => ({ ...current, push: false }));
        toast.success(t("settings.pushDisable"));
        return;
      }
      const result = await enablePush();
      if (result.ok) {
        setPushOn(true);
        setPrefs((current) => ({ ...current, push: true }));
        toast.success(t("settings.pushEnable"));
        return;
      }
      const messages: Record<string, string> = {
        unsupported: t("settings.pushUnsupported"),
        unconfigured: t("settings.pushUnconfigured"),
        blocked: t("settings.pushBlocked"),
        failed: t("settings.pushBlocked"),
      };
      toast.error(messages[result.reason ?? "failed"]);
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setPushBusy(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate("/login");
    } catch (requestError) {
      toast.error(errorMessage(requestError));
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Appearance, organisation information and account actions."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              {t("settings.language")}
            </CardTitle>
            <CardDescription>
              {t("settings.languageDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <select
              value={i18n.language}
              onChange={(event) =>
                void handleLanguageChange(event.target.value as SupportedLanguage)
              }
              aria-label={t("settings.language")}
              className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none transition-colors hover:bg-muted focus:border-input"
            >
              {SUPPORTED_LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {t(`settings.languageNames.${code}`)}
                </option>
              ))}
            </select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>
              Choose how the interface looks on this device.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Switch
              checked={theme === "dark"}
              onChange={() => toggleTheme()}
              label="Dark theme"
              description="Switch between the light and dark interface. Your choice is saved in this browser."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCircle className="h-4 w-4 text-primary" />
              Account
            </CardTitle>
            <CardDescription>
              You are currently signed in as this account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-medium">{user?.fullName ?? "—"}</p>
              <p className="text-sm text-muted-foreground">
                {user?.email ?? "—"}
              </p>
              {user && <Badge tone="info">{ROLE_LABELS[user.role]}</Badge>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/profile"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <UserCircle className="h-4 w-4" />
                Profile
              </Link>
              <Link
                to="/my-reports"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <FileWarning className="h-4 w-4" />
                My reports
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              Notifications
            </CardTitle>
            <CardDescription>
              In-app notifications are always delivered in real time. Email
              delivery requires a configured mail provider.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Switch
              checked={prefs.inApp}
              onChange={(checked) =>
                setPrefs((current) => ({ ...current, inApp: checked }))
              }
              label="In-app notifications"
              description="Show notifications in the bell menu and as live toasts."
            />
            <Switch
              checked={prefs.email}
              onChange={(checked) =>
                setPrefs((current) => ({ ...current, email: checked }))
              }
              label="Email notifications"
              description="Request email copies of important updates. Stored for when an email provider is configured."
            />
            <Button
              onClick={() => void handleSavePrefs()}
              disabled={!prefsDirty}
              isLoading={savingPrefs}
            >
              Save preferences
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              Organisation
            </CardTitle>
            <CardDescription>
              Details published by your organisation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading && (
              <div className="space-y-3">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-16 w-full" />
              </div>
            )}

            {!loading && error && (
              <ErrorState
                title="Unable to load organisation details"
                message={error}
                onRetry={() => void load()}
              />
            )}

            {!loading && !error && settings && (
              <>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Organisation name
                  </p>
                  <p className="text-sm">{settings.organizationName || "—"}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Contact email
                  </p>
                  {settings.contactEmail ? (
                    <a
                      href={`mailto:${settings.contactEmail}`}
                      className="flex items-center gap-2 text-sm text-primary hover:underline"
                    >
                      <Mail className="h-4 w-4" />
                      {settings.contactEmail}
                    </a>
                  ) : (
                    <p className="text-sm">—</p>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Maintenance notice
                  </p>
                  {settings.maintenanceNotice ? (
                    <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                      {settings.maintenanceNotice}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No maintenance is currently scheduled.
                    </p>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Session</CardTitle>
            <CardDescription>
              Sign out of this device when you are done.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="destructive"
              onClick={() => void handleSignOut()}
              isLoading={signingOut}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
