package in.swasthyasaathi.ai;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.util.Base64;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Records a bounded PCM WAV entirely in memory using Android's microphone API. */
@CapacitorPlugin(name = "NativeMicrophone")
public class NativeMicrophonePlugin extends Plugin {
    private static final int RATE = 16000;
    private static final int MAX_SAMPLES = RATE * 15;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private Session current;

    private static final class Session {
        final AudioRecord recorder;
        final CompletableFuture<byte[]> recording = new CompletableFuture<>();
        volatile boolean running = true;

        Session(AudioRecord recorder) {
            this.recorder = recorder;
        }

        synchronized void stop() {
            if (!running) return;
            running = false;
            try {
                recorder.stop();
            } catch (IllegalStateException ignored) {}
        }
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public synchronized void start(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED) {
            call.reject("MIC_PERMISSION_DENIED", "MIC_PERMISSION_DENIED");
            return;
        }
        if (current != null) {
            call.reject("MIC_ALREADY_RECORDING", "MIC_ALREADY_RECORDING");
            return;
        }
        AudioRecord recorder = null;
        try {
            int channels = AudioFormat.CHANNEL_IN_MONO;
            int encoding = AudioFormat.ENCODING_PCM_16BIT;
            int buffer = AudioRecord.getMinBufferSize(RATE, channels, encoding);
            if (buffer <= 0) throw new IllegalStateException();
            recorder = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,
                RATE, channels, encoding, Math.max(4096, buffer * 2));
            if (recorder.getState() != AudioRecord.STATE_INITIALIZED) throw new IllegalStateException();
            recorder.startRecording();
            if (recorder.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) throw new IllegalStateException();
            Session session = new Session(recorder);
            worker.execute(() -> capture(session));
            current = session;
            call.resolve();
        } catch (RuntimeException error) {
            if (recorder != null) recorder.release();
            call.reject("MIC_START_FAILED", "MIC_START_FAILED");
        }
    }

    private void capture(Session session) {
        ByteArrayOutputStream pcm = new ByteArrayOutputStream();
        short[] samples = new short[1024];
        byte[] chunk = new byte[samples.length * Short.BYTES];
        int count = 0;
        int peak = 0;
        try {
            while (session.running && count < MAX_SAMPLES) {
                int size = session.recorder.read(samples, 0, Math.min(samples.length, MAX_SAMPLES - count));
                if (size < 0) {
                    if (!session.running) break;
                    throw new IllegalStateException("MIC_READ_FAILED");
                }
                for (int i = 0; i < size; i++) {
                    int value = samples[i];
                    peak = Math.max(peak, Math.abs(value));
                    chunk[2 * i] = (byte) value;
                    chunk[2 * i + 1] = (byte) (value >> 8);
                }
                pcm.write(chunk, 0, size * Short.BYTES);
                count += size;
            }
            if (count < RATE / 5 || peak < 16) throw new IllegalStateException("MIC_NO_SIGNAL");
            session.recording.complete(wave(pcm.toByteArray()));
        } catch (RuntimeException error) {
            session.recording.completeExceptionally(error);
        } finally {
            session.stop();
            session.recorder.release();
        }
    }

    private static byte[] wave(byte[] pcm) {
        ByteBuffer wav = ByteBuffer.allocate(44 + pcm.length).order(ByteOrder.LITTLE_ENDIAN);
        wav.put("RIFF".getBytes(StandardCharsets.US_ASCII)).putInt(36 + pcm.length);
        wav.put("WAVEfmt ".getBytes(StandardCharsets.US_ASCII)).putInt(16);
        wav.putShort((short) 1).putShort((short) 1).putInt(RATE).putInt(RATE * 2);
        wav.putShort((short) 2).putShort((short) 16);
        wav.put("data".getBytes(StandardCharsets.US_ASCII)).putInt(pcm.length).put(pcm);
        return wav.array();
    }

    @PluginMethod
    public synchronized void stop(PluginCall call) {
        Session session = current;
        if (session == null) {
            call.reject("MIC_NOT_RECORDING", "MIC_NOT_RECORDING");
            return;
        }
        current = null;
        session.stop();
        session.recording.whenComplete((wav, failure) -> {
            if (failure != null) {
                String code = "MIC_NO_SIGNAL".equals(failure.getMessage()) ? "MIC_NO_SIGNAL" : "MIC_READ_FAILED";
                call.reject(code, code);
                return;
            }
            JSObject result = new JSObject();
            result.put("wavBase64", Base64.encodeToString(wav, Base64.NO_WRAP));
            call.resolve(result);
        });
    }

    private synchronized void discard() {
        if (current == null) return;
        current.stop();
        current = null;
    }

    @Override
    protected void handleOnPause() {
        discard();
    }

    @Override
    protected void handleOnDestroy() {
        discard();
        worker.shutdownNow();
    }
}
