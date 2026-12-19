import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { errorMessage } from '../lib/errors';

type Variant = 'primary' | 'accent' | 'outline' | 'ghost' | 'danger';
export function Button({ variant = 'primary', size, loading, block, children, className = '', disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'lg'; loading?: boolean; block?: boolean }) {
  return (
    <button type="button" {...rest} disabled={disabled || loading} aria-busy={loading || undefined}
      className={`btn btn-${variant} ${size ? `btn-${size}` : ''} ${block ? 'btn-block' : ''} ${className}`}>
      {loading && <span className="spinner" aria-hidden />}
      {children}
    </button>
  );
}

export function Card({ children, className = '', as: As = 'section', ...rest }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article'; [k: string]: unknown }) {
  return <As className={`card ${className}`} {...rest}>{children}</As>;
}

export function Badge({ tone, children }: { tone?: 'green' | 'saffron' | 'gold' | 'blue' | 'red' | 'demo'; children: ReactNode }) {
  return <span className={`badge ${tone ? `badge-${tone}` : ''}`}>{children}</span>;
}

export function DemoBadge() {
  const { t } = useI18n();
  return <Badge tone="demo">⚠ {t('common.demoData')}</Badge>;
}

export function Spinner({ label }: { label?: string }) {
  return <span role="status" aria-live="polite"><span className="spinner" aria-hidden /><span className="sr-only">{label ?? 'Loading'}</span></span>;
}

export function PageLoader() {
  const { t } = useI18n();
  return <div className="center-state"><Spinner label={t('common.loading')} /><span>{t('common.loading')}</span></div>;
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return <div className="stack-sm" aria-hidden>{Array.from({ length: lines }, (_, i) => <div key={i} className="skeleton" style={{ width: `${90 - i * 12}%` }} />)}</div>;
}

export function EmptyState({ icon = '🌾', title, body, action }: { icon?: string; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="center-state">
      <div className="icon" aria-hidden>{icon}</div>
      <h3>{title}</h3>
      {body && <p style={{ maxWidth: 460 }}>{body}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="center-state" role="alert">
      <div className="icon" aria-hidden>⚠️</div>
      <h3>{t('err.title')}</h3>
      <p>{errorMessage(error, t)}</p>
      {onRetry && <Button variant="outline" onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  );
}

export function Alert({ tone = 'info', children }: { tone?: 'info' | 'warning' | 'error' | 'success'; children: ReactNode }) {
  const icon = { info: 'ℹ️', warning: '⚠️', error: '⛔', success: '✅' }[tone];
  return <div className={`alert alert-${tone}`} role={tone === 'error' ? 'alert' : 'status'}><span aria-hidden>{icon}</span><div>{children}</div></div>;
}

interface FieldProps { label: string; hint?: ReactNode; error?: string | null; children: (p: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode }
export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const { t } = useI18n();
  const describedBy = [hint ? `${id}-h` : '', error ? `${id}-e` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {hint && <span className="hint" id={`${id}-h`}>{hint}</span>}
      {error && <span className="error" id={`${id}-e`}>{t(error)}</span>}
    </div>
  );
}
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`input ${p.className ?? ''}`} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`select ${p.className ?? ''}`} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={`textarea ${p.className ?? ''}`} />;

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return <div className="stat"><span className="stat-label">{label}</span><span className="stat-value">{value}</span>{hint && <span className="stat-hint">{hint}</span>}</div>;
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((tb) => (
        <button key={tb.id} type="button" role="tab" className="tab" aria-selected={value === tb.id} onClick={() => onChange(tb.id)}>
          {tb.label}{tb.count != null ? ` (${tb.count})` : ''}
        </button>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('input, select, textarea, button');
    first?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus(); };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={id} ref={ref}>
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2 id={id} style={{ margin: 0 }}>{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Chips<T extends string>({ options, value, onChange, label, render }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void; label: string; render?: (v: T) => string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => {
        const on = value.includes(o);
        return <button key={o} type="button" className="chip" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}>{render ? render(o) : o}</button>;
      })}
    </div>
  );
}

export function PageHead({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}
