// utils/sound.ts

let audioCtx: AudioContext | null = null;
let isUnlocked = false;

/**
 * Debe llamarse en el primer clic del usuario dentro del panel.
 * Los navegadores bloquean el audio automático por seguridad.
 */
export function unlockAudio() {
  if (isUnlocked) return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    
    audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    isUnlocked = true;
  } catch (e) {
    console.warn('No se pudo inicializar el audio', e);
  }
}

/**
 * Reproduce un sonido tipo "pop" de notificación.
 */
export function playNotificationSound() {
  if (!isUnlocked || !audioCtx) return;

  try {
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.type = 'sine';
    // Frecuencia del "pop" (puedes jugar con estos valores)
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.1);

    // Volumen (fade out rápido para que no suene brusco)
    gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
  } catch (e) {
    // Ignorar errores si el navegador bloquea el audio
  }
}