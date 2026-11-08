'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { MessageSquarePlus, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { FeedbackForm } from './feedback-form';

/** A small header button that opens the feedback form in place, on any page. */
export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="feedback-trigger">
        <MessageSquarePlus aria-hidden="true" size={18} />
        <span>Feedback</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          ref={content}
          className="dialog-content feedback-dialog"
          onOpenAutoFocus={(event) => {
            // Start in the message box, so people can type at once.
            event.preventDefault();
            content.current?.querySelector('textarea')?.focus();
          }}
        >
          <div className="feedback-dialog-head">
            <Dialog.Title className="text-lg font-semibold">Send feedback</Dialog.Title>
            <Dialog.Close className="feedback-close" aria-label="Close">
              <X aria-hidden="true" size={18} />
            </Dialog.Close>
          </div>
          <Dialog.Description className="text-sm text-muted">
            Report a bug, suggest a tool, or tell us anything else. Every message is read.
          </Dialog.Description>
          <FeedbackForm compact />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
