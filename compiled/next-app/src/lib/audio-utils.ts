/**
 * Convert any browser-recorded audio Blob (webm, etc.) to a WAV Blob.
 * Uses the browser's AudioContext to decode, then manually encodes PCM → WAV.
 * Target: mono, 16-bit PCM, 16 kHz (optimal for speech models).
 */
export async function blobToWav(inputBlob: Blob): Promise<Blob> {
    const arrayBuffer = await inputBlob.arrayBuffer();
    const audioContext = new AudioContext({ sampleRate: 16000 });

    // Decode the webm/opus into raw PCM
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    // Downmix to mono
    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;

    // Encode as WAV
    const wavBuffer = encodeWav(channelData, sampleRate);
    await audioContext.close();

    return new Blob([wavBuffer], { type: "audio/wav" });
}

function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
    // Convert float32 [-1, 1] to int16 [-32768, 32767]
    const numSamples = samples.length;
    const bytesPerSample = 2; // 16-bit
    const numChannels = 1;
    const dataSize = numSamples * bytesPerSample;

    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    // RIFF header
    writeString(view, 0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeString(view, 8, "WAVE");

    // fmt sub-chunk
    writeString(view, 12, "fmt ");
    view.setUint32(16, 16, true); // sub-chunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * bytesPerSample, true); // byte rate
    view.setUint16(32, numChannels * bytesPerSample, true); // block align
    view.setUint16(34, bytesPerSample * 8, true); // bits per sample

    // data sub-chunk
    writeString(view, 36, "data");
    view.setUint32(40, dataSize, true);

    // Write PCM samples
    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
        const s = Math.max(-1, Math.min(1, samples[i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
    }

    return buffer;
}

function writeString(view: DataView, offset: number, str: string) {
    for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
    }
}
