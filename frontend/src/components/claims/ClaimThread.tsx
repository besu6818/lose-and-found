import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { claimService } from '@/services/claim.service';
import { errorMessage } from '@/services/api';
import type { ClaimMessage, ClaimStatus } from '@/services/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/utils/cn';

const MESSAGING_OPEN: ClaimStatus[] = ['pending', 'under_review', 'approved', 'completed'];

interface ClaimThreadProps {
    claimId: string;
    claimRef: string;
    status: ClaimStatus;
    defaultOpen?: boolean;
}

export function ClaimThread({ claimId, claimRef, status, defaultOpen = false }: ClaimThreadProps) {
    const [open, setOpen] = useState(defaultOpen);
    const [messages, setMessages] = useState<ClaimMessage[]>([]);
    const [loading, setLoading] = useState(false);
    const [body, setBody] = useState('');
    const [sending, setSending] = useState(false);
    const listRef = useRef<HTMLDivElement>(null);

    const canMessage = MESSAGING_OPEN.includes(status);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            setMessages(await claimService.messages(claimId));
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setLoading(false);
        }
    }, [claimId]);

    useEffect(() => {
        if (open) void load();
    }, [open, load]);

    useEffect(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
    }, [messages]);

    const send = async () => {
        const text = body.trim();
        if (text.length < 2) return;
        setSending(true);
        try {
            const created = await claimService.sendMessage(claimId, text);
            setMessages((current) => [...current, created]);
            setBody('');
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="rounded-xl border bg-muted/20">
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                className="flex w-full items-center justify-between px-4 py-3 text-left"
            >
                <span className="flex items-center gap-2 text-sm font-medium">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    Conversation
                    <span className="text-xs font-normal text-muted-foreground">{claimRef}</span>
                </span>
                <span className="text-xs text-muted-foreground">{open ? 'Hide' : 'Open'}</span>
            </button>

            {open && (
                <div className="border-t px-4 py-3">
                    <p className="mb-2 text-xs text-muted-foreground">
                        Messages are visible only to you and the security office. Do not share phone
                        numbers or email addresses here — keep communication inside the system.
                    </p>
                    <div ref={listRef} className="max-h-64 space-y-2 overflow-y-auto pr-1">
                        {loading && <p className="text-xs text-muted-foreground">Loading messages…</p>}
                        {!loading && messages.length === 0 && (
                            <p className="text-xs text-muted-foreground">
                                No messages yet. Start the conversation below.
                            </p>
                        )}
                        {messages.map((message) => (
                            <div
                                key={message.id}
                                className={cn('flex', message.mine ? 'justify-end' : 'justify-start')}
                            >
                                <div
                                    className={cn(
                                        'max-w-[85%] rounded-xl px-3 py-2 text-sm',
                                        message.mine
                                            ? 'bg-primary text-primary-foreground'
                                            : 'border bg-card'
                                    )}
                                >
                                    <p className="text-[10px] font-semibold uppercase tracking-wide opacity-70">
                                        {message.mine ? 'You' : message.senderName}
                                    </p>
                                    <p className="mt-0.5 whitespace-pre-wrap break-words">{message.body}</p>
                                    <p className="mt-1 text-[10px] opacity-60">
                                        {new Date(message.createdAt).toLocaleString()}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {canMessage ? (
                        <div className="mt-3 flex items-end gap-2">
                            <Textarea
                                value={body}
                                onChange={(event) => setBody(event.target.value)}
                                placeholder="Write a message…"
                                maxLength={1000}
                                rows={2}
                                className="min-h-[44px]"
                            />
                            <Button
                                type="button"
                                size="icon"
                                onClick={() => void send()}
                                isLoading={sending}
                                disabled={body.trim().length < 2}
                                aria-label="Send message"
                            >
                                <Send className="h-4 w-4" />
                            </Button>
                        </div>
                    ) : (
                        <p className="mt-3 text-xs text-muted-foreground">
                            Messaging is closed because this claim has been {status}.
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
