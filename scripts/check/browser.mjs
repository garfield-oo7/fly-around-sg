// Playwright manages the browser version unless a local Chromium is selected.
export const chromiumOptions = {
  ...(process.env.SG_CHROMIUM ? {executablePath: process.env.SG_CHROMIUM} : {channel: 'chromium'}),
  args: process.platform === 'darwin'
    ? ['--use-angle=metal', '--enable-gpu-rasterization', '--ignore-gpu-blocklist']
    : [],
}
