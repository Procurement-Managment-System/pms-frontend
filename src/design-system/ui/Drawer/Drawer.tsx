import { ModalShell, type ModalShellProps } from '../Dialog/ModalShell.tsx';

export type DrawerSize = 'md' | 'lg';

export interface DrawerProps extends Omit<ModalShellProps, 'frameClassName'> {
  /** md about 450px (details, filters), lg about 670px (longer forms). */
  size?: DrawerSize;
}

const sizes: Record<DrawerSize, string> = {
  md: 'max-w-md',
  lg: 'max-w-2xl',
};

/** A full-height panel that slides over the right side of the page, for details and longer forms. */
export function Drawer({ size = 'md', ...props }: DrawerProps) {
  return (
    <ModalShell
      {...props}
      frameClassName={`my-0 me-0 ms-auto h-dvh max-h-dvh w-(--modal-width) rounded-none border-y-0 border-e-0 ${sizes[size]}`}
    />
  );
}
