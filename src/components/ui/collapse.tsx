"use client";

import { AnimatePresence, motion } from "framer-motion";

interface CollapseProps {
  contentKey: string | null;
  className?: string;
  children: React.ReactNode;
}

export function Collapse({ contentKey, className, children }: CollapseProps) {
  return (
    <AnimatePresence initial={false} mode="wait">
      {contentKey && (
        <motion.div
          key={contentKey}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden"
        >
          <div className={className}>{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
