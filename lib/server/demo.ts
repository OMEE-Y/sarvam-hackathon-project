// Fake replies for trying the UI without credits. The app shows a banner while DEMO=1.
function beep() {
  const rate = 8000;
  const n = rate / 2;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(Math.round(Math.sin(i / 3) * 3000), 44 + i * 2);
  }
  return b.toString('base64');
}

export const stt = () => ({
  transcript: 'नानी, आप कैसी हैं? इस बार छुट्टियों में ज़रूर आऊँगा।',
  language: 'hi-IN' as const,
});

export const translate = (text: string, target: string) => `[demo ${target}] ${text}`;

export const tts = () => ({ audio: beep(), mime: 'audio/wav' });

export const scan = () => ({ done: true, text: 'प्रिय बेटा, घर पर सब ठीक है। दिवाली पर आना।' });

export const chat = (task: string) =>
  task === 'starters'
    ? '[{"q":"बचपन में आपका सबसे पसंदीदा त्योहार कौन सा था?","en":"Which festival did you love most as a child?"}]'
    : task === 'story'
      ? '{"title":"पहली साइकिल","summary":"नाना की पहली साइकिल की कहानी।","tags":["childhood","cycle","village"]}'
      : task === 'replies'
        ? '["बहुत अच्छा लगा आपकी आवाज़ सुनकर।","मैं इस रविवार को फ़ोन करूँगा।","अपना ध्यान रखिए।"]'
        : 'यह डेमो जवाब है।';