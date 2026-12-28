import { useAccount } from "wagmi";
import useTroveState from "@/hooks/useTroveState";
import useCloseTrove from "@/hooks/useCloseTrove";
import useAdjustTrove from "@/hooks/useAdjustTrove";
import { TroveCard } from "@/components/dashboard/trove-card";

const Shimmer = ({ className = "" }: { className?: string }) => (
  <div className={`bg-white/5 loading-shimmer ${className}`} />
);

export default function TroveList() {
  const { address, chainId } = useAccount();
  const { troves, tokenIds, isLoading } = useTroveState();
  const { closeTrove, closingTokenId, isTroveClosed } = useCloseTrove();
  const { adjustTrove, fetchAdjustContext, adjustingTokenId } = useAdjustTrove();
  const isAnyBusy = closingTokenId !== null || adjustingTokenId !== null;

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Shimmer key={index} className="h-64 rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {tokenIds.map((tokenId, index) => {
        if (isTroveClosed(tokenId)) return null;
        return (
          <TroveCard
            key={`${chainId ?? "none"}:${address ?? "none"}:${tokenId}`}
            tokenId={tokenId}
            trove={troves[index]}
            isClosing={closingTokenId === tokenId}
            isAdjusting={adjustingTokenId === tokenId}
            isAnyBusy={isAnyBusy}
            onClose={closeTrove}
            onAdjust={adjustTrove}
            onFetchAdjustContext={fetchAdjustContext}
          />
        );
      })}
    </div>
  );
}
