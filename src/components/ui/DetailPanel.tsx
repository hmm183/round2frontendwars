import * as Dialog from '@radix-ui/react-dialog';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

interface DetailPanelProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  width?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

const widthMap = {
  sm: 'w-80',
  md: 'w-[480px]',
  lg: 'w-[640px]',
};

export function DetailPanel({
  isOpen,
  onClose,
  title,
  subtitle,
  width = 'md',
  children,
}: DetailPanelProps) {
  return (
    <Dialog.Root open={isOpen} onOpenChange={open => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40" />
        <Dialog.Content
          className={`fixed right-0 top-0 h-full ${widthMap[width]} bg-surface border-l border-border shadow-2xl z-50 flex flex-col focus:outline-none`}
          aria-label={title}
        >
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                className="flex flex-col h-full"
              >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
                  <div>
                    <Dialog.Title className="text-sm font-semibold text-slate-100">
                      {title}
                    </Dialog.Title>
                    {subtitle && (
                      <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                        {subtitle}
                      </Dialog.Description>
                    )}
                  </div>
                  <Dialog.Close asChild>
                    <button
                      autoFocus
                      className="p-1.5 rounded hover:bg-surface-2 text-slate-400 hover:text-slate-200 transition-colors"
                      aria-label="Close panel"
                    >
                      <X size={16} />
                    </button>
                  </Dialog.Close>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-4">
                  {children}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
