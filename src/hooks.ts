import { useEffect, useRef, type RefObject } from 'react';

const overlayStack: { token: symbol; dialog: HTMLElement | null; returnFocus: HTMLElement | null }[] = [];
let focusEpoch = 0;
let lastReturnTarget: { element: HTMLElement | null; epoch: number } | null = null;
let scrollLocks = 0;
let focusTrackers = 0;
let lastExternalFocus: HTMLElement | null = null;
const rememberExternalFocus = (event: FocusEvent) => {
  if (event.target instanceof HTMLElement && !event.target.closest('[aria-modal="true"]')) lastExternalFocus = event.target;
};
let previousOverflow = '';
let previousPaddingRight = '';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',');

function visibleFocusable(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => (
    element.getClientRects().length > 0
    && !element.closest('[inert]')
    && element.getAttribute('aria-hidden') !== 'true'
  ));
}

function visibleDialog(preferred?: HTMLElement | null) {
  if (preferred?.isConnected) return preferred;
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[aria-modal="true"]'));
  return dialogs.reverse().find((dialog) => dialog.getClientRects().length > 0) ?? null;
}

export function useOverlay(open: boolean, onClose: () => void, dialogRef?: RefObject<HTMLElement | null>) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (focusTrackers === 0) document.addEventListener('focusin', rememberExternalFocus, true);
    focusTrackers += 1;
    return () => {
      focusTrackers = Math.max(0, focusTrackers - 1);
      if (focusTrackers === 0) document.removeEventListener('focusin', rememberExternalFocus, true);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const token = Symbol('overlay');
    const activeElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = visibleDialog(dialogRef?.current);
    const focusedByOwnAutoFocus = Boolean(dialog && activeElement && dialog.contains(activeElement));
    const replacingOverlay = !focusedByOwnAutoFocus && overlayStack.length === 0 && Boolean(activeElement?.closest('[aria-modal="true"]'));
    const previouslyFocused = focusedByOwnAutoFocus
      ? lastExternalFocus
      : replacingOverlay && lastReturnTarget?.epoch === focusEpoch
        ? lastReturnTarget.element
        : activeElement;
    const record = { token, dialog, returnFocus: previouslyFocused };
    overlayStack.push(record);
    focusEpoch += 1;

    if (scrollLocks === 0) {
      previousOverflow = document.body.style.overflow;
      previousPaddingRight = document.body.style.paddingRight;
      const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
      document.body.style.overflow = 'hidden';
      if (scrollbarWidth) document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    scrollLocks += 1;

    const inerted: { element: HTMLElement; wasInert: boolean }[] = [];
    if (dialog) {
      let branch: HTMLElement = dialog;
      const root = document.getElementById('root');
      while (branch.parentElement) {
        const parent: HTMLElement = branch.parentElement;
        Array.from(parent.children).forEach((sibling) => {
          if (sibling === branch || !(sibling instanceof HTMLElement) || sibling.classList.contains('toast-stack') || sibling.hasAttribute('data-overlay-backdrop')) return;
          inerted.push({ element: sibling, wasInert: sibling.inert });
          sibling.inert = true;
        });
        if (parent === root || parent === document.body) break;
        branch = parent;
      }
    }

    const focusFrame = window.requestAnimationFrame(() => {
      const currentDialog = visibleDialog(dialogRef?.current ?? dialog);
      if (!currentDialog || currentDialog.contains(document.activeElement)) return;
      const focusable = visibleFocusable(currentDialog);
      const target = focusable.find((element) => element.hasAttribute('autofocus')) ?? focusable[0] ?? currentDialog;
      if (target === currentDialog && !currentDialog.hasAttribute('tabindex')) currentDialog.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });

    const handleKey = (event: KeyboardEvent) => {
      if (overlayStack[overlayStack.length - 1]?.token !== token) return;
      const currentDialog = visibleDialog(dialogRef?.current ?? dialog);
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !currentDialog) return;
      const focusable = visibleFocusable(currentDialog);
      if (!focusable.length) {
        event.preventDefault();
        currentDialog.focus({ preventScroll: true });
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!currentDialog.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKey, true);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', handleKey, true);
      const index = overlayStack.findIndex((entry) => entry.token === token);
      const wasTop = index === overlayStack.length - 1;
      const expectedEpoch = focusEpoch;
      // An exiting replacement dialog can clean up after the next dialog mounts.
      // Transfer its original trigger to any new overlay that points inside it.
      overlayStack.forEach((entry) => {
        if (entry.token !== token && entry.returnFocus && dialog?.contains(entry.returnFocus)) {
          entry.returnFocus = record.returnFocus;
        }
      });
      if (wasTop) lastReturnTarget = { element: record.returnFocus, epoch: expectedEpoch };
      if (index >= 0) overlayStack.splice(index, 1);
      inerted.reverse().forEach(({ element, wasInert }) => { element.inert = wasInert; });
      scrollLocks = Math.max(0, scrollLocks - 1);
      if (scrollLocks === 0) {
        document.body.style.overflow = previousOverflow;
        document.body.style.paddingRight = previousPaddingRight;
      }
      window.requestAnimationFrame(() => {
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const focusStillInClosingUi = !active || active === document.body || active === document.documentElement
          || Boolean(dialog?.contains(active)) || Boolean(active?.closest('[data-overlay-backdrop], .overlay-backdrop'));
        const returnFocus = record.returnFocus;
        if (wasTop && expectedEpoch === focusEpoch && focusStillInClosingUi && returnFocus?.isConnected && !returnFocus.closest('[inert]')) {
          returnFocus.focus({ preventScroll: true });
        }
      });
    };
  }, [open, dialogRef]);
}
