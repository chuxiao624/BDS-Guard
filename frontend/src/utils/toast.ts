export type ToastKind = 'success' | 'error' | 'warning' | 'info';
type ToastFn = (msg: string, kind?: ToastKind) => void;

let _toast: ToastFn = () => {};

export function setToast(fn: ToastFn): void {
  _toast = fn;
}

export function toast(msg: string, kind?: ToastKind): void {
  _toast(msg, kind);
}
