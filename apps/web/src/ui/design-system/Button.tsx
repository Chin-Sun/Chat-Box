/**
 * Responsibility: the app's only button primitive (variants, sizes, a11y label).
 * Not responsible: what a click does.
 * Key exports: Button.
 */
import type { ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'danger';
  /** Icon-only buttons must set `aria-label`. */
  icon?: boolean;
}

export function Button({ variant = 'ghost', icon = false, className = '', ...rest }: ButtonProps) {
  const cls = ['ds-btn', `ds-btn--${variant}`, icon ? 'ds-btn--icon' : '', className];
  return <button type="button" className={cls.filter(Boolean).join(' ')} {...rest} />;
}
