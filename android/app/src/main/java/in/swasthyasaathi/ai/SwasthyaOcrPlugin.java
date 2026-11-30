package in.swasthyasaathi.ai;

import android.Manifest;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Rect;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import java.io.ByteArrayOutputStream;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Native Capacitor plugin bridging Android CameraX rear-camera preview,
 * bundled on-device Google ML Kit Text Recognition v2 (Latin), coordinate alignment,
 * glare/handwriting heuristics, and offline native Android TextToSpeech.
 *
 * Privacy guarantee:
 * - Zero disk persistence (no files, no cache, no SharedPreferences).
 * - Zero logging of captured images, OCR text, or spoken strings.
 */
@CapacitorPlugin(
    name = "SwasthyaOcr",
    permissions = {
        @Permission(strings = { Manifest.permission.CAMERA }, alias = "camera"),
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone")
    }
)
public class SwasthyaOcrPlugin extends Plugin {

    private PreviewView previewView;
    private ProcessCameraProvider cameraProvider;
    private volatile Bitmap latestCameraFrame;
    private volatile int latestFrameRotation = 0;
    private ExecutorService cameraExecutor;
    private TextRecognizer bundledRecognizer;
    private TextToSpeech nativeTts;
    private volatile boolean ttsReady = false;

    @Override
    public void load() {
        super.load();
        cameraExecutor = Executors.newSingleThreadExecutor();
        bundledRecognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        nativeTts = new TextToSpeech(getContext(), status -> {
            ttsReady = (status == TextToSpeech.SUCCESS);
        });
    }

    @Override
    protected void handleOnDestroy() {
        clearEphemeralFrame();
        if (cameraExecutor != null) {
            cameraExecutor.shutdownNow();
        }
        if (bundledRecognizer != null) {
            bundledRecognizer.close();
        }
        if (nativeTts != null) {
            nativeTts.stop();
            nativeTts.shutdown();
        }
        super.handleOnDestroy();
    }

    private synchronized void clearEphemeralFrame() {
        if (latestCameraFrame != null && !latestCameraFrame.isRecycled()) {
            latestCameraFrame.recycle();
        }
        latestCameraFrame = null;
    }

