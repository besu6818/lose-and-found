import { notificationService } from '@/services/notification.service';

function urlBase64ToUint8Array(base64: string): Uint8Array {
    const padding = '='.repeat((4 - (base64.length % 4)) % 4);
    const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = window.atob(normalized);
    return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export function pushSupported(): boolean {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
    if (!pushSupported()) return null;
    const registration = await navigator.serviceWorker.ready;
    return registration.pushManager.getSubscription();
}

export interface EnablePushResult {
    ok: boolean;
    reason?: 'unsupported' | 'unconfigured' | 'blocked' | 'failed';
}

export async function enablePush(): Promise<EnablePushResult> {
    if (!pushSupported()) return { ok: false, reason: 'unsupported' };

    const capability = await notificationService.pushCapability();
    if (!capability.available || !capability.publicKey) return { ok: false, reason: 'unconfigured' };

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return { ok: false, reason: 'blocked' };

    try {
        const registration = await navigator.serviceWorker.ready;
        await registration.update().catch(() => undefined);
        const existing = await registration.pushManager.getSubscription();
        const subscription =
            existing ??
            (await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(capability.publicKey),
            }));
        await notificationService.subscribePush(subscription.toJSON());
        return { ok: true };
    } catch {
        return { ok: false, reason: 'failed' };
    }
}

export async function disablePush(): Promise<void> {
    const subscription = await currentPushSubscription();
    if (!subscription) return;
    const endpoint = subscription.endpoint;
    await subscription.unsubscribe().catch(() => undefined);
    await notificationService.unsubscribePush(endpoint);
}
