import { useState, useEffect } from 'react';
import { analyzeWallpaperColors, ColorAnalysisResult } from '../utils/colorEngine';
import { resolveWallpaperImageUrl } from '../utils/dbStorage';

const globalAnalysisCache = new Map<string, ColorAnalysisResult>();

export function useWallpaperColorAnalysis(imageUrl?: string, fallbackThumbUrl?: string) {
  const [analysis, setAnalysis] = useState<ColorAnalysisResult | null>(() => {
    const key = imageUrl || fallbackThumbUrl;
    return key ? globalAnalysisCache.get(key) || null : null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(!analysis);

  useEffect(() => {
    const rawTarget = fallbackThumbUrl || imageUrl;
    if (!rawTarget) {
      setIsLoading(false);
      return;
    }

    const resolvedUrl = resolveWallpaperImageUrl(rawTarget);
    if (globalAnalysisCache.has(resolvedUrl)) {
      setAnalysis(globalAnalysisCache.get(resolvedUrl)!);
      setIsLoading(false);
      return;
    }

    let isMounted = true;
    setIsLoading(true);

    analyzeWallpaperColors(resolvedUrl)
      .then((res) => {
        globalAnalysisCache.set(resolvedUrl, res);
        if (imageUrl) globalAnalysisCache.set(imageUrl, res);
        if (fallbackThumbUrl) globalAnalysisCache.set(fallbackThumbUrl, res);
        if (isMounted) {
          setAnalysis(res);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [imageUrl, fallbackThumbUrl]);

  return { analysis, isLoading };
}

export function getCachedWallpaperColorAnalysis(imageUrl?: string, fallbackThumbUrl?: string): ColorAnalysisResult | null {
  const key1 = imageUrl ? resolveWallpaperImageUrl(imageUrl) : '';
  const key2 = fallbackThumbUrl ? resolveWallpaperImageUrl(fallbackThumbUrl) : '';
  return globalAnalysisCache.get(key1) || globalAnalysisCache.get(key2) || (imageUrl ? globalAnalysisCache.get(imageUrl) : null) || null;
}
