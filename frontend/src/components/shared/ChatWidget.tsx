import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, MessageCircle, Send, X } from 'lucide-react';
import { chatbotService, type ChatbotItemRef } from '@/services/chatbot.service';
import { errorMessage } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/utils/cn';

interface ChatMessage {
    id: number;
    from: 'bot' | 'user';
    text: string;
    items?: ChatbotItemRef[];
}

const DEFAULT_SUGGESTIONS = [
    'How do I report a lost item?',
    'How do I claim an item?',
    'Where do I collect an item?',
    'How many found items are available?',
];

let nextId = 1;

function statusLabel(status: string): string {
    return status.replace(/_/g, ' ');
}

function statusTone(status: string): 'neutral' | 'info' | 'success' | 'warning' | 'danger' {
    if (status === 'approved' || status === 'returned') return 'success';
    if (status === 'claim_pending' || status === 'matched') return 'warning';
    if (status === 'withdrawn' || status === 'closed') return 'neutral';
    return 'info';
}

export function ChatWidget() {
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            id: nextId++,
            from: 'bot',
            text: 'Hi! I am the Lost & Found assistant. Ask me about reporting items, claims, matches, collection or search for a found item.',
        },
    ]);
    const [suggestions, setSuggestions] = useState<string[]>(DEFAULT_SUGGESTIONS);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const node = listRef.current;
        if (node) node.scrollTop = node.scrollHeight;
    }, [messages, loading, open]);

    const send = async (text: string) => {
        const message = text.trim();
        if (!message || loading) return;
        setInput('');
        setMessages((current) => [...current, { id: nextId++, from: 'user', text: message }]);
        setLoading(true);
        try {
            const reply = await chatbotService.send(message);
            setMessages((current) => [
                ...current,
                { id: nextId++, from: 'bot', text: reply.reply, items: reply.items },
            ]);
            if (reply.suggestions.length > 0) setSuggestions(reply.suggestions);
        } catch (error) {
            setMessages((current) => [
                ...current,
                { id: nextId++, from: 'bot', text: errorMessage(error) },
            ]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                className={cn(
                    'fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 print:hidden',
                    open && 'scale-0 opacity-0'
                )}
                aria-label="Open assistant"
            >
                <MessageCircle className="h-6 w-6" />
            </button>

            {open && (
                <div className="fixed bottom-6 right-6 z-50 flex h-[520px] print:hidden w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl">
                    <div className="flex items-center justify-between border-b bg-primary px-4 py-3 text-primary-foreground">
                        <div className="flex items-center gap-2">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
                                <Bot className="h-4 w-4" />
                            </span>
                            <div>
                                <p className="text-sm font-semibold">Lost &amp; Found assistant</p>
                                <p className="text-[11px] text-primary-foreground/70">
                                    Answers from live system data
                                </p>
                            </div>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="text-primary-foreground hover:bg-white/15"
                            onClick={() => setOpen(false)}
                            aria-label="Close assistant"
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>

                    <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                        {messages.map((message) => (
                            <div
                                key={message.id}
                                className={cn(
                                    'flex',
                                    message.from === 'user' ? 'justify-end' : 'justify-start'
                                )}
                            >
                                <div
                                    className={cn(
                                        'max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-sm',
                                        message.from === 'user'
                                            ? 'rounded-br-sm bg-primary text-primary-foreground'
                                            : 'rounded-bl-sm border bg-muted/60'
                                    )}
                                >
                                    <p className="whitespace-pre-line">{message.text}</p>
                                    {message.items && message.items.length > 0 && (
                                        <div className="mt-2 space-y-2">
                                            {message.items.map((item) => (
                                                <Link
                                                    key={item.id}
                                                    to={`/items/${item.id}`}
                                                    className="block rounded-lg border bg-background px-3 py-2 transition-colors hover:border-primary/40"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-sm font-medium">
                                                            {item.itemName}
                                                        </span>
                                                        <Badge tone={statusTone(item.itemStatus)}>
                                                            {statusLabel(item.itemStatus)}
                                                        </Badge>
                                                    </div>
                                                    <span className="text-xs text-muted-foreground">
                                                        Found · {item.reportRef}
                                                    </span>
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}

                        {loading && (
                            <div className="flex justify-start">
                                <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm border bg-muted/60 px-4 py-3">
                                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="border-t px-4 pb-4 pt-3">
                        <div className="mb-2 flex flex-wrap gap-1.5">
                            {suggestions.slice(0, 4).map((suggestion) => (
                                <button
                                    key={suggestion}
                                    type="button"
                                    onClick={() => void send(suggestion)}
                                    className="rounded-full border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                                >
                                    {suggestion}
                                </button>
                            ))}
                        </div>
                        <form
                            className="flex items-center gap-2"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void send(input);
                            }}
                        >
                            <Input
                                value={input}
                                onChange={(event) => setInput(event.target.value)}
                                placeholder="Ask about lost and found…"
                                maxLength={500}
                                aria-label="Message the assistant"
                            />
                            <Button
                                type="submit"
                                size="icon"
                                disabled={loading || !input.trim()}
                                aria-label="Send message"
                            >
                                <Send className="h-4 w-4" />
                            </Button>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
