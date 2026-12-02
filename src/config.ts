export const config={
  endpoint:(process.env.EXPO_PUBLIC_SERVICE_URL||'').trim().replace(/\/+$/,''),
  native:process.env.EXPO_PUBLIC_COMMAND_ENGINE==='native',
  emergency:process.env.EXPO_PUBLIC_EMERGENCY_NUMBER?.trim(),
  catalogue:(process.env.EXPO_PUBLIC_CATALOG_IDS||'').split(',').map(x=>x.trim()).filter(Boolean),
  horizon:Number(process.env.EXPO_PUBLIC_REMINDER_DAYS), late:Number(process.env.EXPO_PUBLIC_LATE_MINUTES),
  rate:Number(process.env.EXPO_PUBLIC_TTS_RATE), frameMs:Number(process.env.EXPO_PUBLIC_PCM_FRAME_MS)
};
