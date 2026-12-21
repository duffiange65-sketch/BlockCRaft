import React, { useMemo } from 'react';
import { getItemDef, getItemIconUrl } from '../game/blocks';
import { ItemId } from '../game/types';

interface ItemIconProps {
  itemId: ItemId;
  size?: number;
  className?: string;
}

export const ItemIcon: React.FC<ItemIconProps> = ({ itemId, size = 36, className = '' }) => {
  const url = useMemo(() => getItemIconUrl(itemId), [itemId]);
  const def = getItemDef(itemId);

  return (
    <img
      src={url}
      alt={def?.name ?? String(itemId)}
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      draggable={false}
      className={`pixelated pointer-events-none select-none ${className}`}
    />
  );
};