    @PluginMethod
    public void checkPermissionsStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("camera", mapPermissionState(getPermissionState("camera")));
        ret.put("microphone", mapPermissionState(getPermissionState("microphone")));
        call.resolve(ret);
    }

    @PluginMethod
    public void requestCameraAccess(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("camera", "granted");
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("camera", call, "onCameraPermissionResult");
    }

    @PermissionCallback
    private void onCameraPermissionResult(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("camera", getPermissionState("camera") == PermissionState.GRANTED ? "granted" : "denied");
        call.resolve(ret);
    }

    @PluginMethod
    public void requestMicrophoneAccess(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("microphone", "granted");
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("microphone", call, "onMicPermissionResult");
    }

    @PermissionCallback
    private void onMicPermissionResult(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("microphone", getPermissionState("microphone") == PermissionState.GRANTED ? "granted" : "denied");
        call.resolve(ret);
    }

    private String mapPermissionState(PermissionState state) {
        if (state == PermissionState.GRANTED) return "granted";
        if (state == PermissionState.DENIED) return "denied";
        return "prompt";
    }

    @PluginMethod
    public void startCameraPreview(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            call.reject("CAMERA_PERMISSION_DENIED");
            return;
        }

        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                ViewGroup parent = (ViewGroup) webView.getParent();

                if (previewView == null) {
                    previewView = new PreviewView(getContext());
                    previewView.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
                    previewView.setScaleType(PreviewView.ScaleType.FILL_CENTER);
                    FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    );
                    parent.addView(previewView, 0, lp);
                }
                previewView.setVisibility( android.view.View.VISIBLE );
                webView.setBackgroundColor(Color.TRANSPARENT);

                ListenableFuture<ProcessCameraProvider> future =
                    ProcessCameraProvider.getInstance(getContext());

                future.addListener(() -> {
                    try {
                        cameraProvider = future.get();
                        cameraProvider.unbindAll();

                        Preview preview = new Preview.Builder().build();
                        preview.setSurfaceProvider(previewView.getSurfaceProvider());

                        ImageAnalysis analysis = new ImageAnalysis.Builder()
                            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                            .build();

                        analysis.setAnalyzer(cameraExecutor, this::cacheLatestFrameInMemory);

                        CameraSelector selector = CameraSelector.DEFAULT_BACK_CAMERA;
                        if (!cameraProvider.hasCamera(selector)) {
                            selector = CameraSelector.DEFAULT_FRONT_CAMERA;
                        }

                        cameraProvider.bindToLifecycle(
                            getActivity(),
                            selector,
                            preview,
                            analysis
                        );

                        JSObject ret = new JSObject();
                        ret.put("started", true);
                        call.resolve(ret);
                    } catch (Exception ex) {
                        call.reject("CAMERA_START_FAILED");
                    }
                }, ContextCompat.getMainExecutor(getContext()));
            } catch (Exception e) {
                call.reject("CAMERA_VIEW_ERROR");
            }
        });
    }

    private void cacheLatestFrameInMemory(@NonNull ImageProxy imageProxy) {
        try {
            Bitmap bmp = imageProxy.toBitmap();
            int rotation = imageProxy.getImageInfo().getRotationDegrees();
            synchronized (this) {
                if (latestCameraFrame != null && !latestCameraFrame.isRecycled()) {
                    latestCameraFrame.recycle();
                }
                latestCameraFrame = bmp;
                latestFrameRotation = rotation;
            }
        } catch (Exception ignored) {
            // Never log frame details
        } finally {
            imageProxy.close();
        }
    }

    @PluginMethod
    public void stopCameraPreview(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            stopCameraInternal();
            JSObject ret = new JSObject();
            ret.put("stopped", true);
            call.resolve(ret);
        });
    }

    private void stopCameraInternal() {
        if (cameraProvider != null) {
            try {
                cameraProvider.unbindAll();
            } catch (Exception ignored) {}
        }
        if (previewView != null) {
            previewView.setVisibility(android.view.View.GONE);
        }
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(Color.parseColor("#F7F9FB"));
        }
    }

    @PluginMethod
    public void captureFrameAndRecognize(PluginCall call) {
        final double guideY = call.getDouble("guideNormalizedY", 0.45);

        getActivity().runOnUiThread(() -> {
            Bitmap capturedUpright = null;
            int viewW = 1080;
            int viewH = 1440;

            if (previewView != null && previewView.getWidth() > 0 && previewView.getHeight() > 0) {
                viewW = previewView.getWidth();
                viewH = previewView.getHeight();
                // PreviewView.getBitmap() already applies sensor rotation, FILL_CENTER scaling, and viewport crop!
                capturedUpright = previewView.getBitmap();
            }

            if (capturedUpright == null) {
                synchronized (this) {
                    if (latestCameraFrame != null && !latestCameraFrame.isRecycled()) {
                        capturedUpright = rotateAndCenterCrop(
                            latestCameraFrame,
                            latestFrameRotation,
                            viewW,
                            viewH
                        );
                    }
                }
            }

            stopCameraInternal();
            clearEphemeralFrame();

            if (capturedUpright == null) {
                call.reject("NO_CAMERA_FRAME_AVAILABLE");
                return;
            }

            final Bitmap finalBitmap = capturedUpright;
            runBundledMlKitOnBitmap(finalBitmap, guideY, call);
        });
    }

    @PluginMethod
    public void recognizeBase64Image(PluginCall call) {
        String base64Png = call.getString("base64Png", "");
        final double guideY = call.getDouble("guideNormalizedY", 0.45);
        if (base64Png == null || base64Png.isEmpty()) {
            call.reject("EMPTY_IMAGE");
            return;
        }

        cameraExecutor.execute(() -> {
            try {
                byte[] decoded = Base64.decode(base64Png, Base64.DEFAULT);
                Bitmap bmp = BitmapFactory.decodeByteArray(decoded, 0, decoded.length);
                if (bmp == null) {
                    call.reject("DECODE_FAILED");
                    return;
                }
                runBundledMlKitOnBitmap(bmp, guideY, call);
            } catch (Exception e) {
                call.reject("DECODE_EXCEPTION");
            }
        });
    }

    private void runBundledMlKitOnBitmap(
        @NonNull final Bitmap uprightBitmap,
        final double guideNormalizedY,
        @NonNull final PluginCall call
    ) {
        final int width = uprightBitmap.getWidth();
        final int height = uprightBitmap.getHeight();

        // Compute pixel-level specular glare & handwriting ink-stroke ratios inside the horizontal guide band
        final double[] bandMetrics = analyzeGuideBandPixels(uprightBitmap, guideNormalizedY);
        final double glareRatio = bandMetrics[0];
        final double inkStrokeRatio = bandMetrics[1];

        // Encode frozen frame as ephemeral JPEG data URL in memory (never written to disk)
        ByteArrayOutputStream jpegStream = new ByteArrayOutputStream();
        uprightBitmap.compress(Bitmap.CompressFormat.JPEG, 82, jpegStream);
        final String frozenDataUrl =
            "data:image/jpeg;base64," +
            Base64.encodeToString(jpegStream.toByteArray(), Base64.NO_WRAP);

        InputImage inputImage = InputImage.fromBitmap(uprightBitmap, 0);

        bundledRecognizer
            .process(inputImage)
            .addOnSuccessListener(visionText -> {
                try {
                    JSArray jsLines = new JSArray();
                    for (Text.TextBlock block : visionText.getTextBlocks()) {
                        for (Text.Line line : block.getLines()) {
                            Rect lb = line.getBoundingBox();
                            if (lb == null) continue;

                            JSObject jsLine = new JSObject();
                            jsLine.put("text", line.getText() != null ? line.getText() : "");
                            jsLine.put("confidence", safeDouble(line.getConfidence(), 0.9));
                            jsLine.put("angle", safeDouble(line.getAngle(), 0.0));
                            jsLine.put("box", rectToJs(lb));

                            JSArray jsElements = new JSArray();
                            for (Text.Element el : line.getElements()) {
                                Rect eb = el.getBoundingBox();
                                if (eb == null) continue;
                                JSObject jsEl = new JSObject();
                                jsEl.put("text", el.getText() != null ? el.getText() : "");
                                jsEl.put("confidence", safeDouble(el.getConfidence(), 0.9));
                                jsEl.put("box", rectToJs(eb));
                                jsElements.put(jsEl);
                            }
                            jsLine.put("elements", jsElements);
                            jsLines.put(jsLine);
                        }
                    }

                    JSObject result = new JSObject();
                    result.put("frozenFrameDataUrl", frozenDataUrl);
                    result.put("imageWidth", width);
                    result.put("imageHeight", height);
                    result.put("rotationDegrees", 0);
                    result.put("viewportWidth", width);
                    result.put("viewportHeight", height);
                    result.put("lines", jsLines);
                    result.put("guideGlareRatio", Double.isNaN(glareRatio) ? 0.0 : glareRatio);
                    result.put("guideInkStrokeRatio", Double.isNaN(inkStrokeRatio) ? 0.0 : inkStrokeRatio);
                    call.resolve(result);
                } catch (Throwable t) {
                    call.reject("MLKIT_RESULT_ERROR");
                } finally {
                    if (!uprightBitmap.isRecycled()) {
                        uprightBitmap.recycle();
                    }
                }
            })
            .addOnFailureListener(err -> {
                if (!uprightBitmap.isRecycled()) {
                    uprightBitmap.recycle();
                }
                call.reject("MLKIT_RECOGNITION_FAILED");
            });
    }

    private double safeDouble(float val, double fallback) {
        if (Float.isNaN(val) || Float.isInfinite(val)) {
            return fallback;
        }
        return (double) val;
    }

    private JSObject rectToJs(Rect r) {
        JSObject obj = new JSObject();
        obj.put("left", r.left);
        obj.put("top", r.top);
        obj.put("right", r.right);
        obj.put("bottom", r.bottom);
        return obj;
    }

    private Bitmap rotateAndCenterCrop(Bitmap src, int rotationDeg, int targetW, int targetH) {
        Bitmap rotated = src;
        if (rotationDeg != 0) {
            Matrix m = new Matrix();
            m.postRotate(rotationDeg);
            rotated = Bitmap.createBitmap(src, 0, 0, src.getWidth(), src.getHeight(), m, true);
        }

        int rw = rotated.getWidth();
        int rh = rotated.getHeight();
        if (targetW <= 0 || targetH <= 0) {
            return rotated;
        }

        float viewAspect = (float) targetW / (float) targetH;
        float imgAspect = (float) rw / (float) rh;

        int cropW = rw;
        int cropH = rh;
        int cropX = 0;
        int cropY = 0;

        if (imgAspect > viewAspect) {
            cropW = Math.max(1, Math.round(rh * viewAspect));
            cropX = (rw - cropW) / 2;
        } else {
            cropH = Math.max(1, Math.round(rw / viewAspect));
            cropY = (rh - cropH) / 2;
        }

        Bitmap cropped = Bitmap.createBitmap(rotated, cropX, cropY, cropW, cropH);
        if (rotated != src && rotated != cropped && !rotated.isRecycled()) {
            rotated.recycle();
        }
        return cropped;
    }

    private double[] analyzeGuideBandPixels(Bitmap bmp, double guideY) {
        int w = bmp.getWidth();
        int h = bmp.getHeight();
        int bandTop = Math.max(0, (int) Math.round((guideY - 0.055) * h));
        int bandBottom = Math.min(h - 1, (int) Math.round((guideY + 0.055) * h));
        if (bandBottom <= bandTop || w < 8) {
            return new double[] { 0.0, 0.0 };
        }

        long totalSamples = 0;
        long glarePixels = 0;
        long inkTransitions = 0;

        for (int y = bandTop; y <= bandBottom; y += 2) {
            int prevLum = -1;
            for (int x = (int) (w * 0.06); x < (int) (w * 0.94); x += 2) {
                int c = bmp.getPixel(x, y);
                int r = Color.red(c);
                int g = Color.green(c);
                int b = Color.blue(c);
                int lum = (r * 299 + g * 587 + b * 114) / 1000;
                int maxCh = Math.max(r, Math.max(g, b));
                int minCh = Math.min(r, Math.min(g, b));

                totalSamples++;
                if (lum >= 251 && (maxCh - minCh) <= 6) {
                    glarePixels++;
                }
                if (prevLum >= 0 && Math.abs(lum - prevLum) >= 55 && Math.min(lum, prevLum) < 115) {
                    inkTransitions++;
                }
                prevLum = lum;
            }
        }

        if (totalSamples == 0) {
            return new double[] { 0.0, 0.0 };
        }

        // Subtract baseline flat white paper background so glareRatio spikes when localized flash washout occurs
        double rawBrightRatio = (double) glarePixels / (double) totalSamples;
        double adjustedGlare = rawBrightRatio > 0.92 ? 0.02 : Math.max(0.0, rawBrightRatio - 0.70);
        double strokeRatio = (double) inkTransitions / (double) totalSamples;
        return new double[] { adjustedGlare, strokeRatio };
    }

    @PluginMethod
    public void speakOfflineTts(PluginCall call) {
        final String text = call.getString("text", "");
        final String localeTag = call.getString("locale", "en-IN");
        if (!ttsReady || nativeTts == null || text == null || text.isEmpty()) {
            JSObject ret = new JSObject();
            ret.put("spoken", false);
            call.resolve(ret);
            return;
        }

        Locale loc = Locale.forLanguageTag(localeTag);
        nativeTts.setLanguage(loc);
        final String utteranceId = UUID.randomUUID().toString();
        final java.util.concurrent.atomic.AtomicBoolean resolved =
            new java.util.concurrent.atomic.AtomicBoolean(false);

        final android.os.Handler mainHandler =
            new android.os.Handler(android.os.Looper.getMainLooper());
        final Runnable safetyTimeout = () -> {
            if (resolved.compareAndSet(false, true)) {
                JSObject ret = new JSObject();
                ret.put("spoken", true);
                call.resolve(ret);
            }
        };
        long maxWaitMs = Math.min(4500L, Math.max(900L, text.length() * 45L));
        mainHandler.postDelayed(safetyTimeout, maxWaitMs);

        nativeTts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String id) {}

            @Override
            public void onDone(String id) {
                if (utteranceId.equals(id) && resolved.compareAndSet(false, true)) {
                    mainHandler.removeCallbacks(safetyTimeout);
                    JSObject ret = new JSObject();
                    ret.put("spoken", true);
                    call.resolve(ret);
                }
            }

            @Override
            public void onError(String id) {
                if (utteranceId.equals(id) && resolved.compareAndSet(false, true)) {
                    mainHandler.removeCallbacks(safetyTimeout);
                    JSObject ret = new JSObject();
                    ret.put("spoken", false);
                    call.resolve(ret);
                }
            }
        });

        int code = nativeTts.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId);
        if (code != TextToSpeech.SUCCESS && resolved.compareAndSet(false, true)) {
            mainHandler.removeCallbacks(safetyTimeout);
            JSObject ret = new JSObject();
            ret.put("spoken", false);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void stopOfflineTts(PluginCall call) {
        if (nativeTts != null) {
            nativeTts.stop();
        }
        JSObject ret = new JSObject();
        ret.put("stopped", true);
        call.resolve(ret);
    }
}
