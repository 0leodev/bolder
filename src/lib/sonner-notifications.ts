import { toast } from "sonner";

export const createToast = (title?: string, description?: string) => () =>
  toast(title, {
    description,
    style: {
      background: "var(--navigation)",
      borderRadius: "10px",
      fontSize: "14px",
      padding: "20px",
      backdropFilter: "blur(10px)",
    },
  });

///------------------- Possible uses  ------------------///

export const borrowSubmitted = createToast("BORROW SUBMITTED", "Transaction sent to leverageZapper contract.");

export const closeSubmitted = createToast("CLOSE SUBMITTED", "Closing trove transaction sent.");

export const adjustSubmitted = createToast("ADJUST SUBMITTED", "Adjusting trove transaction sent.");

export const depositSubmitted = createToast("DEPOSIT SUBMITTED", "Stability Pool deposit transaction sent.");

export const withdrawSubmitted = createToast("WITHDRAW SUBMITTED", "Stability Pool withdrawal transaction sent.");

export const claimSubmitted = createToast("CLAIM SUBMITTED", "Stability Pool reward claim transaction sent.");

export const txProcessed = createToast("PROCESSED SUCCESSFULLY", "Transaction was processed successfully.");

export const failedSubmitted = createToast("FAILED", "Transaction has failed, try again.");

export const notifyToast = (title: string, description: string) => createToast(title, description)();

export const copiedToClipboard = async (objectCopied: string) => {
  await navigator.clipboard.writeText(objectCopied);
  createToast("COPIED", objectCopied)();
};

