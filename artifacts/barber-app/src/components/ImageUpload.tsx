/**
 * ImageUpload — shared component for uploading images via Object Storage.
 * Uses the presigned-URL flow: POST /api/upload (multipart) → returns { url, objectPath }
 */
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Upload, X, Image as ImageIcon, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ImageUploadProps {
  value?: string | null;
  onChange: (url: string | null) => void;
  label?: string;
  className?: string;
  /** Optional hint shown below the dropzone */
  hint?: string;
  /** Accept string for the file input (default: image/*) */
  accept?: string;
}

export function ImageUpload({ value, onChange, label, className, hint, accept = 'image/*' }: ImageUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Apenas imagens são permitidas');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Imagem muito grande (máx 8 MB)');
      return;
    }

    setError(null);
    setIsUploading(true);

    try {
      const token = localStorage.getItem('barberhub_token');
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? 'Erro no upload');
      }

      const data = await res.json();
      onChange(data.url);
    } catch (err: any) {
      setError(err.message ?? 'Erro no upload');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    // reset input so same file can be re-selected
    e.target.value = '';
  };

  return (
    <div className={cn('space-y-2', className)}>
      {label && <p className="text-sm font-medium leading-none">{label}</p>}

      {/* Preview */}
      {value && (
        <div className="relative inline-block">
          <img
            src={value}
            alt="Preview"
            className="h-24 w-24 object-cover rounded-xl border border-border shadow-sm"
          />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center hover:opacity-80 transition-opacity shadow-md"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={e => e.preventDefault()}
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border p-6 text-center transition-colors cursor-pointer hover:border-primary/50 hover:bg-primary/5',
          isUploading && 'pointer-events-none opacity-60',
        )}
        onClick={() => !isUploading && inputRef.current?.click()}
      >
        {isUploading ? (
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        ) : (
          <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
            {value ? <ImageIcon className="h-5 w-5 text-muted-foreground" /> : <Upload className="h-5 w-5 text-muted-foreground" />}
          </div>
        )}
        <div>
          <p className="text-sm font-medium">
            {isUploading ? 'Enviando...' : value ? 'Clique para trocar' : 'Clique ou arraste uma imagem'}
          </p>
          {hint && !isUploading && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={handleChange}
        />
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

/** Compact inline version — shows current image + upload button side by side */
export function ImageUploadCompact({ value, onChange, label, className }: Omit<ImageUploadProps, 'hint'>) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setError(null);
    setIsUploading(true);
    try {
      const token = localStorage.getItem('barberhub_token');
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error ?? 'Erro'); }
      const data = await res.json();
      onChange(data.url);
    } catch (err: any) {
      setError(err.message ?? 'Erro');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <p className="text-sm font-medium leading-none">{label}</p>}
      <div className="flex items-center gap-3">
        {value ? (
          <img src={value} alt="" className="h-12 w-12 rounded-lg object-cover border border-border shrink-0" />
        ) : (
          <div className="h-12 w-12 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0">
            <ImageIcon className="h-4 w-4 text-muted-foreground/40" />
          </div>
        )}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
          >
            {isUploading ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Upload className="h-4 w-4 mr-1.5" />}
            {value ? 'Trocar' : 'Enviar'}
          </Button>
          {value && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        <input ref={inputRef} type="file" accept="image/*" className="sr-only"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }} />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
