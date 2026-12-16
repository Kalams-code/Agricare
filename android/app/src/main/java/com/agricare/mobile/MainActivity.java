package com.agricare.mobile;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.activity.ComponentActivity;
import androidx.core.content.ContextCompat;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends ComponentActivity {
    private static final String APP_HOST = "appassets.androidplatform.net";
    private WebView webView;
    private ValueCallback<Uri[]> pendingFileCallback;
    private GeolocationPermissions.Callback pendingGeoCallback;
    private String pendingGeoOrigin;
    private ActivityResultLauncher<Intent> filePickerLauncher;
    private ActivityResultLauncher<Intent> voiceInputLauncher;
    private ActivityResultLauncher<String[]> locationPermissionLauncher;
    private final ExecutorService apiExecutor = Executors.newSingleThreadExecutor();

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        filePickerLauncher = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
            if (pendingFileCallback == null) return;
            Uri[] selected = WebChromeClient.FileChooserParams.parseResult(result.getResultCode(), result.getData());
            pendingFileCallback.onReceiveValue(selected);
            pendingFileCallback = null;
        });
        voiceInputLauncher = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
            String transcript = "";
            if (result.getResultCode() == RESULT_OK && result.getData() != null) {
                ArrayList<String> matches = result.getData().getStringArrayListExtra(Intent.EXTRA_RESULTS);
                if (matches != null && !matches.isEmpty()) transcript = matches.get(0);
            }
            deliverVoiceResult(transcript);
        });
        locationPermissionLauncher = registerForActivityResult(new ActivityResultContracts.RequestMultiplePermissions(), results -> {
            boolean granted = Boolean.TRUE.equals(results.get(Manifest.permission.ACCESS_FINE_LOCATION))
                    || Boolean.TRUE.equals(results.get(Manifest.permission.ACCESS_COARSE_LOCATION));
            resolveGeoPermission(granted);
        });

        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        webView = new WebView(this);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(true);
        webView.getSettings().setGeolocationEnabled(true);
        webView.addJavascriptInterface(new AgricareBridge(), "AndroidAgricare");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && APP_HOST.equals(uri.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (ActivityNotFoundException ignored) {
                    Toast.makeText(MainActivity.this, "লিংকটি খোলা যায়নি", Toast.LENGTH_SHORT).show();
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                injectMobileAiAdapter();
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingFileCallback != null) pendingFileCallback.onReceiveValue(null);
                pendingFileCallback = callback;
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                picker.addCategory(Intent.CATEGORY_OPENABLE);
                picker.setType("image/*");
                try {
                    filePickerLauncher.launch(picker);
                    return true;
                } catch (ActivityNotFoundException exception) {
                    pendingFileCallback = null;
                    callback.onReceiveValue(null);
                    return false;
                }
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (!origin.startsWith("https://" + APP_HOST)) {
                    callback.invoke(origin, false, false);
                    return;
                }
                if (hasLocationPermission()) {
                    callback.invoke(origin, true, false);
                    return;
                }
                pendingGeoOrigin = origin;
                pendingGeoCallback = callback;
                locationPermissionLauncher.launch(new String[]{
                        Manifest.permission.ACCESS_COARSE_LOCATION,
                        Manifest.permission.ACCESS_FINE_LOCATION
                });
            }
        });
        setContentView(webView);
        webView.loadUrl("https://" + APP_HOST + "/assets/frontend/index.html");
    }

    private boolean hasLocationPermission() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void resolveGeoPermission(boolean granted) {
        if (pendingGeoCallback != null) pendingGeoCallback.invoke(pendingGeoOrigin, granted, false);
        pendingGeoCallback = null;
        pendingGeoOrigin = null;
    }

    private void startVoiceInput() {
        runOnUiThread(() -> {
            Intent intent = new Intent("android.speech.action.RECOGNIZE_SPEECH");
            intent.putExtra("android.speech.extra.LANGUAGE_MODEL", "free_form");
            intent.putExtra("android.speech.extra.LANGUAGE", "bn-BD");
            intent.putExtra("android.speech.extra.PROMPT", "আপনার কৃষি প্রশ্নটি বলুন");
            try {
                voiceInputLauncher.launch(intent);
            } catch (ActivityNotFoundException exception) {
                deliverVoiceResult("");
                Toast.makeText(this, "এই ডিভাইসে ভয়েস ইনপুট পাওয়া যায়নি", Toast.LENGTH_SHORT).show();
            }
        });
    }

    private void deliverVoiceResult(String transcript) {
        String argument = JSONObject.quote(transcript == null ? "" : transcript);
        runOnUiThread(() -> webView.evaluateJavascript(
                "window.AgriMobile&&window.AgriMobile.onVoiceResult(" + argument + ");", null));
    }

    private void injectMobileAiAdapter() {
        try (InputStream input = getAssets().open("native-ai-bridge.js");
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            copyStream(input, output);
            String script = new String(output.toByteArray(), StandardCharsets.UTF_8);
            webView.evaluateJavascript(script, null);
        } catch (Exception ignored) {
            Toast.makeText(this, "মোবাইল AI সংযোগ চালু করা যায়নি", Toast.LENGTH_LONG).show();
        }
    }

    private final class AgricareBridge {
        @android.webkit.JavascriptInterface
        public void askAssistant(String question) {
            JSONObject payload = new JSONObject();
            try {
                payload.put("question", question == null ? "" : question);
            } catch (Exception ignored) {
                deliverAssistantResult(errorJson("প্রশ্ন পাঠানো যায়নি"));
                return;
            }
            sendRequest("/api/ai/assistant", payload, false);
        }

        @android.webkit.JavascriptInterface
        public void diagnoseLeaf(String imageBase64, String mimeType, String crop) {
            if (imageBase64 == null || imageBase64.length() > 7_000_000) {
                deliverDiagnosisResult(errorJson("ছবিটি ৫ MB সীমার মধ্যে দিন"));
                return;
            }
            JSONObject payload = new JSONObject();
            try {
                payload.put("imageBase64", imageBase64);
                payload.put("mimeType", mimeType);
                payload.put("crop", crop);
            } catch (Exception ignored) {
                deliverDiagnosisResult(errorJson("ছবি পাঠানো যায়নি"));
                return;
            }
            sendRequest("/api/ai/diagnose", payload, true);
        }

        @android.webkit.JavascriptInterface
        public void startVoiceInput() {
            MainActivity.this.startVoiceInput();
        }
    }

    private void sendRequest(String path, JSONObject payload, boolean diagnosis) {
        apiExecutor.execute(() -> {
            String response = postJson(path, payload.toString());
            if (diagnosis) deliverDiagnosisResult(response);
            else deliverAssistantResult(response);
        });
    }

    private String postJson(String path, String json) {
        HttpURLConnection connection = null;
        try {
            String base = BuildConfig.AI_BACKEND_BASE_URL.replaceAll("/+$", "");
            if (!base.startsWith("https://") || base.contains("your-backend.example")) {
                return errorJson("অ্যাপের Python backend URL সেট করা হয়নি");
            }
            connection = (HttpURLConnection) new URL(base + path).openConnection();
            connection.setRequestMethod("POST");
            connection.setConnectTimeout(12_000);
            connection.setReadTimeout(60_000);
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            byte[] body = json.getBytes(StandardCharsets.UTF_8);
            connection.setFixedLengthStreamingMode(body.length);
            try (var stream = connection.getOutputStream()) {
                stream.write(body);
            }
            int status = connection.getResponseCode();
            InputStream responseStream = status >= 200 && status < 300 ? connection.getInputStream() : connection.getErrorStream();
            if (responseStream == null) return errorJson("AI service-এ সংযোগ করা যায়নি");
            try (InputStream stream = responseStream; ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                copyStream(stream, output);
                String response = new String(output.toByteArray(), StandardCharsets.UTF_8);
                return status >= 200 && status < 300 ? response : errorJson("AI service অনুরোধটি সম্পন্ন করতে পারেনি");
            }
        } catch (Exception exception) {
            return errorJson("ইন্টারনেট বা AI service-এ সংযোগ করা যাচ্ছে না");
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private String errorJson(String message) {
        JSONObject error = new JSONObject();
        try {
            error.put("error", message);
        } catch (Exception ignored) {
            return "{\"error\":\"Request failed\"}";
        }
        return error.toString();
    }

    private static void copyStream(InputStream input, ByteArrayOutputStream output) throws java.io.IOException {
        byte[] buffer = new byte[8192];
        int count;
        while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
    }

    private void deliverAssistantResult(String response) {
        deliverResult("onAssistantResult", response);
    }

    private void deliverDiagnosisResult(String response) {
        deliverResult("onDiagnosisResult", response);
    }

    private void deliverResult(String callback, String response) {
        String argument = JSONObject.quote(response);
        runOnUiThread(() -> webView.evaluateJavascript(
                "window.AgriMobile&&window.AgriMobile." + callback + "(" + argument + ");", null));
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        apiExecutor.shutdownNow();
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}