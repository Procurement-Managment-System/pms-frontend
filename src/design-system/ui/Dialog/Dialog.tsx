import { ModalShell, type ModalShellProps } from './ModalShell.tsx';

export type DialogSize = 'sm' | 'md' | 'lg';

export interface DialogProps extends Omit<ModalShellProps, 'frameClassName'> {
  /** sm about 400px (confirmations), md about 560px (default, short forms), lg about 720px. */
  size?: DialogSize;
}

const sizes: Record<DialogSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
};

/** A modal window in the middle of the screen, for confirmations and short forms. */
export function Dialog({ size = 'md', ...props }: DialogProps) {
  return (
    <ModalShell
      {...props}
      frameClassName={`m-auto max-h-(--modal-max-height) w-(--modal-width) rounded-card ${sizes[size]}`}
    />
  );
}
