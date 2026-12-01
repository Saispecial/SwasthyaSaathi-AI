package in.swasthyasaathi.ai;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import android.os.Handler;
import android.os.Looper;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.ImageFormat;
import android.graphics.Matrix;
import android.graphics.Rect;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.coordinatorlayout.widget.CoordinatorLayout;

import androidx.annotation.NonNull;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageCapture;
import androidx.camera.core.ImageCaptureException;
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
import java.nio.ByteBuffer;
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
    private ImageCapture stillCapture;
    private final ExecutorService imageExecutor = Executors.newSingleThreadExecutor();
    private ProcessCameraProvider cameraProvider;
    private final Handler cameraHandler = new Handler(Looper.getMainLooper());
    private PluginCall pendingPreview;
    private final Runnable previewTimeout = () -> {
        if (pendingPreview != null) {
            pendingPreview.reject("CAMERA_PREVIEW_TIMEOUT");
            pendingPreview = null;
            stopCameraInternal();
        }
    };
    private TextRecognizer bundledRecognizer;
    private TextToSpeech nativeTts;
    private volatile boolean ttsReady = false;

    @Override
    public void load() {
        super.load();
        bundledRecognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        nativeTts = new TextToSpeech(getContext(), status -> {
            ttsReady = (status == TextToSpeech.SUCCESS);
        });
    }

    @Override
    protected void handleOnDestroy() {
        stopCameraInternal();
        imageExecutor.shutdownNow();
        if (bundledRecognizer != null) {
            bundledRecognizer.close();
        }
        if (nativeTts != null) {
            nativeTts.stop();
            nativeTts.shutdown();
        }
        super.handleOnDestroy();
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
    public void openAppSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", getContext().getPackageName(), null));
        getActivity().startActivity(intent);
        call.resolve();
    }

    private void positionPreview(PluginCall call) {
        WebView webView = getBridge().getWebView();
        float scale = getContext().getResources().getDisplayMetrics().density;
        CoordinatorLayout.LayoutParams bounds = new CoordinatorLayout.LayoutParams(
            Math.max(1, (int) Math.round(call.getDouble("width", 1.0) * scale)),
            Math.max(1, (int) Math.round(call.getDouble("height", 1.0) * scale))
        );
        bounds.leftMargin = webView.getLeft() + (int) Math.round(call.getDouble("left", 0.0) * scale);
        bounds.topMargin = webView.getTop() + (int) Math.round(call.getDouble("top", 0.0) * scale);
        previewView.setLayoutParams(bounds);
    }

    @PluginMethod
    public void updateCameraBounds(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (previewView != null) positionPreview(call);
            call.resolve();
        });
    }

    @PluginMethod
    public void startCameraPreview(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            call.reject("CAMERA_PERMISSION_DENIED");
            return;
        }
        getActivity().runOnUiThread(() -> {
            stopCameraInternal();
            pendingPreview = call;
            cameraHandler.postDelayed(previewTimeout, 6500);
            try {
                WebView webView = getBridge().getWebView();
                ViewGroup parent = (ViewGroup) webView.getParent();
                PreviewView view = new PreviewView(getContext());
                previewView = view;
                view.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
                view.setScaleType(PreviewView.ScaleType.FILL_CENTER);
                parent.addView(view, parent.indexOfChild(webView));
                positionPreview(call);
                webView.setBackgroundColor(Color.TRANSPARENT);

                view.getPreviewStreamState().observe(getActivity(), state -> {
                    if (state == PreviewView.StreamState.STREAMING && pendingPreview == call) {
                        pendingPreview = null;
                        cameraHandler.removeCallbacks(previewTimeout);
                        JSObject result = new JSObject();
                        result.put("started", true);
                        call.resolve(result);
                    }
                });

                ListenableFuture<ProcessCameraProvider> future = ProcessCameraProvider.getInstance(getContext());
                future.addListener(() -> {
                    if (previewView != view) return;
                    try {
                        cameraProvider = future.get();
                        CameraSelector selector = CameraSelector.DEFAULT_BACK_CAMERA;
                        if (!cameraProvider.hasCamera(selector)) throw new IllegalStateException();
                        Preview preview = new Preview.Builder().build();
                        preview.setSurfaceProvider(view.getSurfaceProvider());
                        ImageCapture capture = new ImageCapture.Builder()
                            .setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY).build();
                        try {
                            cameraProvider.bindToLifecycle(getActivity(), selector, preview, capture);
                            stillCapture = capture;
                        } catch (IllegalArgumentException unsupportedCombination) {
                            cameraProvider.unbindAll();
                            cameraProvider.bindToLifecycle(getActivity(), selector, preview);
                        }
                    } catch (Exception error) {
                        failPreview(call);
                    }
                }, ContextCompat.getMainExecutor(getContext()));
            } catch (Exception error) {
                failPreview(call);
            }
        });
    }

    private void failPreview(PluginCall call) {
        if (pendingPreview != call) return;
        pendingPreview = null;
        call.reject("CAMERA_START_FAILED");
        stopCameraInternal();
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
        cameraHandler.removeCallbacks(previewTimeout);
        if (pendingPreview != null) {
            pendingPreview.reject("CAMERA_STOPPED");
            pendingPreview = null;
        }
        stillCapture = null;
        if (cameraProvider != null) cameraProvider.unbindAll();
        if (previewView != null) {
            previewView.getPreviewStreamState().removeObservers(getActivity());
            if (previewView.getParent() instanceof ViewGroup) {
                ((ViewGroup) previewView.getParent()).removeView(previewView);
            }
            previewView = null;
        }
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(Color.parseColor("#FBF7EF"));
        }
    }

    @PluginMethod
    public void captureFrameAndRecognize(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            PreviewView view = previewView;
            ImageCapture capture = stillCapture;
            if (view == null || capture == null) {
                capturePreviewBitmap(view, call, 5);
                return;
            }
            if (view.getDisplay() != null) capture.setTargetRotation(view.getDisplay().getRotation());
            capture.takePicture(imageExecutor, new ImageCapture.OnImageCapturedCallback() {
                @Override
                public void onCaptureSuccess(@NonNull ImageProxy image) {
                    Bitmap bitmap = null;
                    try {
                        if (image.getFormat() == ImageFormat.JPEG) {
                            ByteBuffer buffer = image.getPlanes()[0].getBuffer();
                            byte[] bytes = new byte[buffer.remaining()];
                            buffer.get(bytes);
                            BitmapFactory.Options options = new BitmapFactory.Options();
                            options.inSampleSize = Math.max(image.getWidth(), image.getHeight()) > 4800 ? 2 : 1;
                            bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
                            int rotation = image.getImageInfo().getRotationDegrees();
                            if (bitmap != null && rotation != 0) {
                                Matrix transform = new Matrix();
                                transform.postRotate(rotation);
                                Bitmap rotated = Bitmap.createBitmap(bitmap, 0, 0,
                                    bitmap.getWidth(), bitmap.getHeight(), transform, true);
                                if (rotated != bitmap) bitmap.recycle();
                                bitmap = rotated;
                            }
                        }
                    } catch (RuntimeException decodeError) {
                        if (bitmap != null) bitmap.recycle();
                        bitmap = null;
                    } finally {
                        image.close();
                    }
                    final Bitmap frame = bitmap;
                    cameraHandler.post(() -> {
                        if (view != previewView) {
                            if (frame != null) frame.recycle();
                            call.reject("CAMERA_STOPPED");
                        } else if (frame == null) {
                            capturePreviewBitmap(view, call, 5);
                        } else {
                            stopCameraInternal();
                            imageExecutor.execute(() -> runBundledMlKitOnBitmap(frame,
                                call.getDouble("guideNormalizedY", 0.45), call));
                        }
                    });
                }

                @Override
                public void onError(@NonNull ImageCaptureException error) {
                    cameraHandler.post(() -> capturePreviewBitmap(view, call, 5));
                }
            });
        });
    }

    private void capturePreviewBitmap(PreviewView view, PluginCall call, int retries) {
        if (view == null || view != previewView) {
            call.reject("CAMERA_STOPPED");
            return;
        }
        Bitmap frame = view.getPreviewStreamState().getValue() == PreviewView.StreamState.STREAMING
            ? view.getBitmap() : null;
        if (frame == null) {
            if (retries > 0) {
                cameraHandler.postDelayed(() -> capturePreviewBitmap(view, call, retries - 1), 120);
            } else {
                call.reject("NO_CAMERA_FRAME_AVAILABLE");
            }
            return;
        }
        stopCameraInternal();
        runBundledMlKitOnBitmap(frame, call.getDouble("guideNormalizedY", 0.45), call);
    }

    @PluginMethod
    public void recognizeBase64Image(PluginCall call) {
        String base64Png = call.getString("base64Png", "");
        final double guideY = call.getDouble("guideNormalizedY", 0.45);
        if (base64Png == null || base64Png.isEmpty()) {
            call.reject("EMPTY_IMAGE");
            return;
        }

        imageExecutor.execute(() -> {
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
        int languageStatus = nativeTts.setLanguage(loc);
        if (languageStatus == TextToSpeech.LANG_MISSING_DATA || languageStatus == TextToSpeech.LANG_NOT_SUPPORTED) {
            JSObject ret = new JSObject();
            ret.put("spoken", false);
            call.resolve(ret);
            return;
        }
        final String utteranceId = UUID.randomUUID().toString();
        final java.util.concurrent.atomic.AtomicBoolean resolved =
            new java.util.concurrent.atomic.AtomicBoolean(false);

        final android.os.Handler mainHandler =
            new android.os.Handler(android.os.Looper.getMainLooper());
        final Runnable safetyTimeout = () -> {
            if (resolved.compareAndSet(false, true)) {
                JSObject ret = new JSObject();
                ret.put("spoken", false);
                call.resolve(ret);
            }
        };
        long maxWaitMs = Math.min(90000L, Math.max(10000L, text.length() * 160L));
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
            public void onStop(String id, boolean interrupted) {
                onError(id);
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
