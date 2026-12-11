import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { MAX_IMAGES, MAX_IMAGE_SIZE_MB } from '@/utils/constants';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

interface ImageUploaderProps {
    value: File[];
    onChange: (files: File[]) => void;
    max?: number;
    label?: string;
    helper?: string;
}

export function ImageUploader({
    value,
    onChange,
    max = MAX_IMAGES,
    label = 'Item images',
    helper,
}: ImageUploaderProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [error, setError] = useState<string | null>(null);
    const [previews, setPreviews] = useState<string[]>([]);

    useEffect(() => {
        const urls = value.map((file) => URL.createObjectURL(file));
        setPreviews(urls);
        return () => urls.forEach((url) => URL.revokeObjectURL(url));
    }, [value]);

    const handleFiles = (fileList: FileList | null) => {
        if (!fileList) return;
        const incoming = Array.from(fileList);
        const invalid = incoming.find(
            (file) =>
                !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
                file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024
        );
        if (invalid) {
            setError(`Only JPG, PNG or WEBP images up to ${MAX_IMAGE_SIZE_MB}MB are allowed.`);
            return;
        }
        if (value.length + incoming.length > max) {
            setError(`You can upload at most ${max} images.`);
            return;
        }
        setError(null);
        onChange([...value, ...incoming]);
    };

    const removeAt = (index: number) => {
        onChange(value.filter((_, position) => position !== index));
        setError(null);
    };

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">
                    {value.length}/{max} · JPG, PNG, WEBP · max {MAX_IMAGE_SIZE_MB}MB each
                </p>
            </div>

            <div
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                    event.preventDefault();
                    handleFiles(event.dataTransfer.files);
                }}
                className={cn(
                    'flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/30 px-6 py-8 text-center transition-colors hover:border-primary/60'
                )}
            >
                <ImagePlus className="h-7 w-7 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                    {helper ?? 'Drag and drop images here, or choose them from your device.'}
                </p>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => inputRef.current?.click()}
                    disabled={value.length >= max}
                >
                    Select images
                </Button>
                <input
                    ref={inputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(event) => {
                        handleFiles(event.target.files);
                        event.target.value = '';
                    }}
                />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            {previews.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {previews.map((preview, index) => (
                        <div key={preview} className="group relative overflow-hidden rounded-lg border">
                            <img src={preview} alt={`Preview ${index + 1}`} className="h-28 w-full object-cover" />
                            <button
                                type="button"
                                onClick={() => removeAt(index)}
                                className="absolute right-1 top-1 rounded-md bg-background/90 p-1.5 text-destructive shadow transition-opacity"
                                aria-label={`Remove image ${index + 1}`}
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
