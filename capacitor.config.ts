import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.letsfarm.app',
  appName: 'Lets Farm',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#F8F7EF',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DEFAULT',
    },
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: false,
      backgroundColor: '#174D32',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: false,
      splashImmersive: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_letsfarm',
      iconColor: '#2E8B57',
    },
    Keyboard: {
      resizeOnFullScreen: true,
    },
  },
};

export default config;
