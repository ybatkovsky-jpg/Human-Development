import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import {
  Activity,
  Briefcase,
  Brain,
  CheckCircle2,
  CircleAlert,
  HeartPulse,
  Info,
  Palette,
  RefreshCw,
  Scale,
  Sparkles,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { TaskKind, TaskStatus } from '../lib/types';

const directionIcons: Record<string, LucideIcon> = {
  Activity,
  Brain,
  HeartPulse,
  Scale,
  Users,
  Palette,
  Briefcase,
};

export function DirectionIcon({ name, size = 20 }: { name: string; size?: number }) {
  const Icon = directionIcons[name] ?? Sparkles;
  return <Icon size={size} strokeWidth={2} aria-hidden="true" />;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <span className="brand-mark" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      {compact ? null : (
        <span className="brand-copy">
          <strong>HUMAN</strong>
          <small>DEVELOPMENT · 2.0</small>
        </span>
      )}
    </div>
  );
}

export function Button({
  children,
  variant = 'default',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' | 'ghost' | 'danger' | 'soft'; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <button type={type} className={`btn btn-${variant} btn-${size} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function Card({
  children,
  className = '',
  accentColor,
  style,
  as: Tag = 'section',
}: {
  children: ReactNode;
  className?: string;
  accentColor?: string;
  style?: CSSProperties;
  as?: 'section' | 'article' | 'div';
}) {
  return (
    <Tag className={`card ${className}`} style={{ ...(accentColor ? { '--direction-color': accentColor } : {}), ...style } as CSSProperties}>
      {children}
    </Tag>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1 className="page-title">{title}</h1>
        {description ? <p className="page-lead">{description}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-head">
      <div>
        <h2>{title}</h2>
        {description ? <p className="muted small">{description}</p> : null}
      </div>
      {action ? <div>{action}</div> : null}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  icon,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'primary' | 'good' | 'warn' | 'danger' | 'accent';
  icon?: ReactNode;
}) {
  return (
    <span className={`badge badge-${tone}`}>
      {icon}
      {children}
    </span>
  );
}

export function ProgressBar({ value, color, label = 'Прогресс' }: { value: number; color?: string; label?: string }) {
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(safe)}>
      <span style={{ width: `${safe}%`, background: color }} />
    </div>
  );
}

export function ProgressRing({
  value,
  size = 68,
  stroke = 6,
  label,
  ariaLabel,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: ReactNode;
  ariaLabel?: string;
}) {
  const safe = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;
  return (
    <div className="ring" style={{ width: size, height: size }} role="progressbar" aria-label={ariaLabel ?? 'Индикатор прогресса'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(safe)}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" />
        <circle
          className="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="ring-label">{label ?? `${Math.round(safe)}%`}</span>
    </div>
  );
}

export function Spinner({ size = 18 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function LoadingState({ text = 'Загружаем данные…' }: { text?: string }) {
  return (
    <div className="state state-loading" role="status">
      <Spinner size={22} />
      <span>{text}</span>
    </div>
  );
}

export function ErrorState({
  title = 'Не удалось загрузить',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="state state-error" role="alert">
      <span className="state-icon"><CircleAlert size={22} /></span>
      <div>
        <strong>{title}</strong>
        <p>{message}</p>
        {onRetry ? (
          <Button variant="ghost" size="sm" onClick={onRetry}>
            <RefreshCw size={15} /> Повторить
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="state state-empty">
      <span className="state-icon">{icon ?? <Info size={22} />}</span>
      <div>
        <strong>{title}</strong>
        {text ? <p>{text}</p> : null}
        {action ? <div className="state-action">{action}</div> : null}
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const dialogRef = useRef<HTMLElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const backdrop = backdropRef.current;
    if (!dialog || !backdrop) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const backgroundElements = Array.from(document.body.children).filter(
      (element): element is HTMLElement => element instanceof HTMLElement && element !== backdrop,
    );
    const previousBackground = backgroundElements.map((element) => ({
      element,
      inert: element.inert,
      ariaHidden: element.getAttribute('aria-hidden'),
    }));
    for (const element of backgroundElements) {
      element.inert = true;
      element.setAttribute('aria-hidden', 'true');
    }

    const focusableSelector = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusableElements = () => Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector)).filter(
      (element) => element.offsetParent !== null && !element.hasAttribute('hidden'),
    );

    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = focusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handler);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const initial = focusableElements()[0] ?? dialog;
    initial.focus();
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = previous;
      for (const item of previousBackground) {
        item.element.inert = item.inert;
        if (item.ariaHidden === null) item.element.removeAttribute('aria-hidden');
        else item.element.setAttribute('aria-hidden', item.ariaHidden);
      }
      if (previousFocus && previousFocus.isConnected) previousFocus.focus();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div ref={backdropRef} className="modal-backdrop" role="presentation" data-modal-root="true" onMouseDown={(event) => { if (event.target === event.currentTarget) onCloseRef.current(); }}>
      <section ref={dialogRef} className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <header className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Закрыть" onClick={() => onCloseRef.current()}>
            <X size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer ? <footer className="modal-foot">{footer}</footer> : null}
      </section>
    </div>,
    document.body,
  );
}

export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  disabled = false,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label className={`toggle ${disabled ? 'toggle-disabled' : ''}`}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} disabled={disabled} />
      <span className="toggle-track" aria-hidden="true"><span /></span>
      <span className="toggle-copy">
        <strong>{label}</strong>
        {hint ? <small>{hint}</small> : null}
      </span>
    </label>
  );
}

export const taskKindLabels: Record<TaskKind, string> = {
  daily: 'ежедневное',
  periodic: 'периодическое',
  one_off: 'разовое',
  extra: 'дополнительное',
  complex: 'комплексное',
  project: 'проектное',
};

export const taskStatusLabels: Record<TaskStatus, string> = {
  scheduled: 'Запланировано',
  completed: 'Выполнено',
  partial: 'Частично',
  skipped: 'Пропущено',
  cancelled: 'Отменено',
};

export function statusTone(status: string): 'neutral' | 'primary' | 'good' | 'warn' | 'danger' {
  if (status === 'completed' || status === 'passed' || status === 'accepted') return 'good';
  if (status === 'partial' || status === 'pending' || status === 'active') return 'primary';
  if (status === 'skipped') return 'warn';
  if (status === 'cancelled' || status === 'failed' || status === 'abandoned') return 'danger';
  return 'neutral';
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return <Badge tone={statusTone(status)}>{taskStatusLabels[status] ?? status}</Badge>;
}

export function CheckItem({ checked, children }: { checked: boolean; children: ReactNode }) {
  return (
    <span className={`check-item ${checked ? 'check-item-done' : ''}`}>
      <CheckCircle2 size={16} aria-hidden="true" />
      {children}
    </span>
  );
}
