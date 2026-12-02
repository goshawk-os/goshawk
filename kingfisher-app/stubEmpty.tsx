import React from 'react';

const EmptyStub: React.FC<any> = () => null;

export const AiWallpaperStudioModal = EmptyStub;
export const WallpaperUpscalerModal = EmptyStub;
export const DeviceMockupModal = EmptyStub;
export const MultiDisplayModal = EmptyStub;
export function resolveWallpaperImageUrl(url?: string): string {
  return url || '';
}
export function getStudioBannerWindowClass(): string {
  return 'fixed inset-0 w-screen h-screen flex flex-col overflow-hidden';
}

export default EmptyStub;
