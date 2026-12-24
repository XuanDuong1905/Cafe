import { useEffect, useState } from 'react';
import type { MenuResponse } from '@cafe/contracts';
import { apiRequest } from './api';

let cachedImages: Map<string, string> | null = null;
let inflight: Promise<Map<string, string>> | null = null;

function fetchMenuImages(): Promise<Map<string, string>> {
  inflight ??= apiRequest<MenuResponse>('/api/menu')
    .then((res) => {
      const map = new Map<string, string>();
      for (const item of res.items) {
        if (item.imageUrl) map.set(item.id, item.imageUrl);
      }
      cachedImages = map;
      return map;
    })
    .catch(() => cachedImages ?? new Map<string, string>())
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/**
 * Non-blocking lookup of menuItemId -> imageUrl for staff views (POS, Admin).
 * Shows cached thumbnails immediately and refreshes quietly in the background.
 */
export function useMenuImageMap(): Map<string, string> {
  const [images, setImages] = useState<Map<string, string>>(
    () => cachedImages ?? new Map(),
  );

  useEffect(() => {
    let active = true;
    void fetchMenuImages().then((map) => {
      if (active && map.size > 0) setImages(map);
    });
    return () => {
      active = false;
    };
  }, []);

  return images;
}
