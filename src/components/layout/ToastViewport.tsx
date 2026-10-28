import { LuCircleCheck, LuTriangleAlert } from 'react-icons/lu';
import { useToast } from '../../hooks/useToast.ts';

export function ToastViewport() {
  const { toast } = useToast();
  if (!toast) return null;
  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`toast toast-${toast.type}`}
    >
      {toast.type === 'error' ? (
        <LuTriangleAlert size={19} aria-hidden="true" />
      ) : (
        <LuCircleCheck size={19} aria-hidden="true" />
      )}
      {toast.message}
    </div>
  );
}
