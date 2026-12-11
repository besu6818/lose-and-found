import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface IAuditLog extends Document {
    actor?: Types.ObjectId;
    actorName?: string;
    actorRole?: string;
    action: string;
    targetType: string;
    targetId?: string;
    metadata?: Record<string, unknown>;
    ip?: string;
    userAgent?: string;
    createdAt: Date;
    updatedAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
    {
        actor: { type: Schema.Types.ObjectId, ref: 'User' },
        actorName: { type: String, trim: true },
        actorRole: { type: String, trim: true },
        action: { type: String, required: true, trim: true, index: true },
        targetType: { type: String, required: true, trim: true },
        targetId: { type: String, trim: true },
        metadata: { type: Schema.Types.Mixed },
        ip: { type: String, trim: true },
        userAgent: { type: String, trim: true },
    },
    { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });

export const AuditLog: Model<IAuditLog> =
    (mongoose.models.AuditLog as Model<IAuditLog>) ??
    mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
