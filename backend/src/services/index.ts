export { generateRef } from './reportRef.service';
export { createNotification, notifyUsers, notifyStaff } from './notification.service';
export type { NotificationInput } from './notification.service';
export { logAudit } from './audit.service';
export type { AuditInput } from './audit.service';
export { getSettings } from './settings.service';
export {
    computeMatch,
    runMatchingForLostItem,
    runMatchingForFoundItem,
    runMatchingForAllOpenLostItems,
} from './matching.service';
export type { MatchResult } from './matching.service';
export { generateQrToken, buildQrDataUrl } from './qr.service';
export {
    isAiAvailable,
    analyzeImageFile,
    analyzeImageBuffer,
    compareImageBuffers,
    describeItem,
} from './ai.service';
export type { AiAnalysis, AiColor, AiSimilarity, DescribeInput } from './ai.service';
export { default as chatReply } from './chatbot.service';
export type { ChatbotReply, ChatbotItemRef } from './chatbot.service';
export { initSocket, emitToUser } from './socket.service';
export { persistUpload, persistUploads, removeUpload, removeByUrl, sendEvidenceFile, storageMode } from './storage.service';
export type { StoredUpload } from './storage.service';
export { isMailConfigured, sendMail } from './mailer.service';
export { isSmsConfigured, sendSms } from './sms.service';
export { isPushConfigured, getVapidPublicKey, sendPushToUser } from './push.service';
export { runRetentionSweep } from './retention.service';
export { initMonitoring, captureException } from './monitoring.service';
