import { useState, useEffect, useMemo } from "react";
import { useAccount } from "wagmi";
import contractAddresses_1 from "@/addresses/1.json";
import contractAddresses_11155111 from "@/addresses/11155111.json";
import { env_alchemy } from "@/config/env"

interface OwnedNft {
  tokenId?: string;
}

interface AssetTransfer {
  tokenId?: string | null;
  erc721TokenId?: string | null;
  metadata?: {
    blockTimestamp?: string | null;
  } | null;
}

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

const normalizeTokenId = (id: string) => {
  try {
    return BigInt(id).toString();
  } catch {
    return id;
  }
};

async function fetchMintTimestamps(
  network: string,
  apiKey: string,
  owner: string,
  contractAddresses: string[]
): Promise<Record<string, string>> {
  const response = await fetch(`https://${network}.g.alchemy.com/v2/${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "alchemy_getAssetTransfers",
      params: [
        {
          fromBlock: "0x0",
          toBlock: "latest",
          fromAddress: ZERO_ADDRESS,
          toAddress: owner,
          contractAddresses,
          category: ["erc721"],
          withMetadata: true,
        },
      ],
    }),
  });

  if (!response.ok) return {};
  const payload = await response.json();
  const transfers: AssetTransfer[] = payload?.result?.transfers ?? [];
  const timestamps: Record<string, string> = {};

  for (const transfer of transfers) {
    const rawId = transfer.tokenId ?? transfer.erc721TokenId;
    const blockTimestamp = transfer.metadata?.blockTimestamp;
    if (rawId && blockTimestamp) {
      timestamps[normalizeTokenId(rawId)] = blockTimestamp;
    }
  }

  return timestamps;
}

interface UseTokenIdsAlchemyReturn {
  tokenIds: string[];
  openedAtByTokenId: Record<string, string | null>;
  isLoading: boolean;
  error: Error | null;
}

export function useTokenIdsAlchemy(): UseTokenIdsAlchemyReturn {
  const { address, chainId } = useAccount();
  const [tokenIds, setTokenIds] = useState<string[]>([]);
  const [openedAtByTokenId, setOpenedAtByTokenId] = useState<Record<string, string | null>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // useMemo is indispensable here
  const currentNetworkContract = useMemo(() => chainId === 1 || chainId === 31337 ? contractAddresses_1 : contractAddresses_11155111, [chainId]);
  const troveNftContracts = useMemo(() => currentNetworkContract.branches.map(branch => branch.troveNFT), [currentNetworkContract]);

  useEffect(() => {
    if (!address) {
      setError(new Error("Address not available"));
      setTokenIds([]);
      setOpenedAtByTokenId({});
      setIsLoading(false);
      return;
    }

    const fetchTokenIds = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const alchemyApiKey = env_alchemy.API_KEY;
        if (!alchemyApiKey) throw new Error("ALCHEMY_API_KEY not configured")

        const currentNetwork = chainId === 1 || chainId === 31337 ? "eth-mainnet" : "eth-sepolia";

        const contractAddressesQuery = troveNftContracts.map(addr => `contractAddresses=${addr}`).join('&');
        const url = `https://${currentNetwork}.g.alchemy.com/nft/v3/${alchemyApiKey}/getNFTsForOwner?owner=${address}&${contractAddressesQuery}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Alchemy API error: ${response.statusText}`);
        const data = await response.json();

        const filteredIds = (data.ownedNfts as OwnedNft[])
          .map((nft) => nft.tokenId)
          .filter((id): id is string => id !== undefined);
        const openedDates: Record<string, string | null> = {};

        if (filteredIds.length > 0) {
          try {
            const transferTimestamps = await fetchMintTimestamps(
              currentNetwork,
              alchemyApiKey,
              address,
              troveNftContracts
            );
            for (const id of filteredIds) {
              openedDates[id] = transferTimestamps[normalizeTokenId(id)] ?? null;
            }
          } catch {
            // Keep tokenIds loaded even if transfer lookup fails
          }
        }

        setTokenIds(filteredIds);
        setOpenedAtByTokenId(openedDates);
      } catch(err) {
        setError(err instanceof Error ? err : new Error(`Unknown error: ${String(err)}`));
        setTokenIds([]);
        setOpenedAtByTokenId({});
      } finally {
        setIsLoading(false);
      }
    };

    fetchTokenIds();
  }, [address, chainId, troveNftContracts]);

  return { tokenIds, openedAtByTokenId, isLoading, error };
}
